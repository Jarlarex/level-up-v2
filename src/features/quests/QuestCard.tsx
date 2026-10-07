import {
  CheckIcon,
  ClockIcon,
  CoinsIcon,
  PlusIcon,
  RepeatIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import { useUi } from '../../app/store'
import { useAction } from '../../app/useAction'
import { XpBar } from '../../components/ui'
import { completeQuest, daysLeft, uncompleteQuest } from '../../data/quests'
import type { Quest } from '../../data/types'
import type { World } from '../../data/world'

const KIND_LABEL: Record<Quest['kind'], string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  once: 'One-off',
  epic: 'Epic',
}

function deadlineText(days: number | null): string | null {
  if (days === null) return null
  if (days < 0) return 'Expired'
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `${days} days left`
}

export function QuestCard({
  world,
  quest,
  onOpen,
}: {
  world: World
  quest: Quest
  onOpen?: (q: Quest) => void
}) {
  const run = useAction()
  const openQuickLog = useUi((s) => s.openQuickLog)
  const state = world.questStates.get(quest.id)!
  const done = state.status === 'done'
  const step = quest.kind === 'epic' ? quest.steps[state.stepIndex] : undefined
  const condition = step ? step.condition : quest.condition
  const manual = condition.type === 'manual'
  const canToggle = state.status === 'active' && manual && !(done && quest.kind === 'epic')
  const canUndo = done && quest.kind !== 'epic' && quest.condition.type === 'manual'
  const due =
    quest.kind === 'once' || quest.kind === 'epic'
      ? deadlineText(daysLeft(quest.deadline, world.today))
      : null
  const unit = (() => {
    const c = condition
    if (c.type === 'minutes') return 'min'
    if (c.type === 'sessions') return c.target === 1 ? 'session' : 'sessions'
    if (c.type === 'amount') return world.skills.find((s) => s.id === c.skillId)?.unit ?? ''
    return ''
  })()
  // Where there's no editor to open, a quest that counts logs is a shortcut to logging: it opens
  // Quick Log on its skill with what's still needed filled in.
  const loggable = !onOpen && !manual && !done && state.status === 'active'

  const toggle = () => {
    if (done && canUndo) void run(() => uncompleteQuest(quest.id))
    else if (canToggle) void run(() => completeQuest(quest.id))
  }
  const log = () => {
    if (condition.type === 'manual') return
    const left = Math.max(0, condition.target - (state.progress?.current ?? 0))
    openQuickLog({
      skillId: condition.skillId,
      ...(condition.type === 'minutes' && left > 0 && { minutes: Math.ceil(left) }),
      ...(condition.type === 'amount' && left > 0 && { amount: Math.round(left * 100) / 100 }),
    })
  }

  return (
    <div
      className={`flex items-start gap-3 px-4 py-3 ${done ? 'opacity-70' : ''} ${state.status === 'expired' ? 'opacity-50' : ''}`}
    >
      {manual || done ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? `Mark ${quest.title} as not done` : `Complete ${quest.title}`}
          disabled={!(canToggle || canUndo)}
          onClick={toggle}
          className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${done ? 'bg-xp border-xp text-bg' : 'border-faint hover:border-accent'} disabled:cursor-default`}
        >
          {done && <CheckIcon aria-hidden className="size-4" weight="bold" />}
        </button>
      ) : (
        <span
          aria-hidden
          className="text-accent mt-0.5 flex size-6 shrink-0 items-center justify-center"
        >
          <SparkleIcon className="size-4" />
        </span>
      )}

      <button
        type="button"
        onClick={() => (onOpen ? onOpen(quest) : loggable ? log() : undefined)}
        disabled={!onOpen && !loggable}
        className="min-w-0 flex-1 text-left disabled:cursor-default"
      >
        <p className={`font-medium ${done ? 'line-through decoration-2' : ''}`}>{quest.title}</p>
        {step && !done && (
          <p className="text-muted text-sm">
            Step {state.stepIndex + 1} of {quest.steps.length}: {step.title}
          </p>
        )}
        <p className="text-faint mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
          <span>{KIND_LABEL[quest.kind]}</span>
          {quest.repeat && (quest.kind === 'daily' || quest.kind === 'weekly') && (
            <span className="flex items-center gap-1">
              <RepeatIcon aria-hidden className="size-3" /> Repeats
            </span>
          )}
          {due && (
            <span className={`flex items-center gap-1 ${due === 'Due today' ? 'text-flame' : ''}`}>
              <ClockIcon aria-hidden className="size-3" /> {due}
            </span>
          )}
          {quest.xpReward > 0 && quest.skillIds.length > 0 && (
            <span className="text-xp">+{quest.xpReward} XP</span>
          )}
          {quest.goldReward > 0 && (
            <span className="text-gold flex items-center gap-1">
              <CoinsIcon aria-hidden className="size-3" /> {quest.goldReward}
            </span>
          )}
          {loggable && (
            <span className="text-accent flex items-center gap-0.5 font-semibold">
              <PlusIcon aria-hidden weight="bold" className="size-3" /> Log
            </span>
          )}
        </p>
        {state.progress && !done && state.status === 'active' && (
          <div className="mt-2 flex items-center gap-2">
            <XpBar
              progress={state.progress.current / state.progress.target}
              label={`${quest.title} progress`}
              tone="accent"
              className="h-1.5 flex-1"
            />
            <span className="text-muted text-xs tabular-nums">
              {Math.round(state.progress.current * 10) / 10}/{state.progress.target} {unit}
            </span>
          </div>
        )}
      </button>
    </div>
  )
}
