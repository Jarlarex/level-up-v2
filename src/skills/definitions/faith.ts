import {
  common,
  dayStreak,
  effortOf,
  f,
  fmt,
  line,
  longestDayRun,
  num,
  opts,
  optionLabel,
  str,
  sum,
  thisMonth,
  timeXp,
} from '../helpers'
import type { LoggedEntry, Option, SkillDefinition, Values } from '../types'
import { BOOKS, BOOK_BY_ID, GOSPELS, chaptersIn } from './bible'

// ── Prayer ──────────────────────────────────────────────────────────────────────────────────

/** A short prayer logged without a duration still counts as a few minutes of effort. */
export const DEFAULT_PRAYER_MINUTES = 5

const prayerType = f.select(
  'type',
  'Type',
  opts(
    'Morning offering',
    'Morning prayer',
    'Evening prayer',
    'Night prayer',
    'Rosary',
    'Mass',
    'Adoration',
    'Liturgy of the Hours',
    'Lectio Divina',
    'Contemplative prayer',
    'Intercession',
    'Thanksgiving',
    'Spontaneous prayer',
    'Grace before meals',
    'Chaplet of Divine Mercy',
  ),
  { basic: true, required: true, editable: true },
)
const setting = f.select(
  'setting',
  'Setting',
  opts('Alone', 'With family', 'Church', 'Prayer group', 'Online'),
)
const focus = f.rating('focus', 'Focus', { low: 'Distracted', high: 'Recollected' })
const isType = (t: string) => (e: LoggedEntry) => e.values.type === t

export const prayer: SkillDefinition = {
  key: 'prayer',
  name: 'Prayer',
  icon: 'praying',
  category: 'faith',
  description:
    'Time in prayer by type and setting, with intentions, focus and a daily prayer streak.',
  weights: { discipline: 1, charisma: 0.2 },
  legacyMode: 'time',
  fields: [
    prayerType,
    f.duration({ basic: true, presets: [5, 10, 15, 20, 30, 60], default: 10 }),
    setting,
    f.text('intentions', 'Intentions', {
      multiline: true,
      suggest: false,
      placeholder: 'Who or what you prayed for',
      prefill: false,
    }),
    focus,
  ],
  xp: (v, ctx) => {
    const minutes = num(v, 'minutes') ?? DEFAULT_PRAYER_MINUTES
    return { base: minutes * ctx.timeRate, effort: minutes }
  },
  summary: (v, ctx) =>
    line(
      optionLabel(prayerType, str(v, 'type'), ctx),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(setting, str(v, 'setting')),
    ),
  stats: [
    common.time(),
    common.sessions('Times prayed'),
    {
      key: 'month',
      label: 'Days prayed this month',
      compute: (es, ctx) => fmt.n(new Set(thisMonth(es, ctx.today).map((e) => e.dayKey)).size),
    },
    {
      key: 'streak',
      label: 'Daily streak',
      compute: (es, ctx) => `${dayStreak(es, ctx.today)} days`,
    },
    {
      key: 'focus',
      label: 'Average focus',
      compute: (es) => {
        const r = es.map((e) => num(e.values, 'focus')).filter((x): x is number => x !== undefined)
        return r.length ? `${fmt.n(r.reduce((a, b) => a + b, 0) / r.length, 1)} / 5` : null
      },
    },
    common.longest(),
  ],
  charts: [common.minutesPerWeek(), common.timeBy(prayerType, 'Time by type')],
  milestones: [
    common.streak('streak7', 'A 7-day prayer streak', 7),
    common.streak('streak30', 'A 30-day prayer streak', 30),
    common.once('rosary', 'First Rosary', isType('rosary')),
    {
      id: 'mass52',
      label: '52 Masses, a year of Sundays',
      progress: (es) => ({ current: es.filter(isType('mass')).length, target: 52 }),
    },
    common.hoursMilestone(50),
  ],
}

// ── Scripture ───────────────────────────────────────────────────────────────────────────────

