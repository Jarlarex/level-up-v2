import { useEffect } from 'react'
import { isAutoBackupDue, nextSlot, runAutoBackup } from '../data/autoBackup'
import { isDemo } from '../data/demo'
import { getAutoBackup } from '../data/repositories'
import { canBackUpToFolder, folderFromToken } from '../platform/backupFolder'
import { useUi } from './store'

/**
 * The daily backup: at 21:00 while the app is open, or as soon as it opens (or comes back into
 * view) if it wasn't open then. It runs quietly; if the browser wants a click before writing to
 * the folder again, Today asks for it.
 */
export function useAutoBackup() {
  const toast = useUi((s) => s.toast)
  useEffect(() => {
    if (!canBackUpToFolder() || isDemo()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false

    const check = async () => {
      const state = await getAutoBackup()
      if (!state || !isAutoBackupDue(state.lastRunAt, Date.now())) return
      const folder = folderFromToken(state.folder)
      if (!folder) return
      const result = await runAutoBackup(folder, Date.now(), { due: true })
      if (result === 'saved') toast(`Daily backup saved to ${state.folderName}`)
    }
    const schedule = () => {
      clearTimeout(timer)
      if (stopped) return
      // A second past 21:00, so the slot has turned. A laptop asleep then catches up on waking.
      const wait = Math.min(nextSlot(Date.now()) - Date.now() + 1000, 2 ** 31 - 1)
      timer = setTimeout(() => {
        void check()
        schedule()
      }, wait)
    }
    const wake = () => {
      if (document.visibilityState !== 'visible') return
      void check()
      schedule()
    }

    void check()
    schedule()
    document.addEventListener('visibilitychange', wake)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [toast])
}
