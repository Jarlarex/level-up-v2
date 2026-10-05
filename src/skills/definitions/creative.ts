import {
  bool,
  common,
  distinctText,
  effortOf,
  f,
  fmt,
  line,
  max,
  num,
  opts,
  optionLabel,
  sessionXp,
  str,
  sum,
  thisMonth,
  timeOnly,
  timeXp,
  topText,
} from '../helpers'
import type { FieldDef, LoggedEntry, SkillDefinition } from '../types'

const minutesLine = (v: Parameters<typeof num>[0]) =>
  num(v, 'minutes') && fmt.hours(num(v, 'minutes')!)
const bpm = (e: LoggedEntry) => num(e.values, 'bpm')
const finishedPieces = (e: LoggedEntry) => num(e.values, 'pieces')

/** A practice-instrument definition: time by focus, piece, metronome. Guitar and piano share it. */
function instrument(spec: {
  key: string
  name: string
  icon: SkillDefinition['icon']
  focus: FieldDef
  extra: FieldDef[]
  description: string
}): SkillDefinition {
  return {
    key: spec.key,
    name: spec.name,
    icon: spec.icon,
    category: 'creative',
    description: spec.description,
    weights: { creativity: 1, discipline: 0.2 },
    legacyMode: 'time',
    fields: [
      f.duration({ basic: true, required: true, presets: [15, 20, 30, 45, 60] }),
      spec.focus,
      f.text('piece', spec.key === 'piano' ? 'Piece' : 'Song or piece', { basic: true }),
      f.number('bpm', 'Metronome', { unit: 'bpm', step: 2, min: 30, max: 300 }),
      ...spec.extra,
      f.rating('quality', 'How it went'),
    ],
    xp: timeOnly,
    summary: (v) =>
      line(
        minutesLine(v),
        optionLabel(spec.focus, str(v, 'focus')),
        str(v, 'piece'),
        num(v, 'bpm') && `${num(v, 'bpm')} bpm`,
      ),
    stats: [
      common.time('Hours'),
      common.sessions(),
      {
        key: 'pieces',
        label: spec.key === 'piano' ? 'Pieces practised' : 'Songs practised',
        compute: (es) => fmt.n(distinctText(es, 'piece')),
      },
      {
        key: 'bpm',
        label: 'Fastest metronome',
        compute: (es) => (max(es, bpm) ? `${max(es, bpm)} bpm` : null),
      },
      common.favourite(spec.focus, 'Main focus'),
    ],
    charts: [
      common.minutesPerWeek(),
      common.timeBy(spec.focus, 'Time by focus'),
      {
        type: 'series',
        title: 'Metronome',
        value: (e) => bpm(e) ?? null,
        format: (n) => `${n} bpm`,
      },
    ],
    milestones: [
      common.hoursMilestone(10),
      common.hoursMilestone(100),
      common.hoursMilestone(500),
      {
        id: 'pieces10',
        label: spec.key === 'piano' ? '10 different pieces' : '10 different songs',
        progress: (es) => ({ current: distinctText(es, 'piece'), target: 10 }),
      },
      common.best('bpm120', 'Playing at 120 bpm', 120, bpm),
    ],
  }
}

export const guitar = instrument({
  key: 'guitar',
  name: 'Guitar',
  icon: 'guitar',
  description: 'Practice time by focus, songs, metronome tempo and instrument.',
  focus: f.select(
    'focus',
    'Practice focus',
    opts(
      'Chords',
      'Scales',
      'Technique',
      'Songs',
      'Improvisation',
      'Theory',
      'Ear training',
      'Songwriting',
      'Jamming',
    ),
  ),
  extra: [f.select('instrument', 'Instrument', opts('Acoustic', 'Electric', 'Classical', 'Bass'))],
})

export const piano = instrument({
  key: 'piano',
  name: 'Piano',
  icon: 'piano',
  description: 'Practice time by focus, pieces, metronome tempo and the grade you’re working on.',
  focus: f.select(
    'focus',
    'Practice focus',
    opts(
      'Scales and arpeggios',
      'Technique',
      'Sight-reading',
      'Pieces',
      'Theory',
      'Improvisation',
      'Exam preparation',
    ),
  ),
  extra: [
    f.select('grade', 'Grade', [
      { value: 'initial', label: 'Initial' },
      ...Array.from({ length: 8 }, (_, i) => ({ value: `g${i + 1}`, label: `Grade ${i + 1}` })),
      { value: 'diploma', label: 'Diploma' },
    ]),
  ],
})