const bookOptions: Option[] = BOOKS.map((b) => ({ value: b.id, label: b.name, group: b.section }))
const book = f.select('book', 'Book', bookOptions, { basic: true, required: true })
const translation = f.select(
  'translation',
  'Translation',
  [
    { value: 'nrsv-ce', label: 'NRSV-CE' },
    { value: 'rsv-2ce', label: 'RSV-2CE' },
    { value: 'esv', label: 'ESV' },
    { value: 'niv', label: 'NIV' },
    { value: 'nabre', label: 'NABRE' },
    { value: 'douay-rheims', label: 'Douay–Rheims' },
    { value: 'kjv', label: 'King James' },
    { value: 'jerusalem', label: 'Jerusalem Bible' },
    { value: 'nlt', label: 'NLT' },
  ],
  { editable: true },
)
const mode = f.select(
  'mode',
  'Mode',
  opts('Reading', 'Study', 'Lectio Divina', 'Memorising', 'Listening', 'Group study'),
)

/** Minutes of effort a chapter represents when no duration is logged. */
export const MINUTES_PER_CHAPTER = 5

/** Chapter range of a reading, clamped to the book. */
export function chapterRange(v: Values): number[] {
  const b = BOOK_BY_ID.get(str(v, 'book') ?? '')
  const from = num(v, 'from')
  if (!b || !from) return []
  const to = Math.max(from, num(v, 'to') ?? from)
  const out: number[] = []
  for (let c = Math.max(1, from); c <= Math.min(b.chapters, to); c++) out.push(c)
  return out
}
const chapters = (e: LoggedEntry) => chapterRange(e.values).length

/** Every chapter read, as "book:chapter". */
function readSet(entries: LoggedEntry[]): Set<string> {
  const s = new Set<string>()
  for (const e of entries)
    for (const c of chapterRange(e.values)) s.add(`${str(e.values, 'book')}:${c}`)
  return s
}
const completedBooks = (entries: LoggedEntry[]) => {
  const read = readSet(entries)
  return BOOKS.filter((b) =>
    Array.from({ length: b.chapters }, (_, i) => `${b.id}:${i + 1}`).every((k) => read.has(k)),
  )
}
const sectionRead = (entries: LoggedEntry[], section: (typeof BOOKS)[number]['section']) => {
  const read = readSet(entries)
  return BOOKS.filter((b) => b.section === section).reduce(
    (n, b) =>
      n +
      Array.from({ length: b.chapters }, (_, i) => read.has(`${b.id}:${i + 1}`)).filter(Boolean)
        .length,
    0,
  )
}
const BIBLE_CHAPTERS = chaptersIn('Old Testament') + chaptersIn('New Testament')

/** Continue in the same book from the chapter after last time (or the next book once it's finished). */
function prefill(history: LoggedEntry[]): Values {
  const last = history[0]
  if (!last) return { book: 'john', from: 1, to: 1 }
  const b = BOOK_BY_ID.get(str(last.values, 'book') ?? '')
  const end = Math.max(...chapterRange(last.values), 0)
  if (!b) return {}
  const span = Math.max(1, chapterRange(last.values).length)
  if (end < b.chapters) return { book: b.id, from: end + 1, to: Math.min(b.chapters, end + span) }
  const next = BOOKS[BOOKS.indexOf(b) + 1]
  return next
    ? { book: next.id, from: 1, to: Math.min(next.chapters, span) }
    : { book: b.id, from: 1, to: 1 }
}

