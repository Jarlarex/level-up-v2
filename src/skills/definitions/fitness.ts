import {
  common,
  effortOf,
  f,
  fmt,
  line,
  max,
  mostCommon,
  num,
  opts,
  optionLabel,
  str,
  sum,
  thisWeek,
  timeXp,
  withinDays,
} from '../helpers'
import type { LoggedEntry, SkillDefinition } from '../types'

const km = (e: LoggedEntry) => num(e.values, 'amount')
/** Minutes per km for an entry with both, else null. */
const pace = (e: LoggedEntry, minDistance = 0) => {
  const d = km(e)
  const m = num(e.values, 'minutes')
  return d && m && d >= minDistance ? m / d : null
}

// ── Running ─────────────────────────────────────────────────────────────────────────────────

export const running: SkillDefinition = {
  key: 'running',
  name: 'Running',
  icon: 'footprints',
  category: 'fitness',
  description: 'Time and distance, with your pace worked out. Your running app keeps the rest.',
  weights: { endurance: 1, discipline: 0.3 },
  legacyMode: 'timeAmount',
  scoreboard: true,
  unit: 'km',
  xpPerUnit: 20,
  fields: [
    f.duration({ basic: true, required: true, presets: [20, 30, 45, 60] }),
    f.amount('Distance', 'km', { basic: true, step: 0.01, presets: [5, 10, 21.1] }),
  ],
  xp: (v, ctx) => ({
    base: timeXp(v, ctx) + (num(v, 'amount') ?? 0) * ctx.xpPerUnit,
    effort: effortOf(v, 0),
    primary: num(v, 'amount'),
  }),
  summary: (v) => {
    const d = num(v, 'amount')
    const m = num(v, 'minutes')
    return line(d && fmt.km(d), m && fmt.hours(m), d && m && fmt.pace(m / d))
  },
  stats: [
    { key: 'distance', label: 'Total distance', compute: (es) => fmt.km(sum(es, km)) },
    common.sessions('Runs'),
    {
      key: 'longest',
      label: 'Longest run',
      compute: (es) => (max(es, km) ? fmt.km(max(es, km)!) : null),
    },
    {
      key: 'bestPace',
      label: 'Best pace',
      compute: (es) => {
        const p = es.map((e) => pace(e, 1)).filter((x): x is number => x !== null)
        return p.length ? fmt.pace(Math.min(...p)) : null
      },
    },
    {
      key: 'week',
      label: 'This week',
      compute: (es, ctx) => fmt.km(sum(thisWeek(es, ctx.today), km)),
    },
    {
      key: 'avgPace',
      label: 'Average pace, 30 days',
      compute: (es, ctx) => {
        const recent = withinDays(es, ctx.today, 30).filter((e) => pace(e) !== null)
        const d = sum(recent, km)
        const m = sum(recent, (e) => num(e.values, 'minutes'))
        return d ? fmt.pace(m / d) : null
      },
    },
  ],
  charts: [
    { type: 'weekly', title: 'Distance per week', value: (e) => km(e) ?? 0, format: fmt.km },
    {
      type: 'series',
      title: 'Pace per run',
      value: (e) => pace(e, 1),
      format: (n) => fmt.pace(n),
      lowerIsBetter: true,
    },
  ],
  milestones: [
    common.best('5k', 'A 5 km run', 5, km),
    common.best('10k', 'A 10 km run', 10, km),
    common.best('half', 'A half marathon', 21.1, km),
    common.best('full', 'A marathon', 42.2, km),
    common.total('100k', '100 km in total', 100, km),
    common.total('1000k', '1,000 km in total', 1000, km),
  ],
}

// ── Walking ─────────────────────────────────────────────────────────────────────────────────

const steps = (e: LoggedEntry) => num(e.values, 'amount')

