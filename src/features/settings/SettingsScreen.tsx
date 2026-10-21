import { CaretRightIcon, DownloadSimpleIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useUi } from '../../app/store'
import { useWorld } from '../../app/useWorld'
import {
  Button,
  Group,
  SectionHeading,
  Segmented,
  Sheet,
  TextInput,
  inputClass,
} from '../../components/ui'
import {
  BackupError,
  importBackup,
  readBackup,
  wipeEverything,
  type BackupPreview,
} from '../../data/backup'
import { enterDemo, exitDemo, isDemo } from '../../data/demo'
import { daysSinceBackup, exportAndRecord } from '../../data/backupReminder'
import {
  persistenceState,
  requestPersistence,
  storageUsageMb,
  type PersistState,
} from '../../data/persistence'
import { categories as categoryRepo, updateSettings } from '../../data/repositories'
import type { Settings } from '../../data/types'
import type { World } from '../../data/world'
import { AutoBackupSettings } from './AutoBackupSettings'
import { XpTuning } from './XpTuning'
import { LOCALE } from '../../lib/locale'
import { isNative } from '../../platform'
import {
  askForNotifications,
  notificationPermission,
  type NotifyPermission,
} from '../../platform/notifications'

export function SettingsScreen() {
  const world = useWorld()
  if (!world) return null
  const s = world.settings
  const set = (patch: Partial<Settings>) => void updateSettings(patch)

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-display text-3xl font-bold">Settings</h1>
        <p className="text-muted mt-0.5 text-sm">
          Everything stays on this device unless you export it.
        </p>
      </header>

      <Section id="appearance" title="Appearance">
        <Row label="Theme">
          <Segmented
            label="Theme"
            value={s.theme}
            onChange={(theme) => set({ theme })}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
              { value: 'system', label: 'System' },
            ]}
          />
        </Row>
        <Row label="Motion" hint="Reduce follows your device setting unless you choose here.">
          <Segmented
            label="Motion"
            value={s.reducedMotion}
            onChange={(reducedMotion) => set({ reducedMotion })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'on', label: 'Reduced' },
              { value: 'off', label: 'Full' },
            ]}
          />
        </Row>
      </Section>

      <Section id="feedback" title="Feedback">
        <Toggle
          label="Sounds"
          hint="Short tones when you log, level up or finish a quest."
          checked={s.sounds}
          onChange={(sounds) => set({ sounds })}
        />
        <Toggle
          label="Vibration"
          hint="On phones that support it."
          checked={s.haptics}
          onChange={(haptics) => set({ haptics })}
        />
      </Section>

      <Section id="units" title="Calendar">
        <Row label="Week starts on" hint="Units are metric and times are 24-hour throughout.">
          <Segmented
            label="Week starts on"
            value={String(s.weekStartsOn)}
            onChange={(v) => set({ weekStartsOn: Number(v) as 0 | 1 })}
            options={[
              { value: '1', label: 'Monday' },
              { value: '0', label: 'Sunday' },
            ]}
          />
        </Row>
        <Row
          label="Day ends at"
          hint="Logs and habit ticks before this time count for the day before, so a late night lands on the right day."
        >
          <select
            aria-label="Day ends at"
            className={inputClass}
            value={s.dayEndsAt}
            onChange={(e) => set({ dayEndsAt: e.target.value })}
          >
            {['00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00'].map((t) => (
              <option key={t} value={t}>
                {t === '00:00' ? 'Midnight' : t}
              </option>
            ))}
          </select>
        </Row>
      </Section>

      <Section id="today" title="Today">
        <Toggle
          label="Suggested dailies"
          hint="Three suggestions each morning, favouring skills you haven’t practised lately."
          checked={s.showSuggestions}
          onChange={(showSuggestions) => set({ showSuggestions })}
        />
      </Section>

      <Reminders settings={s} />
      <Categories world={world} />
      <XpTuning world={world} />
      <DataSection />

      <Section id="about" title="About">
        <li>
          <Link
            to="/how-xp-works"
            className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <span className="flex-1 font-semibold">How XP works</span>
            <CaretRightIcon aria-hidden className="text-faint size-4" />
          </Link>
        </li>
        <li className="text-muted px-4 py-3.5 text-sm">
          Level Up {__APP_VERSION__} · works offline, no account, no tracking.
        </li>
      </Section>
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`settings-${id}`}>
      <SectionHeading id={`settings-${id}`}>{title}</SectionHeading>
      <Group>{children}</Group>
    </section>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold">{label}</p>
        {hint && <p className="text-faint text-xs">{hint}</p>}
      </div>
      <div className="sm:w-64">{children}</div>
    </li>
  )
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-ink' : 'bg-raised'}`}
    >
      <span
        aria-hidden
        className={`bg-bg absolute top-1 left-1 size-5 rounded-full shadow transition-transform duration-200 ${checked ? 'translate-x-5' : ''}`}
      />
    </button>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div>
        <p className="font-semibold">{label}</p>
        {hint && <p className="text-faint text-xs">{hint}</p>}
      </div>
      <Switch label={label} checked={checked} onChange={onChange} />
    </li>
  )
}

