import { useEffect } from 'react'
import { isDemo } from '../data/demo'
import { habitsLeftToday } from '../data/habits'
import type { World } from '../data/world'

/** The installed icon's badge, where the platform has one: `navigator.setAppBadge` and friends. */
type Badging = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/**
 * Shows how many habits are left today on the installed app's icon, and clears it once they're
 * done. Demo data never reaches the icon: while exploring, the badge is simply cleared.
 * Platforms without the Badging API (iOS Safari in a tab, Firefox) are skipped quietly.
 */
export function useAppBadge(world: World | undefined) {
  const left = world ? (isDemo() ? 0 : habitsLeftToday(world)) : null
  useEffect(() => {
    if (left === null) return
    const nav = navigator as Badging
    if (typeof nav.setAppBadge !== 'function' || typeof nav.clearAppBadge !== 'function') return
    // The browser may refuse (no install, no permission); nothing to do about it here.
    const call = left > 0 ? nav.setAppBadge(left) : nav.clearAppBadge()
    call.catch(() => {})
  }, [left])
}
