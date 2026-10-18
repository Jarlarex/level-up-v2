import { App } from '@capacitor/app'
import {
  registerPlugin,
  SystemBars,
  SystemBarsStyle,
  type PluginListenerHandle,
} from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { LocalNotifications } from '@capacitor/local-notifications'
import type { PlannedReminder } from '../data/reminderPlan'
import type { Shared } from '../data/share'
import { textChunks } from '../lib/textChunks'
import type { NotifyPermission } from './notifications'

/**
 * The Android app's native side, loaded only there (see ./index.ts). The rest of the app is the
 * web app as it is; these are the places where a web view can't do what a browser does.
 */

// The app's own plugins, in android/app/src/main/java/com/jarla/levelup.
const ShareTarget = registerPlugin<{
  take(): Promise<{ shared?: Shared }>
  addListener(event: 'shared', listener: () => void): Promise<PluginListenerHandle>
}>('ShareTarget')
const SaveFile = registerPlugin<{
  saveAs(options: { name: string; type: string }): Promise<{ saved: boolean }>
}>('SaveFile')

/** Wires up the back button, the icon's shortcuts, notification taps and the status bar. */
export function startNative() {
  void App.addListener('backButton', ({ canGoBack }) => back(canGoBack))
  // A reload (leaving demo mode, say) mustn't replay the shortcut the app was opened with.
  if (!once('level-up-launch-handled'))
    void App.getLaunchUrl().then((launch) => launch && openShortcut(launch.url))
  void App.addListener('appUrlOpen', ({ url }) => openShortcut(url))
  void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    const route: unknown = notification.extra?.route
    if (typeof route === 'string' && route.startsWith('#/')) window.location.hash = route
  })

  // The status bar's icons follow the app's theme, not the phone's.
  const bars = () =>
    void SystemBars.setStyle({
      style:
        document.documentElement.dataset.theme === 'light'
          ? SystemBarsStyle.Light
          : SystemBarsStyle.Dark,
    })
  bars()
  new MutationObserver(bars).observe(document.documentElement, { attributeFilter: ['data-theme'] })
}

/** True if `key` was already marked in this session; marks it either way. */
function once(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return true
    sessionStorage.setItem(key, '1')
  } catch {
    // Without storage a reload may replay the shortcut; that's acceptable.
  }
  return false
}

/**
 * Android's back gesture: close what's on top (a sheet, then a full-screen card), otherwise go
 * back a screen, and from the first screen leave the app, as other apps do.
 */
function back(canGoBack: boolean) {
  const sheets = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
  const sheet = sheets[sheets.length - 1]
  if (sheet) {
    // What Escape does: a cancel the sheet may refuse, then close.
    if (sheet.dispatchEvent(new Event('cancel', { cancelable: true }))) sheet.close()
    return
  }
  const card = document.querySelector('[role="alertdialog"]')
  if (card) card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  else if (canGoBack) window.history.back()
  else void App.minimizeApp()
}

/** The icon's long-press shortcuts (android/app/src/main/res/xml/shortcuts.xml). */
const SHORTCUTS = new Map([
  ['levelup://log', '#/log'],
  ['levelup://habits', '#/habits'],
])

function openShortcut(url: string) {
  const to = SHORTCUTS.get(url.replace(/\/+$/, ''))
  if (to) window.location.hash = to
}

const asPermission = (display: string): NotifyPermission =>
  display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'default'

export const notificationPermission = async () =>
  asPermission((await LocalNotifications.checkPermissions()).display)

export const requestNotificationPermission = async () =>
  asPermission((await LocalNotifications.requestPermissions()).display)

const CHANNEL = 'reminders'
let channel: Promise<void> | undefined
let booked = ''
let booking = Promise.resolve()

/**
 * Books reminders with Android, replacing the last lot, so they arrive with the app closed.
 * Bookings run one at a time, and an unchanged plan isn't booked again.
 */
export function scheduleReminders(plan: PlannedReminder[]): Promise<void> {
  const key = JSON.stringify(plan)
  booking = booking
    .then(async () => {
      if (key === booked) return
      channel ??= LocalNotifications.createChannel({
        id: CHANNEL,
        name: 'Reminders',
        description: 'The daily reminder, streak nudges and habit check-ins',
        importance: 3,
      })
      await channel
      const { notifications } = await LocalNotifications.getPending()
      if (notifications.length)
        await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) })
      if (plan.length)
        await LocalNotifications.schedule({
          notifications: plan.map((r) => ({
            id: r.id,
            title: r.title,
            body: r.body,
            channelId: CHANNEL,
            schedule: { at: new Date(r.at), allowWhileIdle: true },
            extra: { route: r.route },
          })),
        })
      booked = key
    })
    .catch(() => {
      // Booked again with the next change.
      booked = ''
    })
  return booking
}

const EXPORTS = 'exports'
/** UTF-16 units per write: big enough to be quick, small enough for the bridge. */
const CHUNK = 512 * 1024

/**
 * Writes the file into the app's cache in pieces, then opens Android's "Save to" screen
 * (Downloads, Drive and the like); SaveFilePlugin copies it there. False if the user backed out.
 */
export async function saveFile(name: string, contents: string, type: string): Promise<boolean> {
  // Anything left from an export that never finished goes first.
  await Filesystem.rmdir({ path: EXPORTS, directory: Directory.Cache, recursive: true }).catch(
    () => {},
  )
  const path = `${EXPORTS}/${name}`
  for (const [i, data] of textChunks(contents, CHUNK).entries()) {
    const file = { path, data, directory: Directory.Cache, encoding: Encoding.UTF8 }
    await (i === 0
      ? Filesystem.writeFile({ ...file, recursive: true })
      : Filesystem.appendFile(file))
  }
  return (await SaveFile.saveAs({ name, type })).saved
}

/** Hands over each share from another app, at launch or while open, until stopped. */
export function watchShares(on: (shared: Shared) => void): () => void {
  let stopped = false
  const take = () =>
    void ShareTarget.take().then(({ shared }) => {
      if (shared && !stopped) on(shared)
    })
  const listening = ShareTarget.addListener('shared', take)
  take()
  return () => {
    stopped = true
    void listening.then((h) => h.remove())
  }
}
