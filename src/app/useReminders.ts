import { useEffect, useRef } from 'react'
import { habitLabel } from '../data/habits'
import { currentHabitPrompts } from '../data/habitPrompts'
import type { World } from '../data/world'
import { useUi } from './store'

/** Evening hour after which an unbroken-but-at-risk streak gets a nudge. */
export const STREAK_NUDGE_HOUR = 21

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

async function notify(title: string, body: string): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  // The service worker can show notifications when the tab is in the background.
  const reg = await navigator.serviceWorker?.getRegistration?.()
  if (reg) await reg.showNotification(title, { body, icon: './icons/icon-192.png', tag: title })
  else new Notification(title, { body })
  return true
}

/**
 * Reminders without a server: checked once a minute while the app is open or in the background.
 * Each kind fires at most once a day (each timed habit once per day asked about). The daily and
 * streak reminders fall back to an in-app toast if notifications are off.
 */
export function useReminders(world: World | undefined) {
  const toast = useUi((s) => s.toast)
  const latest = useRef(world)
  useEffect(() => {
    latest.current = world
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
        const body = 'Nothing logged yet today. Even ten minutes counts.'
        if (!(await notify('Level Up', body))) toast(body)
      }
      if (
        reminders.streakAtRisk &&
        w.streak.atRisk &&
        w.streak.current >= 2 &&
        now.getHours() >= STREAK_NUDGE_HOUR &&
        !sentToday('streak', w.today)
      ) {
        markSent('streak', w.today)
        const body = `Your ${w.streak.current}-day streak ends at midnight unless you log something.`
        if (!(await notify('Streak at risk', body))) toast(body, 'warn')
      }

      // Timed habits: a notification when the time comes, if allowed. Without permission the
      // check-in card on screen asks instead, so there's no toast here.
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        for (const p of currentHabitPrompts(w, now)) {
          const kind = `habit-${p.habitId}`
          const habit = w.habits.find((h) => h.id === p.habitId)
          if (!habit || sentToday(kind, p.dayKey)) continue
          markSent(kind, p.dayKey)
          await notify(
            habitLabel(habit),
            p.dayKey === w.today
              ? 'Time to check in. Open Level Up to tick it.'
              : 'How did last night go? Open Level Up to tick it.',
          )
        }
      }
    }
    void check()
    const id = setInterval(() => void check(), 60_000)
    return () => clearInterval(id)
  }, [toast])
}
