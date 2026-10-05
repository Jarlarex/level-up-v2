import type { Difficulty } from './config'
import type { DayKey } from './dates'

export type TrackingMode = 'time' | 'amount' | 'session' | 'timeAmount'

/** The parts of a skill the engine needs to price its entries. */
export interface SkillRules {
  id: string
  parentId: string | null
  mode: TrackingMode
  /** XP per unit for amount-tracked skills (e.g. 20 per km). */
  xpPerUnit: number
  /** Overrides the global session XP when set. */
  sessionXp?: number
  rustEnabled: boolean
}

/** A log entry as the engine sees it. */
export interface EntryFacts {
  id: string
  skillId: string
  /** When it was logged (ms). Entries are priced in this order. */
  createdAt: number
  /** The day the activity happened. */
  dayKey: DayKey
  /** The day it was logged on; later than `dayKey` when backdated. */
  loggedDayKey: DayKey
  minutes?: number
  amount?: number
  /** Effective difficulty, snapshotted when logged. */
  difficulty: Difficulty
  /**
   * Base XP and effort minutes worked out by the skill's definition from the entry's fields.
   * Without them the engine falls back to the skill's tracking mode.
   */
  base?: number
  effort?: number
}

/** Flat XP paid into a skill by a quest reward or habit check-off. Doesn't count as practice. */
export interface BonusFacts {
  id: string
  skillId: string
  xp: number
  createdAt: number
  dayKey: DayKey
}

export interface PrestigeFacts {
  id: string
  skillId: string
  createdAt: number
}

export type BonusKind =
  'difficulty' | 'streak' | 'firstOfDay' | 'personalBest' | 'rust' | 'prestige' | 'diminishing'

export interface XpStep {
  kind: BonusKind
  /** Multiplier applied at this step. */
  factor: number
  /** Running XP after this step. */
  xpAfter: number
}

export interface XpBreakdown {
  base: number
  steps: XpStep[]
  /** Final XP, rounded to a whole number. */
  total: number
  /** Effort minutes this entry counts towards the daily diminishing-returns budget. */
  effortMinutes: number
}
