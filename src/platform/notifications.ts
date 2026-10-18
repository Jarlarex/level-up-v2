import { isNative, loadNative } from '.'

/** Whether reminders can be shown as notifications, in the browser's terms. */
export type NotifyPermission = 'granted' | 'denied' | 'default' | 'unsupported'

export async function notificationPermission(): Promise<NotifyPermission> {
  if (isNative) return (await loadNative()).notificationPermission()
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

/**
 * Asks to show notifications if that hasn't been settled yet, and says how it went. Call it
 * straight from a tap: browsers only ask while the tap still counts as the user's.
 */
export function askForNotifications(): Promise<NotifyPermission> {
  if (isNative) return loadNative().then((n) => n.requestNotificationPermission())
  if (typeof Notification === 'undefined') return Promise.resolve('unsupported')
  if (Notification.permission !== 'default') return Promise.resolve(Notification.permission)
  return Notification.requestPermission()
}
