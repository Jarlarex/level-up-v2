import { db } from './db'
import { Repository } from './repository'
import type {
  AchievementUnlock,
  BackupState,
  Category,
  DailyState,
  Entry,
  Habit,
  HabitCheck,
  JournalNote,
  Photo,
  PrestigeEvent,
  Purchase,
  Quest,
  QuestCompletion,
  Reward,
  Settings,
  Skill,
} from './types'
import type { TrimReport } from './libraryTrim'

export const skills = new Repository<Skill>(() => db().skills)
export const entries = new Repository<Entry>(() => db().entries)
export const prestiges = new Repository<PrestigeEvent>(() => db().prestiges)
export const categories = new Repository<Category>(() => db().categories)
export const quests = new Repository<Quest>(() => db().quests)
export const questCompletions = new Repository<QuestCompletion>(() => db().questCompletions)
export const habits = new Repository<Habit>(() => db().habits)
export const habitChecks = new Repository<HabitCheck>(() => db().habitChecks)
export const achievementUnlocks = new Repository<AchievementUnlock>(() => db().achievementUnlocks)
export const rewards = new Repository<Reward>(() => db().rewards)
export const purchases = new Repository<Purchase>(() => db().purchases)
export const journal = new Repository<JournalNote>(() => db().journal)
export const photos = new Repository<Photo>(() => db().photos)

export const DEFAULT_SETTINGS: Settings = {
  profile: { name: '', avatar: 'knight', onboarded: false, titleId: null },
  theme: 'dark',
  reducedMotion: 'system',
  sounds: true,
  haptics: true,
  units: 'metric',
  weekStartsOn: 1,
  dayEndsAt: '04:00',
  showSuggestions: false,
  xpOverrides: {},
  reminders: { daily: false, time: '20:00', streakAtRisk: true },
}

export async function getSettings(): Promise<Settings> {
  const row = await db().settings.get('settings')
  if (!row) return DEFAULT_SETTINGS
  return {
    ...DEFAULT_SETTINGS,
    ...row.value,
    profile: { ...DEFAULT_SETTINGS.profile, ...row.value.profile },
    reminders: { ...DEFAULT_SETTINGS.reminders, ...row.value.reminders },
  }
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return db().transaction('rw', db().settings, async () => {
    const next = { ...(await getSettings()), ...patch }
    await db().settings.put({ key: 'settings', value: next, updatedAt: Date.now() })
    return next
  })
}

export async function getDailyState(today: string): Promise<DailyState> {
  const row = await db().meta.get('daily')
  return row?.key === 'daily' && row.value.dayKey === today
    ? row.value
    : { dayKey: today, variant: 0, dismissed: [] }
}

export async function setDailyState(value: DailyState): Promise<void> {
  await db().meta.put({ key: 'daily', value })
}

export async function getBackupState(): Promise<BackupState> {
  const row = await db().meta.get('backup')
  return row?.key === 'backup' ? row.value : { lastExportAt: null, snoozedUntil: null }
}

export async function setBackupState(patch: Partial<BackupState>): Promise<BackupState> {
  const next = { ...(await getBackupState()), ...patch }
  await db().meta.put({ key: 'backup', value: next })
  return next
}

/** What the library trim did on this device, until the notice on Today is dismissed. */
export async function getTrimNotice(): Promise<TrimReport | null> {
  const row = await db().meta.get('libraryTrim')
  // A notice from before retired skills were deleted (it said "archived") is out of date.
  return row?.key === 'libraryTrim' && !row.value.dismissed && row.value.report.deleted
    ? row.value.report
    : null
}

export async function dismissTrimNotice(): Promise<void> {
  const row = await db().meta.get('libraryTrim')
  if (row?.key === 'libraryTrim')
    await db().meta.put({ key: 'libraryTrim', value: { ...row.value, dismissed: true } })
}
