import type { Table } from 'dexie'
import { SKILL_COLORS } from '../content/colors'
import { baseXp, resolveConfig } from '../engine'
import { DEFINITION_BY_KEY } from '../skills/registry'
import { newId } from './repository'
import type {
  Category,
  Entry,
  Habit,
  MetaRecord,
  PrestigeEvent,
  Quest,
  Reward,
  SettingsRecord,
  Skill,
} from './types'

/**
 * Built-in skills taken out of the library. Their keys stay here for good, so data from before
 * (a database, or a backup imported later) is recognised and tidied the same way. Strength
 * Training and Woodworking fold into the skills that replaced them; the rest are archived if
 * anything was logged, and removed if not.
 */
export const RETIRED_SKILLS: Record<string, { name: string; mergeInto?: string }> = {
  strength: { name: 'Strength Training', mergeInto: 'gym' },
  woodwork: { name: 'Woodworking', mergeInto: 'diy-and-repairs' },
  cycling: { name: 'Cycling' },
  swimming: { name: 'Swimming' },
  yoga: { name: 'Yoga' },
  climbing: { name: 'Climbing' },
  martial: { name: 'Martial Arts' },
  studying: { name: 'Studying' },
  chess: { name: 'Chess' },
  math: { name: 'Mathematics' },
  courses: { name: 'Online Course' },
  piano: { name: 'Piano' },
  singing: { name: 'Singing' },
  drawing: { name: 'Drawing' },
  painting: { name: 'Painting' },
  writing: { name: 'Writing' },
  photography: { name: 'Photography' },
  gamedev: { name: 'Game Making' },
  'public-speaking': { name: 'Public Speaking' },
  networking: { name: 'Networking' },
  volunteering: { name: 'Volunteering' },
  'deep-work': { name: 'Deep Work' },
  meditation: { name: 'Meditation' },
}

/** Icons that only those skills used, and the nearest one that's still offered. */
export const RETIRED_ICONS: Record<string, string> = {
  bike: 'footprints',
  flower: 'leaf',
  piano: 'music',
  camera: 'sparkles',
  brush: 'palette',
  mic: 'music',
}

/**
 * Definition keys renamed to match their skill's name, before the app was released. Old
 * databases and backups still carry the old keys, so they're mapped here for good.
 */
export const RENAMED_KEYS: Record<string, string> = {
  pushups: 'calisthenics',
  'job-skills': 'professional-skills',
  lego: 'lego-building',
  finance: 'personal-finance',
  diy: 'diy-and-repairs',
  language: 'language-learning',
  friends: 'time-with-friends',
  family: 'family-time',
  sleep: 'early-night',
  nutrition: 'healthy-eating',
}

/** A definition key as it is now. */
export const currentKey = (key: string) => RENAMED_KEYS[key] ?? key

/**
 * Fields a definition no longer has, by definition key. Their values come off old entries; none
 * of them ever counted towards XP.
 */
export const DROPPED_FIELDS: Record<string, string[]> = {
  // "Practice or study": any session counts the same.
  'language-learning': ['study'],
  programming: ['study'],
  guitar: ['study'],
  'professional-skills': ['study'],
}

/**
 * Calisthenics before it became a session log, when XP came from reps weighted by movement. Kept
 * only to work out what those entries earned, once, so they keep it.
 */
const OLD_CALISTHENICS = {
  repFactor: {
    'push-ups': 1,
    'pull-ups': 2,
    'chin-ups': 2,
    dips: 1.5,
    'muscle-ups': 4,
    rows: 1.5,
    squats: 0.5,
    'pistol-squats': 2,
    lunges: 0.5,
    'handstand-push-ups': 3,
    'leg-raises': 1,
    circuit: 1,
  } as Record<string, number>,
  fields: ['movement', 'sets', 'bestSet', 'variation', 'addedKg', 'holdSec'],
  /** The focus a movement became. */
  focus: {
    'push-ups': 'push-ups',
    'pull-ups': 'pull-ups',
    'chin-ups': 'pull-ups',
    rows: 'pull-ups',
    dips: 'dips',
    'muscle-ups': 'muscle-up-work',
    'handstand-push-ups': 'handstand-work',
    'leg-raises': 'core',
    squats: 'legs',
    'pistol-squats': 'legs',
    lunges: 'legs',
    circuit: 'full-body',
  } as Record<string, string>,
}

/** Push-ups was widened into Calisthenics. */
const RENAMED: Record<string, { from: string; to: string; icon?: [from: string, to: string] }> = {
  calisthenics: { from: 'Push-ups', to: 'Calisthenics', icon: ['dumbbell', 'bodyweight'] },
}

export interface TrimReport {
  moved: { from: string; to: string; entries: number }[]
  archived: { name: string; entries: number }[]
  removed: string[]
  renamed: { from: string; to: string }[]
}

export const isEmptyReport = (r: TrimReport) =>
  !r.moved.length && !r.archived.length && !r.removed.length && !r.renamed.length

