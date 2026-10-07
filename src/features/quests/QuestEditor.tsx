import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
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
  SkillIcon,
  TextInput,
  inputClass,
} from '../../components/ui'
import { newId } from '../../data/repository'
import {
  createQuest,
  defaultDeadline,
  deleteQuest,
  updateQuest,
  type QuestDraft,
} from '../../data/quests'
import type { Quest, Skill } from '../../data/types'
import type { World } from '../../data/world'
import type { QuestCondition, QuestKind, QuestStep } from '../../engine'

type ConditionType = QuestCondition['type']

export function QuestEditor({
  world,
  quest,
  initialKind = 'daily',
  open,
  onClose,
}: {
  world: World
  quest?: Quest
  initialKind?: QuestKind
  open: boolean
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={quest ? 'Edit quest' : 'New quest'} layout="fill">
      {open && (
        <QuestForm world={world} quest={quest} initialKind={initialKind} onClose={onClose} />
      )}
    </Sheet>
  )
}

function blankDraft(kind: QuestKind, today: string): QuestDraft {
  return {
    title: '',
    notes: '',
    kind,
    repeat: kind === 'daily' || kind === 'weekly',
    deadline: kind === 'once' ? defaultDeadline(today) : null,
    condition: { type: 'manual' },
    steps:
      kind === 'epic'
        ? [
            { id: newId(), title: '', condition: { type: 'manual' } },
            { id: newId(), title: '', condition: { type: 'manual' } },
          ]
        : [],
    skillIds: [],
    xpReward: kind === 'epic' ? 300 : kind === 'weekly' ? 100 : 40,
    goldReward: kind === 'epic' ? 100 : kind === 'weekly' ? 30 : 10,
  }
}

