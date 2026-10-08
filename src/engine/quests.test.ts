import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG as C } from './config'
import { describeSchedule, habitStats, isDueOn } from './habits'
import {
  conditionProgress,
  dueCompletions,
  logPrefill,
  questPeriod,
  questRewards,
  questState,
  type CompletionFacts,
  type QuestEntry,
  type QuestFacts,
  type QuestState,
} from './quests'
import { replay } from './replay'
import { NEVER_PRACTISED_DAYS, hashString, seededRandom, suggestDailies } from './suggestions'

const TODAY = '2026-03-11' // a Wednesday

const quest = (over: Partial<QuestFacts> = {}): QuestFacts => ({
  id: 'q',
  kind: 'daily',
  createdAt: 0,
  startDay: '2026-03-01',
  repeat: true,
  deadline: null,
  condition: { type: 'minutes', target: 30, skillId: 'run' },
  steps: [],
  skillIds: ['run'],
  xpReward: 40,
  goldReward: 10,
  ...over,
})
const entry = (skillId: string, dayKey: string, minutes: number, createdAt = 100): QuestEntry => ({
  skillId,
  dayKey,
  minutes,
  createdAt,
})
const done = (over: Partial<CompletionFacts> = {}): CompletionFacts => ({
  id: 'c',
  questId: 'q',
  period: TODAY,
  stepId: null,
  createdAt: 50,
  dayKey: TODAY,
  ...over,
})
let n = 0
const ids = () => `id${++n}`

describe('quest periods', () => {
  it('runs repeating dailies and weeklies every period', () => {
    expect(questPeriod(quest(), TODAY, 1)).toEqual({
      period: TODAY,
      window: [TODAY, TODAY],
      open: true,
    })
    expect(questPeriod(quest({ kind: 'weekly' }), TODAY, 1)).toEqual({
      period: '2026-03-09',
      window: ['2026-03-09', '2026-03-15'],
      open: true,
    })
    expect(questPeriod(quest({ kind: 'weekly' }), TODAY, 0).period).toBe('2026-03-08')
  })

  it('runs non-repeating ones only in their first period', () => {
    expect(questPeriod(quest({ repeat: false, startDay: '2026-03-10' }), TODAY, 1).open).toBe(false)
    expect(questPeriod(quest({ repeat: false, startDay: TODAY }), TODAY, 1).open).toBe(true)
    expect(
      questPeriod(quest({ kind: 'weekly', repeat: false, startDay: '2026-03-09' }), TODAY, 1).open,
    ).toBe(true)
    expect(
      questPeriod(quest({ kind: 'weekly', repeat: false, startDay: '2026-03-02' }), TODAY, 1).open,
    ).toBe(false)
  })

  it('closes one-offs after the deadline', () => {
    expect(questPeriod(quest({ kind: 'once', deadline: TODAY }), TODAY, 1)).toMatchObject({
      period: 'once',
      open: true,
    })
    expect(questPeriod(quest({ kind: 'once', deadline: '2026-03-10' }), TODAY, 1).open).toBe(false)
    expect(questPeriod(quest({ kind: 'epic' }), TODAY, 1).window[1]).toBe('9999-12-31')
  })
})

describe('quest progress', () => {
  it('counts only its own skill, the window, and entries after the quest started', () => {
    const entries = [
      entry('sprint', TODAY, 10), // a sub-skill of Running keeps its own time
      entry('run', TODAY, 15),
      entry('run', '2026-03-10', 60),
      entry('guitar', TODAY, 60),
      entry('run', TODAY, 99, -1), // logged before the quest existed
    ]
    const c = { type: 'minutes' as const, target: 30, skillId: 'run' }
    expect(conditionProgress(c, entries, [TODAY, TODAY], 0)).toBe(15)
    expect(conditionProgress({ ...c, type: 'sessions' }, entries, [TODAY, TODAY], 0)).toBe(1)
    expect(
      conditionProgress(
        { ...c, type: 'amount' },
        [{ ...entry('run', TODAY, 0), amount: 5 }],
        [TODAY, TODAY],
        0,
      ),
    ).toBe(5)
  })

  it('reports state for manual, done and expired quests', () => {
    const manual = quest({ condition: { type: 'manual' } })
    expect(questState(manual, [], [], TODAY, 1)).toMatchObject({
      status: 'active',
      progress: null,
    })
    expect(questState(manual, [done()], [], TODAY, 1).status).toBe('done')
    // Yesterday's completion doesn't count for today's period.
    expect(questState(manual, [done({ period: '2026-03-10' })], [], TODAY, 1).status).toBe('active')
    expect(questState(quest({ repeat: false }), [], [], TODAY, 1).status).toBe('expired')
  })
})

