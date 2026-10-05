import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { createHabit, deleteHabit, toggleHabit } from './habits'
import { createQuest, deleteQuest } from './quests'
import { purchases } from './repositories'
import { createSkill, deleteEntry, deleteSkill, logEntry, type SkillDraft } from './services'
import { buyReward, createReward, deleteReward, refundPurchase } from './shop'
import { loadWorld } from './world'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()
const TODAY = '2026-03-10'

const draft = (name: string, parentId: string | null = null): SkillDraft => ({
  name,
  icon: 'music',
  color: '#7d9b6a',
  categoryId: null,
  parentId,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: true,
  weights: {},
})

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('undo', () => {
  it('brings a deleted entry back with its XP', async () => {
    const s = await createSkill(draft('Guitar'), at(10, 8))
    const r = await logEntry({ skillId: s.id, minutes: 45 }, at(10))
    const xp = (await loadWorld(TODAY)).progress.skills.get(s.id)!.totalXp
    const del = await deleteEntry(r.record.id, at(10, 13))
    expect((await loadWorld(TODAY)).entries).toHaveLength(0)
    await del.undo()
    const w = await loadWorld(TODAY)
    expect(w.entries.map((e) => e.id)).toEqual([r.record.id])
    expect(w.progress.skills.get(s.id)!.totalXp).toBe(xp)
    // The restore is newer than the tombstone, so a merge keeps it.
    const row = await db().entries.get(r.record.id)
    expect(row!.deletedAt).toBeNull()
    expect(row!.updatedAt).toBeGreaterThan(at(10, 13) - 1)
  })

  it('brings a deleted skill back with its entries and children', async () => {
    const parent = await createSkill(draft('Music'), at(10, 7))
    const guitar = await createSkill(draft('Guitar', parent.id), at(10, 8))
    const chords = await createSkill(draft('Chords', guitar.id), at(10, 8))
    await logEntry({ skillId: guitar.id, minutes: 30 }, at(10))
    const { undo } = await deleteSkill(guitar.id, at(10, 13))
    let w = await loadWorld(TODAY)
    expect(w.skills.map((s) => s.name).sort()).toEqual(['Chords', 'Music'])
    expect(w.skills.find((s) => s.id === chords.id)!.parentId).toBe(parent.id)
    await undo()
    w = await loadWorld(TODAY)
    expect(w.skills).toHaveLength(3)
    expect(w.skills.find((s) => s.id === chords.id)!.parentId).toBe(guitar.id)
    expect(w.entries.filter((e) => e.skillId === guitar.id)).toHaveLength(1)
  })

  it('brings a deleted habit back with its ticks and habit XP', async () => {
    const h = await createHabit(
      {
        title: 'Floss',
        icon: 'sun',
        color: '#7d9b6a',
        schedule: { type: 'daily' },
        skillId: null,
        xp: 0,
        kind: 'do',
      },
      at(9),
    )
    await toggleHabit(h.id, '2026-03-09', at(10))
    await toggleHabit(h.id, TODAY, at(10))
    const before = (await loadWorld(TODAY)).habitXp.total
    const del = await deleteHabit(h.id, at(10, 13))
    expect((await loadWorld(TODAY)).habitXp.total).toBe(0)
    await del.undo()
    const w = await loadWorld(TODAY)
    expect(w.habits).toHaveLength(1)
    expect(w.habitXp.total).toBe(before)
  })

  it('brings back a quest and a reward', async () => {
    const q = await createQuest(
      {
        title: 'Practise',
        notes: '',
        kind: 'daily',
        repeat: true,
        deadline: null,
        condition: { type: 'manual' },
        steps: [],
        skillIds: [],
        xpReward: 0,
        goldReward: 10,
      },
      at(10),
    )
    const r = await createReward({ title: 'Coffee', icon: 'gift', price: 30, notes: '' }, at(10))
    const dq = await deleteQuest(q.id, at(10, 13))
    const dr = await deleteReward(r.id, at(10, 13))
    await dq.undo()
    await dr.undo()
    const w = await loadWorld(TODAY)
    expect(w.quests.map((x) => x.title)).toEqual(['Practise'])
    expect(w.rewards.map((x) => x.title)).toEqual(['Coffee'])
  })

  it('takes a purchase off entirely, and puts a refund back', async () => {
    // Achievement gold is sticky (a first purchase can unlock one), so compare without it.
    const spendable = async () => {
      const g = (await loadWorld(TODAY)).gold
      return g.balance - g.fromAchievements
    }
    const s = await createSkill(draft('Guitar'), at(10, 8))
    await logEntry({ skillId: s.id, minutes: 120 }, at(10))
    const r = await createReward({ title: 'Coffee', icon: 'gift', price: 10, notes: '' }, at(10))
    const balance = await spendable()
    const bought = await buyReward(r.id, at(10, 13))
    expect(await spendable()).toBe(balance - 10)
    await bought.undo()
    expect(await spendable()).toBe(balance)
    expect(await purchases.all()).toEqual([])

    await buyReward(r.id, at(10, 14))
    const [p] = await purchases.all()
    const refunded = await refundPurchase(p!.id, at(10, 15))
    expect(await spendable()).toBe(balance)
    await refunded.undo()
    expect((await purchases.get(p!.id))!.refundedAt).toBeNull()
    expect(await spendable()).toBe(balance - 10)
  })
})
