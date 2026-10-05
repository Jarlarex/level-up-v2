import { db } from './db'
import { Repository } from './repository'
import type { Category, Entry, PrestigeEvent, Settings, Skill } from './types'

export const skills = new Repository<Skill>(() => db().skills)
export const entries = new Repository<Entry>(() => db().entries)
export const prestiges = new Repository<PrestigeEvent>(() => db().prestiges)
export const categories = new Repository<Category>(() => db().categories)

export const DEFAULT_SETTINGS: Settings = {
  profile: { name: '', avatar: 'knight', onboarded: false },
  theme: 'system',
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
