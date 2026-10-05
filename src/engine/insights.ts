import { addDays, dayRange, daysBetween, startOfWeek, weekday, type DayKey } from './dates'
import { isDueOn, type HabitSchedule } from './habits'

/** One logged activity, already priced. */
export interface Activity {
  skillId: string
  dayKey: DayKey
  hour: number
  minutes: number
  xp: number
}

export interface Totals {
  xp: number
  minutes: number
  entries: number
}

const empty = (): Totals => ({ xp: 0, minutes: 0, entries: 0 })

function add(t: Totals, a: Activity) {
  t.xp += a.xp
  t.minutes += a.minutes
  t.entries++
}

export function totalsByDay(acts: readonly Activity[]): Map<DayKey, Totals> {
  const out = new Map<DayKey, Totals>()
  for (const a of acts) {
    if (!out.has(a.dayKey)) out.set(a.dayKey, empty())
    add(out.get(a.dayKey)!, a)
  }
  return out
}

export function totalsBy<K>(acts: readonly Activity[], key: (a: Activity) => K): Map<K, Totals> {
  const out = new Map<K, Totals>()
  for (const a of acts) {
    const k = key(a)
    if (!out.has(k)) out.set(k, empty())
    add(out.get(k)!, a)
  }
  return out
}

export interface PeriodSummary extends Totals {
  activeDays: number
}

/** Totals for an inclusive day range. */
export function periodSummary(acts: readonly Activity[], from: DayKey, to: DayKey): PeriodSummary {
  const t = empty()
  const days = new Set<DayKey>()
  for (const a of acts) {
    if (a.dayKey < from || a.dayKey > to) continue
    add(t, a)
    days.add(a.dayKey)
  }
  return { ...t, activeDays: days.size }
}

/**
 * Columns of 7 days for a calendar heatmap, oldest week first, ending with the week that
 * contains `today`. Days after today are included (as future cells) so every column is full.
 */
export function heatmapWeeks(today: DayKey, weeks: number, weekStartsOn: 0 | 1): DayKey[][] {
  const first = addDays(startOfWeek(today, weekStartsOn), -7 * (weeks - 1))
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)),
  )
}

/**
 * Upper bounds for four intensity bins over the non-zero values (quartiles), so a few huge days
 * don't wash every other day out. Returns [] when there's nothing to bin.
 */
export function intensityThresholds(values: readonly number[]): number[] {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b)
  if (!sorted.length) return []
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!
  return [q(0.25), q(0.5), q(0.75), sorted[sorted.length - 1]!]
}

/** 0 for nothing, 1–4 for the quartile bin a value falls in. */
export function intensityLevel(value: number, thresholds: readonly number[]): number {
  if (value <= 0 || !thresholds.length) return 0
  const i = thresholds.findIndex((t) => value <= t)
  return i === -1 ? 4 : i + 1
}

/** Totals per weekday, ordered from the start of the week. */
export function weekdayTotals(acts: readonly Activity[], weekStartsOn: 0 | 1): Totals[] {
  const out = Array.from({ length: 7 }, empty)
  for (const a of acts) add(out[(weekday(a.dayKey) - weekStartsOn + 7) % 7]!, a)
  return out
}

/** Totals per hour of the day, 0–23. */
export function hourTotals(acts: readonly Activity[]): Totals[] {
  const out = Array.from({ length: 24 }, empty)
  for (const a of acts) add(out[Math.min(23, Math.max(0, a.hour))]!, a)
  return out
}

/** How many check-offs a habit needed in a day range (only counting days since it started). */
export function habitDueCount(
  schedule: HabitSchedule,
  startDay: DayKey,
  from: DayKey,
  to: DayKey,
): number {
  const begin = startDay > from ? startDay : from
  if (begin > to) return 0
  if (schedule.type === 'perWeek') {
    // Pro-rate the weekly target over the part of the range the habit existed for.
    const days = daysBetween(begin, to) + 1
    return Math.round((schedule.times * Math.min(days, 7)) / 7)
  }
  return dayRange(begin, to).filter((d) => isDueOn(schedule, d)).length
}

export interface ReviewSkill {
  id: string
  lastActiveDay: DayKey | null
  createdDay: DayKey
}

export interface WeeklyReviewInput {
  weekStart: DayKey
  acts: readonly Activity[]
  levelUps: readonly { skillId: string; dayKey: DayKey }[]
  questsCompleted: readonly DayKey[]
  habits: readonly { schedule: HabitSchedule; startDay: DayKey; checks: ReadonlySet<DayKey> }[]
  skills: readonly ReviewSkill[]
}

export interface WeeklyReview {
  weekStart: DayKey
  weekEnd: DayKey
  summary: PeriodSummary
  previous: PeriodSummary
  /** The skill with the most XP this week. */
  topSkill: { id: string; xp: number; minutes: number } | null
  levelsGained: number
  questsCompleted: number
  /** Share of due habit check-offs done (null when no habits were due). */
  habitRate: number | null
  /** Skills that existed all week but haven't been practised for 14+ days by its end. */
  neglected: string[]
  bestDay: { dayKey: DayKey; xp: number } | null
}

export const NEGLECT_DAYS = 14

export function weeklyReview(input: WeeklyReviewInput): WeeklyReview {
  const { weekStart } = input
  const weekEnd = addDays(weekStart, 6)
  const inWeek = (d: DayKey) => d >= weekStart && d <= weekEnd
  const acts = input.acts.filter((a) => inWeek(a.dayKey))

  const bySkill = totalsBy(acts, (a) => a.skillId)
  let topSkill: WeeklyReview['topSkill'] = null
  for (const [id, t] of bySkill) {
    if (!topSkill || t.xp > topSkill.xp) topSkill = { id, xp: t.xp, minutes: t.minutes }
  }

  let bestDay: WeeklyReview['bestDay'] = null
  for (const [dayKey, t] of totalsByDay(acts)) {
    if (!bestDay || t.xp > bestDay.xp) bestDay = { dayKey, xp: t.xp }
  }

  let due = 0
  let done = 0
  for (const h of input.habits) {
    const n = habitDueCount(h.schedule, h.startDay, weekStart, weekEnd)
    due += n
    done += Math.min(n, [...h.checks].filter(inWeek).length)
  }

  return {
    weekStart,
    weekEnd,
    summary: periodSummary(input.acts, weekStart, weekEnd),
    previous: periodSummary(input.acts, addDays(weekStart, -7), addDays(weekStart, -1)),
    topSkill,
    levelsGained: input.levelUps.filter((l) => inWeek(l.dayKey)).length,
    questsCompleted: input.questsCompleted.filter(inWeek).length,
    habitRate: due ? done / due : null,
    neglected: input.skills
      .filter((s) => s.createdDay <= weekStart)
      .filter(
        (s) => s.lastActiveDay === null || daysBetween(s.lastActiveDay, weekEnd) >= NEGLECT_DAYS,
      )
      .map((s) => s.id),
    bestDay,
  }
}

/** "1 h 20 min" style durations for summaries. */
export function describeMinutes(minutes: number): string {
  const m = Math.round(minutes)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} h ${rest} min` : `${h} h`
}
