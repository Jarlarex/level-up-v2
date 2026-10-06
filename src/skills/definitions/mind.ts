import {
  bool,
  common,
  effortOf,
  f,
  fmt,
  line,
  num,
  opts,
  optionLabel,
  str,
  sum,
  textBreakdown,
  thisMonth,
  timeOnly,
  timeXp,
  topText,
  STUDY_FIELD,
  isStudy,
} from '../helpers'
import type { LoggedEntry, SkillDefinition } from '../types'

// ── Reading ─────────────────────────────────────────────────────────────────────────────────

const genre = f.select(
  'genre',
  'Genre',
  opts(
    'Fiction',
    'Non-fiction',
    'Biography',
    'Faith',
    'Self-development',
    'History',
    'Science',
    'Poetry',
  ),
)
const pages = (e: LoggedEntry) => num(e.values, 'amount')

export const reading: SkillDefinition = {
  key: 'reading',
  name: 'Reading',
  icon: 'book',
  category: 'mind',
  description: 'Pages by book, with format, genre and books finished.',
  weights: { intellect: 1 },
  legacyMode: 'amount',
  unit: 'pages',
  xpPerUnit: 3,
  fields: [
    f.amount('Pages', 'pages', { basic: true, required: false, presets: [10, 20, 30, 50] }),
    f.text('book', 'Book', { basic: true, placeholder: 'Title' }),
    f.duration({ prefill: false }),
    f.select('format', 'Format', opts('Paper', 'E-reader', 'Audiobook')),
    genre,
    f.toggle('finished', 'Finished the book'),
  ],
  requireAny: ['amount', 'minutes'],
  xp: (v, ctx) => {
    const p = num(v, 'amount')
    return p !== undefined
      ? {
          base: p * ctx.xpPerUnit,
          effort: effortOf(v, (p * ctx.xpPerUnit) / ctx.timeRate),
          primary: p,
        }
      : timeOnly(v, ctx)
  },
  summary: (v) =>
    line(
      num(v, 'amount') && `${fmt.n(num(v, 'amount')!)} pages`,
      str(v, 'book'),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      bool(v, 'finished') && 'finished',
    ),
  stats: [
    { key: 'pages', label: 'Total pages', compute: (es) => fmt.n(sum(es, pages)) },
    {
      key: 'finished',
      label: 'Books finished',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'finished')).length),
    },
    {
      key: 'month',
      label: 'Pages this month',
      compute: (es, ctx) => fmt.n(sum(thisMonth(es, ctx.today), pages)),
    },
    {
      key: 'avg',
      label: 'Average per sitting',
      compute: (es) => (es.length ? `${fmt.n(sum(es, pages) / es.length)} pages` : null),
    },
    {
      key: 'current',
      label: 'Current book',
      compute: (es) =>
        es[0] && !bool(es[0].values, 'finished') ? (str(es[0].values, 'book') ?? null) : null,
    },
  ],
  charts: [
    {
      type: 'weekly',
      title: 'Pages per week',
      value: (e) => pages(e) ?? 0,
      format: (n) => fmt.n(n),
    },
    {
      type: 'breakdown',
      title: 'Pages by genre',
      key: (e) => optionLabel(genre, str(e.values, 'genre')),
      value: (e) => pages(e) ?? 0,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [
    common.once('first', 'First book finished', (e) => bool(e.values, 'finished')),
    {
      id: 'books10',
      label: '10 books finished',
      progress: (es) => ({
        current: es.filter((e) => bool(e.values, 'finished')).length,
        target: 10,
      }),
    },
    {
      id: 'books50',
      label: '50 books finished',
      progress: (es) => ({
        current: es.filter((e) => bool(e.values, 'finished')).length,
        target: 50,
      }),
    },
    common.total('pages5000', '5,000 pages', 5000, pages),
  ],
}

// ── Language Learning ───────────────────────────────────────────────────────────────────────

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => ({ value: l.toLowerCase(), label: l }))
const levelAt = (es: LoggedEntry[]) =>
  Math.max(-1, ...es.map((e) => CEFR.findIndex((c) => c.value === e.values.level)))

export const language: SkillDefinition = {
  key: 'language',
  name: 'Language Learning',
  icon: 'languages',
  category: 'mind',
  description: 'Time by language, and your CEFR level when it changes. Your app keeps the lessons.',
  weights: { intellect: 0.8, charisma: 0.3 },
  legacyMode: 'time',
  scoreboard: true,
  fields: [
    f.duration({ basic: true, required: true, presets: [10, 15, 30, 45, 60] }),
    f.text('language', 'Language', { placeholder: 'e.g. Spanish' }),
    f.select('level', 'Level now', CEFR),
    STUDY_FIELD,
  ],
  // Words left the form; sessions that noted them keep the XP they earned.
  xp: (v, ctx) => ({ base: timeXp(v, ctx) + (num(v, 'words') ?? 0), effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'language'),
      isStudy(v) && 'study',
    ),
  stats: [
    common.time(),
    common.sessions(),
    common.studyTime(),
    {
      key: 'level',
      label: 'Current level',
      compute: (es) => (levelAt(es) >= 0 ? CEFR[levelAt(es)]!.label : null),
    },
  ],
  charts: [common.minutesPerWeek(), textBreakdown('language', 'Time by language')],
  milestones: [
    common.hoursMilestone(10),
    common.hoursMilestone(50),
    common.hoursMilestone(100),
    {
      id: 'b1',
      label: 'Reached B1',
      progress: (es) => ({ current: Math.max(0, levelAt(es) + 1), target: 3 }),
    },
    {
      id: 'b2',
      label: 'Reached B2',
      progress: (es) => ({ current: Math.max(0, levelAt(es) + 1), target: 4 }),
    },
  ],
}

// ── Programming ─────────────────────────────────────────────────────────────────────────────

const codeActivity = f.select(
  'activity',
  'Activity',
  opts('New features', 'Bug fixing', 'Learning', 'Code review', 'Open source', 'Exercises'),
)

export const programming: SkillDefinition = {
  key: 'programming',
  name: 'Programming',
  icon: 'code',
  category: 'mind',
  description: 'Time by project and activity, with your stack and commits.',
  weights: { intellect: 1, creativity: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 90, 120] }),
    f.text('project', 'Project'),
    f.text('stack', 'Language or stack', { placeholder: 'e.g. TypeScript' }),
    codeActivity,
    STUDY_FIELD,
    f.number('commits', 'Commits', { prefill: false }),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'project'),
      optionLabel(codeActivity, str(v, 'activity')),
      isStudy(v) && 'study',
      num(v, 'commits') && `${num(v, 'commits')} commits`,
    ),
  stats: [
    common.time('Hours'),
    common.sessions(),
    common.studyTime(),
    {
      key: 'commits',
      label: 'Commits',
      compute: (es) => fmt.n(sum(es, (e) => num(e.values, 'commits'))),
    },
    {
      key: 'project',
      label: 'Most-worked project',
      compute: (es) => topText(es, 'project', (e) => num(e.values, 'minutes') ?? 0),
    },
  ],
  charts: [common.minutesPerWeek(), common.timeBy(codeActivity, 'Time by activity')],
  milestones: [
    common.hoursMilestone(100),
    common.hoursMilestone(500),
    common.once(
      'oss',
      'First open-source contribution',
      (e) => e.values.activity === 'open-source',
    ),
  ],
}
