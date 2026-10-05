export const ATTRIBUTES = [
  'strength',
  'endurance',
  'intellect',
  'creativity',
  'charisma',
  'discipline',
] as const
export type Attribute = (typeof ATTRIBUTES)[number]

export type AttributeWeights = Partial<Record<Attribute, number>>
export type AttributeScores = Record<Attribute, number>

const SCALE = 500
const MAX_RAW = 250_000

/** Maps raw weighted XP onto 1–100 with a log curve: ~1k XP → 19, ~10k → 50, ~250k → 100. */
export function attributeScore(rawXp: number): number {
  const raw = Math.max(0, rawXp)
  const score = 1 + (99 * Math.log(1 + raw / SCALE)) / Math.log(1 + MAX_RAW / SCALE)
  return Math.min(100, score)
}

/** Attributes use each skill's own XP, so parents don't double-count their children. */
export function computeAttributes(
  skills: readonly { ownXp: number; weights: AttributeWeights }[],
): { raw: AttributeScores; scores: AttributeScores } {
  const raw = Object.fromEntries(ATTRIBUTES.map((a) => [a, 0])) as AttributeScores
  for (const s of skills) {
    for (const a of ATTRIBUTES) raw[a] += s.ownXp * (s.weights[a] ?? 0)
  }
  const scores = Object.fromEntries(
    ATTRIBUTES.map((a) => [a, attributeScore(raw[a])]),
  ) as AttributeScores
  return { raw, scores }
}
