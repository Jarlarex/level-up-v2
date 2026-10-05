import {
  avg,
  bool,
  common,
  effortOf,
  f,
  fmt,
  line,
  max,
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
const languageActivity = f.select(
  'activity',
  'Activity',
  opts(
    'App lesson',
    'Class',
    'Conversation',
    'Reading',
    'Listening',
    'Writing',
    'Vocabulary review',
    'Grammar',
  ),
)
const words = (e: LoggedEntry) => num(e.values, 'words')
const levelAt = (es: LoggedEntry[]) =>
  Math.max(-1, ...es.map((e) => CEFR.findIndex((c) => c.value === e.values.level)))

export const language: SkillDefinition = {
  key: 'language',
  name: 'Language Learning',
  icon: 'languages',
  category: 'mind',
  description: 'Time by activity, new words, conversation practice and your CEFR level.',
  weights: { intellect: 0.8, charisma: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [10, 15, 30, 45, 60] }),
    f.text('language', 'Language', { placeholder: 'e.g. Spanish' }),
    languageActivity,
    f.number('words', 'New words learnt', { prefill: false }),
    f.select('level', 'Level now', CEFR),
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx) + (num(v, 'words') ?? 0), effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'language'),
      optionLabel(languageActivity, str(v, 'activity')),
      num(v, 'words') && `${num(v, 'words')} new words`,
    ),
  stats: [
    common.time(),
    common.sessions(),
    { key: 'words', label: 'Words learnt', compute: (es) => fmt.n(sum(es, words)) },
    {
      key: 'talk',
      label: 'Conversation time',
      compute: (es) =>
        fmt.hours(
          sum(
            es.filter((e) => e.values.activity === 'conversation'),
            (e) => num(e.values, 'minutes'),
          ),
        ),
    },
    {
      key: 'level',
      label: 'Current level',
      compute: (es) => (levelAt(es) >= 0 ? CEFR[levelAt(es)]!.label : null),
    },
  ],
  charts: [common.minutesPerWeek(), common.timeBy(languageActivity, 'Time by activity')],
  milestones: [
    common.total('words100', '100 words', 100, words),
    common.total('words1000', '1,000 words', 1000, words),
    {
      id: 'talk10',
      label: '10 hours of conversation',
      progress: (es) => ({
        current:
          sum(
            es.filter((e) => e.values.activity === 'conversation'),
            (e) => num(e.values, 'minutes'),
          ) / 60,
        target: 10,
      }),
    },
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
    common.time('Hours'),
    common.sessions(),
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

// ── Studying ────────────────────────────────────────────────────────────────────────────────

export const studying: SkillDefinition = {
  key: 'studying',
  name: 'Studying',
  icon: 'cap',
  category: 'mind',
  description: 'Time by subject and method, with pomodoros and focus.',
  weights: { intellect: 1, discipline: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [25, 50, 90, 120] }),
    f.text('subject', 'Subject'),
    f.select(
      'method',
      'Method',
      opts(
        'Notes',
        'Practice questions',
        'Flashcards',
        'Past papers',
        'Lectures',
        'Group study',
        'Revision',
      ),
    ),
    f.number('pomodoros', 'Pomodoros', { prefill: false }),
    f.rating('focus', 'Focus'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'subject'),
      num(v, 'pomodoros') && `${num(v, 'pomodoros')} pomodoros`,
    ),
  stats: [
    common.time('Hours'),
    {
      key: 'subject',
      label: 'Most-studied subject',
      compute: (es) => topText(es, 'subject', (e) => num(e.values, 'minutes') ?? 0),
    },
    {
      key: 'focus',
      label: 'Average focus',
      compute: (es) => (avg(es, 'focus') ? `${fmt.n(avg(es, 'focus')!, 1)} / 5` : null),
    },
    {
      key: 'pomodoros',
      label: 'Pomodoros',
      compute: (es) => fmt.n(sum(es, (e) => num(e.values, 'pomodoros'))),
    },
  ],
  charts: [common.minutesPerWeek(), textBreakdown('subject', 'Time by subject')],
  milestones: [
    common.hoursMilestone(50),
    common.total('pom100', '100 pomodoros', 100, (e) => num(e.values, 'pomodoros')),
  ],
}

