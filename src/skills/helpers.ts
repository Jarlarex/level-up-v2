import { addDays, startOfWeek, type DayKey } from '../engine'
import { formatClock } from '../lib/format'
import type {
  ExerciseLog,
  FieldDef,
  FieldValue,
  LoggedEntry,
  MilestoneDef,
  Option,
  SkillContext,
  SkillDefinition,
  StatDef,
  Values,
} from './types'

/** All app copy uses Irish English: 24-hour times, day-month dates, Monday weeks. */
export { LOCALE } from '../lib/locale'
import { LOCALE } from '../lib/locale'

// ── Field builders ──────────────────────────────────────────────────────────────────────────

type Extra<T extends FieldDef['type']> = Omit<
  Extract<FieldDef, { type: T }>,
  'type' | 'key' | 'label'
>

/** A stored value for a label: "Self-development" → "self-development". */
export const slug = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const opts = (...labels: string[]): Option[] =>
  labels.map((label) => ({
    value: slug(label),
    label,
  }))

export const f = {
  duration: (extra: Extra<'duration'> = {}): FieldDef => ({
    key: 'minutes',
    label: 'Duration',
    type: 'duration',
    presets: [15, 30, 45, 60, 90],
    // A required duration starts at half an hour, so a first log is one tap.
    ...(extra.required && { default: 30 }),
    ...extra,
  }),
  amount: (label: string, unit: string, extra: Extra<'number'> = {}): FieldDef => ({
    key: 'amount',
    label,
    type: 'number',
    unit,
    min: 0,
    ...extra,
  }),
  number: (key: string, label: string, extra: Extra<'number'> = {}): FieldDef => ({
    key,
    label,
    type: 'number',
    min: 0,
    step: 1,
    ...extra,
  }),
  select: (
    key: string,
    label: string,
    options: Option[],
    extra: Partial<Extra<'select'>> = {},
  ): FieldDef => ({
    key,
    label,
    type: 'select',
    options,
    ...extra,
  }),
  multi: (
    key: string,
    label: string,
    options: Option[],
    extra: Partial<Extra<'multiselect'>> = {},
  ): FieldDef => ({
    key,
    label,
    type: 'multiselect',
    options,
    prefill: false,
    ...extra,
  }),
  rating: (key: string, label: string, extra: Extra<'rating'> = {}): FieldDef => ({
    key,
    label,
    type: 'rating',
    max: 5,
    prefill: false,
    ...extra,
  }),
  text: (key: string, label: string, extra: Extra<'text'> = {}): FieldDef => ({
    key,
    label,
    type: 'text',
    suggest: true,
    ...extra,
  }),
  toggle: (key: string, label: string, extra: Extra<'toggle'> = {}): FieldDef => ({
    key,
    label,
    type: 'toggle',
    prefill: false,
    ...extra,
  }),
  time: (key: string, label: string, extra: Extra<'time'> = {}): FieldDef => ({
    key,
    label,
    type: 'time',
    ...extra,
  }),
}

// ── Reading values ──────────────────────────────────────────────────────────────────────────

export const num = (v: Values, key: string): number | undefined => {
  const x = v[key]
  return typeof x === 'number' && Number.isFinite(x) ? x : undefined
}
export const str = (v: Values, key: string): string | undefined => {
  const x = v[key]
  return typeof x === 'string' && x.trim() ? x.trim() : undefined
}
export const bool = (v: Values, key: string): boolean => v[key] === true
/** A tag field's values: an array, or the single string older logs stored for the same field. */
export const tags = (v: Values, key: string): string[] => {
  const x = v[key]
  if (Array.isArray(x)) return (x as unknown[]).filter((t): t is string => typeof t === 'string')
  return typeof x === 'string' && x ? [x] : []
}
export const exercises = (v: Values, key = 'exercises'): ExerciseLog[] =>
  Array.isArray(v[key]) ? (v[key] as ExerciseLog[]).filter((e) => e && Array.isArray(e.sets)) : []

