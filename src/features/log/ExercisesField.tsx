import { MagnifyingGlassIcon, MinusIcon, PlusIcon, TrashIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { TextInput } from '../../components/ui'
import { e1rm, working } from '../../skills/definitions/gym'
import { exercises as readExercises, fmt, str } from '../../skills/helpers'
import type { ExerciseLog, ExerciseSet, LibraryGroup, LoggedEntry } from '../../skills/types'
import type { FieldProps } from './fields'
import { NumberInput } from './NumberInput'

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const round = (n: number) => Math.round(n * 100) / 100

/** The heaviest set (then most reps) logged last time for an exercise. */
function lastTopSet(history: LoggedEntry[], exerciseId: string): ExerciseSet | undefined {
  for (const e of history) {
    const ex = readExercises(e.values).find((x) => x.exerciseId === exerciseId)
    const sets = ex ? working(ex.sets) : []
    if (sets.length)
      return sets.reduce((b, s) => (s.kg > b.kg || (s.kg === b.kg && s.reps > b.reps) ? s : b))
  }
  return undefined
}

function bestE1rm(history: LoggedEntry[], exerciseId: string): number {
  let best = 0
  for (const e of history)
    for (const ex of readExercises(e.values))
      if (ex.exerciseId === exerciseId)
        for (const s of working(ex.sets)) best = Math.max(best, e1rm(s))
  return best
}

/**
 * Optional detail for a session: a top set or a PR per exercise. A lifting app holds the full
 * log, so this stays small: one set to start (last time's top set), steppers instead of the
 * keyboard, and a picker that stays folded away until it's wanted.
 */
export function ExercisesField({ field, value, values, onChange, ctx, history }: FieldProps) {
  if (field.type !== 'exercises') return null
  const logs = readExercises({ x: value }, 'x')

  const add = (exerciseId: string, name: string) => {
    if (logs.some((l) => l.exerciseId === exerciseId)) return
    const top = lastTopSet(history, exerciseId)
    const set = top ? { reps: top.reps, kg: top.kg } : { reps: 5, kg: 20 }
    onChange([...logs, { exerciseId, name, sets: [set] }])
  }
  const patch = (i: number, ex: ExerciseLog) => onChange(logs.map((l, j) => (j === i ? ex : l)))

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
      {logs.map((ex, i) => (
        <ExerciseCard
          key={`${ex.exerciseId}-${i}`}
          ex={ex}
          history={history}
          onChange={(next) => patch(i, next)}
          onRemove={() => onChange(logs.filter((_, j) => j !== i))}
        />
      ))}
      <ExercisePicker
        library={ctx.config.library ?? []}
        groupId={str(values, field.groupField)}
        inUse={new Set(logs.map((l) => l.exerciseId))}
        onAdd={add}
      />
    </fieldset>
  )
}

function Stepper({
  label,
  value,
  step,
  width,
  onChange,
}: {
  label: string
  value: number
  step: number
  width: string
  onChange: (n: number) => void
}) {
  const button =
    'bg-raised text-muted hover:text-ink grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] transition-[color,transform] active:scale-95'
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`${label}, less`}
        onClick={() => onChange(Math.max(0, round(value - step)))}
        className={button}
      >
        <MinusIcon aria-hidden className="size-4" />
      </button>
      <NumberInput
        compact
        aria-label={label}
        value={value}
        onChange={(n) => onChange(n !== undefined && Number.isFinite(n) ? n : 0)}
        className={width}
      />
      <button
        type="button"
        aria-label={`${label}, more`}
        onClick={() => onChange(round(value + step))}
        className={button}
      >
        <PlusIcon aria-hidden className="size-4" />
      </button>
    </div>
  )
}

