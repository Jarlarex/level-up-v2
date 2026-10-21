import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/download', () => ({ saveFile: vi.fn(async () => true) }))

import { saveFile } from '../lib/download'
import {
  BACKUP_NUDGE_DAYS,
  daysSinceBackup,
  exportAndRecord,
  shouldNudgeBackup,
  snoozeBackupNudge,
} from './backupReminder'
import { MAIN_DB, db, switchDatabase } from './db'
import { getBackupState } from './repositories'
import { loadWorld } from './world'

const DAY = 86_400_000
const t0 = new Date(2026, 2, 1, 12).getTime()
const never = { lastExportAt: null, snoozedUntil: null }

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('backup reminder', () => {
  it('counts from the last export, or from the first log when there is none', () => {
    expect(daysSinceBackup(never, [], t0)).toBeNull()
    expect(daysSinceBackup(never, [{ createdAt: t0 }], t0 + 3 * DAY)).toBe(3)
    expect(daysSinceBackup({ ...never, lastExportAt: t0 }, [{ createdAt: 0 }], t0 + DAY)).toBe(1)
    // A backup saved just after `now` was read (the daily one, with Settings open) is today's.
    expect(daysSinceBackup({ ...never, lastExportAt: t0 + 5000 }, [], t0)).toBe(0)
  })

  it('nudges after two weeks, never for an empty profile, and respects a snooze', () => {
    const logged = [{ createdAt: t0 }]
    expect(shouldNudgeBackup(never, [], t0 + 100 * DAY)).toBe(false)
    expect(shouldNudgeBackup(never, logged, t0 + (BACKUP_NUDGE_DAYS - 1) * DAY)).toBe(false)
    expect(shouldNudgeBackup(never, logged, t0 + BACKUP_NUDGE_DAYS * DAY)).toBe(true)
    const snoozed = { ...never, snoozedUntil: t0 + 20 * DAY }
    expect(shouldNudgeBackup(snoozed, logged, t0 + 15 * DAY)).toBe(false)
    expect(shouldNudgeBackup(snoozed, logged, t0 + 21 * DAY)).toBe(true)
  })

  it('records the export date on this device and clears any snooze', async () => {
    await snoozeBackupNudge(t0)
    expect((await getBackupState()).snoozedUntil).toBe(t0 + 7 * DAY)
    await exportAndRecord({}, t0 + DAY)
    expect(saveFile).toHaveBeenCalledWith(
      'level-up-backup-2026-03-02.json',
      expect.stringContaining('"app":"level-up"'),
      'application/json',
    )
    expect(await getBackupState()).toEqual({ lastExportAt: t0 + DAY, snoozedUntil: null })
    expect((await loadWorld('2026-03-02')).backup.lastExportAt).toBe(t0 + DAY)
  })

  it('records nothing when the user backs out of saving', async () => {
    await snoozeBackupNudge(t0)
    vi.mocked(saveFile).mockResolvedValueOnce(false)
    expect(await exportAndRecord({}, t0 + DAY)).toBe(false)
    expect(await getBackupState()).toEqual({ lastExportAt: null, snoozedUntil: t0 + 7 * DAY })
  })
})
