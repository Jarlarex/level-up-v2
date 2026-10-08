import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { importBackup, readBackup } from './backup'
import { exportBackup } from './backupExport'
import { LevelUpDb, MAIN_DB, db, switchDatabase } from './db'
import { createHabit, toggleHabit, updateHabit, type HabitDraft } from './habits'
import { draftFromDefinition } from './onboarding'
import { previewEntry } from './preview'
import { entries } from './repositories'
import {
  EntryValidationError,
  createSkill,
  logEntry,
  updateEntry,
  type SkillDraft,
} from './services'
import type { Entry, Skill } from './types'
import { HABIT_CHARACTER_WEIGHT, loadWorld } from './world'
import { DEFINITION_BY_KEY } from '../skills/registry'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()
const TODAY = '2026-03-10'
const def = (key: string) => DEFINITION_BY_KEY.get(key)!

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('logging through definitions', () => {
  it('stores gym details, prices them by the definition and previews the same XP', async () => {
    const gym = await createSkill(draftFromDefinition(def('gym')), at(10, 8))
    const values = {
      category: 'push',
      exercises: [
        {
          exerciseId: 'bench-press',
          name: 'Bench press',
          sets: [
            { reps: 10, kg: 20, warmup: true },
            { reps: 5, kg: 60 },
            { reps: 5, kg: 60 },
          ],
        },
      ],
    }
    const world = await loadWorld(TODAY)
    const preview = previewEntry(world, {
      skillId: gym.id,
      dayKey: TODAY,
      difficulty: 'hard',
      values,
    })!
    const r = await logEntry({ skillId: gym.id, values }, at(10))
    expect(r.record.pricing).toBe('definition')
    expect(r.record.details).toEqual(values)
    expect(r.record.minutes).toBeUndefined()
    expect(r.xp).toBeGreaterThan(0)
    expect(r.xp).toBe(preview.breakdown.total)
  })

  it('explains what is missing in plain words', async () => {
    const scripture = await createSkill(draftFromDefinition(def('scripture')), at(10, 8))
    const err = await logEntry({ skillId: scripture.id, values: {} }, at(10)).catch((e) => e)
    expect(err).toBeInstanceOf(EntryValidationError)
    expect((err as EntryValidationError).messages).toEqual(
      expect.arrayContaining(['Add book.', 'Add from chapter.']),
    )
    const future = await logEntry(
      { skillId: scripture.id, dayKey: '2026-03-11', values: { book: 'mark', from: 1 } },
      at(10),
    ).catch((e) => e)
    expect((future as EntryValidationError).problems).toEqual(['future'])
  })

  it('logs a session-only skill in one tap', async () => {
    const prayer = await createSkill(draftFromDefinition(def('prayer')), at(10, 8))
    const r = await logEntry({ skillId: prayer.id, values: { type: 'rosary' } }, at(10))
    expect(r.xp).toBeGreaterThan(0)
  })

  it('keeps an edit without values from dropping details', async () => {
    const run = await createSkill(draftFromDefinition(def('running')), at(10, 8))
    const r = await logEntry({ skillId: run.id, values: { minutes: 30, runType: 'tempo' } }, at(10))
    await updateEntry(r.record.id, { minutes: 35, amount: 6 }, at(10, 13))
    expect((await entries.get(r.record.id))!.details).toEqual({ runType: 'tempo' })
  })
})

