import { Button, SkillIcon } from '../../components/ui'
import { habitLabel } from '../../data/habits'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import type { HabitPrompt } from '../../engine'
import { useHabitToggle } from './useHabitToggle'

function question(habit: Habit, prompt: HabitPrompt, today: string) {
  const t = habit.timeCondition!
  const avoid = habit.kind === 'avoid'
  if (prompt.dayKey !== today) return { text: 'Held last night?', yes: 'Held', no: 'No' }
  if (t.type === 'before')
    return avoid
      ? { text: `Held until ${t.time} today?`, yes: 'Held', no: 'Not today' }
      : { text: `Done before ${t.time}?`, yes: 'Done', no: 'Not today' }
  return { text: `It’s after ${t.time}. Done yet?`, yes: 'Done', no: 'Not today' }
}

/**
 * "Held?" for a habit with a time: once the time has passed and the day isn't ticked, the app
 * asks the next time it's open. The screen that lists habits picks the question (see
 * useHabitPrompt) and leaves that habit out of its list while the card is up.
 */
export function HabitPromptCard({
  world,
  habit,
  prompt,
  onNo,
}: {
  world: World
  habit: Habit
  prompt: HabitPrompt
  onNo: () => void
}) {
  const toggle = useHabitToggle(habit)
  const q = question(habit, prompt, world.today)
  return (
    <section
      aria-label="Habit check-in"
      // One line where it fits; on a phone the buttons drop under the question, right-aligned.
      className="bg-surface flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-group)] px-4 py-2.5"
    >
      <SkillIcon icon={habit.icon} color={habit.color} size="sm" />
      <p className="min-w-48 flex-1 text-sm">
        <span className="block truncate font-semibold">{habitLabel(habit)}</span>
        <span className="text-muted block truncate">{q.text}</span>
      </p>
      <div className="ml-auto flex shrink-0 gap-1.5">
        <Button className="h-8 px-3" onClick={onNo}>
          {q.no}
        </Button>
        <Button variant="primary" className="h-8 px-3" onClick={() => void toggle(prompt.dayKey)}>
          {q.yes}
        </Button>
      </div>
    </section>
  )
}
