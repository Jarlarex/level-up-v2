import { ArrowLeftIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { useUi } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import { PhotoThumb } from '../../components/PhotoThumb'
import { Button, EmptyState, Group, SkillIcon, inputClass } from '../../components/ui'
import { journalDays, setJournalNote, type JournalDay } from '../../data/insights'
import { journal } from '../../data/repositories'
import { formatDay } from '../../lib/format'
import { LOCALE } from '../../lib/locale'
import { entrySummary } from '../../data/skillView'

const PAGE = 14
const MOOD = ['', 'rough', 'meh', 'okay', 'good', 'great']

export function JournalScreen() {
  const world = useWorld()
  const notes = useLiveQuery(() => journal.all(), [])
  const [shown, setShown] = useState(PAGE)
  if (!world) return null

  const noteByDay = new Map((notes ?? []).map((n) => [n.dayKey, n.text]))
  const days = journalDays(world)
  const summaries = new Map(world.entries.map((e) => [e.id, entrySummary(world, e)]))
  // Today always appears so there's somewhere to write, even before logging anything.
  if (!days.some((d) => d.dayKey === world.today)) {
    days.unshift({
      dayKey: world.today,
      entries: [],
      levelUps: [],
      quests: [],
      habits: [],
      xp: 0,
      minutes: 0,
      summary: '',
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/insights"
        className="text-muted hover:text-ink -mb-2 flex w-fit items-center gap-1 text-sm"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Insights
      </Link>
      <header>
        <h1 className="font-display text-3xl font-bold">Journal</h1>
        <p className="text-muted mt-0.5 text-sm">
          Each day, written from your log. Add a line of your own if you like.
        </p>
      </header>

      {days.length === 1 && !days[0]!.summary && !noteByDay.size ? (
        <EmptyState>Your days will appear here as you log them.</EmptyState>
      ) : null}

      <ol className="flex flex-col gap-7">
        {days.slice(0, shown).map((d) => (
          <Day
            key={d.dayKey}
            day={d}
            today={world.today}
            note={noteByDay.get(d.dayKey) ?? ''}
            summaries={summaries}
          />
        ))}
      </ol>
      {days.length > shown && (
        <Button className="self-start" onClick={() => setShown((n) => n + PAGE)}>
          Show older days
        </Button>
      )}
    </div>
  )
}

function Day({
  day,
  today,
  note,
  summaries,
}: {
  day: JournalDay
  today: string
  note: string
  summaries: Map<string, string>
}) {
  const openQuickLog = useUi((s) => s.openQuickLog)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(note)
  const date = new Date(`${day.dayKey}T12:00:00`).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const relative = formatDay(day.dayKey, today)

  const save = async () => {
    await setJournalNote(day.dayKey, text)
    setEditing(false)
  }

  return (
    <li className="flex flex-col gap-2.5">
      <div className="px-1">
        <h2 className="font-display text-lg font-bold">
          {relative === 'Today' || relative === 'Yesterday' ? relative : date}
          {(relative === 'Today' || relative === 'Yesterday') && (
            <span className="text-faint ml-2 text-sm font-normal">{date}</span>
          )}
        </h2>
        {day.summary && <p className="text-muted text-sm">{day.summary}</p>}
      </div>

      {day.entries.length > 0 && (
        <Group>
          {day.entries.map(({ entry, skill, xp }) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => openQuickLog({ entryId: entry.id })}
                className="hover:bg-raised/60 flex w-full items-start gap-3 px-4 py-3 text-left text-sm transition-colors"
              >
                <span className="font-num text-faint w-11 shrink-0 pt-0.5 text-sm">
                  {String(entry.hour).padStart(2, '0')}:00
                </span>
                {skill && <SkillIcon icon={skill.icon} color={skill.color} size="sm" />}
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{skill?.name ?? 'Deleted skill'}</span>
                  <span className="text-muted">
                    {[
                      summaries.get(entry.id) && ` · ${summaries.get(entry.id)}`,
                      entry.mood && ` · felt ${MOOD[entry.mood]}`,
                    ]
                      .filter(Boolean)
                      .join('')}
                  </span>
                  {entry.note && (
                    <span className="text-muted mt-0.5 block italic">“{entry.note}”</span>
                  )}
                </span>
                {entry.photoId && <PhotoThumb photoId={entry.photoId} className="size-11" />}
                <span className="font-num text-xp shrink-0 text-base">+{xp}</span>
              </button>
            </li>
          ))}
        </Group>
      )}

      {editing ? (
        <div className="flex flex-col gap-2">
          <textarea
            aria-label={`Note for ${date}`}
            rows={3}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="How did the day go?"
            className={`${inputClass} h-auto py-2`}
          />
          <div className="flex gap-2">
            <Button variant="primary" onClick={() => void save()}>
              Save
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setText(note)
                setEditing(false)
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : note ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="border-line text-ink hover:border-faint ml-1 border-l-2 pl-3 text-left text-sm whitespace-pre-line transition-colors"
        >
          {note}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-faint hover:text-ink self-start px-1 text-sm transition-colors"
        >
          Add a note
        </button>
      )}
    </li>
  )
}
