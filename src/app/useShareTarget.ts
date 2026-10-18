import { useEffect, useRef } from 'react'
import { parseShare } from '../data/share'
import type { World } from '../data/world'
import { isNative, loadNative } from '../platform'
import { useUi } from './store'

/**
 * Sharing to Level Up opens a pre-filled Quick Log to confirm or edit. The installed web app on
 * Android is opened with ?title=&text=&url=: read it once and tidy the address. The Android app
 * hands shares over itself, at launch or while it's open. Browsers without share targets never
 * send anything, so nothing happens there.
 */
export function useShareTarget(world: World | undefined, ready: boolean) {
  const open = useUi((s) => s.openQuickLog)
  const skills = useRef(world?.skills)
  useEffect(() => {
    skills.current = world?.skills
  }, [world])

  useEffect(() => {
    if (isNative || !world || !ready || typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search)
    if (!q.has('title') && !q.has('text') && !q.has('url')) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    open(
      parseShare({ title: q.get('title'), text: q.get('text'), url: q.get('url') }, world.skills),
    )
  }, [world, ready, open])

  const live = !!world && ready
  useEffect(() => {
    if (!isNative || !live) return
    let stop: (() => void) | undefined
    let gone = false
    void loadNative().then((n) => {
      if (gone) return
      stop = n.watchShares((shared) => {
        if (skills.current) open(parseShare(shared, skills.current))
      })
    })
    return () => {
      gone = true
      stop?.()
    }
  }, [live, open])
}
