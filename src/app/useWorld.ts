import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { logicalDayKey } from '../engine'
import { DEFAULT_SETTINGS, getSettings } from '../data/repositories'
import { loadWorld, type World } from '../data/world'

/**
 * Today's day key as the app counts days (it turns over at the "day ends at" time, not
 * midnight), refreshed every minute while the app is open.
 */
export function useToday(): string {
  const settings = useLiveQuery(getSettings)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return logicalDayKey(now, settings?.dayEndsAt ?? DEFAULT_SETTINGS.dayEndsAt)
}

/** The derived world, live: re-runs whenever any table it reads changes. Undefined while loading. */
export function useWorld(): World | undefined {
  const today = useToday()
  return useLiveQuery(() => loadWorld(today), [today])
}
