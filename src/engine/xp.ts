import type { XpConfig } from './config'
import { addDays, daysBetween, type DayKey } from './dates'
import type { EntryFacts, SkillRules, XpBreakdown, XpStep } from './types'

/** What the skill's history looked like at the moment an entry was logged. */
export interface SkillHistoryContext {
  /** Days with activity in this skill, from entries logged earlier. */
  activeDays: ReadonlySet<DayKey>
  /** Effort minutes already logged in this skill per day. */
  effortByDay: ReadonlyMap<DayKey, number>
  /** Longest previous session in minutes, or null if none. */
  bestMinutes: number | null
  /** Biggest previous amount, or null if none. */
  bestAmount: number | null
  /** Most recent activity day before this entry, or null if never practised. */
  lastActiveDay: DayKey | null
  prestigeStars: number
}

export const EMPTY_HISTORY: SkillHistoryContext = {
  activeDays: new Set(),
  effortByDay: new Map(),
  bestMinutes: null,
  bestAmount: null,
  lastActiveDay: null,
  prestigeStars: 0,
}

export function baseXp(
  skill: SkillRules,
  entry: Pick<EntryFacts, 'minutes' | 'amount'>,
  config: XpConfig,
): number {
  const minutes = entry.minutes ?? 0
  const amount = entry.amount ?? 0
  switch (skill.mode) {
    case 'time':
      return minutes * config.timeRate
    case 'amount':
      return amount * skill.xpPerUnit
    case 'session':
      return skill.sessionXp ?? config.sessionXp
    case 'timeAmount':
      return minutes * config.timeRate + amount * skill.xpPerUnit
  }
}

/** Consecutive active days immediately before `day`. */
export function priorStreak(activeDays: ReadonlySet<DayKey>, day: DayKey): number {
  let count = 0
  let cursor = addDays(day, -1)
  while (activeDays.has(cursor)) {
    count++
    cursor = addDays(cursor, -1)
  }
  return count
}

/**
 * Average multiplier over the effort interval [already, already + effort), so an entry that
 * straddles a threshold is priced proportionally.
 */
export function diminishingFactor(already: number, effort: number, config: XpConfig): number {
  const [t1, t2] = config.diminishingThresholds
  const [f1, f2] = config.diminishingFactors
  if (effort <= 0) return already >= t2 ? f2 : already >= t1 ? f1 : 1
  const bands: [number, number, number][] = [
    [0, t1, 1],
    [t1, t2, f1],
    [t2, Infinity, f2],
  ]
  const start = already
  const end = already + effort
  let weighted = 0
  for (const [lo, hi, f] of bands) {
    const overlap = Math.max(0, Math.min(end, hi) - Math.max(start, lo))
    weighted += overlap * f
  }
  return weighted / effort
}

export function computeEntryXp(
  skill: SkillRules,
  entry: EntryFacts,
  history: SkillHistoryContext,
  config: XpConfig,
): XpBreakdown {
  const base = entry.base ?? baseXp(skill, entry, config)
  const effortMinutes =
    entry.effort ?? entry.minutes ?? (config.timeRate > 0 ? base / config.timeRate : 0)
  const backdated = entry.dayKey < entry.loggedDayKey

  const steps: XpStep[] = []
  let xp = base
  const apply = (kind: XpStep['kind'], factor: number) => {
    xp *= factor
    steps.push({ kind, factor, xpAfter: xp })
  }

  apply('difficulty', config.difficulty[entry.difficulty])

  if (!backdated) {
    const streak = priorStreak(history.activeDays, entry.dayKey)
    if (streak > 0) {
      apply('streak', 1 + Math.min(config.streakBonusCap, streak * config.streakBonusPerDay))
    }
    if (!history.activeDays.has(entry.dayKey)) apply('firstOfDay', 1 + config.firstOfDayBonus)
  }

  const beatMinutes =
    entry.minutes !== undefined &&
    history.bestMinutes !== null &&
    entry.minutes > history.bestMinutes
  const beatAmount =
    entry.amount !== undefined && history.bestAmount !== null && entry.amount > history.bestAmount
  if (beatMinutes || beatAmount) apply('personalBest', 1 + config.personalBestBonus)

  if (
    skill.rustEnabled &&
    history.lastActiveDay !== null &&
    daysBetween(history.lastActiveDay, entry.dayKey) >= config.rustIdleDays
  ) {
    apply('rust', 1 + config.rustBonus)
  }

  if (history.prestigeStars > 0) {
    apply('prestige', 1 + history.prestigeStars * config.prestigeBonusPerStar)
  }

  const already = history.effortByDay.get(entry.dayKey) ?? 0
  const dim = diminishingFactor(already, effortMinutes, config)
  if (dim < 1) apply('diminishing', dim)

  return { base, steps, total: Math.round(xp), effortMinutes }
}
