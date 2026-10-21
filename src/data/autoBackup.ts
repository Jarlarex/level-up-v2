import { hashString } from '../engine'
import type { BackupFolder } from '../platform/backupFolder'
import { exportBackup } from './backupExport'
import { getAutoBackup, setAutoBackup, setBackupState } from './repositories'

/** The daily backup's hour, local time. */
export const AUTO_BACKUP_HOUR = 21
/** How many daily backups the folder keeps. */
export const AUTO_BACKUP_KEEP = 5

/** The daily backup's settings and record on this device. Never exported or synced. */
export interface AutoBackupState {
  /** The folder, as the platform stores it (in a browser, a directory handle). */
  folder: unknown
  folderName: string
  photos: boolean
  /** When it last ran, writing or finding nothing new. The next is due after the next 21:00. */
  lastRunAt: number | null
  /** When it last wrote a file, and a fingerprint of what that file held. */
  lastSavedAt: number | null
  lastFingerprint: number | null
  /** Why the last run didn't finish, until one does: it needs a click, or the write failed. */
  problem: 'access' | 'failed' | null
}

/** The latest 21:00 at or before `now`: a run since then counts for it. */
export function lastSlot(now: number, hour = AUTO_BACKUP_HOUR): number {
  const d = new Date(now)
  d.setHours(hour, 0, 0, 0)
  if (d.getTime() > now) d.setDate(d.getDate() - 1)
  return d.getTime()
}

/** The first 21:00 after `now`. */
export function nextSlot(now: number, hour = AUTO_BACKUP_HOUR): number {
  const d = new Date(now)
  d.setHours(hour, 0, 0, 0)
  if (d.getTime() <= now) d.setDate(d.getDate() + 1)
  return d.getTime()
}

/** Due when it hasn't run since the latest 21:00: at 21:00, or on opening if it was closed then. */
export const isAutoBackupDue = (lastRunAt: number | null, now: number) =>
  lastRunAt === null || lastRunAt < lastSlot(now)

const NAME = /^level-up-auto-\d{4}-\d{2}-\d{2}-\d{4}\.json$/

/** "level-up-auto-2026-10-18-2100.json": local time, so the names sort oldest first. */
export function autoBackupName(at: number): string {
  const d = new Date(at)
  const p = (n: number) => String(n).padStart(2, '0')
  return `level-up-auto-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(
    d.getHours(),
  )}${p(d.getMinutes())}.json`
}

/** The daily backups to delete so the newest `keep` remain. Other files are never touched. */
export function backupsToPrune(names: string[], keep = AUTO_BACKUP_KEEP): string[] {
  const ours = names.filter((n) => NAME.test(n)).sort()
  return ours.slice(0, Math.max(0, ours.length - keep))
}

export type AutoBackupResult = 'saved' | 'unchanged' | 'needs-access' | 'failed' | 'off'

/** Two tabs reaching 21:00 together write one backup, where the browser can coordinate them. */
async function exclusively<T>(run: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? locks.request('level-up-auto-backup', run) : run()
}

/**
 * Writes the daily backup to the folder and keeps the newest five. A day with nothing new since
 * the last file writes nothing, so quiet days don't push older, different backups out (unless
 * that file has gone from the folder). `due` skips a run another tab has just done.
 */
export async function runAutoBackup(
  folder: BackupFolder,
  now = Date.now(),
  { force = false, due = false }: { force?: boolean; due?: boolean } = {},
): Promise<AutoBackupResult> {
  return exclusively(async () => {
    const state = await getAutoBackup()
    if (!state) return 'off'
    if (due && !isAutoBackupDue(state.lastRunAt, now)) return 'unchanged'
    try {
      if ((await folder.access()) !== 'granted') {
        await setAutoBackup({ problem: 'access' })
        return 'needs-access'
      }
      const file = await exportBackup({ photos: state.photos }, now)
      const fingerprint = hashString(JSON.stringify({ ...file, exportedAt: 0 }))
      const names = await folder.list()
      const latest = state.lastSavedAt === null ? null : autoBackupName(state.lastSavedAt)
      const unchanged =
        !force && fingerprint === state.lastFingerprint && latest !== null && names.includes(latest)
      if (!unchanged) {
        const name = autoBackupName(now)
        await folder.write(name, JSON.stringify(file))
        for (const old of backupsToPrune([...new Set([...names, name])])) await folder.remove(old)
      }
      await setAutoBackup({
        lastRunAt: now,
        problem: null,
        ...(!unchanged && { lastSavedAt: now, lastFingerprint: fingerprint }),
      })
      // The newest file holds everything, so the two-week backup reminder can rest.
      await setBackupState({ lastExportAt: now, snoozedUntil: null })
      return unchanged ? 'unchanged' : 'saved'
    } catch {
      await setAutoBackup({ problem: 'failed' })
      return 'failed'
    }
  })
}
