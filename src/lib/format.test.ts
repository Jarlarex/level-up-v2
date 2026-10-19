import { describe, expect, it } from 'vitest'
import { clockMinutes, clockParts, formatClock } from './format'

describe('clockParts', () => {
  it('splits minutes with a fraction into hours, minutes and whole seconds', () => {
    expect(clockParts(45.2)).toEqual({ h: 0, m: 45, s: 12 })
    expect(clockParts(62.5)).toEqual({ h: 1, m: 2, s: 30 })
    expect(clockParts(0)).toEqual({ h: 0, m: 0, s: 0 })
  })

  it('rounds to the nearest second, so 59.999 seconds is a minute', () => {
    expect(clockParts(0.99999)).toEqual({ h: 0, m: 1, s: 0 })
  })

  it('never goes below zero', () => {
    expect(clockParts(-3)).toEqual({ h: 0, m: 0, s: 0 })
  })
})

describe('clockMinutes', () => {
  it('is the inverse of clockParts', () => {
    expect(clockMinutes(0, 45, 12)).toBeCloseTo(45.2, 10)
    expect(clockMinutes(1, 2, 30)).toBe(62.5)
    for (const m of [0, 1, 28.2333, 45.2, 125.75]) {
      const { h, m: mm, s } = clockParts(m)
      expect(clockMinutes(h, mm, s)).toBeCloseTo(m, 2)
    }
  })
})

describe('formatClock', () => {
  it('shows minutes and seconds, with hours only once there are some', () => {
    expect(formatClock(45.2 * 60_000)).toBe('45:12')
    expect(formatClock(62.5 * 60_000)).toBe('1:02:30')
    expect(formatClock(5_000)).toBe('00:05')
  })
})
