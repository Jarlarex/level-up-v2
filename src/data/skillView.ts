import { contextFor, definitionFor, entryValues } from '../skills/registry'
import type { LoggedEntry, SkillContext, SkillDefinition } from '../skills/types'
import type { Entry, Skill } from './types'
import type { World } from './world'

/** A skill's entries as its definition sees them, newest first, each with the XP it earned. */
export function historyFor(world: World, skillId: string): LoggedEntry[] {
  return world.entries
    .filter((e) => e.skillId === skillId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((e) => toLogged(world, e))
}

export function toLogged(world: World, e: Entry): LoggedEntry {
  return {
    id: e.id,
    dayKey: e.dayKey,
    hour: e.hour,
    createdAt: e.createdAt,
    values: entryValues(e),
    xp: world.progress.entryXp.get(e.id)?.total ?? 0,
    note: e.note,
  }
}

export interface SkillView {
  def: SkillDefinition
  ctx: SkillContext
}

export function viewFor(world: World, skill: Skill): SkillView {
  return { def: definitionFor(skill), ctx: contextFor(skill, world.config, world.today) }
}

/** One line describing an entry, from its skill's definition. */
export function entrySummary(world: World, e: Entry): string {
  const skill = world.skills.find((s) => s.id === e.skillId)
  if (!skill) return ''
  const { def, ctx } = viewFor(world, skill)
  try {
    return def.summary(entryValues(e), ctx)
  } catch {
    return ''
  }
}

/**
 * Pinned skills first (in their list order), then the rest by when they were last logged, then
 * by name.
 */
export function pickerOrder(world: Pick<World, 'skills' | 'entries'>): Skill[] {
  const last = new Map<string, number>()
  for (const e of world.entries)
    last.set(e.skillId, Math.max(last.get(e.skillId) ?? 0, e.createdAt))
  return world.skills
    .filter((s) => !s.archived)
    .sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (a.pinned && b.pinned ? a.sortOrder - b.sortOrder : 0) ||
        (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0) ||
        a.name.localeCompare(b.name),
    )
}

/** Past this many skills, the picker gets a search box. */
export const SKILL_SEARCH_FROM = 9
