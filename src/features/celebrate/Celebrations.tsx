import { AnimatePresence, animate, m, useReducedMotionConfig } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { isBigMoment, useUi, type Moment, type RingState } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import { Button, LevelRing, SkillIcon } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { syncAchievements } from '../../data/services'
import { cue } from '../../lib/feedback'
import { RANKS, newlyUnlocked, rankForLevel } from '../../engine'

/** A number that counts up from zero, or simply is, when motion is reduced. */
function useCountUp(target: number, delay = 0): number {
  const reduce = useReducedMotionConfig()
  const [n, setN] = useState(reduce ? target : 0)
  useEffect(() => {
    if (reduce) return
    const controls = animate(0, target, {
      duration: 0.8,
      delay,
      ease: 'easeOut',
      onUpdate: (v) => setN(Math.round(v)),
    })
    return () => controls.stop()
  }, [target, delay, reduce])
  return reduce ? target : n
}

/**
 * A level ring that fills from where the skill was before the log to where it is now. Across a
 * level-up it fills to the top, turns over to the new level and fills again from empty.
 */
function AnimatedRing({
  from,
  to,
  color,
  size,
  stroke,
}: {
  from: RingState
  to: RingState
  color: string
  size: number
  stroke: number
}) {
  const reduce = useReducedMotionConfig()
  const [ring, setRing] = useState({ ...(reduce ? to : from), instant: true })
  useEffect(() => {
    if (reduce) return
    const timers: number[] = []
    const frame = requestAnimationFrame(() => {
      if (to.level > from.level) {
        setRing({ level: from.level, progress: 1, instant: false })
        timers.push(
          window.setTimeout(() => {
            setRing({ level: to.level, progress: 0, instant: true })
            timers.push(window.setTimeout(() => setRing({ ...to, instant: false }), 40))
          }, 750),
        )
      } else {
        setRing({ ...to, instant: false })
      }
    })
    return () => {
      cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
    }
  }, [from, to, reduce])
  return (
    <LevelRing
      level={ring.level}
      progress={ring.progress}
      instant={ring.instant}
      color={color}
      size={size}
      stroke={stroke}
      label={`Level ${to.level}, ${Math.round(to.progress * 100)}% to the next`}
    />
  )
}

/** The card after a change: compact and self-dismissing for a plain log, modal for a big one. */
export function MomentCard() {
  const moment = useUi((s) => s.moment)
  return (
    <AnimatePresence>
      {moment &&
        (isBigMoment(moment) ? (
          <BigMoment key={moment.id} moment={moment} />
        ) : (
          <SmallMoment key={moment.id} moment={moment} />
        ))}
    </AnimatePresence>
  )
}

function SmallMoment({ moment }: { moment: Moment }) {
  const dismiss = useUi((s) => s.dismissMoment)
  const world = useWorld()
  const skill = world?.skills.find((s) => s.id === moment.log?.skillId)
  const xp = useCountUp(moment.log?.xp ?? 0, 0.15)
  useEffect(() => {
    const id = window.setTimeout(dismiss, 3200)
    return () => clearTimeout(id)
  }, [dismiss])
  if (!moment.log) return null
  return (
    <m.button
      type="button"
      role="status"
      onClick={dismiss}
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="bg-raised text-ink fixed inset-x-0 bottom-[calc(6rem+var(--safe-bottom))] z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-[var(--radius-group)] py-2.5 pr-5 pl-2.5 text-left shadow-[0_12px_40px_rgb(0_0_0/0.4)] md:bottom-6"
    >
      <AnimatedRing
        from={moment.log.before}
        to={moment.log.after}
        color={skill?.color ?? 'var(--ink)'}
        size={48}
        stroke={3}
      />
      <span className="min-w-0">
        <span className="font-num text-xp block text-xl leading-tight">+{xp} XP</span>
        <span className="text-muted block truncate text-sm">{skill?.name ?? 'Logged'}</span>
      </span>
    </m.button>
  )
}

