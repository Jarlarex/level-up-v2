import { addDays, clockMinutes, isDueOn, type DayKey, type StreakState } from '../engine'
import { habitLabel } from './habits'
import type { Entry, Habit, HabitCheck, Settings } from './types'

/** Evening hour after which an unbroken-but-at-risk streak gets a nudge. */
export const STREAK_NUDGE_HOUR = 21
/** An "avoid after" habit is asked about the next morning, so nobody is pinged at midnight. */
const MORNING = 7 * 60
/** How far ahead the Android app books reminders. Opening the app books the days after. */
export const PLAN_DAYS = 7

export const DAILY_TITLE = 'Level Up'
export const DAILY_BODY = 'Nothing logged yet today. Even ten minutes counts.'
export const STREAK_TITLE = 'Streak at risk'
export const streakBody = (days: number) =>
  `Your ${days}-day streak ends at midnight unless you log something.`
export const HABIT_NOW = 'Time to check in. Open Level Up to tick it.'
export const HABIT_LAST_NIGHT = 'How did last night go? Open Level Up to tick it.'

/** A notification booked ahead with the system, so it arrives with the app closed. */
export interface PlannedReminder {
  /** The same reminder keeps its id, so booking again replaces it instead of doubling it. */
  id: number
  /** When, in epoch ms. */
  at: number
  title: string
  body: string
  /** Where tapping it lands, as a hash route. */
  route: string
}

/** The parts of the World reminders depend on. */
export interface ReminderWorld {
  today: DayKey
  settings: Pick<Settings, 'reminders' | 'dayEndsAt'>
  entries: readonly Pick<Entry, 'dayKey'>[]
  streak: Pick<StreakState, 'current' | 'atRisk'>
  habits: readonly Pick<
    Habit,
    'id' | 'title' | 'displayName' | 'kind' | 'schedule' | 'startDay' | 'timeCondition' | 'archived'
  >[]
  checks: readonly Pick<HabitCheck, 'habitId' | 'dayKey'>[]
}

/** Local time `minutes` after the midnight that starts `day`; 1,500 is 01:00 the next morning. */
function instant(day: DayKey, minutes: number): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d, 0, minutes).getTime()
}

/** A stable id from a key: FNV-1a, kept to a positive 31-bit number (Android's are Java ints). */
function idFor(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
  return h & 0x7fffffff || 1
}

/**
 * Every reminder due in the next `days` days, after `now`, by the same rules the open app uses
 * (useReminders): the daily nudge if nothing's logged, the streak nudge at 21:00 on the night
 * it would end, and timed habits' check-ins as habitPrompts asks them. Anything the user does
 * changes the World, and the app books the plan again.
 */
export function planReminders(w: ReminderWorld, now: number, days = PLAN_DAYS): PlannedReminder[] {
  const planned: (Omit<PlannedReminder, 'id'> & { key: string })[] = []
  const { reminders } = w.settings
  const dayEnd = clockMinutes(w.settings.dayEndsAt)
  // A clock time before the day ends belongs to that day's night: with 04:00, 01:00 is 25:00.
  const onDay = (time: string) => {
    const m = clockMinutes(time)
    return m < dayEnd ? m + 1440 : m
  }
  const loggedToday = w.entries.some((e) => e.dayKey === w.today)
  const ahead = Array.from({ length: days }, (_, i) => addDays(w.today, i))

  if (reminders.daily)
    for (const day of ahead) {
      if (day === w.today && loggedToday) continue
      planned.push({
        key: `daily|${day}`,
        at: instant(day, onDay(reminders.time)),
        title: DAILY_TITLE,
        body: DAILY_BODY,
        route: '#/log',
      })
    }

  // Tonight if the streak is waiting on today; tomorrow night if today's log carried it on.
  const { current, atRisk } = w.streak
  const streakNight = loggedToday ? addDays(w.today, 1) : atRisk ? w.today : null
  if (reminders.streakAtRisk && current >= 2 && streakNight)
    planned.push({
      key: `streak|${streakNight}`,
      at: instant(streakNight, STREAK_NUDGE_HOUR * 60),
      title: STREAK_TITLE,
      body: streakBody(current),
      route: '#/log',
    })

  const checked = new Set(w.checks.map((c) => `${c.habitId}|${c.dayKey}`))
  for (const h of w.habits) {
    const t = h.timeCondition
    if (h.archived || !t) continue
    const lastNight = t.type === 'after' && h.kind === 'avoid'
    for (const day of ahead) {
      const about = lastNight ? addDays(day, -1) : day
      if (about < h.startDay || !isDueOn(h.schedule, about) || checked.has(`${h.id}|${about}`))
        continue
      planned.push({
        key: `habit|${h.id}|${about}`,
        at: instant(day, lastNight ? MORNING : onDay(t.time)),
        title: habitLabel(h),
        body: lastNight ? HABIT_LAST_NIGHT : HABIT_NOW,
        route: '#/',
      })
    }
  }

  return planned
    .filter((r) => r.at > now)
    .sort((a, b) => a.at - b.at)
    .map(({ key, ...r }) => ({ id: idFor(key), ...r }))
}
