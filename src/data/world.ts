import { ACHIEVEMENTS } from '../content/achievements'
import {
  achievementGold,
  characterLevel,
  computeAttributes,
  computeGold,
  computeStreak,
  deriveClass,
  habitStats,
  localDayKey,
  questRewards,
  questState,
  replay,
  resolveConfig,
  suggestDailies,
  type AchievementStats,
  type AttributeScores,
  type BonusFacts,
  type CharacterLevel,
  type ClassKey,
  type DayKey,
  type GoldBalance,
  type HabitStats,
  type QuestState,
  type ReplayResult,
  type StreakState,
  type Suggestion,
  type XpConfig,
} from '../engine'
import { computeAchievementStats } from './achievementStats'
import { db } from './db'
import { getDailyState, getSettings } from './repositories'
import type {
  AchievementUnlock,
  Category,
  DailyState,
  Entry,
  Habit,
  HabitCheck,
  PrestigeEvent,
  Purchase,
  Quest,
  QuestCompletion,
  Reward,
  Settings,
  Skill,
} from './types'

/** Everything the UI shows, derived from the log in one pass. Never persisted. */
export interface World {
  today: DayKey
  settings: Settings
  config: XpConfig
  skills: Skill[]
  categories: Category[]
  entries: Entry[]
  prestiges: PrestigeEvent[]
  quests: Quest[]
  /** Every quest ever created, including deleted ones, so earned rewards are never taken back. */
  allQuests: Quest[]
  completions: QuestCompletion[]
  habits: Habit[]
  checks: HabitCheck[]
  daily: DailyState
  unlocks: AchievementUnlock[]
  rewards: Reward[]
  purchases: Purchase[]
  progress: ReplayResult
  character: CharacterLevel
  attributes: AttributeScores
  characterClass: ClassKey
  achievementStats: AchievementStats
  /** Achievement id → when it was unlocked. */
  unlocked: Map<string, number>
  streak: StreakState
  gold: GoldBalance
  questStates: Map<string, QuestState>
  habitStats: Map<string, HabitStats>
  /** Today's suggested dailies not yet accepted or dismissed. */
  suggestions: Suggestion[]
  /** Skill → parent, for quest conditions that count descendants. */
  parents: Map<string, string | null>
}

type WorldInput = Pick<
  World,
  | 'settings'
  | 'skills'
  | 'categories'
  | 'entries'
  | 'prestiges'
  | 'quests'
  | 'allQuests'
  | 'completions'
  | 'habits'
  | 'checks'
  | 'daily'
  | 'unlocks'
  | 'rewards'
  | 'purchases'
>

const live = <T extends { deletedAt: number | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null)

/** Habit check-offs pay flat XP into their linked skill. */
function habitBonuses(habits: Habit[], checks: HabitCheck[]): BonusFacts[] {
  const byId = new Map(habits.map((h) => [h.id, h]))
  const out: BonusFacts[] = []
  for (const c of checks) {
    const h = byId.get(c.habitId)
    if (!h?.skillId || h.xp <= 0) continue
    out.push({ id: c.id, skillId: h.skillId, xp: h.xp, createdAt: c.createdAt, dayKey: c.dayKey })
  }
  return out
}

