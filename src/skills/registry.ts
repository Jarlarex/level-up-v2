import type { DayKey, TrackingMode } from '../engine'
import { ALL_DEFINITIONS } from './definitions/index'
import { genericDefinition } from './generic'
import { num, str, tags } from './helpers'
import type {
  ExerciseLog,
  FieldDef,
  LoggedEntry,
  Option,
  SkillConfig,
  SkillContext,
  SkillDefinition,
  Values,
  XpResult,
} from './types'

/** Every built-in definition, in the order the template library shows them. */
export const DEFINITIONS: SkillDefinition[] = ALL_DEFINITIONS

export const DEFINITION_BY_KEY = new Map(DEFINITIONS.map((d) => [d.key, d]))

/** The parts of a stored skill the definition layer needs. */
export interface SkillLike {
  definitionKey?: string | null
  mode: TrackingMode
  unit: string
  xpPerUnit: number
  sessionXp?: number
  config?: SkillConfig
}

/**
 * The skill's definition. A skill built from scratch has no key and gets the generic one for its
 * tracking mode; so would a key this version doesn't know (a backup from a newer one). Retired
 * skills never get here: the library trim deletes them as soon as it sees them.
 */
export function definitionFor(skill: SkillLike): SkillDefinition {
  return (
    (skill.definitionKey && DEFINITION_BY_KEY.get(skill.definitionKey)) ||
    genericDefinition(skill.mode, skill.unit)
  )
}

export function contextFor(
  skill: SkillLike,
  settings: { timeRate: number; sessionXp: number },
  today: DayKey,
): SkillContext {
  const def = definitionFor(skill)
  return {
    xpPerUnit: skill.xpPerUnit,
    sessionXp: skill.sessionXp ?? settings.sessionXp,
    unit: skill.unit,
    timeRate: settings.timeRate,
    today,
    config: {
      options: { ...def.defaultConfig?.options, ...skill.config?.options },
      library: skill.config?.library ?? def.defaultConfig?.library,
    },
  }
}

/** Options for a select field, honouring the skill's edited list. */
export function optionsFor(field: FieldDef, ctx: SkillContext): Option[] {
  if (field.type === 'library-group')
    return (ctx.config.library ?? []).map((g) => ({ value: g.id, label: g.name }))
  if (!('options' in field)) return []
  return ctx.config.options?.[field.key] ?? field.options
}

// ── Values ⇄ entries ────────────────────────────────────────────────────────────────────────

export interface StoredValues {
  minutes?: number
  amount?: number
  details?: Record<string, unknown>
}

/** An entry's values: minutes and amount from the entry itself, everything else from details. */
export function entryValues(e: StoredValues): Values {
  return {
    ...(e.details as Values | undefined),
    ...(e.minutes !== undefined && { minutes: e.minutes }),
    ...(e.amount !== undefined && { amount: e.amount }),
  }
}

const isEmpty = (v: unknown) =>
  v === undefined ||
  v === null ||
  v === '' ||
  v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'number' && !Number.isFinite(v))

/** Splits form values into what's stored on the entry, dropping empty fields. */
export function splitValues(values: Values): StoredValues {
  const details: Record<string, unknown> = {}
  for (const [k, raw] of Object.entries(values)) {
    const v = typeof raw === 'string' ? raw.trim() : raw
    if (k === 'minutes' || k === 'amount' || isEmpty(v)) continue
    details[k] = v
  }
  return {
    minutes: num(values, 'minutes'),
    amount: num(values, 'amount'),
    ...(Object.keys(details).length > 0 && { details }),
  }
}

// ── XP ──────────────────────────────────────────────────────────────────────────────────────

const clean = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0)

/** A definition's XP, made safe: never negative, never NaN. */
export function evaluate(def: SkillDefinition, values: Values, ctx: SkillContext): XpResult {
  const r = def.xp(values, ctx)
  return {
    base: clean(r.base),
    effort: clean(r.effort),
    primary: r.primary !== undefined ? clean(r.primary) || undefined : undefined,
  }
}

// ── Validation ──────────────────────────────────────────────────────────────────────────────

const filled = (v: unknown) => !isEmpty(v)

