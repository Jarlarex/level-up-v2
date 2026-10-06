import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { useUi } from '../../app/store'
import {
  Button,
  Field,
  Segmented,
  Sheet,
  SkillIcon,
  TextInput,
  inputClass,
} from '../../components/ui'
import { SKILL_COLORS } from '../../content/icons'
import { ICON_SET } from '../../skills/icons'
import { DEFAULT_CATEGORIES } from '../../content/categories'
import { draftFromDefinition } from '../../data/onboarding'
import { DEFINITIONS, DEFINITION_BY_KEY } from '../../skills/registry'
import type { SkillDefinition } from '../../skills/types'
import { ConfigEditor } from './ConfigEditor'
import { createSkill, updateSkill, wouldCreateCycle, type SkillDraft } from '../../data/services'
import type { Skill } from '../../data/types'
import type { World } from '../../data/world'
import { ATTRIBUTES, type Difficulty, type TrackingMode } from '../../engine'
import { ATTRIBUTE_LABELS } from '../../content/attributes'

const MODES: { value: TrackingMode; label: string; hint: string }[] = [
  { value: 'time', label: 'Time', hint: 'XP per minute spent.' },
  { value: 'amount', label: 'Amount', hint: 'XP per unit: km, pages, reps, words…' },
  { value: 'session', label: 'Session', hint: 'A flat amount of XP each time.' },
  { value: 'timeAmount', label: 'Both', hint: 'Time and amount, added together.' },
]

const BLANK: SkillDraft = {
  name: '',
  icon: 'sparkles',
  color: SKILL_COLORS[0],
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 1,
  difficulty: 'normal',
  rustEnabled: true,
  weights: {},
}

export function SkillEditor({
  world,
  skill,
  open,
  onClose,
  onSaved,
}: {
  world: World
  skill?: Skill
  open: boolean
  onClose: () => void
  onSaved?: (s: Skill) => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={skill ? `Edit ${skill.name}` : 'New skill'}>
      {open && <EditorBody world={world} skill={skill} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  )
}

function EditorBody({
  world,
  skill,
  onClose,
  onSaved,
}: {
  world: World
  skill?: Skill
  onClose: () => void
  onSaved?: (s: Skill) => void
}) {
  const [draft, setDraft] = useState<SkillDraft | null>(skill ?? null)
  if (!draft) {
    return (
      <TemplatePicker
        world={world}
        onPick={(def) => setDraft(def ? draftFromDefinition(def, world.skills.length) : BLANK)}
      />
    )
  }
  return (
    <SkillForm world={world} skill={skill} initial={draft} onClose={onClose} onSaved={onSaved} />
  )
}

function TemplatePicker({
  world,
  onPick,
}: {
  world: World
  onPick: (def: SkillDefinition | null) => void
}) {
  const [query, setQuery] = useState('')
  const taken = new Set(world.skills.map((s) => s.definitionKey).filter(Boolean))
  const q = query.trim().toLowerCase()
  const matches = DEFINITIONS.filter(
    (t) =>
      !taken.has(t.key) &&
      (!q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)),
  )

  return (
    <div className="flex flex-col gap-4">
      <Button variant="primary" onClick={() => onPick(null)}>
        Start from scratch
      </Button>
      <div className="relative">
        <MagnifyingGlassIcon
          aria-hidden
          className="text-faint absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <TextInput
          aria-label="Search templates"
          data-autofocus
          placeholder="Or pick a template…"
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {DEFAULT_CATEGORIES.map((cat) => {
        const list = matches.filter((t) => t.category === cat.key)
        if (!list.length) return null
        return (
          <section key={cat.key} aria-label={cat.name}>
            <h3 className="text-muted mb-2 px-1 text-sm font-semibold">{cat.name}</h3>
            <div className="grid grid-cols-2 gap-2">
              {list.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onPick(t)}
                  title={t.description}
                  className="border-line hover:bg-raised flex items-center gap-2 rounded-xl border p-2 text-left text-sm font-medium"
                >
                  <SkillIcon icon={t.icon} color={cat.color} size="sm" />
                  {t.name}
                </button>
              ))}
            </div>
          </section>
        )
      })}
      {!matches.length && <p className="text-muted text-center text-sm">No templates match.</p>}
    </div>
  )
}

