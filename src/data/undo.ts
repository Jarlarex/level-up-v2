import type { Table } from 'dexie'
import { db } from './db'
import { commit, type ChangeDiff } from './services'
import type { BaseRecord } from './types'

type UndoTable =
  'skills' | 'entries' | 'habits' | 'habitChecks' | 'quests' | 'rewards' | 'purchases' | 'photos'

type Row = BaseRecord & Record<string, unknown>

/**
 * Rows as they were before a change, so the change can be undone. Deletes are soft, so undoing
 * one is writing these rows back; their updatedAt is bumped so a merge (or a future sync) treats
 * the restore as the newest version rather than the tombstone.
 */
export class Snapshot {
  private readonly rows = new Map<string, { table: UndoTable; row: Row }>()

  async keep(table: UndoTable, ids: string[]): Promise<void> {
    const t = db().table(table) as Table<Row, string>
    for (const id of ids) {
      const key = `${table}:${id}`
      if (this.rows.has(key)) continue
      const row = await t.get(id)
      if (row) this.rows.set(key, { table, row })
    }
  }

  get size() {
    return this.rows.size
  }

  /** Writes every kept row back as it was, through the commit pipeline. */
  async restore(now = Date.now()): Promise<ChangeDiff> {
    return (
      await commit(now, async () => {
        for (const { table, row } of this.rows.values()) {
          await (db().table(table) as Table<Row, string>).put({ ...row, updatedAt: now })
        }
      })
    ).diff
  }
}

/** A change that can be taken back for a few seconds, as the toast after it offers. */
export interface Undoable {
  undo: () => Promise<ChangeDiff>
}
