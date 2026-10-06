import { addDays, clockMinutes, startOfWeek, weekday, type DayKey } from './dates'

export type HabitSchedule =
  | { type: 'daily' }
  /** 0 = Sunday … 6 = Saturday. */
  | { type: 'weekdays'; days: number[] }
  | { type: 'perWeek'; times: number }

export function isDueOn(schedule: HabitSchedule, day: DayKey): boolean {
  if (schedule.type === 'weekdays') return schedule.days.includes(weekday(day))
  return true
}

export interface HabitStats {
  /** Current streak in due days (or weeks for "X times a week"). */
  current: number
  longest: number
  unit: 'day' | 'week'
  dueToday: boolean
  doneToday: boolean
  /** Check-offs this week, for "X times a week" habits. */
  thisWeek: number
  /** Due days (or weeks) met, out of those so far. Today counts once it's done. */
  met: number
  due: number
  /** met ÷ due, 0–1; 0 before anything was due. */
  rate: number
}

/**
 * Walks forward from the habit's start. A due day (or a week, for weekly targets) that wasn't met
 * breaks the streak, except today or the current week, which is still in play.
 */
export function habitStats(
  schedule: HabitSchedule,
  checked: ReadonlySet<DayKey>,
  startDay: DayKey,
  today: DayKey,
  weekStartsOn: 0 | 1,
): HabitStats {
  const thisWeekStart = startOfWeek(today, weekStartsOn)
  let thisWeek = 0
  for (let d = thisWeekStart; d <= today; d = addDays(d, 1)) if (checked.has(d)) thisWeek++

  // Check-offs backfilled before the habit was created still count.
  let start = startDay
  for (const d of checked) if (d < start) start = d

  let current = 0
  let longest = 0
  let met = 0
  let due = 0
  const hit = () => {
    current++
    met++
    longest = Math.max(longest, current)
  }
  const rate = () => (due ? met / due : 0)

  if (schedule.type === 'perWeek') {
    for (let w = startOfWeek(start, weekStartsOn); w <= thisWeekStart; w = addDays(w, 7)) {
      let count = 0
      for (let i = 0; i < 7; i++) if (checked.has(addDays(w, i))) count++
      if (count >= schedule.times) {
        due++
        hit()
      } else if (w !== thisWeekStart) {
        due++
        current = 0
      }
    }
    return {
      current,
      longest,
      unit: 'week',
      dueToday: thisWeek < schedule.times,
      doneToday: checked.has(today),
      thisWeek,
      met,
      due,
      rate: rate(),
    }
  }

  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isDueOn(schedule, d)) continue
    if (checked.has(d)) {
      due++
      hit()
    } else if (d !== today) {
      due++
      current = 0
    }
  }
  return {
    current,
    longest,
    unit: 'day',
    dueToday: isDueOn(schedule, today),
    doneToday: checked.has(today),
    thisWeek,
    met,
    due,
    rate: rate(),
  }
}

export function describeSchedule(schedule: HabitSchedule): string {
  if (schedule.type === 'daily') return 'Every day'
  if (schedule.type === 'perWeek') return `${schedule.times}× a week`
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const days = [...schedule.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays'
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends'
  return days.map((d) => names[d]).join(', ')
}

/**
 * Habit XP is deliberately modest: a check-off is worth about five minutes of real practice, and
 * a long streak adds at most half again.
 */
export const HABIT_XP = { base: 10, perStreakStep: 0.05, cap: 0.5 }

/**
 * XP for each checked day of one habit. The bonus grows with the streak as it stood on that day
 * (consecutive due days for daily and weekday habits, consecutive weeks met for weekly targets).
 */
export function habitCheckXp(
  schedule: HabitSchedule,
  checked: ReadonlySet<DayKey>,
  startDay: DayKey,
  weekStartsOn: 0 | 1 = 1,
): Map<DayKey, number> {
  const out = new Map<DayKey, number>()
  const days = [...checked].sort()
  if (!days.length) return out
  const first = days[0]! < startDay ? days[0]! : startDay
  const last = days[days.length - 1]!
  const xp = (streakSteps: number) =>
    Math.round(HABIT_XP.base * (1 + Math.min(HABIT_XP.cap, HABIT_XP.perStreakStep * streakSteps)))

  if (schedule.type === 'perWeek') {
    let weeksMet = 0
    for (let w = startOfWeek(first, weekStartsOn); w <= last; w = addDays(w, 7)) {
      let count = 0
      for (let i = 0; i < 7; i++) {
        const d = addDays(w, i)
        if (!checked.has(d)) continue
        count++
        out.set(d, xp(weeksMet))
      }
      weeksMet = count >= schedule.times ? weeksMet + 1 : 0
    }
    return out
  }

  let streak = 0
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const due = isDueOn(schedule, d)
    if (checked.has(d)) {
      if (due) streak++
      out.set(d, xp(Math.max(0, streak - 1)))
    } else if (due) {
      streak = 0
    }
  }
  return out
}

/** The parts of a habit the time prompts need. */
export interface TimedHabit {
  id: string
  kind: 'do' | 'avoid'
  schedule: HabitSchedule
  startDay: DayKey
  timeCondition?: { type: 'before' | 'after'; time: string } | null
}

export interface HabitPrompt {
  habitId: string
  /** The day being asked about: today, or yesterday for an "avoid after" habit. */
  dayKey: DayKey
  /** When the reminder is due, as minutes after midnight on the day it's asked. */
  at: number
}

/**
 * Which timed habits to ask about now, and for which day:
 * - "before 08:00": from 08:00, about today, if it's due and not ticked (the window has closed).
 * - "after 18:00", something to do: from 18:00, about today (it's time to do it).
 * - "after 22:00", something to avoid: only the night can answer that, so the next morning asks
 *   about yesterday (from `morning`, 07:00 by default, so nobody is pinged at midnight).
 */
export function habitPrompts(
  habits: readonly TimedHabit[],
  checked: ReadonlyMap<string, ReadonlySet<DayKey>>,
  today: DayKey,
  minutesNow: number,
  morning = 7 * 60,
  /** When the day ends, in minutes: times before it belong to the night (00:30 is 24:30). */
  dayEnd = 0,
): HabitPrompt[] {
  const out: HabitPrompt[] = []
  const yesterday = addDays(today, -1)
  for (const h of habits) {
    const t = h.timeCondition
    if (!t) continue
    const done = checked.get(h.id) ?? new Set<DayKey>()
    const ask = (day: DayKey, at: number) => {
      if (day < h.startDay || !isDueOn(h.schedule, day) || done.has(day)) return
      if (minutesNow >= at) out.push({ habitId: h.id, dayKey: day, at })
    }
    if (t.type === 'after' && h.kind === 'avoid') ask(yesterday, morning)
    else {
      const at = clockMinutes(t.time)
      ask(today, at < dayEnd ? at + 1440 : at)
    }
  }
  return out
}
