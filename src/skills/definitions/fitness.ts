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

const feel = f.rating('feel', 'How it felt', { low: 'Rough', high: 'Great' })
const heartRate = f.number('heartRate', 'Average heart rate', {
  unit: 'bpm',
  max: 230,
  prefill: false,
})
const elevation = f.number('elevation', 'Elevation gain', { unit: 'm', step: 10, prefill: false })
const rpe = f.number('rpe', 'Effort (RPE)', {
  min: 1,
  max: 10,
  hint: '1 is easy, 10 is everything you had',
  prefill: false,
})

const km = (e: LoggedEntry) => num(e.values, 'amount')
/** Minutes per km for an entry with both, else null. */
const pace = (e: LoggedEntry, minDistance = 0) => {
  const d = km(e)
  const m = num(e.values, 'minutes')
  return d && m && d >= minDistance ? m / d : null
}

// ── Running ─────────────────────────────────────────────────────────────────────────────────

const runType = f.select(
  'runType',
  'Run type',
  opts('Easy', 'Long run', 'Tempo', 'Intervals', 'Race', 'Recovery', 'Trail', 'Treadmill'),
)

export const running: SkillDefinition = {
  key: 'running',
  name: 'Running',
  icon: 'footprints',
  category: 'fitness',
  description: 'Distance, time and pace, with run type, climbing and heart rate.',
  weights: { endurance: 1, discipline: 0.3 },
  legacyMode: 'timeAmount',
  unit: 'km',
  xpPerUnit: 20,
  fields: [
    f.duration({ basic: true, required: true, presets: [20, 30, 45, 60] }),
    f.amount('Distance', 'km', { basic: true, step: 0.01, presets: [5, 10, 21.1] }),
    runType,
    elevation,
    heartRate,
    feel,
  ],
  xp: (v, ctx) => ({
    base: timeXp(v, ctx) + (num(v, 'amount') ?? 0) * ctx.xpPerUnit,
    effort: effortOf(v, 0),
    primary: num(v, 'amount'),
  }),
  summary: (v) => {
    const d = num(v, 'amount')
    const m = num(v, 'minutes')
    return line(
      d && fmt.km(d),
      m && fmt.hours(m),
      d && m && fmt.pace(m / d),
      optionLabel(runType, str(v, 'runType')),
    )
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

// ── Cycling ─────────────────────────────────────────────────────────────────────────────────

const rideType = f.select(
  'rideType',
  'Ride type',
  opts('Commute', 'Road', 'Gravel', 'Mountain bike', 'Indoor trainer', 'Spin class'),
)
const speed = (e: LoggedEntry) => {
  const d = km(e)
  const m = num(e.values, 'minutes')
  return d && m ? d / (m / 60) : null
}

export const cycling: SkillDefinition = {
  key: 'cycling',
  name: 'Cycling',
  icon: 'bike',
  category: 'fitness',
  description: 'Distance, time and speed, with ride type and climbing.',
  weights: { endurance: 1 },
  legacyMode: 'timeAmount',
  unit: 'km',
  xpPerUnit: 5,
  fields: [
    f.duration({ basic: true, required: true }),
    f.amount('Distance', 'km', { basic: true, step: 0.1, presets: [10, 25, 50] }),
    rideType,
    elevation,
    heartRate,
  ],
  xp: (v, ctx) => ({
    base: timeXp(v, ctx) + (num(v, 'amount') ?? 0) * ctx.xpPerUnit,
    effort: effortOf(v, 0),
    primary: num(v, 'amount'),
  }),
  summary: (v) => {
    const d = num(v, 'amount')
    const m = num(v, 'minutes')
    return line(
      d && fmt.km(d),
      m && fmt.hours(m),
      d && m && `${fmt.n(d / (m / 60), 1)} km/h`,
      optionLabel(rideType, str(v, 'rideType')),
    )
  },
  stats: [
    { key: 'distance', label: 'Total distance', compute: (es) => fmt.km(sum(es, km)) },
    common.sessions('Rides'),
    {
      key: 'longest',
      label: 'Longest ride',
      compute: (es) => (max(es, km) ? fmt.km(max(es, km)!) : null),
    },
    {
      key: 'speed',
      label: 'Fastest average',
      compute: (es) => {
        const s = max(es, (e) => speed(e) ?? undefined)
        return s ? `${fmt.n(s, 1)} km/h` : null
      },
    },
    {
      key: 'climb',
      label: 'Total climbing',
      compute: (es) =>
        sum(es, (e) => num(e.values, 'elevation'))
          ? fmt.m(sum(es, (e) => num(e.values, 'elevation')))
          : null,
    },
  ],
  charts: [
    { type: 'weekly', title: 'Distance per week', value: (e) => km(e) ?? 0, format: fmt.km },
    {
      type: 'series',
      title: 'Average speed per ride',
      value: speed,
      format: (n) => `${fmt.n(n, 1)} km/h`,
    },
  ],
  milestones: [
    common.best('50k', 'A 50 km ride', 50, km),
    common.best('100k', 'A 100 km ride', 100, km),
    common.total('1000k', '1,000 km in total', 1000, km),
    common.total('climb', '10,000 m climbed', 10000, (e) => num(e.values, 'elevation')),
  ],
}

// ── Swimming ────────────────────────────────────────────────────────────────────────────────

const stroke = f.select(
  'stroke',
  'Main stroke',
  opts('Freestyle', 'Breaststroke', 'Backstroke', 'Butterfly', 'Mixed / IM', 'Drills'),
)
const pool = f.select('pool', 'Pool', [
  { value: '25', label: '25 m' },
  { value: '50', label: '50 m' },
  { value: 'open', label: 'Open water' },
])
const metres = (e: LoggedEntry) => num(e.values, 'metres')
const per100 = (e: LoggedEntry) => {
  const d = metres(e)
  const m = num(e.values, 'minutes')
  return d && m && d >= 200 ? m / (d / 100) : null
}

export const swimming: SkillDefinition = {
  key: 'swimming',
  name: 'Swimming',
  icon: 'waves',
  category: 'fitness',
  description: 'Time and distance, with stroke, pool and pace per 100 m.',
  weights: { endurance: 1, strength: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true }),
    f.number('metres', 'Distance', {
      basic: true,
      unit: 'm',
      step: 25,
      presets: [1000, 1500, 2000],
    }),
    stroke,
    pool,
    feel,
  ],
  xp: (v, ctx) => ({
    base: timeXp(v, ctx) + ((num(v, 'metres') ?? 0) / 100) * 4,
    effort: effortOf(v, 0),
    primary: num(v, 'metres'),
  }),
  summary: (v) => {
    const d = num(v, 'metres')
    const m = num(v, 'minutes')
    return line(
      d && fmt.m(d),
      m && fmt.hours(m),
      d && m && d >= 200 && fmt.pace(m / (d / 100), '100 m'),
      optionLabel(stroke, str(v, 'stroke')),
    )
  },
  stats: [
    {
      key: 'distance',
      label: 'Total distance',
      compute: (es) => (sum(es, metres) ? fmt.km(sum(es, metres) / 1000) : null),
    },
    common.sessions('Swims'),
    {
      key: 'longest',
      label: 'Longest swim',
      compute: (es) => (max(es, metres) ? fmt.m(max(es, metres)!) : null),
    },
    {
      key: 'pace',
      label: 'Best pace',
      compute: (es) => {
        const p = es.map(per100).filter((x): x is number => x !== null)
        return p.length ? fmt.pace(Math.min(...p), '100 m') : null
      },
    },
  ],
  charts: [
    { type: 'weekly', title: 'Metres per week', value: (e) => metres(e) ?? 0, format: fmt.m },
    {
      type: 'series',
      title: 'Pace per 100 m',
      value: per100,
      format: (n) => fmt.pace(n, '100 m'),
      lowerIsBetter: true,
    },
  ],
  milestones: [
    common.best('1k', 'A 1 km swim', 1000, metres),
    common.best('2k', 'A 2 km swim', 2000, metres),
    common.once('open', 'An open-water swim', (e) => e.values.pool === 'open'),
    common.total('50k', '50 km in total', 50000, metres),
  ],
}

