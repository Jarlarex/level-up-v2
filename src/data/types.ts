import type { SkillConfig } from '../skills/types'
import type { AutoBackupState } from './autoBackup'
import type { TrimReport } from './libraryTrim'
import type {
  AttributeWeights,
  DayKey,
  Difficulty,
  HabitSchedule,
  QuestCondition,
  QuestKind,
  QuestStep,
  TrackingMode,
  XpConfig,
} from '../engine'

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

interface Milestone {
  level: number
  note: string
}

export interface Skill extends BaseRecord {
  name: string
  icon: string
  color: string
  /** The only grouping: every skill stands on its own, with no parent skill. */
  categoryId: string | null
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
  /**
   * Which built-in definition drives this skill's log, page and XP (see src/skills). Null for
   * skills built from scratch, which get a generic definition from their mode.
   */
  definitionKey?: string | null
  /** The skill's own edited option lists and library (for example its gym split). */
  config?: SkillConfig
  /** Pinned skills lead the Quick Log's skill picker, ahead of the most recent. */
  pinned?: boolean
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
  /** Definition-specific fields (distance, sets, chapters...). Minutes and amount stay top-level. */
  details?: Record<string, unknown>
  /**
   * "definition": logged since skill definitions, which price them. "fixed": logged under rules
   * that have since changed, so the base XP and effort they earned are stored on them. Entries
   * without it keep the original tracking-mode rule. Either way, nothing logged ever changes its
   * XP when a definition changes.
   */
  pricing?: 'definition' | 'fixed'
  /** With pricing "fixed": base XP and effort minutes, as worked out when it was logged. */
  base?: number
  effort?: number
}

export interface PrestigeEvent extends BaseRecord {
  skillId: string
}

export type ThemePreference = 'system' | 'dark' | 'light'

interface Profile {
  name: string
  avatar: string
  onboarded: boolean
  /** Id of the unlocked achievement whose title is equipped, if any. */
  titleId?: string | null
}

export interface Settings {
  profile: Profile
  theme: ThemePreference
  reducedMotion: 'system' | 'on' | 'off'
  sounds: boolean
  haptics: boolean
  /** Always metric now. Kept so older backups and records still read cleanly. */
  units: 'metric' | 'imperial'
  weekStartsOn: 0 | 1
  /**
   * "HH:MM" when the day turns over, 00:00 to 06:00. Before it, logs and ticks count for the day
   * before, so a late night lands where it belongs.
   */
  dayEndsAt: string
  /** Show the three suggested dailies on Today. Off by default. */
  showSuggestions: boolean
  xpOverrides: Partial<XpConfig>
  reminders: Reminders
}

interface Reminders {
  /** A daily nudge at a set time if nothing has been logged yet. */
  daily: boolean
  /** "HH:MM", local time. */
  time: string
  /** An evening warning when the streak would break at midnight. */
  streakAtRisk: boolean
}

export interface SettingsRecord {
  key: 'settings'
  value: Settings
  updatedAt: number
}

export interface Quest extends BaseRecord {
  title: string
  notes: string
  kind: QuestKind
  repeat: boolean
  /** Day the quest was created. */
  startDay: DayKey
  deadline: DayKey | null
  condition: QuestCondition
  steps: QuestStep[]
  skillIds: string[]
  xpReward: number
  goldReward: number
  /** Suggested dailies remember which skill they were suggested for. */
  source: { type: 'user' } | { type: 'suggested'; skillId: string }
  archived: boolean
}

/** Permanent once earned; only a manual tick can be undone (soft delete). */
export interface QuestCompletion extends BaseRecord {
  questId: string
  period: string
  stepId: string | null
  dayKey: DayKey
}

/** "Do" habits are things to do; "avoid" habits are things to hold off from, ticked when you held. */
type HabitKind = 'do' | 'avoid'

/** An optional time attached to a habit, such as "no phone before 07:00" or "pray before 08:00". */
interface TimeCondition {
  type: 'before' | 'after'
  /** "HH:MM", 24-hour. */
  time: string
}

export interface Habit extends BaseRecord {
  title: string
  /** What lists show instead of the title, for habits you'd rather keep private. */
  displayName?: string
  kind: HabitKind
  timeCondition?: TimeCondition | null
  icon: string
  color: string
  schedule: HabitSchedule
  skillId: string | null
  /** XP paid into the linked skill per check-off. */
  xp: number
  startDay: DayKey
  archived: boolean
  sortOrder: number
}

export interface HabitCheck extends BaseRecord {
  habitId: string
  dayKey: DayKey
}

/** Today's suggested-dailies state: which reroll variant is showing and what was dismissed. */
export interface DailyState {
  dayKey: DayKey
  variant: number
  dismissed: string[]
}

/** When this device last exported a backup, and whether the reminder is snoozed. */
export interface BackupState {
  lastExportAt: number | null
  snoozedUntil: number | null
}

/** Per-device state: never exported, never synced. */
export type MetaRecord =
  | { key: 'daily'; value: DailyState }
  | { key: 'backup'; value: BackupState }
  | { key: 'libraryTrim'; value: { report: TrimReport; dismissed: boolean } }
  /** Set when history was deleted for good, until achievements have been checked again. */
  | { key: 'recheckAchievements'; value: true }
  /** The daily backup to a folder on this device, when it's on. */
  | { key: 'autoBackup'; value: AutoBackupState }

/**
 * Unlocks are sticky: once earned, deleting an entry never revokes them. The one exception is
 * history deleted for good by the library trim (see recheckAchievements).
 */
export interface AchievementUnlock extends BaseRecord {
  achievementId: string
}

export interface Reward extends BaseRecord {
  title: string
  icon: string
  price: number
  notes: string
  archived: boolean
}

/** Title and price are snapshotted, so editing or deleting a reward doesn't rewrite history. */
export interface Purchase extends BaseRecord {
  rewardId: string
  title: string
  price: number
  dayKey: DayKey
  refundedAt: number | null
}

/** A free-text line for a day in the journal. One per day; the id is derived from the day. */
export interface JournalNote extends BaseRecord {
  dayKey: DayKey
  text: string
}

/** An image attached to an entry, stored as a blob on the device. */
export interface Photo extends BaseRecord {
  entryId: string
  blob: Blob
  mime: string
}
