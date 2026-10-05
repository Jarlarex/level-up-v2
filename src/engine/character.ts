import { MAX_LEVEL } from './levels'

export interface SkillLevelSnapshot {
  level: number
  progress: number
  prestige: number
}

/**
 * Character level = 1 + floor(3 × √points), where points counts levels gained across all skills
 * (with fractional progress, and a full 98 per prestige). New characters start at 1 and
 * prestiging never lowers it.
 */
export function characterPoints(skills: readonly SkillLevelSnapshot[]): number {
  let points = 0
  for (const s of skills) {
    const progress = s.level >= MAX_LEVEL ? 0 : s.progress
    points += s.level - 1 + progress + (MAX_LEVEL - 1) * s.prestige
  }
  return points
}

export function characterLevelFromPoints(points: number): number {
  return 1 + Math.floor(3 * Math.sqrt(Math.max(0, points)))
}

export interface CharacterLevel {
  level: number
  /** 0–1 progress towards the next character level. */
  progress: number
}

/** `bonusPoints` lets non-skill progress (habits) count, at whatever weight the caller chooses. */
export function characterLevel(
  skills: readonly SkillLevelSnapshot[],
  bonusPoints = 0,
): CharacterLevel {
  const points = characterPoints(skills) + Math.max(0, bonusPoints)
  const level = characterLevelFromPoints(points)
  // Points needed for level L: ((L - 1) / 3)².
  const need = (l: number) => ((l - 1) / 3) ** 2
  const lo = need(level)
  const hi = need(level + 1)
  return { level, progress: (points - lo) / (hi - lo) }
}
