import { useEffect } from 'react'
import type { World } from '../data/world'

/** The installed icon's badge, where the platform has one: `navigator.setAppBadge` and friends. */
type Badging = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/** Habits still to tick today; what the badge shows. */
export function habitsLeftToday(world: World): number {
  return world.habits.filter((h) => {
    if (h.archived) return false
    const s = world.habitStats.get(h.id)
    return !!s && s.dueToday && !s.doneToday
  }).length
}

/**
 * Shows how many habits are left today on the installed app's icon, and clears it once they're
 * done. Platforms without the Badging API (iOS Safari in a tab, Firefox) are skipped quietly.
 */
export function useAppBadge(world: World | undefined) {
  const left = world ? habitsLeftToday(world) : null
  useEffect(() => {
    if (left === null) return
    const nav = navigator as Badging
    if (typeof nav.setAppBadge !== 'function' || typeof nav.clearAppBadge !== 'function') return
    // The browser may refuse (no install, no permission); nothing to do about it here.
    const call = left > 0 ? nav.setAppBadge(left) : nav.clearAppBadge()
    call.catch(() => {})
  }, [left])
}
