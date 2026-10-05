import { ATTRIBUTES, type Attribute, type AttributeScores } from './attributes'

/** Two attributes in canonical (ATTRIBUTES) order. */
export type PairKey =
  | 'strength+endurance'
  | 'strength+intellect'
  | 'strength+creativity'
  | 'strength+charisma'
  | 'strength+discipline'
  | 'endurance+intellect'
  | 'endurance+creativity'
  | 'endurance+charisma'
  | 'endurance+discipline'
  | 'intellect+creativity'
  | 'intellect+charisma'
  | 'intellect+discipline'
  | 'creativity+charisma'
  | 'creativity+discipline'
  | 'charisma+discipline'

/** A single dominant attribute, a pair, an even spread, or not enough training yet. */
export type ClassKey = 'adventurer' | 'polymath' | Attribute | PairKey

/** Below this, nothing has really been trained yet. */
export const CLASS_MIN_SCORE = 5
/** An attribute is dominant when its gain over the baseline is this many times the runner-up's. */
export const DOMINANT_RATIO = 1.5
/** An even spread: the weakest attribute is at least this share of the strongest. */
export const POLYMATH_SPREAD = 0.75
export const POLYMATH_MIN_SCORE = 15

export function pairKey(a: Attribute, b: Attribute): PairKey {
  const [x, y] = [a, b].sort((p, q) => ATTRIBUTES.indexOf(p) - ATTRIBUTES.indexOf(q))
  return `${x!}+${y!}` as PairKey
}

/** Derives the character's class from their two strongest attributes. */
export function deriveClass(scores: AttributeScores): ClassKey {
  const ranked = [...ATTRIBUTES].sort(
    (a, b) => scores[b] - scores[a] || ATTRIBUTES.indexOf(a) - ATTRIBUTES.indexOf(b),
  )
  const [first, second] = [ranked[0]!, ranked[1]!]
  const top = scores[first]
  const weakest = scores[ranked[ranked.length - 1]!]
  if (top < CLASS_MIN_SCORE) return 'adventurer'
  if (top >= POLYMATH_MIN_SCORE && weakest >= POLYMATH_SPREAD * top) return 'polymath'
  // Scores start at 1, so compare gains over the baseline.
  if (top - 1 >= DOMINANT_RATIO * (scores[second] - 1)) return first
  return pairKey(first, second)
}
