import type { Table } from 'dexie'
import { SKILL_COLORS } from '../content/colors'
import { baseXp, logicalDayKey, questRewards, replay, resolveConfig } from '../engine'
import { DEFINITION_BY_KEY } from '../skills/registry'
import { entryFacts, habitBonuses } from './pricing'
import { newId } from './repository'
import type {
  Category,
  Entry,
  Habit,
  HabitCheck,
  MetaRecord,
  Photo,
  PrestigeEvent,
  Quest,
  QuestCompletion,
  Reward,
  SettingsRecord,
  Skill,
} from './types'

/**
 * Built-in skills taken out of the library. Their keys stay here for good, so data from before
 * (a database, or a backup imported later) is recognised and tidied the same way. Strength
 * Training and Woodworking fold into the skills that replaced them; the rest are deleted for
 * good, with everything logged to them.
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

/** Built-in skills that stand on their own. Running was once filed under Gym (by the demo). */
const STANDALONE = new Set(['running'])

/**
 * Takes skills that stand on their own out from under any parent skill. Nothing else changes:
 * their XP and time were already their own.
 */
export async function standAlone(
  t: Pick<TrimTables, 'skills'>,
  now = Date.now(),
  only?: Set<string>,
) {
  for (const s of live(await t.skills.toArray()))
    if (STANDALONE.has(s.definitionKey ?? '') && s.parentId && (!only || only.has(s.id)))
      await t.skills.put({ ...s, parentId: null, updatedAt: now })
}

/** Push-ups was widened into Calisthenics. */
const RENAMED: Record<string, { from: string; to: string; icon?: [from: string, to: string] }> = {
  calisthenics: { from: 'Push-ups', to: 'Calisthenics', icon: ['dumbbell', 'bodyweight'] },
}

export interface TrimReport {
  moved: { from: string; to: string; entries: number }[]
  /** Retired skills deleted for good, with how many entries and how much XP went with them. */
  deleted: { name: string; entries: number; xp: number }[]
  renamed: { from: string; to: string }[]
}

export const isEmptyReport = (r: TrimReport) =>
  !r.moved.length && !r.deleted.length && !r.renamed.length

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
  questCompletions: Table<QuestCompletion, string>
  habitChecks: Table<HabitCheck, string>
  photos: Table<Photo, string>
}

/** The trim's tables, by name: from an upgrade transaction (`tx.table`) or the database. */
export function trimTables(table: (name: string) => Table): TrimTables {
  const names = [
    'skills',
    'entries',
    'habits',
    'quests',
    'prestiges',
    'categories',
    'rewards',
    'meta',
    'settings',
    'questCompletions',
    'habitChecks',
    'photos',
  ] as const
  return Object.fromEntries(names.map((n) => [n, table(n)])) as unknown as TrimTables
}

const live = <T extends { deletedAt: number | null }>(rows: T[]) =>
  rows.filter((r) => r.deletedAt === null)

