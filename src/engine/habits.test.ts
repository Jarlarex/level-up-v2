import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import { HABIT_XP, habitCheckXp, habitPrompts, habitStats, type HabitSchedule } from './habits'

const daily: HabitSchedule = { type: 'daily' }
// 2026-03-09 is a Monday.
const MON = '2026-03-09'
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i))

describe('habitStats', () => {
  it('counts current and best streaks, and today is still in play', () => {
    const checked = new Set([...days('2026-03-01', 3), ...days('2026-03-06', 4)])
    const s = habitStats(daily, checked, '2026-03-01', '2026-03-10', 1)
    // 1–3 done, 4–5 missed, 6–9 done, today not yet.
    expect(s).toMatchObject({ current: 4, longest: 4, doneToday: false, dueToday: true })
    expect(s.met).toBe(7)
    expect(s.due).toBe(9)
    expect(s.rate).toBeCloseTo(7 / 9)
  })

  it('counts today once it is ticked', () => {
    const s = habitStats(daily, new Set(['2026-03-10']), '2026-03-10', '2026-03-10', 1)
    expect(s).toMatchObject({ current: 1, met: 1, due: 1, rate: 1 })
  })

  it('only counts due days for chosen weekdays', () => {
    const mwf: HabitSchedule = { type: 'weekdays', days: [1, 3, 5] }
    const checked = new Set([MON, '2026-03-11', '2026-03-13'])
    const s = habitStats(mwf, checked, MON, '2026-03-15', 1)
    expect(s).toMatchObject({ current: 3, longest: 3, met: 3, due: 3, dueToday: false })
  })

  it('has a zero rate before anything was due', () => {
    expect(habitStats(daily, new Set(), '2026-03-10', '2026-03-10', 1).rate).toBe(0)
  })
})

describe('habitCheckXp', () => {
  it('starts at the base and grows with the streak up to the cap', () => {
    const checked = new Set(days('2026-01-01', 30))
    const xp = habitCheckXp(daily, checked, '2026-01-01')
    expect(xp.get('2026-01-01')).toBe(HABIT_XP.base)
    expect(xp.get('2026-01-02')).toBe(Math.round(HABIT_XP.base * (1 + HABIT_XP.perStreakStep)))
    expect(xp.get('2026-01-30')).toBe(Math.round(HABIT_XP.base * (1 + HABIT_XP.cap)))
    expect(Math.max(...xp.values())).toBe(Math.round(HABIT_XP.base * (1 + HABIT_XP.cap)))
  })

  it('resets the bonus after a missed due day', () => {
    const checked = new Set([...days('2026-01-01', 5), '2026-01-07'])
    const xp = habitCheckXp(daily, checked, '2026-01-01')
    expect(xp.get('2026-01-07')).toBe(HABIT_XP.base)
  })

  it('does not break a weekday streak on days off', () => {
    const mwf: HabitSchedule = { type: 'weekdays', days: [1, 3, 5] }
    const checked = new Set([MON, '2026-03-11', '2026-03-13', '2026-03-16'])
    const xp = habitCheckXp(mwf, checked, MON)
    expect(xp.get('2026-03-16')).toBe(Math.round(HABIT_XP.base * (1 + 3 * HABIT_XP.perStreakStep)))
  })

  it('rewards consecutive weeks met for weekly targets', () => {
    const twice: HabitSchedule = { type: 'perWeek', times: 2 }
    const checked = new Set([MON, '2026-03-10', '2026-03-16', '2026-03-17'])
    const xp = habitCheckXp(twice, checked, MON, 1)
    expect(xp.get(MON)).toBe(HABIT_XP.base)
    expect(xp.get('2026-03-16')).toBe(Math.round(HABIT_XP.base * (1 + HABIT_XP.perStreakStep)))
  })

  it('keeps habit XP modest next to practice', () => {
    // A perfect month of one habit is worth less than five hours of logged practice.
    const month = [...habitCheckXp(daily, new Set(days('2026-01-01', 30)), '2026-01-01').values()]
    expect(month.reduce((a, b) => a + b, 0)).toBeLessThan(5 * 60 * 2)
  })
})

describe('habitPrompts', () => {
  const base = { schedule: daily, startDay: '2026-03-01' }
  const none = new Map<string, Set<string>>()
  const at = (h: number, m = 0) => h * 60 + m

  it('asks about a "before" habit once its time has passed, until it is ticked', () => {
    const h = {
      ...base,
      id: 'phone',
      kind: 'avoid' as const,
      timeCondition: { type: 'before' as const, time: '08:00' },
    }
    expect(habitPrompts([h], none, '2026-03-10', at(7, 59))).toEqual([])
    expect(habitPrompts([h], none, '2026-03-10', at(8))).toEqual([
      { habitId: 'phone', dayKey: '2026-03-10', at: at(8) },
    ])
    const ticked = new Map([['phone', new Set(['2026-03-10'])]])
    expect(habitPrompts([h], ticked, '2026-03-10', at(12))).toEqual([])
  })

  it('reminds a "do after" habit at its time', () => {
    const h = {
      ...base,
      id: 'stretch',
      kind: 'do' as const,
      timeCondition: { type: 'after' as const, time: '18:30' },
    }
    expect(habitPrompts([h], none, '2026-03-10', at(18, 29))).toEqual([])
    expect(habitPrompts([h], none, '2026-03-10', at(18, 30))).toHaveLength(1)
  })

  it('asks about an "avoid after" habit the next morning, for the night before', () => {
    const h = {
      ...base,
      id: 'screens',
      kind: 'avoid' as const,
      timeCondition: { type: 'after' as const, time: '22:00' },
    }
    expect(habitPrompts([h], none, '2026-03-10', at(6, 59))).toEqual([])
    expect(habitPrompts([h], none, '2026-03-10', at(7))).toEqual([
      { habitId: 'screens', dayKey: '2026-03-09', at: at(7) },
    ])
    const held = new Map([['screens', new Set(['2026-03-09'])]])
    expect(habitPrompts([h], held, '2026-03-10', at(9))).toEqual([])
  })

  it('skips habits without a time, days not due, and days before the habit began', () => {
    const plain = { ...base, id: 'water', kind: 'do' as const }
    const weekends = {
      ...base,
      id: 'run',
      kind: 'do' as const,
      schedule: { type: 'weekdays' as const, days: [0, 6] },
      timeCondition: { type: 'before' as const, time: '09:00' },
    }
    const fresh = {
      ...base,
      id: 'new',
      kind: 'avoid' as const,
      startDay: '2026-03-10',
      timeCondition: { type: 'after' as const, time: '22:00' },
    }
    // 2026-03-10 is a Tuesday.
    expect(habitPrompts([plain, weekends, fresh], none, '2026-03-10', at(12))).toEqual([])
  })
})
