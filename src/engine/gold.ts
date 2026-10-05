import { levelUpGold } from './levels'

export interface GoldSources {
  levelUps: readonly { level: number }[]
  questGold: number
  achievementGold: number
  /** Purchases not refunded. */
  spent: number
}

export interface GoldBalance {
  fromLevels: number
  fromQuests: number
  fromAchievements: number
  spent: number
  balance: number
}

/** Gold is always derived from history, so the balance can't drift. */
export function computeGold(src: GoldSources): GoldBalance {
  const fromLevels = src.levelUps.reduce((sum, l) => sum + levelUpGold(l.level), 0)
  const earned = fromLevels + src.questGold + src.achievementGold
  return {
    fromLevels,
    fromQuests: src.questGold,
    fromAchievements: src.achievementGold,
    spent: src.spent,
    balance: earned - src.spent,
  }
}
