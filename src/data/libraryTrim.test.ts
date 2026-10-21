import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { importBackup, readBackup } from './backup'
import { exportBackup } from './backupExport'
import { MAIN_DB, db, switchDatabase } from './db'
import { RETIRED_SKILLS, isEmptyReport, trimLibrary, trimTables } from './libraryTrim'
import { getTrimNotice } from './repositories'
import { recheckAchievements } from './services'
import { loadWorld } from './world'

const NAME = 'level-up-trim-test'
const TODAY = '2026-03-10'

/** The v7 schema: a database as the app left it before the library was trimmed. */
const V7 = {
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
}

const base = { createdAt: 1, updatedAt: 1, deletedAt: null }
const skill = (id: string, name: string, definitionKey: string, mode = 'time', extra = {}) => ({
  ...base,
  id,
  name,
  definitionKey,
  mode,
  unit: mode === 'amount' ? 'reps' : '',
  xpPerUnit: mode === 'amount' ? 1 : 0,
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
  ...extra,
})
const entry = (id: string, skillId: string, day: number, extra = {}) => ({
  ...base,
  id,
  skillId,
  dayKey: `2026-03-0${day}`,
  loggedDayKey: `2026-03-0${day}`,
  hour: 9,
  minutes: 30,
  difficulty: 'normal',
  createdAt: new Date(2026, 2, day, 9).getTime(),
  ...extra,
})

afterEach(async () => {
  await switchDatabase(MAIN_DB)
  await Dexie.delete(NAME)
})

