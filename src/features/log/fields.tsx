import { useId, useState, type ReactNode } from 'react'
import { Button, Field, TextInput, inputClass } from '../../components/ui'
import { CHIP_LIMIT, optionsFor, recentOptions, topOptions } from '../../skills/registry'
import { ExercisesField } from './ExercisesField'
import { ClockInput } from './ClockInput'
import { NumberInput } from './NumberInput'
import { fieldLabel, fmt, str } from '../../skills/helpers'
import type {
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
  /** Saves a new option to the skill's list for an editable tag field and returns its value. */
  onAddOption?: (fieldKey: string, label: string) => Promise<string>
}

/** Renders any definition field. Every log form is built from these; no skill has its own. */
export function FieldInput(props: FieldProps) {
  const { field } = props
  switch (field.type) {
    case 'duration':
      return field.seconds ? (
        <ClockField {...props} presets={field.presets ?? [15, 30, 45, 60, 90]} />
      ) : (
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
      <Field label={fieldLabel(field.label, unit)} hint={field.hint}>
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

/** A duration to the second, for sports timed by pace: h : mm : ss, with the usual preset chips. */
function ClockField({
  field,
  value,
  onChange,
  autoFocus,
  presets,
}: FieldProps & { presets: number[] }) {
  const n = typeof value === 'number' ? value : undefined
  return (
    <div className="flex flex-col gap-2">
      <Field label={field.label} hint={field.hint}>
        {(p) => (
          <ClockInput
            {...p}
            label={field.label}
            value={n}
            onChange={onChange}
            autoFocus={autoFocus}
          />
        )}
      </Field>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <Chip key={p} active={n === p} onClick={() => onChange(p)}>
            {fmt.hours(p)}
          </Chip>
        ))}
      </div>
    </div>
  )
}

// ── Choices ─────────────────────────────────────────────────────────────────────────────────

function Chip({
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

/**
 * Short lists are all chips (one tap). Long or grouped ones (prayer types, books of the Bible)
 * show the options this skill uses most as chips, with "More…" opening the full menu.
 */
function SelectField({ field, value, onChange, ctx, history }: FieldProps) {
  const [more, setMore] = useState(false)
  const options = optionsFor(field, ctx)
  const current = typeof value === 'string' ? value : ''
  const long = options.length > CHIP_LIMIT || options.some((o) => o.group)
  const pick = (v: string) => onChange(current === v && !field.required ? undefined : v)

  let chips = long ? topOptions(options, history, field.key) : options
  // Whatever's chosen stays visible, even if it came from the full menu.
  const chosen = options.find((o) => o.value === current)
  if (chosen && !chips.some((o) => o.value === current)) chips = [...chips, chosen]

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
      <div role="radiogroup" aria-label={field.label} className="flex flex-wrap gap-1.5">
        {chips.map((o) => (
          <Chip key={o.value} active={current === o.value} onClick={() => pick(o.value)}>
            {o.label}
          </Chip>
        ))}
        {long && (
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((m) => !m)}
            className="text-muted hover:text-ink h-8 rounded-full px-3 text-sm font-medium transition-colors"
          >
            {more ? 'Less' : 'More…'}
          </button>
        )}
      </div>
      {field.hint && <p className="text-faint text-xs">{field.hint}</p>}
      {long && more && (
        <FullMenu
          label={field.label}
          options={options}
          value={current}
          onChange={(v) => {
            onChange(v || undefined)
            setMore(false)
          }}
        />
      )}
    </fieldset>
  )
}

function FullMenu({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Option[]
  value: string
  onChange: (v: string) => void
}) {
  const groups = new Map<string, Option[]>()
  for (const o of options) {
    const g = o.group ?? ''
    groups.set(g, [...(groups.get(g) ?? []), o])
  }
  const render = (os: Option[]) =>
    os.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))
  return (
    <select
      aria-label={`All ${label.toLowerCase()} options`}
      className={inputClass}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Choose…</option>
      {[...groups].map(([g, os]) =>
        g ? (
          <optgroup key={g} label={g}>
            {render(os)}
          </optgroup>
        ) : (
          render(os)
        ),
      )}
    </select>
  )
}

/**
 * Tags: any number per log. The ones used most recently come first so the row stays short, and
 * past the chip limit the rest sit behind "More…". An editable list gets a "+" chip that takes
 * a new tag and saves it to this skill's list.
 */
function MultiField({ field, value, onChange, ctx, history, onAddOption }: FieldProps) {
  const [more, setMore] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  if (field.type !== 'multiselect') return null
  const options = recentOptions(optionsFor(field, ctx), history, field.key)
  // Older logs stored one genre as a string; it reads as a single tag.
  const chosen = Array.isArray(value)
    ? (value as string[])
    : typeof value === 'string' && value
      ? [value]
      : []
  const toggle = (v: string) =>
    onChange(chosen.includes(v) ? chosen.filter((x) => x !== v) : [...chosen, v])

  // "More…" only when it would reveal something: a chosen tag past the limit is shown anyway.
  const long = options.slice(CHIP_LIMIT).some((o) => !chosen.includes(o.value))
  const chips = long && !more ? options.slice(0, CHIP_LIMIT) : [...options]
  // Whatever's chosen stays visible: a tag past the limit, or one no longer on the list.
  for (const v of chosen) {
    if (chips.some((o) => o.value === v)) continue
    chips.push(options.find((o) => o.value === v) ?? { value: v, label: v })
  }

  const add = async () => {
    const label = draft.trim()
    if (!label || !onAddOption) return
    const v = await onAddOption(field.key, label)
    if (!chosen.includes(v)) onChange([...chosen, v])
    setDraft('')
    setAdding(false)
  }

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-muted mb-1.5 text-sm font-medium">{field.label}</legend>
      <div role="group" aria-label={field.label} className="flex flex-wrap gap-1.5">
        {chips.map((o) => (
          <Chip
            key={o.value}
            role="checkbox"
            active={chosen.includes(o.value)}
            onClick={() => toggle(o.value)}
          >
            {o.label}
          </Chip>
        ))}
        {field.editable && onAddOption && !adding && (
          <button
            type="button"
            aria-label={`Add a ${field.label.toLowerCase()}`}
            onClick={() => setAdding(true)}
            className="border-line text-muted hover:text-ink h-8 rounded-full border border-dashed px-3 text-sm font-medium transition-colors"
          >
            +
          </button>
        )}
        {long && (
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((m) => !m)}
            className="text-muted hover:text-ink h-8 rounded-full px-3 text-sm font-medium transition-colors"
          >
            {more ? 'Less' : 'More…'}
          </button>
        )}
      </div>
      {adding && (
        <div className="flex gap-2">
          <TextInput
            autoFocus
            aria-label={`New ${field.label.toLowerCase()}`}
            placeholder="New tag"
            maxLength={30}
            className="h-9"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter adds the tag rather than logging the whole entry.
              if (e.key === 'Enter') {
                e.preventDefault()
                void add()
              }
              if (e.key === 'Escape') setAdding(false)
            }}
          />
          <Button className="h-9" onClick={() => void add()}>
            Add
          </Button>
          <Button variant="ghost" className="h-9" onClick={() => setAdding(false)}>
            Cancel
          </Button>
        </div>
      )}
      {field.hint && <p className="text-faint text-xs">{field.hint}</p>}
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
