import { describe, expect, it } from 'vitest'
import { computeAttributes, attributeScore } from './attributes'
import { DEFAULT_CONFIG as C } from './config'
import {
  addDays,
  dayRange,
  daysBetween,
  isDayKey,
  localDayKey,
  startOfWeek,
  weekday,
} from './dates'
import { totalXpForLevel } from './levels'
import { replay } from './replay'
import { computeStreak } from './streaks'
import type { EntryFacts, SkillRules } from './types'

const skill = (id: string, parentId: string | null = null): SkillRules => ({
  id,
  parentId,
  mode: 'time',
  xpPerUnit: 0,
  rustEnabled: false,
})

let seq = 0
const log = (skillId: string, dayKey: string, minutes: number, over: Partial<EntryFacts> = {}) => {
  seq++
  return {
    id: `e${String(seq).padStart(4, '0')}`,
    skillId,
    createdAt: seq * 1000,
    dayKey,
    loggedDayKey: dayKey,
    minutes,
    difficulty: 'normal',
    ...over,
  } satisfies EntryFacts
}

describe('replay', () => {
  it('prices entries in logging order and accumulates XP', () => {
    const a = log('a', '2026-03-01', 30)
    const b = log('a', '2026-03-02', 30)
    const r = replay([skill('a')], [b, a], [], C)
    expect(r.entryXp.get(a.id)!.total).toBe(66) // 60 × 1.1 first of day
    expect(r.entryXp.get(b.id)!.total).toBe(Math.round(60 * 1.02 * 1.1))
    const p = r.skills.get('a')!
    expect(p.ownXp).toBe(66 + 67)
    expect(p.level.level).toBe(2)
    expect(p.entryCount).toBe(2)
    expect(p.totalMinutes).toBe(60)
    expect(p.lastActiveDay).toBe('2026-03-02')
    expect(r.levelUps).toEqual([
      { skillId: 'a', level: 2, cycle: 0, at: b.createdAt, dayKey: '2026-03-02', sourceId: b.id },
    ])
  })

  it('never changes earlier entries when a backdated entry is added', () => {
    const first = log('a', '2026-03-05', 30)
    const before = replay([skill('a')], [first], [], C).entryXp.get(first.id)!.total
    const backdated = log('a', '2026-03-04', 30, { loggedDayKey: '2026-03-05' })
    const after = replay([skill('a')], [first, backdated], [], C)
    expect(after.entryXp.get(first.id)!.total).toBe(before)
    expect(after.entryXp.get(backdated.id)!.steps.map((s) => s.kind)).toEqual(['difficulty'])
  })

  it('re-prices later entries when an earlier one is deleted', () => {
    const one = log('a', '2026-03-05', 30)
    const two = log('a', '2026-03-05', 30)
    const both = replay([skill('a')], [one, two], [], C)
    expect(both.entryXp.get(two.id)!.total).toBe(60)
    const onlyTwo = replay([skill('a')], [two], [], C)
    expect(onlyTwo.entryXp.get(two.id)!.total).toBe(66)
  })

  it('passes 50% to the parent and 25% to the grandparent', () => {
    const e = log('c', '2026-03-01', 50) // 100 × 1.1 = 110
    const r = replay([skill('g'), skill('p', 'g'), skill('c', 'p')], [e], [], C)
    expect(r.skills.get('c')!.totalXp).toBe(110)
    expect(r.skills.get('p')!).toMatchObject({ ownXp: 0, inheritedXp: 55, totalXp: 55 })
    expect(r.skills.get('g')!.totalXp).toBe(27.5)
    expect(r.skills.get('p')!.lastActiveDay).toBe('2026-03-01')
    expect(r.levelUps.map((l) => l.skillId)).toEqual(['c'])
  })

  it('survives a parent cycle and unknown skills', () => {
    const e = log('x', '2026-03-01', 30)
    const orphan = log('missing', '2026-03-01', 30)
    const r = replay([skill('x', 'y'), skill('y', 'x')], [e, orphan], [], C)
    expect(r.skills.get('x')!.totalXp).toBe(66)
    expect(r.skills.get('y')!.totalXp).toBe(33)
    expect(r.entryXp.has(orphan.id)).toBe(false)
  })

  it('prestiges only at the cap, resets the level and adds the bonus', () => {
    const rules = [{ ...skill('a'), mode: 'session' as const, sessionXp: totalXpForLevel(99) * 5 }] // big enough to beat diminishing returns
    const early = { id: 'p0', skillId: 'a', createdAt: 0 }
    const big = log('a', '2026-03-01', 0, { minutes: undefined })
    const prestige = { id: 'p1', skillId: 'a', createdAt: big.createdAt + 1 }
    seq += 10
    const next = log('a', '2026-03-03', 0, { minutes: undefined })
    const r = replay(rules, [big, next], [early, prestige], C)
    expect(r.rejectedPrestiges).toEqual(['p0'])
    const p = r.skills.get('a')!
    expect(p.prestige).toBe(1)
    expect(r.entryXp.get(next.id)!.steps.map((s) => s.kind)).toContain('prestige')
    expect(p.level.level).toBeGreaterThan(1)
    expect(r.levelUps.filter((l) => l.cycle === 1).length).toBe(p.level.level - 1)
    expect(r.levelUps.filter((l) => l.cycle === 0).length).toBe(98)
  })

  it('rejects a prestige for an unknown skill', () => {
    expect(
      replay([], [], [{ id: 'p', skillId: 'nope', createdAt: 1 }], C).rejectedPrestiges,
    ).toEqual(['p'])
  })

  it('tracks personal bests for amounts', () => {
    const rules = [{ ...skill('run'), mode: 'amount' as const, xpPerUnit: 20 }]
    const a = log('run', '2026-03-01', 0, { minutes: undefined, amount: 5 })
    const b = log('run', '2026-03-02', 0, { minutes: undefined, amount: 7 })
    const r = replay(rules, [a, b], [], C)
    expect(r.skills.get('run')!.bestAmount).toBe(7)
    expect(r.entryXp.get(b.id)!.steps.map((s) => s.kind)).toContain('personalBest')
  })

  it('breaks createdAt ties by id', () => {
    const x = { ...log('a', '2026-03-01', 30), id: 'b', createdAt: 5 }
    const y = { ...log('a', '2026-03-01', 30), id: 'a', createdAt: 5 }
    const r = replay([skill('a')], [x, y], [], C)
    expect(r.entryXp.get('a')!.total).toBe(66)
    expect(r.entryXp.get('b')!.total).toBe(60)
  })
})