function Reminders({ settings }: { settings: Settings }) {
  const toast = useUi((s) => s.toast)
  const r = settings.reminders
  const [permission, setPermission] = useState<NotifyPermission | null>(null)

  // Checked again on coming back, in case notifications were switched on in the phone's settings.
  useEffect(() => {
    const check = () => void notificationPermission().then(setPermission)
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  const update = async (patch: Partial<Settings['reminders']>) => {
    const next = { ...r, ...patch }
    // Ask for permission only when a reminder is being switched on.
    if ((patch.daily || patch.streakAtRisk) && permission === 'default') {
      const result = await askForNotifications()
      setPermission(result)
      if (result !== 'granted')
        toast('Notifications are blocked, so reminders can’t be shown.', 'warn')
    }
    await updateSettings({ reminders: next })
  }

  return (
    <Section id="reminders" title="Reminders">
      {permission === 'unsupported' || permission === 'denied' ? (
        <li className="text-muted px-4 py-3.5 text-sm">
          Notifications are{' '}
          {permission === 'unsupported'
            ? 'not available in this browser'
            : isNative
              ? 'turned off for Level Up in Android’s settings'
              : 'blocked for this site'}
          . Reminders appear while the app is open.
        </li>
      ) : null}
      <Toggle
        label="Daily reminder"
        hint="If nothing’s logged by this time."
        checked={r.daily}
        onChange={(daily) => void update({ daily })}
      />
      {r.daily && (
        <Row label="Remind me at">
          <TextInput
            type="time"
            aria-label="Reminder time"
            value={r.time}
            onChange={(e) => e.target.value && void update({ time: e.target.value })}
          />
        </Row>
      )}
      <Toggle
        label="Streak at risk"
        hint="An evening nudge if your streak would end at midnight."
        checked={r.streakAtRisk}
        onChange={(streakAtRisk) => void update({ streakAtRisk })}
      />
    </Section>
  )
}

function Categories({ world }: { world: World }) {
  return (
    <section aria-labelledby="settings-categories">
      <SectionHeading id="settings-categories">Categories</SectionHeading>
      <Group>
        {world.categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-2">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: c.color }}
            />
            <input
              aria-label={`Category name: ${c.name}`}
              defaultValue={c.name}
              maxLength={24}
              onBlur={(e) => {
                const name = e.target.value.trim()
                if (name && name !== c.name) void categoryRepo.update(c.id, { name })
                else e.target.value = c.name
              }}
              className="hover:bg-raised focus-visible:bg-raised h-9 flex-1 rounded-[var(--radius-control)] bg-transparent px-2 font-semibold transition-colors focus-visible:outline-none"
            />
            <span className="text-faint text-xs">
              {world.skills.filter((s) => s.categoryId === c.id).length} skills
            </span>
          </li>
        ))}
      </Group>
    </section>
  )
}

/** Who keeps the data safe: the browser, or in the Android app, Android itself. */
const STORAGE_PROTECTION: Record<PersistState, string> = isNative
  ? {
      granted:
        'Granted: Android won’t clear Level Up’s data to free up space; only uninstalling does.',
      'not-granted': 'Not granted yet. Android may clear the data if space runs very low.',
      unsupported: 'This phone can’t promise to keep the data, so back up regularly.',
    }
  : {
      granted: 'Granted: the browser won’t clear this app’s data when space runs low.',
      'not-granted':
        'Not granted yet. The browser may clear the data if space runs low; installing the app usually helps.',
      unsupported: 'This browser can’t promise to keep the data, so back up regularly.',
    }

