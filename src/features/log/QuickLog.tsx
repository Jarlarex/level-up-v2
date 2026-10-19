import {
  CameraIcon,
  ImageIcon,
  MagnifyingGlassIcon,
  PushPinIcon,
  RepeatIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Segmented,
  Sheet,
  SheetForm,
  SkillIcon,
  TextInput,
  inputClass,
} from '../../components/ui'
import { BONUS_LABELS, previewEntry } from '../../data/preview'
import {
  EntryValidationError,
  addSkillOption,
  deleteEntry,
  logEntry,
  updateEntry,
  type ChangeDiff,
} from '../../data/services'
import type { Entry, Mood, Skill } from '../../data/types'
import type { World } from '../../data/world'
import { addDays, type Difficulty } from '../../engine'
import { SKILL_SEARCH_FROM, historyFor, pickerOrder, viewFor } from '../../data/skillView'
import { entryValues, prefillValues, rememberedValues, validateValues } from '../../skills/registry'
import type { FieldValue, Values } from '../../skills/types'
import { FieldInput } from './fields'
import { useUi, type QuickLogPrefill } from '../../app/store'
import { useUndoToast } from '../../app/useUndoToast'
import { useWorld } from '../../app/useWorld'
import { PhotoThumb } from '../../components/PhotoThumb'
import { attachPhoto, removePhoto } from '../../data/photos'
import { shrinkImage } from '../../lib/image'
import { isNative } from '../../platform'

const photoButtonClass =
  'bg-raised hover:bg-line flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors'

const MOODS: { value: Mood; label: string }[] = [
  { value: 1, label: 'Rough' },
  { value: 2, label: 'Meh' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
]

const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'normal', label: 'Normal' },
  { value: 'hard', label: 'Hard' },
  { value: 'brutal', label: 'Brutal' },
]

export function QuickLogHost() {
  const prefill = useUi((s) => s.quickLog)
  const close = useUi((s) => s.closeQuickLog)
  const world = useWorld()
  const editing = prefill?.entryId
    ? world?.entries.find((e) => e.id === prefill.entryId)
    : undefined
  return (
    <Sheet
      open={prefill !== null && world !== undefined}
      onClose={close}
      title={editing ? 'Edit entry' : 'Log activity'}
      layout="fill"
    >
      {prefill && world && (
        // Keyed so every open starts from a fresh form.
        <QuickLogForm
          key={JSON.stringify(prefill)}
          world={world}
          prefill={prefill}
          editing={editing}
        />
      )}
    </Sheet>
  )
}

/** A fresh form for a skill: defaults, then last time's values, then the definition's prefill. */
function startingValues(
  world: World,
  skill: Skill,
  given: Pick<QuickLogPrefill, 'minutes' | 'amount' | 'distanceKm'> = {},
): Values {
  const { def, ctx } = viewFor(world, skill)
  const history = historyFor(world, skill.id)
  const values = prefillValues(def, history, ctx)
  // A title filled in from last time brings what it remembers (a book's genre and format).
  Object.assign(values, rememberedValues(def, history, values))
  const has = (key: string) => def.fields.some((f) => f.key === key)
  // A timer's minutes, what a quest still needs, or a duration and distance from something shared.
  if (given.minutes !== undefined && has('minutes')) {
    // The timer and a share can carry seconds; a field that counts whole minutes rounds them off.
    const toTheSecond = def.fields.some((f) => f.type === 'duration' && f.seconds)
    values.minutes = toTheSecond ? given.minutes : Math.max(1, Math.round(given.minutes))
  }
  if (given.amount !== undefined && has('amount')) values.amount = given.amount
  if (given.distanceKm !== undefined) {
    const amount = def.fields.find((f) => f.key === 'amount')
    if (amount?.type === 'number' && amount.unit === 'km') values.amount = given.distanceKm
    else if (has('metres')) values.metres = Math.round(given.distanceKm * 1000)
  }
  return values
}

