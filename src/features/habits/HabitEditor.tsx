import { useState } from 'react'
import { useUi } from '../../app/store'
import { useAction } from '../../app/useAction'
import { useUndoToast } from '../../app/useUndoToast'
import {
  Button,
  Field,
  Segmented,
  Sheet,
  SheetForm,
  TextInput,
  inputClass,
} from '../../components/ui'
import { SKILL_COLORS } from '../../content/colors'
import { useIconSet } from '../../skills/icons'
import {
  createHabit,
  deleteHabit,
  habitLabel,
  updateHabit,
  type HabitDraft,
} from '../../data/habits'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import { addDays, isDueOn, startOfWeek, type HabitSchedule } from '../../engine'
import { LOCALE } from '../../skills/helpers'
import { BackfillStrip } from './BackfillStrip'

const WEEKDAYS = [
  { value: 1, label: 'M' },
  { value: 2, label: 'T' },
  { value: 3, label: 'W' },
  { value: 4, label: 'T' },
  { value: 5, label: 'F' },
  { value: 6, label: 'S' },
  { value: 0, label: 'S' },
]
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function HabitEditor({
  world,
  habit,
  open,
  onClose,
}: {
  world: World
  habit?: Habit
  open: boolean
  onClose: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={habit ? habitLabel(habit) : 'New habit'}
      layout="fill"
    >
      {open && <HabitForm world={world} habit={habit} onClose={onClose} />}
    </Sheet>
  )
}

const BLANK: HabitDraft = {
  title: '',
  icon: 'sun',
  color: SKILL_COLORS[2],
  schedule: { type: 'daily' },
  skillId: null,
  xp: 0,
  kind: 'do',
}

