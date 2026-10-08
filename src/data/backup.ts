import { z } from 'zod'
import { BACKUP_FORMAT, RECORD_TABLES, recordTable, type RecordTable } from './backupExport'
import { db, dropRetiredSettings, linkDefinition } from './db'
import { trimLibrary, trimTables } from './libraryTrim'
import { DEFAULT_SETTINGS } from './repositories'
import { recheckAchievements } from './services'
import type { Habit, Photo, Settings, Skill } from './types'

/**
 * The import side of backups: reading a file, validating every row, merging or replacing.
 * Writing a file lives in backupExport.ts, which stays free of the schema below.
 */

const base = {
  id: z.string().min(1),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().nullable(),
}
const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const difficulty = z.enum(['easy', 'normal', 'hard', 'brutal'])
const condition = z.union([
  z.object({ type: z.literal('manual') }),
  z.object({
    type: z.enum(['minutes', 'amount', 'sessions']),
    target: z.number().positive(),
    skillId: z.string(),
  }),
])

// Loose objects: unknown extra fields from a newer version are kept rather than rejected.
const SCHEMAS: Record<RecordTable, z.ZodType> = {
  skills: z.looseObject({
    ...base,
    name: z.string().min(1),
    icon: z.string(),
    color: z.string(),
    categoryId: z.string().nullable(),
    // Older backups link sub-skills to a parent; the library trim drops it on import.
    parentId: z.string().nullable().optional(),
    mode: z.enum(['time', 'amount', 'session', 'timeAmount']),
    unit: z.string(),
    xpPerUnit: z.number().min(0),
    difficulty,
    rustEnabled: z.boolean(),
    weights: z.record(z.string(), z.number()),
    milestones: z.array(z.object({ level: z.number(), note: z.string() })),
    notes: z.string(),
    archived: z.boolean(),
    sortOrder: z.number(),
    definitionKey: z.string().nullable().optional(),
    pinned: z.boolean().optional(),
    config: z
      .looseObject({
        options: z
          .record(z.string(), z.array(z.object({ value: z.string(), label: z.string() })))
          .optional(),
        library: z
          .array(
            z.object({
              id: z.string(),
              name: z.string(),
              items: z.array(z.object({ id: z.string(), name: z.string() })),
            }),
          )
          .optional(),
      })
      .optional(),
  }),
  entries: z.looseObject({
    ...base,
    skillId: z.string(),
    dayKey,
    loggedDayKey: dayKey,
    hour: z.number().int().min(0).max(23),
    minutes: z.number().positive().optional(),
    amount: z.number().positive().optional(),
    difficulty,
    note: z.string().optional(),
    mood: z.number().int().min(1).max(5).optional(),
    photoId: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
    pricing: z.enum(['definition', 'fixed']).optional(),
    base: z.number().min(0).optional(),
    effort: z.number().min(0).optional(),
  }),
  prestiges: z.looseObject({ ...base, skillId: z.string() }),
  categories: z.looseObject({
    ...base,
    name: z.string(),
    color: z.string(),
    icon: z.string(),
    sortOrder: z.number(),
  }),
  quests: z.looseObject({
    ...base,
    title: z.string(),
    kind: z.enum(['daily', 'weekly', 'once', 'epic']),
    repeat: z.boolean(),
    startDay: dayKey,
    deadline: dayKey.nullable(),
    condition,
    steps: z.array(z.object({ id: z.string(), title: z.string(), condition })),
    skillIds: z.array(z.string()),
    xpReward: z.number().min(0),
    goldReward: z.number().min(0),
  }),
  questCompletions: z.looseObject({
    ...base,
    questId: z.string(),
    period: z.string(),
    stepId: z.string().nullable(),
    dayKey,
  }),
  habits: z.looseObject({
    ...base,
    title: z.string(),
    schedule: z.union([
      z.object({ type: z.literal('daily') }),
      z.object({ type: z.literal('weekdays'), days: z.array(z.number().int().min(0).max(6)) }),
      z.object({ type: z.literal('perWeek'), times: z.number().int().min(1).max(7) }),
    ]),
    skillId: z.string().nullable(),
    xp: z.number().min(0),
    startDay: dayKey,
    kind: z.enum(['do', 'avoid']).optional(),
    displayName: z.string().optional(),
    timeCondition: z
      .object({
        type: z.enum(['before', 'after']),
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      })
      .nullable()
      .optional(),
  }),
  habitChecks: z.looseObject({ ...base, habitId: z.string(), dayKey }),
  achievementUnlocks: z.looseObject({ ...base, achievementId: z.string() }),
  rewards: z.looseObject({ ...base, title: z.string(), price: z.number().int().positive() }),
  purchases: z.looseObject({
    ...base,
    rewardId: z.string(),
    title: z.string(),
    price: z.number(),
    dayKey,
    refundedAt: z.number().nullable(),
  }),
  journal: z.looseObject({ ...base, dayKey, text: z.string() }),
}