function DataSection() {
  const toast = useUi((s) => s.toast)
  const navigate = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [withPhotos, setWithPhotos] = useState(false)
  const [openedAt] = useState(() => Date.now())
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [wiping, setWiping] = useState(false)
  const [persisted, setPersisted] = useState<PersistState | null>(null)
  const [usage, setUsage] = useState<string | null>(null)
  const world = useWorld()
  const demo = isDemo()

  useEffect(() => {
    void persistenceState().then(setPersisted)
    void storageUsageMb().then((mb) => mb !== null && setUsage(`${mb.toFixed(1)} MB used`))
  }, [])

  const download = async () => {
    if (await exportAndRecord({ photos: withPhotos })) toast('Backup saved')
  }
  const days = world ? daysSinceBackup(world.backup, [], openedAt) : null
  const lastBackup =
    !world || world.backup.lastExportAt === null
      ? 'No backup from this device yet.'
      : `Last backup: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}.`

  const choose = async (f: File | undefined) => {
    if (!f) return
    try {
      setPreview(readBackup(await f.text()))
    } catch (e) {
      toast(e instanceof BackupError ? e.message : 'Could not read that file.', 'warn')
    } finally {
      if (file.current) file.current.value = ''
    }
  }

  const persist = async () => {
    const state = await requestPersistence()
    setPersisted(state)
    toast(
      state === 'granted'
        ? 'Storage protected'
        : isNative
          ? 'Android declined, so back up regularly.'
          : 'The browser declined. Installing the app usually helps.',
      state === 'granted' ? 'info' : 'warn',
    )
  }

  const toggleDemo = async () => {
    if (demo) await exitDemo()
    else await enterDemo()
    // Reload so every live query reconnects to the other database.
    window.location.hash = '#/'
    window.location.reload()
  }

  return (
    <section aria-labelledby="settings-data">
      <SectionHeading id="settings-data">Your data</SectionHeading>
      <Group>
        <li className="flex flex-col gap-3 px-4 py-3.5">
          <div>
            <p className="font-semibold">Back up</p>
            <p className="text-faint text-xs">
              One file with everything. Keep it somewhere safe, like cloud storage.
            </p>
            <p className="text-muted mt-1 text-sm">{lastBackup}</p>
          </div>
          <label className="text-muted flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--ink)]"
              checked={withPhotos}
              onChange={(e) => setWithPhotos(e.target.checked)}
            />
            Include photos (makes the file larger)
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void download()}>
              <DownloadSimpleIcon aria-hidden className="size-4" /> Export backup
            </Button>
            <Button onClick={() => file.current?.click()}>
              <UploadSimpleIcon aria-hidden className="size-4" /> Import backup
            </Button>
            {/* Android's picker filters by file type alone, and a backup that came through Drive
                or a chat is often labelled plain text; the import checks the contents anyway. */}
            <input
              ref={file}
              type="file"
              accept={isNative ? undefined : 'application/json,.json'}
              className="hidden"
              onChange={(e) => void choose(e.target.files?.[0])}
            />
          </div>
        </li>
        <AutoBackupSettings />
        <li className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div>
            <p className="font-semibold">Storage protection</p>
            <p className="text-faint text-xs">
              {STORAGE_PROTECTION[persisted ?? 'not-granted']}
              {usage && ` ${usage}.`}
            </p>
          </div>
          {persisted === 'granted' ? (
            <span className="text-xp text-sm font-semibold">On</span>
          ) : persisted === 'not-granted' ? (
            <Button onClick={() => void persist()}>Try again</Button>
          ) : null}
        </li>
        <li className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div>
            <p className="font-semibold">Demo mode</p>
            <p className="text-faint text-xs">
              {demo
                ? 'You’re looking at made-up data. Leaving deletes it.'
                : 'Explore with 90 days of made-up data. Your real data is kept separately and isn’t touched.'}
            </p>
          </div>
          <Button onClick={() => void toggleDemo()}>{demo ? 'Leave demo' : 'Try demo'}</Button>
        </li>
        <li className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div>
            <p className="text-danger font-semibold">Delete everything</p>
            <p className="text-faint text-xs">
              Removes all skills, logs and settings from this device.
            </p>
          </div>
          <Button variant="danger" onClick={() => setWiping(true)}>
            Delete…
          </Button>
        </li>
      </Group>

      <ImportSheet preview={preview} onClose={() => setPreview(null)} />
      <WipeSheet
        open={wiping}
        onClose={() => setWiping(false)}
        onDone={() => {
          setWiping(false)
          navigate('/welcome', { replace: true })
        }}
      />
    </section>
  )
}

