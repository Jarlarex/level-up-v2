import { useCallback } from 'react'
import { useUi } from '../../app/store'
import { useAction } from '../../app/useAction'
import { habitLabel, toggleHabit } from '../../data/habits'
import type { Habit } from '../../data/types'
import { cue } from '../../lib/feedback'

/** Ticks or unticks one day of a habit, with the check sound and an XP toast for a tick. */
export function useHabitToggle(habit: Habit) {
  const run = useAction()
  const toast = useUi((s) => s.toast)
  return useCallback(
    (day: string) =>
      run(() => toggleHabit(habit.id, day)).then((r) => {
        if (!r?.checked) return r
        if (!r.gained.length) cue('check')
        if (r.xp > 0) toast(`+${r.xp} XP · ${habitLabel(habit)}`, 'xp')
        return r
      }),
    [run, toast, habit],
  )
}
