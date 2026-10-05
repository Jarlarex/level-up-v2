import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG as C, resolveConfig } from './config'
import type { EntryFacts, SkillRules } from './types'
import { validateEntry } from './validation'
import {
  EMPTY_HISTORY,
  baseXp,
  computeEntryXp,
  diminishingFactor,
  priorStreak,
  type SkillHistoryContext,
} from './xp'

const time: SkillRules = { id: 's', parentId: null, mode: 'time', xpPerUnit: 0, rustEnabled: true }
const entry = (over: Partial<EntryFacts> = {}): EntryFacts => ({
  id: 'e',
  skillId: 's',
  createdAt: 0,
  dayKey: '2026-03-10',
  loggedDayKey: '2026-03-10',
  minutes: 30,
  difficulty: 'normal',
  ...over,
})
const hist = (over: Partial<SkillHistoryContext> = {}): SkillHistoryContext => ({
  ...EMPTY_HISTORY,
  ...over,
})
const kinds = (b: { steps: { kind: string }[] }) => b.steps.map((s) => s.kind)

describe('base XP', () => {
  it('prices each tracking mode', () => {
    expect(baseXp(time, { minutes: 30 }, C)).toBe(60)
    expect(baseXp({ ...time, mode: 'amount', xpPerUnit: 20 }, { amount: 5 }, C)).toBe(100)
    expect(baseXp({ ...time, mode: 'session' }, {}, C)).toBe(50)
    expect(baseXp({ ...time, mode: 'session', sessionXp: 80 }, {}, C)).toBe(80)
    expect(
      baseXp({ ...time, mode: 'timeAmount', xpPerUnit: 3 }, { minutes: 10, amount: 4 }, C),
    ).toBe(32)
    expect(baseXp(time, {}, C)).toBe(0)
  })
})

describe('computeEntryXp', () => {
  it('applies difficulty and first-of-day to a first ever entry', () => {
    const b = computeEntryXp(time, entry({ difficulty: 'hard' }), hist(), C)
    expect(b.base).toBe(60)
    expect(kinds(b)).toEqual(['difficulty', 'firstOfDay'])
    expect(b.total).toBe(Math.round(60 * 1.5 * 1.1))
    expect(b.effortMinutes).toBe(30)
  })

  it('applies every multiplier in the documented order', () => {
    const b = computeEntryXp(
      time,
      entry({ minutes: 60 }),
      hist({
        // Active the three days before, but rust needs a 14 day gap, so use a separate check below.
        activeDays: new Set(['2026-03-07', '2026-03-08', '2026-03-09']),
        bestMinutes: 45,
        lastActiveDay: '2026-03-09',
        prestigeStars: 2,
        effortByDay: new Map([['2026-03-10', 0]]),
      }),
      C,
    )
    expect(kinds(b)).toEqual(['difficulty', 'streak', 'firstOfDay', 'personalBest', 'prestige'])
    expect(b.steps[1]!.factor).toBeCloseTo(1.06)
    expect(b.total).toBe(Math.round(120 * 1.06 * 1.1 * 1.25 * 1.2))
  })

  it('caps the streak bonus at +30%', () => {
    const days = new Set<string>()
    for (let d = 1; d <= 9; d++) days.add(`2026-03-0${d}`)
    for (let d = 1; d <= 30; d++) days.add(`2026-02-${String(d).padStart(2, '0')}`.slice(0, 10))
    const b = computeEntryXp(time, entry(), hist({ activeDays: days }), C)
    expect(b.steps.find((s) => s.kind === 'streak')!.factor).toBeCloseTo(1.3)
  })

  it('gives no first-of-day bonus to a second entry that day', () => {
    const b = computeEntryXp(time, entry(), hist({ activeDays: new Set(['2026-03-10']) }), C)
    expect(kinds(b)).toEqual(['difficulty'])
  })

  it('gives backdated entries no streak or first-of-day bonus', () => {
    const b = computeEntryXp(
      time,
      entry({ dayKey: '2026-03-09', loggedDayKey: '2026-03-10' }),
      hist({ activeDays: new Set(['2026-03-08']) }),
      C,
    )
    expect(kinds(b)).toEqual(['difficulty'])
  })

  it('rewards a personal best for amounts but not on the first entry', () => {
    const amount: SkillRules = { ...time, mode: 'amount', xpPerUnit: 20 }
    const e = entry({ minutes: undefined, amount: 6 })
    expect(kinds(computeEntryXp(amount, e, hist(), C))).not.toContain('personalBest')
    expect(kinds(computeEntryXp(amount, e, hist({ bestAmount: 5 }), C))).toContain('personalBest')
    expect(kinds(computeEntryXp(amount, e, hist({ bestAmount: 6 }), C))).not.toContain(
      'personalBest',
    )
  })

  it('gives the rust comeback after 14 idle days, only when enabled', () => {
    const h = hist({ lastActiveDay: '2026-02-24' })
    expect(kinds(computeEntryXp(time, entry(), h, C))).toContain('rust')
    expect(
      kinds(computeEntryXp(time, entry(), hist({ lastActiveDay: '2026-02-25' }), C)),
    ).not.toContain('rust')
    expect(kinds(computeEntryXp({ ...time, rustEnabled: false }, entry(), h, C))).not.toContain(
      'rust',
    )
  })

  it('slows down after 4 and 8 hours in a day', () => {
    const at = (already: number, minutes: number) =>
      computeEntryXp(
        time,
        entry({ minutes }),
        hist({
          activeDays: new Set(['2026-03-10']),
          effortByDay: new Map([['2026-03-10', already]]),
        }),
        C,
      ).total
    expect(at(0, 60)).toBe(120)
    expect(at(240, 60)).toBe(60)
    expect(at(480, 60)).toBe(30)
    // Straddling the 4 h mark: 30 min at ×1, 30 min at ×0.5.
    expect(at(210, 60)).toBe(90)
  })

  it('throttles session spam via effort minutes', () => {
    const session: SkillRules = { ...time, mode: 'session' }
    const b = computeEntryXp(
      session,
      entry({ minutes: undefined }),
      hist({
        activeDays: new Set(['2026-03-10']),
        effortByDay: new Map([['2026-03-10', 500]]),
      }),
      C,
    )
    expect(b.effortMinutes).toBe(25)
    expect(b.total).toBe(Math.round(50 * 0.25))
  })
})

