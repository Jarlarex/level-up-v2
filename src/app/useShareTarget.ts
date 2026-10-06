import { useEffect } from 'react'
import { parseShare } from '../data/share'
import type { World } from '../data/world'
import { useUi } from './store'

/**
 * Sharing to Level Up (Android, installed app) opens the app with ?title=&text=&url=. Read it
 * once, turn it into a pre-filled Quick Log to confirm or edit, and tidy the address. Browsers
 * without share targets never send these, so nothing happens there.
 */
export function useShareTarget(world: World | undefined, ready: boolean) {
  const open = useUi((s) => s.openQuickLog)
  useEffect(() => {
    if (!world || !ready || typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search)
    if (!q.has('title') && !q.has('text') && !q.has('url')) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    open(
      parseShare({ title: q.get('title'), text: q.get('text'), url: q.get('url') }, world.skills),
    )
  }, [world, ready, open])
}