// ── Strength Training ───────────────────────────────────────────────────────────────────────

const strengthFocus = f.select(
  'focus',
  'Focus',
  opts(
    'Full body',
    'Upper body',
    'Lower body',
    'Core',
    'Bodyweight circuit',
    'Kettlebell',
    'Bands',
  ),
)

export const strength: SkillDefinition = {
  key: 'strength',
  name: 'Strength Training',
  icon: 'dumbbell',
  category: 'fitness',
  description:
    'General strength work at home or anywhere: focus, sets and effort. Use Gym for a full lifting log.',
  difficulty: 'hard',
  weights: { strength: 1, discipline: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true }),
    strengthFocus,
    f.number('sets', 'Sets', { prefill: false }),
    rpe,
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx), effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(strengthFocus, str(v, 'focus')),
      num(v, 'sets') && `${num(v, 'sets')} sets`,
    ),
  stats: [
    common.sessions(),
    common.time(),
    common.favourite(strengthFocus, 'Most common focus'),
    {
      key: 'rpe',
      label: 'Average effort',
      compute: (es) => {
        const r = es.map((e) => num(e.values, 'rpe')).filter((x): x is number => x !== undefined)
        return r.length ? `${fmt.n(r.reduce((a, b) => a + b, 0) / r.length, 1)} / 10` : null
      },
    },
  ],
  charts: [common.minutesPerWeek(), common.countBy(strengthFocus, 'Sessions by focus')],
  milestones: [
    common.sessionsMilestone(10),
    common.sessionsMilestone(50),
    common.sessionsMilestone(100),
  ],
}