export const scripture: SkillDefinition = {
  key: 'scripture',
  name: 'Scripture',
  icon: 'bible',
  category: 'faith',
  description:
    'Bible reading by book and chapter, with coverage of the whole Bible, study modes and memory verses.',
  weights: { intellect: 0.6, discipline: 0.6 },
  legacyMode: 'amount',
  unit: 'chapters',
  fields: [
    book,
    f.number('from', 'From chapter', { basic: true, required: true, min: 1 }),
    f.number('to', 'To chapter', { basic: true, min: 1 }),
    f.text('verses', 'Verses', { placeholder: 'e.g. 1–12', suggest: false, prefill: false }),
    mode,
    translation,
    f.duration({ presets: [5, 10, 15, 20, 30], prefill: false }),
    f.text('memoryVerse', 'Memory verse', {
      placeholder: 'e.g. John 15:5',
      suggest: false,
      prefill: false,
    }),
  ],
  prefill: (history) => prefill(history),
  xp: (v, ctx) => {
    const n = chapterRange(v).length
    const minutes = num(v, 'minutes')
    return minutes !== undefined
      ? { base: timeXp(v, ctx) + n * 4, effort: minutes, primary: n }
      : {
          base: n * MINUTES_PER_CHAPTER * ctx.timeRate + n * 2,
          effort: effortOf(v, n * MINUTES_PER_CHAPTER),
          primary: n,
        }
  },
  summary: (v) => {
    const b = BOOK_BY_ID.get(str(v, 'book') ?? '')
    const r = chapterRange(v)
    const ref =
      b && r.length
        ? `${b.name} ${r[0]}${r.length > 1 ? `–${r.at(-1)}` : ''}${str(v, 'verses') && r.length === 1 ? `:${str(v, 'verses')}` : ''}`
        : undefined
    return line(
      ref,
      optionLabel(mode, str(v, 'mode')),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      str(v, 'memoryVerse') && `memorised ${str(v, 'memoryVerse')}`,
    )
  },
  stats: [
    { key: 'chapters', label: 'Chapters read', compute: (es) => fmt.n(sum(es, chapters)) },
    {
      key: 'coverage',
      label: 'Bible read',
      compute: (es) => {
        const n = sectionRead(es, 'Old Testament') + sectionRead(es, 'New Testament')
        return `${fmt.pct(n / BIBLE_CHAPTERS)} (${fmt.n(n)} of ${fmt.n(BIBLE_CHAPTERS)})`
      },
    },
    { key: 'books', label: 'Books completed', compute: (es) => fmt.n(completedBooks(es).length) },
    {
      key: 'next',
      label: 'Continue at',
      compute: (es) => {
        const p = prefill(es)
        const b = BOOK_BY_ID.get(String(p.book ?? ''))
        return b ? `${b.name} ${p.from}` : null
      },
    },
    {
      key: 'verses',
      label: 'Memory verses',
      compute: (es) => fmt.n(es.filter((e) => str(e.values, 'memoryVerse')).length),
    },
    {
      key: 'streak',
      label: 'Longest reading streak',
      compute: (es) => `${longestDayRun(es)} days`,
    },
  ],
  charts: [
    { type: 'weekly', title: 'Chapters per week', value: chapters, format: (n) => fmt.n(n) },
    {
      type: 'breakdown',
      title: 'Chapters by book',
      key: (e) => BOOK_BY_ID.get(str(e.values, 'book') ?? '')?.name,
      value: chapters,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [
    {
      id: 'book',
      label: 'First book completed',
      progress: (es) => ({ current: Math.min(1, completedBooks(es).length), target: 1 }),
    },
    {
      id: 'gospel',
      label: 'A whole Gospel',
      progress: (es) => ({
        current: completedBooks(es).some((b) => GOSPELS.includes(b.id)) ? 1 : 0,
        target: 1,
      }),
    },
    common.streak('streak7', 'A 7-day reading streak', 7),
    {
      id: 'nt',
      label: 'The whole New Testament',
      progress: (es) => ({
        current: sectionRead(es, 'New Testament'),
        target: chaptersIn('New Testament'),
      }),
    },
    {
      id: 'bible',
      label: 'The whole Bible',
      progress: (es) => ({
        current: sectionRead(es, 'Old Testament') + sectionRead(es, 'New Testament'),
        target: BIBLE_CHAPTERS,
      }),
    },
    {
      id: 'verses10',
      label: '10 memory verses',
      progress: (es) => ({
        current: es.filter((e) => str(e.values, 'memoryVerse')).length,
        target: 10,
      }),
    },
  ],
}

export const scriptureInternals = { readSet, completedBooks, prefill }
