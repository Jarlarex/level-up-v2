import {
  common,
  f,
  fmt,
  line,
  num,
  opts,
  optionLabel,
  sessionXp,
  str,
  sum,
  timeOnly,
} from '../helpers'
import type { LoggedEntry, SkillDefinition, Values } from '../types'

const minutesLine = (v: Values) => num(v, 'minutes') && fmt.hours(num(v, 'minutes')!)
/** Names from a "who" field, split on commas and "and". */
const people = (e: LoggedEntry) =>
  (str(e.values, 'who') ?? '')
    .split(/,| and | & /i)
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean)
const distinctPeople = (es: LoggedEntry[]) => new Set(es.flatMap(people)).size

// ── Time with Friends ───────────────────────────────────────────────────────────────────────

const friendActivity = f.select(
  'activity',
  'Activity',
  opts('Coffee', 'Meal', 'Call', 'Sport', 'Night out', 'Walk', 'Games', 'Event'),
  { basic: true },
)

export const timeWithFriends: SkillDefinition = {
  key: 'time-with-friends',
  name: 'Time with Friends',
  icon: 'users',
  category: 'social',
  description: 'Catch-ups by activity and who you saw, with how it was.',
  difficulty: 'easy',
  weights: { charisma: 1 },
  legacyMode: 'session',
  fields: [
    friendActivity,
    f.text('who', 'Who', { placeholder: 'Names, separated by commas', prefill: false }),
    f.duration({ prefill: false }),
    f.rating('rating', 'How it was'),
  ],
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(
      optionLabel(friendActivity, str(v, 'activity')),
      str(v, 'who') && `with ${str(v, 'who')}`,
      minutesLine(v),
    ),
  stats: [
    common.sessions('Catch-ups'),
    {
      key: 'people',
      label: 'Different people',
      field: 'who',
      compute: (es) => fmt.n(distinctPeople(es)),
    },
    {
      key: 'hours',
      label: 'Time together',
      field: 'minutes',
      compute: (es) =>
        sum(es, (e) => num(e.values, 'minutes'))
          ? fmt.hours(sum(es, (e) => num(e.values, 'minutes')))
          : null,
    },
    common.favourite(friendActivity, 'Most common'),
  ],
  charts: [
    common.entriesPerWeek('Catch-ups per week'),
    common.countBy(friendActivity, 'Activities'),
  ],
  milestones: [
    common.sessionsMilestone(10, 'catch-ups'),
    common.sessionsMilestone(50, 'catch-ups'),
    {
      id: 'people10',
      label: '10 different people',
      progress: (es) => ({ current: distinctPeople(es), target: 10 }),
    },
  ],
}

// ── Family Time ─────────────────────────────────────────────────────────────────────────────

const familyActivity = f.select(
  'activity',
  'Activity',
  opts('Meal', 'Outing', 'Call', 'Helping out', 'Games', 'Visit'),
)

export const familyTime: SkillDefinition = {
  key: 'family-time',
  name: 'Family Time',
  icon: 'heart',
  category: 'social',
  description: 'Time with family by activity and who, with how it was.',
  difficulty: 'easy',
  weights: { charisma: 0.8 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [30, 60, 120, 180] }),
    f.text('who', 'Who', { prefill: false }),
    familyActivity,
    f.rating('rating', 'How it was'),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      optionLabel(familyActivity, str(v, 'activity')),
      str(v, 'who') && `with ${str(v, 'who')}`,
    ),
  stats: [common.sessions('Visits'), common.favourite(familyActivity, 'Most common')],
  charts: [common.minutesPerWeek(), common.timeBy(familyActivity, 'Time by activity')],
  milestones: [common.hoursMilestone(10), common.sessionsMilestone(50, 'visits')],
}
