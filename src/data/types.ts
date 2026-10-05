import type { AttributeWeights, DayKey, Difficulty, TrackingMode, XpConfig } from '../engine'

/** Every stored record is sync-ready: UUID, timestamps and a tombstone instead of hard deletes. */
export interface BaseRecord {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface Category extends BaseRecord {
  name: string
  color: string
  icon: string
  sortOrder: number
}

export interface Milestone {
  level: number
  note: string
}

export interface Skill extends BaseRecord {
  name: string
  icon: string
  color: string
  categoryId: string | null
  parentId: string | null
  mode: TrackingMode
  /** Unit label for amount tracking, e.g. "km" or "pages". */
  unit: string
  xpPerUnit: number
  sessionXp?: number
  difficulty: Difficulty
  rustEnabled: boolean
  weights: AttributeWeights
  milestones: Milestone[]
  notes: string
  archived: boolean
  sortOrder: number
}

export type Mood = 1 | 2 | 3 | 4 | 5

export interface Entry extends BaseRecord {
  skillId: string
  dayKey: DayKey
  loggedDayKey: DayKey
  /** Local hour (0–23) the activity happened, for the "best time of day" insight. */
  hour: number
  minutes?: number
  amount?: number
  difficulty: Difficulty
  note?: string
  mood?: Mood
  photoId?: string
}

export interface PrestigeEvent extends BaseRecord {
  skillId: string
}

export type ThemePreference = 'system' | 'dark' | 'light'

export interface Profile {
  name: string
  avatar: string
  onboarded: boolean
}

export interface Settings {
  profile: Profile
  theme: ThemePreference
  reducedMotion: 'system' | 'on' | 'off'
  sounds: boolean
  haptics: boolean
  units: 'metric' | 'imperial'
  weekStartsOn: 0 | 1
  xpOverrides: Partial<XpConfig>
}

export interface SettingsRecord {
  key: 'settings'
  value: Settings
  updatedAt: number
}
