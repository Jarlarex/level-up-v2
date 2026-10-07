import { useEffect, useState } from 'react'
import { useUi } from '../../app/store'
import { Button, SkillIcon } from '../../components/ui'
import { habitLabel } from '../../data/habits'
import {
  currentHabitPrompts,
  promptKey,
  readDismissed,
  writeDismissed,
} from '../../data/habitPrompts'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import type { HabitPrompt } from '../../engine'
import { useHabitToggle } from './useHabitToggle'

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
 * "Held?" for habits with a time: once the time has passed and the day isn't ticked, the app
 * asks the next time it's open. One question at a time; "Not today" stops it asking for that day.
 */
export function HabitPromptCard({ world }: { world: World }) {
  const now = useMinute()
  const [dismissed, setDismissed] = useState(() => readDismissed(world.today))
  const prompt = currentHabitPrompts(world, now).find((p) => !dismissed.has(promptKey(p)))
  const habit = prompt && world.habits.find((h) => h.id === prompt.habitId)
  // Tell Today which habit is being asked about, so it isn't listed underneath as well.
  const setPrompted = useUi((s) => s.setPromptedHabit)
  const habitId = habit?.id ?? null
  useEffect(() => {
    setPrompted(habitId)
    return () => setPrompted(null)
  }, [habitId, setPrompted])
  if (!prompt || !habit) return null

  const dismiss = () => {
    const next = new Set(dismissed).add(promptKey(prompt))
    writeDismissed(next)
    setDismissed(next)
  }
  return (
    <Prompt key={promptKey(prompt)} world={world} habit={habit} prompt={prompt} onNo={dismiss} />
  )
}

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

function Prompt({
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
      className="bg-surface mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-group)] px-4 py-2.5"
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
