import { DownloadSimpleIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useUi } from '../../app/store'
import { Button } from '../../components/ui'
import {
  daysSinceBackup,
  exportAndRecord,
  shouldNudgeBackup,
  snoozeBackupNudge,
} from '../../data/backupReminder'
import { isDemo } from '../../data/demo'
import type { World } from '../../data/world'

/**
 * A gentle reminder after two weeks without a backup, since everything lives on this device.
 * One tap exports; "Not now" asks again in a week.
 */
export function BackupNudge({ world }: { world: World }) {
  const toast = useUi((s) => s.toast)
  const [busy, setBusy] = useState(false)
  // Day-level precision, so the time the card first rendered is plenty.
  const [now] = useState(() => Date.now())
  if (isDemo() || !shouldNudgeBackup(world.backup, world.entries, now)) return null
  const days = daysSinceBackup(world.backup, world.entries, now)!

  const save = async () => {
    setBusy(true)
    try {
      await exportAndRecord()
      toast('Backup saved')
    } catch {
      toast('Couldn’t save the backup. Try again from Settings.', 'warn')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      aria-labelledby="backup-nudge"
      className="bg-surface flex flex-col gap-3 rounded-[var(--radius-group)] p-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1">
        <h2 id="backup-nudge" className="font-semibold">
          {world.backup.lastExportAt === null ? 'No backup yet' : `Last backup ${days} days ago`}
        </h2>
        <p className="text-muted text-sm">
          Everything lives on this device. A backup file keeps it safe if anything happens to it.
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button className="h-9" onClick={() => void snoozeBackupNudge()}>
          Not now
        </Button>
        <Button variant="primary" className="h-9" disabled={busy} onClick={() => void save()}>
          <DownloadSimpleIcon aria-hidden className="size-4" /> Back up now
        </Button>
      </div>
    </section>
  )
}
