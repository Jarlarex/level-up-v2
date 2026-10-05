import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../content/achievements'
import { CLASSES } from '../content/classes'
import { ICONS } from '../content/icons'
import {
  TIER_GOLD,
  achievementGold,
  achievementProgress,
  newlyUnlocked,
  type AchievementDef,
  type AchievementStats,
} from './achievements'
import { ATTRIBUTES, type AttributeScores } from './attributes'
import { deriveClass, pairKey } from './classes'

const zeroStats = (): AchievementStats => ({
  entries: 0,
  minutes: 0,
  activeDays: 0,
  skills: 0,
  maxSkillLevel: 1,
  skillsAtLevel10: 0,
  skillsAtLevel25: 0,
  categoriesPractised: 0,
  characterLevel: 1,
  longestStreak: 0,
  questsCompleted: 0,
  epicsCompleted: 0,
  habitChecks: 0,
  bestHabitStreak: 0,
  prestiges: 0,
  goldEarned: 0,
  rewardsBought: 0,
  earlyEntries: 0,
  lateEntries: 0,
  brutalEntries: 0,
  personalBests: 0,
  comebacks: 0,
  bestDayXp: 0,
  longestSession: 0,
})

const def = (over: Partial<AchievementDef> = {}): AchievementDef => ({
  id: 'x',
  name: 'X',
  description: '',
  icon: 'star',
  tier: 'silver',
  metric: 'entries',
  target: 10,
  ...over,
})

describe('achievements', () => {
  it('reports capped progress', () => {
    const stats = { ...zeroStats(), entries: 4 }
    expect(achievementProgress(def(), stats)).toEqual({ current: 4, target: 10, done: false })
    expect(achievementProgress(def(), { ...stats, entries: 25 })).toEqual({
      current: 10,
      target: 10,
      done: true,
    })
  })

  it('finds new unlocks and skips stored ones', () => {
    const defs = [
      def({ id: 'a', target: 1 }),
      def({ id: 'b', target: 5 }),
      def({ id: 'c', target: 50 }),
    ]
    const stats = { ...zeroStats(), entries: 6 }
    expect(newlyUnlocked(defs, stats, new Set()).map((d) => d.id)).toEqual(['a', 'b'])
    expect(newlyUnlocked(defs, stats, new Set(['a'])).map((d) => d.id)).toEqual(['b'])
  })

  it('pays gold by tier for unlocked achievements', () => {
    const defs = [
      def({ id: 'a', tier: 'bronze' }),
      def({ id: 'b', tier: 'platinum' }),
      def({ id: 'c' }),
    ]
    expect(achievementGold(defs, new Set(['a', 'b']))).toBe(TIER_GOLD.bronze + TIER_GOLD.platinum)
  })

  it('has well-formed content', () => {
    const ids = ACHIEVEMENTS.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(50)
    const metrics = Object.keys(zeroStats())
    for (const d of ACHIEVEMENTS) {
      expect(metrics).toContain(d.metric)
      expect(Object.keys(ICONS)).toContain(d.icon)
      expect(d.target).toBeGreaterThan(0)
    }
    // Nothing is unlocked by a brand new character.
    expect(newlyUnlocked(ACHIEVEMENTS, zeroStats(), new Set())).toEqual([])
    expect(ACHIEVEMENTS.filter((d) => d.hidden).length).toBeGreaterThanOrEqual(5)
  })
})

describe('classes', () => {
  const scores = (over: Partial<AttributeScores> = {}): AttributeScores => ({
    strength: 1,
    endurance: 1,
    intellect: 1,
    creativity: 1,
    charisma: 1,
    discipline: 1,
    ...over,
  })

  it('starts as an adventurer', () => {
    expect(deriveClass(scores())).toBe('adventurer')
    expect(deriveClass(scores({ strength: 4.9 }))).toBe('adventurer')
  })

  it('uses the strongest two attributes in a canonical order', () => {
    expect(deriveClass(scores({ strength: 30, discipline: 25 }))).toBe('strength+discipline')
    expect(deriveClass(scores({ discipline: 30, strength: 25 }))).toBe('strength+discipline')
    expect(CLASSES[deriveClass(scores({ intellect: 40, creativity: 35 }))].name).toBe('Artificer')
  })

  it('names a single dominant attribute', () => {
    expect(deriveClass(scores({ intellect: 40, charisma: 20 }))).toBe('intellect')
    expect(deriveClass(scores({ intellect: 40, charisma: 30 }))).toBe('intellect+charisma')
  })

  it('recognises an even spread', () => {
    const even = scores({
      strength: 40,
      endurance: 38,
      intellect: 35,
      creativity: 33,
      charisma: 31,
      discipline: 30,
    })
    expect(deriveClass(even)).toBe('polymath')
    expect(deriveClass({ ...even, discipline: 20 })).not.toBe('polymath')
  })

  it('has a name for every class key', () => {
    const keys = new Set<string>(['adventurer', 'polymath', ...ATTRIBUTES])
    for (const a of ATTRIBUTES) for (const b of ATTRIBUTES) if (a !== b) keys.add(pairKey(a, b))
    expect(keys.size).toBe(23)
    for (const k of keys) expect(CLASSES[k as keyof typeof CLASSES]?.name).toBeTruthy()
    expect(Object.keys(CLASSES)).toHaveLength(23)
  })
})
