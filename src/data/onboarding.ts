import { DEFAULT_CATEGORIES } from '../content/categories'
import { SKILL_COLORS } from '../content/colors'
import { DEFINITIONS } from '../skills/registry'
import type { SkillDefinition } from '../skills/types'
import { db } from './db'
import { categories, updateSettings } from './repositories'
import { createSkill, type SkillDraft } from './services'
import type { Category } from './types'

/** Default categories are created once; their ids are stable so definitions can find them. */
export const categoryId = (key: string) => `category-${key}`

/**
 * Idempotent; runs in a read-write transaction so concurrent calls can't double-insert. Adds any
 * default category that's missing (Faith arrived later), but never revives one the user deleted.
 */
export async function ensureCategories(now = Date.now()): Promise<Category[]> {
  return db().transaction('rw', db().categories, async () => {
    const rows = await db().categories.toArray()
    const known = new Set(rows.map((c) => c.id))
    const live = rows.filter((c) => c.deletedAt === null)
    // A brand-new install gets them all; an existing one only gets defaults added since.
    const fresh = rows.length === 0
    const created: Category[] = []
    for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
      const id = categoryId(c.key)
      if (known.has(id) || (!fresh && !LATER_DEFAULTS.has(c.key))) continue
      created.push(
        await categories.create(
          {
            id,
            name: c.name,
            icon: c.icon,
            color: c.color,
            sortOrder: fresh ? i : live.length + i,
          },
          now,
        ),
      )
    }
    return [...live, ...created].sort((a, b) => a.sortOrder - b.sortOrder)
  })
}

/** Default categories added after the first release, offered to existing installs once. */
const LATER_DEFAULTS = new Set(['faith'])

export function draftFromDefinition(def: SkillDefinition, colorIndex = 0): SkillDraft {
  return {
    name: def.name,
    icon: def.icon,
    color: SKILL_COLORS[colorIndex % SKILL_COLORS.length]!,
    categoryId: categoryId(def.category),
    parentId: null,
    mode: def.legacyMode,
    unit: def.unit ?? '',
    xpPerUnit: def.xpPerUnit ?? 0,
    ...(def.sessionXp !== undefined && { sessionXp: def.sessionXp }),
    difficulty: def.difficulty ?? 'normal',
    rustEnabled: true,
    weights: def.weights,
    definitionKey: def.key,
  }
}

export interface OnboardingInput {
  name: string
  avatar: string
  /** Definition keys of the skills picked to start with. */
  templateKeys: string[]
}

export async function completeOnboarding(input: OnboardingInput, now = Date.now()) {
  await ensureCategories(now)
  const chosen = DEFINITIONS.filter((d) => input.templateKeys.includes(d.key))
  for (const [i, def] of chosen.entries()) {
    await createSkill(draftFromDefinition(def, i), now + i)
  }
  await updateSettings({
    profile: { name: input.name.trim(), avatar: input.avatar, onboarded: true },
  })
}