describe('trimming the skill library', () => {
  it('moves, deletes and renames on upgrade', async () => {
    await Dexie.delete(NAME)
    const old = new Dexie(NAME)
    old.version(7).stores(V7)
    await old
      .table('skills')
      .bulkAdd([
        skill('gym', 'Gym', 'gym', 'session'),
        skill('str', 'Strength Training', 'strength'),
        skill('core', 'Core', null as unknown as string, 'time', { parentId: 'str' }),
        skill('wood', 'Woodworking', 'woodwork'),
        skill('chess', 'Chess', 'chess', 'session'),
        skill('med', 'Meditation', 'meditation'),
        skill('push', 'Push-ups', 'pushups', 'amount', { icon: 'bike' }),
        skill('pals', 'Time with Friends', 'friends', 'session'),
        skill('run', 'Running', 'running', 'timeAmount', { parentId: 'gym' }),
        skill('code', 'Programming', 'programming'),
        skill('es', 'Spanish', 'language'),
      ])
    await old.table('entries').bulkAdd([
      entry('g1', 'gym', 2, { details: { category: 'push' }, pricing: 'definition' }),
      entry('s1', 'str', 3),
      entry('s2', 'str', 4, { details: { focus: 'core' }, pricing: 'definition' }),
      entry('w1', 'wood', 5),
      entry('c1', 'chess', 6, { minutes: undefined }),
      entry('p1', 'push', 7, { minutes: undefined, amount: 40 }),
      // Logged when Calisthenics counted reps: 20 pull-ups at 2× is 40 base.
      entry('p2', 'push', 8, {
        minutes: undefined,
        amount: 20,
        details: { movement: 'pull-ups', sets: 4, bestSet: 6 },
        pricing: 'definition',
      }),
      entry('k1', 'code', 8, {
        details: { project: 'Level Up', study: 'study' },
        pricing: 'definition',
      }),
      entry('l1', 'es', 9, { details: { study: 'practice' }, pricing: 'definition' }),
    ])
    await old.table('habits').add({
      ...base,
      id: 'h',
      title: 'Plank',
      icon: 'bike',
      color: '#7d9b6a',
      kind: 'do',
      schedule: { type: 'daily' },
      skillId: 'str',
      xp: 5,
      startDay: '2026-03-01',
      archived: false,
      sortOrder: 0,
    })
    await old.table('quests').add({
      ...base,
      id: 'q',
      title: 'Train twice',
      notes: '',
      kind: 'weekly',
      repeat: true,
      startDay: '2026-03-01',
      deadline: null,
      condition: { type: 'sessions', target: 2, skillId: 'str' },
      steps: [],
      skillIds: ['str'],
      xpReward: 50,
      goldReward: 10,
      source: { type: 'user' },
      archived: false,
    })
    await old.table('settings').add({
      key: 'settings',
      value: { xpOverrides: { parentShare: 0.3, streakBonusCap: 0.4 } },
      updatedAt: 1,
    })
    old.close()

    // Opening it runs the upgrade.
    await switchDatabase(NAME)
    const d = db()
    const skills = new Map((await d.skills.toArray()).map((s) => [s.id, s]))

    // Strength Training folded into Gym: entries, habit and quest follow.
    expect(await d.entries.get('s1')).toMatchObject({ skillId: 'gym', pricing: 'definition' })
    expect((await d.entries.get('s2'))!.skillId).toBe('gym')
    expect(skills.has('str')).toBe(false)
    // Its old sub-skill is kept, standing on its own like every skill.
    expect(skills.get('core')).not.toHaveProperty('parentId')
    expect((await d.habits.get('h'))!.skillId).toBe('gym')
    const q = (await d.quests.get('q'))!
    expect(q.skillIds).toEqual(['gym'])
    expect(q.condition).toMatchObject({ skillId: 'gym' })

    // Woodworking had nowhere to go, so DIY & Repairs was created for it.
    const diy = [...skills.values()].find((s) => s.definitionKey === 'diy-and-repairs')!
    expect(diy.name).toBe('DIY & Repairs')
    expect((await d.entries.get('w1'))!.skillId).toBe(diy.id)

    // Chess and Meditation are gone for good, with Chess's entry.
    expect(skills.has('chess')).toBe(false)
    expect(await d.entries.get('c1')).toBeUndefined()
    expect(skills.has('med')).toBe(false)

    // The parent share setting is gone; other tuning stays.
    expect((await d.settings.get('settings'))!.value.xpOverrides).toEqual({ streakBonusCap: 0.4 })

    // "Practice or study" is gone from every entry; the rest of each entry stays, XP unchanged.
    expect((await d.entries.get('k1'))!.details).toEqual({ project: 'Level Up' })
    expect(await d.entries.get('l1')).not.toHaveProperty('details')

    // No skill is part of another any more.
    expect([...skills.values()].some((s) => 'parentId' in s)).toBe(false)

    // Old definition keys are the current ones now.
    expect(skills.get('pals')!.definitionKey).toBe('time-with-friends')

    // Push-ups is Calisthenics now, with its entry. Icons are never swapped: every one is offered.
    expect(skills.get('push')).toMatchObject({
      name: 'Calisthenics',
      definitionKey: 'calisthenics',
      icon: 'bike',
    })
    expect((await d.entries.get('p1'))!.skillId).toBe('push')
    expect((await d.habits.get('h'))!.icon).toBe('bike')

    // Calisthenics entries from the reps days carry the XP they earned; the movement is the focus.
    expect(await d.entries.get('p1')).toMatchObject({
      pricing: 'fixed',
      base: 40,
      effort: 20,
      amount: 40,
      details: { focus: 'push-ups' },
    })
    expect(await d.entries.get('p2')).toMatchObject({
      pricing: 'fixed',
      base: 40,
      details: { focus: 'pull-ups' },
    })
    expect((await d.entries.get('p2'))!.details).not.toHaveProperty('sets')
    expect(skills.get('push')).toMatchObject({ mode: 'time', unit: '', xpPerUnit: 0 })

    // Moved time entries keep their XP: 30 minutes is 60 base, as before.
    const w = await loadWorld(TODAY)
    expect(w.progress.entryXp.get('p1')!.base).toBe(40)
    expect(w.progress.entryXp.get('p2')!.base).toBe(40)
    expect(w.progress.entryXp.get('s1')!.base).toBe(60)
    expect(w.progress.entryXp.get('w1')!.base).toBe(60)
    expect(w.progress.entryXp.get('k1')!.base).toBe(60)
    expect(w.progress.entryXp.get('l1')!.base).toBe(60)

    // The notice says what happened, with the XP that went: one session of Chess, 50 × 1.1.
    expect(await getTrimNotice()).toEqual({
      moved: [
        { from: 'Strength Training', to: 'Gym', entries: 2 },
        { from: 'Woodworking', to: 'DIY & Repairs', entries: 1 },
      ],
      deleted: [
        { name: 'Chess', entries: 1, xp: 55 },
        { name: 'Meditation', entries: 0, xp: 0 },
      ],
      renamed: [{ from: 'Push-ups', to: 'Calisthenics' }],
    })

    // Running it again changes nothing.
    const again = await trimLibrary(trimTables((name) => d.table(name)))
    expect(isEmptyReport(again)).toBe(true)
  })

  // v9 may have run only partly (it was being written while a tab hot-reloaded); v10 finishes.
  for (const from of [8, 9])
    it(`deletes skills an earlier trim archived, and everything that pointed at them (from v${from})`, async () => {
      await Dexie.delete(NAME)
      const old = new Dexie(NAME)
      old.version(from).stores(V7)
      await old
        .table('skills')
        .bulkAdd([
          skill('gym', 'Gym', 'gym', 'session'),
          skill('yoga', 'Yoga', 'yoga', 'time', { archived: true, parentId: 'gym' }),
          skill('flow', 'Flow', null as unknown as string, 'time', { parentId: 'yoga' }),
          skill('chess', 'Chess', 'chess', 'session', { deletedAt: 5 }),
        ])
      // Ten entries in all, eight of them Yoga's.
      await old
        .table('entries')
        .bulkAdd([
          entry('g1', 'gym', 1),
          entry('g2', 'gym', 2),
          ...[1, 2, 3, 4, 5, 6, 7, 8].map((day) =>
            entry(`y${day}`, 'yoga', day, { photoId: day === 1 ? 'ph' : undefined }),
          ),
          entry('c1', 'chess', 3, { deletedAt: 5 }),
        ])
      await old.table('photos').add({ ...base, id: 'ph', entryId: 'y1', mime: 'image/jpeg' })
      await old.table('prestiges').add({ ...base, id: 'star', skillId: 'yoga' })
      await old.table('habits').add({
        ...base,
        id: 'h',
        title: 'Stretch',
        icon: 'wind',
        color: '#7d9b6a',
        kind: 'do',
        schedule: { type: 'daily' },
        skillId: 'yoga',
        xp: 5,
        startDay: '2026-03-01',
        archived: false,
        sortOrder: 0,
      })
      await old.table('quests').add({
        ...base,
        id: 'q',
        title: 'Yoga twice',
        notes: '',
        kind: 'weekly',
        repeat: true,
        startDay: '2026-03-01',
        deadline: null,
        condition: { type: 'sessions', target: 2, skillId: 'yoga' },
        steps: [],
        skillIds: ['yoga', 'gym'],
        xpReward: 50,
        goldReward: 10,
        source: { type: 'user' },
        archived: false,
      })
      await old.table('achievementUnlocks').bulkAdd([
        { ...base, id: 'u1', achievementId: 'first-log' },
        { ...base, id: 'u2', achievementId: 'log-10' },
      ])
      await old.table('settings').add({
        key: 'settings',
        value: { profile: { name: 'Robin', avatar: 'ranger', onboarded: true, titleId: 'log-10' } },
        updatedAt: 1,
      })
      await old.table('meta').add({
        key: 'libraryTrim',
        value: { report: { moved: [], archived: [{ name: 'Yoga', entries: 8 }] }, dismissed: true },
      })
      old.close()

      await switchDatabase(NAME)
      const d = db()

      // Yoga and its entries, photo and prestige star are gone for good, tombstoned Chess too.
      expect((await d.skills.toArray()).map((s) => s.id).sort()).toEqual(['flow', 'gym'])
      expect((await d.entries.toArray()).map((e) => e.id).sort()).toEqual(['g1', 'g2'])
      expect(await d.photos.count()).toBe(0)
      expect(await d.prestiges.count()).toBe(0)
      // Nothing points at it: the habit is unlinked, the quest is manual. Its old sub-skill stays.
      expect((await d.habits.get('h'))!.skillId).toBeNull()
      expect(await d.skills.get('flow')).not.toHaveProperty('parentId')
      expect(await d.quests.get('q')).toMatchObject({
        skillIds: ['gym'],
        condition: { type: 'manual' },
      })
      const notice = (await getTrimNotice())!
      expect(notice.deleted).toEqual([{ name: 'Yoga', entries: 8, xp: expect.any(Number) }])
      expect(notice.deleted[0]!.xp).toBeGreaterThan(8 * 60)

      // Achievements are checked again: ten entries are down to two, so "10 activities" goes, and
      // with it the title it was standing in for here. "First Steps" stays.
      expect((await recheckAchievements()).map((a) => a.id)).toEqual(['log-10'])
      expect((await d.achievementUnlocks.toArray()).map((u) => u.achievementId)).toEqual([
        'first-log',
      ])
      expect((await d.settings.get('settings'))!.value.profile.titleId).toBeNull()
      // Only once.
      expect(await recheckAchievements()).toEqual([])
      const w = await loadWorld(TODAY)
      expect(w.achievementStats.entries).toBe(2)
    })

  for (const from of [10, 11])
    it(`makes every skill stand on its own, keeping the notice on Today (from v${from})`, async () => {
      await Dexie.delete(NAME)
      const old = new Dexie(NAME)
      old.version(from).stores(V7)
      await old
        .table('skills')
        .bulkAdd([
          skill('gym', 'Gym', 'gym', 'session'),
          skill('run', 'Running', 'running', 'timeAmount', { parentId: 'gym' }),
          skill('str', 'Stretching', 'stretching', 'time', { parentId: 'gym' }),
        ])
      const report = { moved: [], deleted: [{ name: 'Yoga', entries: 1, xp: 60 }], renamed: [] }
      await old.table('meta').add({ key: 'libraryTrim', value: { report, dismissed: false } })
      old.close()

      await switchDatabase(NAME)
      const skills = await db().skills.toArray()
      expect(skills.map((s) => s.id).sort()).toEqual(['gym', 'run', 'str'])
      expect(skills.some((s) => 'parentId' in s)).toBe(false)
      expect(await getTrimNotice()).toEqual(report)
    })

  it('takes back skill-count achievements the deleted copies of a second setup earned', async () => {
    await Dexie.delete(NAME)
    const old = new Dexie(NAME)
    old.version(12).stores({ ...V7, skills: 'id, categoryId, updatedAt' })
    // Three skills left after deleting the copies; "Renaissance" (10 skills) came from them.
    await old
      .table('skills')
      .bulkAdd([
        skill('gym', 'Gym', 'gym', 'session'),
        skill('gtr', 'Guitar', 'guitar'),
        skill('run', 'Running', 'running', 'timeAmount'),
        skill('gtr2', 'Guitar', 'guitar', 'time', { deletedAt: 5 }),
      ])
    await old.table('achievementUnlocks').bulkAdd([
      { ...base, id: 'u1', achievementId: 'skills-3' },
      { ...base, id: 'u2', achievementId: 'skills-10' },
    ])
    old.close()

    await switchDatabase(NAME)
    expect((await recheckAchievements()).map((a) => a.id)).toEqual(['skills-10'])
    expect((await db().achievementUnlocks.toArray()).map((u) => u.achievementId)).toEqual([
      'skills-3',
    ])
    // Once only: unlocks are sticky again afterwards.
    expect(await recheckAchievements()).toEqual([])
  })

  it('adds Upper and Lower to an edited gym split, and leaves the defaults to themselves', async () => {
    await Dexie.delete(NAME)
    const old = new Dexie(NAME)
    old.version(13).stores({ ...V7, skills: 'id, categoryId, updatedAt' })
    const day = (id: string, name: string) => ({ id, name, items: [] })
    await old.table('skills').bulkAdd([
      skill('mine', 'Gym', 'gym', 'session', {
        config: { library: [day('push', 'Push'), day('pull', 'Pull')] },
      }),
      skill('theirs', 'Lifting', 'gym', 'session', {
        config: { library: [day('a', 'Upper'), day('b', 'Legs')] },
      }),
      skill('plain', 'Gym 2', 'gym', 'session'),
    ])
    old.close()

    await switchDatabase(NAME)
    const names = async (id: string) =>
      (await db().skills.get(id))!.config?.library?.map((g) => g.name)
    expect(await names('mine')).toEqual(['Push', 'Pull', 'Upper', 'Lower'])
    // An Upper day by another id isn't doubled.
    expect(await names('theirs')).toEqual(['Upper', 'Legs', 'Lower'])
    // Still on the defaults, which now have them: nothing stored.
    expect(await names('plain')).toBeUndefined()
  })

  it('tidies an old backup on import the same way', async () => {
    await switchDatabase(NAME)
    const file = await exportBackup({}, 1)
    // A backup from before definitions: no definitionKey, linked by template name.
    file.tables.skills = [
      skill('str', 'Strength Training', undefined as unknown as string),
      skill('fam', 'Family Time', undefined as unknown as string),
      skill('lego', 'LEGO', 'lego'),
    ]
    for (const s of file.tables.skills.slice(0, 2))
      delete (s as Record<string, unknown>).definitionKey
    file.tables.skills.push(skill('yoga', 'Yoga', 'yoga', 'time', { archived: true }))
    file.tables.entries = [entry('s1', 'str', 3), entry('y1', 'yoga', 4)]
    await importBackup(readBackup(JSON.stringify(file)), 'replace')
    const w = await loadWorld(TODAY)
    const gym = w.skills.find((s) => s.definitionKey === 'gym')!
    expect(w.entries.map((e) => e.skillId)).toEqual([gym.id])
    // The backup's parent links are dropped: every skill stands on its own.
    expect(w.skills.some((s) => 'parentId' in s)).toBe(false)
    expect(w.skills.some((s) => s.name === 'Strength Training')).toBe(false)
    // An archived retired skill in the backup doesn't come back.
    expect(await db().skills.get('yoga')).toBeUndefined()
    expect(await db().entries.get('y1')).toBeUndefined()
    // Linked by its template name, or by an old key: either way, the current key.
    expect(w.skills.find((s) => s.id === 'fam')!.definitionKey).toBe('family-time')
    expect(w.skills.find((s) => s.id === 'lego')!.definitionKey).toBe('lego-building')
  })

  it('knows every retired skill by its old key', () => {
    expect(Object.keys(RETIRED_SKILLS)).toHaveLength(23)
  })
})
