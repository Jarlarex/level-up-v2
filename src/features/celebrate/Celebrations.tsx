import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useUi } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import { Button, LevelRing, SkillIcon } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { syncAchievements } from '../../data/services'
import { cue } from '../../lib/feedback'
import { RANKS, newlyUnlocked, rankForLevel } from '../../engine'

/** Full-screen level-up moments, one at a time from the queue. */
export function LevelUpOverlay() {
  const current = useUi((s) => s.celebrations[0])
  const dismiss = useUi((s) => s.dismissCelebration)
  const world = useWorld()
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (current) button.current?.focus()
  }, [current])

  const skill =
    current?.kind === 'skill' ? world?.skills.find((s) => s.id === current.skillId) : undefined
  const newRank =
    current?.kind === 'skill' && RANKS.some((r) => r.minLevel === current.level)
      ? rankForLevel(current.level).name
      : null

  return (
    <AnimatePresence mode="wait">
      {current && (
        <m.div
          key={JSON.stringify(current)}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="levelup-title"
          onKeyDown={(e) => e.key === 'Escape' && dismiss()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-bg/95 fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 p-6 text-center backdrop-blur-md"
        >
          <p className="text-muted flex items-center gap-2 text-base font-medium">
            {skill && <SkillIcon icon={skill.icon} color={skill.color} />}
            <span id="levelup-title">
              {current.kind === 'character' ? 'Your character' : (skill?.name ?? 'Skill')} reached
              level {current.level}
            </span>
          </p>
          <m.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            <LevelRing
              level={current.level}
              progress={1}
              color={skill?.color ?? 'var(--ink)'}
              size={196}
              stroke={6}
              label={`Level ${current.level}`}
            />
          </m.div>
          <m.div
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.3, ease: 'easeOut' }}
            className="flex flex-col items-center gap-1"
          >
            {newRank && (
              <p className="font-display text-2xl font-bold">
                You’re now {aOrAn(newRank)} {newRank}
              </p>
            )}
            {current.kind === 'skill' && (
              <p className="text-gold text-sm font-semibold">+{current.gold} gold</p>
            )}
            {current.kind === 'character' && (
              <p className="text-muted max-w-xs text-sm">
                Every level in every skill adds to this one.
              </p>
            )}
          </m.div>
          <Button ref={button} variant="primary" className="w-48" onClick={dismiss}>
            Continue
          </Button>
        </m.div>
      )}
    </AnimatePresence>
  )
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts)
  const drop = useUi((s) => s.dropToast)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <m.button
            key={t.id}
            type="button"
            onClick={() => drop(t.id)}
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className="bg-raised text-ink pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-[0_8px_30px_rgb(0_0_0/0.35)]"
          >
            {/* Text stays ink; the dot carries the meaning (progress, gold, warning). */}
            {t.tone && t.tone !== 'info' && (
              <span
                aria-hidden
                className={`size-2 shrink-0 rounded-full ${t.tone === 'xp' ? 'bg-xp' : t.tone === 'gold' ? 'bg-gold' : 'bg-flame'}`}
              />
            )}
            {t.text}
          </m.button>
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
