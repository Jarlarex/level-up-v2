import { describe, expect, it } from 'vitest'
import { characterLevel, characterLevelFromPoints } from './character'
import { computeGold } from './gold'
import { MAX_LEVEL, levelFromXp, levelUpGold, totalXpForLevel, xpToNext } from './levels'
import { nextRank, rankForLevel } from './ranks'

describe('level curve', () => {
  it('matches the documented table', () => {
    const rows: [number, number, number][] = [
      [1, 84, 0],
      [2, 91, 84],
      [5, 128, 390],
      [10, 221, 1_203],
      [20, 495, 4_566],
      [30, 859, 11_088],
      [50, 1_799, 36_764],
      [70, 2_977, 83_573],
      [90, 4_356, 155_899],
    ]
    for (const [level, next, total] of rows) {
      expect(xpToNext(level)).toBe(next)
      expect(totalXpForLevel(level)).toBe(total)
    }
    expect(totalXpForLevel(MAX_LEVEL)).toBe(197_803)
  })

  it('hits the pacing targets at ~1,000 XP a week', () => {
    expect(totalXpForLevel(2)).toBeLessThan(120) // one decent session
    const weeksTo50 = totalXpForLevel(50) / 1_000
    expect(weeksTo50).toBeGreaterThan(30)
    expect(weeksTo50).toBeLessThan(40)
    const yearsTo99 = totalXpForLevel(99) / 1_000 / 52
    expect(yearsTo99).toBeGreaterThan(3)
    expect(yearsTo99).toBeLessThan(5)
  })

  it('converts XP to level and progress', () => {
    expect(levelFromXp(0)).toEqual({
      level: 1,
      xpIntoLevel: 0,
      xpForLevel: 84,
      progress: 0,
      isMax: false,
    })
    expect(levelFromXp(83).level).toBe(1)
    expect(levelFromXp(84).level).toBe(2)
    expect(levelFromXp(84 + 45).progress).toBeCloseTo(45 / 91)
    expect(levelFromXp(-10).level).toBe(1)
    expect(levelFromXp(197_802).level).toBe(98)
    expect(levelFromXp(197_803)).toMatchObject({ level: 99, isMax: true, progress: 1 })
    expect(levelFromXp(10_000_000).level).toBe(99)
  })

  it('round-trips every level threshold', () => {
    for (let l = 1; l <= MAX_LEVEL; l++) expect(levelFromXp(totalXpForLevel(l)).level).toBe(l)
  })

  it('clamps level lookups', () => {
    expect(totalXpForLevel(0)).toBe(0)
    expect(totalXpForLevel(150)).toBe(197_803)
  })

  it('supports a custom curve', () => {
    const curve = { scale: 40, exponent: 1.55, base: 60 }
    expect(xpToNext(1, curve)).toBe(100)
    expect(levelFromXp(100, curve).level).toBe(2)
  })
})

describe('gold', () => {
  it('pays 5 × level with bonuses at tens and the cap', () => {
    expect(levelUpGold(2)).toBe(10)
    expect(levelUpGold(10)).toBe(100)
    expect(levelUpGold(99)).toBe(995)
  })

  it('matches the cumulative documented table', () => {
    const upTo = (n: number) => {
      let sum = 0
      for (let l = 2; l <= n; l++) sum += levelUpGold(l)
      return sum
    }
    expect(upTo(5)).toBe(70)
    expect(upTo(10)).toBe(320)
    expect(upTo(50)).toBe(6_620)
    expect(upTo(99)).toBe(25_695)
  })

  it('derives the balance', () => {
    const g = computeGold({
      levelUps: [{ level: 2 }, { level: 3 }],
      questGold: 40,
      achievementGold: 100,
      spent: 60,
    })
    expect(g).toEqual({
      fromLevels: 25,
      fromQuests: 40,
      fromAchievements: 100,
      spent: 60,
      balance: 105,
    })
  })
})

describe('ranks', () => {
  it('names a rank every ten levels', () => {
    expect(rankForLevel(1).name).toBe('Novice')
    expect(rankForLevel(9).name).toBe('Novice')
    expect(rankForLevel(10).name).toBe('Apprentice')
    expect(rankForLevel(65).name).toBe('Virtuoso')
    expect(rankForLevel(98).name).toBe('Legend')
    expect(rankForLevel(99).name).toBe('Mythic')
    expect(nextRank(45)?.name).toBe('Master')
    expect(nextRank(99)).toBeNull()
  })
})

describe('character level', () => {
  it('starts at 1 and matches the documented examples', () => {
    expect(characterLevel([]).level).toBe(1)
    expect(characterLevel([{ level: 1, progress: 0, prestige: 0 }]).level).toBe(1)
    const ten30s = Array.from({ length: 10 }, () => ({ level: 30, progress: 0, prestige: 0 }))
    expect(characterLevel(ten30s).level).toBe(49)
    // 100 skill levels is level 28, and level 99 takes about 1,130.
    expect(characterLevelFromPoints(100)).toBe(28)
    expect(characterLevelFromPoints(1132)).toBe(98)
    expect(characterLevelFromPoints(1133)).toBe(99)
  })

  it('starts gently: the first skill level is character level 2, not 4', () => {
    // A few XP into a first skill no longer moves the character at all.
    expect(characterLevel([{ level: 1, progress: 0.5, prestige: 0 }]).level).toBe(1)
    expect(characterLevel([{ level: 2, progress: 0, prestige: 0 }]).level).toBe(2)
    expect(characterLevelFromPoints(3)).toBe(4)
    expect(characterLevelFromPoints(8)).toBe(7)
  })

  it('reports progress from 0 at a level’s threshold towards 1 at the next', () => {
    expect(characterLevel([{ level: 4, progress: 0, prestige: 0 }])).toEqual({
      level: 4,
      progress: 0,
    })
    const mid = characterLevel([{ level: 5, progress: 0.5, prestige: 0 }])
    expect(mid.level).toBe(5)
    expect(mid.progress).toBeGreaterThan(0)
    expect(mid.progress).toBeLessThan(1)
  })

  it('moves with fractional progress', () => {
    const a = characterLevel([{ level: 2, progress: 0.1, prestige: 0 }])
    const b = characterLevel([{ level: 2, progress: 0.6, prestige: 0 }])
    expect(b.progress).toBeGreaterThan(a.progress)
  })

  it('never drops on prestige', () => {
    const before = characterLevel([{ level: 99, progress: 0, prestige: 0 }])
    const after = characterLevel([{ level: 1, progress: 0, prestige: 1 }])
    expect(after.level).toBe(before.level)
  })

  it('handles negative points defensively', () => {
    expect(characterLevelFromPoints(-5)).toBe(1)
  })
})
