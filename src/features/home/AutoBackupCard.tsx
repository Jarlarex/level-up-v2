import { useLiveQuery } from 'dexie-react-hooks'
import { Button } from '../../components/ui'
import { isDemo } from '../../data/demo'
import { getAutoBackup } from '../../data/repositories'
import { useAutoBackupActions } from '../settings/useAutoBackupActions'

/**
 * When the daily backup can't run on its own: the browser wants a click before it writes to the
 * folder again (after a restart, unless "Allow on every visit" was chosen), or the folder has
 * gone. Settings shows the same, and this goes once a backup goes through.
 */
export function AutoBackupCard() {
  const state = useLiveQuery(getAutoBackup)
  const actions = useAutoBackupActions()
  if (isDemo() || !state?.problem) return null
  const access = state.problem === 'access'

  return (
    <section
      aria-labelledby="auto-backup-card"
      className="bg-surface flex flex-col gap-3 rounded-[var(--radius-group)] p-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1">
        <h2 id="auto-backup-card" className="font-semibold">
          {access ? 'Your daily backup is waiting' : 'The daily backup couldn’t be saved'}
        </h2>
        <p className="text-muted text-sm">
          {access
            ? `The browser needs your OK to keep saving to “${state.folderName}”. If it offers “Allow on every visit”, choose that and it won’t ask again.`
            : `“${state.folderName}” may have been moved or deleted. Choose a folder again, or try once more.`}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {access ? (
          <Button
            variant="primary"
            className="h-9"
            disabled={actions.busy}
            onClick={() => void actions.allow(state)}
          >
            Allow
          </Button>
        ) : (
          <>
            <Button
              className="h-9"
              disabled={actions.busy}
              onClick={() => void actions.choose(state.photos)}
            >
              Choose folder…
            </Button>
            <Button
              variant="primary"
              className="h-9"
              disabled={actions.busy}
              onClick={() => void actions.backUpNow(state)}
            >
              Try again
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
