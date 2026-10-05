export interface Rank {
  minLevel: number
  name: string
}

export const RANKS: readonly Rank[] = [
  { minLevel: 1, name: 'Novice' },
  { minLevel: 10, name: 'Apprentice' },
  { minLevel: 20, name: 'Journeyman' },
  { minLevel: 30, name: 'Adept' },
  { minLevel: 40, name: 'Expert' },
  { minLevel: 50, name: 'Master' },
  { minLevel: 60, name: 'Virtuoso' },
  { minLevel: 70, name: 'Grandmaster' },
  { minLevel: 80, name: 'Paragon' },
  { minLevel: 90, name: 'Legend' },
  { minLevel: 99, name: 'Mythic' },
]

export function rankForLevel(level: number): Rank {
  let rank = RANKS[0]!
  for (const r of RANKS) if (level >= r.minLevel) rank = r
  return rank
}

export function nextRank(level: number): Rank | null {
  return RANKS.find((r) => r.minLevel > level) ?? null
}
