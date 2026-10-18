import { ACHIEVEMENTS } from '../content/achievements'
import {
  MAX_LEVEL,
  newlyUnlocked,
  type AchievementDef,
  dueCompletions,
  validateEntry,
  ENTRY_PROBLEM_TEXT,
  type DayKey,
  type EntryProblem,
  type LevelUpEvent,
} from '../engine'
import { slug } from '../skills/helpers'
import { definitionFor, splitValues, validateValues } from '../skills/registry'
import type { Values } from '../skills/types'
import { db } from './db'
import { Snapshot, type Undoable } from './undo'
import {
  achievementUnlocks,
  entries,
  photos,
  prestiges,
  questCompletions,
  skills,
} from './repositories'
import { newId, type NewRecord } from './repository'
import type { Entry, Quest, QuestCompletion, Skill } from './types'
import { loadWorld, type World } from './world'
import { currentDay } from './today'

const levelKey = (l: LevelUpEvent) => `${l.skillId}|${l.cycle}|${l.level}`

export interface ChangeDiff {
  /** Level-ups present after the change that weren't there before. */
  gained: LevelUpEvent[]
  /** Level-ups that disappeared (an edit or delete took a level back). */
  lost: LevelUpEvent[]
  characterBefore: number
  characterAfter: number
  /** Quests that automatic conditions completed as a result of this change. */
  completedQuests: Quest[]
  /** Achievements this change unlocked. */
  unlockedAchievements: AchievementDef[]
}

/**
 * Stores completions that automatic quest conditions have earned. They're stamped just after the
 * change that earned them, so the next epic step only counts entries logged after this one.
 */
async function syncQuests(now = Date.now(), world?: World): Promise<QuestCompletion[]> {
  const today = world?.today ?? (await currentDay(now))
  const w = world ?? (await loadWorld(today))
  const due = dueCompletions(
    w.quests.filter((q) => !q.archived),
    w.completions,
    w.entries,
    today,
    w.settings.weekStartsOn,
    now + 1,
    newId,
  )
  const stored: QuestCompletion[] = []
  for (const c of due) {
    stored.push(
      await questCompletions.create(
        { id: c.id, questId: c.questId, period: c.period, stepId: c.stepId, dayKey: c.dayKey },
        c.createdAt,
      ),
    )
  }
  return stored
}

/**
 * Stores achievements whose rules are now met and returns only the ones this call stored, so two
 * callers racing each other never both announce the same unlock. Unlocks are sticky: nothing
 * removes them. Achievement gold isn't counted in goldEarned, so one pass is enough.
 */
export async function syncAchievements(now = Date.now(), world?: World): Promise<AchievementDef[]> {
  const w = world ?? (await loadWorld(await currentDay(now)))
  const fresh = newlyUnlocked(ACHIEVEMENTS, w.achievementStats, new Set(w.unlocked.keys()))
  if (!fresh.length) return []
  return db().transaction('rw', db().achievementUnlocks, async () => {
    const stored = new Set((await achievementUnlocks.all()).map((u) => u.achievementId))
    const added = fresh.filter((a) => !stored.has(a.id))
    for (const a of added) await achievementUnlocks.create({ achievementId: a.id }, now + 2)
    return added
  })
}

/**
 * Takes back achievements whose rule is no longer met, once, after history was deleted for good
 * (the library trim asks for it). Unlocks are otherwise sticky; this only runs so that nothing
 * rests on deleted data. An equipped title that goes is unequipped. Returns what was taken back.
 */
export async function recheckAchievements(now = Date.now()): Promise<AchievementDef[]> {
  if (!(await db().meta.get('recheckAchievements'))) return []
  const w = await loadWorld(await currentDay(now))
  const unmet = ACHIEVEMENTS.filter(
    (a) => w.unlocked.has(a.id) && w.achievementStats[a.metric] < a.target,
  )
  const ids = new Set(unmet.map((a) => a.id))
  const d = db()
  await d.transaction('rw', d.achievementUnlocks, d.settings, d.meta, async () => {
    const gone = (await d.achievementUnlocks.toArray()).filter((u) => ids.has(u.achievementId))
    await d.achievementUnlocks.bulkDelete(gone.map((u) => u.id))
    const settings = await d.settings.get('settings')
    if (settings && ids.has(settings.value.profile.titleId ?? '')) {
      await d.settings.put({
        ...settings,
        value: { ...settings.value, profile: { ...settings.value.profile, titleId: null } },
        updatedAt: now,
      })
    }
    await d.meta.delete('recheckAchievements')
  })
  return unmet
}

/**
 * Every change goes through here: run it, store any quest completions it earned, then compare
 * the world before and after so the UI can celebrate (or warn about) what changed.
 */
