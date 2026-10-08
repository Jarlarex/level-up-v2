import { db, type LevelUpDb } from './db'
import { DEFAULT_SETTINGS } from './repositories'
import type { Photo, Settings } from './types'

/**
 * The export side of backups. It has no schema dependency, so the one-tap export on Today
 * doesn't pull the import validator into the first load; see backup.ts for reading a file.
 */

/** Bump when the file layout changes; older files are migrated on import. */
export const BACKUP_FORMAT = 1

/** Every table whose rows are plain sync-ready records. Photos are handled separately. */
export const RECORD_TABLES = [
  'skills',
  'entries',
  'prestiges',
  'categories',
  'quests',
  'questCompletions',
  'habits',
  'habitChecks',
  'achievementUnlocks',
  'rewards',
  'purchases',
  'journal',
] as const
export type RecordTable = (typeof RECORD_TABLES)[number]

export const recordTable = (d: LevelUpDb, name: RecordTable) => d.table(name)

/** The file as written. The import side validates the same shape with a schema. */
export interface BackupFile {
  app: 'level-up'
  format: number
  exportedAt: number
  settings: Settings
  settingsUpdatedAt?: number
  tables: Record<string, unknown[]>
  photos?: (Omit<Photo, 'blob'> & { dataUrl: string })[]
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000)
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`
}

/** Everything, tombstones included, so a merge on another device can apply deletes too. */
export async function exportBackup(
  options: { photos?: boolean } = {},
  now = Date.now(),
): Promise<BackupFile> {
  const d = db()
  const tables: Record<string, unknown[]> = {}
  for (const name of RECORD_TABLES) tables[name] = await recordTable(d, name).toArray()
  const settingsRow = await d.settings.get('settings')
  const file: BackupFile = {
    app: 'level-up',
    format: BACKUP_FORMAT,
    exportedAt: now,
    settings: settingsRow?.value ?? DEFAULT_SETTINGS,
    settingsUpdatedAt: settingsRow?.updatedAt ?? 0,
    tables,
  }
  if (options.photos) {
    const rows = await d.photos.toArray()
    file.photos = await Promise.all(
      rows.map(async ({ blob, ...rest }) => ({ ...rest, dataUrl: await blobToDataUrl(blob) })),
    )
  }
  return file
}

export function backupFileName(now = Date.now()): string {
  const d = new Date(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `level-up-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`
}
