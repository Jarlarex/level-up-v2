import { useEffect, useRef } from 'react'
import { isDemo } from '../data/demo'
import { habitLabel } from '../data/habits'
import { currentHabitPrompts } from '../data/habitPrompts'
import {
  DAILY_BODY,
  DAILY_TITLE,
  HABIT_LAST_NIGHT,
  HABIT_NOW,
  STREAK_NUDGE_HOUR,
  STREAK_TITLE,
  planReminders,
  streakBody,
} from '../data/reminderPlan'
import type { World } from '../data/world'
import { isNative, loadNative } from '../platform'
import { notificationPermission } from '../platform/notifications'
import { useUi } from './store'

function sentToday(kind: string, day: string): boolean {
  try {
    return localStorage.getItem(`level-up-reminder-${kind}`) === day
  } catch {
    return false
  }
}

function markSent(kind: string, day: string) {
  try {
    localStorage.setItem(`level-up-reminder-${kind}`, day)
  } catch {
    // Without storage the reminder may repeat; that's acceptable.
  }
}

/**
 * Shows a notification, if allowed. In the Android app the same reminder was booked with the
 * system ahead of time (see below), so this only says whether it will be seen. False means it
 * won't, and the caller shows a toast instead.
 */
async function notify(title: string, body: string): Promise<boolean> {
  if ((await notificationPermission()) !== 'granted') return false
  if (isNative) return true
  // The service worker can show notifications when the tab is in the background.
  const reg = await navigator.serviceWorker?.getRegistration?.()
  if (reg) await reg.showNotification(title, { body, icon: './icons/icon-192.png', tag: title })
  else new Notification(title, { body })
  return true
}

/**
 * Reminders without a server. In a browser: checked once a minute while the app is open or in
 * the background. Each kind fires at most once a day (each timed habit once per day asked about).
 * The daily and streak reminders fall back to an in-app toast if notifications are off.
 * In the Android app the web view sleeps with the app, so the next week's reminders are booked
 * with the system instead, and booked again whenever anything changes.
 */
export function useReminders(world: World | undefined) {
  const toast = useUi((s) => s.toast)
  const latest = useRef(world)
  useEffect(() => {
    latest.current = world
  }, [world])

  useEffect(() => {
    if (!isNative || !world) return
    // Made-up demo data never reaches the phone's notifications.
    const plan = isDemo() ? [] : planReminders(world, Date.now())
    void loadNative().then((n) => n.scheduleReminders(plan))
  }, [world])

  useEffect(() => {
    const check = async () => {
      const w = latest.current
      if (!w) return
      const { reminders } = w.settings
      const now = new Date()
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      const loggedToday = w.entries.some((e) => e.dayKey === w.today)

      if (
        reminders.daily &&
        !loggedToday &&
        hhmm >= reminders.time &&
        !sentToday('daily', w.today)
      ) {
        markSent('daily', w.today)
        if (!(await notify(DAILY_TITLE, DAILY_BODY))) toast(DAILY_BODY)
      }
      if (
        reminders.streakAtRisk &&
        w.streak.atRisk &&
        w.streak.current >= 2 &&
        now.getHours() >= STREAK_NUDGE_HOUR &&
        !sentToday('streak', w.today)
      ) {
        markSent('streak', w.today)
        const body = streakBody(w.streak.current)
        if (!(await notify(STREAK_TITLE, body))) toast(body, 'warn')
      }

      // Timed habits: a notification when the time comes, if allowed. Without permission the
      // check-in card on screen asks instead, so there's no toast here. Android has these booked.
      if (!isNative && (await notificationPermission()) === 'granted') {
        for (const p of currentHabitPrompts(w, now)) {
          const kind = `habit-${p.habitId}`
          const habit = w.habits.find((h) => h.id === p.habitId)
          if (!habit || sentToday(kind, p.dayKey)) continue
          markSent(kind, p.dayKey)
          await notify(habitLabel(habit), p.dayKey === w.today ? HABIT_NOW : HABIT_LAST_NIGHT)
        }
      }
    }
    void check()
    const id = setInterval(() => void check(), 60_000)
    return () => clearInterval(id)
  }, [toast])
}