export const walking: SkillDefinition = {
  key: 'walking',
  name: 'Walking',
  icon: 'footprints',
  category: 'fitness',
  description: 'Steps from your phone or watch, and how long if you like.',
  weights: { endurance: 0.6 },
  legacyMode: 'amount',
  scoreboard: true,
  unit: 'steps',
  xpPerUnit: 0.01,
  fields: [
    f.amount('Steps', 'steps', { basic: true, step: 100, presets: [5000, 10000, 15000] }),
    f.duration(),
  ],
  xp: (v, ctx) => {
    const s = num(v, 'amount')
    return s !== undefined
      ? {
          base: s * ctx.xpPerUnit,
          effort: effortOf(v, (s * ctx.xpPerUnit) / ctx.timeRate),
          primary: s,
        }
      : { base: timeXp(v, ctx, 0.75), effort: effortOf(v, 0) }
  },
  summary: (v) =>
    line(
      num(v, 'amount') && `${fmt.n(num(v, 'amount')!)} steps`,
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
    ),
  stats: [
    { key: 'steps', label: 'Total steps', compute: (es) => fmt.n(sum(es, steps)) },
    {
      key: 'best',
      label: 'Best day',
      compute: (es) => (max(es, steps) ? `${fmt.n(max(es, steps)!)} steps` : null),
    },
    {
      key: 'avg',
      label: 'Average per walk',
      compute: (es) => (es.length ? fmt.n(sum(es, steps) / es.length) : null),
    },
  ],
  charts: [
    {
      type: 'weekly',
      title: 'Steps per week',
      value: (e) => steps(e) ?? 0,
      format: (n) => fmt.n(n),
    },
    {
      type: 'series',
      title: 'Steps per walk',
      value: (e) => steps(e) ?? null,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [
    common.best('10k', 'A 10,000-step day', 10000, steps),
    common.best('20k', 'A 20,000-step day', 20000, steps),
    common.total('million', 'A million steps', 1_000_000, steps),
  ],
}

// ── Push-ups ────────────────────────────────────────────────────────────────────────────────

const variation = f.select(
  'variation',
  'Variation',
  opts('Standard', 'Knee', 'Incline', 'Decline', 'Diamond', 'Wide', 'Archer', 'One-arm'),
)
const reps = (e: LoggedEntry) => num(e.values, 'amount')
const bestSet = (e: LoggedEntry) => num(e.values, 'bestSet')

export const pushups: SkillDefinition = {
  key: 'pushups',
  name: 'Push-ups',
  icon: 'dumbbell',
  category: 'fitness',
  description: 'Total reps, sets and your best set, by variation.',
  weights: { strength: 1 },
  legacyMode: 'amount',
  unit: 'reps',
  xpPerUnit: 1,
  fields: [
    f.amount('Total reps', 'reps', { basic: true, required: true, presets: [20, 50, 100] }),
    f.number('sets', 'Sets', { prefill: false }),
    f.number('bestSet', 'Best set', { unit: 'reps', prefill: false }),
    variation,
  ],
  xp: (v, ctx) => {
    const r = num(v, 'amount') ?? 0
    return {
      base: r * ctx.xpPerUnit,
      effort: effortOf(v, (r * ctx.xpPerUnit) / ctx.timeRate),
      primary: r,
    }
  },
  summary: (v) =>
    line(
      `${fmt.n(num(v, 'amount') ?? 0)} reps`,
      num(v, 'sets') && `${num(v, 'sets')} sets`,
      num(v, 'bestSet') && `best set ${num(v, 'bestSet')}`,
      optionLabel(variation, str(v, 'variation')),
    ),
  stats: [
    { key: 'total', label: 'Total reps', compute: (es) => fmt.n(sum(es, reps)) },
    {
      key: 'day',
      label: 'Best day',
      compute: (es) => (max(es, reps) ? fmt.n(max(es, reps)!) : null),
    },
    {
      key: 'set',
      label: 'Best single set',
      compute: (es) => (max(es, bestSet) ? fmt.n(max(es, bestSet)!) : null),
    },
    {
      key: 'perSet',
      label: 'Average per set',
      compute: (es) => {
        const withSets = es.filter((e) => num(e.values, 'sets'))
        return withSets.length
          ? fmt.n(sum(withSets, reps) / sum(withSets, (e) => num(e.values, 'sets')), 1)
          : null
      },
    },
  ],
  charts: [
    { type: 'weekly', title: 'Reps per week', value: (e) => reps(e) ?? 0, format: (n) => fmt.n(n) },
    {
      type: 'series',
      title: 'Best set',
      value: (e) => bestSet(e) ?? null,
      format: (n) => `${fmt.n(n)} reps`,
    },
  ],
  milestones: [
    common.best('set50', '50 in one set', 50, bestSet),
    common.best('day100', '100 in one day', 100, reps),
    common.total('10k', '10,000 in total', 10000, reps),
  ],
}

// ── Stretching ──────────────────────────────────────────────────────────────────────────────

const stretchFocus = f.select(
  'focus',
  'Focus',
  opts('Full body', 'Hips', 'Hamstrings', 'Shoulders', 'Back', 'After a run'),
)

export const stretching: SkillDefinition = {
  key: 'stretching',
  name: 'Stretching',
  icon: 'wind',
  category: 'fitness',
  description: 'Time by focus area and type of stretching.',
  difficulty: 'easy',
  weights: { endurance: 0.4, discipline: 0.4 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [5, 10, 15, 20, 30] }),
    stretchFocus,
    f.select('type', 'Type', opts('Static', 'Dynamic', 'Foam rolling', 'Mobility drills')),
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx), effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(stretchFocus, str(v, 'focus')),
    ),
  stats: [common.sessions(), common.time(), common.favourite(stretchFocus, 'Most common focus')],
  charts: [common.minutesPerWeek(), common.timeBy(stretchFocus, 'Time by focus')],
  milestones: [common.hoursMilestone(10), common.sessionsMilestone(50)],
}

