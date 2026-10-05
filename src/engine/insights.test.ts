import { describe, expect, it } from 'vitest'
import {
  describeMinutes,
  habitDueCount,
  heatmapWeeks,
  hourTotals,
  intensityLevel,
  intensityThresholds,
  periodSummary,
  totalsBy,
  totalsByDay,
  weekdayTotals,
  weeklyReview,
  type Activity,
} from './insights'
import { layoutTree } from './tree'

const act = (dayKey: string, minutes: number, xp: number, skillId = 'a', hour = 12): Activity => ({
  skillId,
  dayKey,
  hour,
  minutes,
  xp,
})

describe('totals', () => {
  const acts = [
    act('2026-03-09', 30, 60),
    act('2026-03-09', 10, 20, 'b', 7),
    act('2026-03-11', 60, 120),
  ]

  it('groups by day, by key and by period', () => {
    expect(totalsByDay(acts).get('2026-03-09')).toEqual({ xp: 80, minutes: 40, entries: 2 })
    expect(totalsBy(acts, (a) => a.skillId).get('a')).toEqual({ xp: 180, minutes: 90, entries: 2 })
    expect(periodSummary(acts, '2026-03-10', '2026-03-15')).toEqual({
      xp: 120,
      minutes: 60,
      entries: 1,
      activeDays: 1,
    })
  })

  it('totals weekdays from the start of the week and hours of the day', () => {
    const wd = weekdayTotals(acts, 1) // 9th is a Monday, 11th a Wednesday
    expect(wd[0]!.xp).toBe(80)
    expect(wd[2]!.xp).toBe(120)
    expect(weekdayTotals(acts, 0)[1]!.xp).toBe(80)
    const h = hourTotals([...acts, act('2026-03-09', 5, 5, 'a', 30)])
    expect(h[7]!.entries).toBe(1)
    expect(h[12]!.entries).toBe(2)
    expect(h[23]!.entries).toBe(1) // clamped
  })
})

describe('heatmap', () => {
  it('builds full weeks ending with the current one', () => {
    const weeks = heatmapWeeks('2026-03-11', 3, 1)
    expect(weeks).toHaveLength(3)
    expect(weeks[0]![0]).toBe('2026-02-23')
    expect(weeks[2]![6]).toBe('2026-03-15')
  })

  it('bins values by quartile, ignoring zeros', () => {
    const t = intensityThresholds([0, 10, 20, 30, 40, 1000])
    expect(t).toEqual([20, 30, 40, 1000])
    expect(intensityLevel(0, t)).toBe(0)
    expect(intensityLevel(15, t)).toBe(1)
    expect(intensityLevel(35, t)).toBe(3)
    expect(intensityLevel(999, t)).toBe(4)
    expect(intensityLevel(2000, t)).toBe(4)
    expect(intensityThresholds([0, 0])).toEqual([])
    expect(intensityLevel(5, [])).toBe(0)
  })
})

describe('habits in a range', () => {
  it('counts due days, respecting the start day and weekly targets', () => {
    expect(habitDueCount({ type: 'daily' }, '2026-03-01', '2026-03-09', '2026-03-15')).toBe(7)
    expect(habitDueCount({ type: 'daily' }, '2026-03-12', '2026-03-09', '2026-03-15')).toBe(4)
    expect(habitDueCount({ type: 'daily' }, '2026-03-20', '2026-03-09', '2026-03-15')).toBe(0)
    expect(
      habitDueCount({ type: 'weekdays', days: [1, 3] }, '2026-03-01', '2026-03-09', '2026-03-15'),
    ).toBe(2)
    expect(
      habitDueCount({ type: 'perWeek', times: 3 }, '2026-03-01', '2026-03-09', '2026-03-15'),
    ).toBe(3)
    expect(
      habitDueCount({ type: 'perWeek', times: 3 }, '2026-03-13', '2026-03-09', '2026-03-15'),
    ).toBe(1)
  })
})