/** The label for a select value, using the skill's edited option list when there is one. */
export function optionLabel(
  field: FieldDef,
  value: string | undefined,
  ctx?: SkillContext,
): string | undefined {
  if (!value) return undefined
  const options = 'options' in field ? (ctx?.config.options?.[field.key] ?? field.options) : []
  return options.find((o) => o.value === value)?.label ?? value
}

// ── XP helpers ──────────────────────────────────────────────────────────────────────────────

/** Time-based XP: the global XP a minute times an optional intensity factor. */
export const timeXp = (v: Values, ctx: SkillContext, factor = 1) =>
  (num(v, 'minutes') ?? 0) * ctx.timeRate * factor

/** Effort minutes: the logged duration, or an estimate when there isn't one. */
export const effortOf = (v: Values, fallbackMinutes: number) => num(v, 'minutes') ?? fallbackMinutes

/**
 * A session skill's XP: the skill's own session XP (so a user's tuning still counts), or time
 * when a duration was logged. With no duration, effort is estimated from the session XP.
 */
export function sessionXp(v: Values, ctx: SkillContext, fallback = 50) {
  const flat = ctx.sessionXp ?? fallback
  const minutes = num(v, 'minutes')
  return minutes !== undefined
    ? { base: minutes * ctx.timeRate, effort: minutes }
    : { base: flat, effort: flat / ctx.timeRate }
}

// ── Stats ───────────────────────────────────────────────────────────────────────────────────

export const sum = (entries: LoggedEntry[], read: (e: LoggedEntry) => number | undefined) =>
  entries.reduce((s, e) => s + (read(e) ?? 0), 0)
export const max = (entries: LoggedEntry[], read: (e: LoggedEntry) => number | undefined) => {
  let best: number | undefined
  for (const e of entries) {
    const x = read(e)
    if (x !== undefined && (best === undefined || x > best)) best = x
  }
  return best
}
export const minutesOf = (e: LoggedEntry) => num(e.values, 'minutes')
export const amountOf = (e: LoggedEntry) => num(e.values, 'amount')

/** Consecutive days, ending today or yesterday, with at least one entry. */
export function dayStreak(entries: LoggedEntry[], today: DayKey): number {
  const days = new Set(entries.map((e) => e.dayKey))
  let cursor = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(cursor)) {
    n++
    cursor = addDays(cursor, -1)
  }
  return n
}

