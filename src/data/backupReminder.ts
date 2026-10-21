import { exportBackup, backupFileName } from './backupExport'
import { setBackupState } from './repositories'
import type { BackupState, Entry } from './types'
import { saveFile } from '../lib/download'

/** Days without a backup before Today suggests one. */
export const BACKUP_NUDGE_DAYS = 14
const DAY = 86_400_000

/**
 * How long it's been since this device last exported a backup. Without one yet, it counts from
 * the first thing logged, so a new profile isn't nagged on day one.
 */
export function daysSinceBackup(
  state: BackupState,
  entries: Pick<Entry, 'createdAt'>[],
  now: number,
): number | null {
  const since =
    state.lastExportAt ?? (entries.length ? Math.min(...entries.map((e) => e.createdAt)) : null)
  // A backup made after `now` was taken (the daily one, while a screen is open) is today's.
  return since === null ? null : Math.max(0, Math.floor((now - since) / DAY))
}

export function shouldNudgeBackup(
  state: BackupState,
  entries: Pick<Entry, 'createdAt'>[],
  now: number,
): boolean {
  if (state.snoozedUntil !== null && now < state.snoozedUntil) return false
  const days = daysSinceBackup(state, entries, now)
  return days !== null && days >= BACKUP_NUDGE_DAYS
}

/**
 * Builds the backup file, hands it to the platform to save, and remembers when. False if the
 * user backed out of saving it, which records nothing.
 */
export async function exportAndRecord(
  options: { photos?: boolean } = {},
  now = Date.now(),
): Promise<boolean> {
  const data = await exportBackup(options, now)
  if (!(await saveFile(backupFileName(now), JSON.stringify(data), 'application/json'))) return false
  await setBackupState({ lastExportAt: now, snoozedUntil: null })
  return true
}

/** "Not now" on the Today nudge: ask again in a week. */
export async function snoozeBackupNudge(now = Date.now()): Promise<void> {
  await setBackupState({ snoozedUntil: now + 7 * DAY })
}
