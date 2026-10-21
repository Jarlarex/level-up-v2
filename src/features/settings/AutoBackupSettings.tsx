import { FolderSimpleIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useUi } from '../../app/store'
import { Button } from '../../components/ui'
import { AUTO_BACKUP_KEEP, type AutoBackupState } from '../../data/autoBackup'
import { isDemo } from '../../data/demo'
import { getAutoBackup, setAutoBackup, stopAutoBackup } from '../../data/repositories'
import { LOCALE } from '../../lib/locale'
import { isNative } from '../../platform'
import { canBackUpToFolder } from '../../platform/backupFolder'
import { useAutoBackupActions } from './useAutoBackupActions'

function when(at: number): string {
  const d = new Date(at)
  const time = d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })
  const day = new Date(at).setHours(0, 0, 0, 0)
  const today = new Date().setHours(0, 0, 0, 0)
  if (day === today) return `today at ${time}`
  if (today - day === 86_400_000) return `yesterday at ${time}`
  return `${d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })} at ${time}`
}

function status(state: AutoBackupState): string {
  if (state.problem === 'access') return 'Waiting for your OK to use the folder again.'
  if (state.problem === 'failed')
    return 'The last backup couldn’t be saved. The folder may have been moved or deleted.'
  if (state.lastSavedAt === null) return 'No backup saved there yet.'
  const saved = `Last saved ${when(state.lastSavedAt)}.`
  return state.lastRunAt !== null && state.lastRunAt > state.lastSavedAt
    ? `${saved} Checked ${when(state.lastRunAt)}: nothing new since.`
    : saved
}

/**
 * The daily backup, in Settings › Your data: every day at 21:00 (or the next time the app
 * opens) to a folder on this device, keeping the latest five.
 */
export function AutoBackupSettings() {
  const toast = useUi((s) => s.toast)
  const state = useLiveQuery(getAutoBackup)
  const actions = useAutoBackupActions()
  const [photos, setPhotos] = useState(false)

  const heading = (
    <div>
      <p className="font-semibold">Daily backup</p>
      <p className="text-faint text-xs">
        Every day at 21:00, or the next time you open the app if it wasn’t open then, a backup goes
        to a folder on this device. The latest {AUTO_BACKUP_KEEP} are kept.
      </p>
    </div>
  )

  if (isNative || !canBackUpToFolder() || isDemo()) {
    return (
      <li className="flex flex-col gap-1 px-4 py-3.5">
        {heading}
        <p className="text-muted text-sm">
          {isDemo()
            ? 'Off in demo mode.'
            : isNative
              ? 'Not in the Android app yet. Use Export backup above.'
              : 'This browser can’t save to a folder on its own. Use Export backup above, or Chrome or Edge.'}
        </p>
      </li>
    )
  }

  // Still reading the setting: keep the row's place without flashing the "off" state.
  if (state === undefined) return <li className="px-4 py-3.5">{heading}</li>

  if (state === null) {
    return (
      <li className="flex flex-col gap-3 px-4 py-3.5">
        {heading}
        <label className="text-muted flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--ink)]"
            checked={photos}
            onChange={(e) => setPhotos(e.target.checked)}
          />
          Include photos (makes the files larger)
        </label>
        <div>
          <Button
            variant="primary"
            disabled={actions.busy}
            onClick={() => void actions.choose(photos)}
          >
            <FolderSimpleIcon aria-hidden className="size-4" /> Choose folder…
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li className="flex flex-col gap-3 px-4 py-3.5">
      {heading}
      <div>
        <p className="text-sm">
          Saving to <span className="font-semibold">{state.folderName}</span>
        </p>
        <p className={`text-sm ${state.problem ? 'text-danger' : 'text-muted'}`} aria-live="polite">
          {status(state)}
        </p>
      </div>
      <label className="text-muted flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[var(--ink)]"
          checked={state.photos}
          onChange={(e) => void setAutoBackup({ photos: e.target.checked })}
        />
        Include photos (makes the files larger)
      </label>
      <div className="flex flex-wrap gap-2">
        {state.problem === 'access' ? (
          <Button
            variant="primary"
            disabled={actions.busy}
            onClick={() => void actions.allow(state)}
          >
            Allow
          </Button>
        ) : (
          <Button
            variant="primary"
            disabled={actions.busy}
            onClick={() => void actions.backUpNow(state)}
          >
            Back up now
          </Button>
        )}
        <Button disabled={actions.busy} onClick={() => void actions.choose(state.photos)}>
          Change folder…
        </Button>
        <Button
          onClick={() =>
            void stopAutoBackup().then(() =>
              toast('Daily backup off. The backups already in the folder stay.'),
            )
          }
        >
          Turn off
        </Button>
      </div>
    </li>
  )
}