describe('automatic completion', () => {
  it('completes a quest once its target is met', () => {
    const q = quest()
    expect(dueCompletions([q], [], [entry('run', TODAY, 20)], TODAY, 1, 500, ids)).toEqual([])
    const due = dueCompletions([q], [], [entry('run', TODAY, 30)], TODAY, 1, 500, ids)
    expect(due).toMatchObject([{ questId: 'q', period: TODAY, stepId: null, createdAt: 500 }])
    // Already stored: nothing more to do.
    expect(dueCompletions([q], due, [entry('run', TODAY, 30)], TODAY, 1, 600, ids)).toEqual([])
  })

  it('advances epic steps in order, one per pass, and completes the epic on the last step', () => {
    const epic = quest({
      kind: 'epic',
      condition: { type: 'manual' },
      steps: [
        {
          id: 's1',
          title: 'Run 30 min',
          condition: { type: 'minutes', target: 30, skillId: 'run' },
        },
        {
          id: 's2',
          title: 'Run 60 min',
          condition: { type: 'minutes', target: 60, skillId: 'run' },
        },
      ],
    })
    const e1 = entry('run', TODAY, 90, 100)
    const first = dueCompletions([epic], [], [e1], TODAY, 1, 200, ids)
    expect(first.map((c) => c.stepId)).toEqual(['s1'])
    // Step 2 only counts entries logged after step 1 finished.
    expect(dueCompletions([epic], first, [e1], TODAY, 1, 300, ids)).toEqual([])
    const st = questState(epic, first, [e1], TODAY, 1)
    expect(st).toMatchObject({ stepIndex: 1, progress: { current: 0, target: 60 } })

    const e2 = entry('run', TODAY, 60, 400)
    const second = dueCompletions([epic], first, [e1, e2], TODAY, 1, 500, ids)
    expect(second.map((c) => c.stepId)).toEqual(['s2', null])
    expect(questState(epic, [...first, ...second], [e1, e2], TODAY, 1)).toMatchObject({
      status: 'done',
      stepIndex: 2,
      progress: null,
    })
  })

  it('never auto-completes manual quests', () => {
    const q = quest({ condition: { type: 'manual' } })
    expect(dueCompletions([q], [], [entry('run', TODAY, 999)], TODAY, 1, 1, ids)).toEqual([])
  })
})

describe('quest rewards', () => {
  it('splits XP between linked skills and adds gold, ignoring epic steps', () => {
    const a = quest({ id: 'a', skillIds: ['run', 'guitar'], xpReward: 40, goldReward: 5 })
    const b = quest({ id: 'b', skillIds: [], xpReward: 40, goldReward: 7 })
    const r = questRewards(
      [a, b],
      [
        done({ id: 'c1', questId: 'a' }),
        done({ id: 'c2', questId: 'b' }),
        done({ id: 'c3', questId: 'a', stepId: 's1' }),
        done({ id: 'c4', questId: 'gone' }),
      ],
    )
    expect(r.gold).toBe(12)
    expect(r.bonuses).toEqual([
      { id: 'c1:run', skillId: 'run', xp: 20, createdAt: 50, dayKey: TODAY },
      { id: 'c1:guitar', skillId: 'guitar', xp: 20, createdAt: 50, dayKey: TODAY },
    ])
  })

  it('feeds bonus XP through replay to its own skill only, without counting as practice', () => {
    const rules = ['fitness', 'run', 'guitar'].map((id) => ({
      id,
      mode: 'time' as const,
      xpPerUnit: 0,
      rustEnabled: false,
    }))
    const r = replay(rules, [], [], C, [
      { id: 'b', skillId: 'run', xp: 100, createdAt: 1, dayKey: TODAY },
      { id: 'x', skillId: 'deleted', xp: 100, createdAt: 2, dayKey: TODAY },
    ])
    expect(r.skills.get('run')).toMatchObject({ totalXp: 100, lastActiveDay: null, entryCount: 0 })
    expect(r.skills.get('fitness')).toMatchObject({ totalXp: 0, lastActiveDay: null })
    expect(r.levelUps).toMatchObject([{ skillId: 'run', level: 2, sourceId: 'b' }])
  })
})