// ── Singing ─────────────────────────────────────────────────────────────────────────────────

const singSetting = f.select(
  'setting',
  'Setting',
  opts('Solo practice', 'Lesson', 'Choir', 'Performance'),
)

export const singing: SkillDefinition = {
  key: 'singing',
  name: 'Singing',
  icon: 'mic',
  category: 'creative',
  description: 'Practice by focus and setting, with songs, lessons and performances.',
  weights: { creativity: 0.8, charisma: 0.4 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [15, 30, 45, 60] }),
    f.select(
      'focus',
      'Focus',
      opts('Warm-ups', 'Breathing', 'Range', 'Technique', 'Songs', 'Performance practice'),
    ),
    f.text('song', 'Song'),
    singSetting,
  ],
  xp: timeOnly,
  summary: (v) => line(minutesLine(v), str(v, 'song'), optionLabel(singSetting, str(v, 'setting'))),
  stats: [
    common.time('Hours'),
    { key: 'songs', label: 'Songs', compute: (es) => fmt.n(distinctText(es, 'song')) },
    {
      key: 'performances',
      label: 'Performances',
      compute: (es) => fmt.n(es.filter((e) => e.values.setting === 'performance').length),
    },
    {
      key: 'lessons',
      label: 'Lessons',
      compute: (es) => fmt.n(es.filter((e) => e.values.setting === 'lesson').length),
    },
  ],
  charts: [common.minutesPerWeek(), common.timeBy(singSetting, 'Time by setting')],
  milestones: [
    common.once('perform', 'First performance', (e) => e.values.setting === 'performance'),
    common.hoursMilestone(25),
    {
      id: 'songs10',
      label: '10 songs',
      progress: (es) => ({ current: distinctText(es, 'song'), target: 10 }),
    },
  ],
}

// ── Drawing and Painting ────────────────────────────────────────────────────────────────────

const subject = f.select(
  'subject',
  'Subject',
  opts(
    'Figure',
    'Portrait',
    'Still life',
    'Landscape',
    'Animals',
    'Architecture',
    'Imagination',
    'Studies',
  ),
)

function visualArt(spec: {
  key: string
  name: string
  icon: SkillDefinition['icon']
  medium: FieldDef
  extra: FieldDef[]
  noun: string
  description: string
}): SkillDefinition {
  return {
    key: spec.key,
    name: spec.name,
    icon: spec.icon,
    category: 'creative',
    description: spec.description,
    weights: { creativity: 1 },
    legacyMode: 'time',
    fields: [
      f.duration({ basic: true, required: true, presets: [20, 30, 60, 90] }),
      spec.medium,
      subject,
      ...spec.extra,
      f.number('pieces', `${spec.noun[0]!.toUpperCase()}${spec.noun.slice(1)}s finished`, {
        prefill: false,
      }),
    ],
    xp: timeOnly,
    summary: (v) =>
      line(
        minutesLine(v),
        optionLabel(spec.medium, str(v, 'medium')),
        optionLabel(subject, str(v, 'subject')),
        num(v, 'pieces') && `${num(v, 'pieces')} finished`,
      ),
    stats: [
      common.time('Hours'),
      {
        key: 'pieces',
        label: `${spec.noun[0]!.toUpperCase()}${spec.noun.slice(1)}s finished`,
        compute: (es) => fmt.n(sum(es, finishedPieces)),
      },
      common.favourite(subject, 'Favourite subject'),
      common.favourite(spec.medium, 'Main medium'),
    ],
    charts: [common.minutesPerWeek(), common.timeBy(subject, 'Time by subject')],
    milestones: [
      common.total('first', `First finished ${spec.noun}`, 1, finishedPieces),
      common.total('p10', `10 ${spec.noun}s`, 10, finishedPieces),
      ...(spec.key === 'drawing'
        ? [common.total('p100', '100 drawings', 100, finishedPieces), common.hoursMilestone(100)]
        : [common.hoursMilestone(50)]),
    ],
  }
}

export const drawing = visualArt({
  key: 'drawing',
  name: 'Drawing',
  icon: 'brush',
  noun: 'drawing',
  description: 'Time by medium, subject and reference, with finished pieces.',
  medium: f.select(
    'medium',
    'Medium',
    opts('Pencil', 'Ink', 'Charcoal', 'Pastel', 'Digital', 'Mixed'),
  ),
  extra: [
    f.select('reference', 'Reference', opts('From life', 'From a photo', 'From imagination')),
  ],
})

