import { daysBetween, type DayKey } from '../engine'
import { habitChecks, habits } from './repositories'
import { commit, type ChangeDiff } from './services'
import type { Habit } from './types'
import { Snapshot, type Undoable } from './undo'
import { currentDay } from './today'
import type { World } from './world'

export type HabitDraft = Pick<
  Habit,
  'title' | 'icon' | 'color' | 'schedule' | 'skillId' | 'xp' | 'kind'
> &
  Partial<Pick<Habit, 'displayName' | 'timeCondition'>>

/** What lists show: the discreet name when there is one. */
export const habitLabel = (h: Pick<Habit, 'title' | 'displayName'>) =>
  h.displayName?.trim() || h.title

/** Habits still to tick today; what the installed icon's badge shows. */
export function habitsLeftToday(world: World): number {
  return world.habits.filter((h) => {
    if (h.archived) return false
    const s = world.habitStats.get(h.id)
    return !!s && s.dueToday && !s.doneToday
  }).length
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** Check-offs can be added or removed for today and the six days before. */
export const HABIT_EDIT_DAYS = 7

function validate(d: HabitDraft) {
  if (!d.title.trim()) throw new Error('Give the habit a name.')
  if (d.schedule.type === 'weekdays' && !d.schedule.days.length)
    throw new Error('Pick at least one day.')
  if (d.schedule.type === 'perWeek' && !(d.schedule.times >= 1 && d.schedule.times <= 7)) {
    throw new Error('Times a week must be between 1 and 7.')
  }
  if (d.xp < 0) throw new Error('XP can’t be negative.')
  if (d.timeCondition && !TIME.test(d.timeCondition.time))
    throw new Error('Use a 24-hour time like 07:00.')
}

function clean(d: HabitDraft): HabitDraft {
  return {
    ...d,
    title: d.title.trim(),
    displayName: d.displayName?.trim() || undefined,
    timeCondition: d.timeCondition ?? null,
  }
}

export async function createHabit(draft: HabitDraft, now = Date.now()): Promise<Habit> {
  validate(draft)
  const count = (await habits.all()).length
  return habits.create(
    {
      ...clean(draft),
      startDay: await currentDay(now),
      archived: false,
      sortOrder: count,
    },
    now,
  )
}

export async function updateHabit(
  id: string,
  draft: HabitDraft,
  now = Date.now(),
): Promise<ChangeDiff> {
  validate(draft)
  return (await commit(now, () => habits.update(id, clean(draft), now))).diff
}

/** Deleting a habit removes its check-offs, and the XP they paid; undo brings them back. */
export async function deleteHabit(id: string, now = Date.now()): Promise<ChangeDiff & Undoable> {
  const snapshot = new Snapshot()
  const { diff } = await commit(now, async () => {
    const checks = (await habitChecks.all()).filter((c) => c.habitId === id)
    await snapshot.keep('habits', [id])
    await snapshot.keep(
      'habitChecks',
      checks.map((c) => c.id),
    )
    for (const c of checks) await habitChecks.remove(c.id, now)
    await habits.remove(id, now)
  })
  return { ...diff, undo: () => snapshot.restore() }
}

export async function toggleHabit(
  habitId: string,
  dayKey: DayKey,
  now = Date.now(),
): Promise<ChangeDiff & { checked: boolean; xp: number }> {
  const age = daysBetween(dayKey, await currentDay(now))
  if (age < 0 || age >= HABIT_EDIT_DAYS) throw new Error('You can only change the last 7 days.')
  let checked = false
  let checkId: string | null = null
  const { diff, after } = await commit(now, async () => {
    const existing = (await habitChecks.all()).find(
      (c) => c.habitId === habitId && c.dayKey === dayKey,
    )
    if (existing) await habitChecks.remove(existing.id, now)
    else {
      checkId = (await habitChecks.create({ habitId, dayKey }, now)).id
      checked = true
    }
  })
  // XP the tick itself earned, for the toast (later days' streak bonuses can shift too).
  const xp = checkId ? (after.habitXp.byCheck.get(checkId) ?? 0) : 0
  return { ...diff, checked, xp }
}
