/** Every tunable number in the game. Users can override these in Settings; history is re-priced. */
export interface XpConfig {
  /** XP per minute for time-tracked effort. */
  timeRate: number
  /** Default flat XP for a session-tracked entry. */
  sessionXp: number
  difficulty: Record<Difficulty, number>
  streakBonusPerDay: number
  streakBonusCap: number
  firstOfDayBonus: number
  personalBestBonus: number
  rustBonus: number
  rustIdleDays: number
  prestigeBonusPerStar: number
  /** Effort minutes per skill per day before the first and second slow-downs. */
  diminishingThresholds: [number, number]
  diminishingFactors: [number, number]
  /** Share of a child's XP that flows to its parent (applied again at each level up). */
  parentShare: number
  maxEntryMinutes: number
  maxBackdateDays: number
  levelCurve: { scale: number; exponent: number; base: number }
}

export type Difficulty = 'easy' | 'normal' | 'hard' | 'brutal'
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard', 'brutal']

export const DEFAULT_CONFIG: XpConfig = {
  timeRate: 2,
  sessionXp: 50,
  difficulty: { easy: 0.75, normal: 1, hard: 1.5, brutal: 2 },
  streakBonusPerDay: 0.02,
  streakBonusCap: 0.3,
  firstOfDayBonus: 0.1,
  personalBestBonus: 0.25,
  rustBonus: 0.2,
  rustIdleDays: 14,
  prestigeBonusPerStar: 0.1,
  diminishingThresholds: [240, 480],
  diminishingFactors: [0.5, 0.25],
  parentShare: 0.5,
  maxEntryMinutes: 720,
  maxBackdateDays: 7,
  levelCurve: { scale: 4, exponent: 1.55, base: 80 },
}

/** Merge a partial user override onto the defaults (nested objects merged one level deep). */
export function resolveConfig(overrides: Partial<XpConfig> = {}): XpConfig {
  return {
    ...DEFAULT_CONFIG,
    ...overrides,
    difficulty: { ...DEFAULT_CONFIG.difficulty, ...overrides.difficulty },
    levelCurve: { ...DEFAULT_CONFIG.levelCurve, ...overrides.levelCurve },
  }
}
