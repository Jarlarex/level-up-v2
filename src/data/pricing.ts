import type { BonusFacts, DayKey, EntryFacts, XpConfig } from '../engine'
import { contextFor, definitionFor, entryValues, evaluate } from '../skills/registry'
import type { Entry, Habit, HabitCheck, Skill } from './types'

/**
 * Entries as the engine sees them. Entries logged since skill definitions carry the base XP,
 * effort and headline amount their definition works out. Fixed ones already carry the base and
 * effort they earned, and older ones are left to the original tracking-mode rule, so their XP
 * never changes.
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
export function habitBonuses(habits: Habit[], checks: HabitCheck[]): BonusFacts[] {
  const byId = new Map(habits.map((h) => [h.id, h]))
  const out: BonusFacts[] = []
  for (const c of checks) {
    const h = byId.get(c.habitId)
    if (!h?.skillId || h.xp <= 0) continue
    out.push({ id: c.id, skillId: h.skillId, xp: h.xp, createdAt: c.createdAt, dayKey: c.dayKey })
  }
  return out
}
