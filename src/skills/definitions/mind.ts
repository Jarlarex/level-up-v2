import {
  bool,
  common,
  effortOf,
  f,
  fmt,
  line,
  num,
  opts,
  tags,
  optionLabel,
  str,
  sum,
  textBreakdown,
  thisMonth,
  timeOnly,
  timeXp,
  topText,
  distinctText,
  minutesOf,
} from '../helpers'
import type { LoggedEntry, SkillDefinition } from '../types'

// ── Reading ─────────────────────────────────────────────────────────────────────────────────

// Tags, any number per book, and the log can add its own ("Horror", "Vampires") to the list.
const genre = f.multi(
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
  { editable: true },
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
    // A title you've logged before brings its author, genre and format with it.
    f.text('book', 'Book', {
      basic: true,
      placeholder: 'Title',
      remembers: ['author', 'genre', 'format'],
    }),
    f.text('author', 'Author', { placeholder: 'Who wrote it' }),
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
      str(v, 'author'),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      bool(v, 'finished') && 'finished',
    ),
  stats: [
    { key: 'pages', label: 'Total pages', field: 'amount', compute: (es) => fmt.n(sum(es, pages)) },
    {
      key: 'finished',
      label: 'Books finished',
      field: 'finished',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'finished')).length),
    },
    {
      key: 'month',
      label: 'Pages this month',
      field: 'amount',
      compute: (es, ctx) => fmt.n(sum(thisMonth(es, ctx.today), pages)),
    },
    {
      key: 'avg',
      label: 'Average per sitting',
      field: 'amount',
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
      key: (e, ctx) => tags(e.values, 'genre').map((g) => optionLabel(genre, g, ctx) ?? g),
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

export const languageLearning: SkillDefinition = {
  key: 'language-learning',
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
  ],
  // Words left the form; sessions that noted them keep the XP they earned.
  xp: (v, ctx) => ({ base: timeXp(v, ctx) + (num(v, 'words') ?? 0), effort: effortOf(v, 0) }),
  summary: (v) => line(num(v, 'minutes') && fmt.hours(num(v, 'minutes')!), str(v, 'language')),
  stats: [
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
    f.number('commits', 'Commits', { prefill: false }),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'project'),
      optionLabel(codeActivity, str(v, 'activity')),
      num(v, 'commits') && `${num(v, 'commits')} commits`,
    ),
  stats: [
    {
      key: 'commits',
      label: 'Commits',
      field: 'commits',
      compute: (es) => fmt.n(sum(es, (e) => num(e.values, 'commits'))),
    },
    {
      key: 'project',
      label: 'Most-worked project',
      field: 'project',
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

// ── Gaming ──────────────────────────────────────────────────────────────────────────────────

const gameMode = f.select(
  'mode',
  'Mode',
  opts('Solo', 'Co-op', 'Online', 'Ranked', 'Speedrun', 'Tournament'),
)
const platform = f.select(
  'platform',
  'Platform',
  opts('PC', 'PlayStation', 'Xbox', 'Switch', 'Mobile', 'Retro'),
  { editable: true },
)
const gameResult = f.select('result', 'Result', opts('Win', 'Loss', 'Draw'), { prefill: false })
const won = (e: LoggedEntry) => e.values.result === 'win'

export const gaming: SkillDefinition = {
  key: 'gaming',
  name: 'Gaming',
  icon: 'gamepad',
  category: 'mind',
  description:
    'Time by game, platform and mode, with results and rank when you play competitively. Your launcher keeps the rest.',
  weights: { intellect: 0.6, creativity: 0.2, discipline: 0.2 },
  legacyMode: 'time',
  scoreboard: true,
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 90, 120] }),
    f.text('game', 'Game', { basic: true, suggest: true }),
    gameMode,
    platform,
    gameResult,
    f.text('rank', 'Rank afterwards', { prefill: false, placeholder: 'e.g. Gold II' }),
  ],
  // Half the standard rate: 1 XP a minute. Effort is still the full duration, so a long session
  // counts towards the long-day slow-down like any other.
  xp: (v, ctx) => ({ base: timeXp(v, ctx, 0.5), effort: effortOf(v, 0) }),
  summary: (v, ctx) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'game'),
      optionLabel(gameMode, str(v, 'mode')),
      optionLabel(platform, str(v, 'platform'), ctx),
      optionLabel(gameResult, str(v, 'result')),
      str(v, 'rank'),
    ),
  stats: [
    {
      key: 'top',
      label: 'Most played',
      field: 'game',
      compute: (es) => topText(es, 'game', (e) => minutesOf(e) ?? 0),
    },
    {
      key: 'games',
      label: 'Games played',
      field: 'game',
      compute: (es) => (distinctText(es, 'game') ? fmt.n(distinctText(es, 'game')) : null),
    },
    {
      key: 'winRate',
      label: 'Win rate',
      field: 'result',
      compute: (es) => {
        const results = es.filter((e) => str(e.values, 'result'))
        return results.length ? fmt.pct(results.filter(won).length / results.length) : null
      },
    },
    {
      key: 'rank',
      label: 'Latest rank',
      field: 'rank',
      compute: (es) => str(es.find((e) => str(e.values, 'rank'))?.values ?? {}, 'rank') ?? null,
    },
  ],
  charts: [
    common.minutesPerWeek(),
    textBreakdown('game', 'Time by game'),
    common.timeBy(gameMode, 'Time by mode'),
  ],
  milestones: [
    common.hoursMilestone(10),
    common.hoursMilestone(50),
    common.hoursMilestone(100),
    {
      id: 'games10',
      label: '10 different games',
      progress: (es) => ({ current: distinctText(es, 'game'), target: 10 }),
    },
    {
      id: 'wins25',
      label: '25 wins',
      progress: (es) => ({ current: es.filter(won).length, target: 25 }),
    },
  ],
}
