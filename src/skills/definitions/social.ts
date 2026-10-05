import {
  avgRating,
  bool,
  common,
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
  textBreakdown,
  timeOnly,
  timeXp,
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

export const friends: SkillDefinition = {
  key: 'friends',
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
    { key: 'people', label: 'Different people', compute: (es) => fmt.n(distinctPeople(es)) },
    {
      key: 'hours',
      label: 'Time together',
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

export const family: SkillDefinition = {
  key: 'family',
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
  stats: [
    common.time('Hours'),
    common.sessions('Visits'),
    common.favourite(familyActivity, 'Most common'),
  ],
  charts: [common.minutesPerWeek(), common.timeBy(familyActivity, 'Time by activity')],
  milestones: [common.hoursMilestone(10), common.sessionsMilestone(50, 'visits')],
}

// ── Public Speaking ─────────────────────────────────────────────────────────────────────────

const talkType = f.select(
  'type',
  'Type',
  opts(
    'Talk',
    'Presentation',
    'Toastmasters',
    'Meeting',
    'Reading at church',
    'Speech',
    'Podcast',
    'Teaching',
  ),
  { basic: true },
)
const audience = (e: LoggedEntry) => num(e.values, 'audience')

export const publicSpeaking: SkillDefinition = {
  key: 'public-speaking',
  name: 'Public Speaking',
  icon: 'mic',
  category: 'social',
  description: 'Talks by type, length and audience size, with how they went.',
  difficulty: 'hard',
  weights: { charisma: 1, discipline: 0.3 },
  legacyMode: 'session',
  sessionXp: 80,
  fields: [
    talkType,
    f.duration({ prefill: false, presets: [5, 10, 20, 45] }),
    f.number('audience', 'Audience', { unit: 'people', prefill: false }),
    f.rating('rating', 'How it went'),
  ],
  // Speaking is intense, so time counts at 1.5× when a duration is logged.
  xp: (v, ctx) =>
    num(v, 'minutes') !== undefined
      ? { base: timeXp(v, ctx, 1.5), effort: num(v, 'minutes')! }
      : sessionXp(v, ctx),
  summary: (v) =>
    line(
      optionLabel(talkType, str(v, 'type')),
      minutesLine(v),
      num(v, 'audience') && `${num(v, 'audience')} people`,
    ),
  stats: [
    common.sessions('Talks'),
    {
      key: 'biggest',
      label: 'Biggest audience',
      compute: (es) => (max(es, audience) ? fmt.n(max(es, audience)!) : null),
    },
    common.longest('Longest talk'),
    {
      key: 'total',
      label: 'Total audience',
      compute: (es) => (sum(es, audience) ? fmt.n(sum(es, audience)) : null),
    },
    avgRating('rating', 'Average rating'),
  ],
  charts: [common.entriesPerWeek('Talks per week'), common.countBy(talkType, 'Talks by type')],
  milestones: [
    common.sessionsMilestone(1, 'talk'),
    common.sessionsMilestone(10, 'talks'),
    common.best('aud100', 'An audience of 100', 100, audience),
  ],
}

// ── Networking ──────────────────────────────────────────────────────────────────────────────

const netEvent = f.select(
  'event',
  'Event',
  opts('Meetup', 'Conference', 'Coffee chat', 'Online', 'Outreach'),
  { basic: true },
)
const contacts = (e: LoggedEntry) => num(e.values, 'contacts')

export const networking: SkillDefinition = {
  key: 'networking',
  name: 'Networking',
  icon: 'users',
  category: 'social',
  description: 'Events by type, new contacts and whether you followed up.',
  weights: { charisma: 1 },
  legacyMode: 'session',
  fields: [
    netEvent,
    f.number('contacts', 'New contacts', { prefill: false }),
    f.toggle('followedUp', 'Followed up'),
    f.duration({ prefill: false }),
  ],
  xp: (v, ctx) => {
    const s = sessionXp(v, ctx)
    return { ...s, base: s.base + (num(v, 'contacts') ?? 0) * 5 }
  },
  summary: (v) =>
    line(
      optionLabel(netEvent, str(v, 'event')),
      num(v, 'contacts') && `${num(v, 'contacts')} new contacts`,
      bool(v, 'followedUp') && 'followed up',
    ),
  stats: [
    common.sessions('Events'),
    { key: 'contacts', label: 'New contacts', compute: (es) => fmt.n(sum(es, contacts)) },
    {
      key: 'follow',
      label: 'Followed up',
      compute: (es) =>
        es.length
          ? fmt.pct(es.filter((e) => bool(e.values, 'followedUp')).length / es.length)
          : null,
    },
  ],
  charts: [
    {
      type: 'weekly',
      title: 'New contacts per week',
      value: (e) => contacts(e) ?? 0,
      format: (n) => fmt.n(n),
    },
  ],
  milestones: [
    common.sessionsMilestone(10, 'events'),
    common.total('c50', '50 new contacts', 50, contacts),
  ],
}

// ── Volunteering ────────────────────────────────────────────────────────────────────────────

const cause = f.select(
  'cause',
  'Cause',
  opts(
    'Community',
    'Church',
    'Environment',
    'Coaching',
    'Charity shop',
    'Food bank',
    'Older people',
    'Young people',
    'Animals',
  ),
)

export const volunteering: SkillDefinition = {
  key: 'volunteering',
  name: 'Volunteering',
  icon: 'heart',
  category: 'social',
  description: 'Hours by organisation, cause and role.',
  weights: { charisma: 0.7, discipline: 0.4 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [60, 120, 180, 240] }),
    f.text('organisation', 'Organisation'),
    cause,
    f.text('role', 'Role'),
  ],
  xp: timeOnly,
  summary: (v) => line(minutesLine(v), str(v, 'organisation'), optionLabel(cause, str(v, 'cause'))),
  stats: [
    common.time('Hours'),
    common.favourite(cause, 'Main cause'),
    {
      key: 'orgs',
      label: 'Organisations',
      compute: (es) =>
        fmt.n(new Set(es.map((e) => str(e.values, 'organisation')).filter(Boolean)).size),
    },
  ],
  charts: [
    common.minutesPerWeek(),
    common.timeBy(cause, 'Hours by cause'),
    textBreakdown('organisation', 'Hours by organisation'),
  ],
  milestones: [common.hoursMilestone(10), common.hoursMilestone(50), common.hoursMilestone(100)],
}
