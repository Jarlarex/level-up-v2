import { useCallback } from 'react'
import type { Undoable } from '../data/undo'
import { useUi } from './store'
import { useAction } from './useAction'

/**
 * Instead of asking "are you sure?", do it and offer Undo for 5 seconds. Undo goes through the
 * same action runner, so a restored entry's levels and quests are celebrated again if they move.
 */
export function useUndoToast() {
  const toast = useUi((s) => s.toast)
  const run = useAction()
  return useCallback(
    (text: string, undoable: Pick<Undoable, 'undo'> | undefined, restored = 'Restored') => {
      if (!undoable) {
        toast(text)
        return
      }
      toast(text, 'info', {
        label: 'Undo',
        run: () =>
          void run(() => undoable.undo()).then((diff) => {
            if (diff !== undefined) toast(restored)
          }),
      })
    },
    [toast, run],
  )
}
