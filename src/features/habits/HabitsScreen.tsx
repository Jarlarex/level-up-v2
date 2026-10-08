import { PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useWorld } from '../../app/useWorld'
import { Button, EmptyState, Group } from '../../components/ui'
import { promptKey } from '../../data/habitPrompts'
import type { Habit } from '../../data/types'
import { HabitEditor } from './HabitEditor'
import { HabitPromptCard } from './HabitPromptCard'
import { HabitRow } from './HabitRow'
import { useHabitPrompt } from './useHabitPrompt'

export function HabitsScreen() {
  const world = useWorld()
  const asking = useHabitPrompt(world)
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  if (!world) return null

  // A habit asked about for today sits in the card above, not in the lists or the count.
  const list = world.habits.filter((h) => !h.archived && h.id !== asking?.hiddenHabit)
  const due = list.filter((h) => world.habitStats.get(h.id)!.dueToday)
  const rest = list.filter((h) => !world.habitStats.get(h.id)!.dueToday)

  return (
    <div className="flex flex-col gap-5">
      {asking && (
        <HabitPromptCard
          key={promptKey(asking.prompt)}
          world={world}
          habit={asking.habit}
          prompt={asking.prompt}
          onNo={asking.dismiss}
        />
      )}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Habits</h1>
          {list.length > 0 && (
            <p className="text-muted text-sm">
              {due.filter((h) => world.habitStats.get(h.id)!.doneToday).length} of {due.length} done
              today · Habit level {world.habitXp.level.level}
            </p>
          )}
        </div>
        <Button variant="primary" onClick={() => setEditing('new')}>
          <PlusIcon aria-hidden className="size-4" /> New habit
        </Button>
      </header>

      {list.length === 0 ? (
        <EmptyState
          action={
            <Button variant="primary" onClick={() => setEditing('new')}>
              Add a habit
            </Button>
          }
        >
          A daily yes or no: things to do, like stretching, or things to avoid, like your phone
          before 08:00. One tap marks today, streaks build, and every tick earns a little XP.
        </EmptyState>
      ) : (
        <>
          <Group>
            {due.map((h) => (
              <li key={h.id}>
                <HabitRow world={world} habit={h} onOpen={setEditing} />
              </li>
            ))}
          </Group>
          {rest.length > 0 && (
            <section aria-labelledby="not-today">
              <h2 id="not-today" className="text-muted mb-2 px-1 text-sm font-semibold">
                Not due today
              </h2>
              <Group>
                {rest.map((h) => (
                  <li key={h.id}>
                    <HabitRow world={world} habit={h} onOpen={setEditing} />
                  </li>
                ))}
              </Group>
            </section>
          )}
        </>
      )}

      <HabitEditor
        world={world}
        habit={editing === 'new' ? undefined : (editing ?? undefined)}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}