// ── Team Sport ──────────────────────────────────────────────────────────────────────────────

const sport = f.select(
  'sport',
  'Sport',
  opts(
    'Football',
    'Gaelic football',
    'Hurling / camogie',
    'Rugby',
    'Basketball',
    'Hockey',
    'Volleyball',
    'Tennis',
    'Padel',
    'Badminton',
  ),
  { editable: true },
)
const sportType = f.select('type', 'Type', opts('Training', 'Match', 'Kickabout'))
const result = f.select('result', 'Result', opts('Win', 'Draw', 'Loss'), { prefill: false })
const matches = (es: LoggedEntry[]) => es.filter((e) => e.values.type === 'match')

export const teamSport: SkillDefinition = {
  key: 'team-sport',
  name: 'Team Sport',
  icon: 'users',
  category: 'fitness',
  description: 'Training and matches by sport, with results and your scores.',
  weights: { endurance: 0.7, charisma: 0.4 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [60, 75, 90] }),
    sport,
    sportType,
    result,
    f.number('scores', 'Scores you made', { prefill: false }),
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx), effort: effortOf(v, 0) }),
  summary: (v, ctx) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(sport, str(v, 'sport'), ctx),
      optionLabel(sportType, str(v, 'type')),
      optionLabel(result, str(v, 'result')),
    ),
  stats: [
    common.sessions(),
    { key: 'matches', label: 'Matches', compute: (es) => fmt.n(matches(es).length) },
    {
      key: 'record',
      label: 'Won · drawn · lost',
      compute: (es) => {
        const m = matches(es)
        if (!m.some((e) => e.values.result)) return null
        const n = (r: string) => m.filter((e) => e.values.result === r).length
        return `${n('win')} · ${n('draw')} · ${n('loss')}`
      },
    },
    {
      key: 'scores',
      label: 'Scores',
      compute: (es) =>
        sum(es, (e) => num(e.values, 'scores'))
          ? fmt.n(sum(es, (e) => num(e.values, 'scores')))
          : null,
    },
    { key: 'sport', label: 'Main sport', compute: (es, ctx) => mostCommon(es, sport, ctx) },
  ],
  charts: [common.minutesPerWeek(), common.countBy(result, 'Results')],
  milestones: [
    common.once('match', 'First match', (e) => e.values.type === 'match'),
    common.once('win', 'First win', (e) => e.values.result === 'win'),
    {
      id: 'matches10',
      label: '10 matches',
      progress: (es) => ({ current: matches(es).length, target: 10 }),
    },
    common.sessionsMilestone(50),
  ],
}
