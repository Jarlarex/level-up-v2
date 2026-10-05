import { daysBetween, localDayKey, type DayKey } from '../engine'
import { habitChecks, habits } from './repositories'
import { commit, type ChangeDiff } from './services'
import type { Habit } from './types'

export type HabitDraft = Pick<Habit, 'title' | 'icon' | 'color' | 'schedule' | 'skillId' | 'xp'>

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
}

export async function createHabit(draft: HabitDraft, now = Date.now()): Promise<Habit> {
  validate(draft)
  const count = (await habits.all()).length
  return habits.create(
    {
      ...draft,
      title: draft.title.trim(),
      startDay: localDayKey(now),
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
  return (await commit(now, () => habits.update(id, { ...draft, title: draft.title.trim() }, now)))
    .diff
}

/** Deleting a habit removes its check-offs, and the XP they paid, like deleting a skill. */
export async function deleteHabit(id: string, now = Date.now()): Promise<ChangeDiff> {
  return (
    await commit(now, async () => {
      for (const c of (await habitChecks.all()).filter((c) => c.habitId === id)) {
        await habitChecks.remove(c.id, now)
      }
      await habits.remove(id, now)
    })
  ).diff
}

export async function toggleHabit(
  habitId: string,
  dayKey: DayKey,
  now = Date.now(),
): Promise<ChangeDiff & { checked: boolean }> {
  const age = daysBetween(dayKey, localDayKey(now))
  if (age < 0 || age >= HABIT_EDIT_DAYS) throw new Error('You can only change the last 7 days.')
  let checked = false
  const { diff } = await commit(now, async () => {
    const existing = (await habitChecks.all()).find(
      (c) => c.habitId === habitId && c.dayKey === dayKey,
    )
    if (existing) await habitChecks.remove(existing.id, now)
    else {
      await habitChecks.create({ habitId, dayKey }, now)
      checked = true
    }
  })
  return { ...diff, checked }
}