/** The tables the trim touches: from a Dexie upgrade transaction, or the live database. */
export interface TrimTables {
  skills: Table<Skill, string>
  entries: Table<Entry, string>
  habits: Table<Habit, string>
  quests: Table<Quest, string>
  prestiges: Table<PrestigeEvent, string>
  categories: Table<Category, string>
  rewards: Table<Reward, string>
  meta: Table<MetaRecord, MetaRecord['key']>
  settings: Table<SettingsRecord, 'settings'>
}

const live = <T extends { deletedAt: number | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null)

/** Points every reference to one skill at another (quests, habits, sub-skills). */
async function retarget(t: TrimTables, from: string, to: string | null, now: number) {
  const swap = (id: string) => (id === from ? to : id)
  for (const h of live(await t.habits.toArray()))
    if (h.skillId === from) await t.habits.put({ ...h, skillId: to, updatedAt: now })
  for (const s of live(await t.skills.toArray()))
    if (s.parentId === from) await t.skills.put({ ...s, parentId: to, updatedAt: now })
  if (to === null) return
  for (const q of live(await t.quests.toArray())) {
    const touches =
      q.skillIds.includes(from) ||
      ('skillId' in q.condition && q.condition.skillId === from) ||
      q.steps.some((s) => 'skillId' in s.condition && s.condition.skillId === from) ||
      (q.source.type === 'suggested' && q.source.skillId === from)
    if (!touches) continue
    await t.quests.put({
      ...q,
      skillIds: [...new Set(q.skillIds.map((id) => swap(id)!))],
      condition:
        'skillId' in q.condition
          ? { ...q.condition, skillId: swap(q.condition.skillId)! }
          : q.condition,
      steps: q.steps.map((s) =>
        'skillId' in s.condition
          ? { ...s, condition: { ...s.condition, skillId: swap(s.condition.skillId)! } }
          : s,
      ),
      source:
        q.source.type === 'suggested'
          ? { ...q.source, skillId: swap(q.source.skillId)! }
          : q.source,
      updatedAt: now,
    })
  }
}