export const painting = visualArt({
  key: 'painting',
  name: 'Painting',
  icon: 'palette',
  noun: 'painting',
  description: 'Time by medium and subject, with finished paintings.',
  medium: f.select('medium', 'Medium', opts('Oil', 'Acrylic', 'Watercolour', 'Gouache', 'Digital')),
  extra: [],
})

// ── Writing ─────────────────────────────────────────────────────────────────────────────────

const stage = f.select('stage', 'Stage', opts('Planning', 'Drafting', 'Editing'))
const words = (e: LoggedEntry) => num(e.values, 'amount')

export const writing: SkillDefinition = {
  key: 'writing',
  name: 'Writing',
  icon: 'pen',
  category: 'creative',
  description: 'Words by project, type and stage. Planning and editing time counts too.',
  weights: { creativity: 0.8, intellect: 0.4 },
  legacyMode: 'amount',
  unit: 'words',
  xpPerUnit: 0.1,
  fields: [
    f.amount('Words', 'words', { basic: true, step: 50, presets: [250, 500, 1000, 2000] }),
    f.duration({ prefill: false }),
    f.text('project', 'Project'),
    f.select(
      'type',
      'Type',
      opts('Fiction', 'Non-fiction', 'Poetry', 'Blog', 'Screenplay', 'Academic', 'Copywriting'),
    ),
    stage,
  ],
  requireAny: ['amount', 'minutes'],
  xp: (v, ctx) => {
    const w = num(v, 'amount')
    const byWords = (w ?? 0) * ctx.xpPerUnit
    // Planning and editing produce few new words, so time counts when it's worth more.
    const byTime = timeXp(v, ctx)
    const base = w !== undefined && (byWords >= byTime || !num(v, 'minutes')) ? byWords : byTime
    return { base, effort: effortOf(v, base / ctx.timeRate), primary: w }
  },
  summary: (v) =>
    line(
      num(v, 'amount') && `${fmt.n(num(v, 'amount')!)} words`,
      minutesLine(v),
      str(v, 'project'),
      optionLabel(stage, str(v, 'stage')),
    ),
  stats: [
    { key: 'words', label: 'Total words', compute: (es) => fmt.n(sum(es, words)) },
    {
      key: 'best',
      label: 'Best day',
      compute: (es) => (max(es, words) ? `${fmt.n(max(es, words)!)} words` : null),
    },
    {
      key: 'month',
      label: 'Words this month',
      compute: (es, ctx) => fmt.n(sum(thisMonth(es, ctx.today), words)),
    },
    { key: 'projects', label: 'Projects', compute: (es) => fmt.n(distinctText(es, 'project')) },
  ],
  charts: [
    {
      type: 'weekly',
      title: 'Words per week',
      value: (e) => words(e) ?? 0,
      format: (n) => fmt.n(n),
    },
    {
      type: 'breakdown',
      title: 'Words by project',
      key: (e) => str(e.values, 'project'),
      value: (e) => words(e) ?? 0,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [
    common.best('day1k', 'A 1,000-word day', 1000, words),
    common.total('w10k', '10,000 words', 10_000, words),
    common.total('w50k', '50,000 words, a novel’s worth', 50_000, words),
    common.total('w100k', '100,000 words', 100_000, words),
  ],
}

// ── Photography ─────────────────────────────────────────────────────────────────────────────

const photoActivity = f.select('activity', 'Activity', opts('Shooting', 'Editing', 'Studying'), {
  basic: true,
})
const photoGenre = f.select(
  'genre',
  'Genre',
  opts('Street', 'Landscape', 'Portrait', 'Wildlife', 'Macro', 'Events', 'Product', 'Night sky'),
)
const keepers = (e: LoggedEntry) => num(e.values, 'keepers')
const shots = (e: LoggedEntry) => num(e.values, 'shots')

export const photography: SkillDefinition = {
  key: 'photography',
  name: 'Photography',
  icon: 'camera',
  category: 'creative',
  description: 'Shooting, editing and study sessions by genre and camera, with keepers.',
  weights: { creativity: 1 },
  legacyMode: 'session',
  fields: [
    photoActivity,
    photoGenre,
    f.select('camera', 'Camera', opts('Phone', 'Mirrorless / DSLR', 'Film')),
    f.number('shots', 'Shots taken', { prefill: false }),
    f.number('keepers', 'Keepers', { prefill: false }),
    f.duration({ prefill: false }),
  ],
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(
      optionLabel(photoGenre, str(v, 'genre')),
      optionLabel(photoActivity, str(v, 'activity')),
      num(v, 'shots') && `${num(v, 'shots')} shots`,
      num(v, 'keepers') && `${num(v, 'keepers')} keepers`,
      minutesLine(v),
    ),
  stats: [
    common.sessions(),
    { key: 'keepers', label: 'Keepers', compute: (es) => fmt.n(sum(es, keepers)) },
    {
      key: 'rate',
      label: 'Keeper rate',
      compute: (es) => (sum(es, shots) ? fmt.pct(sum(es, keepers) / sum(es, shots)) : null),
    },
    common.favourite(photoGenre, 'Favourite genre'),
  ],
  charts: [
    {
      type: 'weekly',
      title: 'Keepers per week',
      value: (e) => keepers(e) ?? 0,
      format: (n) => fmt.n(n),
    },
    common.countBy(photoGenre, 'Sessions by genre'),
  ],
  milestones: [
    common.sessionsMilestone(50),
    common.total('k100', '100 keepers', 100, keepers),
    common.total('s1000', '1,000 shots', 1000, shots),
  ],
}

// ── Woodworking ─────────────────────────────────────────────────────────────────────────────

const woodWork = f.select(
  'work',
  'Work',
  opts('Design', 'Cutting', 'Joinery', 'Turning', 'Carving', 'Finishing', 'Repairs'),
)

export const woodwork: SkillDefinition = {
  key: 'woodwork',
  name: 'Woodworking',
  icon: 'hammer',
  category: 'creative',
  description: 'Time by project, type of work and tools, with finished projects.',
  weights: { creativity: 0.7, strength: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 120, 180] }),
    f.text('project', 'Project'),
    woodWork,
    f.select('tools', 'Tools', opts('Hand tools', 'Power tools', 'Both')),
    f.toggle('finished', 'Project finished'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      str(v, 'project'),
      optionLabel(woodWork, str(v, 'work')),
      bool(v, 'finished') && 'finished',
    ),
  stats: [
    common.time('Hours'),
    {
      key: 'done',
      label: 'Projects finished',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'finished')).length),
    },
    common.favourite(woodWork, 'Most common work'),
  ],
  charts: [common.minutesPerWeek(), common.timeBy(woodWork, 'Time by work')],
  milestones: [
    common.once('done', 'First finished project', (e) => bool(e.values, 'finished')),
    common.hoursMilestone(50),
  ],
}

