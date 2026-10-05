import { DEFAULT_CONFIG, type XpConfig } from './config'

export const MAX_LEVEL = 99

type Curve = XpConfig['levelCurve']

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number, curve: Curve = DEFAULT_CONFIG.levelCurve): number {
  return Math.floor(curve.scale * level ** curve.exponent + curve.base)
}

const tableCache = new Map<string, number[]>()

/** `table[L]` is the total XP needed to reach level L (table[1] = 0). */
function levelTable(curve: Curve): number[] {
  const key = `${curve.scale}|${curve.exponent}|${curve.base}`
  let table = tableCache.get(key)
  if (!table) {
    table = [0, 0]
    for (let l = 1; l < MAX_LEVEL; l++) table.push(table[l]! + xpToNext(l, curve))
    tableCache.set(key, table)
  }
  return table
}

export function totalXpForLevel(level: number, curve: Curve = DEFAULT_CONFIG.levelCurve): number {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)))
  return levelTable(curve)[clamped]!
}

export interface LevelInfo {
  level: number
  /** XP earned inside the current level. */
  xpIntoLevel: number
  /** XP the current level needs in total (0 at the cap). */
  xpForLevel: number
  /** 0–1 progress towards the next level (1 at the cap). */
  progress: number
  isMax: boolean
}

export function levelFromXp(xp: number, curve: Curve = DEFAULT_CONFIG.levelCurve): LevelInfo {
  const table = levelTable(curve)
  const safe = Math.max(0, xp)
  if (safe >= table[MAX_LEVEL]!) {
    return { level: MAX_LEVEL, xpIntoLevel: 0, xpForLevel: 0, progress: 1, isMax: true }
  }
  // Binary search for the highest level whose threshold has been reached.
  let lo = 1
  let hi = MAX_LEVEL - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (table[mid]! <= safe) lo = mid
    else hi = mid - 1
  }
  const xpForLevel = table[lo + 1]! - table[lo]!
  const xpIntoLevel = safe - table[lo]!
  return { level: lo, xpIntoLevel, xpForLevel, progress: xpIntoLevel / xpForLevel, isMax: false }
}

/** Gold paid for reaching `level`: 5 × level, +50 every tenth level, +500 at the cap. */
export function levelUpGold(level: number): number {
  let gold = 5 * level
  if (level % 10 === 0) gold += 50
  if (level === MAX_LEVEL) gold += 500
  return gold
}
