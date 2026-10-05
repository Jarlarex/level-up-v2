import { db } from './db'
import { Repository } from './repository'
import type {
  Category,
  DailyState,
  Entry,
  Habit,
  HabitCheck,
  PrestigeEvent,
  Quest,
  QuestCompletion,
  Settings,
  Skill,
} from './types'

export const skills = new Repository<Skill>(() => db().skills)
export const entries = new Repository<Entry>(() => db().entries)
export const prestiges = new Repository<PrestigeEvent>(() => db().prestiges)
export const categories = new Repository<Category>(() => db().categories)
export const quests = new Repository<Quest>(() => db().quests)
export const questCompletions = new Repository<QuestCompletion>(() => db().questCompletions)
export const habits = new Repository<Habit>(() => db().habits)
export const habitChecks = new Repository<HabitCheck>(() => db().habitChecks)

export const DEFAULT_SETTINGS: Settings = {
  profile: { name: '', avatar: 'knight', onboarded: false },
  theme: 'dark',
  reducedMotion: 'system',
  sounds: true,
  haptics: true,
  units: 'metric',
  weekStartsOn: 1,
  xpOverrides: {},
}

export async function getSettings(): Promise<Settings> {
  const row = await db().settings.get('settings')
  if (!row) return DEFAULT_SETTINGS
  return {
    ...DEFAULT_SETTINGS,
    ...row.value,
    profile: { ...DEFAULT_SETTINGS.profile, ...row.value.profile },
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
  return row && row.value.dayKey === today
    ? row.value
    : { dayKey: today, variant: 0, dismissed: [] }
}

export async function setDailyState(value: DailyState): Promise<void> {
  await db().meta.put({ key: 'daily', value })
}
