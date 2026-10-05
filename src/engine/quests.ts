import { addDays, startOfWeek, type DayKey } from './dates'
import type { BonusFacts } from './types'

export type QuestKind = 'daily' | 'weekly' | 'once' | 'epic'

export type QuestCondition =
  { type: 'manual' } | { type: 'minutes' | 'amount' | 'sessions'; target: number; skillId: string }

export interface QuestStep {
  id: string
  title: string
  condition: QuestCondition
}

export interface QuestFacts {
  id: string
  kind: QuestKind
  createdAt: number
  /** Day the quest was created; non-repeating dailies and weeklies only run in this period. */
  startDay: DayKey
  /** Dailies and weeklies only: run again every day/week. */
  repeat: boolean
  deadline: DayKey | null
  condition: QuestCondition
  /** Epic chains only, completed in order. */
  steps: QuestStep[]
  skillIds: string[]
  xpReward: number
  goldReward: number
}

/** Stored once earned and never revoked. `stepId` is set for epic steps; null completes the quest. */
export interface CompletionFacts {
  id: string
  questId: string
  period: string
  stepId: string | null
  createdAt: number
  dayKey: DayKey
}

/** An entry as quest conditions see it. */
export interface QuestEntry {
  skillId: string
  dayKey: DayKey
  createdAt: number
  minutes?: number
  amount?: number
}

export type QuestStatus = 'active' | 'done' | 'expired'

export interface QuestState {
  status: QuestStatus
  /** Period key for today: a day, a week start or "once". */
  period: string
  /** Inclusive day window the current period covers. */
  window: [DayKey, DayKey]
  /** Index of the current epic step (steps.length when all are done). */
  stepIndex: number
  /** Progress on the current condition, or null when it's ticked off manually. */
  progress: { current: number; target: number } | null
}

const FAR_FUTURE = '9999-12-31'

/** Which period a quest is in on `today`, and whether that period is still open. */
export function questPeriod(
  q: QuestFacts,
  today: DayKey,
  weekStartsOn: 0 | 1,
): { period: string; window: [DayKey, DayKey]; open: boolean } {
  switch (q.kind) {
    case 'daily': {
      const day = q.repeat ? today : q.startDay
      return { period: day, window: [day, day], open: day === today }
    }
    case 'weekly': {
      const week = startOfWeek(q.repeat ? today : q.startDay, weekStartsOn)
      return {
        period: week,
        window: [week, addDays(week, 6)],
        open: week === startOfWeek(today, weekStartsOn),
      }
    }
    case 'once':
    case 'epic': {
      const end = q.deadline ?? FAR_FUTURE
      return { period: 'once', window: [q.startDay, end], open: today <= end }
    }
  }
}

/** A skill plus all its descendants, so work in a child counts towards a parent's quest. */
export function skillWithDescendants(
  skillId: string,
  parents: ReadonlyMap<string, string | null>,
): Set<string> {
  const out = new Set([skillId])
  let grew = true
  while (grew) {
    grew = false
    for (const [id, parent] of parents) {
      if (parent && out.has(parent) && !out.has(id)) {
        out.add(id)
        grew = true
      }
    }
  }
  return out
}

/** Progress towards an automatic condition from entries logged after `since` within the window. */
export function conditionProgress(
  condition: Exclude<QuestCondition, { type: 'manual' }>,
  entries: readonly QuestEntry[],
  parents: ReadonlyMap<string, string | null>,
  window: [DayKey, DayKey],
  since: number,
): number {
  const skills = skillWithDescendants(condition.skillId, parents)
  let total = 0
  for (const e of entries) {
    if (!skills.has(e.skillId) || e.createdAt < since) continue
    if (e.dayKey < window[0] || e.dayKey > window[1]) continue
    if (condition.type === 'minutes') total += e.minutes ?? 0
    else if (condition.type === 'amount') total += e.amount ?? 0
    else total += 1
  }
  return total
}

export function questState(
  q: QuestFacts,
  completions: readonly CompletionFacts[],
  entries: readonly QuestEntry[],
  parents: ReadonlyMap<string, string | null>,
  today: DayKey,
  weekStartsOn: 0 | 1,
): QuestState {
  const { period, window, open } = questPeriod(q, today, weekStartsOn)
  const mine = completions.filter((c) => c.questId === q.id && c.period === period)
  const done = mine.some((c) => c.stepId === null)

  let stepIndex = 0
  let since = q.createdAt
  let condition = q.condition
  if (q.kind === 'epic') {
    for (const step of q.steps) {
      const c = mine.find((m) => m.stepId === step.id)
      if (!c) break
      stepIndex++
      since = c.createdAt
    }
    condition = q.steps[stepIndex]?.condition ?? { type: 'manual' }
  }

  const status: QuestStatus = done ? 'done' : open ? 'active' : 'expired'
  const progress =
    condition.type === 'manual'
      ? null
      : {
          current: conditionProgress(condition, entries, parents, window, since),
          target: condition.target,
        }
  return { status, period, window, stepIndex, progress }
}

/**
 * Completions that automatic conditions have earned but that aren't stored yet. At most one epic
 * step advances per call: the next step only counts entries logged after the previous one finished.
 */
export function dueCompletions(
  quests: readonly QuestFacts[],
  completions: readonly CompletionFacts[],
  entries: readonly QuestEntry[],
  parents: ReadonlyMap<string, string | null>,
  today: DayKey,
  weekStartsOn: 0 | 1,
  now: number,
  newId: () => string,
): CompletionFacts[] {
  const out: CompletionFacts[] = []
  for (const q of quests) {
    const s = questState(q, completions, entries, parents, today, weekStartsOn)
    if (s.status !== 'active' || !s.progress || s.progress.current < s.progress.target) continue
    const base = { questId: q.id, period: s.period, createdAt: now, dayKey: today }
    if (q.kind === 'epic') {
      const step = q.steps[s.stepIndex]!
      out.push({ ...base, id: newId(), stepId: step.id })
      if (s.stepIndex === q.steps.length - 1) out.push({ ...base, id: newId(), stepId: null })
    } else {
      out.push({ ...base, id: newId(), stepId: null })
    }
  }
  return out
}

/** Quest XP is split evenly between linked skills; a quest with no skills pays gold only. */
export function questRewards(
  quests: readonly QuestFacts[],
  completions: readonly CompletionFacts[],
): { bonuses: BonusFacts[]; gold: number } {
  const byId = new Map(quests.map((q) => [q.id, q]))
  const bonuses: BonusFacts[] = []
  let gold = 0
  for (const c of completions) {
    const q = byId.get(c.questId)
    if (!q || c.stepId !== null) continue
    gold += q.goldReward
    if (!q.skillIds.length || q.xpReward <= 0) continue
    const share = q.xpReward / q.skillIds.length
    for (const skillId of q.skillIds) {
      bonuses.push({
        id: `${c.id}:${skillId}`,
        skillId,
        xp: share,
        createdAt: c.createdAt,
        dayKey: c.dayKey,
      })
    }
  }
  return { bonuses, gold }
}
