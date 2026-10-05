import { CheckIcon } from '@phosphor-icons/react'
import { HABIT_EDIT_DAYS } from '../../data/habits'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import { addDays, isDueOn } from '../../engine'
import { LOCALE } from '../../skills/helpers'
import { useHabitToggle } from './useHabitToggle'

const weekdayShort = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, { weekday: 'short' })
const longDay = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

/**
 * The last seven days as big tap targets, today last. This is how a missed tick gets filled in
 * on a phone, where the list row only has room for today.
 */
export function BackfillStrip({ world, habit }: { world: World; habit: Habit }) {
  const toggle = useHabitToggle(habit)
  const checked = new Set(world.checks.filter((c) => c.habitId === habit.id).map((c) => c.dayKey))
  const days = Array.from({ length: HABIT_EDIT_DAYS }, (_, i) =>
    addDays(world.today, i - HABIT_EDIT_DAYS + 1),
  )
  const doneWord = habit.kind === 'avoid' ? 'held' : 'done'

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-muted mb-2 text-sm font-medium">Last 7 days</legend>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const on = checked.has(d)
          const due = isDueOn(habit.schedule, d)
          return (
            <button
              key={d}
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-label={`${d === world.today ? 'Today' : longDay(d)}: ${doneWord}`}
              onClick={() => void toggle(d)}
              className={`flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-[var(--radius-control)] text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-95 ${on ? 'text-bg' : due ? 'bg-raised text-muted hover:text-ink' : 'border-line text-faint border'}`}
              style={on ? { backgroundColor: habit.color } : undefined}
            >
              <span>{d === world.today ? 'Today' : weekdayShort(d)}</span>
              {on ? (
                <CheckIcon aria-hidden weight="bold" className="size-4" />
              ) : (
                <span className="font-num text-sm">{Number(d.slice(8))}</span>
              )}
            </button>
          )
        })}
      </div>
      <p className="text-faint text-xs">
        Tap a day to tick or untick it. Outlined days weren’t due.
      </p>
    </fieldset>
  )
}
