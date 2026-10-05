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