/** Points every reference to one skill at another (quests, habits, sub-skills). */
async function retarget(t: TrimTables, from: string, to: string, now: number) {
  const swap = (id: string) => (id === from ? to : id)
  for (const h of live(await t.habits.toArray()))
    if (h.skillId === from) await t.habits.put({ ...h, skillId: to, updatedAt: now })
  for (const s of live(await t.skills.toArray()))
    if (s.parentId === from) await t.skills.put({ ...s, parentId: to, updatedAt: now })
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

/**
 * Takes a skill that's being deleted out of everything that pointed at it, tombstones included:
 * habits keep going unlinked, sub-skills move up a level, and quests drop it (a quest that counted
 * its work becomes one you tick yourself).
 */
async function detach(t: TrimTables, skill: Skill, now: number) {
  for (const h of await t.habits.toArray())
    if (h.skillId === skill.id) await t.habits.put({ ...h, skillId: null, updatedAt: now })
  for (const s of await t.skills.toArray())
    if (s.parentId === skill.id)
      await t.skills.put({ ...s, parentId: skill.parentId, updatedAt: now })
  const manual = <C extends Quest['condition']>(c: C) =>
    'skillId' in c && c.skillId === skill.id ? { type: 'manual' as const } : c
  for (const q of await t.quests.toArray()) {
    const touches =
      q.skillIds.includes(skill.id) ||
      ('skillId' in q.condition && q.condition.skillId === skill.id) ||
      q.steps.some((s) => 'skillId' in s.condition && s.condition.skillId === skill.id) ||
      (q.source.type === 'suggested' && q.source.skillId === skill.id)
    if (!touches) continue
    await t.quests.put({
      ...q,
      skillIds: q.skillIds.filter((id) => id !== skill.id),
      condition: manual(q.condition),
      steps: q.steps.map((s) => ({ ...s, condition: manual(s.condition) })),
      source:
        q.source.type === 'suggested' && q.source.skillId === skill.id
          ? { type: 'user' }
          : q.source,
      updatedAt: now,
    })
  }
}

/** Deletes a skill for good: the record, every entry logged to it and their photos, its stars. */
async function purge(t: TrimTables, skillId: string) {
  const entries = (await t.entries.toArray()).filter((e) => e.skillId === skillId)
  const entryIds = new Set(entries.map((e) => e.id))
  await t.photos.bulkDelete(
    (await t.photos.toArray()).filter((p) => entryIds.has(p.entryId)).map((p) => p.id),
  )
  await t.entries.bulkDelete([...entryIds])
  await t.prestiges.bulkDelete(
    (await t.prestiges.toArray()).filter((p) => p.skillId === skillId).map((p) => p.id),
  )
  await t.skills.delete(skillId)
}

/** Every skill's XP as things stand, worked out the way the app does. */
async function xpBySkill(t: TrimTables, now: number): Promise<Map<string, number>> {
  const settings = (await t.settings.get('settings'))?.value
  const config = resolveConfig(settings?.xpOverrides)
  const skills = live(await t.skills.toArray())
  const { bonuses } = questRewards(
    await t.quests.toArray(),
    live(await t.questCompletions.toArray()),
  )
  const r = replay(
    skills,
    entryFacts(
      skills,
      live(await t.entries.toArray()),
      config,
      logicalDayKey(now, settings?.dayEndsAt),
    ),
    live(await t.prestiges.toArray()),
    config,
    [
      ...bonuses,
      ...habitBonuses(live(await t.habits.toArray()), live(await t.habitChecks.toArray())),
    ],
  )
  return new Map([...r.skills].map(([id, p]) => [id, p.totalXp]))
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
 * - Running stands on its own, not under Gym or any other skill.
 * - Entries lose the values of fields their definition dropped.
 * - Calisthenics entries from when it counted reps keep the XP they earned: it's stored on them
 *   (pricing "fixed"), their movement becomes the session's focus, and the rep detail goes.
 * - Strength Training's entries move to Gym, Woodworking's to DIY & Repairs (each created if
 *   missing). Moved entries are priced by their new skill, which prices time the same way, so
 *   they keep their XP. Quests, habits and sub-skills follow them.
 * - Every other retired skill is deleted for good, with its entries, their photos and its
 *   prestige stars, and nothing is left pointing at it. Character XP, levels, streaks and
 *   insights are worked out from what's left; achievements are checked again once the database
 *   is open (see recheckAchievements).
 * - Push-ups becomes Calisthenics, if it still has its original name.
 * Icons are never changed: every icon stays in the set, so each record keeps the one it has.
 * Running it twice changes nothing.
 */
export async function trimLibrary(
  t: TrimTables,
  now = Date.now(),
  /** Limit the retired-skill tidy-up to these skills: the ones a backup brought in. */
  only?: Set<string>,
): Promise<TrimReport> {
  const report: TrimReport = { moved: [], deleted: [], renamed: [] }
  const mine = (s: Skill) => !only || only.has(s.id)

  for (const skill of live(await t.skills.toArray())) {
    const key = skill.definitionKey
    if (key && RENAMED_KEYS[key])
      await t.skills.put({ ...skill, definitionKey: RENAMED_KEYS[key], updatedAt: now })
  }
  await standAlone(t, now, only)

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

  const retired = (await t.skills.toArray()).filter(
    (s) => RETIRED_SKILLS[s.definitionKey ?? ''] && mine(s),
  )
  // What each one had earned, for the notice, before anything goes.
  const xp = retired.length ? await xpBySkill(t, now) : new Map<string, number>()
  const entries = live(await t.entries.toArray())
  for (const skill of retired) {
    const { mergeInto } = RETIRED_SKILLS[skill.definitionKey!]!
    const logged = entries.filter((e) => e.skillId === skill.id)
    if (skill.deletedAt === null && mergeInto && logged.length) {
      const target = await mergeTarget(t, mergeInto, now)
      for (const e of logged)
        await t.entries.put({ ...e, skillId: target.id, pricing: 'definition', updatedAt: now })
      await retarget(t, skill.id, target.id, now)
      report.moved.push({ from: skill.name, to: target.name, entries: logged.length })
    } else if (skill.deletedAt === null) {
      report.deleted.push({
        name: skill.name,
        entries: logged.length,
        xp: Math.round(xp.get(skill.id) ?? 0),
      })
    }
    // Merged shells, skills an earlier trim archived or removed: all of it goes for good.
    await detach(t, skill, now)
    await purge(t, skill.id)
  }

  for (const skill of live(await t.skills.toArray())) {
    const rename = RENAMED[skill.definitionKey ?? '']
    if (rename && skill.name === rename.from && mine(skill)) {
      const icon = rename.icon && skill.icon === rename.icon[0] ? rename.icon[1] : skill.icon
      await t.skills.put({ ...skill, name: rename.to, icon, updatedAt: now })
      report.renamed.push({ from: rename.from, to: rename.to })
    }
  }

  // A whole database is brought up to date at once, so an older notice is out of date with it.
  if (!only) await t.meta.delete('libraryTrim')
  if (!isEmptyReport(report)) {
    // Kept for the one-time notice on Today.
    await t.meta.put({ key: 'libraryTrim', value: { report, dismissed: false } })
  }
  // Deleted history may have earned achievements: check them again once the database is open.
  if (report.deleted.some((d) => d.entries > 0 || d.xp > 0))
    await t.meta.put({ key: 'recheckAchievements', value: true })
  return report
}
