import { CameraIcon, RepeatIcon, SparkleIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useState } from 'react'
import {
  Button,
  Field,
  Segmented,
  Sheet,
  SkillIcon,
  TextInput,
  inputClass,
} from '../../components/ui'
import { BONUS_LABELS, previewEntry } from '../../data/preview'
import {
  EntryValidationError,
  deleteEntry,
  logEntry,
  updateEntry,
  type ChangeDiff,
} from '../../data/services'
import type { Entry, Mood, Skill } from '../../data/types'
import type { World } from '../../data/world'
import { ENTRY_PROBLEM_TEXT, addDays, type Difficulty } from '../../engine'
import { useUi, type QuickLogPrefill } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import { PhotoThumb } from '../../components/PhotoThumb'
import { attachPhoto, removePhoto } from '../../data/photos'
import { cue } from '../../lib/feedback'
import { shrinkImage } from '../../lib/image'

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

/** Skills ordered by when they were last logged, most recent first, then the rest by name. */
function recentSkills(world: World): Skill[] {
  const last = new Map<string, number>()
  for (const e of world.entries)
    last.set(e.skillId, Math.max(last.get(e.skillId) ?? 0, e.createdAt))
  return world.skills
    .filter((s) => !s.archived)
    .sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0) || a.name.localeCompare(b.name))
}

