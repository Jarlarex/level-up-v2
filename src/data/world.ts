import {
  characterLevel,
  computeAttributes,
  computeGold,
  computeStreak,
  localDayKey,
  replay,
  resolveConfig,
  type AttributeScores,
  type CharacterLevel,
  type DayKey,
  type GoldBalance,
  type ReplayResult,
  type StreakState,
  type XpConfig,
} from '../engine'
import { db } from './db'
import { getSettings } from './repositories'
import type { Category, Entry, PrestigeEvent, Settings, Skill } from './types'

/** Everything the UI shows, derived from the log in one pass. Never persisted. */
export interface World {
  today: DayKey
  settings: Settings
  config: XpConfig
  skills: Skill[]
  categories: Category[]
  entries: Entry[]
  prestiges: PrestigeEvent[]
  progress: ReplayResult
  character: CharacterLevel
  attributes: AttributeScores
  streak: StreakState
  gold: GoldBalance
}

const live = <T extends { deletedAt: number | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null)

export function deriveWorld(
  input: Pick<World, 'settings' | 'skills' | 'categories' | 'entries' | 'prestiges'>,
  today: DayKey = localDayKey(),
): World {
  const config = resolveConfig(input.settings.xpOverrides)
  const progress = replay(input.skills, input.entries, input.prestiges, config)

  const snapshots = [...progress.skills.values()].map((p) => ({
    level: p.level.level,
    progress: p.level.progress,
    prestige: p.prestige,
  }))
  const own = input.skills.map((s) => ({
    ownXp: progress.skills.get(s.id)?.ownXp ?? 0,
    weights: s.weights,
  }))

  return {
    ...input,
    today,
    config,
    progress,
    character: characterLevel(snapshots),
    attributes: computeAttributes(own).scores,
    streak: computeStreak(new Set(input.entries.map((e) => e.dayKey)), today),
    gold: computeGold({ levelUps: progress.levelUps, questGold: 0, achievementGold: 0, spent: 0 }),
  }
}

export async function loadWorld(today?: DayKey): Promise<World> {
  const d = db()
  return d.transaction(
    'r',
    [d.skills, d.entries, d.prestiges, d.categories, d.settings],
    async () => {
      const [settings, skills, categories, entries, prestiges] = await Promise.all([
        getSettings(),
        d.skills.toArray(),
        d.categories.toArray(),
        d.entries.toArray(),
        d.prestiges.toArray(),
      ])
      return deriveWorld(
        {
          settings,
          skills: live(skills),
          categories: live(categories).sort((a, b) => a.sortOrder - b.sortOrder),
          entries: live(entries),
          prestiges: live(prestiges),
        },
        today,
      )
    },
  )
}