// ── Yoga ────────────────────────────────────────────────────────────────────────────────────

const yogaStyle = f.select(
  'style',
  'Style',
  opts('Hatha', 'Vinyasa', 'Yin', 'Ashtanga', 'Restorative', 'Power', 'Mobility flow'),
)

export const yoga: SkillDefinition = {
  key: 'yoga',
  name: 'Yoga',
  icon: 'flower',
  category: 'fitness',
  description: 'Time, style and setting, with focus areas and how calm you felt.',
  weights: { endurance: 0.5, discipline: 0.5 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [15, 30, 45, 60, 75] }),
    yogaStyle,
    f.select('setting', 'Setting', opts('Class', 'Home', 'Online video')),
    f.multi(
      'focus',
      'Focus',
      opts('Hips', 'Back', 'Shoulders', 'Hamstrings', 'Balance', 'Core', 'Full body'),
    ),
    f.rating('calm', 'Calm afterwards'),
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx), effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(yogaStyle, str(v, 'style')),
    ),
  stats: [
    common.sessions(),
    common.time(),
    common.longest(),
    common.favourite(yogaStyle, 'Favourite style'),
  ],
  charts: [common.minutesPerWeek(), common.countBy(yogaStyle, 'Sessions by style')],
  milestones: [
    common.hoursMilestone(10),
    common.sessionsMilestone(50),
    common.sessionsMilestone(100),
  ],
}

// ── Climbing ────────────────────────────────────────────────────────────────────────────────

const V_GRADES = Array.from({ length: 13 }, (_, i) => ({ value: `v${i}`, label: `V${i}` }))
const ROUTE_GRADES = [
  '4',
  '5a',
  '5b',
  '5c',
  '6a',
  '6a+',
  '6b',
  '6b+',
  '6c',
  '6c+',
  '7a',
  '7a+',
  '7b',
  '7b+',
  '7c',
  '7c+',
  '8a',
  '8a+',
  '8b',
  '8b+',
  '8c',
].map((g) => ({ value: g, label: g }))
const gradeIndex = (grades: { value: string }[], v: string | undefined) =>
  v ? grades.findIndex((g) => g.value === v) : -1
const boulder = f.select('boulder', 'Hardest boulder', V_GRADES, { prefill: false })
const route = f.select('route', 'Hardest route', ROUTE_GRADES, { prefill: false })
const sends = (e: LoggedEntry) => num(e.values, 'sends')

