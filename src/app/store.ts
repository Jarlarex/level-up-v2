import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChangeDiff } from '../data/services'
import { cue } from '../lib/feedback'
import { TIER_GOLD, levelUpGold, type AchievementDef } from '../engine'

export interface QuickLogPrefill {
  skillId?: string
  minutes?: number
  /** In the skill's own unit (what a quest still needs, say). */
  amount?: number
  entryId?: string
  /** From something shared to the app: filled into the skill's distance field if it has one. */
  distanceKm?: number
  note?: string
}

/** A skill's level and progress, for animating the ring from before a log to after it. */
export interface RingState {
  level: number
  progress: number
}

/** What a log earned, shown at the top of the moment card. */
export interface LoggedMoment {
  skillId: string
  xp: number
  before: RingState
  after: RingState
}

/**
 * Everything one change earned, shown together in one card with one dismiss. A plain log with
 * nothing more to celebrate gets the compact card, which goes away on its own.
 */
export interface Moment {
  id: number
  log?: LoggedMoment
  /** Each skill's highest new level and the gold from every level crossed, deepest first. */
  levels: { skillId: string; level: number; gold: number }[]
  character?: number
  quests: string[]
  achievements: { name: string; gold: number }[]
}

export const isBigMoment = (m: Moment) =>
  m.levels.length > 0 ||
  m.character !== undefined ||
  m.quests.length > 0 ||
  m.achievements.length > 0

export interface ToastAction {
  label: string
  run: () => void
}

export interface Toast {
  id: number
  text: string
  tone?: 'xp' | 'info' | 'warn' | 'gold'
  action?: ToastAction
}

interface UiState {
  quickLog: QuickLogPrefill | null
  openQuickLog: (prefill?: QuickLogPrefill) => void
  closeQuickLog: () => void

  /** The habit a "Held?" check-in is asking about right now, so Today doesn't list it twice. */
  promptedHabit: string | null
  setPromptedHabit: (id: string | null) => void

  moment: Moment | null
  /**
   * Celebrates a change. After a log, everything it earned goes in one moment card. Other
   * changes (a quest ticked, a habit) keep quests and achievements as toasts, and only open the
   * card for level-ups.
   */
  celebrateDiff: (diff: ChangeDiff, log?: LoggedMoment) => void
  dismissMoment: () => void
  announceAchievements: (defs: AchievementDef[]) => void

  toasts: Toast[]
  /** With an action (Undo), the toast stays for 5 seconds instead of 3.5. */
  toast: (text: string, tone?: Toast['tone'], action?: ToastAction) => void
  dropToast: (id: number) => void
}

let toastSeq = 0
let momentSeq = 0

export const useUi = create<UiState>((set, get) => ({
  quickLog: null,
  openQuickLog: (prefill = {}) => set({ quickLog: prefill }),
  closeQuickLog: () => set({ quickLog: null }),

  promptedHabit: null,
  setPromptedHabit: (id) => set({ promptedHabit: id }),

  moment: null,
  celebrateDiff: (
    { gained, characterBefore, characterAfter, completedQuests, unlockedAchievements },
    log,
  ) => {
    // One sound per change, the biggest moment wins.
    if (gained.length || characterAfter > characterBefore) cue('level')
    else if (completedQuests.length) cue('quest')
    else if (unlockedAchievements.length) cue('achievement')
    else if (log) cue('log')

    const bySkill = new Map<string, { level: number; gold: number }>()
    for (const l of gained) {
      const prev = bySkill.get(l.skillId) ?? { level: 0, gold: 0 }
      bySkill.set(l.skillId, {
        level: Math.max(prev.level, l.level),
        gold: prev.gold + levelUpGold(l.level),
      })
    }
    const moment: Moment = {
      id: ++momentSeq,
      log,
      levels: [...bySkill].map(([skillId, v]) => ({ skillId, ...v })),
      character: characterAfter > characterBefore ? characterAfter : undefined,
      quests: log ? completedQuests.map((q) => q.title) : [],
      achievements: log
        ? unlockedAchievements.map((a) => ({ name: a.name, gold: TIER_GOLD[a.tier] }))
        : [],
    }
    if (!log) {
      for (const q of completedQuests) get().toast(`Quest complete: ${q.title}`, 'xp')
      get().announceAchievements(unlockedAchievements)
    }
    if (log || isBigMoment(moment)) set({ moment })
  },
  dismissMoment: () => set({ moment: null }),
  announceAchievements: (defs) => {
    if (defs.length > 2) {
      const gold = defs.reduce((sum, a) => sum + TIER_GOLD[a.tier], 0)
      get().toast(`${defs.length} achievements unlocked · +${gold} gold`, 'gold')
    } else {
      for (const a of defs) get().toast(`${a.name} unlocked · +${TIER_GOLD[a.tier]} gold`, 'gold')
    }
  },

  toasts: [],
  toast: (text, tone = 'info', action) => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts, { id, text, tone, action }].slice(-3) }))
    setTimeout(
      () => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      action ? 5000 : 3500,
    )
  },
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export type TimerMode = 'stopwatch' | 'pomodoro'

interface TimerState {
  skillId: string | null
  mode: TimerMode
  /** Timestamps, not ticks, so the timer survives a locked phone or a closed tab. */
  startedAt: number | null
  pausedAt: number | null
  /** Milliseconds spent paused so far. */
  pausedMs: number
  focusMinutes: number
  start: (skillId: string, mode: TimerMode) => void
  pause: () => void
  resume: () => void
  reset: () => void
  /** Puts a discarded timer back, for Undo. */
  restore: (s: TimerSnapshot) => void
}

export type TimerSnapshot = Pick<
  TimerState,
  'skillId' | 'mode' | 'startedAt' | 'pausedAt' | 'pausedMs'
>

export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      skillId: null,
      mode: 'stopwatch',
      startedAt: null,
      pausedAt: null,
      pausedMs: 0,
      focusMinutes: 25,
      start: (skillId, mode) =>
        set({ skillId, mode, startedAt: Date.now(), pausedAt: null, pausedMs: 0 }),
      pause: () => {
        if (get().startedAt && !get().pausedAt) set({ pausedAt: Date.now() })
      },
      resume: () => {
        const { pausedAt, pausedMs } = get()
        if (pausedAt) set({ pausedAt: null, pausedMs: pausedMs + Date.now() - pausedAt })
      },
      reset: () => set({ skillId: null, startedAt: null, pausedAt: null, pausedMs: 0 }),
      restore: (s) => set(s),
    }),
    { name: 'level-up-timer' },
  ),
)

/** Elapsed focus time in ms for a timer state at `now`. */
export function timerElapsed(
  t: Pick<TimerState, 'startedAt' | 'pausedAt' | 'pausedMs'>,
  now = Date.now(),
) {
  if (!t.startedAt) return 0
  return Math.max(0, (t.pausedAt ?? now) - t.startedAt - t.pausedMs)
}
