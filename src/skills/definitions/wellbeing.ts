import {
  avg,
  avgRating,
  bool,
  clock,
  common,
  f,
  fmt,
  line,
  minutesOf,
  num,
  opts,
  optionLabel,
  sessionXp,
  str,
  sum,
  timeOnly,
  withinDays,
} from '../helpers'
import type { LoggedEntry, SkillDefinition, Values } from '../types'

const minutesLine = (v: Values) => num(v, 'minutes') && fmt.hours(num(v, 'minutes')!)

// ── Wellbeing ───────────────────────────────────────────────────────────────────────────────

const practice = f.select(
  'practice',
  'Practice',
  opts(
    'Breath',
    'Body scan',
    'Loving-kindness',
    'Mindfulness',
    'Visualisation',
    'Mantra',
    'Walking',
    'Christian meditation',
  ),
)
const calmChange = (e: LoggedEntry) => {
  const b = num(e.values, 'calmBefore')
  const a = num(e.values, 'calmAfter')
  return b !== undefined && a !== undefined ? a - b : undefined
}

export const meditation: SkillDefinition = {
  key: 'meditation',
  name: 'Meditation',
  icon: 'sun',
  category: 'wellbeing',
  description: 'Sits by practice, guided or not, with how calm you felt before and after.',
  weights: { discipline: 1 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [5, 10, 15, 20, 30] }),
    practice,
    f.toggle('guided', 'Guided', { prefill: true }),
    f.rating('calmBefore', 'Calm before'),
    f.rating('calmAfter', 'Calm after'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(minutesLine(v), optionLabel(practice, str(v, 'practice')), bool(v, 'guided') && 'guided'),
  stats: [
    common.sessions(),
    common.time(),
    common.longest('Longest sit'),
    {
      key: 'calm',
      label: 'Average change in calm',
      compute: (es) => {
        const c = es.map(calmChange).filter((x): x is number => x !== undefined)
        return c.length
          ? `${c.reduce((a, b) => a + b, 0) / c.length >= 0 ? '+' : ''}${fmt.n(c.reduce((a, b) => a + b, 0) / c.length, 1)}`
          : null
      },
    },
  ],
  charts: [
    common.minutesPerWeek(),
    {
      type: 'series',
      title: 'Calm afterwards',
      value: (e) => num(e.values, 'calmAfter') ?? null,
      format: (n) => `${n} / 5`,
    },
  ],
  milestones: [
    common.best('sit20', 'A 20-minute sit', 20, minutesOf),
    common.best('sit45', 'A 45-minute sit', 45, minutesOf),
    common.sessionsMilestone(100),
    common.hoursMilestone(50),
  ],
}

const journalType = f.select(
  'type',
  'Type',
  opts('Daily reflection', 'Gratitude', 'Free writing', 'Prompt', 'Planning', 'Morning pages'),
  { basic: true },
)
const gratitude = (e: LoggedEntry) => num(e.values, 'gratitude')

export const journaling: SkillDefinition = {
  key: 'journaling',
  name: 'Journaling',
  icon: 'pen',
  category: 'wellbeing',
  description: 'Entries by type, with words, gratitude and mood.',
  weights: { discipline: 0.6, creativity: 0.4 },
  legacyMode: 'session',
  sessionXp: 30,
  fields: [
    journalType,
    f.number('words', 'Words', { step: 50, prefill: false }),
    f.number('gratitude', 'Things you’re grateful for', { prefill: false }),
    f.rating('mood', 'Mood'),
    f.duration({ prefill: false }),
  ],
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(
      optionLabel(journalType, str(v, 'type')),
      num(v, 'words') && `${fmt.n(num(v, 'words')!)} words`,
      num(v, 'gratitude') && `${num(v, 'gratitude')} gratitudes`,
    ),
  stats: [
    common.sessions('Entries'),
    {
      key: 'words',
      label: 'Words',
      compute: (es) => fmt.n(sum(es, (e) => num(e.values, 'words'))),
    },
    { key: 'grat', label: 'Gratitude items', compute: (es) => fmt.n(sum(es, gratitude)) },
    avgRating('mood', 'Average mood'),
  ],
  charts: [
    common.entriesPerWeek('Entries per week'),
    {
      type: 'series',
      title: 'Mood',
      value: (e) => num(e.values, 'mood') ?? null,
      format: (n) => `${n} / 5`,
    },
  ],
  milestones: [
    common.sessionsMilestone(30, 'entries'),
    common.total('g100', '100 gratitude items', 100, gratitude),
  ],
}

/** Hours of sleep from a bedtime and a wake time, across midnight. */
export function sleepHours(v: Values): number | undefined {
  const bed = clock(str(v, 'bedtime'))
  const wake = clock(str(v, 'wake'))
  if (bed === undefined || wake === undefined) return undefined
  return ((wake - bed + 1440) % 1440 || 1440) / 60
}
/** Bedtime as minutes from noon, so 23:30 and 00:30 average sensibly. */
const bedFromNoon = (e: LoggedEntry) => {
  const b = clock(str(e.values, 'bedtime'))
  return b === undefined ? undefined : (b - 720 + 1440) % 1440
}

