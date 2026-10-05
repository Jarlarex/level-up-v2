import { beforeEach, describe, expect, it } from 'vitest'
import { DEMO_DB, MAIN_DB, db, switchDatabase } from './db'
import { entries, getSettings, skills, updateSettings } from './repositories'
import {
  EntryValidationError,
  createSkill,
  deleteEntry,
  deleteSkill,
  logEntry,
  prestigeSkill,
  updateEntry,
  updateSkill,
  type SkillDraft,
} from './services'
import { categoryId, completeOnboarding, ensureCategories } from './onboarding'
import { previewEntry } from './preview'
import { loadWorld } from './world'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()
const TODAY = '2026-03-10'

const guitar: SkillDraft = {
  name: 'Guitar',
  icon: 'music',
  color: '#a78bfa',
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: true,
  weights: { creativity: 1 },
}

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('logging', () => {
  it('logs an entry, prices it and reports the level-up', async () => {
    const s = await createSkill(guitar, at(10))
    const r = await logEntry({ skillId: s.id, minutes: 45 }, at(10))
    expect(r.xp).toBe(99) // 90 × 1.1
    expect(r.gained).toMatchObject([{ skillId: s.id, level: 2 }])
    expect(r.record).toMatchObject({
      dayKey: TODAY,
      loggedDayKey: TODAY,
      hour: 12,
      difficulty: 'normal',
    })

    const w = await loadWorld(TODAY)
    expect(w.progress.skills.get(s.id)!.level.level).toBe(2)
    expect(w.character.level).toBe(4)
    expect(w.gold).toMatchObject({ fromLevels: 10, fromAchievements: 25, balance: 35 })
    expect(w.streak).toMatchObject({ current: 1, atRisk: false })
    expect(w.attributes.creativity).toBeGreaterThan(1)
  })

  it('rejects invalid entries with readable problems', async () => {
    const s = await createSkill(guitar, at(10))
    await expect(logEntry({ skillId: s.id }, at(10))).rejects.toBeInstanceOf(EntryValidationError)
    await expect(
      logEntry({ skillId: s.id, minutes: 30, dayKey: '2026-03-01' }, at(10)),
    ).rejects.toMatchObject({ problems: ['tooOld'] })
    await expect(logEntry({ skillId: 'nope', minutes: 5 }, at(10))).rejects.toThrow(
      'Skill not found',
    )
  })

  it('stores backdated entries and keeps optional fields off when empty', async () => {
    const s = await createSkill(guitar, at(10))
    const r = await logEntry(
      { skillId: s.id, minutes: 30, dayKey: '2026-03-08', hour: 7, note: 'scales', mood: 4 },
      at(10),
    )
    expect(r.record).toMatchObject({ dayKey: '2026-03-08', hour: 7, note: 'scales', mood: 4 })
    expect(r.xp).toBe(60) // no first-of-day for backdated entries
    const bare = await logEntry({ skillId: s.id, minutes: 5 }, at(10))
    expect('note' in bare.record).toBe(false)
  })

  it('takes the level back when the entry that caused it is deleted', async () => {
    const s = await createSkill(guitar, at(10))
    const r = await logEntry({ skillId: s.id, minutes: 45 }, at(10))
    const diff = await deleteEntry(r.record.id, at(10, 13))
    expect(diff.lost).toMatchObject([{ skillId: s.id, level: 2 }])
    expect((await loadWorld(TODAY)).progress.skills.get(s.id)!.level.level).toBe(1)
    // Soft delete: the row is still there as a tombstone.
    expect((await db().entries.get(r.record.id))!.deletedAt).toBe(at(10, 13))
    expect(await entries.get(r.record.id)).toBeUndefined()
    await deleteEntry(r.record.id) // idempotent
  })
})

