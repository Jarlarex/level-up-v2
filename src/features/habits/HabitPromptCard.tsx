import { useEffect, useState } from 'react'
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
      className="bg-surface mb-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-group)] px-4 py-3"
    >
      <SkillIcon icon={habit.icon} color={habit.color} size="sm" />
      <p className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">{habitLabel(habit)}</span>
        <span className="text-muted">{q.text}</span>
      </p>
      <div className="flex gap-2">
        <Button className="h-9" onClick={onNo}>
          {q.no}
        </Button>
        <Button variant="primary" className="h-9" onClick={() => void toggle(prompt.dayKey)}>
          {q.yes}
        </Button>
      </div>
    </section>
  )
}