export function deriveWorld(input: WorldInput, today: DayKey = localDayKey()): World {
  const config = resolveConfig(input.settings.xpOverrides)
  const wso = input.settings.weekStartsOn
  const rewards = questRewards(input.allQuests, input.completions)
  const progress = replay(input.skills, input.entries, input.prestiges, config, [
    ...rewards.bonuses,
    ...habitBonuses(input.habits, input.checks),
  ])
  const parents = new Map(input.skills.map((s) => [s.id, s.parentId]))

  const snapshots = [...progress.skills.values()].map((p) => ({
    level: p.level.level,
    progress: p.level.progress,
    prestige: p.prestige,
  }))
  const own = input.skills.map((s) => ({
    ownXp: progress.skills.get(s.id)?.ownXp ?? 0,
    weights: s.weights,
  }))

  const questStates = new Map(
    input.quests.map((q) => [
      q.id,
      questState(q, input.completions, input.entries, parents, today, wso),
    ]),
  )

  const checksByHabit = new Map<string, Set<DayKey>>()
  for (const c of input.checks) {
    if (!checksByHabit.has(c.habitId)) checksByHabit.set(c.habitId, new Set())
    checksByHabit.get(c.habitId)!.add(c.dayKey)
  }
  const habitStatsMap = new Map(
    input.habits.map((h) => [
      h.id,
      habitStats(h.schedule, checksByHabit.get(h.id) ?? new Set(), h.startDay, today, wso),
    ]),
  )

  // Suggested dailies skip skills already suggested today (accepted) or dismissed.
  const taken = new Set([
    ...input.daily.dismissed,
    ...input.quests.flatMap((q) =>
      q.source.type === 'suggested' && q.startDay === today ? [q.source.skillId] : [],
    ),
  ])
  const candidates = input.skills
    .filter((s) => !s.archived)
    .map((s) => ({ id: s.id, lastActiveDay: progress.skills.get(s.id)?.lastActiveDay ?? null }))
  // Three per draw; accepting or dismissing removes a card rather than drawing a replacement.
  const suggestions = suggestDailies(candidates, today, input.daily.variant).filter(
    (s) => !taken.has(s.skillId),
  )

  // Any logged activity, habit check-off or quest completion keeps the global streak alive.
  const activeDays = new Set([
    ...input.entries.map((e) => e.dayKey),
    ...input.checks.map((c) => c.dayKey),
    ...input.completions.map((c) => c.dayKey),
  ])

  const character = characterLevel(snapshots)
  const attributes = computeAttributes(own).scores
  const streak = computeStreak(activeDays, today)
  const unlocked = new Map(input.unlocks.map((u) => [u.achievementId, u.createdAt]))
  const spent = input.purchases.reduce((sum, p) => sum + (p.refundedAt === null ? p.price : 0), 0)
  const gold = computeGold({
    levelUps: progress.levelUps,
    questGold: rewards.gold,
    achievementGold: achievementGold(ACHIEVEMENTS, new Set(unlocked.keys())),
    spent,
  })

  return {
    ...input,
    today,
    config,
    progress,
    parents,
    character,
    attributes,
    characterClass: deriveClass(attributes),
    streak,
    gold,
    questStates,
    habitStats: habitStatsMap,
    suggestions,
    unlocked,
    achievementStats: computeAchievementStats({
      ...input,
      progress,
      characterLevel: character.level,
      streak,
      habitStats: habitStatsMap,
      goldFromLevelsAndQuests: gold.fromLevels + gold.fromQuests,
    }),
  }
}

export async function loadWorld(today: DayKey = localDayKey()): Promise<World> {
  const d = db()
  const tables = [
    d.skills,
    d.entries,
    d.prestiges,
    d.categories,
    d.settings,
    d.quests,
    d.questCompletions,
    d.habits,
    d.habitChecks,
    d.meta,
    d.achievementUnlocks,
    d.rewards,
    d.purchases,
  ]
  return d.transaction('r', tables, async () => {
    const [settings, daily, skills, categories, entries, prestiges, quests, completions] =
      await Promise.all([
        getSettings(),
        getDailyState(today),
        d.skills.toArray(),
        d.categories.toArray(),
        d.entries.toArray(),
        d.prestiges.toArray(),
        d.quests.toArray(),
        d.questCompletions.toArray(),
      ])
    const [habits, checks, unlocks, rewards, purchases] = await Promise.all([
      d.habits.toArray(),
      d.habitChecks.toArray(),
      d.achievementUnlocks.toArray(),
      d.rewards.toArray(),
      d.purchases.toArray(),
    ])
    const bySort = (a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder
    return deriveWorld(
      {
        settings,
        daily,
        skills: live(skills),
        categories: live(categories).sort(bySort),
        entries: live(entries),
        prestiges: live(prestiges),
        quests: live(quests),
        allQuests: quests,
        completions: live(completions),
        habits: live(habits).sort(bySort),
        checks: live(checks),
        unlocks: live(unlocks),
        rewards: live(rewards),
        purchases: live(purchases),
      },
      today,
    )
  })
}
