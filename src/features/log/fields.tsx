import { CheckIcon, MinusIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { useId, useState, type ReactNode } from 'react'
import { Field, TextInput, inputClass } from '../../components/ui'
import { optionsFor } from '../../skills/registry'
import { e1rm, working } from '../../skills/definitions/gym'
import { exercises as readExercises, fmt, str } from '../../skills/helpers'
import type {
  ExerciseLog,
  ExerciseSet,
  FieldDef,
  FieldValue,
  LoggedEntry,
  Option,
  SkillContext,
  Values,
} from '../../skills/types'

export interface FieldProps {
  field: FieldDef
  value: FieldValue
  values: Values
  ctx: SkillContext
  history: LoggedEntry[]
  onChange: (v: FieldValue) => void
  autoFocus?: boolean
}

/** Renders any definition field. Every log form is built from these; no skill has its own. */
export function FieldInput(props: FieldProps) {
  const { field } = props
  switch (field.type) {
    case 'duration':
      return (
        <NumberField
          {...props}
          unit="min"
          step={1}
          presets={field.presets ?? [15, 30, 45, 60, 90]}
          presetLabel={(n) => fmt.hours(n)}
        />
      )
    case 'number':
      return (
        <NumberField
          {...props}
          unit={field.unit}
          step={field.step}
          min={field.min}
          max={field.max}
          presets={field.presets}
        />
      )
    case 'select':
    case 'library-group':
      return <SelectField {...props} />
    case 'multiselect':
      return <MultiField {...props} />
    case 'rating':
      return <RatingField {...props} />
    case 'text':
      return <TextField {...props} />
    case 'toggle':
      return <ToggleField {...props} />
    case 'time':
      return (
        <Field label={field.label} hint={field.hint}>
          {(p) => (
            <TextInput
              {...p}
              type="time"
              step={60}
              value={typeof props.value === 'string' ? props.value : ''}
              onChange={(e) => props.onChange(e.target.value || undefined)}
            />
          )}
        </Field>
      )
    case 'exercises':
      return <ExercisesField {...props} />
  }
}

// ── Numbers ─────────────────────────────────────────────────────────────────────────────────

/** "5,5" and "5.5" both work; anything unreadable is NaN so validation can flag it. */
function parseNumber(text: string): number | undefined {
  if (text.trim() === '') return undefined
  const n = Number(text.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

const sameNumber = (a: number | undefined, b: number | undefined) =>
  a === b || (Number.isNaN(a) && Number.isNaN(b))

/** A decimal input that keeps what's typed ("5.") while handing the parent a number. */
function NumberInput({
  value,
  onChange,
  ...rest
}: {
  value: number | undefined
  onChange: (n: number | undefined) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  const [seen, setSeen] = useState(value)
  // Follow changes from outside (presets, prefill) without clobbering half-typed text.
  if (!sameNumber(seen, value)) {
    setSeen(value)
    if (!sameNumber(parseNumber(text), value)) setText(value === undefined ? '' : String(value))
  }
  return (
    <TextInput
      {...rest}
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseNumber(e.target.value))
      }}
    />
  )
}

function NumberField({
  field,
  value,
  onChange,
  unit,
  presets,
  presetLabel,
  autoFocus,
}: FieldProps & {
  unit?: string
  step?: number
  min?: number
  max?: number
  presets?: number[]
  presetLabel?: (n: number) => string
}) {
  const n = typeof value === 'number' ? value : undefined
  return (
    <div className="flex flex-col gap-2">
      <Field label={unit ? `${field.label} (${unit})` : field.label} hint={field.hint}>
        {(p) => (
          <NumberInput
            {...p}
            value={n}
            onChange={onChange}
            data-autofocus={autoFocus ? true : undefined}
          />
        )}
      </Field>
      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <Chip key={p} active={n === p} onClick={() => onChange(p)}>
              {presetLabel ? presetLabel(p) : `${fmt.n(p, 2)}${unit ? ` ${unit}` : ''}`}
            </Chip>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Choices ─────────────────────────────────────────────────────────────────────────────────

export function Chip({
  active,
  onClick,
  children,
  role = 'radio',
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
  role?: 'radio' | 'checkbox'
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={active}
      onClick={onClick}
      className={`h-8 rounded-full px-3 text-sm font-medium transition-colors ${active ? 'bg-ink text-bg' : 'bg-raised text-muted hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

/** Short lists are chips (one tap); long ones, or grouped ones like books, a menu. */
function SelectField({ field, value, onChange, ctx }: FieldProps) {
  const options = optionsFor(field, ctx)
  const current = typeof value === 'string' ? value : ''
  const grouped = options.some((o) => o.group)
  if (options.length <= 8 && !grouped) {
    return (
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
        <div role="radiogroup" aria-label={field.label} className="flex flex-wrap gap-1.5">
          {options.map((o) => (
            <Chip
              key={o.value}
              active={current === o.value}
              onClick={() => onChange(current === o.value && !field.required ? undefined : o.value)}
            >
              {o.label}
            </Chip>
          ))}
        </div>
      </fieldset>
    )
  }
  const groups = new Map<string, Option[]>()
  for (const o of options) {
    const g = o.group ?? ''
    groups.set(g, [...(groups.get(g) ?? []), o])
  }
  return (
    <Field label={field.label} hint={field.hint}>
      {(p) => (
        <select
          {...p}
          className={inputClass}
          value={current}
          onChange={(e) => onChange(e.target.value || undefined)}
        >
          <option value="">Choose…</option>
          {[...groups].map(([g, os]) =>
            g ? (
              <optgroup key={g} label={g}>
                {os.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </optgroup>
            ) : (
              os.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))
            ),
          )}
        </select>
      )}
    </Field>
  )
}

function MultiField({ field, value, onChange, ctx }: FieldProps) {
  const options = optionsFor(field, ctx)
  const chosen = Array.isArray(value) ? (value as string[]) : []
  const toggle = (v: string) =>
    onChange(chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v])
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Chip
            key={o.value}
            role="checkbox"
            active={chosen.includes(o.value)}
            onClick={() => toggle(o.value)}
          >
            {o.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  )
}

function RatingField({ field, value, onChange }: FieldProps) {
  if (field.type !== 'rating') return null
  const max = field.max ?? 5
  const n = typeof value === 'number' ? value : undefined
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
      <div className="flex items-center gap-2">
        {field.low && <span className="text-faint text-xs">{field.low}</span>}
        <div role="radiogroup" aria-label={field.label} className="flex gap-1.5">
          {Array.from({ length: max }, (_, i) => i + 1).map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={n === r}
              aria-label={`${r} of ${max}`}
              onClick={() => onChange(n === r ? undefined : r)}
              className={`font-num size-9 rounded-full text-sm font-semibold transition-colors ${n !== undefined && r <= n ? 'bg-ink text-bg' : 'bg-raised text-muted hover:text-ink'}`}
            >
              {r}
            </button>
          ))}
        </div>
        {field.high && <span className="text-faint text-xs">{field.high}</span>}
      </div>
    </fieldset>
  )
}

function TextField({ field, value, onChange, history }: FieldProps) {
  const listId = useId()
  if (field.type !== 'text') return null
  const text = typeof value === 'string' ? value : ''
  const suggestions = field.suggest
    ? [...new Set(history.map((e) => str(e.values, field.key)).filter(Boolean))].slice(0, 20)
    : []
  return (
    <Field label={field.label} hint={field.hint}>
      {(p) =>
        field.multiline ? (
          <textarea
            {...p}
            rows={2}
            value={text}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={`${inputClass} h-auto py-2`}
          />
        ) : (
          <>
            <TextInput
              {...p}
              value={text}
              placeholder={field.placeholder}
              list={suggestions.length ? listId : undefined}
              onChange={(e) => onChange(e.target.value)}
            />
            {suggestions.length > 0 && (
              <datalist id={listId}>
                {suggestions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            )}
          </>
        )
      }
    </Field>
  )
}

function ToggleField({ field, value, onChange }: FieldProps) {
  const on = value === true
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex items-center justify-between gap-3 text-left"
    >
      <span className="text-sm font-medium">{field.label}</span>
      <span
        aria-hidden
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? 'bg-ink' : 'bg-raised'}`}
      >
        <span
          className={`bg-surface absolute top-0.5 size-5 rounded-full shadow transition-transform ${on ? 'translate-x-[18px]' : 'translate-x-0.5'}`}
        />
      </span>
    </button>
  )
}

// ── Gym exercises ───────────────────────────────────────────────────────────────────────────

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The most recent sets logged for an exercise, for "last time" hints. */
function lastSets(history: LoggedEntry[], exerciseId: string): ExerciseSet[] | undefined {
  for (const e of history) {
    const ex = readExercises(e.values).find((x) => x.exerciseId === exerciseId)
    if (ex && working(ex.sets).length) return working(ex.sets)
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

const describeSets = (sets: ExerciseSet[]) => {
  const same = sets.every((s) => s.reps === sets[0]!.reps && s.kg === sets[0]!.kg)
  return same
    ? `${sets.length} × ${sets[0]!.reps} @ ${fmt.n(sets[0]!.kg, 1)} kg`
    : sets.map((s) => `${s.reps}×${fmt.n(s.kg, 1)}`).join(', ')
}

function ExercisesField({ field, value, values, onChange, ctx, history }: FieldProps) {
  if (field.type !== 'exercises') return null
  const logs = readExercises({ x: value }, 'x')
  const groupId = str(values, field.groupField)
  const group = (ctx.config.library ?? []).find((g) => g.id === groupId)
  const inUse = new Set(logs.map((l) => l.exerciseId))
  const available = (group?.items ?? []).filter((i) => !inUse.has(i.id))

  const set = (next: ExerciseLog[]) => onChange(next)
  const add = (id: string, name: string) => {
    const prev = lastSets(history, id)
    const sets = prev ? prev.map((s) => ({ ...s })) : [{ reps: 8, kg: 0 }]
    set([...logs, { exerciseId: id, name, sets }])
  }
  const patch = (i: number, ex: ExerciseLog) => set(logs.map((l, j) => (j === i ? ex : l)))

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
      {logs.length === 0 && (
        <p className="text-faint text-sm">
          {group ? `Pick from your ${group.name} exercises below.` : 'Choose a day first.'}
        </p>
      )}
      {logs.map((ex, i) => (
        <ExerciseCard
          key={`${ex.exerciseId}-${i}`}
          ex={ex}
          history={history}
          onChange={(next) => patch(i, next)}
          onRemove={() => set(logs.filter((_, j) => j !== i))}
        />
      ))}
      <AddExercise options={available} onAdd={add} />
    </fieldset>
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
  const prev = lastSets(history, ex.exerciseId)
  const best = bestE1rm(history, ex.exerciseId)
  const nowBest = Math.max(0, ...working(ex.sets).map(e1rm))
  const isPr = best > 0 && nowBest > best
  const setAt = (i: number, s: ExerciseSet) =>
    onChange({ ...ex, sets: ex.sets.map((x, j) => (j === i ? s : x)) })
  return (
    <div className="bg-raised/60 flex flex-col gap-2 rounded-[var(--radius-control)] p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {ex.name}
            {isPr && <span className="text-gold ml-2 text-xs font-semibold">PR</span>}
          </p>
          {prev && <p className="text-faint text-xs">Last time: {describeSets(prev)}</p>}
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
      <div className="text-faint grid grid-cols-[1.5rem_1fr_1fr_auto_auto] items-center gap-2 text-xs">
        <span>Set</span>
        <span>Reps</span>
        <span>kg</span>
        <span>Warm-up</span>
        <span className="sr-only">Remove</span>
      </div>
      {ex.sets.map((s, i) => (
        <div key={i} className="grid grid-cols-[1.5rem_1fr_1fr_auto_auto] items-center gap-2">
          <span className="font-num text-muted text-sm">{i + 1}</span>
          <NumberInput
            aria-label={`${ex.name} set ${i + 1} reps`}
            value={s.reps}
            onChange={(n) => setAt(i, { ...s, reps: n ?? 0 })}
            className="h-9"
          />
          <NumberInput
            aria-label={`${ex.name} set ${i + 1} kg`}
            value={s.kg}
            onChange={(n) => setAt(i, { ...s, kg: n ?? 0 })}
            className="h-9"
          />
          <button
            type="button"
            role="checkbox"
            aria-checked={s.warmup === true}
            aria-label={`Set ${i + 1} is a warm-up`}
            onClick={() => setAt(i, { ...s, warmup: !s.warmup || undefined })}
            className={`mx-auto grid size-7 place-items-center rounded-md transition-colors ${s.warmup ? 'bg-ink text-bg' : 'bg-raised text-faint'}`}
          >
            {s.warmup && <CheckIcon aria-hidden className="size-4" />}
          </button>
          <button
            type="button"
            aria-label={`Remove set ${i + 1}`}
            disabled={ex.sets.length === 1}
            onClick={() => onChange({ ...ex, sets: ex.sets.filter((_, j) => j !== i) })}
            className="text-muted hover:text-ink rounded-full p-1 transition-colors disabled:opacity-30"
          >
            <MinusIcon aria-hidden className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          const last = ex.sets[ex.sets.length - 1] ?? { reps: 8, kg: 0 }
          onChange({ ...ex, sets: [...ex.sets, { reps: last.reps, kg: last.kg }] })
        }}
        className="text-muted hover:text-ink flex items-center gap-1 self-start text-sm font-medium transition-colors"
      >
        <PlusIcon aria-hidden className="size-4" /> Add set
      </button>
    </div>
  )
}

function AddExercise({
  options,
  onAdd,
}: {
  options: { id: string; name: string }[]
  onAdd: (id: string, name: string) => void
}) {
  const [custom, setCustom] = useState('')
  return (
    <div className="flex flex-col gap-2">
      {options.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onAdd(o.id, o.name)}
              className="bg-raised text-muted hover:text-ink flex h-8 items-center gap-1 rounded-full px-3 text-sm font-medium transition-colors"
            >
              <PlusIcon aria-hidden className="size-3.5" />
              {o.name}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <TextInput
          aria-label="Another exercise"
          placeholder="Another exercise"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <button
          type="button"
          disabled={!custom.trim()}
          onClick={() => {
            onAdd(slug(custom), custom.trim())
            setCustom('')
          }}
          className="bg-raised hover:bg-line shrink-0 rounded-[var(--radius-control)] px-3 text-sm font-semibold transition-colors disabled:opacity-40"
        >
          Add
        </button>
      </div>
    </div>
  )
}
