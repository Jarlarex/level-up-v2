import { ACHIEVEMENTS } from '../content/achievements'
import {
  achievementGold,
  characterLevel,
  computeAttributes,
  computeGold,
  computeStreak,
  deriveClass,
  habitCheckXp,
  habitStats,
  levelFromXp,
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
  type EntryFacts,
  type LevelInfo,
  type GoldBalance,
  type HabitStats,
  type QuestState,
  type ReplayResult,
  type StreakState,
  type Suggestion,
  type XpConfig,
} from '../engine'
import { contextFor, definitionFor, entryValues, evaluate } from '../skills/registry'
import { computeAchievementStats } from './achievementStats'
import type { TrimReport } from './libraryTrim'
import { db } from './db'
import { getBackupState, getDailyState, getSettings, getTrimNotice } from './repositories'
import type {
  AchievementUnlock,
  BackupState,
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
import { currentDay } from './today'

export interface HabitXp {
  total: number
  level: LevelInfo
  /** Check-off id → XP it earned. */
  byCheck: Map<string, number>
  /** Habit id → XP it has earned. */
  byHabit: Map<string, number>
}

/**
 * Habit levels count for half a skill level towards the character, so a full checklist helps
 * without outweighing actual practice.
 */
export const HABIT_CHARACTER_WEIGHT = 0.5

export function computeHabitXp(
  habits: Habit[],
  checks: HabitCheck[],
  weekStartsOn: 0 | 1,
): HabitXp {
  const byHabitChecks = new Map<string, HabitCheck[]>()
  for (const c of checks) {
    const list = byHabitChecks.get(c.habitId) ?? []
    list.push(c)
    byHabitChecks.set(c.habitId, list)
  }
  const byCheck = new Map<string, number>()
  const byHabit = new Map<string, number>()
  let total = 0
  for (const h of habits) {
    const list = byHabitChecks.get(h.id) ?? []
    const perDay = habitCheckXp(
      h.schedule,
      new Set(list.map((c) => c.dayKey)),
      h.startDay,
      weekStartsOn,
    )
    let sum = 0
    for (const c of list) {
      const xp = perDay.get(c.dayKey) ?? 0
      byCheck.set(c.id, xp)
      sum += xp
    }
    byHabit.set(h.id, sum)
    total += sum
  }
  return { total, level: levelFromXp(total), byCheck, byHabit }
}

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
  /** This device's last backup and nudge snooze. */
  backup: BackupState
  /** What the library trim moved or archived here, until the notice is dismissed. */
  libraryNotice: TrimReport | null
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
  /** XP earned by ticking habits, which feeds the character level at half weight. */
  habitXp: HabitXp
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
  | 'backup'
  | 'libraryNotice'
  | 'unlocks'
  | 'rewards'
  | 'purchases'
>

const live = <T extends { deletedAt: number | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null)

/**
 * Entries as the engine sees them. Entries logged since skill definitions carry the base XP,
 * effort and headline amount their definition works out; older ones are left to the original
 * tracking-mode rule so their XP never changes.
 */
export function entryFacts(
  skills: Skill[],
  entries: Entry[],
  config: XpConfig,
  today: DayKey,
): EntryFacts[] {
  const byId = new Map(skills.map((s) => [s.id, s]))
  return entries.map((e) => {
    const skill = byId.get(e.skillId)
    if (!skill || e.pricing !== 'definition') return e
    const def = definitionFor(skill)
    const ctx = contextFor(skill, config, today)
    const r = evaluate(def, entryValues(e), ctx)
    return { ...e, base: r.base, effort: r.effort, amount: r.primary ?? e.amount }
  })
}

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

export function deriveWorld(input: WorldInput, today: DayKey): World {
  const config = resolveConfig(input.settings.xpOverrides)
  const wso = input.settings.weekStartsOn
  const rewards = questRewards(input.allQuests, input.completions)
  const facts = entryFacts(input.skills, input.entries, config, today)
  const progress = replay(input.skills, facts, input.prestiges, config, [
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

  const habitXp = computeHabitXp(input.habits, input.checks, wso)
  const character = characterLevel(
    snapshots,
    (habitXp.level.level - 1 + (habitXp.level.isMax ? 0 : habitXp.level.progress)) *
      HABIT_CHARACTER_WEIGHT,
  )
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
    habitXp,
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

/** The world as of `today`, or as of the current logical day (see data/today.ts). */
export async function loadWorld(day?: DayKey): Promise<World> {
  const today = day ?? (await currentDay())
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
    const [
      settings,
      daily,
      backup,
      libraryNotice,
      skills,
      categories,
      entries,
      prestiges,
      quests,
      completions,
    ] = await Promise.all([
      getSettings(),
      getDailyState(today),
      getBackupState(),
      getTrimNotice(),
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
        backup,
        libraryNotice,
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
