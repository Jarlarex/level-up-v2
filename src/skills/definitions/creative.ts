import {
  common,
  distinctText,
  f,
  fmt,
  line,
  max,
  num,
  opts,
  optionLabel,
  str,
  timeOnly,
  STUDY_FIELD,
  isStudy,
} from '../helpers'
import type { LoggedEntry, SkillDefinition } from '../types'

const minutesLine = (v: Parameters<typeof num>[0]) =>
  num(v, 'minutes') && fmt.hours(num(v, 'minutes')!)

// ── Guitar ──────────────────────────────────────────────────────────────────────────────────

const guitarFocus = f.select(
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
)
const bpm = (e: LoggedEntry) => num(e.values, 'bpm')

export const guitar: SkillDefinition = {
  key: 'guitar',
  name: 'Guitar',
  icon: 'guitar',
  category: 'creative',
  description: 'Practice time by focus, songs, metronome tempo and instrument.',
  weights: { creativity: 1, discipline: 0.2 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [15, 20, 30, 45, 60] }),
    guitarFocus,
    STUDY_FIELD,
    f.text('piece', 'Song or piece', { basic: true }),
    f.number('bpm', 'Metronome', { unit: 'bpm', step: 2, min: 30, max: 300 }),
    f.select('instrument', 'Instrument', opts('Acoustic', 'Electric', 'Classical', 'Bass')),
    f.rating('quality', 'How it went'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      optionLabel(guitarFocus, str(v, 'focus')),
      str(v, 'piece'),
      isStudy(v) && 'study',
      num(v, 'bpm') && `${num(v, 'bpm')} bpm`,
    ),
  stats: [
    common.time('Hours'),
    common.sessions(),
    common.studyTime(),
    {
      key: 'pieces',
      label: 'Songs practised',
      compute: (es) => fmt.n(distinctText(es, 'piece')),
    },
    {
      key: 'bpm',
      label: 'Fastest metronome',
      compute: (es) => (max(es, bpm) ? `${max(es, bpm)} bpm` : null),
    },
    common.favourite(guitarFocus, 'Main focus'),
  ],
  charts: [
    common.minutesPerWeek(),
    common.timeBy(guitarFocus, 'Time by focus'),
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
      label: '10 different songs',
      progress: (es) => ({ current: distinctText(es, 'piece'), target: 10 }),
    },
    common.best('bpm120', 'Playing at 120 bpm', 120, bpm),
  ],
}
