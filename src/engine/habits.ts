import { addDays, startOfWeek, weekday, type DayKey } from './dates'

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
  const hit = () => {
    current++
    longest = Math.max(longest, current)
  }

  if (schedule.type === 'perWeek') {
    for (let w = startOfWeek(start, weekStartsOn); w <= thisWeekStart; w = addDays(w, 7)) {
      let count = 0
      for (let i = 0; i < 7; i++) if (checked.has(addDays(w, i))) count++
      if (count >= schedule.times) hit()
      else if (w !== thisWeekStart) current = 0
    }
    return {
      current,
      longest,
      unit: 'week',
      dueToday: thisWeek < schedule.times,
      doneToday: checked.has(today),
      thisWeek,
    }
  }

  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isDueOn(schedule, d)) continue
    if (checked.has(d)) hit()
    else if (d !== today) current = 0
  }
  return {
    current,
    longest,
    unit: 'day',
    dueToday: isDueOn(schedule, today),
    doneToday: checked.has(today),
    thisWeek,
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