/** The skill a merge goes into: an existing one from that definition, or a new one. */
async function mergeTarget(t: TrimTables, key: string, now: number): Promise<Skill> {
  const skills = live(await t.skills.toArray())
  const existing =
    skills.find((s) => s.definitionKey === key && !s.archived) ??
    skills.find((s) => s.definitionKey === key)
  if (existing) return existing
  const def = DEFINITION_BY_KEY.get(key)!
  const categories = live(await t.categories.toArray())
  const skill: Skill = {
    id: newId(),
    name: def.name,
    icon: def.icon,
    color: SKILL_COLORS[skills.length % SKILL_COLORS.length]!,
    categoryId: categories.find((c) => c.id === `category-${def.category}`)?.id ?? null,
    parentId: null,
    mode: def.legacyMode,
    unit: def.unit ?? '',
    xpPerUnit: def.xpPerUnit ?? 0,
    ...(def.sessionXp !== undefined && { sessionXp: def.sessionXp }),
    difficulty: def.difficulty ?? 'normal',
    rustEnabled: true,
    weights: def.weights,
    milestones: [],
    notes: '',
    archived: false,
    sortOrder: skills.length,
    definitionKey: def.key,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  await t.skills.add(skill)
  return skill
}

/**
 * Brings a database (or what a backup brought in) up to the current skill library:
 * - Skills linked by an old definition key get the current one.
 * - Entries lose the values of fields their definition dropped.
 * - Calisthenics entries from when it counted reps keep the XP they earned: it's stored on them
 *   (pricing "fixed"), their movement becomes the session's focus, and the rep detail goes.
 * - Strength Training's entries move to Gym, Woodworking's to DIY & Repairs (each created if
 *   missing). Moved entries are priced by their new skill, which prices time the same way, so
 *   they keep their XP. Quests, habits and sub-skills follow them.
 * - Any other retired skill with entries is archived, history intact.
 * - A retired skill with nothing logged is removed.
 * - Push-ups becomes Calisthenics, if it still has its original name.
 * - Records using a retired icon get the nearest icon still offered.
 * Running it twice changes nothing.
 */
export async function trimLibrary(
  t: TrimTables,
  now = Date.now(),
  /** Limit to these skills (a backup's), so a retired skill someone unarchived stays put. */
  only?: Set<string>,
): Promise<TrimReport> {
  const report: TrimReport = { moved: [], archived: [], removed: [], renamed: [] }
  const mine = (s: Skill) => !only || only.has(s.id)

  for (const skill of live(await t.skills.toArray())) {
    const key = skill.definitionKey
    if (key && RENAMED_KEYS[key])
      await t.skills.put({ ...skill, definitionKey: RENAMED_KEYS[key], updatedAt: now })
  }

  const keyOf = new Map(live(await t.skills.toArray()).map((s) => [s.id, s.definitionKey ?? '']))
  for (const e of live(await t.entries.toArray())) {
    const drop = DROPPED_FIELDS[keyOf.get(e.skillId) ?? '']?.filter(
      (k) => e.details && k in e.details,
    )
    if (!drop?.length) continue
    const details = Object.fromEntries(
      Object.entries(e.details!).filter(([k]) => !drop.includes(k)),
    )
    const { details: _, ...rest } = e
    await t.entries.put({
      ...rest,
      ...(Object.keys(details).length > 0 && { details }),
      updatedAt: now,
    })
  }

  const config = resolveConfig((await t.settings.get('settings'))?.value.xpOverrides)
  for (const skill of live(await t.skills.toArray())) {
    if (skill.definitionKey !== 'calisthenics') continue
    for (const e of live(await t.entries.toArray())) {
      if (e.skillId !== skill.id) continue
      const details = e.details ?? {}
      const repsEra =
        e.pricing === undefined ||
        (e.pricing === 'definition' &&
          (e.amount !== undefined || OLD_CALISTHENICS.fields.some((k) => k in details)))
      if (!repsEra) continue
      const movement = typeof details.movement === 'string' ? details.movement : 'push-ups'
      // Exactly what the engine worked out for it before: the old definition, or for entries
      // logged before definitions, the skill's tracking mode.
      const base =
        e.pricing === 'definition'
          ? Math.max(
              (e.amount ?? 0) * (OLD_CALISTHENICS.repFactor[movement] ?? 1) * skill.xpPerUnit,
              (e.minutes ?? 0) * config.timeRate,
            )
          : baseXp(skill, e, config)
      const effort = e.minutes ?? (config.timeRate > 0 ? base / config.timeRate : 0)
      const kept = Object.fromEntries(
        Object.entries(details).filter(([k]) => !OLD_CALISTHENICS.fields.includes(k)),
      )
      const focus = OLD_CALISTHENICS.focus[movement]
      const next = { ...kept, ...(focus && { focus }) }
      const { details: _, ...rest } = e
      await t.entries.put({
        ...rest,
        ...(Object.keys(next).length > 0 && { details: next }),
        pricing: 'fixed',
        base,
        effort,
        updatedAt: now,
      })
    }
    const options = { ...skill.config?.options }
    if (skill.mode !== 'time' || options.movement) {
      delete options.movement
      await t.skills.put({
        ...skill,
        mode: 'time',
        unit: '',
        xpPerUnit: 0,
        ...(skill.config && { config: { ...skill.config, options } }),
        updatedAt: now,
      })
    }
  }

  const entries = live(await t.entries.toArray())
  const prestiges = live(await t.prestiges.toArray())

  for (const skill of live(await t.skills.toArray())) {
    const key = skill.definitionKey ?? ''
    const retired = RETIRED_SKILLS[key]
    if (!retired || !mine(skill)) continue
    const logged = entries.filter((e) => e.skillId === skill.id)

    if (retired.mergeInto && logged.length) {
      const target = await mergeTarget(t, retired.mergeInto, now)
      for (const e of logged)
        await t.entries.put({ ...e, skillId: target.id, pricing: 'definition', updatedAt: now })
      await retarget(t, skill.id, target.id, now)
      // Prestige stars belong to the skill that earned them, so a prestiged skill is kept.
      if (prestiges.some((p) => p.skillId === skill.id))
        await t.skills.put({ ...skill, archived: true, updatedAt: now })
      else await t.skills.put({ ...skill, deletedAt: now, updatedAt: now })
      report.moved.push({ from: skill.name, to: target.name, entries: logged.length })
    } else if (logged.length || prestiges.some((p) => p.skillId === skill.id)) {
      if (skill.archived) continue
      await t.skills.put({ ...skill, archived: true, updatedAt: now })
      report.archived.push({ name: skill.name, entries: logged.length })
    } else {
      // Nothing logged: remove it, the way deleting a skill does (sub-skills move up a level).
      await retarget(t, skill.id, skill.parentId, now)
      await t.skills.put({ ...skill, deletedAt: now, updatedAt: now })
      report.removed.push(skill.name)
    }
  }

  for (const skill of live(await t.skills.toArray())) {
    const rename = RENAMED[skill.definitionKey ?? '']
    if (rename && skill.name === rename.from && mine(skill)) {
      const icon = rename.icon && skill.icon === rename.icon[0] ? rename.icon[1] : skill.icon
      await t.skills.put({ ...skill, name: rename.to, icon, updatedAt: now })
      report.renamed.push({ from: rename.from, to: rename.to })
    }
  }

  const reicon = async <T extends { icon: string; deletedAt: number | null; updatedAt: number }>(
    table: Table<T, string>,
  ) => {
    for (const row of live(await table.toArray())) {
      const next = RETIRED_ICONS[row.icon]
      if (next) await table.put({ ...row, icon: next, updatedAt: now })
    }
  }
  await reicon(t.skills)
  await reicon(t.habits)
  await reicon(t.categories)
  await reicon(t.rewards)

  if (!isEmptyReport(report)) {
    // Kept for the one-time notice on Today.
    await t.meta.put({ key: 'libraryTrim', value: { report, dismissed: false } })
  }
  return report
}
