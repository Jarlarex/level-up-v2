import { beforeEach, describe, expect, it } from 'vitest'
import { TIER_GOLD } from '../engine'
import { MAIN_DB, db, switchDatabase } from './db'
import { achievementUnlocks, getSettings } from './repositories'
import {
  createSkill,
  deleteEntry,
  logEntry,
  prestigeSkill,
  syncAchievements,
  type SkillDraft,
} from './services'
import {
  NotEnoughGoldError,
  buyReward,
  createReward,
  deleteReward,
  equipTitle,
  refundPurchase,
  titleFor,
} from './shop'
import { loadWorld } from './world'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()
const TODAY = '2026-03-10'

const skillDraft: SkillDraft = {
  name: 'Guitar',
  icon: 'guitar',
  color: '#a78bfa',
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: false,
  weights: { creativity: 1 },
}

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('achievements', () => {
  it('unlocks on logging, pays gold, and stays unlocked when history is deleted', async () => {
    const s = await createSkill(skillDraft, at(10, 8))
    const r = await logEntry({ skillId: s.id, minutes: 30, hour: 6 }, at(10, 9))
    expect(r.unlockedAchievements.map((a) => a.id)).toEqual(['first-log'])

    let w = await loadWorld(TODAY)
    expect(w.unlocked.has('first-log')).toBe(true)
    expect(w.gold.fromAchievements).toBe(TIER_GOLD.bronze)
    expect(w.achievementStats).toMatchObject({
      entries: 1,
      minutes: 30,
      earlyEntries: 1,
      skills: 1,
    })

    await deleteEntry(r.record.id, at(10, 10))
    w = await loadWorld(TODAY)
    expect(w.achievementStats.entries).toBe(0)
    expect(w.unlocked.has('first-log')).toBe(true)
  })

  it('never stores the same unlock twice when two syncs race', async () => {
    const s = await createSkill(skillDraft, at(10, 8))
    await db().entries.add({
      id: 'e1',
      skillId: s.id,
      dayKey: TODAY,
      loggedDayKey: TODAY,
      hour: 12,
      minutes: 10,
      difficulty: 'normal',
      createdAt: at(10),
      updatedAt: at(10),
      deletedAt: null,
    })
    const [a, b] = await Promise.all([syncAchievements(at(10)), syncAchievements(at(10))])
    expect([...a, ...b].map((x) => x.id)).toEqual(['first-log'])
    expect((await achievementUnlocks.all()).length).toBe(1)
  })

  it('derives the class from attributes', async () => {
    expect((await loadWorld(TODAY)).characterClass).toBe('adventurer')
    const s = await createSkill(skillDraft, at(10, 8))
    await logEntry({ skillId: s.id, minutes: 600 }, at(10, 9))
    expect((await loadWorld(TODAY)).characterClass).toBe('creativity')
  })

  it('unlocks Reborn on prestige', async () => {
    const s = await createSkill({ ...skillDraft, mode: 'session', sessionXp: 2_000_000 }, at(10, 8))
    await logEntry({ skillId: s.id }, at(10, 9))
    const diff = await prestigeSkill(s.id, at(10, 10))
    expect(diff.unlockedAchievements.map((a) => a.id)).toContain('prestige-1')
    expect((await loadWorld(TODAY)).achievementStats).toMatchObject({
      prestiges: 1,
      maxSkillLevel: 99,
    })
  })
})

describe('shop', () => {
  it('buys with gold, refuses when short, refunds, and keeps history after deleting a reward', async () => {
    const s = await createSkill(skillDraft, at(10, 8))
    await logEntry({ skillId: s.id, minutes: 45 }, at(10, 9)) // level 2: 10 gold, +25 First Steps
    const cheap = await createReward({ title: ' Coffee ', icon: 'gift', price: 30, notes: '' })
    const dear = await createReward({ title: 'Book', icon: 'book', price: 500, notes: '' })
    expect(cheap.title).toBe('Coffee')

    await expect(buyReward(dear.id, at(10, 10))).rejects.toBeInstanceOf(NotEnoughGoldError)
    await expect(buyReward(dear.id, at(10, 10))).rejects.toMatchObject({ short: 465 })

    const diff = await buyReward(cheap.id, at(10, 11))
    expect(diff.unlockedAchievements.map((a) => a.id)).toContain('buy-1')
    let w = await loadWorld(TODAY)
    // 10 + 25 (First Steps) + 25 (Treat Yourself) - 30.
    expect(w.gold).toMatchObject({ spent: 30, balance: 30 })
    expect(w.purchases[0]).toMatchObject({ title: 'Coffee', price: 30, refundedAt: null })

    await deleteReward(cheap.id)
    w = await loadWorld(TODAY)
    expect(w.rewards.map((r) => r.title)).toEqual(['Book'])
    expect(w.purchases).toHaveLength(1)

    await refundPurchase(w.purchases[0]!.id, at(10, 12))
    w = await loadWorld(TODAY)
    expect(w.gold.balance).toBe(60)
    expect(w.unlocked.has('buy-1')).toBe(true)
    await expect(refundPurchase(w.purchases[0]!.id)).rejects.toThrow('can’t be refunded')
  })

  it('validates rewards', async () => {
    await expect(createReward({ title: '', icon: 'gift', price: 5, notes: '' })).rejects.toThrow(
      'name',
    )
    await expect(createReward({ title: 'x', icon: 'gift', price: 2.5, notes: '' })).rejects.toThrow(
      'whole',
    )
    await expect(buyReward('missing')).rejects.toThrow('not found')
  })
})

describe('titles', () => {
  it('equips only earned titles', async () => {
    await expect(equipTitle('streak-30')).rejects.toThrow('hasn’t been earned')
    await expect(equipTitle('first-log')).rejects.toThrow('hasn’t been earned') // no title on it
    await achievementUnlocks.create({ achievementId: 'streak-30' })
    await equipTitle('streak-30')
    expect((await getSettings()).profile.titleId).toBe('streak-30')
    expect(titleFor('streak-30')).toBe('the Persistent')
    await equipTitle(null)
    expect(titleFor((await getSettings()).profile.titleId)).toBeNull()
  })
})