export const climbing: SkillDefinition = {
  key: 'climbing',
  name: 'Climbing',
  icon: 'mountain',
  category: 'fitness',
  description: 'Time, discipline and venue, with your hardest boulder and route grades and sends.',
  difficulty: 'hard',
  weights: { strength: 0.8, endurance: 0.4 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [60, 90, 120] }),
    f.select('discipline', 'Discipline', opts('Bouldering', 'Top rope', 'Lead', 'Trad')),
    f.select('venue', 'Venue', opts('Indoor', 'Outdoor')),
    boulder,
    route,
    f.number('sends', 'Problems or routes sent', { prefill: false }),
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx) + (num(v, 'sends') ?? 0) * 5, effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'boulder') && optionLabel(boulder, str(v, 'boulder')),
      str(v, 'route') && optionLabel(route, str(v, 'route')),
      num(v, 'sends') && `${num(v, 'sends')} sends`,
    ),
  stats: [
    common.sessions(),
    {
      key: 'boulder',
      label: 'Hardest boulder',
      compute: (es) => {
        const i = Math.max(-1, ...es.map((e) => gradeIndex(V_GRADES, str(e.values, 'boulder'))))
        return i >= 0 ? V_GRADES[i]!.label : null
      },
    },
    {
      key: 'route',
      label: 'Hardest route',
      compute: (es) => {
        const i = Math.max(-1, ...es.map((e) => gradeIndex(ROUTE_GRADES, str(e.values, 'route'))))
        return i >= 0 ? ROUTE_GRADES[i]!.label : null
      },
    },
    {
      key: 'sends',
      label: 'Total sends',
      compute: (es) => (sum(es, sends) ? fmt.n(sum(es, sends)) : null),
    },
  ],
  charts: [
    {
      type: 'series',
      title: 'Hardest boulder per session',
      value: (e) => {
        const i = gradeIndex(V_GRADES, str(e.values, 'boulder'))
        return i >= 0 ? i : null
      },
      format: (n) => `V${n}`,
    },
    {
      type: 'weekly',
      title: 'Sends per week',
      value: (e) => sends(e) ?? 0,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [
    common.best('v3', 'First V3', 3, (e) =>
      Math.max(0, gradeIndex(V_GRADES, str(e.values, 'boulder'))),
    ),
    common.best('v5', 'First V5', 5, (e) =>
      Math.max(0, gradeIndex(V_GRADES, str(e.values, 'boulder'))),
    ),
    common.best('6a', 'First 6a route', gradeIndex(ROUTE_GRADES, '6a'), (e) =>
      Math.max(0, gradeIndex(ROUTE_GRADES, str(e.values, 'route'))),
    ),
    common.best('7a', 'First 7a route', gradeIndex(ROUTE_GRADES, '7a'), (e) =>
      Math.max(0, gradeIndex(ROUTE_GRADES, str(e.values, 'route'))),
    ),
    common.total('sends100', '100 sends', 100, sends),
  ],
}

// ── Walking ─────────────────────────────────────────────────────────────────────────────────

const walkType = f.select('walkType', 'Type', opts('Walk', 'Hike', 'Commute', 'Dog walk'))
const steps = (e: LoggedEntry) => num(e.values, 'amount')

export const walking: SkillDefinition = {
  key: 'walking',
  name: 'Walking',
  icon: 'footprints',
  category: 'fitness',
  description: 'Steps, with time, distance and climbing for walks and hikes.',
  weights: { endurance: 0.6 },
  legacyMode: 'amount',
  unit: 'steps',
  xpPerUnit: 0.01,
  fields: [
    f.amount('Steps', 'steps', { basic: true, step: 100, presets: [5000, 10000, 15000] }),
    f.duration(),
    f.number('distance', 'Distance', { unit: 'km', step: 0.1, prefill: false }),
    walkType,
    elevation,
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
      num(v, 'distance') && fmt.km(num(v, 'distance')!),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(walkType, str(v, 'walkType')),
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
    {
      key: 'km',
      label: 'Distance',
      compute: (es) =>
        sum(es, (e) => num(e.values, 'distance'))
          ? fmt.km(sum(es, (e) => num(e.values, 'distance')))
          : null,
    },
    {
      key: 'hikes',
      label: 'Hikes',
      compute: (es) => fmt.n(es.filter((e) => e.values.walkType === 'hike').length),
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
    common.once('hike', 'First hike', (e) => e.values.walkType === 'hike'),
    common.total('million', 'A million steps', 1_000_000, steps),
  ],
}

// ── Martial Arts ────────────────────────────────────────────────────────────────────────────

const art = f.select(
  'art',
  'Art',
  opts(
    'Boxing',
    'Kickboxing',
    'Brazilian jiu-jitsu',
    'Judo',
    'Karate',
    'Taekwondo',
    'Muay Thai',
    'MMA',
    'Wrestling',
  ),
  { editable: true },
)
const martialSession = f.select(
  'session',
  'Session',
  opts('Technique', 'Drilling', 'Sparring / rolling', 'Conditioning', 'Competition', 'Grading'),
)
const rounds = (e: LoggedEntry) => num(e.values, 'rounds')

export const martial: SkillDefinition = {
  key: 'martial',
  name: 'Martial Arts',
  icon: 'swords',
  category: 'fitness',
  description: 'Mat time by art and session type, with sparring rounds, competitions and gradings.',
  difficulty: 'hard',
  weights: { strength: 0.6, discipline: 0.6 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [60, 90, 120] }),
    art,
    martialSession,
    f.number('rounds', 'Rounds', { prefill: false }),
    rpe,
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx), effort: effortOf(v, 0) }),
  summary: (v, ctx) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(art, str(v, 'art'), ctx),
      optionLabel(martialSession, str(v, 'session')),
      num(v, 'rounds') && `${num(v, 'rounds')} rounds`,
    ),
  stats: [
    common.sessions(),
    common.time('Mat time'),
    {
      key: 'rounds',
      label: 'Sparring rounds',
      compute: (es) => (sum(es, rounds) ? fmt.n(sum(es, rounds)) : null),
    },
    {
      key: 'comps',
      label: 'Competitions',
      compute: (es) => fmt.n(es.filter((e) => e.values.session === 'competition').length),
    },
  ],
  charts: [common.minutesPerWeek(), common.countBy(martialSession, 'Sessions by type')],
  milestones: [
    common.hoursMilestone(50),
    common.sessionsMilestone(100),
    common.once('comp', 'First competition', (e) => e.values.session === 'competition'),
    common.once('grading', 'First grading', (e) => e.values.session === 'grading'),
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
