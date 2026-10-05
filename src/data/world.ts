import {
  characterLevel,
  computeAttributes,
  computeGold,
  computeStreak,
  habitStats,
  localDayKey,
  questRewards,
  questState,
  replay,
  resolveConfig,
  suggestDailies,
  type AttributeScores,
  type BonusFacts,
  type CharacterLevel,
  type DayKey,
  type GoldBalance,
  type HabitStats,
  type QuestState,
  type ReplayResult,
  type StreakState,
  type Suggestion,
  type XpConfig,
} from '../engine'
import { db } from './db'
import { getDailyState, getSettings } from './repositories'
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
  progress: ReplayResult
  character: CharacterLevel
  attributes: AttributeScores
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

  return {
    ...input,
    today,
    config,
    progress,
    parents,
    character: characterLevel(snapshots),
    attributes: computeAttributes(own).scores,
    streak: computeStreak(activeDays, today),
    gold: computeGold({
      levelUps: progress.levelUps,
      questGold: rewards.gold,
      achievementGold: 0,
      spent: 0,
    }),
    questStates,
    habitStats: habitStatsMap,
    suggestions,
  }
}

export async function loadWorld(today: DayKey = localDayKey()): Promise<World> {
  const d = db()
  return d.transaction(
    'r',
    [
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
    ],
    async () => {
      const [
        settings,
        skills,
        categories,
        entries,
        prestiges,
        quests,
        completions,
        habits,
        checks,
        daily,
      ] = await Promise.all([
        getSettings(),
        d.skills.toArray(),
        d.categories.toArray(),
        d.entries.toArray(),
        d.prestiges.toArray(),
        d.quests.toArray(),
        d.questCompletions.toArray(),
        d.habits.toArray(),
        d.habitChecks.toArray(),
        getDailyState(today),
      ])
      return deriveWorld(
        {
          settings,
          skills: live(skills),
          categories: live(categories).sort((a, b) => a.sortOrder - b.sortOrder),
          entries: live(entries),
          prestiges: live(prestiges),
          quests: live(quests),
          allQuests: quests,
          completions: live(completions),
          habits: live(habits).sort((a, b) => a.sortOrder - b.sortOrder),
          checks: live(checks),
          daily,
        },
        today,
      )
    },
  )
}
