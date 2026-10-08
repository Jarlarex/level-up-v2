import { useEffect, useMemo, useState } from 'react'
import {
  currentHabitPrompts,
  promptKey,
  readDismissed,
  writeDismissed,
} from '../../data/habitPrompts'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import type { HabitPrompt } from '../../engine'

export interface HabitPromptState {
  habit: Habit
  prompt: HabitPrompt
  /**
   * The habit a list should leave out while the card is up: the asked habit when the question
   * is about today (the card stands in for its row); null for a last-night question, since
   * today's row is a different day's tick.
   */
  hiddenHabit: string | null
  /** "Not today": stop asking about this habit for this day, on this device. */
  dismiss: () => void
}

/** The current time, refreshed every minute, so prompts appear when their time comes. */
function useMinute(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

/**
 * The "Held?" check-in to ask right now, if any: the first timed habit whose time has passed
 * without a tick and that hasn't been answered "not today". The screen that lists habits owns
 * this, so it can show the card and leave that habit out of its list in the same render.
 */
export function useHabitPrompt(world: World | undefined): HabitPromptState | null {
  const now = useMinute()
  const today = world?.today
  // Answered on an earlier visit (read once per day), plus anything answered since mounting.
  const stored = useMemo(() => (today ? readDismissed(today) : new Set<string>()), [today])
  const [answered, setAnswered] = useState(() => new Set<string>())
  if (!world) return null

  const dismissed = (key: string) => stored.has(key) || answered.has(key)
  const prompt = currentHabitPrompts(world, now).find((p) => !dismissed(promptKey(p)))
  const habit = prompt && world.habits.find((h) => h.id === prompt.habitId)
  if (!prompt || !habit) return null

  const dismiss = () => {
    const key = promptKey(prompt)
    writeDismissed(new Set([...stored, ...answered, key]))
    setAnswered((prev) => new Set(prev).add(key))
  }
  return { habit, prompt, hiddenHabit: prompt.dayKey === world.today ? habit.id : null, dismiss }
}
