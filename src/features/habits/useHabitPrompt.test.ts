// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAIN_DB, db, switchDatabase } from '../../data/db'
import { createHabit, toggleHabit, type HabitDraft } from '../../data/habits'
import { loadWorld } from '../../data/world'
import { addDays } from '../../engine'
import { useHabitPrompt } from './useHabitPrompt'

/** A local time on Thursday 8 October 2026. */
const at = (h: number, m = 0, day = 8) => new Date(2026, 9, day, h, m)

const phone = (over: Partial<HabitDraft> = {}): HabitDraft => ({
  title: 'No phone before 08:00',
  icon: 'moon',
  color: '#7f8ea3',
  schedule: { type: 'daily' },
  skillId: null,
  xp: 10,
  kind: 'avoid',
  timeCondition: { type: 'before', time: '08:00' },
  ...over,
})

beforeEach(async () => {
  // Only the clock is faked: the fake IndexedDB still needs real timers to settle.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(at(9, 30))
  localStorage.clear()
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useHabitPrompt', () => {
  it('asks about a timed habit once its time has passed', async () => {
    const habit = await createHabit(phone())
    const world = await loadWorld()
    const { result } = renderHook(() => useHabitPrompt(world))
    expect(result.current?.habit.id).toBe(habit.id)
    expect(result.current?.prompt.dayKey).toBe(world.today)
    // The card stands in for today's row, so the lists leave the habit out.
    expect(result.current?.hiddenHabit).toBe(habit.id)
  })

  it('is quiet before the time, and once the day is ticked', async () => {
    const habit = await createHabit(phone())
    vi.setSystemTime(at(7, 0))
    let world = await loadWorld()
    expect(renderHook(() => useHabitPrompt(world)).result.current).toBeNull()

    vi.setSystemTime(at(9, 30))
    await toggleHabit(habit.id, world.today)
    world = await loadWorld()
    expect(renderHook(() => useHabitPrompt(world)).result.current).toBeNull()
  })

  it('"Not today" hides the question and remembers it on this device', async () => {
    await createHabit(phone())
    const world = await loadWorld()
    const { result } = renderHook(() => useHabitPrompt(world))
    act(() => result.current!.dismiss())
    expect(result.current).toBeNull()
    // The next screen, or a reload, stays quiet too.
    expect(renderHook(() => useHabitPrompt(world)).result.current).toBeNull()
  })

  it('asks in the morning whether a late-night avoid habit was held last night', async () => {
    const habit = await createHabit(
      phone({ title: 'No screens after 22:00', timeCondition: { type: 'after', time: '22:00' } }),
      at(12, 0, 7).getTime(),
    )
    const world = await loadWorld()
    const { result } = renderHook(() => useHabitPrompt(world))
    expect(result.current?.habit.id).toBe(habit.id)
    expect(result.current?.prompt.dayKey).toBe(addDays(world.today, -1))
    // The question is about last night, so today's row stays where it is.
    expect(result.current?.hiddenHabit).toBeNull()
  })

  it('has nothing to ask without a world', () => {
    expect(renderHook(() => useHabitPrompt(undefined)).result.current).toBeNull()
  })
})