describe('habits', () => {
  const days = (...d: string[]) => new Set(d)

  it('knows when a habit is due', () => {
    expect(isDueOn({ type: 'daily' }, TODAY)).toBe(true)
    expect(isDueOn({ type: 'weekdays', days: [3] }, TODAY)).toBe(true)
    expect(isDueOn({ type: 'weekdays', days: [1, 5] }, TODAY)).toBe(false)
    expect(isDueOn({ type: 'perWeek', times: 3 }, TODAY)).toBe(true)
  })

  it('counts daily streaks; today unchecked is not yet a miss', () => {
    const s = habitStats(
      { type: 'daily' },
      days('2026-03-09', '2026-03-10'),
      '2026-03-01',
      TODAY,
      1,
    )
    expect(s).toMatchObject({
      current: 2,
      longest: 2,
      unit: 'day',
      dueToday: true,
      doneToday: false,
    })
    const broken = habitStats({ type: 'daily' }, days('2026-03-08', TODAY), '2026-03-01', TODAY, 1)
    expect(broken).toMatchObject({ current: 1, longest: 1, doneToday: true })
  })

  it('counts check-offs backfilled before the habit was created', () => {
    const s = habitStats({ type: 'daily' }, days('2026-03-10', TODAY), TODAY, TODAY, 1)
    expect(s).toMatchObject({ current: 2, longest: 2 })
  })

  it('only counts due days for weekday schedules', () => {
    // Mon/Wed: Mon 9th and Wed 11th done; Tue isn't due so doesn't break it.
    const s = habitStats(
      { type: 'weekdays', days: [1, 3] },
      days('2026-03-04', '2026-03-09', TODAY),
      '2026-03-02',
      TODAY,
      1,
    )
    expect(s.current).toBe(3)
    expect(s.longest).toBe(3)
  })

  it('counts weeks for X times a week; the current week is still in play', () => {
    const checks = days('2026-03-02', '2026-03-03', '2026-03-09')
    const s = habitStats({ type: 'perWeek', times: 2 }, checks, '2026-03-02', TODAY, 1)
    expect(s).toMatchObject({ current: 1, longest: 1, unit: 'week', thisWeek: 1, dueToday: true })
    checks.add(TODAY)
    expect(habitStats({ type: 'perWeek', times: 2 }, checks, '2026-03-02', TODAY, 1)).toMatchObject(
      {
        current: 2,
        dueToday: false,
      },
    )
    const missed = habitStats(
      { type: 'perWeek', times: 2 },
      days(TODAY, '2026-03-10'),
      '2026-02-23',
      TODAY,
      1,
    )
    expect(missed.current).toBe(1)
  })

  it('describes schedules', () => {
    expect(describeSchedule({ type: 'daily' })).toBe('Every day')
    expect(describeSchedule({ type: 'perWeek', times: 3 })).toBe('3× a week')
    expect(describeSchedule({ type: 'weekdays', days: [1, 2, 3, 4, 5] })).toBe('Weekdays')
    expect(describeSchedule({ type: 'weekdays', days: [6, 0] })).toBe('Weekends')
    expect(describeSchedule({ type: 'weekdays', days: [0, 3, 1] })).toBe('Mon, Wed, Sun')
  })
})

