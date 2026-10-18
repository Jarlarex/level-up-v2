import { MAX_LEVEL } from './levels'

export interface SkillLevelSnapshot {
  level: number
  progress: number
  prestige: number
}

/**
 * Character level = 1 + floor(3 × √(points + 1) − 3), where points counts levels gained across
 * all skills (with fractional progress, and a full 98 per prestige). The +1 under the root eases
 * the start, which a plain square root makes a sprint: the first skill level gained is character
 * level 2 rather than 4, while later on it runs close to the plain root (100 skill levels is level
 * 28, and level 99 takes about 1,130). New characters start at 1 and prestiging never lowers it.
 */
function characterPoints(skills: readonly SkillLevelSnapshot[]): number {
  let points = 0
  for (const s of skills) {
    const progress = s.level >= MAX_LEVEL ? 0 : s.progress
    points += s.level - 1 + progress + (MAX_LEVEL - 1) * s.prestige
  }
  return points
}

export function characterLevelFromPoints(points: number): number {
  return 1 + Math.floor(3 * Math.sqrt(Math.max(0, points) + 1) - 3)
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
  // Points needed for level L: ((L + 2) / 3)² − 1.
  const need = (l: number) => ((l + 2) / 3) ** 2 - 1
  const lo = need(level)
  const hi = need(level + 1)
  return { level, progress: (points - lo) / (hi - lo) }
}
