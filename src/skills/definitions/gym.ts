import { common, exercises, f, fmt, line, num, str, sum, thisWeek } from '../helpers'
import type {
  ExerciseLog,
  ExerciseSet,
  LibraryGroup,
  LoggedEntry,
  Option,
  SkillContext,
  SkillDefinition,
  Values,
} from '../types'

/** Rough minutes of effort a working set represents, rest included. */
export const MINUTES_PER_SET = 3

const lib = (id: string, name: string, items: string[]): LibraryGroup => ({
  id,
  name,
  items: items.map((n) => ({ id: n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: n })),
})

export const DEFAULT_GYM_LIBRARY: LibraryGroup[] = [
  lib('push', 'Push', [
    'Bench press',
    'Incline dumbbell press',
    'Overhead press',
    'Lateral raise',
    'Chest fly',
    'Dips',
    'Triceps pushdown',
  ]),
  lib('pull', 'Pull', [
    'Deadlift',
    'Pull-up',
    'Barbell row',
    'Lat pulldown',
    'Seated cable row',
    'Face pull',
    'Biceps curl',
    'Hammer curl',
  ]),
  lib('legs', 'Legs', [
    'Back squat',
    'Romanian deadlift',
    'Leg press',
    'Walking lunge',
    'Leg curl',
    'Leg extension',
    'Hip thrust',
    'Calf raise',
  ]),
]

export const working = (sets: ExerciseSet[]) => sets.filter((s) => !s.warmup && s.reps > 0)

/** Estimated one-rep max (Epley). A single rep is its own max. */
export const e1rm = (s: ExerciseSet) => (s.reps <= 1 ? s.kg : s.kg * (1 + s.reps / 30))

export const sessionVolume = (logs: ExerciseLog[]) =>
  logs.reduce((t, ex) => t + working(ex.sets).reduce((a, s) => a + s.reps * s.kg, 0), 0)

export const workingSetCount = (logs: ExerciseLog[]) =>
  logs.reduce((t, ex) => t + working(ex.sets).length, 0)

const bestE1rm = (ex: ExerciseLog) => Math.max(0, ...working(ex.sets).map(e1rm))

/** Exercises in this entry that set a new best estimated 1RM against everything logged before it. */
export function prsIn(entry: LoggedEntry, all: LoggedEntry[]): string[] {
  const earlier = all.filter((e) => e.createdAt < entry.createdAt)
  const prs: string[] = []
  for (const ex of exercises(entry.values)) {
    const now = bestE1rm(ex)
    if (!now) continue
    const before = Math.max(
      0,
      ...earlier.flatMap((e) =>
        exercises(e.values)
          .filter((x) => x.exerciseId === ex.exerciseId)
          .map(bestE1rm),
      ),
    )
    if (before > 0 && now > before) prs.push(ex.name)
  }
  return prs
}

const library = (ctx: SkillContext) => ctx.config.library ?? DEFAULT_GYM_LIBRARY
const groupName = (ctx: SkillContext, id: string | undefined) =>
  library(ctx).find((g) => g.id === id)?.name ?? id