describe('weekly review', () => {
  it('summarises the week and compares it with the one before', () => {
    const r = weeklyReview({
      weekStart: '2026-03-09',
      acts: [
        act('2026-03-02', 30, 50),
        act('2026-03-09', 30, 60, 'a'),
        act('2026-03-10', 60, 150, 'b'),
        act('2026-03-10', 10, 20, 'a'),
      ],
      levelUps: [
        { skillId: 'b', dayKey: '2026-03-10' },
        { skillId: 'a', dayKey: '2026-03-01' },
      ],
      questsCompleted: ['2026-03-12', '2026-03-20'],
      habits: [
        {
          schedule: { type: 'daily' },
          startDay: '2026-03-01',
          checks: new Set(['2026-03-09', '2026-03-10', '2026-03-01']),
        },
      ],
      skills: [
        { id: 'a', lastActiveDay: '2026-03-10', createdDay: '2026-03-01' },
        { id: 'old', lastActiveDay: '2026-02-20', createdDay: '2026-01-01' },
        { id: 'never', lastActiveDay: null, createdDay: '2026-03-01' },
        { id: 'new', lastActiveDay: null, createdDay: '2026-03-11' },
      ],
    })
    expect(r.weekEnd).toBe('2026-03-15')
    expect(r.summary).toEqual({ xp: 230, minutes: 100, entries: 3, activeDays: 2 })
    expect(r.previous.xp).toBe(50)
    expect(r.topSkill).toEqual({ id: 'b', xp: 150, minutes: 60 })
    expect(r.bestDay).toEqual({ dayKey: '2026-03-10', xp: 170 })
    expect(r.levelsGained).toBe(1)
    expect(r.questsCompleted).toBe(1)
    expect(r.habitRate).toBeCloseTo(2 / 7)
    expect(r.neglected).toEqual(['old', 'never'])
  })

  it('handles an empty week', () => {
    const r = weeklyReview({
      weekStart: '2026-03-09',
      acts: [],
      levelUps: [],
      questsCompleted: [],
      habits: [],
      skills: [],
    })
    expect(r).toMatchObject({ topSkill: null, bestDay: null, habitRate: null, neglected: [] })
  })

  it('describes durations', () => {
    expect(describeMinutes(45)).toBe('45 min')
    expect(describeMinutes(60)).toBe('1 h')
    expect(describeMinutes(80)).toBe('1 h 20 min')
  })
})

describe('skill tree layout', () => {
  it('centres parents over children and puts roots side by side', () => {
    const { nodes, width, depth } = layoutTree(
      [
        { id: 'fit', parentId: null },
        { id: 'run', parentId: 'fit' },
        { id: 'lift', parentId: 'fit' },
        { id: 'dead', parentId: 'lift' },
        { id: 'guitar', parentId: null },
      ],
      (a, b) => a.localeCompare(b),
    )
    const at = (id: string) => nodes.find((n) => n.id === id)!
    expect(width).toBe(3)
    expect(depth).toBe(3)
    expect(at('dead')).toMatchObject({ x: 0, depth: 2 })
    expect(at('lift')).toMatchObject({ x: 0, depth: 1 })
    expect(at('run')).toMatchObject({ x: 1, depth: 1 })
    expect(at('fit')).toMatchObject({ x: 0.5, depth: 0 })
    expect(at('guitar')).toMatchObject({ x: 2, depth: 0 })
  })

  it('treats cycles and missing parents as roots', () => {
    const { nodes } = layoutTree([
      { id: 'a', parentId: 'b' },
      { id: 'b', parentId: 'a' },
      { id: 'c', parentId: 'ghost' },
    ])
    expect(nodes).toHaveLength(3)
    expect(nodes.filter((n) => n.depth === 0).length).toBeGreaterThanOrEqual(2)
    expect(layoutTree([])).toEqual({ nodes: [], width: 0, depth: 0 })
  })
})