export const sleep: SkillDefinition = {
  key: 'sleep',
  name: 'Early Night',
  icon: 'moon',
  category: 'wellbeing',
  description: 'Bedtime and wake time (24-hour), hours slept, quality and screens off before bed.',
  difficulty: 'easy',
  weights: { discipline: 0.8, endurance: 0.3 },
  legacyMode: 'session',
  sessionXp: 30,
  fields: [
    f.time('bedtime', 'Bedtime', { basic: true }),
    f.time('wake', 'Woke at', { basic: true }),
    f.rating('quality', 'Sleep quality'),
    f.toggle('screensOff', 'Screens off an hour before bed'),
  ],
  // Quality never changes XP, so there's nothing to game.
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(
      str(v, 'bedtime') && `bed ${str(v, 'bedtime')}`,
      str(v, 'wake') && `up ${str(v, 'wake')}`,
      sleepHours(v) && `${fmt.n(sleepHours(v)!, 1)} h`,
      bool(v, 'screensOff') && 'screens off',
    ),
  stats: [
    {
      key: 'avg',
      label: 'Average sleep',
      compute: (es) => {
        const h = es.map((e) => sleepHours(e.values)).filter((x): x is number => x !== undefined)
        return h.length ? `${fmt.n(h.reduce((a, b) => a + b, 0) / h.length, 1)} h` : null
      },
    },
    {
      key: 'bedtime',
      label: 'Average bedtime, 30 days',
      compute: (es, ctx) => {
        const b = withinDays(es, ctx.today, 30)
          .map(bedFromNoon)
          .filter((x): x is number => x !== undefined)
        return b.length ? fmt.time(b.reduce((a, c) => a + c, 0) / b.length + 720) : null
      },
    },
    {
      key: 'seven',
      label: 'Nights of 7 hours or more',
      compute: (es) => fmt.n(es.filter((e) => (sleepHours(e.values) ?? 0) >= 7).length),
    },
    common.sessions('Nights logged'),
  ],
  charts: [
    {
      type: 'series',
      title: 'Hours of sleep',
      value: (e) => sleepHours(e.values) ?? null,
      format: (n) => `${fmt.n(n, 1)} h`,
    },
    {
      type: 'series',
      title: 'Bedtime',
      value: (e) => bedFromNoon(e) ?? null,
      format: (n) => fmt.time(n + 720),
      lowerIsBetter: true,
    },
  ],
  milestones: [
    {
      id: 'seven7',
      label: '7 nights of 7 hours',
      progress: (es) => ({
        current: es.filter((e) => (sleepHours(e.values) ?? 0) >= 7).length,
        target: 7,
      }),
    },
    common.sessionsMilestone(30, 'nights'),
  ],
}

const portions = (e: LoggedEntry) => num(e.values, 'portions')

export const nutrition: SkillDefinition = {
  key: 'nutrition',
  name: 'Healthy Eating',
  icon: 'apple',
  category: 'wellbeing',
  description: 'Fruit and veg portions, water, home cooking and protein.',
  weights: { discipline: 0.8, endurance: 0.3 },
  legacyMode: 'session',
  sessionXp: 30,
  fields: [
    f.number('portions', 'Fruit and veg portions', { basic: true, presets: [3, 5, 7] }),
    f.number('water', 'Water', { unit: 'L', step: 0.25, presets: [1.5, 2, 2.5] }),
    f.toggle('homeCooked', 'Home-cooked'),
    f.toggle('noJunk', 'No junk food'),
    f.number('protein', 'Protein', { unit: 'g', step: 5, prefill: false }),
  ],
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(
      num(v, 'portions') !== undefined && `${num(v, 'portions')} portions`,
      num(v, 'water') && `${fmt.n(num(v, 'water')!, 2)} L water`,
      bool(v, 'homeCooked') && 'home-cooked',
      bool(v, 'noJunk') && 'no junk',
    ),
  stats: [
    common.sessions('Days logged'),
    {
      key: 'portions',
      label: 'Average portions',
      compute: (es) => (avg(es, 'portions') !== undefined ? fmt.n(avg(es, 'portions')!, 1) : null),
    },
    {
      key: 'five',
      label: 'Days at five a day',
      compute: (es) => fmt.n(es.filter((e) => (portions(e) ?? 0) >= 5).length),
    },
    {
      key: 'water',
      label: 'Average water',
      compute: (es) => (avg(es, 'water') !== undefined ? `${fmt.n(avg(es, 'water')!, 1)} L` : null),
    },
  ],
  charts: [
    {
      type: 'series',
      title: 'Portions per day',
      value: (e) => portions(e) ?? null,
      format: (n) => fmt.n(n),
    },
    {
      type: 'series',
      title: 'Water per day',
      value: (e) => num(e.values, 'water') ?? null,
      format: (n) => `${fmt.n(n, 1)} L`,
    },
  ],
  milestones: [
    {
      id: 'five7',
      label: 'Five a day, 7 times',
      progress: (es) => ({ current: es.filter((e) => (portions(e) ?? 0) >= 5).length, target: 7 }),
    },
    common.sessionsMilestone(30, 'days'),
  ],
}
