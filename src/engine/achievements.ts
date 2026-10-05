/** Numbers the achievement rules are judged against, derived from the whole history. */
export interface AchievementStats {
  entries: number
  minutes: number
  activeDays: number
  skills: number
  maxSkillLevel: number
  skillsAtLevel10: number
  skillsAtLevel25: number
  categoriesPractised: number
  characterLevel: number
  longestStreak: number
  questsCompleted: number
  epicsCompleted: number
  habitChecks: number
  bestHabitStreak: number
  prestiges: number
  /** Gold from levels and quests (achievement gold is left out so rules can't feed themselves). */
  goldEarned: number
  rewardsBought: number
  earlyEntries: number
  lateEntries: number
  brutalEntries: number
  personalBests: number
  comebacks: number
  bestDayXp: number
  longestSession: number
}

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum'

export const TIER_GOLD: Record<AchievementTier, number> = {
  bronze: 25,
  silver: 75,
  gold: 200,
  platinum: 500,
}

export interface AchievementDef {
  id: string
  name: string
  description: string
  icon: string
  tier: AchievementTier
  metric: keyof AchievementStats
  target: number
  /** Hidden achievements show as "???" until unlocked. */
  hidden?: boolean
  /** A title the player can equip once unlocked. */
  title?: string
}

export interface AchievementProgress {
  current: number
  target: number
  done: boolean
}

export function achievementProgress(
  def: AchievementDef,
  stats: AchievementStats,
): AchievementProgress {
  const value = stats[def.metric]
  return { current: Math.min(value, def.target), target: def.target, done: value >= def.target }
}

/** Achievements whose rule is met now but which aren't stored as unlocked yet. */
export function newlyUnlocked(
  defs: readonly AchievementDef[],
  stats: AchievementStats,
  unlocked: ReadonlySet<string>,
): AchievementDef[] {
  return defs.filter((d) => !unlocked.has(d.id) && stats[d.metric] >= d.target)
}

export function achievementGold(
  defs: readonly AchievementDef[],
  unlocked: ReadonlySet<string>,
): number {
  return defs.reduce((sum, d) => sum + (unlocked.has(d.id) ? TIER_GOLD[d.tier] : 0), 0)
}
