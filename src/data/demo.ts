import Dexie from 'dexie'
import { REWARD_IDEAS } from '../content/rewards'
import { SKILL_COLORS } from '../content/colors'
import {
  addDays,
  logicalDayKey,
  minutesIntoDay,
  seededRandom,
  startOfWeek,
  type DayKey,
} from '../engine'
import { DEMO_DB, MAIN_DB, db, switchDatabase } from './db'
import { DEFAULT_GYM_LIBRARY } from '../skills/definitions/gym'
import { BOOK_BY_ID } from '../skills/definitions/bible'
import { DEFINITION_BY_KEY } from '../skills/registry'
import type { ExerciseLog } from '../skills/types'
import { categoryId, draftFromDefinition, ensureCategories } from './onboarding'
import { DEFAULT_SETTINGS } from './repositories'
import { recheckAchievements } from './services'
import { newId } from './repository'
import type { Entry, Habit, HabitCheck, Purchase, Quest, QuestCompletion, Skill } from './types'

const ACTIVE_DB_KEY = 'level-up-active-db'

function readActive(): string {
  try {
    return localStorage.getItem(ACTIVE_DB_KEY) === DEMO_DB ? DEMO_DB : MAIN_DB
  } catch {
    return MAIN_DB
  }
}

function writeActive(name: string) {
  try {
    if (name === MAIN_DB) localStorage.removeItem(ACTIVE_DB_KEY)
    else localStorage.setItem(ACTIVE_DB_KEY, name)
  } catch {
    // Private mode: demo mode just won't survive a reload.
  }
}

/** Opens whichever database was active last time (demo or real). Call once at start-up. */
export async function bootDatabase(): Promise<void> {
  await switchDatabase(readActive())
  await recheckAchievements()
}

export function isDemo(): boolean {
  return db().name === DEMO_DB
}

/** Builds a fresh demo world in its own database and switches to it. Real data is untouched. */
export async function enterDemo(now = Date.now()): Promise<void> {
  await switchDatabase(MAIN_DB)
  await Dexie.delete(DEMO_DB)
  await switchDatabase(DEMO_DB)
  await generateDemo(now)
  writeActive(DEMO_DB)
}

/** Switches back to the real database and deletes the demo one in a single step. */
export async function exitDemo(): Promise<void> {
  await switchDatabase(MAIN_DB)
  await Dexie.delete(DEMO_DB)
  writeActive(MAIN_DB)
}

interface Plan {
  template: string
  parent?: string
  /** Chance of a session on a weekday and at the weekend. */
  odds: [number, number]
  minutes: [number, number]
  hours: [number, number]
  /** For amount skills: amount per minute. */
  rate?: number
}

const PLANS: Plan[] = [
  { template: 'gym', odds: [0.4, 0.15], minutes: [45, 75], hours: [17, 19] },
  { template: 'running', odds: [0.3, 0.5], minutes: [25, 60], hours: [6, 8], rate: 1 / 6 },
  { template: 'stretching', parent: 'gym', odds: [0.3, 0.35], minutes: [10, 25], hours: [7, 9] },
  { template: 'guitar', odds: [0.45, 0.6], minutes: [15, 60], hours: [19, 22] },
  { template: 'reading', odds: [0.6, 0.7], minutes: [10, 40], hours: [21, 23], rate: 0.9 },
  { template: 'language-learning', odds: [0.55, 0.35], minutes: [10, 25], hours: [7, 9] },
  { template: 'programming', odds: [0.35, 0.15], minutes: [30, 120], hours: [19, 22] },
  { template: 'journaling', odds: [0.5, 0.5], minutes: [8, 20], hours: [21, 23] },
  { template: 'cooking', odds: [0.3, 0.5], minutes: [30, 60], hours: [18, 19] },
  { template: 'diy-and-repairs', odds: [0.08, 0.3], minutes: [30, 90], hours: [10, 16] },
  { template: 'calisthenics', odds: [0.25, 0.2], minutes: [25, 50], hours: [7, 8] },
  { template: 'lego-building', odds: [0.05, 0.3], minutes: [45, 120], hours: [14, 21] },
  { template: 'car-mechanics', odds: [0.03, 0.2], minutes: [45, 180], hours: [10, 16] },
  { template: 'personal-finance', odds: [0.05, 0.12], minutes: [20, 40], hours: [10, 12] },
  { template: 'prayer', odds: [0.7, 0.75], minutes: [5, 20], hours: [6, 8] },
  { template: 'scripture', odds: [0.45, 0.5], minutes: [10, 25], hours: [21, 22] },
]

