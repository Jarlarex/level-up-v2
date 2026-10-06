import {
  addDays,
  clockMinutes,
  habitPrompts,
  minutesIntoDay,
  type DayKey,
  type HabitPrompt,
} from '../engine'
import type { World } from './world'

/** Today's due check-ins for timed habits, as of `now`. */
export function currentHabitPrompts(world: World, now: Date): HabitPrompt[] {
  const checked = new Map<string, Set<DayKey>>()
  for (const c of world.checks) {
    if (!checked.has(c.habitId)) checked.set(c.habitId, new Set())
    checked.get(c.habitId)!.add(c.dayKey)
  }
  return habitPrompts(
    world.habits.filter((h) => !h.archived),
    checked,
    world.today,
    minutesIntoDay(now, world.settings.dayEndsAt),
    7 * 60,
    clockMinutes(world.settings.dayEndsAt),
  )
}

export const promptKey = (p: Pick<HabitPrompt, 'habitId' | 'dayKey'>) => `${p.habitId}|${p.dayKey}`

const DISMISSED = 'level-up-habit-prompts-dismissed'

/**
 * Check-ins answered "not today" on this device. A per-device convenience, so it lives in
 * localStorage; anything older than a week is dropped, since it can't be asked again anyway.
 */
export function readDismissed(today: DayKey): Set<string> {
  try {
    const keys = JSON.parse(localStorage.getItem(DISMISSED) ?? '[]') as string[]
    const oldest = addDays(today, -7)
    return new Set(keys.filter((k) => (k.split('|')[1] ?? '') >= oldest))
  } catch {
    return new Set()
  }
}

export function writeDismissed(keys: Set<string>) {
  try {
    localStorage.setItem(DISMISSED, JSON.stringify([...keys]))
  } catch {
    // Without storage the question may come back next time; that's acceptable.
  }
}