export async function commit<T>(
  now: number,
  change: (before: World) => Promise<T>,
): Promise<{ result: T; after: World; diff: ChangeDiff }> {
  const today = await currentDay(now)
  const before = await loadWorld(today)
  const result = await change(before)
  // Every derivation replays the whole log, so one serves both syncs; the world is only
  // derived again after a sync that wrote something, since the next step must see it.
  let after = await loadWorld(today)
  const completed = await syncQuests(now, after)
  if (completed.length) after = await loadWorld(today)
  const unlockedAchievements = await syncAchievements(now, after)
  if (unlockedAchievements.length) after = await loadWorld(today)

  const was = new Set(before.progress.levelUps.map(levelKey))
  const isNow = new Set(after.progress.levelUps.map(levelKey))
  const finished = new Set(completed.filter((c) => c.stepId === null).map((c) => c.questId))
  return {
    result,
    after,
    diff: {
      gained: after.progress.levelUps.filter((l) => !was.has(levelKey(l))),
      lost: before.progress.levelUps.filter((l) => !isNow.has(levelKey(l))),
      characterBefore: before.character.level,
      characterAfter: after.character.level,
      completedQuests: after.quests.filter((q) => finished.has(q.id)),
      unlockedAchievements,
    },
  }
}

export class EntryValidationError extends Error {
  readonly problems: EntryProblem[]
  /** Everything wrong, in plain words, ready to show. */
  readonly messages: string[]

  constructor(problems: EntryProblem[], fieldProblems: string[] = []) {
    const messages = [...problems.map((p) => ENTRY_PROBLEM_TEXT[p]), ...fieldProblems]
    super(messages.join(' '))
    this.problems = problems
    this.messages = messages
  }
}

export interface LogDraft {
  skillId: string
  dayKey?: DayKey
  hour?: number
  minutes?: number
  amount?: number
  difficulty?: Entry['difficulty']
  note?: string
  mood?: Entry['mood']
  /**
   * The log form's values for the skill's definition. When given they replace minutes and
   * amount, the definition validates them, and the entry is priced by its definition.
   */
  values?: Values
}

export interface ChangeResult<T> extends ChangeDiff {
  record: T
  xp: number
}

function check(skill: Skill, draft: LogDraft, dayKey: DayKey, today: DayKey, world: World) {
  if (!draft.values) {
    const problems = validateEntry(
      { mode: skill.mode, dayKey, minutes: draft.minutes, amount: draft.amount },
      today,
      world.config,
    )
    if (problems.length) throw new EntryValidationError(problems)
    return
  }
  // The definition decides what's required; the engine still checks the date and that any
  // duration is positive and under the 12-hour cap.
  const stored = splitValues(draft.values)
  const problems = validateEntry(
    { mode: 'session', dayKey, minutes: stored.minutes },
    today,
    world.config,
  )
  const fieldProblems = validateValues(definitionFor(skill), draft.values).filter(
    (p) => !(problems.length && p.startsWith('Duration')),
  )
  if (problems.length || fieldProblems.length)
    throw new EntryValidationError(problems, fieldProblems)
}

/** Optional fields are left off the record entirely when empty. */
function optionalFields(draft: Omit<LogDraft, 'skillId'>) {
  const stored = draft.values ? splitValues(draft.values) : undefined
  return {
    minutes: stored ? stored.minutes : draft.minutes,
    amount: stored ? stored.amount : draft.amount,
    details: stored?.details,
    pricing: stored ? ('definition' as const) : undefined,
    // Re-priced by its definition now, so any stored XP goes.
    base: undefined,
    effort: undefined,
    note: draft.note?.trim() || undefined,
    mood: draft.mood,
  }
}

function stripUndefined<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export interface LogResult extends ChangeResult<Entry> {
  /** The skill's level and progress before and after, for the ring on the moment card. */
  ring: { before: SkillRing; after: SkillRing }
}

interface SkillRing {
  level: number
  progress: number
}

const ringOf = (w: World, skillId: string): SkillRing => {
  const l = w.progress.skills.get(skillId)?.level
  return { level: l?.level ?? 1, progress: l?.isMax ? 1 : (l?.progress ?? 0) }
}

export async function logEntry(draft: LogDraft, now = Date.now()): Promise<LogResult> {
  const skill = await skills.get(draft.skillId)
  if (!skill) throw new Error('Skill not found')
  const today = await currentDay(now)
  const dayKey = draft.dayKey ?? today
  let ringBefore: SkillRing = { level: 1, progress: 0 }

  const {
    result: record,
    after,
    diff,
  } = await commit(now, async (before) => {
    check(skill, draft, dayKey, today, before)
    ringBefore = ringOf(before, skill.id)
    const data = stripUndefined({
      skillId: skill.id,
      dayKey,
      loggedDayKey: today,
      hour: draft.hour ?? new Date(now).getHours(),
      difficulty: draft.difficulty ?? skill.difficulty,
      ...optionalFields(draft),
    }) satisfies NewRecord<Entry>
    return entries.create(data, now)
  })
  return {
    record,
    xp: after.progress.entryXp.get(record.id)?.total ?? 0,
    ring: { before: ringBefore, after: ringOf(after, skill.id) },
    ...diff,
  }
}

