import { logicalDayKey, type DayKey } from '../engine'
import { getSettings } from './repositories'

/**
 * Today, as the app counts days: before the "day ends at" time (04:00 by default) it's still
 * yesterday. Every service asks this rather than reading the calendar date, so streaks, habits,
 * quests and charts agree. Stored day keys are never rewritten.
 */
export async function currentDay(now = Date.now()): Promise<DayKey> {
  return logicalDayKey(now, (await getSettings()).dayEndsAt)
}