function SkillForm({
  world,
  skill,
  initial,
  onClose,
  onSaved,
}: {
  world: World
  skill?: Skill
  initial: SkillDraft
  onClose: () => void
  onSaved?: (s: Skill) => void
}) {
  const toast = useUi((s) => s.toast)
  const [d, setD] = useState<SkillDraft>(initial)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof SkillDraft>(k: K, v: SkillDraft[K]) =>
    setD((p) => ({ ...p, [k]: v }))

  const parentOptions = useMemo(
    () =>
      world.skills.filter(
        (s) => !skill || (s.id !== skill.id && !wouldCreateCycle(world.skills, skill.id, s.id)),
      ),
    [world.skills, skill],
  )
  const reprices =
    skill &&
    (skill.mode !== d.mode ||
      skill.xpPerUnit !== d.xpPerUnit ||
      skill.sessionXp !== d.sessionXp ||
      skill.parentId !== d.parentId)
  const def = d.definitionKey ? DEFINITION_BY_KEY.get(d.definitionKey) : undefined
  // A built-in definition fixes the log's fields and units; its rates can still be tuned.
  const usesUnits = def
    ? def.xpPerUnit !== undefined
    : d.mode === 'amount' || d.mode === 'timeAmount'
  const usesSessionXp = def ? def.sessionXp !== undefined : d.mode === 'session'

  const save = async () => {
    const name = d.name.trim()
    if (!name) return setError('Give the skill a name.')
    if (usesUnits && !(d.xpPerUnit > 0)) return setError('XP per unit must be above zero.')
    try {
      const data = { ...d, name }
      const saved = skill ? await updateSkill(skill.id, data) : await createSkill(data)
      toast(skill ? 'Skill saved' : `${name} added`)
      onSaved?.(saved)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    }
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="flex items-end gap-3">
        <SkillIcon icon={d.icon} color={d.color} size="lg" />
        <div className="flex-1">
          <Field label="Name">
            {(p) => (
              <TextInput
                {...p}
                value={d.name}
                maxLength={40}
                onChange={(e) => set('name', e.target.value)}
                data-autofocus
              />
            )}
          </Field>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Icon</legend>
        <div className="grid grid-cols-9 gap-1">
          {Object.entries(ICON_SET).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              aria-pressed={d.icon === key}
              onClick={() => set('icon', key)}
              className={`flex aspect-square items-center justify-center rounded-lg ${d.icon === key ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-raised'}`}
            >
              <Icon aria-hidden className="size-4" />
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {SKILL_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              aria-pressed={d.color === c}
              onClick={() => set('color', c)}
              className={`size-8 rounded-full ring-offset-2 ring-offset-[var(--surface)] ${d.color === c ? 'ring-ink ring-2' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category">
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={d.categoryId ?? ''}
              onChange={(e) => set('categoryId', e.target.value || null)}
            >
              <option value="">None</option>
              {world.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Parent skill" hint="For grouping only: this skill keeps its own XP and time.">
          {(p) => (
            <select
              {...p}
              className={inputClass}
              value={d.parentId ?? ''}
              onChange={(e) => set('parentId', e.target.value || null)}
            >
              <option value="">None</option>
              {parentOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      {def ? (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Log</span>
          <p className="text-muted text-sm">{def.description}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Track by</span>
          <Segmented
            label="Track by"
            value={d.mode}
            options={MODES}
            onChange={(v) => set('mode', v)}
          />
          <p className="text-faint text-xs">{MODES.find((m) => m.value === d.mode)?.hint}</p>
        </div>
      )}

      {def && <ConfigEditor def={def} config={d.config} onChange={(c) => set('config', c)} />}

      {usesUnits && def && (
        <Field label={`XP per ${def.unit ?? 'unit'}`}>
          {(p) => (
            <TextInput
              {...p}
              type="number"
              min={0}
              step="any"
              value={d.xpPerUnit}
              onChange={(e) => set('xpPerUnit', Number(e.target.value))}
            />
          )}
        </Field>
      )}
      {usesUnits && !def && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit">
            {(p) => (
              <TextInput
                {...p}
                placeholder="km"
                value={d.unit}
                maxLength={12}
                onChange={(e) => set('unit', e.target.value)}
              />
            )}
          </Field>
          <Field label="XP per unit">
            {(p) => (
              <TextInput
                {...p}
                type="number"
                min={0}
                step="any"
                value={d.xpPerUnit}
                onChange={(e) => set('xpPerUnit', Number(e.target.value))}
              />
            )}
          </Field>
        </div>
      )}
      {usesSessionXp && (
        <Field label="XP per session" hint={`Default is ${world.config.sessionXp}.`}>
          {(p) => (
            <TextInput
              {...p}
              type="number"
              min={1}
              value={d.sessionXp ?? world.config.sessionXp}
              onChange={(e) => set('sessionXp', Number(e.target.value) || undefined)}
            />
          )}
        </Field>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Default difficulty</span>
        <Segmented<Difficulty>
          label="Default difficulty"
          value={d.difficulty}
          onChange={(v) => set('difficulty', v)}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'normal', label: 'Normal' },
            { value: 'hard', label: 'Hard' },
            { value: 'brutal', label: 'Brutal' },
          ]}
        />
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="accent-[var(--ink)] mt-0.5 size-4"
          checked={d.rustEnabled}
          onChange={(e) => set('rustEnabled', e.target.checked)}
        />
        <span>
          <span className="font-medium">Comeback bonus</span>
          <span className="text-faint block text-xs">
            +20% XP on your first session after two weeks away.
          </span>
        </span>
      </label>

      <details>
        <summary className="cursor-pointer text-sm font-medium">Attributes</summary>
        <p className="text-faint mt-1 text-xs">
          How much this skill trains each of your character's attributes.
        </p>
        <div className="mt-3 grid gap-2">
          {ATTRIBUTES.map((a) => (
            <label key={a} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-2 text-sm">
              {ATTRIBUTE_LABELS[a]}
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={d.weights[a] ?? 0}
                onChange={(e) => set('weights', { ...d.weights, [a]: Number(e.target.value) })}
                className="accent-[var(--ink)]"
              />
              <span className="text-muted text-right tabular-nums">
                {(d.weights[a] ?? 0).toFixed(1)}
              </span>
            </label>
          ))}
        </div>
      </details>

      {reprices && (
        <p className="bg-flame/10 text-flame rounded-lg p-3 text-sm">
          Changing how this skill earns XP re-prices its whole history. Levels may go up or down.
        </p>
      )}
      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary">
        {skill ? 'Save' : 'Create skill'}
      </Button>
    </form>
  )
}