// ── Chess ───────────────────────────────────────────────────────────────────────────────────

const games = (e: LoggedEntry) => num(e.values, 'games') ?? 1
const rating = (e: LoggedEntry) => num(e.values, 'rating')

export const chess: SkillDefinition = {
  key: 'chess',
  name: 'Chess',
  icon: 'brain',
  category: 'mind',
  description: 'Games by time control, results, rating and puzzles.',
  weights: { intellect: 1 },
  legacyMode: 'session',
  sessionXp: 40,
  fields: [
    f.number('games', 'Games', { basic: true, min: 1, default: 1, presets: [1, 3, 5, 10] }),
    f.select(
      'control',
      'Time control',
      opts('Bullet', 'Blitz', 'Rapid', 'Classical', 'Correspondence'),
    ),
    f.select('where', 'Where', opts('Online', 'Over the board')),
    f.number('wins', 'Wins', { prefill: false }),
    f.number('draws', 'Draws', { prefill: false }),
    f.number('losses', 'Losses', { prefill: false }),
    f.number('rating', 'Rating afterwards', { step: 1, prefill: false }),
    f.number('puzzles', 'Puzzles solved', { prefill: false }),
    f.duration({ prefill: false }),
  ],
  xp: (v, ctx) => {
    if (num(v, 'minutes') !== undefined) return { base: timeXp(v, ctx), effort: num(v, 'minutes')! }
    const flat = ctx.sessionXp ?? 40
    const base = flat + Math.max(0, (num(v, 'games') ?? 1) - 1) * 15 + (num(v, 'puzzles') ?? 0) * 2
    return { base, effort: base / ctx.timeRate }
  },
  summary: (v) => {
    const w = num(v, 'wins') ?? 0
    const d = num(v, 'draws') ?? 0
    const l = num(v, 'losses') ?? 0
    return line(
      `${num(v, 'games') ?? 1} ${(num(v, 'games') ?? 1) === 1 ? 'game' : 'games'}`,
      w + d + l > 0 && `+${w} =${d} −${l}`,
      num(v, 'rating') && `rated ${num(v, 'rating')}`,
      num(v, 'puzzles') && `${num(v, 'puzzles')} puzzles`,
    )
  },
  stats: [
    { key: 'games', label: 'Games', compute: (es) => fmt.n(sum(es, games)) },
    {
      key: 'winRate',
      label: 'Win rate',
      compute: (es) => {
        const w = sum(es, (e) => num(e.values, 'wins'))
        const t =
          w + sum(es, (e) => num(e.values, 'draws')) + sum(es, (e) => num(e.values, 'losses'))
        return t ? fmt.pct(w / t) : null
      },
    },
    {
      key: 'rating',
      label: 'Current rating',
      compute: (es) => (es.find(rating) ? fmt.n(rating(es.find(rating)!)!) : null),
    },
    {
      key: 'peak',
      label: 'Peak rating',
      compute: (es) => (max(es, rating) ? fmt.n(max(es, rating)!) : null),
    },
    {
      key: 'puzzles',
      label: 'Puzzles solved',
      compute: (es) => fmt.n(sum(es, (e) => num(e.values, 'puzzles'))),
    },
  ],
  charts: [
    { type: 'series', title: 'Rating', value: (e) => rating(e) ?? null, format: (n) => fmt.n(n) },
    { type: 'weekly', title: 'Games per week', value: games, format: (n) => fmt.n(n) },
  ],
  milestones: [
    common.total('games100', '100 games', 100, games),
    common.best('r1200', 'Rated 1,200', 1200, rating),
    common.best('r1500', 'Rated 1,500', 1500, rating),
    common.best('r1800', 'Rated 1,800', 1800, rating),
    common.total('puz500', '500 puzzles', 500, (e) => num(e.values, 'puzzles')),
  ],
}