/** The most common value of a field, as its label. */
export function mostCommon(
  entries: LoggedEntry[],
  field: FieldDef,
  ctx: SkillContext,
): string | null {
  const counts = new Map<string, number>()
  for (const e of entries) {
    const raw = e.values[field.key]
    const values = Array.isArray(raw) ? (raw as string[]) : typeof raw === 'string' ? [raw] : []
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  let best: string | null = null
  let n = 0
  for (const [k, c] of counts) if (c > n) [best, n] = [k, c]
  return best ? (optionLabel(field, best, ctx) ?? best) : null
}

export const thisWeek = (entries: LoggedEntry[], today: DayKey) => {
  const start = startOfWeek(today, 1)
  return entries.filter((e) => e.dayKey >= start && e.dayKey <= today)
}
export const withinDays = (entries: LoggedEntry[], today: DayKey, days: number) => {
  const from = addDays(today, -(days - 1))
  return entries.filter((e) => e.dayKey >= from)
}
export const thisMonth = (entries: LoggedEntry[], today: DayKey) =>
  entries.filter((e) => e.dayKey.slice(0, 7) === today.slice(0, 7))

// ── Formatting (metric, Irish English) ──────────────────────────────────────────────────────

const nf = (digits = 0) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits })
export const fmt = {
  n: (x: number, digits = 0) => nf(digits).format(x),
  /** "45 min", "1 h", "1 h 15 min"; from 10 hours, "12.5 h". */
  hours: (minutes: number) => {
    const m = Math.round(minutes)
    if (m < 60) return `${m} min`
    if (m >= 600) return `${nf(1).format(m / 60)} h`
    const h = Math.floor(m / 60)
    return m % 60 ? `${h} h ${m % 60} min` : `${h} h`
  },
  /** Minutes with a fraction as "45:12" or "1:02:30", for durations kept to the second. */
  clock: (minutes: number) => formatClock(Math.round(minutes * 60) * 1000),
  km: (x: number) => `${nf(x < 10 ? 2 : 1).format(x)} km`,
  m: (x: number) => `${nf().format(x)} m`,
  kg: (x: number) => `${nf(1).format(x)} kg`,
  /** Minutes per km as m:ss. */
  pace: (minPerUnit: number, unit = 'km') => {
    const total = Math.round(minPerUnit * 60)
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /${unit}`
  },
  /** Euro amounts: "€39.50". */
  eur: (x: number) =>
    new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR' }).format(x),
  pct: (x: number) => `${Math.round(x * 100)}%`,
  /** A day as "5 Oct". */
  day: (d: DayKey) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }),
  time: (minutesOfDay: number) => {
    const m = ((Math.round(minutesOfDay) % 1440) + 1440) % 1440
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  },
}

/** "HH:MM" to minutes after midnight. */
export const clock = (hhmm: string | undefined): number | undefined => {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return undefined
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))
}

/** Joins the non-empty parts of a summary line. */
export const line = (...parts: unknown[]) =>
  parts.filter((p): p is string => typeof p === 'string' && p.length > 0).join(' · ')

/** A field's label with its unit, unless the label already names it ("Pages", not "Pages (pages)"). */
export const fieldLabel = (label: string, unit?: string): string =>
  unit && unit.toLowerCase() !== label.toLowerCase() ? `${label} (${unit})` : label

/** True when a field has been filled in: not blank, not an unticked toggle, not an empty list. */
export const hasValue = (v: FieldValue): boolean =>
  v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && v.length === 0)

/**
 * The stats a page shows, in definition order: one that names an optional `field` waits until
 * that field has been logged at least once, so a page never opens with a row of zeros.
 */
export function visibleStats(
  def: Pick<SkillDefinition, 'stats'>,
  history: LoggedEntry[],
): StatDef[] {
  const logged = (keys: string | string[]) =>
    history.some((e) => [keys].flat().some((k) => hasValue(e.values[k])))
  return def.stats.filter((s) => !s.field || logged(s.field))
}

// ── Common stats, charts and milestones ─────────────────────────────────────────────────────

export const common = {
  sessions: (label = 'Sessions'): StatDef => ({
    key: 'sessions',
    label,
    compute: (es) => fmt.n(es.length),
  }),
  time: (label = 'Total time'): StatDef => ({
    key: 'time',
    label,
    compute: (es) => {
      const m = sum(es, minutesOf)
      return m ? fmt.hours(m) : null
    },
  }),
  longest: (label = 'Longest session'): StatDef => ({
    key: 'longest',
    label,
    compute: (es) => {
      const m = max(es, minutesOf)
      return m ? fmt.hours(m) : null
    },
  }),
  favourite: (field: FieldDef, label: string): StatDef => ({
    key: `fav-${field.key}`,
    label,
    field: field.key,
    compute: (es, ctx) => mostCommon(es, field, ctx),
  }),
  minutesPerWeek: () => ({
    type: 'weekly' as const,
    title: 'Minutes per week',
    value: (e: LoggedEntry) => num(e.values, 'minutes') ?? 0,
    format: (n: number) => fmt.hours(n),
  }),
  entriesPerWeek: (title = 'Sessions per week') => ({
    type: 'weekly' as const,
    title,
    value: () => 1,
    format: (n: number) => fmt.n(n),
  }),
  timeBy: (field: FieldDef, title: string) => ({
    type: 'breakdown' as const,
    title,
    key: (e: LoggedEntry) => {
      const v = e.values[field.key]
      return typeof v === 'string' ? (optionLabel(field, v) ?? v) : null
    },
    value: (e: LoggedEntry) => num(e.values, 'minutes') ?? 0,
    format: (n: number) => fmt.hours(n),
  }),
  countBy: (field: FieldDef, title: string) => ({
    type: 'breakdown' as const,
    title,
    key: (e: LoggedEntry) => {
      const v = e.values[field.key]
      return typeof v === 'string' ? (optionLabel(field, v) ?? v) : null
    },
    format: (n: number) => fmt.n(n),
  }),
  hoursMilestone: (hours: number): MilestoneDef => ({
    id: `hours-${hours}`,
    label: `${fmt.n(hours)} hours`,
    progress: (es) => ({ current: sum(es, minutesOf) / 60, target: hours }),
  }),
  sessionsMilestone: (n: number, noun = 'sessions'): MilestoneDef => ({
    id: `sessions-${n}`,
    label: `${fmt.n(n)} ${noun}`,
    progress: (es) => ({ current: es.length, target: n }),
  }),
  /** At least one entry meeting a condition. */
  once: (id: string, label: string, test: (e: LoggedEntry) => boolean): MilestoneDef => ({
    id,
    label,
    progress: (es) => ({ current: es.some(test) ? 1 : 0, target: 1 }),
  }),
  total: (
    id: string,
    label: string,
    target: number,
    read: (e: LoggedEntry) => number | undefined,
  ): MilestoneDef => ({
    id,
    label,
    progress: (es) => ({ current: sum(es, read), target }),
  }),
  best: (
    id: string,
    label: string,
    target: number,
    read: (e: LoggedEntry) => number | undefined,
  ): MilestoneDef => ({
    id,
    label,
    progress: (es) => ({ current: max(es, read) ?? 0, target }),
  }),
  streak: (id: string, label: string, days: number): MilestoneDef => ({
    id,
    label,
    progress: (es) => ({ current: longestDayRun(es), target: days }),
  }),
}

/** The longest run of consecutive days with an entry, ever. */
export function longestDayRun(entries: LoggedEntry[]): number {
  const days = [...new Set(entries.map((e) => e.dayKey))].sort()
  let best = 0
  let run = 0
  let prev: DayKey | null = null
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Average of a numeric field over the entries that have it. */
export const avg = (es: LoggedEntry[], key: string) => {
  const r = es.map((e) => num(e.values, key)).filter((x): x is number => x !== undefined)
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : undefined
}

/** How many different values a free-text field has had (case-insensitive). */
export const distinctText = (es: LoggedEntry[], key: string) =>
  new Set(es.map((e) => str(e.values, key)?.toLowerCase()).filter(Boolean)).size

/** The free-text value with the most weight (time, by default one per entry). */
export const topText = (
  es: LoggedEntry[],
  key: string,
  weight: (e: LoggedEntry) => number = () => 1,
) => {
  const m = new Map<string, number>()
  for (const e of es) {
    const t = str(e.values, key)
    if (t) m.set(t, (m.get(t) ?? 0) + weight(e))
  }
  return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Time split by a free-text field, as a ranked breakdown. */
export const textBreakdown = (key: string, title: string) => ({
  type: 'breakdown' as const,
  title,
  key: (e: LoggedEntry) => str(e.values, key),
  value: (e: LoggedEntry) => num(e.values, 'minutes') ?? 0,
  format: fmt.hours,
})

/** Time-only XP: 2 XP a minute, effort is the duration. */
export const timeOnly = (v: Values, ctx: SkillContext) => ({
  base: timeXp(v, ctx),
  effort: effortOf(v, 0),
})

/** Average of a 1–5 rating, formatted. */
export const avgRating = (key: string, label: string): StatDef => ({
  key: `avg-${key}`,
  label,
  field: key,
  compute: (es) => (avg(es, key) !== undefined ? `${fmt.n(avg(es, key)!, 1)} / 5` : null),
})