function BigMoment({ moment }: { moment: Moment }) {
  const dismiss = useUi((s) => s.dismissMoment)
  const world = useWorld()
  const button = useRef<HTMLButtonElement>(null)
  const xp = useCountUp(moment.log?.xp ?? 0, 0.2)
  useEffect(() => button.current?.focus(), [])

  const skillOf = (id: string | undefined) => world?.skills.find((s) => s.id === id)
  const logged = skillOf(moment.log?.skillId)
  // Without a log (a habit or quest that levelled a skill), the first level-up leads.
  const lead = logged ?? skillOf(moment.levels[0]?.skillId)
  const ringTo = moment.log?.after ?? {
    level: moment.levels[0]?.level ?? moment.character ?? 1,
    progress: 0,
  }
  const ringFrom = moment.log?.before ?? { level: ringTo.level - 1, progress: 0 }
  const title = moment.log
    ? `${logged?.name ?? 'Logged'}`
    : moment.levels.length
      ? `${lead?.name ?? 'A skill'} reached level ${moment.levels[0]!.level}`
      : moment.character !== undefined
        ? `Your character reached level ${moment.character}`
        : 'Well done'

  const rows: { key: string; text: string; detail?: string }[] = [
    ...moment.levels.map((l) => {
      const name = skillOf(l.skillId)?.name ?? 'A skill'
      const rank = RANKS.some((r) => r.minLevel === l.level) ? rankForLevel(l.level).name : null
      return {
        key: `level-${l.skillId}`,
        text: `${name} reached level ${l.level}${rank ? `, now ${aOrAn(rank)} ${rank}` : ''}`,
        detail: `+${l.gold} gold`,
      }
    }),
    ...(moment.character !== undefined
      ? [{ key: 'character', text: `Your character reached level ${moment.character}` }]
      : []),
    ...moment.quests.map((q) => ({ key: `quest-${q}`, text: `Quest complete: ${q}` })),
    ...moment.achievements.map((a) => ({
      key: `ach-${a.name}`,
      text: `${a.name} unlocked`,
      detail: `+${a.gold} gold`,
    })),
  ]

  return (
    <m.div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="moment-title"
      onKeyDown={(e) => e.key === 'Escape' && dismiss()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-bg/95 fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 p-6 text-center backdrop-blur-md"
    >
      <p className="text-muted flex items-center gap-2 text-base font-medium">
        {lead && <SkillIcon icon={lead.icon} color={lead.color} />}
        <span id="moment-title">{title}</span>
      </p>
      <m.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      >
        <AnimatedRing
          from={ringFrom}
          to={ringTo}
          color={lead?.color ?? 'var(--ink)'}
          size={176}
          stroke={6}
        />
      </m.div>
      {moment.log && <p className="font-num text-xp -mt-1 text-4xl">+{xp} XP</p>}
      <m.ul
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.3, ease: 'easeOut' }}
        className="bg-surface divide-line w-full max-w-sm divide-y rounded-[var(--radius-group)] text-left"
      >
        {rows.map((r) => (
          <li key={r.key} className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm">
            <span className="font-medium">{r.text}</span>
            {r.detail && <span className="text-gold shrink-0 font-semibold">{r.detail}</span>}
          </li>
        ))}
      </m.ul>
      <Button ref={button} variant="primary" className="w-48" onClick={dismiss}>
        Continue
      </Button>
    </m.div>
  )
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts)
  const drop = useUi((s) => s.dropToast)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+var(--safe-bottom))] z-40 flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <m.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className="bg-raised text-ink pointer-events-auto flex items-center rounded-full text-sm font-semibold shadow-[0_8px_30px_rgb(0_0_0/0.35)]"
          >
            <button
              type="button"
              onClick={() => drop(t.id)}
              className="flex items-center gap-2 py-2 pr-4 pl-4"
            >
              {/* Text stays ink; the dot carries the meaning (progress, gold, warning). */}
              {t.tone && t.tone !== 'info' && (
                <span
                  aria-hidden
                  className={`size-2 shrink-0 rounded-full ${t.tone === 'xp' ? 'bg-xp' : t.tone === 'gold' ? 'bg-gold' : 'bg-flame'}`}
                />
              )}
              {t.text}
            </button>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  drop(t.id)
                  t.action!.run()
                }}
                className="border-line hover:bg-line -my-px rounded-r-full border-l py-2 pr-4 pl-3 transition-colors"
              >
                {t.action.label}
              </button>
            )}
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/**
 * Some changes (creating a skill, editing settings) don't go through the commit pipeline. This
 * catches any achievement they earned. syncAchievements only reports what it stored itself, so
 * nothing is announced twice.
 */
export function AchievementWatcher() {
  const world = useWorld()
  const announce = useUi((s) => s.announceAchievements)
  const pending = world
    ? newlyUnlocked(ACHIEVEMENTS, world.achievementStats, new Set(world.unlocked.keys()))
        .map((a) => a.id)
        .join()
    : ''
  useEffect(() => {
    if (!pending) return
    void syncAchievements().then((defs) => {
      if (defs.length) cue('achievement')
      announce(defs)
    })
  }, [pending, announce])
  return null
}

function aOrAn(word: string): string {
  return /^[aeiou]/i.test(word) ? 'an' : 'a'
}
