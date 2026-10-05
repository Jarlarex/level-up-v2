import { daysBetween, type DayKey } from './dates'

/** Small, fast, seedable PRNG (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export const NEVER_PRACTISED_DAYS = 10

export interface Suggestion {
  skillId: string
  /** Days since last practice; null if never practised. */
  daysSince: number | null
}

/**
 * Picks up to `count` skills for today's suggested dailies, weighted towards ones you haven't
 * practised lately. Deterministic for a given day and variant, so a reload shows the same three.
 */
export function suggestDailies(
  skills: readonly { id: string; lastActiveDay: DayKey | null }[],
  today: DayKey,
  variant = 0,
  count = 3,
  exclude: ReadonlySet<string> = new Set(),
): Suggestion[] {
  const rand = seededRandom(hashString(`${today}:${variant}`))
  const pool = skills
    .filter((s) => !exclude.has(s.id))
    .map((s) => {
      const daysSince =
        s.lastActiveDay === null ? null : Math.max(0, daysBetween(s.lastActiveDay, today))
      return { skillId: s.id, daysSince, weight: Math.max(1, daysSince ?? NEVER_PRACTISED_DAYS) }
    })
    // Stable order first so the seeded draw doesn't depend on input order.
    .sort((a, b) => (a.skillId < b.skillId ? -1 : 1))

  const out: Suggestion[] = []
  while (out.length < count && pool.length) {
    const total = pool.reduce((sum, p) => sum + p.weight, 0)
    let r = rand() * total
    let i = 0
    while (r >= pool[i]!.weight && i < pool.length - 1) r -= pool[i++]!.weight
    const [pick] = pool.splice(i, 1)
    out.push({ skillId: pick!.skillId, daysSince: pick!.daysSince })
  }
  return out
}
