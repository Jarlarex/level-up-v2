import {
  avgRating,
  bool,
  common,
  f,
  fmt,
  line,
  minutesOf,
  num,
  opts,
  optionLabel,
  str,
  textBreakdown,
  timeOnly,
  topText,
} from '../helpers'
import type { SkillDefinition, Values } from '../types'

const minutesLine = (v: Values) => num(v, 'minutes') && fmt.hours(num(v, 'minutes')!)

// ── Career ──────────────────────────────────────────────────────────────────────────────────

export const deepWork: SkillDefinition = {
  key: 'deep-work',
  name: 'Deep Work',
  icon: 'zap',
  category: 'career',
  description: 'Focused blocks by project, with focus, interruptions and pomodoros.',
  weights: { intellect: 0.7, discipline: 0.7 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [25, 50, 90, 120] }),
    f.text('task', 'Project or task'),
    f.rating('focus', 'Focus'),
    f.number('interruptions', 'Interruptions', { prefill: false }),
    f.number('pomodoros', 'Pomodoros', { prefill: false }),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(minutesLine(v), str(v, 'task'), num(v, 'focus') && `focus ${num(v, 'focus')}/5`),
  stats: [
    common.time('Hours'),
    common.longest('Longest block'),
    avgRating('focus', 'Average focus'),
    {
      key: 'bestDay',
      label: 'Best day',
      compute: (es) => {
        const days = new Map<string, number>()
        for (const e of es) days.set(e.dayKey, (days.get(e.dayKey) ?? 0) + (minutesOf(e) ?? 0))
        const best = Math.max(0, ...days.values())
        return best ? fmt.hours(best) : null
      },
    },
  ],
  charts: [
    common.minutesPerWeek(),
    {
      type: 'series',
      title: 'Focus per session',
      value: (e) => num(e.values, 'focus') ?? null,
      format: (n) => `${n} / 5`,
    },
  ],
  milestones: [
    {
      id: 'day4h',
      label: 'A 4-hour day',
      progress: (es) => {
        const days = new Map<string, number>()
        for (const e of es) days.set(e.dayKey, (days.get(e.dayKey) ?? 0) + (minutesOf(e) ?? 0))
        return { current: Math.max(0, ...days.values()) / 60, target: 4 }
      },
    },
    common.hoursMilestone(100),
    common.hoursMilestone(500),
  ],
}

const projectWork = f.select(
  'work',
  'Work',
  opts('Building', 'Marketing', 'Planning', 'Research', 'Admin', 'Shipping'),
)

export const sideProject: SkillDefinition = {
  key: 'side-project',
  name: 'Side Project',
  icon: 'briefcase',
  category: 'career',
  description: 'Time by project and type of work, with things shipped.',
  weights: { creativity: 0.6, discipline: 0.6 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 120] }),
    f.text('project', 'Project'),
    projectWork,
    f.toggle('shipped', 'Shipped something'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      str(v, 'project'),
      optionLabel(projectWork, str(v, 'work')),
      bool(v, 'shipped') && 'shipped',
    ),
  stats: [
    common.time('Hours'),
    {
      key: 'project',
      label: 'Main project',
      compute: (es) => topText(es, 'project', (e) => minutesOf(e) ?? 0),
    },
    {
      key: 'ships',
      label: 'Things shipped',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'shipped')).length),
    },
  ],
  charts: [
    common.minutesPerWeek(),
    common.timeBy(projectWork, 'Time by work'),
    textBreakdown('project', 'Time by project'),
  ],
  milestones: [
    common.once('ship', 'First thing shipped', (e) => bool(e.values, 'shipped')),
    common.hoursMilestone(100),
  ],
}

const format = f.select(
  'format',
  'Format',
  opts('Course', 'Book', 'Mentoring', 'Practice', 'Conference', 'Certification study'),
)

export const jobSkills: SkillDefinition = {
  key: 'job-skills',
  name: 'Professional Skills',
  icon: 'cap',
  category: 'career',
  description: 'Time by skill area and format, with certifications earned.',
  weights: { intellect: 0.8, discipline: 0.4 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true }),
    f.text('area', 'Skill area', { placeholder: 'e.g. Excel, leadership' }),
    format,
    f.toggle('certification', 'Certification earned'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      str(v, 'area'),
      optionLabel(format, str(v, 'format')),
      bool(v, 'certification') && 'certified',
    ),
  stats: [
    common.time('Hours'),
    {
      key: 'area',
      label: 'Main area',
      compute: (es) => topText(es, 'area', (e) => minutesOf(e) ?? 0),
    },
    {
      key: 'certs',
      label: 'Certifications',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'certification')).length),
    },
  ],
  charts: [common.minutesPerWeek(), textBreakdown('area', 'Time by skill area')],
  milestones: [
    common.once('cert', 'First certification', (e) => bool(e.values, 'certification')),
    common.hoursMilestone(50),
  ],
}