/** Problems with a log, in plain words. Empty means it can be saved. */
export function validateValues(def: SkillDefinition, values: Values): string[] {
  const problems: string[] = []
  for (const field of def.fields) {
    const v = values[field.key]
    if (typeof v === 'number' && Number.isNaN(v)) {
      problems.push(`${field.label} must be a number.`)
      continue
    }
    if (field.required && !filled(v)) {
      problems.push(
        field.type === 'exercises'
          ? 'Add at least one exercise.'
          : `Add ${field.label.toLowerCase()}.`,
      )
      continue
    }
    if (!filled(v)) continue
    if (
      (field.type === 'number' || field.type === 'duration') &&
      (typeof v !== 'number' || v < 0)
    ) {
      problems.push(`${field.label} must be a positive number.`)
    } else if (field.type === 'number' && typeof v === 'number') {
      if (field.min !== undefined && v < field.min)
        problems.push(`${field.label} must be at least ${field.min}.`)
      if (field.max !== undefined && v > field.max)
        problems.push(`${field.label} must be at most ${field.max}.`)
    } else if (
      field.type === 'time' &&
      (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
    ) {
      problems.push(`${field.label} must be a 24-hour time like 22:30.`)
    } else if (field.type === 'exercises') {
      const logs = v as ExerciseLog[]
      if (logs.some((ex) => ex.sets.some((s) => !(s.reps >= 0) || !(s.kg >= 0))))
        problems.push('Reps and weights can’t be negative.')
    }
  }
  if (def.requireAny && !def.requireAny.some((k) => filled(values[k]))) {
    const labels = def.requireAny.map(
      (k) => def.fields.find((f) => f.key === k)?.label.toLowerCase() ?? k,
    )
    problems.push(`Add ${labels.join(' or ')}.`)
  }
  return problems
}

// ── Prefill ─────────────────────────────────────────────────────────────────────────────────

/** Field defaults, then the last entry's prefillable values, then the definition's own prefill. */
export function prefillValues(
  def: SkillDefinition,
  history: LoggedEntry[],
  ctx: SkillContext,
): Values {
  const out: Values = {}
  for (const field of def.fields) {
    if ('default' in field && field.default !== undefined) out[field.key] = field.default
  }
  const last = history[0]
  if (last) {
    for (const field of def.fields) {
      if (field.prefill === false) continue
      const v = last.values[field.key]
      if (v !== undefined) out[field.key] = Array.isArray(v) ? structuredClone(v) : v
    }
  }
  // A required choice with only one option (one car in the list) needs no tap.
  for (const field of def.fields) {
    if (field.type !== 'select' || !field.required || out[field.key] !== undefined) continue
    const options = optionsFor(field, ctx)
    if (options.length === 1) out[field.key] = options[0]!.value
  }
  return def.prefill ? { ...out, ...def.prefill(history, ctx) } : out
}

// ── Long menus ──────────────────────────────────────────────────────────────────────────────

/** Menus longer than this show their most-used options as chips, with the rest under "More". */
export const CHIP_LIMIT = 8

/**
 * Tag options in the order they were last used, newest first, then the rest as listed, so the
 * tags you reach for sit at the front of the row.
 */
export function recentOptions(options: Option[], history: LoggedEntry[], key: string): Option[] {
  // Value → position of its newest use (history is newest first).
  const lastUsed = new Map<string, number>()
  history.forEach((e, i) => {
    for (const t of tags(e.values, key)) if (!lastUsed.has(t)) lastUsed.set(t, i)
  })
  const used = options
    .filter((o) => lastUsed.has(o.value))
    .sort((a, b) => lastUsed.get(a.value)! - lastUsed.get(b.value)!)
  return [...used, ...options.filter((o) => !lastUsed.has(o.value))]
}

/**
 * What a text field carries with it: when its value matches an earlier log of this skill (the
 * same book, any case), that log's values for the fields it `remembers` come along. With
 * `changedKey`, only that field is considered, for use as the user types.
 */
export function rememberedValues(
  def: SkillDefinition,
  history: LoggedEntry[],
  values: Values,
  changedKey?: string,
): Values {
  const out: Values = {}
  for (const field of def.fields) {
    if (field.type !== 'text' || !field.remembers?.length) continue
    if (changedKey && field.key !== changedKey) continue
    const text = str(values, field.key)?.toLowerCase()
    if (!text) continue
    const match = history.find((e) => str(e.values, field.key)?.toLowerCase() === text)
    if (!match) continue
    for (const k of field.remembers) {
      const v = match.values[k]
      if (v !== undefined) out[k] = Array.isArray(v) ? structuredClone(v) : v
    }
  }
  return out
}

/**
 * The options worth a one-tap chip: the ones this skill's history uses most, most-used first,
 * topped up from the start of the list so a first log still has something to tap.
 */
export function topOptions(
  options: Option[],
  history: LoggedEntry[],
  key: string,
  n = 5,
): Option[] {
  const counts = new Map<string, number>()
  for (const e of history) {
    const v = e.values[key]
    if (typeof v === 'string') counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  const used = options
    .filter((o) => counts.has(o.value))
    .sort((a, b) => counts.get(b.value)! - counts.get(a.value)!)
  const rest = options.filter((o) => !counts.has(o.value))
  return [...used, ...rest].slice(0, n)
}
