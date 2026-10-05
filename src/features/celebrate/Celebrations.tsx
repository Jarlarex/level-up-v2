import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useUi } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import { Button, SkillIcon } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { syncAchievements } from '../../data/services'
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
    <AnimatePresence>
      {current && (
        <motion.div
          key={JSON.stringify(current)}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="levelup-title"
          onKeyDown={(e) => e.key === 'Escape' && dismiss()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.85, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="bg-surface border-line flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border p-8 text-center shadow-2xl"
          >
            {skill ? (
              <SkillIcon icon={skill.icon} color={skill.color} size="lg" />
            ) : (
              <span aria-hidden className="text-5xl">
                ⭐
              </span>
            )}
            <p className="text-accent text-xs font-bold tracking-[0.2em] uppercase">Level up</p>
            <h2 id="levelup-title" className="font-display text-2xl font-bold">
              {current.kind === 'character' ? 'You' : (skill?.name ?? 'Skill')}
            </h2>
            <motion.p
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 14 }}
              className="font-display text-6xl font-bold tabular-nums"
            >
              {current.level}
            </motion.p>
            {current.kind === 'skill' && (
              <p className="text-gold text-sm font-semibold">+{current.gold} gold</p>
            )}
            {newRank && <p className="text-muted text-sm">New rank: {newRank}</p>}
            {current.kind === 'character' && (
              <p className="text-muted text-sm">Your character grows with every skill.</p>
            )}
            <Button ref={button} variant="primary" className="mt-2 w-full" onClick={dismiss}>
              Nice
            </Button>
          </motion.div>
        </motion.div>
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
          <motion.button
            key={t.id}
            type="button"
            onClick={() => drop(t.id)}
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 500, damping: 32 }}
            className={`bg-raised border-line pointer-events-auto rounded-full border px-4 py-2 text-sm font-semibold shadow-lg ${t.tone === 'xp' ? 'text-xp' : t.tone === 'warn' ? 'text-flame' : t.tone === 'gold' ? 'text-gold' : 'text-ink'}`}
          >
            {t.text}
          </motion.button>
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
    void syncAchievements().then(announce)
  }, [pending, announce])
  return null
}