function QuickLogForm({
  world,
  prefill,
  editing,
}: {
  world: World
  prefill: QuickLogPrefill
  editing?: Entry
}) {
  const close = useUi((s) => s.closeQuickLog)
  const celebrateDiff = useUi((s) => s.celebrateDiff)
  const toast = useUi((s) => s.toast)
  const undoToast = useUndoToast()

  const skills = useMemo(() => pickerOrder(world), [world])
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q ? skills.filter((s) => s.name.toLowerCase().includes(q)) : skills
  const lastEntry = useMemo(
    () => [...world.entries].sort((a, b) => b.createdAt - a.createdAt)[0],
    [world.entries],
  )

  const initialSkill = editing?.skillId ?? prefill.skillId ?? skills[0]?.id ?? ''
  const [skillId, setSkillId] = useState(initialSkill)
  const chosenChip = useRef<HTMLButtonElement>(null)
  // Keep the chosen skill's chip in view (opening from a skill page, or after a search). Wait a
  // frame: the sheet opens after this form mounts, and a closed dialog has nothing to scroll.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const chip = chosenChip.current
      const row = chip?.parentElement
      if (!chip || !row) return
      const c = chip.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      if (c.left < r.left || c.right > r.right) row.scrollLeft += c.left - r.left - 4
    })
    return () => cancelAnimationFrame(frame)
  }, [skillId, query])
  const skill = world.skills.find((s) => s.id === skillId)
  const [values, setValues] = useState<Values>(() =>
    editing ? entryValues(editing) : skill ? startingValues(world, skill, prefill) : {},
  )
  const [dayKey, setDayKey] = useState(editing?.dayKey ?? world.today)
  const [difficulty, setDifficulty] = useState<Difficulty>(
    editing?.difficulty ?? skill?.difficulty ?? 'normal',
  )
  const [note, setNote] = useState(editing?.note ?? prefill.note ?? '')
  const [mood, setMood] = useState<Mood | undefined>(editing?.mood)
  // undefined = leave as is, a Blob = attach this, 'remove' = take the current one off.
  const [photo, setPhoto] = useState<Blob | 'remove' | undefined>(undefined)
  const photoUrl = useMemo(
    () => (photo instanceof Blob ? URL.createObjectURL(photo) : null),
    [photo],
  )
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl)
    },
    [photoUrl],
  )
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const pickPhoto = async (input: HTMLInputElement) => {
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    try {
      setPhoto(await shrinkImage(f))
    } catch {
      setErrors(['Could not read that image.'])
    }
  }

  if (!skill) {
    return (
      <p className="text-muted px-5 pt-2 pb-6 text-sm">
        Create a skill first, then come back to log it.
      </p>
    )
  }

  const { def, ctx } = viewFor(world, skill)
  const history = historyFor(world, skill.id)
  const basic = def.fields.filter((f) => f.basic)
  const extra = def.fields.filter((f) => !f.basic)
  const fields = { dayKey, difficulty, note, mood, values }
  const draft = { skillId, ...fields }
  const setField = (key: string, v: FieldValue) =>
    setValues((prev) => {
      const next = { ...prev, [key]: v }
      // A title seen before brings its remembered fields along, like Repeat last for one book.
      return { ...next, ...rememberedValues(def, history, next, key) }
    })
  const addOption = (fieldKey: string, label: string) => addSkillOption(skill.id, fieldKey, label)

  // Only preview once the definition is happy with the values.
  const ready = validateValues(def, values).length === 0
  const preview = !editing && ready ? previewEntry(world, draft) : null

  const pickSkill = (s: Skill) => {
    setSkillId(s.id)
    setDifficulty(s.difficulty)
    // Keep a shared duration or distance when switching to the right skill.
    setValues(startingValues(world, s, prefill))
  }

  const repeatLast = () => {
    if (!lastEntry) return
    const s = world.skills.find((x) => x.id === lastEntry.skillId)
    if (!s) return
    setSkillId(s.id)
    setValues(structuredClone(entryValues(lastEntry)))
    setDifficulty(lastEntry.difficulty)
    setDayKey(world.today)
  }

  const warnLost = (result: ChangeDiff) => {
    if (result.lost.length) toast(`${skill.name} dropped back a level after this change.`, 'warn')
  }

  const save = async () => {
    setBusy(true)
    setErrors([])
    try {
      if (editing) {
        const result = await updateEntry(editing.id, fields)
        if (photo instanceof Blob) await attachPhoto(editing.id, photo)
        else if (photo === 'remove') await removePhoto(editing.id)
        celebrateDiff(result)
        warnLost(result)
        toast('Entry saved')
      } else {
        const result = await logEntry(draft)
        if (photo instanceof Blob) await attachPhoto(result.record.id, photo)
        // Everything the log earned goes on one card: XP, level-ups, quests and unlocks.
        celebrateDiff(result, {
          skillId: skill.id,
          xp: result.xp,
          before: result.ring.before,
          after: result.ring.after,
        })
      }
      close()
    } catch (e) {
      if (e instanceof EntryValidationError) setErrors(e.messages)
      else setErrors([e instanceof Error ? e.message : 'Something went wrong.'])
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!editing) return
    const result = await deleteEntry(editing.id)
    celebrateDiff(result)
    warnLost(result)
    close()
    undoToast('Entry deleted', result)
  }

  // Scoreboard skills keep their note in view: it's the one free-text thing worth adding.
  const noteInput = (
    <textarea
      aria-label="Note"
      rows={def.scoreboard ? 1 : 2}
      value={note}
      onChange={(e) => setNote(e.target.value)}
      placeholder={def.scoreboard ? 'Note (optional)' : 'What did you work on?'}
      className={`${inputClass} h-auto py-2`}
    />
  )

  const dayOptions = [
    { value: world.today, label: 'Today' },
    { value: addDays(world.today, -1), label: 'Yesterday' },
  ]
  const isEarlier = !dayOptions.some((d) => d.value === dayKey)
  const earliest = addDays(editing?.loggedDayKey ?? world.today, -world.config.maxBackdateDays)

  return (
    <SheetForm
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      footer={
        <>
          {errors.length > 0 && (
            <ul role="alert" className="text-danger flex basis-full flex-col gap-1 text-sm">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {preview && preview.levelsGained > 0 && (
            <p className="text-accent flex items-center gap-1.5 text-sm font-semibold">
              <SparkleIcon aria-hidden className="size-4" /> Reaches level {preview.levelAfter}
            </p>
          )}
          {editing && (
            <Button variant="danger" onClick={() => void remove()}>
              Delete
            </Button>
          )}
          <Button type="submit" variant="primary" className="flex-1" disabled={busy}>
            {editing ? 'Save changes' : preview ? `Log +${preview.breakdown.total} XP` : 'Log it'}
          </Button>
        </>
      }
    >
      {!editing && (
        <fieldset className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-medium">Skill</legend>
            {lastEntry && (
              <button
                type="button"
                onClick={repeatLast}
                className="text-accent flex items-center gap-1 text-xs font-semibold"
              >
                <RepeatIcon aria-hidden className="size-3.5" /> Repeat last
              </button>
            )}
          </div>
          {skills.length >= SKILL_SEARCH_FROM && (
            <div className="relative">
              <MagnifyingGlassIcon
                aria-hidden
                className="text-faint absolute top-1/2 left-3 size-4 -translate-y-1/2"
              />
              <TextInput
                aria-label="Find a skill"
                placeholder="Find a skill"
                className="h-10 pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  // Enter picks the first match rather than submitting the log.
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (shown[0]) pickSkill(shown[0])
                  }
                }}
              />
            </div>
          )}
          <div
            role="radiogroup"
            aria-label="Skill"
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1.5 [scrollbar-width:thin]"
          >
            {shown.length === 0 && (
              <p className="text-faint py-2 text-sm">No skills match “{query.trim()}”.</p>
            )}
            {shown.map((s) => (
              <button
                key={s.id}
                ref={s.id === skillId ? chosenChip : undefined}
                type="button"
                role="radio"
                aria-checked={s.id === skillId}
                onClick={() => pickSkill(s)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border py-1.5 pr-3 pl-1.5 text-sm font-medium transition-colors ${s.id === skillId ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}
              >
                <SkillIcon icon={s.icon} color={s.color} size="sm" />
                {s.name}
                {s.pinned && (
                  <PushPinIcon aria-label="pinned" weight="fill" className="text-faint size-3" />
                )}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {basic.length > 0 && (
        <div className="flex flex-col gap-4">
          {basic.map((f, i) => (
            <FieldInput
              key={`${skill.id}-${f.key}`}
              field={f}
              value={values[f.key]}
              values={values}
              ctx={ctx}
              history={history}
              onChange={(v) => setField(f.key, v)}
              onAddOption={addOption}
              autoFocus={!editing && i === 0}
            />
          ))}
        </div>
      )}

      {def.scoreboard && noteInput}

      {extra.length > 0 && (
        <details
          className="group"
          // An edit is usually about the details, so they start open.
          open={editing ? true : undefined}
        >
          <summary className="text-muted cursor-pointer text-sm font-medium">
            {def.scoreboard ? 'Add detail' : 'More details'}
          </summary>
          <div className="mt-3 flex flex-col gap-4">
            {extra.map((f) => (
              <FieldInput
                key={`${skill.id}-${f.key}`}
                field={f}
                value={values[f.key]}
                values={values}
                ctx={ctx}
                history={history}
                onChange={(v) => setField(f.key, v)}
                onAddOption={addOption}
              />
            ))}
          </div>
        </details>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">When</span>
          <Segmented
            label="When"
            value={isEarlier ? 'earlier' : dayKey}
            options={[...dayOptions, { value: 'earlier', label: 'Earlier' }]}
            onChange={(v) => setDayKey(v === 'earlier' ? addDays(world.today, -2) : v)}
          />
          {isEarlier && (
            <input
              type="date"
              aria-label="Date"
              className={inputClass}
              value={dayKey}
              min={earliest}
              max={world.today}
              onChange={(e) => e.target.value && setDayKey(e.target.value)}
            />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{def.difficultyLabel ?? 'Difficulty'}</span>
          <Segmented
            label={def.difficultyLabel ?? 'Difficulty'}
            value={difficulty}
            options={DIFFICULTY_OPTIONS}
            onChange={setDifficulty}
          />
        </div>
      </div>

      <details className="group">
        <summary className="text-muted cursor-pointer text-sm font-medium">
          {def.scoreboard ? 'Mood and photo' : 'Note, mood and photo'}
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {!def.scoreboard && noteInput}
          <div role="radiogroup" aria-label="How did it feel?" className="flex flex-wrap gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={mood === m.value}
                onClick={() => setMood(mood === m.value ? undefined : m.value)}
                className={`h-8 rounded-full px-3 text-sm font-medium transition-colors ${mood === m.value ? 'bg-ink text-bg' : 'bg-raised text-muted hover:text-ink'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Photo to attach"
                className="size-14 rounded-[8px] object-cover"
              />
            ) : editing?.photoId && photo !== 'remove' ? (
              <PhotoThumb photoId={editing.photoId} className="size-14" />
            ) : null}
            {/* Android's file picker offers the gallery alone, so the camera gets its own button. */}
            {isNative && (
              <label className={photoButtonClass}>
                <CameraIcon aria-hidden className="size-4" />
                Take photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => void pickPhoto(e.target)}
                />
              </label>
            )}
            <label className={photoButtonClass}>
              {isNative ? (
                <ImageIcon aria-hidden className="size-4" />
              ) : (
                <CameraIcon aria-hidden className="size-4" />
              )}
              {photoUrl || (editing?.photoId && photo !== 'remove')
                ? 'Change photo'
                : isNative
                  ? 'Choose photo'
                  : 'Add photo'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void pickPhoto(e.target)}
              />
            </label>
            {(photoUrl || (editing?.photoId && photo !== 'remove')) && (
              <button
                type="button"
                onClick={() => setPhoto(editing?.photoId ? 'remove' : undefined)}
                className="text-muted hover:text-ink text-sm transition-colors"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </details>

      {preview && (
        <section
          aria-label="XP preview"
          aria-live="polite"
          className="bg-bg border-line rounded-xl border p-3 text-sm"
        >
          <dl className="flex flex-col gap-1">
            <div className="text-muted flex justify-between">
              <dt>Base</dt>
              <dd className="tabular-nums">{Math.round(preview.breakdown.base)} XP</dd>
            </div>
            {preview.breakdown.steps
              .filter((s) => s.factor !== 1)
              .map((s) => (
                <div key={s.kind} className="text-muted flex justify-between">
                  <dt>
                    {s.kind === 'difficulty' && def.difficultyLabel
                      ? def.difficultyLabel
                      : BONUS_LABELS[s.kind]}
                  </dt>
                  <dd className={`tabular-nums ${s.factor > 1 ? 'text-xp' : 'text-flame'}`}>
                    ×{Number(s.factor.toFixed(2))}
                  </dd>
                </div>
              ))}
            <div className="border-line mt-1 flex justify-between border-t pt-2 font-semibold">
              <dt>Total</dt>
              <dd className="text-xp tabular-nums">+{preview.breakdown.total} XP</dd>
            </div>
          </dl>
        </section>
      )}
    </SheetForm>
  )
}
