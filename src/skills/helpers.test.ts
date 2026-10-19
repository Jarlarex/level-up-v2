import { describe, expect, it } from 'vitest'
import { fieldLabel, fmt, hasValue, tags, visibleStats } from './helpers'
import type { LoggedEntry, StatDef, Values } from './types'

describe('fmt.hours', () => {
  it('reads like a clock for sessions and in decimals for long totals', () => {
    expect(fmt.hours(45)).toBe('45 min')
    expect(fmt.hours(60)).toBe('1 h')
    expect(fmt.hours(75)).toBe('1 h 15 min')
    expect(fmt.hours(90)).toBe('1 h 30 min')
    expect(fmt.hours(599)).toBe('9 h 59 min')
    expect(fmt.hours(750)).toBe('12.5 h')
  })
})

// ── Field presence and stat gating ─────────────────────────────────────────────────────────

let seq = 0
const entry = (values: Values): LoggedEntry => ({
  id: `e${++seq}`,
  dayKey: '2026-10-01',
  hour: 9,
  createdAt: seq,
  values,
  xp: 10,
})
const stat = (key: string, field?: string | string[]): StatDef => ({
  key,
  label: key,
  ...(field !== undefined && { field }),
  compute: () => '1',
})
const keys = (stats: StatDef[]) => stats.map((s) => s.key)

describe('hasValue', () => {
  it('treats nothing, blank text, an unticked toggle and an empty list as absent', () => {
    expect(hasValue(undefined)).toBe(false)
    expect(hasValue('')).toBe(false)
    expect(hasValue(false)).toBe(false)
    expect(hasValue([])).toBe(false)
  })

  it('counts zero, a ticked toggle, text and a non-empty list as present', () => {
    expect(hasValue(0)).toBe(true)
    expect(hasValue(true)).toBe(true)
    expect(hasValue('Dune')).toBe(true)
    expect(hasValue(['a'])).toBe(true)
  })
})

describe('visibleStats', () => {
  it('always shows a stat that names no field', () => {
    const def = { stats: [stat('sessions')] }
    expect(keys(visibleStats(def, []))).toEqual(['sessions'])
  })

  it('hides a stat about an optional field until that field has been logged', () => {
    const def = { stats: [stat('finished', 'finished')] }
    expect(keys(visibleStats(def, []))).toEqual([])
    expect(keys(visibleStats(def, [entry({ minutes: 30 })]))).toEqual([])
    expect(keys(visibleStats(def, [entry({ minutes: 30 }), entry({ finished: true })]))).toEqual([
      'finished',
    ])
  })

  it('does not count an unticked toggle as logged', () => {
    const def = { stats: [stat('finished', 'finished')] }
    expect(keys(visibleStats(def, [entry({ finished: false })]))).toEqual([])
  })

  it('shows a multi-field stat once any of its fields is present', () => {
    const def = { stats: [stat('seven', ['bedtime', 'wake'])] }
    expect(keys(visibleStats(def, [entry({ minutes: 480 })]))).toEqual([])
    expect(keys(visibleStats(def, [entry({ wake: '07:00' })]))).toEqual(['seven'])
  })

  it('keeps the definition order among the stats it shows', () => {
    const def = { stats: [stat('a', 'x'), stat('b'), stat('c', 'y')] }
    expect(keys(visibleStats(def, [entry({ y: 1 })]))).toEqual(['b', 'c'])
  })
})

describe('fieldLabel', () => {
  it('adds the unit after the label', () => {
    expect(fieldLabel('Distance', 'km')).toBe('Distance (km)')
    expect(fieldLabel('Duration', 'min')).toBe('Duration (min)')
  })

  it('leaves a label alone when it already names the unit, whatever the case', () => {
    expect(fieldLabel('Pages', 'pages')).toBe('Pages')
    expect(fieldLabel('Steps', 'Steps')).toBe('Steps')
  })

  it('leaves a label alone without a unit', () => {
    expect(fieldLabel('Rounds')).toBe('Rounds')
    expect(fieldLabel('Rounds', '')).toBe('Rounds')
  })
})

describe('tags', () => {
  it('reads an array of tags', () => {
    expect(tags({ genre: ['horror', 'fiction'] }, 'genre')).toEqual(['horror', 'fiction'])
  })

  it('reads the single string older logs stored as one tag', () => {
    expect(tags({ genre: 'fiction' }, 'genre')).toEqual(['fiction'])
  })

  it('reads nothing from blanks and skips anything that is not text', () => {
    expect(tags({}, 'genre')).toEqual([])
    expect(tags({ genre: '' }, 'genre')).toEqual([])
    expect(tags({ genre: [1, 'fiction'] as unknown as string[] }, 'genre')).toEqual(['fiction'])
  })
})

describe('fmt.clock', () => {
  it('shows a duration kept to the second as it reads on a watch', () => {
    expect(fmt.clock(45.2)).toBe('45:12')
    expect(fmt.clock(62.5)).toBe('1:02:30')
    expect(fmt.clock(28 + 14 / 60)).toBe('28:14')
  })
})