function HabitForm({
  world,
  habit,
  onClose,
}: {
  world: World
  habit?: Habit
  onClose: () => void
}) {
  const run = useAction()
  const toast = useUi((s) => s.toast)
  const undoToast = useUndoToast()
  const [d, setD] = useState<HabitDraft>(habit ? { ...habit, kind: habit.kind ?? 'do' } : BLANK)
  const icons = useIconSet()
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof HabitDraft>(k: K, v: HabitDraft[K]) =>
    setD((p) => ({ ...p, [k]: v }))

  const setScheduleType = (type: HabitSchedule['type']) =>
    set(
      'schedule',
      type === 'daily'
        ? { type }
        : type === 'weekdays'
          ? { type, days: [1, 2, 3, 4, 5] }
          : { type, times: 3 },
    )

  const save = async () => {
    setError(null)
    // A habit with a time reminds you then. Ask while the tap still counts as the user's.
    if (
      d.timeCondition &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default'
    )
      void Notification.requestPermission()
    try {
      if (habit) await updateHabit(habit.id, d)
      else await createHabit(d)
      toast(habit ? 'Habit saved' : 'Habit added')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    }
  }

  const remove = async () => {
    if (!habit) return
    const result = await run(() => deleteHabit(habit.id))
    onClose()
    if (result) undoToast(`Deleted “${habitLabel(habit)}”`, result)
  }

  return (
    <SheetForm
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      footer={
        <>
          {error && (
            <p role="alert" className="text-danger basis-full text-sm">
              {error}
            </p>
          )}
          {habit && (
            <Button variant="danger" onClick={() => void remove()}>
              Delete
            </Button>
          )}
          <Button type="submit" variant="primary" className="flex-1">
            {habit ? 'Save' : 'Add habit'}
          </Button>
        </>
      }
    >
      {habit && (
        <div className="mb-1">
          <HabitHistory world={world} habit={habit} />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Kind</span>
        <Segmented
          label="Kind"
          value={d.kind}
          onChange={(v) => set('kind', v)}
          options={[
            { value: 'do', label: 'Something to do' },
            { value: 'avoid', label: 'Something to avoid' },
          ]}
        />
        <p className="text-faint text-xs">
          {d.kind === 'avoid'
            ? 'Tick each day you held. A day you didn’t simply stays unticked.'
            : 'Tick each day you do it.'}
        </p>
      </div>

      <Field label="Habit">
        {(p) => (
          <TextInput
            {...p}
            data-autofocus={habit ? undefined : true}
            maxLength={60}
            placeholder={
              d.kind === 'avoid' ? 'e.g. No phone in bed, No takeaway' : 'e.g. Drink water, Stretch'
            }
            value={d.title}
            onChange={(e) => set('title', e.target.value)}
          />
        )}
      </Field>

      <Field
        label="Display name (optional)"
        hint="Shown on the checklist and home screen instead of the name above, for anything you’d rather keep private."
      >
        {(p) => (
          <TextInput
            {...p}
            maxLength={40}
            placeholder="e.g. Habit 3"
            value={d.displayName ?? ''}
            onChange={(e) => set('displayName', e.target.value)}
          />
        )}
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">How often</span>
        <Segmented
          label="How often"
          value={d.schedule.type}
          onChange={setScheduleType}
          options={[
            { value: 'daily', label: 'Every day' },
            { value: 'weekdays', label: 'Chosen days' },
            // Weekly targets came first; kept for habits that already use one.
            ...(habit?.schedule.type === 'perWeek'
              ? [{ value: 'perWeek' as const, label: 'X a week' }]
              : []),
          ]}
        />
        {d.schedule.type === 'weekdays' && (
          <div role="group" aria-label="Days" className="flex gap-1">
            {WEEKDAYS.map((w) => {
              const schedule = d.schedule as Extract<HabitSchedule, { type: 'weekdays' }>
              const on = schedule.days.includes(w.value)
              return (
                <button
                  key={w.value}
                  type="button"
                  aria-pressed={on}
                  aria-label={WEEKDAY_NAMES[w.value]}
                  onClick={() =>
                    set('schedule', {
                      type: 'weekdays',
                      days: on
                        ? schedule.days.filter((x) => x !== w.value)
                        : [...schedule.days, w.value],
                    })
                  }
                  className={`size-9 rounded-lg text-sm font-semibold ${on ? 'bg-accent text-accent-ink' : 'bg-raised text-muted'}`}
                >
                  {w.label}
                </button>
              )
            })}
          </div>
        )}
        {d.schedule.type === 'perWeek' && (
          <Segmented
            label="Times a week"
            value={String(d.schedule.times)}
            onChange={(v) => set('schedule', { type: 'perWeek', times: Number(v) })}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n}×` }))}
          />
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Time</span>
        <Segmented
          label="Time"
          value={d.timeCondition?.type ?? 'none'}
          onChange={(v) =>
            set(
              'timeCondition',
              v === 'none' ? null : { type: v, time: d.timeCondition?.time ?? '08:00' },
            )
          }
          options={[
            { value: 'none', label: 'Any time' },
            { value: 'before', label: 'Before' },
            { value: 'after', label: 'After' },
          ]}
        />
        {d.timeCondition && (
          <p className="text-faint text-xs">
            You’ll get a reminder at this time if notifications are allowed. Otherwise the app asks
            “{d.kind === 'avoid' ? 'Held?' : 'Done?'}” the next time you open it.
          </p>
        )}
        {d.timeCondition && (
          <TextInput
            type="time"
            step={60}
            aria-label={d.timeCondition.type === 'before' ? 'Before' : 'After'}
            value={d.timeCondition.time}
            onChange={(e) => {
              const type = d.timeCondition?.type ?? 'before'
              if (e.target.value) set('timeCondition', { type, time: e.target.value })
            }}
          />
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Icon and colour</legend>
        <div aria-busy={!icons} className="mb-3 grid min-h-72 grid-cols-9 gap-1">
          {Object.entries(icons ?? {}).map(([key, Icon]) => (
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

      <details>
        <summary className="cursor-pointer text-sm font-medium">Also pay a skill</summary>
        <p className="text-faint mt-1 text-xs">
          Every tick earns habit XP towards your character. Optionally, it can pay a skill too.
        </p>
        <div className="mt-3 grid grid-cols-[1fr_6rem] gap-3">
          <Field label="Skill">
            {(p) => (
              <select
                {...p}
                className={inputClass}
                value={d.skillId ?? ''}
                onChange={(e) => set('skillId', e.target.value || null)}
              >
                <option value="">No skill</option>
                {world.skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Skill XP">
            {(p) => (
              <TextInput
                {...p}
                type="number"
                min={0}
                disabled={!d.skillId}
                value={d.xp}
                onChange={(e) => set('xp', Math.max(0, Number(e.target.value)))}
              />
            )}
          </Field>
        </div>
      </details>
    </SheetForm>
  )
}

const dayName = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

/** The last 16 weeks, a column per week, with streaks, completion rate and XP. */
function HabitHistory({ world, habit }: { world: World; habit: Habit }) {
  const stats = world.habitStats.get(habit.id)!
  const checked = new Set(world.checks.filter((c) => c.habitId === habit.id).map((c) => c.dayKey))
  const firstWeek = addDays(startOfWeek(world.today, world.settings.weekStartsOn), -7 * 15)
  const weeks = Array.from({ length: 16 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(firstWeek, w * 7 + d)),
  )
  const unit = stats.unit === 'week' ? 'week' : 'day'
  const plural = (n: number) => `${n} ${unit}${n === 1 ? '' : 's'}`
  const xp = world.habitXp.byHabit.get(habit.id) ?? 0
  const doneWord = habit.kind === 'avoid' ? 'held' : 'done'
  const state = (d: string, due: boolean) =>
    checked.has(d) ? doneWord : d > world.today ? 'to come' : due ? 'missed' : 'not due'

  return (
    <section aria-label="History" className="flex flex-col gap-3">
      <dl className="grid grid-cols-4 gap-2 text-center">
        {[
          ['Streak', plural(stats.current)],
          ['Best', plural(stats.longest)],
          ['Rate', stats.due ? `${Math.round(stats.rate * 100)}%` : '–'],
          ['XP', String(xp)],
        ].map(([label, value]) => (
          <div key={label} className="bg-bg rounded-lg p-2">
            <dt className="text-faint text-xs">{label}</dt>
            <dd className="font-num font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <BackfillStrip world={world} habit={habit} />
      <div
        role="img"
        aria-label={`Last 16 weeks: ${stats.met} of ${stats.due} ${unit}s ${doneWord}`}
        className="flex justify-between gap-[3px]"
      >
        {weeks.map((week) => (
          <div key={week[0]} className="flex flex-1 flex-col gap-[3px]">
            {week.map((d) => {
              const on = checked.has(d)
              const due = isDueOn(habit.schedule, d) && d >= habit.startDay
              return (
                <div
                  key={d}
                  title={`${dayName(d)}: ${state(d, due)}`}
                  className={`aspect-square rounded-[3px] ${on ? '' : due ? 'bg-raised' : 'border-line border'}`}
                  style={{
                    backgroundColor: on ? habit.color : undefined,
                    opacity: d > world.today ? 0.3 : 1,
                  }}
                />
              )
            })}
          </div>
        ))}
      </div>
      <p className="text-faint text-xs">
        {stats.met} of {stats.due} {unit}s {doneWord} since you started. Outlined squares weren’t
        due.
      </p>
    </section>
  )
}
