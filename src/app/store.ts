import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChangeDiff } from '../data/services'
import { cue } from '../lib/feedback'
import { TIER_GOLD, levelUpGold, type AchievementDef } from '../engine'

export interface QuickLogPrefill {
  skillId?: string
  minutes?: number
  entryId?: string
}

export type Celebration =
  | { kind: 'skill'; skillId: string; level: number; gold: number }
  | { kind: 'character'; level: number }

export interface Toast {
  id: number
  text: string
  tone?: 'xp' | 'info' | 'warn' | 'gold'
}

interface UiState {
  quickLog: QuickLogPrefill | null
  openQuickLog: (prefill?: QuickLogPrefill) => void
  closeQuickLog: () => void

  celebrations: Celebration[]
  /**
   * Queues level-up overlays (deepest skill first, then its parents, then the character) and
   * toasts any quests the change completed.
   */
  celebrateDiff: (diff: ChangeDiff) => void
  dismissCelebration: () => void
  announceAchievements: (defs: AchievementDef[]) => void

  toasts: Toast[]
  toast: (text: string, tone?: Toast['tone']) => void
  dropToast: (id: number) => void
}

let toastSeq = 0

export const useUi = create<UiState>((set, get) => ({
  quickLog: null,
  openQuickLog: (prefill = {}) => set({ quickLog: prefill }),
  closeQuickLog: () => set({ quickLog: null }),

  celebrations: [],
  celebrateDiff: ({
    gained,
    characterBefore,
    characterAfter,
    completedQuests,
    unlockedAchievements,
  }) => {
    // One sound per change, the biggest moment wins.
    if (gained.length || characterAfter > characterBefore) cue('level')
    else if (completedQuests.length) cue('quest')
    else if (unlockedAchievements.length) cue('achievement')
    for (const q of completedQuests) get().toast(`Quest complete: ${q.title}`, 'xp')
    get().announceAchievements(unlockedAchievements)
    // One overlay per skill showing its highest new level and the gold from every level crossed.
    // Replay emits level-ups child-first, so Map insertion order is skill, then its parents.
    const bySkill = new Map<string, { level: number; gold: number }>()
    for (const l of gained) {
      const prev = bySkill.get(l.skillId) ?? { level: 0, gold: 0 }
      bySkill.set(l.skillId, {
        level: Math.max(prev.level, l.level),
        gold: prev.gold + levelUpGold(l.level),
      })
    }
    const queue: Celebration[] = [...bySkill].map(([skillId, v]) => ({
      kind: 'skill',
      skillId,
      ...v,
    }))
    if (characterAfter > characterBefore) queue.push({ kind: 'character', level: characterAfter })
    if (queue.length) set((s) => ({ celebrations: [...s.celebrations, ...queue] }))
  },
  dismissCelebration: () => set((s) => ({ celebrations: s.celebrations.slice(1) })),
  announceAchievements: (defs) => {
    if (defs.length > 2) {
      const gold = defs.reduce((sum, a) => sum + TIER_GOLD[a.tier], 0)
      get().toast(`🏆 ${defs.length} achievements unlocked · +${gold} gold`, 'gold')
    } else {
      for (const a of defs) get().toast(`🏆 ${a.name} · +${TIER_GOLD[a.tier]} gold`, 'gold')
    }
  },

  toasts: [],
  toast: (text, tone = 'info') => {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }].slice(-3) }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3500)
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
}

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