function QuestForm({
  world,
  quest,
  initialKind,
  onClose,
}: {
  world: World
  quest?: Quest
  initialKind: QuestKind
  onClose: () => void
}) {
  const run = useAction()
  const toast = useUi((s) => s.toast)
  const undoToast = useUndoToast()
  const [d, setD] = useState<QuestDraft>(quest ?? blankDraft(initialKind, world.today))
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof QuestDraft>(k: K, v: QuestDraft[K]) =>
    setD((p) => ({ ...p, [k]: v }))
  const epicStarted =
    quest?.kind === 'epic' && world.completions.some((c) => c.questId === quest.id && c.stepId)

  const changeKind = (kind: QuestKind) => {
    const blank = blankDraft(kind, world.today)
    setD((p) => ({
      ...p,
      kind,
      repeat: blank.repeat,
      deadline: blank.deadline,
      steps: kind === 'epic' ? (p.steps.length ? p.steps : blank.steps) : [],
    }))
  }

  const save = async () => {
    setError(null)
    try {
      if (quest) await updateQuest(quest.id, d)
      else await createQuest(d)
      toast(quest ? 'Quest saved' : 'Quest added')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    }
  }

  // Rewards a quest already paid are kept either way.
  const remove = async () => {
    if (!quest) return
    const result = await run(() => deleteQuest(quest.id))
    onClose()
    if (result) undoToast(`Deleted “${quest.title}”`, result)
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
          {quest && (
            <Button variant="danger" onClick={() => void remove()}>
              Delete
            </Button>
          )}
          <Button type="submit" variant="primary" className="flex-1">
            {quest ? 'Save' : 'Add quest'}
          </Button>
        </>
      }
    >
      <Field label="Quest">
        {(p) => (
          <TextInput
            {...p}
            data-autofocus
            maxLength={80}
            placeholder="e.g. Practise scales for 20 minutes"
            value={d.title}
            onChange={(e) => set('title', e.target.value)}
          />
        )}
      </Field>

      {!quest && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Type</span>
          <Segmented
            label="Quest type"
            value={d.kind}
            onChange={changeKind}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'once', label: 'One-off' },
              { value: 'epic', label: 'Epic' },
            ]}
          />
        </div>
      )}

      {(d.kind === 'daily' || d.kind === 'weekly') && (
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--ink)]"
            checked={d.repeat}
            onChange={(e) => set('repeat', e.target.checked)}
          />
          Repeat every {d.kind === 'daily' ? 'day' : 'week'}
        </label>
      )}

      {(d.kind === 'once' || d.kind === 'epic') && (
        <Field label="Deadline" hint="Optional. The quest expires after this day.">
          {(p) => (
            <input
              {...p}
              type="date"
              className={inputClass}
              min={world.today}
              value={d.deadline ?? ''}
              onChange={(e) => set('deadline', e.target.value || null)}
            />
          )}
        </Field>
      )}

      {d.kind === 'epic' ? (
        <StepsEditor
          skills={world.skills}
          steps={d.steps}
          locked={epicStarted}
          onChange={(steps) => set('steps', steps)}
        />
      ) : (
        <ConditionEditor
          skills={world.skills}
          value={d.condition}
          onChange={(c) => {
            set('condition', c)
            // Linking the condition's skill by default means the XP goes where the work was.
            if (c.type !== 'manual' && !d.skillIds.includes(c.skillId) && !d.skillIds.length) {
              set('skillIds', [c.skillId])
            }
          }}
        />
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-medium">XP goes to</legend>
        <p className="text-faint mb-2 text-xs">
          Split evenly. With no skills, the quest pays gold only.
        </p>
        <div className="flex flex-wrap gap-2">
          {world.skills.map((s) => {
            const on = d.skillIds.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  set('skillIds', on ? d.skillIds.filter((x) => x !== s.id) : [...d.skillIds, s.id])
                }
                className={`flex items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-sm ${on ? 'border-accent bg-accent/10' : 'border-line'}`}
              >
                <SkillIcon icon={s.icon} color={s.color} size="sm" />
                {s.name}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label="XP reward">
          {(p) => (
            <TextInput
              {...p}
              type="number"
              min={0}
              value={d.xpReward}
              onChange={(e) => set('xpReward', Math.max(0, Number(e.target.value)))}
            />
          )}
        </Field>
        <Field label="Gold reward">
          {(p) => (
            <TextInput
              {...p}
              type="number"
              min={0}
              value={d.goldReward}
              onChange={(e) => set('goldReward', Math.max(0, Number(e.target.value)))}
            />
          )}
        </Field>
      </div>
    </SheetForm>
  )
}

function ConditionEditor({
  skills,
  value,
  onChange,
  compact = false,
}: {
  skills: Skill[]
  value: QuestCondition
  onChange: (c: QuestCondition) => void
  compact?: boolean
}) {
  const setType = (type: ConditionType) => {
    if (type === 'manual') return onChange({ type })
    const skillId = value.type !== 'manual' ? value.skillId : (skills[0]?.id ?? '')
    const target = type === 'minutes' ? 30 : 1
    onChange({ type, target, skillId })
  }
  const amountSkills = skills.filter((s) => s.mode === 'amount' || s.mode === 'timeAmount')
  const options: { value: ConditionType; label: string }[] = [
    { value: 'manual', label: 'Tick off' },
    ...(skills.length ? [{ value: 'minutes' as const, label: 'Minutes' }] : []),
    ...(skills.length ? [{ value: 'sessions' as const, label: 'Sessions' }] : []),
    ...(amountSkills.length ? [{ value: 'amount' as const, label: 'Amount' }] : []),
  ]
  const pool = value.type === 'amount' ? amountSkills : skills

  return (
    <div className="flex flex-col gap-2">
      {!compact && <span className="text-sm font-medium">Completes when</span>}
      <Segmented label="Completes when" value={value.type} options={options} onChange={setType} />
      {value.type === 'manual' ? (
        !compact && <p className="text-faint text-xs">You tick it off yourself.</p>
      ) : (
        <div className="grid grid-cols-[6rem_1fr] gap-2">
          <TextInput
            aria-label="Target"
            type="number"
            min={1}
            value={value.target}
            onChange={(e) => onChange({ ...value, target: Number(e.target.value) })}
          />
          <select
            aria-label="Skill"
            className={inputClass}
            value={value.skillId}
            onChange={(e) => onChange({ ...value, skillId: e.target.value })}
          >
            {pool.map((s) => (
              <option key={s.id} value={s.id}>
                {value.type === 'amount' && s.unit ? `${s.unit} of ${s.name}` : s.name}
              </option>
            ))}
          </select>
          {!compact && (
            <p className="text-faint col-span-2 text-xs">
              Completes itself when you log this much in this skill.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function StepsEditor({
  skills,
  steps,
  locked,
  onChange,
}: {
  skills: Skill[]
  steps: QuestStep[]
  locked: boolean
  onChange: (s: QuestStep[]) => void
}) {
  const update = (i: number, patch: Partial<QuestStep>) =>
    onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, by: number) => {
    const next = [...steps]
    const [s] = next.splice(i, 1)
    next.splice(i + by, 0, s!)
    onChange(next)
  }

  if (locked) {
    return (
      <div>
        <p className="mb-2 text-sm font-medium">Steps</p>
        <ol className="text-muted list-decimal pl-5 text-sm">
          {steps.map((s) => (
            <li key={s.id}>{s.title}</li>
          ))}
        </ol>
        <p className="text-faint mt-2 text-xs">Steps are fixed once the epic has begun.</p>
      </div>
    )
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Steps, in order</legend>
      {steps.map((s, i) => (
        <div key={s.id} className="border-line flex flex-col gap-2 rounded-xl border p-3">
          <div className="flex items-center gap-2">
            <span className="text-faint w-5 text-sm tabular-nums">{i + 1}.</span>
            <TextInput
              aria-label={`Step ${i + 1}`}
              placeholder="What needs doing?"
              value={s.title}
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <div className="flex">
              <button
                type="button"
                aria-label="Move step up"
                disabled={i === 0}
                onClick={() => move(i, -1)}
                className="text-muted rounded p-1.5 disabled:opacity-30"
              >
                <ArrowUpIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Move step down"
                disabled={i === steps.length - 1}
                onClick={() => move(i, 1)}
                className="text-muted rounded p-1.5 disabled:opacity-30"
              >
                <ArrowDownIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Remove step"
                disabled={steps.length <= 2}
                onClick={() => onChange(steps.filter((_, j) => j !== i))}
                className="text-muted rounded p-1.5 disabled:opacity-30"
              >
                <TrashIcon aria-hidden className="size-4" />
              </button>
            </div>
          </div>
          <ConditionEditor
            compact
            skills={skills}
            value={s.condition}
            onChange={(c) => update(i, { condition: c })}
          />
        </div>
      ))}
      <Button
        variant="ghost"
        onClick={() =>
          onChange([...steps, { id: newId(), title: '', condition: { type: 'manual' } }])
        }
      >
        <PlusIcon aria-hidden className="size-4" /> Add step
      </Button>
    </fieldset>
  )
}
