import { PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useWorld } from '../../app/useWorld'
import { Button, EmptyState, Group, Segmented } from '../../components/ui'
import type { Quest } from '../../data/types'
import type { QuestKind } from '../../engine'
import { QuestCard } from './QuestCard'
import { QuestEditor } from './QuestEditor'
import { SuggestedDailies } from './SuggestedDailies'

const EMPTY: Record<QuestKind, string> = {
  daily:
    'Dailies are small things worth doing every day. They can complete themselves when you log.',
  weekly: 'Weekly quests are bigger targets, like three runs or two hours of practice a week.',
  once: 'One-off quests are single goals, optionally with a deadline.',
  epic: 'Epics are long chains of steps that unlock in order, like “Learn to swim”.',
}

export function QuestsScreen() {
  const world = useWorld()
  const [tab, setTab] = useState<QuestKind>('daily')
  const [editing, setEditing] = useState<Quest | 'new' | null>(null)
  if (!world) return null

  const list = world.quests.filter((q) => q.kind === tab && !q.archived)
  const rank = (q: Quest) =>
    ({ active: 0, done: 1, expired: 2 })[world.questStates.get(q.id)!.status]
  const active = list.filter((q) => rank(q) === 0)
  // Non-repeating dailies and weeklies from past periods are history, not clutter.
  const finished = list
    .filter((q) => rank(q) > 0)
    .filter((q) => q.repeat || q.kind === 'once' || q.kind === 'epic' || q.startDay === world.today)
    .sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt)

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Quests</h1>
        <Button variant="primary" onClick={() => setEditing('new')}>
          <PlusIcon aria-hidden className="size-4" /> New quest
        </Button>
      </header>

      <Segmented
        label="Quest type"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'daily', label: 'Daily' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'once', label: 'One-off' },
          { value: 'epic', label: 'Epic' },
        ]}
      />

      {tab === 'daily' && <SuggestedDailies world={world} />}

      {active.length === 0 && finished.length === 0 ? (
        <EmptyState
          action={
            <Button variant="primary" onClick={() => setEditing('new')}>
              Add a quest
            </Button>
          }
        >
          {EMPTY[tab]}
        </EmptyState>
      ) : (
        <Group>
          {active.map((q) => (
            <li key={q.id}>
              <QuestCard world={world} quest={q} onOpen={setEditing} />
            </li>
          ))}
        </Group>
      )}

      {finished.length > 0 && (
        <details>
          <summary className="text-muted cursor-pointer text-sm font-medium">
            Done and expired ({finished.length})
          </summary>
          <Group className="mt-2">
            {finished.map((q) => (
              <li key={q.id}>
                <QuestCard world={world} quest={q} onOpen={setEditing} />
              </li>
            ))}
          </Group>
        </details>
      )}

      <QuestEditor
        world={world}
        quest={editing === 'new' ? undefined : (editing ?? undefined)}
        initialKind={tab}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}