const photoSchema = z.object({
  ...base,
  entryId: z.string(),
  mime: z.string().regex(/^image\//),
  dataUrl: z.string().startsWith('data:image/'),
})

const fileSchema = z.object({
  app: z.literal('level-up'),
  format: z.number().int().positive(),
  exportedAt: z.number(),
  settings: z.looseObject({ profile: z.looseObject({ name: z.string() }) }),
  settingsUpdatedAt: z.number().optional(),
  tables: z.record(z.string(), z.array(z.unknown())),
  photos: z.array(photoSchema).optional(),
})

type ParsedBackup = z.infer<typeof fileSchema>

function dataUrlToBlob(url: string): Blob {
  const [head, data] = url.split(',', 2)
  const mime = head!.slice(5).split(';')[0]!
  const bin = atob(data ?? '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export interface BackupPreview {
  file: ParsedBackup
  name: string
  exportedAt: number
  counts: Partial<Record<RecordTable | 'photos', number>>
  /** Rows that failed validation and will be skipped, per table. */
  skipped: Partial<Record<RecordTable | 'photos', number>>
}

export class BackupError extends Error {}

/** Parses and validates a backup without touching the database. */
export function readBackup(text: string): BackupPreview {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new BackupError('That file isn’t valid JSON.')
  }
  const parsed = fileSchema.safeParse(json)
  if (!parsed.success) throw new BackupError('That doesn’t look like a Level Up backup.')
  const file = parsed.data
  if (file.format > BACKUP_FORMAT) {
    throw new BackupError(
      'This backup is from a newer version of the app. Update first, then import.',
    )
  }

  const counts: BackupPreview['counts'] = {}
  const skipped: BackupPreview['skipped'] = {}
  const clean: Record<string, unknown[]> = {}
  for (const name of RECORD_TABLES) {
    const rows = file.tables[name] ?? []
    const ok = rows.filter((r) => SCHEMAS[name].safeParse(r).success)
    clean[name] = ok
    counts[name] = ok.filter((r) => (r as { deletedAt: number | null }).deletedAt === null).length
    if (ok.length < rows.length) skipped[name] = rows.length - ok.length
  }
  if (file.photos) counts.photos = file.photos.length
  return {
    file: { ...file, tables: clean },
    name: file.settings.profile.name,
    exportedAt: file.exportedAt,
    counts,
    skipped,
  }
}

type Row = { id: string; updatedAt: number }

/**
 * Brings rows from backups made before skill definitions up to date, the same way the v7
 * database migration does: link template-made skills to their definition, and mark old habits
 * as "do" habits.
 */
export function upgradeRow(name: RecordTable, row: Row): Row {
  if (name === 'skills') {
    const s = row as Row & Skill
    if (s.definitionKey === undefined) return { ...s, definitionKey: linkDefinition(s) } as Row
  }
  if (name === 'habits') {
    const h = row as Row & Partial<Habit>
    if (!h.kind) return { ...h, kind: 'do' } as Row
  }
  return row
}

/**
 * Merge keeps the newest copy of every record (by updatedAt, tombstones included), so importing
 * the same file twice changes nothing. Replace wipes this device first.
 */
export async function importBackup(
  preview: BackupPreview,
  mode: 'merge' | 'replace',
): Promise<{ written: number }> {
  const d = db()
  const { file } = preview
  let written = 0
  await d.transaction(
    'rw',
    [...RECORD_TABLES.map((n) => recordTable(d, n)), d.settings, d.photos, d.meta],
    async () => {
      if (mode === 'replace') {
        for (const name of RECORD_TABLES) await recordTable(d, name).clear()
        await d.photos.clear()
      }
      for (const name of RECORD_TABLES) {
        const incoming = ((file.tables[name] ?? []) as Row[]).map((r) => upgradeRow(name, r))
        const t = recordTable(d, name)
        const existing =
          mode === 'merge'
            ? new Map(((await t.toArray()) as Row[]).map((r) => [r.id, r]))
            : new Map<string, Row>()
        const newer = incoming.filter((r) => {
          const cur = existing.get(r.id)
          return !cur || r.updatedAt > cur.updatedAt
        })
        await t.bulkPut(newer)
        written += newer.length
      }
      for (const p of file.photos ?? []) {
        const cur = mode === 'merge' ? await d.photos.get(p.id) : undefined
        if (cur && cur.updatedAt >= p.updatedAt) continue
        const { dataUrl, ...rest } = p
        await d.photos.put({ ...rest, blob: dataUrlToBlob(dataUrl) } satisfies Photo)
        written++
      }
      const current = await d.settings.get('settings')
      const incomingAt = file.settingsUpdatedAt ?? file.exportedAt
      if (mode === 'replace' || !current || incomingAt > current.updatedAt) {
        const value = {
          ...DEFAULT_SETTINGS,
          ...(file.settings as unknown as Partial<Settings>),
        } as Settings
        dropRetiredSettings(value)
        await d.settings.put({ key: 'settings', value, updatedAt: incomingAt })
      }
      // A backup from before the library was trimmed gets the same tidy-up as the database did,
      // for the skills it brought in.
      const imported = new Set(((file.tables.skills ?? []) as Row[]).map((r) => r.id))
      await trimLibrary(
        trimTables((name) => d.table(name)),
        Date.now(),
        imported,
      )
    },
  )
  await recheckAchievements()
  return { written }
}

/** Deletes everything on this device. The caller is responsible for confirming twice. */
export async function wipeEverything(): Promise<void> {
  const d = db()
  await d.transaction(
    'rw',
    [...RECORD_TABLES.map((n) => recordTable(d, n)), d.settings, d.photos, d.meta],
    async () => {
      for (const name of RECORD_TABLES) await recordTable(d, name).clear()
      await Promise.all([d.settings.clear(), d.photos.clear(), d.meta.clear()])
    },
  )
}
