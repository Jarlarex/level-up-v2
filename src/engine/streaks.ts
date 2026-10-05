import { addDays, type DayKey } from './dates'

export const FREEZE_EVERY_DAYS = 7
export const MAX_FREEZES = 3

export interface StreakState {
  current: number
  longest: number
  freezes: number
  /** Days a freeze was used to bridge a gap. */
  frozenDays: DayKey[]
  /** True when the streak is alive but nothing has been done today yet. */
  atRisk: boolean
  /** Every streak that ended, for the streak history chart. */
  history: { start: DayKey; end: DayKey; length: number }[]
}

/**
 * Simulates the global streak day by day from the first active day to today. A freeze is earned
 * each time the streak reaches a multiple of 7 (max 3 banked) and spent automatically on a missed
 * day. Today is never counted as missed.
 */
export function computeStreak(activeDays: ReadonlySet<DayKey>, today: DayKey): StreakState {
  const state: StreakState = {
    current: 0,
    longest: 0,
    freezes: 0,
    frozenDays: [],
    atRisk: false,
    history: [],
  }
  const sorted = [...activeDays].filter((d) => d <= today).sort()
  const first = sorted[0]
  if (!first) return state

  let runStart: DayKey | null = null
  let lastCounted: DayKey | null = null

  const endRun = () => {
    if (runStart && lastCounted && state.current > 0) {
      state.history.push({ start: runStart, end: lastCounted, length: state.current })
    }
    state.current = 0
    runStart = null
  }

  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (activeDays.has(day)) {
      if (state.current === 0) runStart = day
      state.current++
      lastCounted = day
      state.longest = Math.max(state.longest, state.current)
      if (state.current % FREEZE_EVERY_DAYS === 0 && state.freezes < MAX_FREEZES) state.freezes++
    } else if (day === today) {
      state.atRisk = state.current > 0
    } else if (state.current > 0 && state.freezes > 0) {
      state.freezes--
      state.frozenDays.push(day)
    } else if (state.current > 0) {
      endRun()
    }
  }

  return state
}
