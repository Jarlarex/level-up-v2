/**
 * Day keys (`YYYY-MM-DD`) are captured in the device's local time when something is logged and
 * never re-derived. All arithmetic on them is done in UTC so DST changes and travel can't shift
 * history.
 */
export type DayKey = string

const DAY_MS = 86_400_000
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

export function isDayKey(value: string): boolean {
  if (!DAY_KEY_RE.test(value)) return false
  const ms = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(value)
}

/** Local calendar day for a timestamp, as the device sees it. */
export function localDayKey(at: Date | number = new Date()): DayKey {
  const d = typeof at === 'number' ? new Date(at) : at
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** "HH:MM" as minutes after midnight. */
export function clockMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

/**
 * The day an instant belongs to when the day ends at `dayEndsAt` rather than midnight: with
 * 04:00, a run logged at 00:30 still counts for the day before. Worked out from the local clock,
 * so it's right across daylight-saving changes.
 */
export function logicalDayKey(at: Date | number = new Date(), dayEndsAt = '00:00'): DayKey {
  const d = typeof at === 'number' ? new Date(at) : at
  const key = localDayKey(d)
  return d.getHours() * 60 + d.getMinutes() < clockMinutes(dayEndsAt) ? addDays(key, -1) : key
}

/** Minutes since the start of the logical day's date: 01:00 with a 04:00 end is 1,500 (25 h). */
export function minutesIntoDay(at: Date | number = new Date(), dayEndsAt = '00:00'): number {
  const d = typeof at === 'number' ? new Date(at) : at
  const m = d.getHours() * 60 + d.getMinutes()
  return m < clockMinutes(dayEndsAt) ? m + 1440 : m
}

function toUtcMs(key: DayKey): number {
  return Date.parse(`${key}T00:00:00Z`)
}

function fromUtcMs(ms: number): DayKey {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(key: DayKey, days: number): DayKey {
  return fromUtcMs(toUtcMs(key) + days * DAY_MS)
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function daysBetween(a: DayKey, b: DayKey): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS)
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(key: DayKey): number {
  return new Date(toUtcMs(key)).getUTCDay()
}

/** First day of the week containing `key`. `weekStartsOn` uses 0 = Sunday, 1 = Monday. */
export function startOfWeek(key: DayKey, weekStartsOn: 0 | 1 = 1): DayKey {
  const offset = (weekday(key) - weekStartsOn + 7) % 7
  return addDays(key, -offset)
}

/** Inclusive range of day keys. Empty when `to` is before `from`. */
export function dayRange(from: DayKey, to: DayKey): DayKey[] {
  const out: DayKey[] = []
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k)
  return out
}
