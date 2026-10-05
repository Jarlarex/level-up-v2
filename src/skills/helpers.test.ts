import { describe, expect, it } from 'vitest'
import { fmt } from './helpers'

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
