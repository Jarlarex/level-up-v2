import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { localDayKey } from '../engine'
import { loadWorld, type World } from '../data/world'

/** Today's day key, refreshed when the date rolls over while the app is open. */
export function useToday(): string {
  const [today, setToday] = useState(localDayKey)
  useEffect(() => {
    const id = setInterval(() => setToday(localDayKey()), 60_000)
    return () => clearInterval(id)
  }, [])
  return today
}

/** The derived world, live: re-runs whenever any table it reads changes. Undefined while loading. */
export function useWorld(): World | undefined {
  const today = useToday()
  return useLiveQuery(() => loadWorld(today), [today])
}
