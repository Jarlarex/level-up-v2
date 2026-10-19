import { PauseIcon, PlayIcon, StopIcon, TimerIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { timerElapsed, useTimer, useUi, type TimerMode } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import { Button, Segmented, Sheet } from '../../components/ui'
import { formatClock } from '../../lib/format'

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [active])
  return now
}

/** What the clock shows: elapsed for a stopwatch, remaining focus time for a Pomodoro. */
function useTimerView() {
  const t = useTimer()
  const running = t.startedAt !== null && t.pausedAt === null
  const now = useNow(running)
  const elapsed = timerElapsed(t, now)
  const focusMs = t.focusMinutes * 60_000
  const done = t.mode === 'pomodoro' && elapsed >= focusMs
  const shown = t.mode === 'pomodoro' ? Math.max(0, focusMs - elapsed) : elapsed
  return { t, running, elapsed, shown, done }
}

function useStopTimer() {
  const openQuickLog = useUi((s) => s.openQuickLog)
  const { t, elapsed } = useTimerView()
  return () => {
    const cap = t.mode === 'pomodoro' ? t.focusMinutes * 60_000 : Infinity
    // To the second; Quick Log rounds it off for a skill that counts whole minutes.
    const minutes = Math.max(1 / 60, Math.round(Math.min(elapsed, cap) / 1000) / 60)
    const skillId = t.skillId ?? undefined
    t.reset()
    openQuickLog({ skillId, minutes })
  }
}

/** Small floating pill shown everywhere while a timer is active. */
export function TimerPill() {
  const { t, running, shown, done } = useTimerView()
  const world = useWorld()
  const stop = useStopTimer()
  const toast = useUi((s) => s.toast)
  if (!t.startedAt) return null
  const skill = world?.skills.find((s) => s.id === t.skillId)

  return (
    <div
      role="status"
      className="bg-raised border-line fixed top-[calc(0.75rem+var(--safe-top))] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border py-1 pr-1 pl-3 text-sm shadow-lg"
    >
      <TimerIcon aria-hidden className={`size-4 ${done ? 'text-xp' : 'text-accent'}`} />
      <span className="max-w-28 truncate font-medium">{skill?.name ?? 'Focus'}</span>
      <span className="font-display tabular-nums">{done ? 'Done' : formatClock(shown)}</span>
      <button
        type="button"
        aria-label={running ? 'Pause timer' : 'Resume timer'}
        onClick={running ? t.pause : t.resume}
        className="hover:bg-line rounded-full p-1.5"
      >
        {running ? (
          <PauseIcon aria-hidden className="size-4" />
        ) : (
          <PlayIcon aria-hidden className="size-4" />
        )}
      </button>
      <button
        type="button"
        aria-label="Stop and log"
        onClick={stop}
        className="bg-accent text-accent-ink rounded-full p-1.5"
      >
        <StopIcon aria-hidden className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label="Discard timer"
        onClick={() => {
          const kept = {
            skillId: t.skillId,
            mode: t.mode,
            startedAt: t.startedAt,
            pausedAt: t.pausedAt,
            pausedMs: t.pausedMs,
          }
          t.reset()
          toast('Timer discarded', 'info', { label: 'Undo', run: () => t.restore(kept) })
        }}
        className="text-muted hover:bg-line rounded-full p-1.5"
      >
        <XIcon aria-hidden className="size-4" />
      </button>
    </div>
  )
}

export function StartTimerSheet({
  skillId,
  open,
  onClose,
}: {
  skillId: string
  open: boolean
  onClose: () => void
}) {
  const start = useTimer((s) => s.start)
  const focusMinutes = useTimer((s) => s.focusMinutes)
  const [mode, setMode] = useState<TimerMode>('stopwatch')
  const [focus, setFocus] = useState(focusMinutes)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Focus timer"
      footer={
        <Button
          variant="primary"
          className="flex-1"
          onClick={() => {
            useTimer.setState({ focusMinutes: focus })
            start(skillId, mode)
            onClose()
          }}
        >
          <PlayIcon aria-hidden className="size-4" /> Start
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Segmented
          label="Timer type"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'stopwatch', label: 'Stopwatch' },
            { value: 'pomodoro', label: 'Pomodoro' },
          ]}
        />
        {mode === 'pomodoro' && (
          <Segmented
            label="Focus length"
            value={String(focus)}
            onChange={(v) => setFocus(Number(v))}
            options={[15, 25, 45, 60].map((m) => ({ value: String(m), label: `${m} min` }))}
          />
        )}
        <p className="text-muted text-sm">
          The timer keeps running if you lock your phone or close the app. Stop it to log the time.
        </p>
      </div>
    </Sheet>
  )
}
