import { PersonArmsSpreadIcon } from '@phosphor-icons/react'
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
  timeOnly,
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
    // To the second, as a watch or running app reports it; pace needs the seconds.
    f.duration({ basic: true, required: true, seconds: true, presets: [20, 30, 45, 60] }),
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
    return line(d && fmt.km(d), m && fmt.clock(m), d && m && fmt.pace(m / d))
  },
  stats: [
    {
      key: 'distance',
      label: 'Total distance',
      field: 'amount',
      compute: (es) => fmt.km(sum(es, km)),
    },
    common.sessions('Runs'),
    {
      key: 'longest',
      label: 'Longest run',
      field: 'amount',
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
      field: 'amount',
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
    { key: 'steps', label: 'Total steps', field: 'amount', compute: (es) => fmt.n(sum(es, steps)) },
    {
      key: 'best',
      label: 'Best day',
      field: 'amount',
      compute: (es) => (max(es, steps) ? `${fmt.n(max(es, steps)!)} steps` : null),
    },
    {
      key: 'avg',
      label: 'Average per walk',
      field: 'amount',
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

// ── Calisthenics ────────────────────────────────────────────────────────────────────────────

/** What the session was mostly about. Your training app keeps the reps and sets. */
const caliFocus = f.select(
  'focus',
  'Focus',
  opts(
    'Pull-ups',
    'Push-ups',
    'Dips',
    'Muscle-up work',
    'Handstand work',
    'Levers and planche',
    'Core',
    'Legs',
    'Full body',
  ),
  { basic: true, editable: true },
)

export const calisthenics: SkillDefinition = {
  key: 'calisthenics',
  name: 'Calisthenics',
  icon: 'bodyweight',
  iconComponent: PersonArmsSpreadIcon,
  category: 'fitness',
  description:
    'A session summary: how long, what it focused on and how hard. Your training app keeps the reps and sets.',
  difficultyLabel: 'Effort',
  scoreboard: true,
  weights: { strength: 1, discipline: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [20, 30, 45, 60, 90], default: 45 }),
    caliFocus,
  ],
  xp: timeOnly,
  summary: (v, ctx) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(caliFocus, str(v, 'focus'), ctx),
    ),
  stats: [
    {
      key: 'week',
      label: 'This week',
      compute: (es, ctx) => fmt.n(thisWeek(es, ctx.today).length),
    },
    common.favourite(caliFocus, 'Main focus'),
  ],
  charts: [
    common.entriesPerWeek(),
    common.countBy(caliFocus, 'Sessions by focus'),
    common.timeBy(caliFocus, 'Time by focus'),
  ],
  milestones: [
    common.sessionsMilestone(10),
    common.sessionsMilestone(50),
    common.sessionsMilestone(100),
    common.hoursMilestone(50),
    common.hoursMilestone(100),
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
  stats: [common.favourite(stretchFocus, 'Most common focus')],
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
      field: 'scores',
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
