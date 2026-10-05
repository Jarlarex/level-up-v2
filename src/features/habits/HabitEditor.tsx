import { useState } from 'react'
import { useUi } from '../../app/store'
import { useAction } from '../../app/useAction'
import { Button, Field, Segmented, Sheet, TextInput, inputClass } from '../../components/ui'
import { ICONS, SKILL_COLORS } from '../../content/icons'
import { createHabit, deleteHabit, updateHabit, type HabitDraft } from '../../data/habits'
import type { Habit } from '../../data/types'
import type { World } from '../../data/world'
import { addDays, startOfWeek, type HabitSchedule } from '../../engine'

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
    <Sheet open={open} onClose={onClose} title={habit ? habit.title : 'New habit'}>
      {open && (
        <div className="flex flex-col gap-6">
          {habit && <HabitHeatmap world={world} habit={habit} />}
          <HabitForm world={world} habit={habit} onClose={onClose} />
        </div>
      )}
    </Sheet>
  )
}

const BLANK: HabitDraft = {
  title: '',
  icon: 'sun',
  color: SKILL_COLORS[2],
  schedule: { type: 'daily' },
  skillId: null,
  xp: 10,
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
  const [d, setD] = useState<HabitDraft>(habit ?? BLANK)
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
    if (
      !habit ||
      !window.confirm(`Delete “${habit.title}” and its history? XP it earned is removed too.`)
    )
      return
    await run(() => deleteHabit(habit.id))
    onClose()
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <Field label="Habit">
        {(p) => (
          <TextInput
            {...p}
            data-autofocus={habit ? undefined : true}
            maxLength={60}
            placeholder="e.g. Drink water, Floss, Stretch"
            value={d.title}
            onChange={(e) => set('title', e.target.value)}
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
            { value: 'weekdays', label: 'Some days' },
            { value: 'perWeek', label: 'X a week' },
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

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Icon and colour</legend>
        <div className="mb-3 grid grid-cols-9 gap-1">
          {Object.entries(ICONS).map(([key, Icon]) => (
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

      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="Earns XP for" hint="Optional. Each check-off pays this skill.">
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
        <Field label="XP">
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

      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        {habit && (
          <Button variant="danger" onClick={() => void remove()}>
            Delete
          </Button>
        )}
        <Button type="submit" variant="primary" className="flex-1">
          {habit ? 'Save' : 'Add habit'}
        </Button>
      </div>
    </form>
  )
}

/** Last 12 weeks, one column per week, with streak stats. */
function HabitHeatmap({ world, habit }: { world: World; habit: Habit }) {
  const stats = world.habitStats.get(habit.id)!
  const checked = new Set(world.checks.filter((c) => c.habitId === habit.id).map((c) => c.dayKey))
  const wso = world.settings.weekStartsOn
  const firstWeek = addDays(startOfWeek(world.today, wso), -7 * 11)
  const weeks = Array.from({ length: 12 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(firstWeek, w * 7 + d)),
  )
  const total = [...checked].filter((d) => d >= firstWeek).length
  const unit = stats.unit === 'week' ? 'week' : 'day'

  return (
    <section aria-label="History" className="flex flex-col gap-3">
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Current', `${stats.current} ${unit}${stats.current === 1 ? '' : 's'}`],
          ['Best', `${stats.longest} ${unit}${stats.longest === 1 ? '' : 's'}`],
          ['12 weeks', `${total} done`],
        ].map(([label, value]) => (
          <div key={label} className="bg-bg rounded-lg p-2">
            <dt className="text-faint text-xs">{label}</dt>
            <dd className="font-display font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div aria-hidden className="flex justify-between gap-[3px]">
        {weeks.map((week) => (
          <div key={week[0]} className="flex flex-1 flex-col gap-[3px]">
            {week.map((d) => (
              <div
                key={d}
                title={d}
                className="aspect-square rounded-[3px]"
                style={{
                  backgroundColor: checked.has(d) ? habit.color : 'var(--raised)',
                  opacity: d > world.today ? 0.3 : 1,
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
