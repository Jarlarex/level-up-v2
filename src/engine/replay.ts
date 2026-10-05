import type { XpConfig } from './config'
import type { DayKey } from './dates'
import { MAX_LEVEL, levelFromXp, type LevelInfo } from './levels'
import type { EntryFacts, PrestigeFacts, SkillRules, XpBreakdown } from './types'
import { computeEntryXp, type SkillHistoryContext } from './xp'

export interface LevelUpEvent {
  skillId: string
  level: number
  /** Prestige cycle the level was reached in (0 before any prestige). */
  cycle: number
  at: number
  dayKey: DayKey
  /** The entry that caused it. */
  entryId: string
}

export interface SkillProgress {
  skillId: string
  /** XP earned by this skill's own entries. */
  ownXp: number
  /** XP passed up from descendants. */
  inheritedXp: number
  totalXp: number
  prestige: number
  /** Total XP at the moment of the latest prestige; levels count from here. */
  xpAtPrestige: number
  level: LevelInfo
  activeDays: Set<DayKey>
  lastActiveDay: DayKey | null
  bestMinutes: number | null
  bestAmount: number | null
  entryCount: number
  totalMinutes: number
}

export interface ReplayResult {
  entryXp: Map<string, XpBreakdown>
  skills: Map<string, SkillProgress>
  levelUps: LevelUpEvent[]
  /** Prestige events that were ignored because the skill wasn't at the cap. */
  rejectedPrestiges: string[]
  /** Each skill's history after the last event, for pricing a new entry exactly as replay would. */
  history: Map<string, SkillHistoryContext>
}

interface MutableHistory extends SkillHistoryContext {
  activeDays: Set<DayKey>
  effortByDay: Map<DayKey, number>
}

/**
 * Replays the whole log in the order things were logged and derives every number from it.
 * Pure: same inputs, same outputs.
 */
export function replay(
  skillRules: readonly SkillRules[],
  entries: readonly EntryFacts[],
  prestiges: readonly PrestigeFacts[],
  config: XpConfig,
): ReplayResult {
  const rules = new Map(skillRules.map((s) => [s.id, s]))
  const progress = new Map<string, SkillProgress>()
  const history = new Map<string, MutableHistory>()

  for (const s of skillRules) {
    progress.set(s.id, {
      skillId: s.id,
      ownXp: 0,
      inheritedXp: 0,
      totalXp: 0,
      prestige: 0,
      xpAtPrestige: 0,
      level: levelFromXp(0, config.levelCurve),
      activeDays: new Set(),
      lastActiveDay: null,
      bestMinutes: null,
      bestAmount: null,
      entryCount: 0,
      totalMinutes: 0,
    })
    history.set(s.id, {
      activeDays: new Set(),
      effortByDay: new Map(),
      bestMinutes: null,
      bestAmount: null,
      lastActiveDay: null,
      prestigeStars: 0,
    })
  }

  type Event = { kind: 'entry'; e: EntryFacts } | { kind: 'prestige'; p: PrestigeFacts }
  const events: Event[] = [
    ...entries.map((e): Event => ({ kind: 'entry', e })),
    ...prestiges.map((p): Event => ({ kind: 'prestige', p })),
  ]
  const at = (ev: Event) => (ev.kind === 'entry' ? ev.e.createdAt : ev.p.createdAt)
  const id = (ev: Event) => (ev.kind === 'entry' ? ev.e.id : ev.p.id)
  events.sort((a, b) => at(a) - at(b) || (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0))

  const entryXp = new Map<string, XpBreakdown>()
  const levelUps: LevelUpEvent[] = []
  const rejectedPrestiges: string[] = []

  const addXp = (skillId: string, xp: number, own: boolean, entry: EntryFacts) => {
    const p = progress.get(skillId)!
    const before = p.level.level
    if (own) p.ownXp += xp
    else p.inheritedXp += xp
    p.totalXp += xp
    p.level = levelFromXp(p.totalXp - p.xpAtPrestige, config.levelCurve)
    for (let l = before + 1; l <= p.level.level; l++) {
      levelUps.push({
        skillId,
        level: l,
        cycle: p.prestige,
        at: entry.createdAt,
        dayKey: entry.dayKey,
        entryId: entry.id,
      })
    }
  }

  for (const ev of events) {
    if (ev.kind === 'prestige') {
      const p = progress.get(ev.p.skillId)
      if (!p || p.level.level < MAX_LEVEL) {
        rejectedPrestiges.push(ev.p.id)
        continue
      }
      p.prestige++
      p.xpAtPrestige = p.totalXp
      p.level = levelFromXp(0, config.levelCurve)
      history.get(ev.p.skillId)!.prestigeStars = p.prestige
      continue
    }

    const entry = ev.e
    const skill = rules.get(entry.skillId)
    if (!skill) continue
    const h = history.get(skill.id)!
    const breakdown = computeEntryXp(skill, entry, h, config)
    entryXp.set(entry.id, breakdown)

    // Update this skill's history for entries logged later.
    h.activeDays.add(entry.dayKey)
    h.effortByDay.set(
      entry.dayKey,
      (h.effortByDay.get(entry.dayKey) ?? 0) + breakdown.effortMinutes,
    )
    if (entry.minutes !== undefined) h.bestMinutes = Math.max(h.bestMinutes ?? 0, entry.minutes)
    if (entry.amount !== undefined) h.bestAmount = Math.max(h.bestAmount ?? 0, entry.amount)
    if (h.lastActiveDay === null || entry.dayKey > h.lastActiveDay) h.lastActiveDay = entry.dayKey

    const p = progress.get(skill.id)!
    p.entryCount++
    p.totalMinutes += entry.minutes ?? 0
    p.bestMinutes = h.bestMinutes
    p.bestAmount = h.bestAmount
    p.activeDays.add(entry.dayKey)
    p.lastActiveDay = h.lastActiveDay

    addXp(skill.id, breakdown.total, true, entry)

    // Pass a share up the tree, halving at each level. Guard against cycles in bad data.
    const seen = new Set([skill.id])
    let share = breakdown.total
    let parentId = skill.parentId
    while (parentId && !seen.has(parentId) && progress.has(parentId)) {
      seen.add(parentId)
      share *= config.parentShare
      addXp(parentId, share, false, entry)
      const parent = progress.get(parentId)!
      parent.activeDays.add(entry.dayKey)
      if (parent.lastActiveDay === null || entry.dayKey > parent.lastActiveDay) {
        parent.lastActiveDay = entry.dayKey
      }
      parentId = rules.get(parentId)?.parentId ?? null
    }
  }

  return { entryXp, skills: progress, levelUps, rejectedPrestiges, history }
}
