import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useWorld } from '../../app/useWorld'
import { Button, EmptyState } from '../../components/ui'
import type { Habit } from '../../data/types'
import { HabitEditor } from './HabitEditor'
import { HabitRow } from './HabitRow'

export function HabitsScreen() {
  const world = useWorld()
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  if (!world) return null

  const list = world.habits.filter((h) => !h.archived)
  const due = list.filter((h) => world.habitStats.get(h.id)!.dueToday)
  const rest = list.filter((h) => !world.habitStats.get(h.id)!.dueToday)

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Habits</h1>
          {list.length > 0 && (
            <p className="text-muted text-sm">
              {due.filter((h) => world.habitStats.get(h.id)!.doneToday).length} of {due.length} done
              today
            </p>
          )}
        </div>
        <Button variant="primary" onClick={() => setEditing('new')}>
          <Plus aria-hidden className="size-4" /> New habit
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
          Habits are small things you want to do regularly. Check them off to build streaks, and
          link a skill to earn XP.
        </EmptyState>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {due.map((h) => (
              <li key={h.id}>
                <HabitRow world={world} habit={h} onOpen={setEditing} />
              </li>
            ))}
          </ul>
          {rest.length > 0 && (
            <section aria-labelledby="not-today">
              <h2
                id="not-today"
                className="text-faint mb-2 text-xs font-semibold tracking-wide uppercase"
              >
                Not due today
              </h2>
              <ul className="flex flex-col gap-2">
                {rest.map((h) => (
                  <li key={h.id}>
                    <HabitRow world={world} habit={h} onOpen={setEditing} />
                  </li>
                ))}
              </ul>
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
