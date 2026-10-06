import { addDays, daysBetween, type DayKey, type QuestCondition } from '../engine'
import { getDailyState, questCompletions, quests, setDailyState } from './repositories'
import { commit, type ChangeDiff } from './services'
import type { Quest, Skill } from './types'
import { Snapshot, type Undoable } from './undo'
import { currentDay } from './today'

export type QuestDraft = Pick<
  Quest,
  | 'title'
  | 'notes'
  | 'kind'
  | 'repeat'
  | 'deadline'
  | 'condition'
  | 'steps'
  | 'skillIds'
  | 'xpReward'
  | 'goldReward'
>

export const SUGGESTED_REWARD = { xp: 30, gold: 10 }

function validate(d: QuestDraft) {
  if (!d.title.trim()) throw new Error('Give the quest a title.')
  if (d.kind === 'epic' && d.steps.length < 2) throw new Error('An epic needs at least two steps.')
  if (d.kind === 'epic' && d.steps.some((s) => !s.title.trim())) {
    throw new Error('Give every step a title.')
  }
  const conditions = d.kind === 'epic' ? d.steps.map((s) => s.condition) : [d.condition]
  for (const c of conditions) {
    if (c.type !== 'manual' && !(c.target > 0)) throw new Error('Targets must be above zero.')
  }
  if (d.xpReward < 0 || d.goldReward < 0) throw new Error('Rewards can’t be negative.')
}

export async function createQuest(draft: QuestDraft, now = Date.now()): Promise<Quest> {
  validate(draft)
  const { result } = await commit(now, (before) =>
    quests.create(
      {
        ...draft,
        title: draft.title.trim(),
        startDay: before.today,
        source: { type: 'user' },
        archived: false,
      },
      now,
    ),
  )
  return result
}

/** Epic steps are fixed once the first one is done; title, rewards and deadline stay editable. */
export async function updateQuest(id: string, draft: QuestDraft, now = Date.now()) {
  validate(draft)
  const existing = await quests.get(id)
  if (!existing) throw new Error('Quest not found')
  const started = (await questCompletions.all()).some((c) => c.questId === id && c.stepId)
  if (
    existing.kind === 'epic' &&
    started &&
    JSON.stringify(existing.steps) !== JSON.stringify(draft.steps)
  ) {
    throw new Error('Steps can’t be changed once an epic has begun.')
  }
  return (await commit(now, () => quests.update(id, { ...draft, title: draft.title.trim() }, now)))
    .diff
}

/** Deleting a quest keeps what it already paid: completions are permanent. */
export async function deleteQuest(id: string, now = Date.now()): Promise<Undoable> {
  const snapshot = new Snapshot()
  await snapshot.keep('quests', [id])
  await quests.remove(id, now)
  return { undo: () => snapshot.restore() }
}

/** Ticks off a manual quest (or the current manual epic step) for the current period. */
export async function completeQuest(id: string, now = Date.now()): Promise<ChangeDiff> {
  return (
    await commit(now, async (before) => {
      const q = before.quests.find((x) => x.id === id)
      const s = before.questStates.get(id)
      if (!q || !s || s.status !== 'active') throw new Error('This quest can’t be completed now.')
      const step = q.kind === 'epic' ? q.steps[s.stepIndex] : undefined
      const condition = step ? step.condition : q.condition
      if (condition.type !== 'manual') throw new Error('This quest completes itself when you log.')
      const base = { questId: id, period: s.period, dayKey: before.today }
      if (step) await questCompletions.create({ ...base, stepId: step.id }, now)
      if (!step || s.stepIndex === q.steps.length - 1) {
        await questCompletions.create({ ...base, stepId: null }, now + 1)
      }
    })
  ).diff
}

/** Undoes today's manual tick on a non-epic quest. Automatic completions can't be undone. */
export async function uncompleteQuest(id: string, now = Date.now()): Promise<ChangeDiff> {
  return (
    await commit(now, async (before) => {
      const q = before.quests.find((x) => x.id === id)
      const s = before.questStates.get(id)
      if (!q || !s || q.kind === 'epic' || q.condition.type !== 'manual') return
      const c = before.completions.find((x) => x.questId === id && x.period === s.period)
      if (c && c.dayKey === before.today) await questCompletions.remove(c.id, now)
    })
  ).diff
}

export function suggestionTitle(skill: Skill, daysSince: number | null): string {
  if (daysSince === null) return `First steps in ${skill.name}`
  if (daysSince >= 3) return `It’s been ${daysSince} days: back to ${skill.name}`
  return `Keep ${skill.name} going`
}

export function suggestionCondition(skill: Skill): QuestCondition {
  return skill.mode === 'time' || skill.mode === 'timeAmount'
    ? { type: 'minutes', target: 20, skillId: skill.id }
    : { type: 'sessions', target: 1, skillId: skill.id }
}

/** Accepting a suggestion creates a one-day daily that completes itself when you log the skill. */
export async function acceptSuggestion(skill: Skill, daysSince: number | null, now = Date.now()) {
  return commit(now, (before) =>
    quests.create(
      {
        title: suggestionTitle(skill, daysSince),
        notes: '',
        kind: 'daily',
        repeat: false,
        startDay: before.today,
        deadline: null,
        condition: suggestionCondition(skill),
        steps: [],
        skillIds: [skill.id],
        xpReward: SUGGESTED_REWARD.xp,
        goldReward: SUGGESTED_REWARD.gold,
        source: { type: 'suggested', skillId: skill.id },
        archived: false,
      },
      now,
    ),
  )
}

/** One reroll per day. */
export async function rerollSuggestions(today?: DayKey) {
  today ??= await currentDay()
  const state = await getDailyState(today)
  if (state.variant === 0) await setDailyState({ ...state, variant: 1 })
}

export async function dismissSuggestion(skillId: string, today?: DayKey) {
  today ??= await currentDay()
  const state = await getDailyState(today)
  await setDailyState({ ...state, dismissed: [...state.dismissed, skillId] })
}

/** Days left until a deadline (0 = due today), or null for none. */
export function daysLeft(deadline: DayKey | null, today: DayKey): number | null {
  return deadline === null ? null : daysBetween(today, deadline)
}

export function defaultDeadline(today: DayKey): DayKey {
  return addDays(today, 7)
}
