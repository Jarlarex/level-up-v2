import {
  describeMinutes,
  logicalDayKey,
  startOfWeek,
  addDays,
  weeklyReview,
  type Activity,
  type DayKey,
  type WeeklyReview,
} from '../engine'
import { db } from './db'
import { journal } from './repositories'
import type { Entry, Habit, Quest, Skill } from './types'
import type { World } from './world'
import { LOCALE } from '../lib/locale'

/** Every logged entry with the XP the replay gave it. */
export function activities(world: World): Activity[] {
  return world.entries.map((e) => ({
    skillId: e.skillId,
    dayKey: e.dayKey,
    hour: e.hour,
    minutes: e.minutes ?? 0,
    xp: world.progress.entryXp.get(e.id)?.total ?? 0,
  }))
}

export function reviewFor(world: World, weekStart: DayKey): WeeklyReview {
  const checksByHabit = new Map<string, Set<DayKey>>()
  for (const c of world.checks) {
    if (!checksByHabit.has(c.habitId)) checksByHabit.set(c.habitId, new Set())
    checksByHabit.get(c.habitId)!.add(c.dayKey)
  }
  return weeklyReview({
    weekStart,
    acts: activities(world),
    levelUps: world.progress.levelUps,
    questsCompleted: world.completions.filter((c) => c.stepId === null).map((c) => c.dayKey),
    habits: world.habits.map((h) => ({
      schedule: h.schedule,
      startDay: h.startDay,
      checks: checksByHabit.get(h.id) ?? new Set(),
    })),
    skills: world.skills.map((s) => ({
      id: s.id,
      lastActiveDay: world.progress.skills.get(s.id)?.lastActiveDay ?? null,
      createdDay: logicalDayKey(s.createdAt, world.settings.dayEndsAt),
    })),
  })
}

/** The week before the current one: what the Monday review covers. */
export function lastWeekStart(world: World): DayKey {
  return addDays(startOfWeek(world.today, world.settings.weekStartsOn), -7)
}

export interface JournalDay {
  dayKey: DayKey
  entries: { entry: Entry; skill: Skill | undefined; xp: number }[]
  levelUps: { skill: Skill; level: number }[]
  quests: Quest[]
  habits: Habit[]
  xp: number
  minutes: number
  /** One plain sentence about the day, written from the log. */
  summary: string
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** Days that had any activity, newest first. */
export function journalDays(world: World): JournalDay[] {
  const skills = new Map(world.skills.map((s) => [s.id, s]))
  const quests = new Map(world.allQuests.map((q) => [q.id, q]))
  const habits = new Map(world.habits.map((h) => [h.id, h]))
  const days = new Map<DayKey, JournalDay>()
  const day = (dayKey: DayKey) => {
    let d = days.get(dayKey)
    if (!d) {
      d = {
        dayKey,
        entries: [],
        levelUps: [],
        quests: [],
        habits: [],
        xp: 0,
        minutes: 0,
        summary: '',
      }
      days.set(dayKey, d)
    }
    return d
  }

  for (const e of world.entries) {
    const xp = world.progress.entryXp.get(e.id)?.total ?? 0
    const d = day(e.dayKey)
    d.entries.push({ entry: e, skill: skills.get(e.skillId), xp })
    d.xp += xp
    d.minutes += e.minutes ?? 0
  }
  // Only the highest level per skill per day is worth a line.
  for (const l of world.progress.levelUps) {
    const s = skills.get(l.skillId)
    if (!s) continue
    const d = day(l.dayKey)
    const prev = d.levelUps.find((x) => x.skill.id === s.id)
    if (prev) prev.level = Math.max(prev.level, l.level)
    else d.levelUps.push({ skill: s, level: l.level })
  }
  for (const c of world.completions) {
    const q = quests.get(c.questId)
    if (q && c.stepId === null) day(c.dayKey).quests.push(q)
  }
  for (const c of world.checks) {
    const h = habits.get(c.habitId)
    if (h) day(c.dayKey).habits.push(h)
  }

  for (const d of days.values()) {
    d.entries.sort((a, b) => a.entry.hour - b.entry.hour || a.entry.createdAt - b.entry.createdAt)
    const names = [...new Set(d.entries.map((e) => e.skill?.name).filter((n): n is string => !!n))]
    const parts: string[] = []
    if (names.length) {
      parts.push(
        d.minutes > 0
          ? `${describeMinutes(d.minutes)} on ${listNames(names)}`
          : `Logged ${listNames(names)}`,
      )
      parts.push(`${Math.round(d.xp).toLocaleString(LOCALE)} XP`)
    }
    for (const l of d.levelUps) parts.push(`${l.skill.name} reached level ${l.level}`)
    if (d.quests.length)
      parts.push(`${d.quests.length} ${d.quests.length === 1 ? 'quest' : 'quests'} done`)
    if (d.habits.length)
      parts.push(`${d.habits.length} ${d.habits.length === 1 ? 'habit' : 'habits'} kept`)
    d.summary = parts.join(' · ')
  }

  return [...days.values()].sort((a, b) => b.dayKey.localeCompare(a.dayKey))
}

const noteId = (dayKey: DayKey) => `journal-${dayKey}`

/** Saves (or clears) the free-text note for a day. */
export async function setJournalNote(dayKey: DayKey, text: string, now = Date.now()) {
  const id = noteId(dayKey)
  const trimmed = text.trim()
  const existing = await db().journal.get(id)
  if (!trimmed) {
    if (existing && existing.deletedAt === null) await journal.remove(id, now)
    return
  }
  if (existing)
    await journal.replace({ ...existing, text: trimmed, updatedAt: now, deletedAt: null })
  else await journal.create({ id, dayKey, text: trimmed }, now)
}
