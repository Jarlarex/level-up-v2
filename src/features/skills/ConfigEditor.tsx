import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { TextInput } from '../../components/ui'
import type { LibraryGroup, Option, SkillConfig, SkillDefinition } from '../../skills/types'

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A value not already in use, so renaming or re-adding never collides with history. */
function freshId(label: string, taken: Set<string>) {
  const base = slug(label) || 'item'
  let id = base
  for (let i = 2; taken.has(id); i++) id = `${base}-${i}`
  return id
}

/**
 * Edits the parts of a skill its definition lets you change: option lists marked editable and
 * the library (the gym split). Removing an option only hides it from the form; entries that
 * used it keep their value and still show its label.
 */
export function ConfigEditor({
  def,
  config,
  onChange,
}: {
  def: SkillDefinition
  config: SkillConfig | undefined
  onChange: (c: SkillConfig) => void
}) {
  const editable = def.fields.filter((f) => f.type === 'select' && f.editable)
  const hasLibrary = def.fields.some((f) => f.type === 'library-group')
  if (!editable.length && !hasLibrary) return null

  const options = (key: string): Option[] => {
    const field = def.fields.find((f) => f.key === key)
    return (
      config?.options?.[key] ??
      def.defaultConfig?.options?.[key] ??
      (field && 'options' in field ? field.options : [])
    )
  }
  const setOptions = (key: string, list: Option[]) =>
    onChange({ ...config, options: { ...config?.options, [key]: list } })
  const library = config?.library ?? def.defaultConfig?.library ?? []

  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium">Lists and options</summary>
      <div className="mt-3 flex flex-col gap-5">
        {hasLibrary && (
          <LibraryEditor library={library} onChange={(l) => onChange({ ...config, library: l })} />
        )}
        {editable.map((f) => (
          <OptionListEditor
            key={f.key}
            label={f.label}
            list={options(f.key)}
            onChange={(l) => setOptions(f.key, l)}
          />
        ))}
      </div>
    </details>
  )
}

function OptionListEditor({
  label,
  list,
  onChange,
}: {
  label: string
  list: Option[]
  onChange: (l: Option[]) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-muted mb-1 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {list.map((o) => (
          <span
            key={o.value}
            className="bg-raised flex h-8 items-center gap-1 rounded-full pr-1 pl-3 text-sm"
          >
            {o.label}
            <button
              type="button"
              aria-label={`Remove ${o.label}`}
              disabled={list.length === 1}
              onClick={() => onChange(list.filter((x) => x.value !== o.value))}
              className="text-muted hover:text-ink rounded-full p-1 disabled:opacity-30"
            >
              <XIcon aria-hidden className="size-3.5" />
            </button>
          </span>
        ))}
      </div>
      <AddRow
        placeholder={`Add to ${label.toLowerCase()}`}
        onAdd={(name) =>
          onChange([
            ...list,
            { value: freshId(name, new Set(list.map((o) => o.value))), label: name },
          ])
        }
      />
    </fieldset>
  )
}

function LibraryEditor({
  library,
  onChange,
}: {
  library: LibraryGroup[]
  onChange: (l: LibraryGroup[]) => void
}) {
  const patch = (i: number, g: LibraryGroup) => onChange(library.map((x, j) => (j === i ? g : x)))
  const move = (i: number, by: number) => {
    const next = [...library]
    const [g] = next.splice(i, 1)
    next.splice(i + by, 0, g!)
    onChange(next)
  }
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-muted mb-1 text-sm font-medium">Split and exercises</legend>
      <p className="text-faint -mt-1 text-xs">
        The log suggests the next day in this order. Removing an exercise keeps its history.
      </p>
      {library.map((g, i) => (
        <div
          key={g.id}
          className="bg-raised/60 flex flex-col gap-2 rounded-[var(--radius-control)] p-3"
        >
          <div className="flex items-center gap-1">
            <TextInput
              aria-label={`Name of ${g.name}`}
              value={g.name}
              maxLength={30}
              onChange={(e) => patch(i, { ...g, name: e.target.value })}
              className="h-9 font-semibold"
            />
            <IconButton label={`Move ${g.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUpIcon aria-hidden className="size-4" />
            </IconButton>
            <IconButton
              label={`Move ${g.name} down`}
              disabled={i === library.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDownIcon aria-hidden className="size-4" />
            </IconButton>
            <IconButton
              label={`Remove ${g.name}`}
              disabled={library.length === 1}
              onClick={() => onChange(library.filter((_, j) => j !== i))}
            >
              <XIcon aria-hidden className="size-4" />
            </IconButton>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {g.items.map((it) => (
              <span
                key={it.id}
                className="bg-surface flex h-8 items-center gap-1 rounded-full pr-1 pl-3 text-sm"
              >
                {it.name}
                <button
                  type="button"
                  aria-label={`Remove ${it.name}`}
                  onClick={() => patch(i, { ...g, items: g.items.filter((x) => x.id !== it.id) })}
                  className="text-muted hover:text-ink rounded-full p-1"
                >
                  <XIcon aria-hidden className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <AddRow
            placeholder={`Add an exercise to ${g.name}`}
            onAdd={(name) => {
              // Ids are shared across the split so the same lift keeps one history.
              const existing = library.flatMap((x) => x.items).find((x) => x.name === name)
              const id =
                existing?.id ??
                freshId(name, new Set(library.flatMap((x) => x.items.map((y) => y.id))))
              if (g.items.some((x) => x.id === id)) return
              patch(i, { ...g, items: [...g.items, { id, name }] })
            }}
          />
        </div>
      ))}
      <AddRow
        placeholder="Add a day, e.g. Upper"
        onAdd={(name) =>
          onChange([
            ...library,
            { id: freshId(name, new Set(library.map((g) => g.id))), name, items: [] },
          ])
        }
      />
    </fieldset>
  )
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="text-muted hover:text-ink hover:bg-raised shrink-0 rounded-full p-2 transition-colors disabled:opacity-30"
    >
      {children}
    </button>
  )
}

function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (name: string) => void }) {
  const [text, setText] = useState('')
  const submit = () => {
    const name = text.trim()
    if (!name) return
    onAdd(name)
    setText('')
  }
  return (
    <div className="flex gap-2">
      <TextInput
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        maxLength={40}
        className="h-9"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter adds here rather than submitting the whole skill form.
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
        }}
      />
      <button
        type="button"
        aria-label={`${placeholder}: add`}
        disabled={!text.trim()}
        onClick={submit}
        className="bg-raised hover:bg-line grid size-9 shrink-0 place-items-center rounded-[var(--radius-control)] transition-colors disabled:opacity-40"
      >
        <PlusIcon aria-hidden className="size-4" />
      </button>
    </div>
  )
}
