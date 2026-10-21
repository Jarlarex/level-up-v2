import { useState } from 'react'
import { useUi } from '../../app/store'
import { runAutoBackup, type AutoBackupResult, type AutoBackupState } from '../../data/autoBackup'
import { setAutoBackup, startAutoBackup } from '../../data/repositories'
import { folderFromToken, pickBackupFolder, type BackupFolder } from '../../platform/backupFolder'

const RESULT_TEXT: Record<AutoBackupResult, string> = {
  saved: 'Backup saved',
  unchanged: 'Nothing new since the last backup',
  'needs-access': 'The browser didn’t allow it. Try again and choose Allow.',
  failed: 'Couldn’t save to that folder. Choose it again.',
  off: 'The daily backup is off',
}

/** Backing up from a click: asks the browser for access first if it wants a click for it. */
export function useAutoBackupActions() {
  const toast = useUi((s) => s.toast)
  const [busy, setBusy] = useState(false)

  const run = async (folder: BackupFolder, force: boolean) => {
    setBusy(true)
    try {
      // Straight from the click: the browser only shows its prompt while the click is fresh.
      if ((await folder.access()) !== 'granted' && !(await folder.requestAccess())) {
        await setAutoBackup({ problem: 'access' })
        toast(RESULT_TEXT['needs-access'], 'warn')
        return
      }
      const result = await runAutoBackup(folder, Date.now(), { force })
      toast(
        result === 'saved' ? `Backup saved to ${folder.name}` : RESULT_TEXT[result],
        result === 'saved' || result === 'unchanged' ? 'info' : 'warn',
      )
    } finally {
      setBusy(false)
    }
  }

  return {
    busy,
    /** Picks a folder, turns the daily backup on with it and saves the first one there. */
    choose: async (photos = false) => {
      const picked = await pickBackupFolder()
      if (!picked) return
      await startAutoBackup(picked.token, picked.folder.name, photos)
      await run(picked.folder, true)
    },
    backUpNow: async (state: AutoBackupState) => {
      const folder = folderFromToken(state.folder)
      if (folder) await run(folder, true)
    },
    /** The daily run, after the browser's prompt: writes only if something changed. */
    allow: async (state: AutoBackupState) => {
      const folder = folderFromToken(state.folder)
      if (folder) await run(folder, false)
    },
  }
}
