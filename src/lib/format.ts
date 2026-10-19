import { addDays } from '../engine'
import { LOCALE } from './locale'

export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function formatHours(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  // Compact for the narrow stat row: 1.3 h, 12 h (never "1.0 h").
  return `${Number((minutes / 60).toFixed(minutes < 600 ? 1 : 0))} h`
}

export function formatDay(day: string, today: string): string {
  if (day === today) return 'Today'
  if (day === addDays(today, -1)) return 'Yesterday'
  return new Date(`${day}T12:00:00`).toLocaleDateString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

/** Minutes with a fraction as hours, minutes and whole seconds, for a clock-style input. */
export function clockParts(minutes: number): { h: number; m: number; s: number } {
  const total = Math.max(0, Math.round(minutes * 60))
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 }
}

/** Hours, minutes and seconds back to minutes with a fraction. */
export const clockMinutes = (h: number, m: number, s: number) => h * 60 + m + s / 60