describe('old entries', () => {
  it('keep their exact XP after their skill is linked to a definition', async () => {
    const draft: SkillDraft = { ...draftFromDefinition(def('running')), definitionKey: null }
    const run = await createSkill(draft, at(1))
    // An entry from before definitions: minutes and amount only, no pricing flag.
    await entries.create(
      {
        skillId: run.id,
        dayKey: '2026-03-02',
        loggedDayKey: '2026-03-02',
        hour: 7,
        minutes: 42,
        amount: 8.4,
        difficulty: 'normal',
      } satisfies Omit<Entry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
      at(2),
    )
    const before = await loadWorld(TODAY)
    await db().skills.update(run.id, { definitionKey: 'running' })
    const after = await loadWorld(TODAY)
    expect(after.progress.skills.get(run.id)!.totalXp).toBe(
      before.progress.skills.get(run.id)!.totalXp,
    )
  })

  it('a stored Gaming session is priced at today’s rate: 1 XP a minute', async () => {
    const gaming = await createSkill(draftFromDefinition(def('gaming')), at(1))
    const e = await entries.create(
      {
        skillId: gaming.id,
        dayKey: '2026-03-02',
        loggedDayKey: '2026-03-02',
        hour: 20,
        minutes: 60,
        difficulty: 'normal',
        details: { game: 'Rocket League' },
        pricing: 'definition',
      } satisfies Omit<Entry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
      at(2, 20),
    )
    const w = await loadWorld(TODAY)
    expect(w.progress.entryXp.get(e.id)).toMatchObject({ base: 60, effortMinutes: 60 })
  })
})

