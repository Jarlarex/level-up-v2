import { describe, expect, it } from 'vitest'
import { axisTicks, peakIndex } from './charts'

const shown = (ticks: boolean[]) => ticks.flatMap((on, i) => (on ? [i] : []))

describe('axisTicks', () => {
  it('labels every nth column from the first', () => {
    expect(shown(axisTicks(12, 3))).toEqual([0, 3, 6, 9])
    expect(shown(axisTicks(7, 1))).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('always labels the emphasised column and drops a regular tick too close to it', () => {
    expect(shown(axisTicks(12, 3, 11))).toEqual([0, 3, 6, 11])
    expect(shown(axisTicks(24, 6, 7))).toEqual([0, 7, 18])
  })

  it('keeps the regular ticks when the emphasised column is one of them or far enough away', () => {
    expect(shown(axisTicks(12, 3, 9))).toEqual([0, 3, 6, 9])
    expect(shown(axisTicks(12, 3, 0))).toEqual([0, 3, 6, 9])
    expect(shown(axisTicks(7, 1, 4))).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})

describe('peakIndex', () => {
  it('finds the tallest column, the first of equals', () => {
    expect(peakIndex([1, 5, 5, 2])).toBe(1)
  })

  it('is -1 when nothing rises above zero', () => {
    expect(peakIndex([])).toBe(-1)
    expect(peakIndex([0, 0, 0])).toBe(-1)
  })
})
