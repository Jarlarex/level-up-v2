import {
  MAX_LEVEL,
  localDayKey,
  validateEntry,
  type DayKey,
  type EntryProblem,
  type LevelUpEvent,
} from '../engine'
import { entries, prestiges, skills } from './repositories'
import type { NewRecord } from './repository'
import type { Entry, Skill } from './types'
import { loadWorld, type World } from './world'

const levelKey = (l: LevelUpEvent) => `${l.skillId}|${l.cycle}|${l.level}`

export interface ChangeDiff {
  /** Level-ups present after the change that weren't there before. */
  gained: LevelUpEvent[]
  /** Level-ups that disappeared (an edit or delete took a level back). */
  lost: LevelUpEvent[]
  characterBefore: number
  characterAfter: number
}

function diff(before: World, after: World): ChangeDiff {
  const was = new Set(before.progress.levelUps.map(levelKey))
  const now = new Set(after.progress.levelUps.map(levelKey))
  return {
    gained: after.progress.levelUps.filter((l) => !was.has(levelKey(l))),
    lost: before.progress.levelUps.filter((l) => !now.has(levelKey(l))),
    characterBefore: before.character.level,
    characterAfter: after.character.level,
  }
}

export class EntryValidationError extends Error {
  readonly problems: EntryProblem[]

  constructor(problems: EntryProblem[]) {
    super(problems.join(', '))
    this.problems = problems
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
}

export interface ChangeResult<T> extends ChangeDiff {
  record: T
  xp: number
}

function check(skill: Skill, draft: LogDraft, dayKey: DayKey, today: DayKey, world: World) {
  const problems = validateEntry(
    { mode: skill.mode, dayKey, minutes: draft.minutes, amount: draft.amount },
    today,
    world.config,
  )
  if (problems.length) throw new EntryValidationError(problems)
}

/** Optional fields are left off the record entirely when empty. */
function optionalFields(draft: Omit<LogDraft, 'skillId'>) {
  return {
    minutes: draft.minutes,
    amount: draft.amount,
    note: draft.note?.trim() || undefined,
    mood: draft.mood,
  }
}

function stripUndefined<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export async function logEntry(draft: LogDraft, now = Date.now()): Promise<ChangeResult<Entry>> {
  const skill = await skills.get(draft.skillId)
  if (!skill) throw new Error('Skill not found')
  const today = localDayKey(now)
  const dayKey = draft.dayKey ?? today
  const before = await loadWorld(today)
  check(skill, draft, dayKey, today, before)

  const data = stripUndefined({
    skillId: skill.id,
    dayKey,
    loggedDayKey: today,
    hour: draft.hour ?? new Date(now).getHours(),
    difficulty: draft.difficulty ?? skill.difficulty,
    ...optionalFields(draft),
  }) satisfies NewRecord<Entry>
  const record = await entries.create(data, now)
  const after = await loadWorld(today)
  return { record, xp: after.progress.entryXp.get(record.id)?.total ?? 0, ...diff(before, after) }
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
  const today = localDayKey(now)
  const dayKey = draft.dayKey ?? existing.dayKey
  const before = await loadWorld(today)
  check(skill, { ...draft, skillId: skill.id }, dayKey, existing.loggedDayKey, before)

  // optionalFields sets all four optional keys, so cleared ones are dropped rather than kept.
  const next: Entry = stripUndefined({
    ...existing,
    dayKey,
    hour: draft.hour ?? existing.hour,
    difficulty: draft.difficulty ?? existing.difficulty,
    ...optionalFields(draft),
    updatedAt: now,
  })
  await entries.replace(next)
  const after = await loadWorld(today)
  return { record: next, xp: after.progress.entryXp.get(id)?.total ?? 0, ...diff(before, after) }
}

export async function deleteEntry(id: string, now = Date.now()): Promise<ChangeDiff> {
  const before = await loadWorld(localDayKey(now))
  await entries.remove(id, now)
  return diff(before, await loadWorld(localDayKey(now)))
}

export type SkillDraft = Omit<NewRecord<Skill>, 'sortOrder' | 'archived' | 'milestones' | 'notes'> &
  Partial<Pick<Skill, 'milestones' | 'notes'>>

export async function createSkill(draft: SkillDraft, now = Date.now()): Promise<Skill> {
  const existing = await skills.all()
  if (draft.parentId && !existing.some((s) => s.id === draft.parentId)) {
    throw new Error('Parent skill not found')
  }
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

/** True if making `parentId` the parent of `skillId` would create a loop. */
export function wouldCreateCycle(all: Skill[], skillId: string, parentId: string | null) {
  const byId = new Map(all.map((s) => [s.id, s]))
  for (let cur = parentId; cur; cur = byId.get(cur)?.parentId ?? null) {
    if (cur === skillId) return true
  }
  return false
}

export async function updateSkill(id: string, patch: Partial<SkillDraft>, now = Date.now()) {
  if (patch.parentId !== undefined && wouldCreateCycle(await skills.all(), id, patch.parentId)) {
    throw new Error("A skill can't be its own ancestor")
  }
  return skills.update(id, patch, now)
}

/** Deleting a skill re-parents its children to its own parent and tombstones its entries. */
export async function deleteSkill(id: string, now = Date.now()) {
  const skill = await skills.get(id)
  if (!skill) return
  for (const child of (await skills.all()).filter((s) => s.parentId === id)) {
    await skills.update(child.id, { parentId: skill.parentId }, now)
  }
  for (const e of (await entries.all()).filter((e) => e.skillId === id)) {
    await entries.remove(e.id, now)
  }
  await skills.remove(id, now)
}

export async function prestigeSkill(skillId: string, now = Date.now()) {
  const world = await loadWorld(localDayKey(now))
  const p = world.progress.skills.get(skillId)
  if (!p || p.level.level < MAX_LEVEL) throw new Error('Only a level 99 skill can prestige')
  return prestiges.create({ skillId }, now)
}
