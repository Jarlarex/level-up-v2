import Dexie, { type Table } from 'dexie'
import type {
  Category,
  Entry,
  Habit,
  HabitCheck,
  MetaRecord,
  PrestigeEvent,
  Quest,
  QuestCompletion,
  SettingsRecord,
  Skill,
} from './types'

export const MAIN_DB = 'level-up'
export const DEMO_DB = 'level-up-demo'

export class LevelUpDb extends Dexie {
  skills!: Table<Skill, string>
  entries!: Table<Entry, string>
  prestiges!: Table<PrestigeEvent, string>
  categories!: Table<Category, string>
  settings!: Table<SettingsRecord, 'settings'>
  quests!: Table<Quest, string>
  questCompletions!: Table<QuestCompletion, string>
  habits!: Table<Habit, string>
  habitChecks!: Table<HabitCheck, string>
  meta!: Table<MetaRecord, MetaRecord['key']>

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
    this.version(2)
      .stores({
        quests: 'id, kind, updatedAt',
        questCompletions: 'id, questId, dayKey, updatedAt',
        habits: 'id, updatedAt',
        habitChecks: 'id, habitId, dayKey, updatedAt',
        meta: 'key',
      })
      .upgrade(async (tx) => {
        // Dark became the default before there was any way to choose a theme, so a stored
        // "system" was never a choice: move it to the new default.
        await tx
          .table<SettingsRecord, string>('settings')
          .toCollection()
          .modify((row) => {
            if (row.value.theme === 'system') row.value.theme = 'dark'
          })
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
