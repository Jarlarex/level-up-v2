import Dexie, { type Table } from 'dexie'
import { LEGACY_SKILL_COLORS } from '../content/colors'
import { legacyDefinitionKey } from '../skills/legacy'
import { DEFINITION_BY_KEY } from '../skills/registry'
import { withUpperLower } from '../skills/definitions/gym'
import { RETIRED_SKILLS, currentKey, standAlone, trimLibrary, trimTables } from './libraryTrim'
import type {
  AchievementUnlock,
  Category,
  Entry,
  Habit,
  HabitCheck,
  JournalNote,
  MetaRecord,
  Photo,
  PrestigeEvent,
  Purchase,
  Quest,
  QuestCompletion,
  Reward,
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
  achievementUnlocks!: Table<AchievementUnlock, string>
  rewards!: Table<Reward, string>
  purchases!: Table<Purchase, string>
  journal!: Table<JournalNote, string>
  photos!: Table<Photo, string>

  constructor(name: string) {
    super(name)
    // Add new versions below; never edit a released one.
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
    this.version(3).stores({
      achievementUnlocks: 'id, achievementId, updatedAt',
      rewards: 'id, updatedAt',
      purchases: 'id, rewardId, updatedAt',
    })
    this.version(4)
      .stores({})
      .upgrade(async (tx) => {
        // The redesign replaced the first, saturated colour palette with a muted one.
        const remap = (row: { color: string }) => {
          const next = LEGACY_SKILL_COLORS[row.color.toLowerCase()]
          if (next) row.color = next
        }
        for (const table of ['skills', 'habits', 'categories']) {
          await tx.table<{ color: string }, string>(table).toCollection().modify(remap)
        }
      })
    this.version(5).stores({ journal: 'id, dayKey, updatedAt' })
    this.version(6).stores({ photos: 'id, entryId, updatedAt' })
    this.version(7)
      .stores({})
      .upgrade(async (tx) => {
        // Skill definitions: link skills made from the old templates to their definition, so
        // they get the richer log and page. Old entries keep their minutes and amount, and the
        // definitions price them exactly as before.
        await tx
          .table<Skill, string>('skills')
          .toCollection()
          .modify((s) => {
            if (s.definitionKey !== undefined) return
            s.definitionKey = linkDefinition(s)
          })
        // Habits gained a kind; everything before was a "do" habit.
        await tx
          .table<Habit, string>('habits')
          .toCollection()
          .modify((h) => {
            h.kind ??= 'do'
          })
      })
    // v8 trimmed the skill library, and v9 began the follow-up while it was being written (a
    // database opened by a hot-reloading tab may have run part of it). Before release, both were
    // folded into v10, which does all of it; the trim is safe to run again, so every database
    // ends up the same whichever of them it saw.
    this.version(8).stores({})
    this.version(9).stores({})
    this.version(10)
      .stores({})
      .upgrade(async (tx) => {
        // The library as it is now: current definition keys, retired skills tidied away.
        await trimLibrary(trimTables((name) => tx.table(name)))
        // Sub-skills stopped passing XP to their parent, so its tuning setting went too.
        await tx
          .table<SettingsRecord, string>('settings')
          .toCollection()
          .modify((row) => dropRetiredSettings(row.value))
      })
    // v11 took Running out from under Gym; v12 does that for every skill, so it was folded in.
    this.version(11).stores({})
    this.version(12)
      .stores({ skills: 'id, categoryId, updatedAt' })
      .upgrade(async (tx) => {
        // Every skill stands on its own: no more sub-skills, so the parent link goes.
        await standAlone({ skills: tx.table('skills') })
      })
    this.version(13)
      .stores({})
      .upgrade(async (tx) => {
        // Setting up twice (a bookmark to the welcome page) added the chosen skills again, and
        // the skill-count achievements unlocked from the copies. With the copies deleted, check
        // achievements once more at start-up, so any whose rule no longer holds is taken back.
        await tx.table<MetaRecord, MetaRecord['key']>('meta').put({
          key: 'recheckAchievements',
          value: true,
        })
      })
    this.version(14)
      .stores({})
      .upgrade(async (tx) => {
        // Upper and Lower joined the gym split. An edited split keeps its own list, so they're
        // added to that too.
        await tx
          .table<Skill, string>('skills')
          .toCollection()
          .modify((s) => {
            const library = s.definitionKey === 'gym' ? s.config?.library : undefined
            if (!library) return
            const next = withUpperLower(library)
            if (next === library) return
            s.config = { ...s.config, library: next }
            s.updatedAt = Date.now()
          })
      })
  }
}

/** XP settings that no longer exist, dropped from stored and imported settings. */
export function dropRetiredSettings(s: { xpOverrides?: object }) {
  if (s.xpOverrides) delete (s.xpOverrides as Record<string, unknown>).parentShare
}

/**
 * The definition an existing skill should use: the template it was made from, if its name and
 * tracking mode still match and an amount is in the same unit (an imperial "mi" skill stays
 * generic rather than being relabelled km). Otherwise null, the generic definition.
 */
export function linkDefinition(s: Pick<Skill, 'name' | 'mode' | 'unit'>): string | null {
  const legacy = legacyDefinitionKey(s.name, s.mode)
  const key = legacy && currentKey(legacy)
  const def = key ? DEFINITION_BY_KEY.get(key) : undefined
  // A retired skill keeps its key, so the library trim can find it and delete it.
  if (!def) return key && RETIRED_SKILLS[key] ? key : null
  // An amount must be in the definition's unit. A definition that no longer counts an amount
  // (Push-ups, now Calisthenics) still takes the skill; the library trim converts its entries.
  const usesAmount = s.mode === 'amount' || s.mode === 'timeAmount'
  const defUsesAmount = def.legacyMode === 'amount' || def.legacyMode === 'timeAmount'
  if (usesAmount && defUsesAmount && (def.unit ?? '') !== s.unit) return null
  return def.key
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