const TABLE_LABELS: Record<string, string> = {
  skills: 'Skills',
  entries: 'Entries',
  quests: 'Quests',
  habits: 'Habits',
  habitChecks: 'Habit check-offs',
  achievementUnlocks: 'Achievements',
  rewards: 'Rewards',
  purchases: 'Purchases',
  journal: 'Journal notes',
  photos: 'Photos',
}

function ImportSheet({ preview, onClose }: { preview: BackupPreview | null; onClose: () => void }) {
  const toast = useUi((s) => s.toast)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const skippedTotal = preview
    ? Object.values(preview.skipped).reduce((a, b) => a + (b ?? 0), 0)
    : 0

  const run = async (mode: 'merge' | 'replace') => {
    if (!preview) return
    const { written } = await importBackup(preview, mode)
    toast(
      mode === 'merge'
        ? `Merged ${written} ${written === 1 ? 'record' : 'records'}`
        : 'Backup restored',
    )
    setConfirmReplace(false)
    onClose()
  }

  return (
    <Sheet open={preview !== null} onClose={onClose} title="Import backup">
      {preview && (
        <div className="flex flex-col gap-4">
          <p className="text-muted text-sm">
            {preview.name ? `${preview.name}’s` : 'A'} backup from{' '}
            {new Date(preview.exportedAt).toLocaleString(LOCALE, {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
            .
          </p>
          <dl className="bg-raised grid grid-cols-2 gap-x-6 rounded-[var(--radius-control)] px-4 py-2 text-sm">
            {Object.entries(TABLE_LABELS).map(([key, label]) => {
              const n = preview.counts[key as keyof typeof preview.counts]
              return n ? (
                <div key={key} className="flex justify-between py-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-num text-base">{n}</dd>
                </div>
              ) : null
            })}
          </dl>
          {skippedTotal > 0 && (
            <p className="text-flame text-sm">
              {skippedTotal} damaged {skippedTotal === 1 ? 'row' : 'rows'} will be skipped.
            </p>
          )}
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={() => void run('merge')}>
              Merge with what’s here
            </Button>
            <p className="text-faint -mt-1 text-xs">
              Keeps the newest copy of everything. Safe to do more than once.
            </p>
            {confirmReplace ? (
              <Button variant="danger" onClick={() => void run('replace')}>
                Yes, replace everything on this device
              </Button>
            ) : (
              <Button onClick={() => setConfirmReplace(true)}>Replace everything</Button>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}

function WipeSheet({
  open,
  onClose,
  onDone,
}: {
  open: boolean
  onClose: () => void
  onDone: () => void
}) {
  const [text, setText] = useState('')
  const ready = text.trim().toUpperCase() === 'DELETE'
  return (
    <Sheet open={open} onClose={onClose} title="Delete everything?">
      <div className="flex flex-col gap-4">
        <p className="text-muted text-sm">
          This removes every skill, entry, quest, habit and setting from this device. It can’t be
          undone. Export a backup first if you might want any of it back.
        </p>
        <label className="flex flex-col gap-1.5 text-sm">
          Type DELETE to confirm
          <TextInput
            data-autofocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
          />
        </label>
        <Button
          variant="danger"
          disabled={!ready}
          onClick={async () => {
            await wipeEverything()
            setText('')
            onDone()
          }}
        >
          Delete everything
        </Button>
      </div>
    </Sheet>
  )
}
