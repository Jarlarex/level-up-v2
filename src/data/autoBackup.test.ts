import { beforeEach, describe, expect, it } from 'vitest'
import type { BackupFolder } from '../platform/backupFolder'
import { DEFINITION_BY_KEY } from '../skills/registry'
import {
  autoBackupName,
  backupsToPrune,
  isAutoBackupDue,
  lastSlot,
  nextSlot,
  runAutoBackup,
} from './autoBackup'
import { MAIN_DB, db, switchDatabase } from './db'
import { draftFromDefinition } from './onboarding'
import { getAutoBackup, getBackupState, startAutoBackup } from './repositories'
import { createSkill } from './services'

/** 18 October 2026, local time. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 9, day, hour, minute).getTime()

function fakeFolder(access: PermissionState = 'granted') {
  const files = new Map<string, string>()
  const folder: BackupFolder & { files: Map<string, string>; failWrites: boolean } = {
    files,
    failWrites: false,
    name: 'Backups',
    access: async () => access,
    requestAccess: async () => true,
    list: async () => [...files.keys()],
    write: async (name, contents) => {
      if (folder.failWrites) throw new Error('NotFoundError')
      files.set(name, contents)
    },
    remove: async (name) => {
      files.delete(name)
    },
  }
  return folder
}

const ours = (names: Iterable<string>) => [...names].filter((n) => n.startsWith('level-up-auto-'))
const addSkill = (now: number) =>
  createSkill(draftFromDefinition(DEFINITION_BY_KEY.get('guitar')!), now)

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('when the daily backup is due', () => {
  it('counts from the latest 21:00, so a missed one runs on opening', () => {
    expect(lastSlot(at(18, 21, 30))).toBe(at(18, 21))
    expect(lastSlot(at(18, 20, 59))).toBe(at(17, 21))
    expect(nextSlot(at(18, 20, 59))).toBe(at(18, 21))
    expect(nextSlot(at(18, 21))).toBe(at(19, 21))
    // Never run: due now.
    expect(isAutoBackupDue(null, at(18, 9))).toBe(true)
    // Ran this afternoon: due again at 21:00, not before.
    expect(isAutoBackupDue(at(18, 15), at(18, 20, 59))).toBe(false)
    expect(isAutoBackupDue(at(18, 15), at(18, 21))).toBe(true)
    // Ran at 21:00 last night; opened this morning: nothing due.
    expect(isAutoBackupDue(at(17, 21), at(18, 8))).toBe(false)
    // The laptop was shut at 21:00 last night: due as soon as it opens.
    expect(isAutoBackupDue(at(16, 21), at(18, 8))).toBe(true)
  })
})

describe('the folder', () => {
  it('names files by local date and time, so they sort oldest first', () => {
    expect(autoBackupName(at(18, 21))).toBe('level-up-auto-2026-10-18-2100.json')
    expect(autoBackupName(at(9, 7, 5))).toBe('level-up-auto-2026-10-09-0705.json')
  })

  it('keeps the newest five daily backups and never touches anything else', () => {
    const names = [
      ...[12, 13, 14, 15, 16, 17, 18].map((d) => autoBackupName(at(d, 21))),
      'level-up-backup-2026-10-01.json',
      'notes.txt',
    ]
    expect(backupsToPrune(names)).toEqual([autoBackupName(at(12, 21)), autoBackupName(at(13, 21))])
    expect(backupsToPrune(names.slice(0, 3))).toEqual([])
  })
})

describe('running the daily backup', () => {
  it('does nothing while it is off', async () => {
    expect(await runAutoBackup(fakeFolder(), at(18, 21))).toBe('off')
  })

  it('writes a full backup and counts it as this device’s latest', async () => {
    await addSkill(at(18, 9))
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder()
    expect(await runAutoBackup(folder, at(18, 21))).toBe('saved')
    const [name] = [...folder.files.keys()]
    expect(name).toBe('level-up-auto-2026-10-18-2100.json')
    const file = JSON.parse(folder.files.get(name!)!)
    expect(file).toMatchObject({ app: 'level-up', exportedAt: at(18, 21) })
    expect(file.tables.skills).toHaveLength(1)
    expect(await getAutoBackup()).toMatchObject({
      lastRunAt: at(18, 21),
      lastSavedAt: at(18, 21),
      problem: null,
    })
    expect((await getBackupState()).lastExportAt).toBe(at(18, 21))
  })

  it('writes nothing on a day with nothing new, and writes again after a change', async () => {
    await addSkill(at(18, 9))
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder()
    await runAutoBackup(folder, at(18, 21))
    expect(await runAutoBackup(folder, at(19, 21))).toBe('unchanged')
    expect(ours(folder.files.keys())).toHaveLength(1)
    expect(await getAutoBackup()).toMatchObject({ lastRunAt: at(19, 21), lastSavedAt: at(18, 21) })

    await addSkill(at(20, 10))
    expect(await runAutoBackup(folder, at(20, 21))).toBe('saved')
    expect(ours(folder.files.keys())).toHaveLength(2)
  })

  it('writes again if the last file has gone from the folder, even with nothing new', async () => {
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder()
    await runAutoBackup(folder, at(18, 21))
    folder.files.clear()
    expect(await runAutoBackup(folder, at(19, 21))).toBe('saved')
    expect(ours(folder.files.keys())).toEqual([autoBackupName(at(19, 21))])
  })

  it('keeps five, oldest out first, and leaves other files alone', async () => {
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder()
    folder.files.set('notes.txt', 'mine')
    for (const day of [12, 13, 14, 15, 16, 17, 18]) {
      await addSkill(at(day, 9))
      await runAutoBackup(folder, at(day, 21))
    }
    expect(ours(folder.files.keys()).sort()).toEqual(
      [14, 15, 16, 17, 18].map((d) => autoBackupName(at(d, 21))),
    )
    expect(folder.files.get('notes.txt')).toBe('mine')
  })

  it('waits for a click when the browser wants one, and writes nothing', async () => {
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder('prompt')
    expect(await runAutoBackup(folder, at(18, 21))).toBe('needs-access')
    expect(folder.files.size).toBe(0)
    expect(await getAutoBackup()).toMatchObject({ problem: 'access', lastRunAt: null })
  })

  it('says so when the folder can’t be written, and clears it once a backup goes through', async () => {
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder()
    folder.failWrites = true
    expect(await runAutoBackup(folder, at(18, 21))).toBe('failed')
    expect((await getAutoBackup())!.problem).toBe('failed')
    folder.failWrites = false
    expect(await runAutoBackup(folder, at(18, 21, 5))).toBe('saved')
    expect((await getAutoBackup())!.problem).toBeNull()
  })

  it('skips a run another tab has just done', async () => {
    await startAutoBackup('handle', 'Backups')
    const folder = fakeFolder()
    await runAutoBackup(folder, at(18, 21))
    await addSkill(at(18, 21, 1))
    expect(await runAutoBackup(folder, at(18, 21, 2), { due: true })).toBe('unchanged')
    expect(ours(folder.files.keys())).toHaveLength(1)
  })
})
