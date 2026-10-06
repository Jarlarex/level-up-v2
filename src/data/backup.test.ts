import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BACKUP_FORMAT,
  BackupError,
  backupFileName,
  exportBackup,
  importBackup,
  readBackup,
  wipeEverything,
} from './backup'
import { DEMO_DB, MAIN_DB, db, switchDatabase } from './db'
import { bootDatabase, enterDemo, exitDemo, generateDemo, isDemo } from './demo'
import { entries, getSettings, photos, skills, updateSettings } from './repositories'
import { createSkill, deleteEntry, logEntry, type SkillDraft } from './services'
import { loadWorld } from './world'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()

const draft: SkillDraft = {
  name: 'Guitar',
  icon: 'guitar',
  color: '#9a74a6',
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: false,
  weights: {},
}

async function fresh(name = MAIN_DB) {
  await switchDatabase(name)
  await db().delete()
  await db().open()
}

beforeEach(async () => {
  try {
    localStorage.clear()
  } catch {
    // no localStorage in this environment
  }
  await fresh()
})

describe('backup', () => {
  it('round-trips everything through a file', async () => {
    const s = await createSkill(draft, at(9))
    const e = await logEntry({ skillId: s.id, minutes: 30, note: 'scales' }, at(10))
    await updateSettings({ profile: { name: 'Sam', avatar: 'owl', onboarded: true } })
    const text = JSON.stringify(await exportBackup({}, at(10, 20)))

    await wipeEverything()
    expect(await skills.all()).toEqual([])

    const preview = readBackup(text)
    expect(preview).toMatchObject({ name: 'Sam', exportedAt: at(10, 20), skipped: {} })
    expect(preview.counts).toMatchObject({ skills: 1, entries: 1 })
    await importBackup(preview, 'replace')
    expect((await entries.get(e.record.id))?.note).toBe('scales')
    expect((await getSettings()).profile.name).toBe('Sam')
    expect((await loadWorld('2026-03-10')).progress.skills.get(s.id)!.totalXp).toBe(66)
  })

  it('merges by newest copy, applies deletes, and is safe to repeat', async () => {
    const s = await createSkill(draft, at(9))
    const keep = await logEntry({ skillId: s.id, minutes: 30 }, at(10))
    const gone = await logEntry({ skillId: s.id, minutes: 10 }, at(10, 13))
    const before = readBackup(JSON.stringify(await exportBackup()))

    // On "another device": delete one entry, rename the skill later than the backup.
    await deleteEntry(gone.record.id, at(10, 14))
    await skills.update(s.id, { name: 'Electric Guitar' }, at(10, 15))
    const after = readBackup(JSON.stringify(await exportBackup()))

    await fresh()
    await importBackup(before, 'merge')
    expect(await entries.all()).toHaveLength(2)
    const r1 = await importBackup(after, 'merge')
    expect(r1.written).toBeGreaterThan(0)
    expect((await entries.all()).map((e) => e.id)).toEqual([keep.record.id])
    expect((await skills.get(s.id))!.name).toBe('Electric Guitar')

    // Older data never overwrites newer, and re-importing changes nothing.
    await importBackup(before, 'merge')
    expect((await skills.get(s.id))!.name).toBe('Electric Guitar')
    expect((await importBackup(after, 'merge')).written).toBe(0)
  })

  it('rejects files that are not backups and skips bad rows', () => {
    expect(() => readBackup('not json')).toThrow(BackupError)
    expect(() => readBackup('{"hello":1}')).toThrow('doesn’t look like')
    const future = {
      app: 'level-up',
      format: BACKUP_FORMAT + 1,
      exportedAt: 1,
      settings: { profile: { name: '' } },
      tables: {},
    }
    expect(() => readBackup(JSON.stringify(future))).toThrow('newer version')

    const file = {
      app: 'level-up',
      format: 1,
      exportedAt: 1,
      settings: { profile: { name: 'x' } },
      tables: {
        entries: [
          {
            id: 'ok',
            createdAt: 1,
            updatedAt: 1,
            deletedAt: null,
            skillId: 's',
            dayKey: '2026-03-10',
            loggedDayKey: '2026-03-10',
            hour: 9,
            minutes: 5,
            difficulty: 'normal',
          },
          {
            id: 'bad',
            createdAt: 1,
            updatedAt: 1,
            deletedAt: null,
            skillId: 's',
            dayKey: 'yesterday',
            loggedDayKey: '2026-03-10',
            hour: 9,
            difficulty: 'normal',
          },
        ],
      },
    }
    const preview = readBackup(JSON.stringify(file))
    expect(preview.counts.entries).toBe(1)
    expect(preview.skipped).toEqual({ entries: 1 })
  })

  it('exports photos only when asked, and restores them as blobs', async () => {
    const blob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })
    await photos.create({ id: 'p1', entryId: 'e1', blob, mime: 'image/png' }, at(10))
    expect((await exportBackup()).photos).toBeUndefined()
    const file = await exportBackup({ photos: true })
    expect(file.photos![0]!.dataUrl).toBe('data:image/png;base64,iVBORw==')
    await wipeEverything()
    await importBackup(readBackup(JSON.stringify(file)), 'merge')
    const back = await db().photos.get('p1')
    expect(back?.blob.size).toBe(4)
  })

  it('names files by date', () => {
    expect(backupFileName(at(5))).toBe('level-up-backup-2026-03-05.json')
  })
})

describe('demo mode', () => {
  it('builds a separate world and leaves real data alone', async () => {
    await createSkill(draft, at(9))
    await enterDemo(at(10))
    expect(isDemo()).toBe(true)
    const w = await loadWorld('2026-03-10')
    expect(w.skills.length).toBe(16)
    expect(w.skills.find((s) => s.definitionKey === 'gym')).toBeDefined()
    // Running stands alone; Stretching is a sub-skill of Gym, so parents are covered.
    expect(w.skills.find((s) => s.definitionKey === 'running')!.parentId).toBeNull()
    expect(w.entries.length).toBeGreaterThan(150)
    expect(w.skills.some((s) => s.parentId)).toBe(true)
    expect(w.habits).toHaveLength(3)
    expect(w.completions.length).toBeGreaterThan(5)
    expect(w.settings.profile).toMatchObject({ name: 'Robin', onboarded: true })
    expect(w.gold.balance).toBeGreaterThan(0)

    await exitDemo()
    expect(isDemo()).toBe(false)
    expect((await skills.all()).map((s) => s.name)).toEqual(['Guitar'])
    expect(await Dexie.exists(DEMO_DB)).toBe(false)
  })

  it('is deterministic for a given day', async () => {
    await fresh(DEMO_DB)
    await generateDemo(at(10))
    const a = (await entries.all()).map((e) => [e.dayKey, e.minutes, e.amount].join())
    await fresh(DEMO_DB)
    await generateDemo(at(10))
    const b = (await entries.all()).map((e) => [e.dayKey, e.minutes, e.amount].join())
    expect(a.sort()).toEqual(b.sort())
  })

  it('boots into whichever database was active', async () => {
    await bootDatabase()
    expect(db().name).toBe(MAIN_DB)
  })
})
