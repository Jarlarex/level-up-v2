import { describe, expect, it } from 'vitest'
import {
  DAILY_BODY,
  HABIT_LAST_NIGHT,
  HABIT_NOW,
  planReminders,
  streakBody,
  type ReminderWorld,
} from './reminderPlan'

// Thursday 8 October 2026; times are local, as the phone books them.
const TODAY = '2026-10-08'
const at = (day: number, h: number, m = 0) => new Date(2026, 9, day, h, m).getTime()

const world = (patch: Partial<ReminderWorld> = {}): ReminderWorld => ({
  today: TODAY,
  settings: {
    dayEndsAt: '04:00',
    reminders: { daily: false, time: '20:00', streakAtRisk: false },
  },
  entries: [],
  streak: { current: 0, atRisk: false },
  habits: [],
  checks: [],
  ...patch,
})

const reminders = (daily: boolean, streakAtRisk: boolean, time = '20:00') => ({
  dayEndsAt: '04:00',
  reminders: { daily, time, streakAtRisk },
})

const habit = (patch: Partial<ReminderWorld['habits'][number]> = {}) => ({
  id: 'h1',
  title: 'Stretch',
  kind: 'do' as const,
  schedule: { type: 'daily' as const },
  startDay: '2026-01-01',
  timeCondition: { type: 'after' as const, time: '18:00' },
  archived: false,
  ...patch,
})

describe('planReminders', () => {
  it('books the daily reminder for each of the next 7 days, skipping today once logged', () => {
    const morning = at(8, 9)
    const plan = planReminders(world({ settings: reminders(true, false) }), morning)
    expect(plan.map((r) => r.at)).toEqual([8, 9, 10, 11, 12, 13, 14].map((d) => at(d, 20)))
    expect(plan[0]).toMatchObject({ title: 'Level Up', body: DAILY_BODY, route: '#/log' })

    const logged = world({ settings: reminders(true, false), entries: [{ dayKey: TODAY }] })
    expect(planReminders(logged, morning)[0]!.at).toBe(at(9, 20))
  })

  it('leaves out anything already past, and books nothing when reminders are off', () => {
    const plan = planReminders(world({ settings: reminders(true, false) }), at(8, 21))
    expect(plan[0]!.at).toBe(at(9, 20))
    expect(planReminders(world(), at(8, 9))).toEqual([])
  })

  it('puts a time before the day ends on that day’s night', () => {
    // With the day ending at 04:00, a 01:00 reminder for Thursday rings early on Friday.
    const plan = planReminders(world({ settings: reminders(true, false, '01:00') }), at(8, 9))
    expect(plan[0]!.at).toBe(at(9, 1))
  })

  it('nudges about the streak tonight while it waits on today, or tomorrow once today is logged', () => {
    const waiting = world({
      settings: reminders(false, true),
      streak: { current: 5, atRisk: true },
    })
    expect(planReminders(waiting, at(8, 9))).toEqual([
      expect.objectContaining({ at: at(8, 21), title: 'Streak at risk', body: streakBody(5) }),
    ])

    const logged = world({
      settings: reminders(false, true),
      streak: { current: 6, atRisk: false },
      entries: [{ dayKey: TODAY }],
    })
    expect(planReminders(logged, at(8, 9))).toEqual([
      expect.objectContaining({ at: at(9, 21), body: streakBody(6) }),
    ])
  })

  it('leaves a one-day streak alone', () => {
    const plan = planReminders(
      world({ settings: reminders(false, true), streak: { current: 1, atRisk: true } }),
      at(8, 9),
    )
    expect(plan).toEqual([])
  })

  it('asks about a timed habit when it’s due and not ticked, under its discreet name', () => {
    const plan = planReminders(
      world({
        habits: [
          habit({
            displayName: 'S',
            // Weekdays only: Thursday, Friday, then Monday to Wednesday.
            schedule: { type: 'weekdays', days: [1, 2, 3, 4, 5] },
          }),
        ],
        checks: [{ habitId: 'h1', dayKey: '2026-10-09' }],
      }),
      at(8, 9),
    )
    expect(plan.map((r) => r.at)).toEqual([8, 12, 13, 14].map((d) => at(d, 18)))
    expect(plan[0]).toMatchObject({ title: 'S', body: HABIT_NOW, route: '#/' })
  })

  it('asks about an "avoid after" habit the next morning, about the night before', () => {
    const plan = planReminders(
      world({
        habits: [habit({ kind: 'avoid', timeCondition: { type: 'after', time: '22:00' } })],
        checks: [{ habitId: 'h1', dayKey: '2026-10-08' }],
      }),
      at(8, 6),
    )
    // Thursday 07:00 asks about Wednesday; Friday's, about Thursday, is already ticked.
    expect(plan.map((r) => r.at)).toEqual([8, 10, 11, 12, 13, 14].map((d) => at(d, 7)))
    expect(plan[0]!.body).toBe(HABIT_LAST_NIGHT)
  })

  it('skips archived habits, habits without a time, and days before a habit starts', () => {
    const plan = planReminders(
      world({
        habits: [
          habit({ id: 'old', archived: true }),
          habit({ id: 'untimed', timeCondition: null }),
          habit({ id: 'new', startDay: '2026-10-13' }),
        ],
      }),
      at(8, 9),
    )
    expect(plan.map((r) => r.at)).toEqual([at(13, 18), at(14, 18)])
  })

  it('keeps each reminder’s id from one plan to the next, with no two alike', () => {
    const w = world({ settings: reminders(true, false), habits: [habit()] })
    const first = planReminders(w, at(8, 9))
    const later = planReminders(w, at(8, 19))
    expect(new Set(first.map((r) => r.id)).size).toBe(first.length)
    // At 19:00 the 18:00 check-in has passed; the rest keep their ids.
    expect(later.map((r) => r.id)).toEqual(first.slice(1).map((r) => r.id))
    for (const r of first) expect(r.id).toBeGreaterThan(0)
  })
})
