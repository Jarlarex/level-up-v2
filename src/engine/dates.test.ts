import { describe, expect, it } from 'vitest'
import { clockMinutes, logicalDayKey, minutesIntoDay } from './dates'
import { habitPrompts } from './habits'

const at = (day: number, h: number, m = 0) => new Date(2026, 2, day, h, m)

/** This machine's clock-change days of 2026 (noon offset differs from the day before); empty without DST. */
const clockChanges = (() => {
  const days: Date[] = []
  for (let d = 2; d <= 365; d++) {
    const noon = new Date(2026, 0, d, 12)
    const before = new Date(2026, 0, d - 1, 12)
    if (noon.getTimezoneOffset() !== before.getTimezoneOffset()) days.push(noon)
  }
  return days
})()

describe('the logical day across a clock change', () => {
  // Both changes matter: a day-length bug shows up on the long (autumn) day, not the short one.
  it.skipIf(!clockChanges.length)(
    'keeps the early hours on the day before and the morning on the day itself, both ways (skipped without DST)',
    () => {
      for (const change of clockChanges) {
        const y = change.getFullYear()
        const m = change.getMonth()
        const d = change.getDate()
        const dayBefore = logicalDayKey(new Date(y, m, d - 1, 12), '00:00')
        const theDay = logicalDayKey(new Date(y, m, d, 12), '00:00')
        expect(logicalDayKey(new Date(y, m, d, 1, 30), '04:00')).toBe(dayBefore)
        expect(logicalDayKey(new Date(y, m, d, 3, 30), '04:00')).toBe(dayBefore)
        expect(logicalDayKey(new Date(y, m, d, 5, 0), '04:00')).toBe(theDay)
      }
    },
  )
})

describe('the logical day', () => {
  it('keeps late nights on the day before, until the day ends', () => {
    expect(logicalDayKey(at(10, 0, 30), '04:00')).toBe('2026-03-09')
    expect(logicalDayKey(at(10, 3, 59), '04:00')).toBe('2026-03-09')
    expect(logicalDayKey(at(10, 4, 0), '04:00')).toBe('2026-03-10')
    expect(logicalDayKey(at(10, 23, 59), '04:00')).toBe('2026-03-10')
  })

  it('is the calendar date when the day ends at midnight', () => {
    expect(logicalDayKey(at(10, 0, 30), '00:00')).toBe('2026-03-10')
    expect(logicalDayKey(at(1, 0, 30), '04:00')).toBe('2026-02-28')
  })

  it('counts minutes past midnight as the night before', () => {
    expect(clockMinutes('04:00')).toBe(240)
    expect(minutesIntoDay(at(10, 1), '04:00')).toBe(25 * 60)
    expect(minutesIntoDay(at(10, 13), '04:00')).toBe(13 * 60)
    expect(minutesIntoDay(at(10, 1), '00:00')).toBe(60)
  })

  it('places a habit time after midnight in the night it belongs to', () => {
    const h = {
      id: 'bed',
      kind: 'do' as const,
      schedule: { type: 'daily' as const },
      startDay: '2026-03-01',
      timeCondition: { type: 'before' as const, time: '00:30' },
    }
    const none = new Map<string, Set<string>>()
    // 23:00 on the 9th: not yet past 00:30, so no question.
    expect(habitPrompts([h], none, '2026-03-09', 23 * 60, 420, 240)).toEqual([])
    // 01:00 on the 10th is still the 9th, 25 h in: past 00:30 (24.5 h), so ask about the 9th.
    expect(habitPrompts([h], none, '2026-03-09', 25 * 60, 420, 240)).toEqual([
      { habitId: 'bed', dayKey: '2026-03-09', at: 24 * 60 + 30 },
    ])
  })
})
