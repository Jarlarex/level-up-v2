import { CheckIcon, FlameIcon } from '@phosphor-icons/react'
import { useAction } from '../../app/useAction'
import { cue } from '../../lib/feedback'
import { SkillIcon } from '../../components/ui'
import { HABIT_EDIT_DAYS, toggleHabit } from '../../data/habits'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import { addDays, describeSchedule, isDueOn } from '../../engine'

const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function HabitRow({
  world,
  habit,
  onOpen,
  compact = false,
}: {
  world: World
  habit: Habit
  onOpen?: (h: Habit) => void
  compact?: boolean
}) {
  const run = useAction()
  const stats = world.habitStats.get(habit.id)!
  const checked = new Set(world.checks.filter((c) => c.habitId === habit.id).map((c) => c.dayKey))
  const days = Array.from({ length: HABIT_EDIT_DAYS }, (_, i) =>
    addDays(world.today, i - HABIT_EDIT_DAYS + 1),
  )
  const skill = world.skills.find((s) => s.id === habit.skillId)
  const toggle = (day: string) =>
    void run(() => toggleHabit(habit.id, day)).then((r) => {
      if (r?.checked && !r.gained.length) cue('check')
    })

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={stats.doneToday}
        aria-label={`${habit.title} today`}
        onClick={() => toggle(world.today)}
        // Habits are round, quests are square: same size, so a mixed list lines up.
        className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color] duration-200 active:scale-90"
        style={{
          borderColor: habit.color,
          backgroundColor: stats.doneToday ? habit.color : 'transparent',
        }}
      >
        {stats.doneToday && <CheckIcon aria-hidden className="text-bg size-3.5" weight="bold" />}
      </button>
      <SkillIcon icon={habit.icon} color={habit.color} size="sm" />

      <button
        type="button"
        onClick={() => onOpen?.(habit)}
        disabled={!onOpen}
        className="min-w-0 flex-1 text-left disabled:cursor-default"
      >
        <p className="truncate font-medium">{habit.title}</p>
        <p className="text-faint flex items-center gap-2 truncate text-xs">
          <span>
            {describeSchedule(habit.schedule)}
            {habit.schedule.type === 'perWeek' &&
              ` · ${stats.thisWeek}/${habit.schedule.times} this week`}
          </span>
          {skill && habit.xp > 0 && (
            <span className="text-xp">
              +{habit.xp} XP {skill.name}
            </span>
          )}
        </p>
      </button>

      {!compact && (
        <div
          role="group"
          aria-label={`${habit.title}, last 7 days`}
          className="hidden gap-1 sm:flex"
        >
          {days.map((d) => {
            const on = checked.has(d)
            const due = isDueOn(habit.schedule, d)
            return (
              <button
                key={d}
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-label={new Date(`${d}T12:00:00`).toLocaleDateString(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                })}
                onClick={() => toggle(d)}
                className={`flex size-7 items-center justify-center rounded-md text-[10px] font-semibold ${on ? 'text-black' : due ? 'bg-raised text-muted' : 'text-faint'}`}
                style={on ? { backgroundColor: habit.color } : undefined}
              >
                {DAY_LETTER[new Date(`${d}T12:00:00Z`).getUTCDay()]}
              </button>
            )
          })}
        </div>
      )}

      <p
        className={`flex w-12 shrink-0 items-center justify-end gap-1 text-sm font-semibold tabular-nums ${stats.current ? 'text-flame' : 'text-faint'}`}
        title={`Streak: ${stats.current} ${stats.unit}${stats.current === 1 ? '' : 's'}`}
      >
        <FlameIcon aria-hidden className="size-4" />
        {stats.current}
        <span className="sr-only">{stats.unit === 'week' ? 'week' : 'day'} streak</span>
      </p>
    </div>
  )
}