// ── Game Making ─────────────────────────────────────────────────────────────────────────────

const gameFocus = f.select(
  'focus',
  'Focus',
  opts('Programming', 'Art', 'Design', 'Audio', 'Level design', 'Writing', 'Testing'),
)

export const gamedev: SkillDefinition = {
  key: 'gamedev',
  name: 'Game Making',
  icon: 'gamepad',
  category: 'creative',
  description: 'Time by project, focus and engine, with game jams and shipped builds.',
  weights: { creativity: 0.8, intellect: 0.5 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 120, 180] }),
    f.text('project', 'Project'),
    gameFocus,
    f.select('engine', 'Engine', opts('Godot', 'Unity', 'Unreal', 'GameMaker', 'Custom')),
    f.toggle('jam', 'Game jam'),
    f.toggle('shipped', 'Shipped a build'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      str(v, 'project'),
      optionLabel(gameFocus, str(v, 'focus')),
      bool(v, 'jam') && 'game jam',
      bool(v, 'shipped') && 'shipped',
    ),
  stats: [
    common.time('Hours'),
    {
      key: 'jams',
      label: 'Game jams',
      compute: (es) =>
        fmt.n(
          new Set(
            es
              .filter((e) => bool(e.values, 'jam'))
              .map((e) => str(e.values, 'project') ?? e.dayKey),
          ).size,
        ),
    },
    {
      key: 'ships',
      label: 'Builds shipped',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'shipped')).length),
    },
    {
      key: 'project',
      label: 'Main project',
      compute: (es) => topText(es, 'project', (e) => num(e.values, 'minutes') ?? 0),
    },
  ],
  charts: [common.minutesPerWeek(), common.timeBy(gameFocus, 'Time by focus')],
  milestones: [
    common.once('jam', 'First game jam', (e) => bool(e.values, 'jam')),
    common.once('ship', 'First shipped build', (e) => bool(e.values, 'shipped')),
    common.hoursMilestone(100),
  ],
}
