import {
  MAX_LEVEL,
  type AchievementStats,
  type HabitStats,
  type ReplayResult,
  type StreakState,
} from '../engine'
import type { Entry, Purchase, Quest, QuestCompletion, Skill } from './types'

export interface StatsInput {
  skills: Skill[]
  entries: Entry[]
  allQuests: Quest[]
  completions: QuestCompletion[]
  checks: { dayKey: string }[]
  purchases: Purchase[]
  progress: ReplayResult
  characterLevel: number
  streak: StreakState
  habitStats: Map<string, HabitStats>
  goldFromLevelsAndQuests: number
}

/** Every number an achievement rule can ask about, derived from the world. */
export function computeAchievementStats(w: StatsInput): AchievementStats {
  const levels = w.skills.map((s) => {
    const p = w.progress.skills.get(s.id)
    // A prestiged skill has been to 99, whatever its current level.
    return p ? (p.prestige > 0 ? MAX_LEVEL : p.level.level) : 1
  })
  const questKind = new Map(w.allQuests.map((q) => [q.id, q.kind]))
  const finished = w.completions.filter((c) => c.stepId === null)
  const xpByDay = new Map<string, number>()
  let personalBests = 0
  let comebacks = 0
  for (const e of w.entries) {
    const b = w.progress.entryXp.get(e.id)
    if (!b) continue
    xpByDay.set(e.dayKey, (xpByDay.get(e.dayKey) ?? 0) + b.total)
    if (b.steps.some((s) => s.kind === 'personalBest')) personalBests++
    if (b.steps.some((s) => s.kind === 'rust')) comebacks++
  }
  const skillCategory = new Map(w.skills.map((s) => [s.id, s.categoryId]))
  const categories = new Set(
    w.entries.map((e) => skillCategory.get(e.skillId)).filter((c): c is string => !!c),
  )

  return {
    entries: w.entries.length,
    minutes: w.entries.reduce((sum, e) => sum + (e.minutes ?? 0), 0),
    activeDays: new Set(w.entries.map((e) => e.dayKey)).size,
    skills: w.skills.length,
    maxSkillLevel: Math.max(1, ...levels),
    skillsAtLevel10: levels.filter((l) => l >= 10).length,
    skillsAtLevel25: levels.filter((l) => l >= 25).length,
    categoriesPractised: categories.size,
    characterLevel: w.characterLevel,
    longestStreak: w.streak.longest,
    questsCompleted: finished.length,
    epicsCompleted: finished.filter((c) => questKind.get(c.questId) === 'epic').length,
    habitChecks: w.checks.length,
    bestHabitStreak: Math.max(0, ...[...w.habitStats.values()].map((h) => h.longest)),
    prestiges: [...w.progress.skills.values()].reduce((sum, p) => sum + p.prestige, 0),
    goldEarned: w.goldFromLevelsAndQuests,
    rewardsBought: w.purchases.filter((p) => p.refundedAt === null).length,
    earlyEntries: w.entries.filter((e) => e.hour < 7).length,
    lateEntries: w.entries.filter((e) => e.hour >= 23).length,
    brutalEntries: w.entries.filter((e) => e.difficulty === 'brutal').length,
    personalBests,
    comebacks,
    bestDayXp: Math.max(0, ...xpByDay.values()),
    longestSession: Math.max(0, ...w.entries.map((e) => e.minutes ?? 0)),
  }
}