function parseNum(v: string): number | undefined {
  if (v.trim() === '') return undefined
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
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

  const skills = useMemo(() => recentSkills(world), [world])
  const lastEntry = useMemo(
    () => [...world.entries].sort((a, b) => b.createdAt - a.createdAt)[0],
    [world.entries],
  )

  const initialSkill = editing?.skillId ?? prefill.skillId ?? skills[0]?.id ?? ''
  const [skillId, setSkillId] = useState(initialSkill)
  const skill = world.skills.find((s) => s.id === skillId)
  const [minutes, setMinutes] = useState(
    String(editing?.minutes ?? prefill.minutes ?? (skill?.mode === 'time' ? 30 : '')),
  )
  const [amount, setAmount] = useState(String(editing?.amount ?? ''))
  const [dayKey, setDayKey] = useState(editing?.dayKey ?? world.today)
  const [difficulty, setDifficulty] = useState<Difficulty>(
    editing?.difficulty ?? skill?.difficulty ?? 'normal',
  )
  const [note, setNote] = useState(editing?.note ?? '')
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

  if (!skill) {
    return <p className="text-muted text-sm">Create a skill first, then come back to log it.</p>
  }

  const showMinutes = skill.mode === 'time' || skill.mode === 'timeAmount'
  const showAmount = skill.mode === 'amount' || skill.mode === 'timeAmount'
  const fields = {
    dayKey,
    difficulty,
    minutes: showMinutes ? parseNum(minutes) : undefined,
    amount: showAmount ? parseNum(amount) : undefined,
    note,
    mood,
  }
  const draft = { skillId, ...fields }

  // Only preview once every field this skill needs has a usable value.
  const filled = (v: number | undefined, needed: boolean) =>
    needed ? v !== undefined && v > 0 : true
  const preview =
    !editing && filled(draft.minutes, showMinutes) && filled(draft.amount, showAmount)
      ? previewEntry(world, draft)
      : null

  const pickSkill = (s: Skill) => {
    setSkillId(s.id)
    setDifficulty(s.difficulty)
    if (s.mode === 'session' || s.mode === 'amount') setMinutes('')
    else if (!minutes) setMinutes('30')
  }

  const repeatLast = () => {
    if (!lastEntry) return
    const s = world.skills.find((x) => x.id === lastEntry.skillId)
    if (!s) return
    setSkillId(s.id)
    setMinutes(String(lastEntry.minutes ?? ''))
    setAmount(String(lastEntry.amount ?? ''))
    setDifficulty(lastEntry.difficulty)
    setDayKey(world.today)
  }

  const finish = (result: ChangeDiff, logged = false) => {
    celebrateDiff(result)
    // A plain log with nothing bigger to celebrate still gets a small sound.
    if (logged && !result.gained.length && !result.completedQuests.length) cue('log')
    if (result.lost.length) toast(`${skill.name} dropped back a level after this change.`, 'warn')
    close()
  }

  const save = async () => {
    setBusy(true)
    setErrors([])
    try {
      const result = editing ? await updateEntry(editing.id, fields) : await logEntry(draft)
      if (photo instanceof Blob) await attachPhoto(result.record.id, photo)
      else if (photo === 'remove') await removePhoto(result.record.id)
      if (!editing) toast(`+${result.xp} XP · ${skill.name}`, 'xp')
      finish(result, !editing)
    } catch (e) {
      if (e instanceof EntryValidationError) setErrors(e.problems.map((p) => ENTRY_PROBLEM_TEXT[p]))
      else setErrors([e instanceof Error ? e.message : 'Something went wrong.'])
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!editing || !window.confirm('Delete this entry? XP and levels will be recalculated.'))
      return
    finish(await deleteEntry(editing.id))
    toast('Entry deleted')
  }

  const dayOptions = [
    { value: world.today, label: 'Today' },
    { value: addDays(world.today, -1), label: 'Yesterday' },
  ]
  const isEarlier = !dayOptions.some((d) => d.value === dayKey)
  const earliest = addDays(editing?.loggedDayKey ?? world.today, -world.config.maxBackdateDays)

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      {!editing && (
        <fieldset className="flex flex-col gap-2">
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
          <div
            role="radiogroup"
            aria-label="Skill"
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          >
            {skills.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={s.id === skillId}
                onClick={() => pickSkill(s)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border py-1.5 pr-3 pl-1.5 text-sm font-medium transition-colors ${s.id === skillId ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}
              >
                <SkillIcon icon={s.icon} color={s.color} size="sm" />
                {s.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {(showMinutes || showAmount) && (
        <div className={`grid gap-3 ${showMinutes && showAmount ? 'grid-cols-2' : ''}`}>
          {showMinutes && (
            <Field label="Minutes">
              {(p) => (
                <TextInput
                  {...p}
                  inputMode="decimal"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  data-autofocus={!editing ? true : undefined}
                />
              )}
            </Field>
          )}
          {showAmount && (
            <Field label={skill.unit ? `Amount (${skill.unit})` : 'Amount'}>
              {(p) => (
                <TextInput
                  {...p}
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  data-autofocus={!editing && !showMinutes ? true : undefined}
                />
              )}
            </Field>
          )}
        </div>
      )}
      {showMinutes && (
        <div className="-mt-3 flex gap-2">
          {[15, 30, 45, 60, 90].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMinutes(String(m))}
              className="bg-raised text-muted hover:text-ink rounded-md px-2.5 py-1 text-xs font-medium"
            >
              {m}m
            </button>
          ))}
        </div>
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
          <span className="text-sm font-medium">Difficulty</span>
          <Segmented
            label="Difficulty"
            value={difficulty}
            options={DIFFICULTY_OPTIONS}
            onChange={setDifficulty}
          />
        </div>
      </div>

      <details className="group">
        <summary className="text-muted cursor-pointer text-sm font-medium">
          Note, mood and photo
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <textarea
            aria-label="Note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What did you work on?"
            className={`${inputClass} h-auto py-2`}
          />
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
          <div className="flex items-center gap-3">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt="Photo to attach"
                className="size-14 rounded-[8px] object-cover"
              />
            ) : editing?.photoId && photo !== 'remove' ? (
              <PhotoThumb photoId={editing.photoId} className="size-14" />
            ) : null}
            <label className="bg-raised hover:bg-line flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors">
              <CameraIcon aria-hidden className="size-4" />
              {photoUrl || (editing?.photoId && photo !== 'remove') ? 'Change photo' : 'Add photo'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  try {
                    setPhoto(await shrinkImage(f))
                  } catch {
                    setErrors(['Could not read that image.'])
                  }
                }}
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
                  <dt>{BONUS_LABELS[s.kind]}</dt>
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
          {preview.levelsGained > 0 && (
            <p className="text-accent mt-2 flex items-center gap-1.5 font-semibold">
              <SparkleIcon aria-hidden className="size-4" /> Reaches level {preview.levelAfter}
            </p>
          )}
        </section>
      )}

      {errors.length > 0 && (
        <ul role="alert" className="text-danger flex flex-col gap-1 text-sm">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        {editing && (
          <Button variant="danger" onClick={() => void remove()}>
            Delete
          </Button>
        )}
        <Button type="submit" variant="primary" className="flex-1" disabled={busy}>
          {editing ? 'Save changes' : preview ? `Log +${preview.breakdown.total} XP` : 'Log it'}
        </Button>
      </div>
    </form>
  )
}