describe('suggested dailies', () => {
  const skills = [
    { id: 'a', lastActiveDay: TODAY },
    { id: 'b', lastActiveDay: '2026-02-01' },
    { id: 'c', lastActiveDay: null },
    { id: 'd', lastActiveDay: '2026-03-10' },
  ]

  it('is deterministic per day and variant, and independent of input order', () => {
    const one = suggestDailies(skills, TODAY)
    expect(suggestDailies([...skills].reverse(), TODAY)).toEqual(one)
    expect(one).toHaveLength(3)
    expect(new Set(one.map((s) => s.skillId)).size).toBe(3)
    expect(suggestDailies(skills, TODAY, 0, 3, new Set(['a', 'b']))).toHaveLength(2)
    expect(suggestDailies([], TODAY)).toEqual([])
  })

  it('reports days since practice, null when never practised', () => {
    const all = suggestDailies(skills, TODAY, 0, 4)
    expect(all.find((s) => s.skillId === 'c')!.daysSince).toBeNull()
    expect(all.find((s) => s.skillId === 'b')!.daysSince).toBe(38)
  })

  it('favours neglected skills', () => {
    let neglected = 0
    for (let v = 0; v < 200; v++) {
      if (suggestDailies(skills, TODAY, v, 1)[0]!.skillId === 'b') neglected++
    }
    // b weighs 38 of 38 + 10 + 1 + 1 = 50.
    expect(neglected).toBeGreaterThan(120)
    expect(NEVER_PRACTISED_DAYS).toBe(10)
  })

  it('has a uniform-ish seeded RNG', () => {
    const r = seededRandom(hashString('x'))
    const xs = Array.from({ length: 1000 }, r)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...xs)).toBeLessThan(1)
    expect(xs.reduce((a, b) => a + b) / 1000).toBeCloseTo(0.5, 1)
  })
})

describe('log prefill', () => {
  const state = (over: Partial<QuestState> = {}): QuestState => ({
    status: 'active',
    period: TODAY,
    window: [TODAY, TODAY],
    stepIndex: 0,
    progress: { current: 0, target: 30 },
    ...over,
  })

  it('opens on the skill with the minutes still needed, rounded up', () => {
    expect(logPrefill(quest(), state({ progress: { current: 7.5, target: 30 } }))).toEqual({
      skillId: 'run',
      minutes: 23,
    })
  })

  it('fills an amount to two decimals', () => {
    const q = quest({ condition: { type: 'amount', target: 10, skillId: 'run' } })
    expect(logPrefill(q, state({ progress: { current: 3.333, target: 10 } }))).toEqual({
      skillId: 'run',
      amount: 6.67,
    })
  })

  it('leaves the fields alone once the target is met', () => {
    expect(logPrefill(quest(), state({ progress: { current: 35, target: 30 } }))).toEqual({
      skillId: 'run',
    })
  })

  it('only picks the skill for a sessions quest', () => {
    const q = quest({ condition: { type: 'sessions', target: 3, skillId: 'run' } })
    expect(logPrefill(q, state({ progress: { current: 1, target: 3 } }))).toEqual({
      skillId: 'run',
    })
  })

  it('has nothing to log for a manual quest, or one that is done or expired', () => {
    expect(logPrefill(quest({ condition: { type: 'manual' } }), state({ progress: null }))).toBe(
      null,
    )
    expect(logPrefill(quest(), state({ status: 'done' }))).toBe(null)
    expect(logPrefill(quest(), state({ status: 'expired' }))).toBe(null)
  })

  it("uses an epic's current step, and stops once the steps run out", () => {
    const q = quest({
      kind: 'epic',
      condition: { type: 'manual' },
      steps: [
        { id: 's1', title: 'Read the plan', condition: { type: 'manual' } },
        {
          id: 's2',
          title: 'Run an hour',
          condition: { type: 'minutes', target: 60, skillId: 'run' },
        },
      ],
    })
    expect(logPrefill(q, state({ stepIndex: 0, progress: null }))).toBe(null)
    expect(logPrefill(q, state({ stepIndex: 1, progress: { current: 20, target: 60 } }))).toEqual({
      skillId: 'run',
      minutes: 40,
    })
    expect(logPrefill(q, state({ stepIndex: 2, progress: null }))).toBe(null)
  })
})