/** Starting working weights (kg) for the demo lifter; they creep up over the 90 days. */
const START_KG: Record<string, number> = {
  'bench-press': 60,
  'overhead-press': 37.5,
  'incline-dumbbell-press': 22,
  'lateral-raise': 8,
  'triceps-pushdown': 25,
  deadlift: 110,
  'barbell-row': 60,
  'lat-pulldown': 55,
  'biceps-curl': 14,
  'face-pull': 20,
  'back-squat': 90,
  'romanian-deadlift': 80,
  'leg-press': 140,
  'leg-curl': 40,
  'calf-raise': 60,
}

/** About 90 days of believable history: busy weeks, quiet weeks, an evening person who runs early. */
export async function generateDemo(now = Date.now(), days = 90): Promise<void> {
  const d = db()
  const rand = seededRandom(20260305)
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!
  const between = ([a, b]: [number, number]) => a + rand() * (b - a)
  const today = logicalDayKey(now, DEFAULT_SETTINGS.dayEndsAt)
  const hourNow = Math.floor(minutesIntoDay(now, DEFAULT_SETTINGS.dayEndsAt) / 60)
  const start = addDays(today, -days)
  const stamp = (day: DayKey, hour: number) =>
    new Date(
      `${day}T${String(hour).padStart(2, '0')}:${String(Math.floor(rand() * 60)).padStart(2, '0')}:00`,
    ).getTime()

  await ensureCategories(stamp(start, 8))
  await d.settings.put({
    key: 'settings',
    value: {
      ...DEFAULT_SETTINGS,
      profile: { name: 'Robin', avatar: 'ranger', onboarded: true, titleId: null },
    },
    updatedAt: now,
  })

  const skills = new Map<string, Skill>()
  for (const [i, plan] of PLANS.entries()) {
    const def = DEFINITION_BY_KEY.get(plan.template)!
    const at = stamp(start, 8) + i
    const draft = draftFromDefinition(def, i)
    const skill: Skill = {
      ...draft,
      id: newId(),
      color: SKILL_COLORS[i % SKILL_COLORS.length]!,
      parentId: plan.parent ? skills.get(plan.parent)!.id : null,
      categoryId: categoryId(def.category),
      milestones: [],
      notes: '',
      archived: false,
      sortOrder: i,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    }
    if (plan.template === 'guitar') {
      skill.milestones = [
        { level: 15, note: 'Play a whole song without stopping' },
        { level: 30, note: 'Play at an open mic' },
      ]
    }
    skills.set(plan.template, skill)
  }
  await d.skills.bulkAdd([...skills.values()])

  const notes = [
    'Felt slow today',
    'Good session',
    'New personal best',
    'Tired but did it',
    'Tried something new',
    'Short on time',
  ]
  // Gym rotates push, pull, legs; scripture reads on through Mark, then John.
  let gymDay = 0
  let gymSessions = 0
  const reading = { book: 'mark', chapter: 1 }
  // Robin keeps the full sets in a lifting app; here it's the day, and now and then a top set.
  const gymDetails = (): Record<string, unknown> => {
    const group = DEFAULT_GYM_LIBRARY[gymDay++ % DEFAULT_GYM_LIBRARY.length]!
    const progress = 1 + Math.min(0.15, gymSessions++ * 0.004)
    if (rand() > 0.3) return { category: group.id }
    const item = group.items.find((it) => START_KG[it.id] !== undefined)!
    const kg = Math.round((START_KG[item.id]! * progress) / 2.5) * 2.5
    const exercises: ExerciseLog[] = [
      { exerciseId: item.id, name: item.name, sets: [{ reps: 5 + Math.floor(rand() * 3), kg }] },
    ]
    return { category: group.id, exercises }
  }
  const scriptureDetails = (): Record<string, unknown> => {
    const book = BOOK_BY_ID.get(reading.book)!
    const from = reading.chapter
    const to = Math.min(book.chapters, from + Math.floor(rand() * 2))
    reading.chapter = to + 1
    if (reading.chapter > book.chapters) {
      reading.book = reading.book === 'mark' ? 'john' : 'mark'
      reading.chapter = 1
    }
    return { book: book.id, from, to }
  }
  const prayerTypes = ['morning-prayer', 'spontaneous-prayer', 'rosary', 'evening-prayer']
  const caliFocus = ['pull-ups', 'push-ups', 'dips', 'muscle-up-work', 'full-body']
  const builds = ['Technic Lamborghini', 'Millennium Falcon', 'Bonsai tree']
  const carJobs = ['service', 'brakes', 'detailing', 'tyres-and-wheels', 'diagnostics']

  const entries: Entry[] = []
  for (let day = addDays(start, 1); day <= today; day = addDays(day, 1)) {
    const weekend = [0, 6].includes(new Date(`${day}T12:00:00`).getDay())
    // Some weeks are just busier than others.
    const weekMood = 0.75 + seededRandom(Number(startOfWeek(day).replaceAll('-', '')))() * 0.5
    for (const plan of PLANS) {
      if (rand() > plan.odds[weekend ? 1 : 0] * weekMood) continue
      const skill = skills.get(plan.template)!
      const hour = Math.floor(between(plan.hours))
      if (day === today && hour > hourNow) continue
      const minutes = Math.round(between(plan.minutes))
      const at = stamp(day, hour)
      const entry: Entry = {
        id: newId(),
        skillId: skill.id,
        dayKey: day,
        loggedDayKey: day,
        hour,
        difficulty: rand() < 0.1 ? 'hard' : skill.difficulty,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        pricing: 'definition',
      }
      if (plan.template === 'gym') entry.details = gymDetails()
      if (plan.template === 'scripture') entry.details = scriptureDetails()
      if (plan.template === 'prayer') entry.details = { type: pick(prayerTypes) }
      if (plan.template === 'calisthenics') entry.details = { focus: pick(caliFocus) }
      if (plan.template === 'lego-building')
        entry.details = { set: pick(builds), finished: rand() < 0.2 }
      if (plan.template === 'car-mechanics')
        entry.details = { vehicle: 'my-car', job: pick(carJobs), finished: rand() < 0.6 }
      if (skill.mode !== 'amount') entry.minutes = minutes
      if (skill.mode === 'amount' || skill.mode === 'timeAmount') {
        entry.amount = Math.max(1, Math.round(minutes * (plan.rate ?? 1) * 10) / 10)
        if (skill.mode === 'amount') entry.amount = Math.round(entry.amount)
      }
      if (rand() < 0.15) entry.note = pick(notes)
      if (rand() < 0.3) entry.mood = (3 + Math.floor(rand() * 3)) as Entry['mood']
      entries.push(entry)
    }
  }
  await d.entries.bulkAdd(entries)

  const habitAt = stamp(start, 9)
  const habitSpecs: (Pick<
    Habit,
    'title' | 'icon' | 'schedule' | 'skillId' | 'xp' | 'kind' | 'displayName' | 'timeCondition'
  > & {
    odds: number
  })[] = [
    {
      title: 'Drink water first thing',
      kind: 'do',
      icon: 'sun',
      schedule: { type: 'daily' },
      skillId: null,
      xp: 0,
      odds: 0.85,
    },
    {
      title: 'Stretch',
      kind: 'do',
      icon: 'wind',
      schedule: { type: 'weekdays', days: [1, 3, 5] },
      skillId: skills.get('stretching')!.id,
      xp: 15,
      odds: 0.75,
    },
    {
      title: 'No phone before 08:00',
      kind: 'avoid',
      icon: 'moon',
      schedule: { type: 'daily' },
      timeCondition: { type: 'before', time: '08:00' },
      skillId: null,
      xp: 0,
      odds: 0.55,
    },
  ]
  const habits: Habit[] = habitSpecs.map(({ odds: _odds, ...h }, i) => ({
    ...h,
    id: newId(),
    color: SKILL_COLORS[(i * 3 + 1) % SKILL_COLORS.length]!,
    startDay: start,
    archived: false,
    sortOrder: i,
    createdAt: habitAt + i,
    updatedAt: habitAt + i,
    deletedAt: null,
  }))
  const checks: HabitCheck[] = []
  for (let day = start; day < today; day = addDays(day, 1)) {
    for (const [i, h] of habits.entries()) {
      if (rand() > habitSpecs[i]!.odds) continue
      const at = stamp(day, 21)
      checks.push({
        id: newId(),
        habitId: h.id,
        dayKey: day,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      })
    }
  }
  await d.habits.bulkAdd(habits)
  await d.habitChecks.bulkAdd(checks)

  const questAt = stamp(start, 10)
  const quest = (q: Partial<Quest> & Pick<Quest, 'title' | 'kind'>): Quest => ({
    notes: '',
    repeat: false,
    startDay: start,
    deadline: null,
    condition: { type: 'manual' },
    steps: [],
    skillIds: [],
    xpReward: 40,
    goldReward: 10,
    source: { type: 'user' },
    archived: false,
    id: newId(),
    createdAt: questAt,
    updatedAt: questAt,
    deletedAt: null,
    ...q,
  })
  const weeklyRun = quest({
    title: 'Run three times this week',
    kind: 'weekly',
    repeat: true,
    condition: { type: 'sessions', target: 3, skillId: skills.get('running')!.id },
    skillIds: [skills.get('running')!.id],
    xpReward: 120,
    goldReward: 30,
  })
  const dailyGuitar = quest({
    title: 'Practise scales for 15 minutes',
    kind: 'daily',
    repeat: true,
    condition: { type: 'minutes', target: 15, skillId: skills.get('guitar')!.id },
    skillIds: [skills.get('guitar')!.id],
  })
  const epic = quest({
    title: 'Run a 10k',
    kind: 'epic',
    deadline: addDays(today, 40),
    steps: [
      { id: newId(), title: 'Run 5 km without stopping', condition: { type: 'manual' } },
      {
        id: newId(),
        title: 'Log 40 km in total',
        condition: { type: 'amount', target: 40, skillId: skills.get('running')!.id },
      },
      { id: newId(), title: 'Run the 10k', condition: { type: 'manual' } },
    ],
    skillIds: [skills.get('running')!.id],
    xpReward: 400,
    goldReward: 150,
  })
  const tidy = quest({
    title: 'Sort out the spare room',
    kind: 'once',
    deadline: addDays(today, 5),
    goldReward: 40,
  })
  await d.quests.bulkAdd([weeklyRun, dailyGuitar, epic, tidy])

  // Past completions, as if they'd been earned at the time.
  const completions: QuestCompletion[] = []
  const runDays = new Map<string, number>()
  for (const e of entries) {
    if (e.skillId !== skills.get('running')!.id) continue
    const week = startOfWeek(e.dayKey)
    runDays.set(week, (runDays.get(week) ?? 0) + 1)
  }
  for (const [week, n] of runDays) {
    if (n < 3 || week === startOfWeek(today)) continue
    const at = stamp(addDays(week, 6), 20)
    completions.push({
      id: newId(),
      questId: weeklyRun.id,
      period: week,
      stepId: null,
      dayKey: addDays(week, 6),
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    })
  }
  const guitarMinutes = new Map<string, number>()
  for (const e of entries) {
    if (e.skillId === skills.get('guitar')!.id)
      guitarMinutes.set(e.dayKey, (guitarMinutes.get(e.dayKey) ?? 0) + (e.minutes ?? 0))
  }
  for (const [day, m] of guitarMinutes) {
    if (m < 15 || day === today) continue
    const at = stamp(day, 22)
    completions.push({
      id: newId(),
      questId: dailyGuitar.id,
      period: day,
      stepId: null,
      dayKey: day,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    })
  }
  const stepAt = stamp(addDays(today, -20), 19)
  completions.push({
    id: newId(),
    questId: epic.id,
    period: 'once',
    stepId: epic.steps[0]!.id,
    dayKey: addDays(today, -20),
    createdAt: stepAt,
    updatedAt: stepAt,
    deletedAt: null,
  })
  await d.questCompletions.bulkAdd(completions)

  const rewardAt = stamp(start, 11)
  const rewards = REWARD_IDEAS.slice(0, 6).map((r, i) => ({
    ...r,
    notes: '',
    archived: false,
    id: newId(),
    createdAt: rewardAt + i,
    updatedAt: rewardAt + i,
    deletedAt: null,
  }))
  await d.rewards.bulkAdd(rewards)
  const purchases: Purchase[] = [
    [rewards[1]!, -40],
    [rewards[4]!, -12],
  ].map(([r, back]) => {
    const day = addDays(today, back as number)
    const at = stamp(day, 20)
    const reward = r as (typeof rewards)[number]
    return {
      id: newId(),
      rewardId: reward.id,
      title: reward.title,
      price: reward.price,
      dayKey: day,
      refundedAt: null,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    }
  })
  await d.purchases.bulkAdd(purchases)

  const noteDays = [-1, -6, -15, -33]
  const lines = [
    'Long run felt easy for once. Sleep is helping.',
    'Skipped guitar, work ran late. Back tomorrow.',
    'First time getting through the chord changes cleanly.',
    'Quiet week. That’s fine.',
  ]
  await d.journal.bulkAdd(
    noteDays.map((back, i) => {
      const day = addDays(today, back)
      const at = stamp(day, 22)
      return {
        id: `journal-${day}`,
        dayKey: day,
        text: lines[i]!,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      }
    }),
  )
}