/**
 * Editing re-prices everything logged after the entry in that skill. The date is validated
 * against the day the entry was originally logged, so editing can't extend the backdating window.
 */
export async function updateEntry(
  id: string,
  draft: Omit<LogDraft, 'skillId'>,
  now = Date.now(),
): Promise<ChangeResult<Entry>> {
  const existing = await entries.get(id)
  if (!existing) throw new Error('Entry not found')
  const skill = await skills.get(existing.skillId)
  if (!skill) throw new Error('Skill not found')
  const dayKey = draft.dayKey ?? existing.dayKey

  const {
    result: record,
    after,
    diff,
  } = await commit(now, async (before) => {
    check(skill, { ...draft, skillId: skill.id }, dayKey, existing.loggedDayKey, before)
    // optionalFields sets every optional key, so cleared ones are dropped rather than kept.
    // An edit without values (an old-style form) leaves the entry's details and pricing alone.
    const next: Entry = stripUndefined({
      ...existing,
      dayKey,
      hour: draft.hour ?? existing.hour,
      difficulty: draft.difficulty ?? existing.difficulty,
      ...optionalFields(draft),
      ...(!draft.values && {
        details: existing.details,
        pricing: existing.pricing,
        base: existing.base,
        effort: existing.effort,
      }),
      updatedAt: now,
    })
    await entries.replace(next)
    return next
  })
  return { record, xp: after.progress.entryXp.get(id)?.total ?? 0, ...diff }
}

/** Deleting an entry takes its photo with it; undo brings both back. */
export async function deleteEntry(id: string, now = Date.now()): Promise<ChangeDiff & Undoable> {
  const snapshot = new Snapshot()
  const { diff } = await commit(now, async () => {
    const e = await entries.get(id)
    await snapshot.keep('entries', [id])
    if (e?.photoId) {
      await snapshot.keep('photos', [e.photoId])
      await photos.remove(e.photoId, now)
    }
    await entries.remove(id, now)
  })
  return { ...diff, undo: () => snapshot.restore() }
}

export type SkillDraft = Omit<NewRecord<Skill>, 'sortOrder' | 'archived' | 'milestones' | 'notes'> &
  Partial<Pick<Skill, 'milestones' | 'notes'>>

export async function createSkill(draft: SkillDraft, now = Date.now()): Promise<Skill> {
  const existing = await skills.all()
  return skills.create(
    {
      milestones: [],
      notes: '',
      ...draft,
      archived: false,
      sortOrder: existing.length,
    },
    now,
  )
}

export async function updateSkill(id: string, patch: Partial<SkillDraft>, now = Date.now()) {
  return skills.update(id, patch, now)
}

/**
 * Adds a tag typed in the log to one of a skill's option lists and returns its stored value.
 * A label already on the list, in any case, returns that entry rather than a duplicate; the
 * list starts from the definition's defaults the first time a skill adds its own.
 */
export async function addSkillOption(
  skillId: string,
  fieldKey: string,
  label: string,
  now = Date.now(),
): Promise<string> {
  const skill = await skills.get(skillId)
  if (!skill) throw new Error('Skill not found')
  const name = label.trim()
  if (!name) throw new Error('Give the tag a name.')
  const field = definitionFor(skill).fields.find((f) => f.key === fieldKey)
  const current =
    skill.config?.options?.[fieldKey] ?? (field && 'options' in field ? field.options : [])
  const existing = current.find((o) => o.label.toLowerCase() === name.toLowerCase())
  if (existing) return existing.value
  const base = slug(name) || 'tag'
  let value = base
  for (let n = 2; current.some((o) => o.value === value); n++) value = `${base}-${n}`
  await skills.update(
    skillId,
    {
      config: {
        ...skill.config,
        options: { ...skill.config?.options, [fieldKey]: [...current, { value, label: name }] },
      },
    },
    now,
  )
  return value
}

/** Deleting a skill tombstones it and its entries; Undo brings them back. */
export async function deleteSkill(id: string, now = Date.now()): Promise<Undoable> {
  const snapshot = new Snapshot()
  const skill = await skills.get(id)
  if (skill) {
    const logged = (await entries.all()).filter((e) => e.skillId === id)
    await snapshot.keep('skills', [id])
    await snapshot.keep(
      'entries',
      logged.map((e) => e.id),
    )
    for (const e of logged) await entries.remove(e.id, now)
    await skills.remove(id, now)
  }
  return { undo: () => snapshot.restore() }
}

export async function prestigeSkill(skillId: string, now = Date.now()): Promise<ChangeDiff> {
  return (
    await commit(now, async (before) => {
      const p = before.progress.skills.get(skillId)
      if (!p || p.level.level < MAX_LEVEL) throw new Error('Only a level 99 skill can prestige')
      await prestiges.create({ skillId }, now)
    })
  ).diff
}
