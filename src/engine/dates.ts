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