function exerciseOptions(entries: LoggedEntry[]): Option[] {
  const seen = new Map<string, string>()
  for (const e of entries)
    for (const ex of exercises(e.values))
      if (working(ex.sets).length) seen.set(ex.exerciseId, ex.name)
  return [...seen]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

/**
 * Next day in the split after the last session, and the usual length of a session. Exercise
 * detail is never prefilled: LiftOff (or any lifting app) holds the sets, so a log here starts
 * as a two-tap summary.
 */
function prefill(history: LoggedEntry[], ctx: SkillContext): Values {
  const groups = library(ctx)
  const lastGroup = str(history[0]?.values ?? {}, 'category')
  const i = groups.findIndex((g) => g.id === lastGroup)
  return {
    category: groups.length ? groups[(i + 1) % groups.length]!.id : undefined,
    exercises: [],
  }
}

const volumeOf = (e: LoggedEntry) => sessionVolume(exercises(e.values))
const hasDetail = (es: LoggedEntry[]) => es.some((e) => workingSetCount(exercises(e.values)) > 0)

export const gym: SkillDefinition = {
  key: 'gym',
  name: 'Gym',
  icon: 'dumbbell',
  category: 'fitness',
  description:
    'A session summary: which day of your split, how long and how hard. Note a top set or a PR if you like; your lifting app keeps the rest.',
  difficulty: 'hard',
  difficultyLabel: 'Effort',
  scoreboard: true,
  weights: { strength: 1, discipline: 0.4 },
  legacyMode: 'session',
  unit: 'kg',
  fields: [
    { key: 'category', label: 'Day', type: 'library-group', basic: true, required: true },
    f.duration({ basic: true, presets: [45, 60, 75, 90], default: 60 }),
    {
      key: 'exercises',
      label: 'Top sets and PRs',
      type: 'exercises',
      groupField: 'category',
      prefill: false,
    },
  ],
  requireAny: ['minutes', 'exercises'],
  defaultConfig: { library: DEFAULT_GYM_LIBRARY },
  prefill,
  // Unchanged since sets were the main log, so every session keeps the XP it earned.
  xp: (v, ctx) => {
    const logs = exercises(v)
    const sets = workingSetCount(logs)
    const minutes = num(v, 'minutes')
    return {
      base: minutes !== undefined ? minutes * ctx.timeRate : sets * MINUTES_PER_SET * ctx.timeRate,
      effort: minutes ?? sets * MINUTES_PER_SET,
      primary: sessionVolume(logs) || undefined,
    }
  },
  summary: (v, ctx) => {
    const logs = exercises(v)
    return line(
      groupName(ctx, str(v, 'category')),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      logs.length === 1 ? logs[0]!.name : logs.length && `${logs.length} exercises`,
      workingSetCount(logs) && `${workingSetCount(logs)} sets`,
      sessionVolume(logs) && fmt.kg(sessionVolume(logs)),
    )
  },
  stats: [
    common.sessions(),
    {
      key: 'week',
      label: 'This week',
      compute: (es, ctx) => fmt.n(thisWeek(es, ctx.today).length),
    },
    common.time(),
    {
      key: 'fav-day',
      label: 'Most trained',
      compute: (es, ctx) => {
        const counts = new Map<string, number>()
        for (const e of es) {
          const c = str(e.values, 'category')
          if (c) counts.set(c, (counts.get(c) ?? 0) + 1)
        }
        const top = [...counts].sort((a, b) => b[1] - a[1])[0]
        return top ? (groupName(ctx, top[0]) ?? null) : null
      },
    },
    {
      key: 'prs',
      label: 'PRs noted',
      compute: (es) => {
        const n = es.reduce((n, e) => n + prsIn(e, es).length, 0)
        return n ? fmt.n(n) : null
      },
    },
    {
      key: 'volume',
      label: 'Volume noted',
      compute: (es) => (sum(es, volumeOf) ? fmt.kg(sum(es, volumeOf)) : null),
    },
  ],
  records: (entries) =>
    exerciseOptions(entries).map(({ value, label }) => {
      const sets = entries.flatMap((e) =>
        exercises(e.values)
          .filter((x) => x.exerciseId === value)
          .flatMap((x) => working(x.sets).map((s) => ({ s, day: e.dayKey }))),
      )
      const heaviest = sets.reduce(
        (b, x) => (x.s.kg > b.s.kg || (x.s.kg === b.s.kg && x.s.reps > b.s.reps) ? x : b),
        sets[0]!,
      )
      const best1rm = Math.max(...sets.map((x) => e1rm(x.s)))
      return {
        label,
        value: `${fmt.kg(heaviest.s.kg)} × ${heaviest.s.reps}`,
        detail: `est. 1RM ${fmt.kg(best1rm)} · last ${fmt.day(
          sets
            .map((x) => x.day)
            .sort()
            .at(-1)!,
        )}`,
      }
    }),
  charts: [
    common.entriesPerWeek(),
    {
      type: 'breakdown',
      title: 'Sessions by day',
      key: (e, ctx) => groupName(ctx, str(e.values, 'category')),
      format: (n) => fmt.n(n),
    },
    {
      type: 'grouped',
      title: 'Estimated 1RM by exercise',
      per: 'entry',
      groups: (entries) => exerciseOptions(entries),
      value: (e, id) => {
        const ex = exercises(e.values).find((x) => x.exerciseId === id)
        return ex && bestE1rm(ex) ? bestE1rm(ex) : null
      },
      format: fmt.kg,
    },
    {
      type: 'grouped',
      title: 'Weekly volume by day',
      per: 'week',
      // Only once some sets have been noted; otherwise there's nothing to draw.
      groups: (entries, ctx) =>
        hasDetail(entries) ? library(ctx).map((g) => ({ value: g.id, label: g.name })) : [],
      value: (e, id) => (e.values.category === id ? volumeOf(e) : null),
      format: fmt.kg,
    },
  ],
  milestones: [
    common.sessionsMilestone(10),
    common.sessionsMilestone(50),
    common.sessionsMilestone(100),
    common.sessionsMilestone(250),
    common.hoursMilestone(100),
    {
      id: 'firstPr',
      label: 'First PR noted',
      progress: (es) => ({ current: es.some((e) => prsIn(e, es).length) ? 1 : 0, target: 1 }),
    },
  ],
}
