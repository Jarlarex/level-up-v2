import type { Table } from 'dexie'
import type { BaseRecord } from './types'

export type NewRecord<T extends BaseRecord> = Omit<T, keyof BaseRecord> & Partial<Pick<T, 'id'>>

export function newId(): string {
  return crypto.randomUUID()
}

/**
 * Thin CRUD over one table. Deletes are soft (tombstones) so a future sync layer can propagate
 * them; reads hide tombstoned records unless asked.
 */
export class Repository<T extends BaseRecord> {
  private readonly table: () => Table<T, string>

  constructor(table: () => Table<T, string>) {
    this.table = table
  }

  async create(data: NewRecord<T>, now = Date.now()): Promise<T> {
    const record = {
      ...data,
      id: data.id ?? newId(),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    } as T
    await this.table().add(record)
    return record
  }

  async get(id: string): Promise<T | undefined> {
    const r = await this.table().get(id)
    return r && r.deletedAt === null ? r : undefined
  }

  async all(): Promise<T[]> {
    return this.table()
      .filter((r) => r.deletedAt === null)
      .toArray()
  }

  async update(id: string, patch: Partial<Omit<T, keyof BaseRecord>>, now = Date.now()) {
    const existing = await this.get(id)
    if (!existing) throw new Error(`Record ${id} not found`)
    const next = { ...existing, ...patch, updatedAt: now }
    await this.table().put(next)
    return next
  }

  /** Writes a whole record, for edits that need to clear optional fields. */
  async replace(record: T): Promise<void> {
    await this.table().put(record)
  }

  async remove(id: string, now = Date.now()): Promise<void> {
    const existing = await this.table().get(id)
    if (!existing || existing.deletedAt !== null) return
    await this.table().put({ ...existing, deletedAt: now, updatedAt: now })
  }
}
