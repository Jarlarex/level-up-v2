import { DEFAULT_CATEGORIES, SKILL_TEMPLATES, type SkillTemplate } from '../content/templates'
import { SKILL_COLORS } from '../content/colors'
import { db } from './db'
import { categories, getSettings, updateSettings } from './repositories'
import { createSkill, type SkillDraft } from './services'
import type { Category, Settings } from './types'

/** Default categories are created once; their ids are stable so templates can find them. */
export const categoryId = (key: string) => `category-${key}`

/** Idempotent; runs in a read-write transaction so concurrent calls can't double-insert. */
export async function ensureCategories(now = Date.now()): Promise<Category[]> {
  return db().transaction('rw', db().categories, async () => {
    const existing = await categories.all()
    if (existing.length) return existing
    const created: Category[] = []
    for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
      created.push(
        await categories.create(
          { id: categoryId(c.key), name: c.name, icon: c.icon, color: c.color, sortOrder: i },
          now,
        ),
      )
    }
    return created
  })
}

export function draftFromTemplate(
  tpl: SkillTemplate,
  units: Settings['units'],
  colorIndex = 0,
): SkillDraft {
  const unit = units === 'imperial' && tpl.imperial ? tpl.imperial : tpl
  return {
    name: tpl.name,
    icon: tpl.icon,
    color: SKILL_COLORS[colorIndex % SKILL_COLORS.length]!,
    categoryId: categoryId(tpl.category),
    parentId: null,
    mode: tpl.mode,
    unit: unit.unit ?? '',
    xpPerUnit: unit.xpPerUnit ?? 0,
    ...(tpl.sessionXp !== undefined && { sessionXp: tpl.sessionXp }),
    difficulty: tpl.difficulty ?? 'normal',
    rustEnabled: true,
    weights: tpl.weights,
  }
}

export interface OnboardingInput {
  name: string
  avatar: string
  templateKeys: string[]
}

export async function completeOnboarding(input: OnboardingInput, now = Date.now()) {
  await ensureCategories(now)
  const { units } = await getSettings()
  const chosen = SKILL_TEMPLATES.filter((t) => input.templateKeys.includes(t.key))
  for (const [i, tpl] of chosen.entries()) {
    await createSkill(draftFromTemplate(tpl, units, i), now + i)
  }
  await updateSettings({
    profile: { name: input.name.trim(), avatar: input.avatar, onboarded: true },
  })
}