function ExerciseCard({
  ex,
  history,
  onChange,
  onRemove,
}: {
  ex: ExerciseLog
  history: LoggedEntry[]
  onChange: (ex: ExerciseLog) => void
  onRemove: () => void
}) {
  const prev = lastTopSet(history, ex.exerciseId)
  const best = bestE1rm(history, ex.exerciseId)
  const nowBest = Math.max(0, ...working(ex.sets).map(e1rm))
  const isPr = best > 0 && nowBest > best
  const setAt = (i: number, s: ExerciseSet) =>
    onChange({ ...ex, sets: ex.sets.map((x, j) => (j === i ? s : x)) })

  return (
    <div className="bg-raised/60 flex flex-col gap-2.5 rounded-[var(--radius-control)] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {ex.name}
            {isPr && <span className="text-gold ml-2 text-xs font-semibold">PR</span>}
          </p>
          {prev && (
            <p className="text-faint text-xs">
              Last time {fmt.n(prev.kg, 1)} kg × {prev.reps}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={`Remove ${ex.name}`}
          onClick={onRemove}
          className="text-muted hover:text-danger -m-1 rounded-full p-1 transition-colors"
        >
          <TrashIcon aria-hidden className="size-4" />
        </button>
      </div>
      {ex.sets.map((s, i) => (
        <div key={i} className="flex flex-wrap items-center gap-x-2 gap-y-2">
          <Stepper
            label={`${ex.name} set ${i + 1} reps`}
            value={s.reps}
            step={1}
            width="w-11"
            onChange={(reps) => setAt(i, { ...s, reps })}
          />
          <span aria-hidden className="text-faint text-xs">
            ×
          </span>
          <Stepper
            label={`${ex.name} set ${i + 1} kg`}
            value={s.kg}
            step={2.5}
            width="w-14"
            onChange={(kg) => setAt(i, { ...s, kg })}
          />
          <span aria-hidden className="text-faint text-xs">
            kg
          </span>
          {ex.sets.length > 1 && (
            <button
              type="button"
              aria-label={`Remove set ${i + 1}`}
              onClick={() => onChange({ ...ex, sets: ex.sets.filter((_, j) => j !== i) })}
              className="text-muted hover:text-ink ml-auto rounded-full p-1 transition-colors"
            >
              <XIcon aria-hidden className="size-4" />
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          const last = ex.sets[ex.sets.length - 1] ?? { reps: 5, kg: 20 }
          onChange({ ...ex, sets: [...ex.sets, { reps: last.reps, kg: last.kg }] })
        }}
        className="text-muted hover:text-ink flex items-center gap-1 self-start text-sm font-medium transition-colors"
      >
        <PlusIcon aria-hidden className="size-4" /> Another set
      </button>
    </div>
  )
}

/** Folded away until wanted; then a search over the whole library, the chosen day first. */
function ExercisePicker({
  library,
  groupId,
  inUse,
  onAdd,
}: {
  library: LibraryGroup[]
  groupId: string | undefined
  inUse: Set<string>
  onAdd: (id: string, name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-raised text-muted hover:text-ink flex h-9 items-center gap-1.5 self-start rounded-full px-3 text-sm font-medium transition-colors"
      >
        <PlusIcon aria-hidden className="size-4" /> Add exercise
      </button>
    )
  }

  const ordered = [...library].sort((a, b) => Number(b.id === groupId) - Number(a.id === groupId))
  const seen = new Set<string>()
  const all = ordered
    .flatMap((g) => g.items.map((it) => ({ ...it, group: g.name, here: g.id === groupId })))
    .filter((it) => {
      if (inUse.has(it.id) || seen.has(it.id)) return false
      seen.add(it.id)
      return true
    })
  const q = query.trim().toLowerCase()
  const matches = (
    q ? all.filter((it) => it.name.toLowerCase().includes(q)) : all.filter((it) => it.here)
  ).slice(0, 8)
  const exact = all.some((it) => it.name.toLowerCase() === q)
  const pick = (id: string, name: string) => {
    onAdd(id, name)
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <MagnifyingGlassIcon
          aria-hidden
          className="text-faint absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <TextInput
          aria-label="Find an exercise"
          placeholder="Find an exercise"
          autoFocus
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks rather than submitting the log; Escape folds the picker, not the sheet.
            if (e.key === 'Enter') {
              e.preventDefault()
              if (matches[0]) pick(matches[0].id, matches[0].name)
              else if (q) pick(slug(query), query.trim())
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            }
          }}
        />
      </div>
      <ul aria-label="Exercises" className="flex flex-col">
        {matches.map((it) => (
          <li key={it.id}>
            <button
              type="button"
              onClick={() => pick(it.id, it.name)}
              className="hover:bg-raised flex w-full items-center justify-between gap-3 rounded-[var(--radius-control)] px-3 py-2 text-left text-sm transition-colors"
            >
              <span>{it.name}</span>
              {!it.here && <span className="text-faint text-xs">{it.group}</span>}
            </button>
          </li>
        ))}
        {q && !exact && (
          <li>
            <button
              type="button"
              onClick={() => pick(slug(query), query.trim())}
              className="hover:bg-raised text-muted flex w-full items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-2 text-left text-sm transition-colors"
            >
              <PlusIcon aria-hidden className="size-4" /> Add “{query.trim()}”
            </button>
          </li>
        )}
        {!q && !matches.length && (
          <li className="text-faint px-3 py-2 text-sm">Type to search every exercise.</li>
        )}
      </ul>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="text-muted hover:text-ink self-start px-3 py-1 text-sm transition-colors"
      >
        Cancel
      </button>
    </div>
  )
}
