import { DiscoBallIcon, LegoIcon } from '@phosphor-icons/react'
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
  sum,
  bool,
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
      num(v, 'bpm') && `${num(v, 'bpm')} bpm`,
    ),
  stats: [
    {
      key: 'pieces',
      label: 'Songs practised',
      field: 'piece',
      compute: (es) => fmt.n(distinctText(es, 'piece')),
    },
    {
      key: 'bpm',
      label: 'Fastest metronome',
      field: 'bpm',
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

// ── Dancing ─────────────────────────────────────────────────────────────────────────────────

const danceStyle = f.select(
  'style',
  'Style',
  opts(
    'Salsa',
    'Bachata',
    'Hip-hop',
    'Contemporary',
    'Ballet',
    'Ballroom',
    'Latin',
    'Swing',
    'Tango',
    'Irish',
    'Breaking',
    'Freestyle',
  ),
  { basic: true, editable: true },
)
const danceSetting = f.select(
  'setting',
  'Setting',
  opts('Class', 'Practice', 'Social', 'Rehearsal', 'Performance', 'Competition'),
)
const onStage = (e: LoggedEntry) =>
  e.values.setting === 'performance' || e.values.setting === 'competition'
const newMoves = (e: LoggedEntry) => num(e.values, 'newMoves')

export const dancing: SkillDefinition = {
  key: 'dancing',
  name: 'Dancing',
  icon: 'dance',
  iconComponent: DiscoBallIcon,
  category: 'creative',
  description: 'Time by style and setting: classes, practice, social dancing and performances.',
  weights: { creativity: 0.7, endurance: 0.6, charisma: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 45, 60, 90] }),
    danceStyle,
    danceSetting,
    f.text('routine', 'Routine or song', { suggest: true }),
    f.number('newMoves', 'New moves learnt', { prefill: false }),
    f.rating('feel', 'How it felt', { low: 'Stiff', high: 'Flowing' }),
  ],
  xp: timeOnly,
  summary: (v, ctx) =>
    line(
      minutesLine(v),
      optionLabel(danceStyle, str(v, 'style'), ctx),
      optionLabel(danceSetting, str(v, 'setting')),
      str(v, 'routine'),
      num(v, 'newMoves') && `${num(v, 'newMoves')} new moves`,
    ),
  stats: [
    common.favourite(danceStyle, 'Main style'),
    {
      key: 'stage',
      label: 'Performances',
      field: 'setting',
      compute: (es) => (es.some(onStage) ? fmt.n(es.filter(onStage).length) : null),
    },
    {
      key: 'moves',
      label: 'Moves learnt',
      field: 'newMoves',
      compute: (es) => (sum(es, newMoves) ? fmt.n(sum(es, newMoves)) : null),
    },
  ],
  charts: [common.minutesPerWeek(), common.timeBy(danceStyle, 'Time by style')],
  milestones: [
    common.hoursMilestone(10),
    common.hoursMilestone(50),
    common.hoursMilestone(100),
    common.once('stage', 'First performance', onStage),
    common.total('moves25', '25 new moves', 25, newMoves),
    common.sessionsMilestone(100),
  ],
}

// ── LEGO Building ───────────────────────────────────────────────────────────────────────────

const buildKind = f.select(
  'kind',
  'Kind of build',
  opts('Set build', 'Own design', 'Rebuild', 'Sorting'),
)
const legoTheme = f.select(
  'theme',
  'Theme',
  opts(
    'Technic',
    'City',
    'Star Wars',
    'Creator',
    'Icons',
    'Ideas',
    'Architecture',
    'Botanicals',
    'Speed Champions',
    'Other',
  ),
  { editable: true },
)
const finishedBuild = (e: LoggedEntry) => bool(e.values, 'finished')
const pieces = (e: LoggedEntry) => (finishedBuild(e) ? num(e.values, 'pieces') : undefined)

export const legoBuilding: SkillDefinition = {
  key: 'lego-building',
  name: 'LEGO Building',
  icon: 'lego',
  iconComponent: LegoIcon,
  category: 'creative',
  description: 'Build time by set or your own design, with themes, pieces and finished builds.',
  weights: { creativity: 0.8, intellect: 0.3, discipline: 0.3 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 90, 120] }),
    f.text('set', 'Set or build', {
      basic: true,
      suggest: true,
      placeholder: 'e.g. 42115 Lamborghini, or my castle',
    }),
    buildKind,
    legoTheme,
    f.toggle('finished', 'Finished it', { prefill: false }),
    f.number('pieces', 'Pieces', {
      unit: 'pieces',
      prefill: false,
      hint: 'Counted towards the total once the build is finished.',
    }),
  ],
  xp: timeOnly,
  summary: (v, ctx) =>
    line(
      minutesLine(v),
      str(v, 'set'),
      optionLabel(buildKind, str(v, 'kind')),
      optionLabel(legoTheme, str(v, 'theme'), ctx),
      bool(v, 'finished') && 'finished',
      num(v, 'pieces') && `${fmt.n(num(v, 'pieces')!)} pieces`,
    ),
  stats: [
    {
      key: 'finished',
      label: 'Builds finished',
      field: 'finished',
      compute: (es) => fmt.n(es.filter(finishedBuild).length),
    },
    {
      key: 'pieces',
      label: 'Pieces built',
      field: 'pieces',
      compute: (es) => (sum(es, pieces) ? fmt.n(sum(es, pieces)) : null),
    },
    common.favourite(legoTheme, 'Main theme'),
    {
      key: 'current',
      label: 'Working on',
      compute: (es) => {
        const last = es.find((e) => str(e.values, 'set'))
        return last && !finishedBuild(last) ? (str(last.values, 'set') ?? null) : null
      },
    },
  ],
  // Each finished build: its pieces, and the time it took across every session on it.
  records: (entries) =>
    entries
      .filter((e) => finishedBuild(e) && str(e.values, 'set'))
      .slice(0, 12)
      .map((done) => {
        const name = str(done.values, 'set')!
        const sessions = entries.filter((e) => str(e.values, 'set') === name)
        const minutes = sum(sessions, (e) => num(e.values, 'minutes'))
        return {
          label: name,
          value: num(done.values, 'pieces')
            ? `${fmt.n(num(done.values, 'pieces')!)} pieces`
            : 'Finished',
          detail: `${fmt.hours(minutes)} over ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} · finished ${fmt.day(done.dayKey)}`,
        }
      }),
  charts: [common.minutesPerWeek(), common.timeBy(legoTheme, 'Time by theme')],
  milestones: [
    common.once('first', 'First build finished', finishedBuild),
    {
      id: 'builds10',
      label: '10 builds finished',
      progress: (es) => ({ current: es.filter(finishedBuild).length, target: 10 }),
    },
    common.total('pieces10k', '10,000 pieces built', 10000, pieces),
    common.once('moc', 'Your first own design', (e) => e.values.kind === 'own-design'),
    common.hoursMilestone(50),
  ],
}