// ── Mathematics ─────────────────────────────────────────────────────────────────────────────

const problems = (e: LoggedEntry) => num(e.values, 'problems')

export const math: SkillDefinition = {
  key: 'math',
  name: 'Mathematics',
  icon: 'brain',
  category: 'mind',
  description: 'Time by topic and activity, with problems solved.',
  difficulty: 'hard',
  weights: { intellect: 1 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true }),
    f.text('topic', 'Topic', { placeholder: 'e.g. Linear algebra' }),
    f.select(
      'activity',
      'Activity',
      opts('Problem sets', 'Theory', 'Proofs', 'Competition practice', 'Course'),
    ),
    f.number('problems', 'Problems solved', { prefill: false }),
  ],
  xp: (v, ctx) => ({
    base: timeXp(v, ctx) + (num(v, 'problems') ?? 0) * 2,
    effort: effortOf(v, 0),
  }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'topic'),
      num(v, 'problems') && `${num(v, 'problems')} problems`,
    ),
  stats: [
    common.time('Hours'),
    { key: 'problems', label: 'Problems solved', compute: (es) => fmt.n(sum(es, problems)) },
    {
      key: 'topic',
      label: 'Most-studied topic',
      compute: (es) => topText(es, 'topic', (e) => num(e.values, 'minutes') ?? 0),
    },
  ],
  charts: [
    common.minutesPerWeek(),
    {
      type: 'weekly',
      title: 'Problems per week',
      value: (e) => problems(e) ?? 0,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [common.total('p100', '100 problems', 100, problems), common.hoursMilestone(50)],
}

// ── Online Course ───────────────────────────────────────────────────────────────────────────

const lessons = (e: LoggedEntry) => num(e.values, 'lessons') ?? 1

export const courses: SkillDefinition = {
  key: 'courses',
  name: 'Online Course',
  icon: 'cap',
  category: 'mind',
  description: 'Lessons by course and platform, with courses finished and certificates.',
  weights: { intellect: 0.8, discipline: 0.3 },
  legacyMode: 'session',
  fields: [
    f.number('lessons', 'Lessons completed', {
      basic: true,
      min: 1,
      default: 1,
      presets: [1, 2, 3, 5],
    }),
    f.text('course', 'Course', { basic: true }),
    f.duration({ prefill: false }),
    f.text('platform', 'Platform', { placeholder: 'e.g. Coursera' }),
    f.toggle('finished', 'Finished the course'),
    f.toggle('certificate', 'Certificate earned'),
  ],
  xp: (v, ctx) => {
    if (num(v, 'minutes') !== undefined) return { base: timeXp(v, ctx), effort: num(v, 'minutes')! }
    const flat = ctx.sessionXp ?? 50
    const base = flat + Math.max(0, (num(v, 'lessons') ?? 1) - 1) * 20
    return { base, effort: base / ctx.timeRate }
  },
  summary: (v) =>
    line(
      `${num(v, 'lessons') ?? 1} ${(num(v, 'lessons') ?? 1) === 1 ? 'lesson' : 'lessons'}`,
      str(v, 'course'),
      bool(v, 'finished') && 'course finished',
      bool(v, 'certificate') && 'certificate',
    ),
  stats: [
    { key: 'lessons', label: 'Lessons', compute: (es) => fmt.n(sum(es, lessons)) },
    {
      key: 'done',
      label: 'Courses finished',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'finished')).length),
    },
    {
      key: 'certs',
      label: 'Certificates',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'certificate')).length),
    },
    common.time('Hours'),
  ],
  charts: [{ type: 'weekly', title: 'Lessons per week', value: lessons, format: (n) => fmt.n(n) }],
  milestones: [
    common.once('done', 'First course finished', (e) => bool(e.values, 'finished')),
    common.once('cert', 'First certificate', (e) => bool(e.values, 'certificate')),
    common.total('l100', '100 lessons', 100, lessons),
  ],
}
