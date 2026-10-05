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
import { loadWorld } from './world'

const levelKey = (l: LevelUpEvent) => `${l.skillId}|${l.cycle}|${l.level}`

/** Level-ups present after a change that weren't there before (or the reverse, for deletes). */
function levelDiff(before: LevelUpEvent[], after: LevelUpEvent[]) {
  const was = new Set(before.map(levelKey))
  const now = new Set(after.map(levelKey))
  return {
    gained: after.filter((l) => !was.has(levelKey(l))),
    lost: before.filter((l) => !now.has(levelKey(l))),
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

export interface ChangeResult<T> {
  record: T
  xp: number
  gained: LevelUpEvent[]
  lost: LevelUpEvent[]
}

export async function logEntry(draft: LogDraft, now = Date.now()): Promise<ChangeResult<Entry>> {
  const skill = await skills.get(draft.skillId)
  if (!skill) throw new Error('Skill not found')
  const today = localDayKey(now)
  const dayKey = draft.dayKey ?? today
  const before = await loadWorld(today)

  const problems = validateEntry(
    { mode: skill.mode, dayKey, minutes: draft.minutes, amount: draft.amount },
    today,
    before.config,
  )
  if (problems.length) throw new EntryValidationError(problems)

  const data: NewRecord<Entry> = {
    skillId: skill.id,
    dayKey,
    loggedDayKey: today,
    hour: draft.hour ?? new Date(now).getHours(),
    difficulty: draft.difficulty ?? skill.difficulty,
    ...(draft.minutes !== undefined && { minutes: draft.minutes }),
    ...(draft.amount !== undefined && { amount: draft.amount }),
    ...(draft.note && { note: draft.note }),
    ...(draft.mood && { mood: draft.mood }),
  }
  const record = await entries.create(data, now)
  const after = await loadWorld(today)
  return {
    record,
    xp: after.progress.entryXp.get(record.id)?.total ?? 0,
    ...levelDiff(before.progress.levelUps, after.progress.levelUps),
  }
}

export async function deleteEntry(id: string, now = Date.now()) {
  const before = await loadWorld(localDayKey(now))
  await entries.remove(id, now)
  const after = await loadWorld(localDayKey(now))
  return levelDiff(before.progress.levelUps, after.progress.levelUps)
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
