import type { Icon } from '@phosphor-icons/react'
import type { CategoryKey } from '../content/categories'
import type { AttributeWeights, DayKey, Difficulty, TrackingMode } from '../engine'

/** One set of an exercise. Warm-up sets are logged but don't count towards XP, volume or PRs. */
export interface ExerciseSet {
  reps: number
  kg: number
  warmup?: boolean
}

/** An exercise in a session. The name is snapshotted so renaming the library never rewrites history. */
export interface ExerciseLog {
  exerciseId: string
  name: string
  sets: ExerciseSet[]
}

export type FieldValue = number | string | boolean | string[] | ExerciseLog[] | undefined

/**
 * A log's values, keyed by field. `minutes` and `amount` are stored on the entry itself (the XP
 * engine and older data use them); every other key lives in `entry.details`.
 */
export type Values = Record<string, FieldValue>

export interface Option {
  value: string
  label: string
  /** Optional heading for grouped menus (for example Old and New Testament). */
  group?: string
}

/** A grouped, user-editable list, such as a gym split with an exercise library per category. */
export interface LibraryGroup {
  id: string
  name: string
  items: { id: string; name: string }[]
}

/** Per-skill settings a definition can expose for editing. */
export interface SkillConfig {
  /** Replacement option lists for fields marked `editable`. */
  options?: Record<string, Option[]>
  library?: LibraryGroup[]
}

interface FieldBase {
  key: string
  label: string
  /** Basic fields show straight away; the rest sit under "More details". */
  basic?: boolean
  required?: boolean
  /** Fill from the last entry. On by default. */
  prefill?: boolean
  hint?: string
}

export type FieldDef = FieldBase &
  (
    | {
        type: 'duration'
        presets?: number[]
        default?: number
        /** Entered as h : mm : ss and kept to the second (minutes with a fraction), for sports timed by pace. */
        seconds?: boolean
      }
    | {
        type: 'number'
        unit?: string
        step?: number
        min?: number
        max?: number
        presets?: number[]
        default?: number
      }
    | { type: 'select'; options: Option[]; editable?: boolean; default?: string }
    /** Tags: any number per log. `editable` lets the log add a new one to the skill's list. */
    | { type: 'multiselect'; options: Option[]; editable?: boolean }
    | { type: 'rating'; max?: number; low?: string; high?: string }
    | {
        type: 'text'
        placeholder?: string
        suggest?: boolean
        multiline?: boolean
        /**
         * Fields this one carries with it: when the text matches an earlier log (the same book),
         * that log's values for these keys fill in, like "Repeat last" for one title.
         */
        remembers?: string[]
      }
    | { type: 'toggle' }
    | { type: 'time' }
    /** A choice of group from the skill's library (for example the gym split). */
    | { type: 'library-group'; default?: string }
    /** Exercises with sets of reps × kg, picked from the chosen library group. */
    | { type: 'exercises'; groupField: string }
  )

/** What a definition needs to know about the skill it's pricing or describing. */
export interface SkillContext {
  /** The skill's own XP per unit and per session (users can tune these). */
  xpPerUnit: number
  sessionXp?: number
  unit: string
  config: SkillConfig
  /** Global XP per minute. */
  timeRate: number
  today: DayKey
}

export interface XpResult {
  /** XP before difficulty, streak and the other multipliers. */
  base: number
  /** Minutes of effort, for the daily diminishing-returns budget. */
  effort: number
  /** The skill's headline quantity (distance, volume, chapters), used for personal bests. */
  primary?: number
}

/** An entry as definitions see it: values flattened, already priced. */
export interface LoggedEntry {
  id: string
  dayKey: DayKey
  hour: number
  createdAt: number
  values: Values
  xp: number
  note?: string
}

export interface StatDef {
  key: string
  label: string
  /**
   * The optional field(s) this stat reads. It stays hidden until one of them has been logged, so
   * a page never opens with a row of zeros for things never filled in.
   */
  field?: string | string[]
  /** Formatted value, or null to hide the stat when there's nothing to show yet. */
  compute: (entries: LoggedEntry[], ctx: SkillContext) => string | null
}

interface RecordRow {
  label: string
  value: string
  detail?: string
}

export type ChartDef =
  /** A total (or maximum) per week, as columns. */
  | {
      type: 'weekly'
      title: string
      value: (e: LoggedEntry) => number
      format: (n: number) => string
      aggregate?: 'sum' | 'max'
    }
  /** One point per entry over time. */
  | {
      type: 'series'
      title: string
      value: (e: LoggedEntry) => number | null
      format: (n: number) => string
      lowerIsBetter?: boolean
    }
  /** Totals by a category, as ranked bars. A log with several tags counts under each. */
  | {
      type: 'breakdown'
      title: string
      key: (e: LoggedEntry, ctx: SkillContext) => string | string[] | null | undefined
      value?: (e: LoggedEntry) => number
      format: (n: number) => string
    }
  /** A per-entry series for one chosen group (for example one exercise). */
  | {
      type: 'grouped'
      title: string
      groups: (entries: LoggedEntry[], ctx: SkillContext) => Option[]
      value: (e: LoggedEntry, group: string) => number | null
      format: (n: number) => string
      per: 'entry' | 'week'
    }

export interface MilestoneDef {
  id: string
  label: string
  progress: (entries: LoggedEntry[], ctx: SkillContext) => { current: number; target: number }
}

export interface SkillDefinition {
  key: string
  name: string
  /**
   * The icon's key: one from the shared set in src/content/icons.ts, or a new one when the
   * definition brings its own with `iconComponent`.
   */
  icon: string
  /** Any Phosphor icon, for a key that isn't in the shared set. It joins every icon picker. */
  iconComponent?: Icon
  category: CategoryKey
  /** One line on what this log captures. */
  description: string
  difficulty?: Difficulty
  weights: AttributeWeights
  /**
   * The closest old tracking mode. Stored on the skill record so older app versions and
   * backups still understand it.
   */
  legacyMode: TrackingMode
  unit?: string
  xpPerUnit?: number
  sessionXp?: number
  fields: FieldDef[]
  /** At least one of these fields must be filled in (for example pages or a duration). */
  requireAny?: string[]
  xp: (values: Values, ctx: SkillContext) => XpResult
  /** One line for history and the journal. */
  summary: (values: Values, ctx: SkillContext) => string
  stats: StatDef[]
  charts: ChartDef[]
  milestones: MilestoneDef[]
  records?: (entries: LoggedEntry[], ctx: SkillContext) => RecordRow[]
  defaultConfig?: SkillConfig
  /** Smarter prefill than "same as last time", given the skill's history (newest first). */
  prefill?: (history: LoggedEntry[], ctx: SkillContext) => Values
  /** Custom skills built from a mode, not from a template. */
  generic?: boolean
  /**
   * A scoreboard skill: another app holds the detail, so this log only records that a session
   * happened. Its note sits in the main form, and the optional extras are labelled "Add detail".
   */
  scoreboard?: boolean
  /** What the log calls the difficulty control (Gym calls it "Effort"). */
  difficultyLabel?: string
}