describe('skills', () => {
  it('builds a tree and refuses cycles', async () => {
    const fitness = await createSkill({ ...guitar, name: 'Fitness' })
    const strength = await createSkill({ ...guitar, name: 'Strength', parentId: fitness.id })
    await expect(updateSkill(fitness.id, { parentId: strength.id })).rejects.toThrow('ancestor')
    await expect(createSkill({ ...guitar, parentId: 'ghost' })).rejects.toThrow('Parent')
    const renamed = await updateSkill(strength.id, { name: 'Strength Training' })
    expect(renamed.name).toBe('Strength Training')
    expect(strength.sortOrder).toBe(1)
  })

  it('re-parents children and removes entries when a skill is deleted', async () => {
    const a = await createSkill({ ...guitar, name: 'A' }, at(10))
    const b = await createSkill({ ...guitar, name: 'B', parentId: a.id }, at(10))
    const c = await createSkill({ ...guitar, name: 'C', parentId: b.id }, at(10))
    await logEntry({ skillId: b.id, minutes: 10 }, at(10))
    await deleteSkill(b.id, at(10))
    expect((await skills.get(c.id))!.parentId).toBe(a.id)
    expect(await entries.all()).toEqual([])
    await deleteSkill('missing')
    await expect(skills.update('missing', { name: 'x' })).rejects.toThrow('not found')
  })

  it('only prestiges at level 99', async () => {
    const s = await createSkill({ ...guitar, mode: 'session', sessionXp: 2_000_000 }, at(10))
    await expect(prestigeSkill(s.id, at(10))).rejects.toThrow('99')
    await logEntry({ skillId: s.id }, at(10))
    await prestigeSkill(s.id, at(10, 13))
    const w = await loadWorld(TODAY)
    expect(w.progress.skills.get(s.id)).toMatchObject({ prestige: 1, level: { level: 1 } })
  })
})

describe('settings and databases', () => {
  it('returns defaults and merges updates', async () => {
    expect((await getSettings()).theme).toBe('dark')
    await updateSettings({
      theme: 'light',
      profile: { name: 'Ana', avatar: 'mage', onboarded: true },
    })
    expect(await getSettings()).toMatchObject({
      theme: 'light',
      profile: { name: 'Ana' },
      sounds: true,
    })
  })

  it('keeps demo data in a separate database', async () => {
    await createSkill(guitar)
    await switchDatabase(DEMO_DB)
    expect(await skills.all()).toEqual([])
    await switchDatabase(DEMO_DB) // no-op
    await switchDatabase(MAIN_DB)
    expect(await skills.all()).toHaveLength(1)
  })
})

describe('editing entries', () => {
  it('re-prices on edit, clears optional fields and reports lost levels', async () => {
    const s = await createSkill(guitar, at(10))
    const r = await logEntry({ skillId: s.id, minutes: 45, note: 'scales', mood: 3 }, at(10))
    expect(r.characterBefore).toBe(1)
    expect(r.characterAfter).toBe(4)

    const edited = await updateEntry(r.record.id, { minutes: 20 }, at(10, 14))
    expect(edited.xp).toBe(44)
    expect(edited.lost).toMatchObject([{ level: 2 }])
    expect(edited.record).not.toHaveProperty('note')
    expect(edited.record).not.toHaveProperty('mood')
    expect(edited.record.updatedAt).toBe(at(10, 14))
  })

  it('validates edits against the day the entry was logged', async () => {
    const s = await createSkill(guitar, at(10))
    const r = await logEntry({ skillId: s.id, minutes: 30 }, at(10))
    await expect(
      updateEntry(r.record.id, { minutes: 30, dayKey: '2026-03-02' }, at(10)),
    ).rejects.toMatchObject({ problems: ['tooOld'] })
    await expect(updateEntry('nope', { minutes: 5 })).rejects.toThrow('Entry not found')
  })
})

describe('onboarding and preview', () => {
  it('seeds categories once and creates starter skills from templates', async () => {
    await updateSettings({ units: 'imperial' })
    await completeOnboarding({ name: '  Sam ', avatar: 'owl', templateKeys: ['running', 'guitar'] })
    const all = await skills.all()
    expect(all.map((s) => s.name).sort()).toEqual(['Guitar', 'Running'])
    expect(all.find((s) => s.name === 'Running')).toMatchObject({
      unit: 'mi',
      xpPerUnit: 32,
      categoryId: categoryId('fitness'),
    })
    expect((await getSettings()).profile).toEqual({
      name: 'Sam',
      avatar: 'owl',
      onboarded: true,
      titleId: null,
    })
    expect(await ensureCategories()).toHaveLength(7)
  })

  it('previews exactly the XP the entry then earns', async () => {
    const s = await createSkill(guitar, at(9))
    await logEntry({ skillId: s.id, minutes: 30 }, at(9))
    const world = await loadWorld('2026-03-10')
    const p = previewEntry(world, {
      skillId: s.id,
      dayKey: '2026-03-10',
      minutes: 60,
      difficulty: 'hard',
    })!
    const logged = await logEntry({ skillId: s.id, minutes: 60, difficulty: 'hard' }, at(10))
    expect(p.breakdown.total).toBe(logged.xp)
    expect(p.levelsGained).toBe(logged.gained.length)
    expect(previewEntry(world, { skillId: 'x', dayKey: TODAY, difficulty: 'normal' })).toBeNull()
  })
})