describe('the v7 migration', () => {
  it('links template-made skills, leaves custom and imperial ones generic, and types habits', async () => {
    const name = 'level-up-migration-test'
    await Dexie.delete(name)
    // The v6 database, as an older version of the app left it.
    const old = new Dexie(name)
    old.version(6).stores({
      skills: 'id, parentId, categoryId, updatedAt',
      entries: 'id, skillId, dayKey, createdAt, updatedAt',
      prestiges: 'id, skillId, createdAt',
      categories: 'id, updatedAt',
      settings: 'key',
      quests: 'id, kind, updatedAt',
      questCompletions: 'id, questId, dayKey, updatedAt',
      habits: 'id, updatedAt',
      habitChecks: 'id, habitId, dayKey, updatedAt',
      meta: 'key',
      achievementUnlocks: 'id, achievementId, updatedAt',
      rewards: 'id, updatedAt',
      purchases: 'id, rewardId, updatedAt',
      journal: 'id, dayKey, updatedAt',
      photos: 'id, entryId, updatedAt',
    })
    const skill = (id: string, name: string, mode: Skill['mode'], unit = '') => ({
      id,
      name,
      mode,
      unit,
      xpPerUnit: 20,
      icon: 'sparkles',
      color: '#7d9b6a',
      categoryId: null,
      parentId: null,
      difficulty: 'normal',
      rustEnabled: true,
      weights: {},
      milestones: [],
      notes: '',
      archived: false,
      sortOrder: 0,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    await old
      .table('skills')
      .bulkAdd([
        skill('a', 'Running', 'timeAmount', 'km'),
        skill('b', 'Running', 'timeAmount', 'mi'),
        skill('c', 'Kite surfing', 'time'),
        skill('d', 'Guitar', 'time'),
      ])
    await old.table('entries').add({
      id: 'e',
      skillId: 'a',
      dayKey: '2026-03-01',
      loggedDayKey: '2026-03-01',
      hour: 8,
      minutes: 30,
      amount: 5,
      difficulty: 'normal',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    await old.table('habits').add({
      id: 'h',
      title: 'Floss',
      icon: 'sun',
      color: '#7d9b6a',
      schedule: { type: 'daily' },
      skillId: null,
      xp: 0,
      startDay: '2026-03-01',
      archived: false,
      sortOrder: 0,
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    })
    old.close()

    const upgraded = new LevelUpDb(name)
    await upgraded.open()
    const byId = new Map((await upgraded.skills.toArray()).map((s) => [s.id, s.definitionKey]))
    expect(Object.fromEntries(byId)).toEqual({ a: 'running', b: null, c: null, d: 'guitar' })
    expect((await upgraded.habits.get('h'))!.kind).toBe('do')
    // Entries are untouched.
    expect(await upgraded.entries.get('e')).toMatchObject({ minutes: 30, amount: 5 })
    expect((await upgraded.entries.get('e'))!.pricing).toBeUndefined()
    upgraded.close()
    await Dexie.delete(name)
  })
})

const habitDraft = (over: Partial<HabitDraft> = {}): HabitDraft => ({
  title: 'No phone before 08:00',
  icon: 'moon',
  color: '#7d9b6a',
  schedule: { type: 'daily' },
  skillId: null,
  xp: 0,
  kind: 'avoid',
  ...over,
})

describe('habits', () => {
  it('stores kind, display name and time, and validates the time', async () => {
    const h = await createHabit(
      habitDraft({ displayName: '  Morning  ', timeCondition: { type: 'before', time: '08:00' } }),
      at(9),
    )
    expect(h).toMatchObject({
      kind: 'avoid',
      displayName: 'Morning',
      timeCondition: { type: 'before', time: '08:00' },
    })
    await expect(
      updateHabit(h.id, habitDraft({ timeCondition: { type: 'after', time: '25:00' } })),
    ).rejects.toThrow('24-hour')
  })

  it('pays modest habit XP into the character level, with a toast amount', async () => {
    const h = await createHabit(habitDraft(), at(4))
    const before = await loadWorld(TODAY)
    let last = 0
    for (let d = 4; d <= 10; d++)
      last = (await toggleHabit(h.id, `2026-03-${String(d).padStart(2, '0')}`, at(10))).xp
    const w = await loadWorld(TODAY)
    expect(last).toBeGreaterThan(10)
    expect(w.habitXp.total).toBeGreaterThan(70)
    expect(w.habitStats.get(h.id)).toMatchObject({ current: 7, rate: 1 })
    expect(w.character.level).toBeGreaterThanOrEqual(before.character.level)
    // Half weight: habit levels count for half a skill level each.
    expect(HABIT_CHARACTER_WEIGHT).toBe(0.5)
    // Unticking takes it back.
    const off = await toggleHabit(h.id, TODAY, at(10, 13))
    expect(off).toMatchObject({ checked: false, xp: 0 })
    expect((await loadWorld(TODAY)).habitXp.total).toBeLessThan(w.habitXp.total)
  })
})

describe('backups', () => {
  it('round-trip details, config and habit fields', async () => {
    const gym = await createSkill(
      {
        ...draftFromDefinition(def('gym')),
        config: { library: [{ id: 'upper', name: 'Upper', items: [{ id: 'row', name: 'Row' }] }] },
      },
      at(10, 8),
    )
    await logEntry(
      {
        skillId: gym.id,
        values: {
          category: 'upper',
          exercises: [{ exerciseId: 'row', name: 'Row', sets: [{ reps: 8, kg: 50 }] }],
        },
      },
      at(10),
    )
    await createHabit(habitDraft({ displayName: 'Mornings' }), at(10))
    const file = await exportBackup({}, at(10))
    await db().delete()
    await db().open()
    const preview = readBackup(JSON.stringify(file))
    expect(preview.skipped).toEqual({})
    await importBackup(preview, 'replace')
    const w = await loadWorld(TODAY)
    expect(w.skills[0]!.config?.library?.[0]?.name).toBe('Upper')
    expect(w.entries[0]!.details).toMatchObject({ category: 'upper' })
    expect(w.habits[0]).toMatchObject({ kind: 'avoid', displayName: 'Mornings' })
  })

  it('upgrade rows from backups made before definitions', async () => {
    const file = await exportBackup({}, at(10))
    file.tables.skills = [
      {
        id: 's',
        name: 'Reading',
        mode: 'amount',
        unit: 'pages',
        xpPerUnit: 2,
        icon: 'book',
        color: '#5b8db3',
        categoryId: null,
        parentId: null,
        difficulty: 'normal',
        rustEnabled: true,
        weights: {},
        milestones: [],
        notes: '',
        archived: false,
        sortOrder: 0,
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
      },
    ]
    file.tables.habits = [
      {
        id: 'h',
        title: 'Floss',
        icon: 'sun',
        color: '#7d9b6a',
        schedule: { type: 'daily' },
        skillId: null,
        xp: 0,
        startDay: '2026-03-01',
        archived: false,
        sortOrder: 0,
        createdAt: 1,
        updatedAt: 1,
        deletedAt: null,
      },
    ]
    await importBackup(readBackup(JSON.stringify(file)), 'merge')
    expect((await db().skills.get('s'))!.definitionKey).toBe('reading')
    expect((await db().habits.get('h'))!.kind).toBe('do')
  })
})