describe('global streak', () => {
  const days = (...ds: string[]) => new Set(ds)

  it('is empty with no activity', () => {
    expect(computeStreak(days(), '2026-03-10')).toMatchObject({
      current: 0,
      longest: 0,
      atRisk: false,
    })
  })

  it('counts consecutive days and is at risk, not broken, today', () => {
    const s = computeStreak(days('2026-03-08', '2026-03-09'), '2026-03-10')
    expect(s).toMatchObject({ current: 2, longest: 2, atRisk: true })
    expect(computeStreak(days('2026-03-09', '2026-03-10'), '2026-03-10').atRisk).toBe(false)
  })

  it('breaks on a missed day without freezes', () => {
    const s = computeStreak(days('2026-03-06', '2026-03-07', '2026-03-09'), '2026-03-09')
    expect(s.current).toBe(1)
    expect(s.longest).toBe(2)
    expect(s.history).toEqual([{ start: '2026-03-06', end: '2026-03-07', length: 2 }])
  })

  it('earns a freeze every 7 days, banks up to 3 and spends them on gaps', () => {
    const active = new Set(dayRange('2026-01-01', '2026-01-28'))
    const s = computeStreak(active, '2026-01-28')
    expect(s.freezes).toBe(3)

    active.add('2026-01-30') // 29th missed → freeze
    const t = computeStreak(active, '2026-01-30')
    expect(t.current).toBe(29)
    expect(t.freezes).toBe(2)
    expect(t.frozenDays).toEqual(['2026-01-29'])
  })

  it('ignores future days', () => {
    expect(computeStreak(days('2026-03-11'), '2026-03-10').current).toBe(0)
  })
})

describe('attributes', () => {
  it('maps raw XP onto 1–100', () => {
    expect(attributeScore(0)).toBe(1)
    expect(attributeScore(1_000)).toBeCloseTo(18.5, 0)
    expect(attributeScore(10_000)).toBeCloseTo(49.5, 0)
    expect(attributeScore(250_000)).toBeCloseTo(100)
    expect(attributeScore(1e9)).toBe(100)
    expect(attributeScore(-5)).toBe(1)
  })

  it('weights each skill’s own XP', () => {
    const { raw, scores } = computeAttributes([
      { ownXp: 1_000, weights: { strength: 1, discipline: 0.5 } },
      { ownXp: 500, weights: { intellect: 1 } },
    ])
    expect(raw).toMatchObject({ strength: 1_000, discipline: 500, intellect: 500, charisma: 0 })
    expect(scores.charisma).toBe(1)
  })
})

describe('dates', () => {
  it('does day-key arithmetic in UTC', () => {
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30') // EU DST change
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-03-01', '2026-03-15')).toBe(14)
    expect(weekday('2026-03-09')).toBe(1) // Monday
    expect(startOfWeek('2026-03-12')).toBe('2026-03-09')
    expect(startOfWeek('2026-03-12', 0)).toBe('2026-03-08')
    expect(dayRange('2026-03-01', '2026-03-03')).toEqual(['2026-03-01', '2026-03-02', '2026-03-03'])
    expect(dayRange('2026-03-03', '2026-03-01')).toEqual([])
  })

  it('validates day keys', () => {
    expect(isDayKey('2026-02-28')).toBe(true)
    expect(isDayKey('2026-02-30')).toBe(false)
    expect(isDayKey('26-2-1')).toBe(false)
  })

  it('reads the local day', () => {
    expect(localDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(localDayKey(new Date(2026, 0, 5).getTime())).toBe('2026-01-05')
    expect(isDayKey(localDayKey())).toBe(true)
  })
})
