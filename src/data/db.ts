import Dexie, { type Table } from 'dexie'
import type { Category, Entry, PrestigeEvent, SettingsRecord, Skill } from './types'

export const MAIN_DB = 'level-up'
export const DEMO_DB = 'level-up-demo'

export class LevelUpDb extends Dexie {
  skills!: Table<Skill, string>
  entries!: Table<Entry, string>
  prestiges!: Table<PrestigeEvent, string>
  categories!: Table<Category, string>
  settings!: Table<SettingsRecord, 'settings'>

  constructor(name: string) {
    super(name)
    // Add new versions below; never edit a shipped one.
    this.version(1).stores({
      skills: 'id, parentId, categoryId, updatedAt',
      entries: 'id, skillId, dayKey, createdAt, updatedAt',
      prestiges: 'id, skillId, createdAt',
      categories: 'id, updatedAt',
      settings: 'key',
    })
  }
}

let current: LevelUpDb | null = null

/** The active database. Demo mode swaps in a separate one so real data is never touched. */
export function db(): LevelUpDb {
  current ??= new LevelUpDb(MAIN_DB)
  return current
}

export async function switchDatabase(name: string): Promise<LevelUpDb> {
  if (current?.name === name) return current
  current?.close()
  current = new LevelUpDb(name)
  await current.open()
  return current
}
