import {
  EMPTY_HISTORY,
  computeEntryXp,
  levelFromXp,
  type DayKey,
  type Difficulty,
  type XpBreakdown,
} from '../engine'
import type { World } from './world'

export interface PreviewDraft {
  skillId: string
  dayKey: DayKey
  minutes?: number
  amount?: number
  difficulty: Difficulty
}

export interface EntryPreview {
  breakdown: XpBreakdown
  /** Level the skill would be at afterwards, and whether this entry crosses a level. */
  levelAfter: number
  levelsGained: number
}

/**
 * Prices a draft exactly as the replay would if it were logged now: the same engine function,
 * against the skill's history after every existing entry.
 */
export function previewEntry(world: World, draft: PreviewDraft): EntryPreview | null {
  const skill = world.skills.find((s) => s.id === draft.skillId)
  const progress = world.progress.skills.get(draft.skillId)
  if (!skill || !progress) return null
  const breakdown = computeEntryXp(
    skill,
    { id: 'preview', createdAt: Date.now(), loggedDayKey: world.today, ...draft },
    world.progress.history.get(skill.id) ?? EMPTY_HISTORY,
    world.config,
  )
  const before = progress.level.level
  const after = levelFromXp(
    progress.totalXp - progress.xpAtPrestige + breakdown.total,
    world.config.levelCurve,
  ).level
  return { breakdown, levelAfter: after, levelsGained: after - before }
}

export const BONUS_LABELS: Record<XpBreakdown['steps'][number]['kind'], string> = {
  difficulty: 'Difficulty',
  streak: 'Streak',
  firstOfDay: 'First today',
  personalBest: 'Personal best',
  rust: 'Comeback',
  prestige: 'Prestige',
  diminishing: 'Long day',
}