describe('helpers', () => {
  it('counts the prior streak', () => {
    expect(priorStreak(new Set(), '2026-03-10')).toBe(0)
    expect(priorStreak(new Set(['2026-03-09', '2026-03-08', '2026-03-06']), '2026-03-10')).toBe(2)
    expect(priorStreak(new Set(['2026-02-28']), '2026-03-01')).toBe(1)
  })

  it('handles zero effort in diminishing returns', () => {
    expect(diminishingFactor(0, 0, C)).toBe(1)
    expect(diminishingFactor(300, 0, C)).toBe(0.5)
    expect(diminishingFactor(600, 0, C)).toBe(0.25)
  })

  it('merges config overrides', () => {
    const c = resolveConfig({ timeRate: 3, difficulty: { ...C.difficulty, hard: 2 } })
    expect(c.timeRate).toBe(3)
    expect(c.difficulty.hard).toBe(2)
    expect(c.difficulty.easy).toBe(0.75)
    expect(resolveConfig()).toEqual(C)
  })
})

describe('validateEntry', () => {
  const today = '2026-03-10'
  it('accepts a normal entry', () => {
    expect(validateEntry({ mode: 'time', dayKey: today, minutes: 30 }, today, C)).toEqual([])
    expect(validateEntry({ mode: 'session', dayKey: today }, today, C)).toEqual([])
  })

  it('rejects bad dates', () => {
    expect(validateEntry({ mode: 'session', dayKey: '2026-03-11' }, today, C)).toEqual(['future'])
    expect(validateEntry({ mode: 'session', dayKey: '2026-03-02' }, today, C)).toEqual(['tooOld'])
    expect(validateEntry({ mode: 'session', dayKey: '2026-03-03' }, today, C)).toEqual([])
    expect(validateEntry({ mode: 'session', dayKey: '2026-02-30' }, today, C)).toEqual([
      'invalidDate',
    ])
  })

  it('checks minutes and amounts', () => {
    expect(validateEntry({ mode: 'time', dayKey: today }, today, C)).toEqual(['minutesRequired'])
    expect(validateEntry({ mode: 'time', dayKey: today, minutes: 0 }, today, C)).toEqual([
      'minutesInvalid',
    ])
    expect(validateEntry({ mode: 'time', dayKey: today, minutes: 721 }, today, C)).toEqual([
      'tooLong',
    ])
    expect(validateEntry({ mode: 'amount', dayKey: today }, today, C)).toEqual(['amountRequired'])
    expect(validateEntry({ mode: 'amount', dayKey: today, amount: -1 }, today, C)).toEqual([
      'amountInvalid',
    ])
    expect(validateEntry({ mode: 'session', dayKey: today, minutes: NaN }, today, C)).toEqual([
      'minutesInvalid',
    ])
  })
})
