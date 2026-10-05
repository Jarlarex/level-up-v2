import { useCallback } from 'react'
import type { ChangeDiff } from '../data/services'
import { useUi } from './store'

function isDiff(v: unknown): v is ChangeDiff {
  return typeof v === 'object' && v !== null && 'gained' in v && 'completedQuests' in v
}

/**
 * Runs a service call from a button: celebrates whatever it changed and shows failures as a
 * toast instead of an unhandled rejection. Resolves to undefined if the call threw.
 */
export function useAction() {
  const celebrateDiff = useUi((s) => s.celebrateDiff)
  const toast = useUi((s) => s.toast)
  return useCallback(
    async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
      try {
        const result = await fn()
        if (isDiff(result)) celebrateDiff(result)
        else if (isDiff((result as { diff?: unknown } | undefined)?.diff)) {
          celebrateDiff((result as { diff: ChangeDiff }).diff)
        }
        return result
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Something went wrong.', 'warn')
        return undefined
      }
    },
    [celebrateDiff, toast],
  )
}
