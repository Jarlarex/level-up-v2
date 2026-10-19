import type { Skill } from './types'

/** What another app hands over when you share to Level Up. */
export interface Shared {
  title?: string | null
  text?: string | null
  url?: string | null
}

/** A starting point for Quick Log: everything optional, so you confirm or edit it. */
export interface SharePrefill {
  skillId?: string
  minutes?: number
  distanceKm?: number
  note?: string
}

/**
 * Words that point to a built-in skill, checked in this order (more specific first, so "Bible
 * reading" is Scripture rather than Reading).
 */
const KEYWORDS: [definitionKey: string, pattern: RegExp][] = [
  ['scripture', /\b(bible|scripture|gospel|psalm|verses?)\b/i],
  ['prayer', /\b(pray(?:er|ed|ing)?|rosary|hallow|mass|examen|novena)\b/i],
  ['gym', /\b(liftoff|gym|workout|lifting|push day|pull day|leg day|bench|squat|deadlift)\b/i],
  ['running', /\b(run|running|ran|jog|jogging|parkrun|marathon|5k|10k)\b/i],
  ['walking', /\b(walk|walking|hike|hiking|steps)\b/i],
  ['calisthenics', /\b(calisthenics|push-?ups?|pull-?ups?|chin-?ups?|dips|muscle-?ups?)\b/i],
  ['dancing', /\b(danc\w*|salsa|bachata|ballet|hip-?hop|choreograph\w*)\b/i],
  ['lego-building', /\b(lego|technic)\b/i],
  [
    'car-mechanics',
    /\b(car|cars|engine|brakes|oil change|garage|tyres?|clutch|gearbox|exhaust|nct)\b/i,
  ],
  ['gaming', /\b(gaming|steam|playstation|ps5|xbox|nintendo|ranked|fortnite|minecraft)\b/i],
  ['language-learning', /\b(duolingo|language|spanish|french|german|italian|irish|japanese)\b/i],
  ['reading', /\b(read|reading|pages?|chapter|kindle|goodreads)\b/i],
]

const num = (s: string) => Number(s.replace(',', '.'))

/** A duration in minutes, from "1h 20m", "45 min", "1:02:33" or "in 28:14". */
export function findMinutes(text: string): number | undefined {
  const hm = text.match(
    /\b(\d{1,2})\s*h(?:ours?|rs?)?\s*(?:and\s*)?(\d{1,2})\s*m(?:in(?:ute)?s?)?\b/i,
  )
  if (hm) return Number(hm[1]) * 60 + Number(hm[2])
  // Seconds are kept; Quick Log rounds them off for a skill that counts whole minutes.
  const hms = text.match(/\b(\d{1,2}):(\d{2}):(\d{2})\b/)
  if (hms) return Number(hms[1]) * 60 + Number(hms[2]) + Number(hms[3]) / 60
  const h = text.match(/\b(\d+(?:[.,]\d+)?)\s*(?:h|hrs?|hours?)\b/i)
  const m = text.match(/\b(\d{1,3})\s*(?:min|mins|minutes?)\b/i)
  if (h) return Math.round(num(h[1]!) * 60 + (m ? Number(m[1]) : 0))
  if (m) return Number(m[1])
  // A bare mm:ss only when it reads as a duration ("in 28:14", "time 28:14"), not a clock time.
  const ms = text.match(/\b(?:in|time|took|duration)\s+(\d{1,3}):(\d{2})\b/i)
  if (ms) return Number(ms[1]) + Number(ms[2]) / 60
  return undefined
}

/** A distance in km, from "5.2 km", "3,1 miles" or "1500 m". */
export function findDistanceKm(text: string): number | undefined {
  const km = text.match(/\b(\d+(?:[.,]\d+)?)\s*(?:km|kms|kilomet(?:re|er)s?)\b/i)
  if (km) return num(km[1]!)
  const mi = text.match(/\b(\d+(?:[.,]\d+)?)\s*(?:mi|miles?)\b/i)
  if (mi) return Math.round(num(mi[1]!) * 1.609344 * 100) / 100
  const m = text.match(/\b(\d{3,5})\s*(?:m|metres|meters)\b/i)
  if (m) return Number(m[1]) / 1000
  return undefined
}

/**
 * Reads shared text into a log to confirm: which of your skills it's probably about, how long and
 * how far. The shared text itself becomes the note, so nothing's lost if the guess is wrong.
 */
export function parseShare(
  shared: Shared,
  skills: Pick<Skill, 'id' | 'name' | 'definitionKey' | 'archived'>[],
): SharePrefill {
  const words = [shared.title, shared.text].filter((s): s is string => !!s?.trim())
  const all = [...words, shared.url ?? ''].join(' ')
  const live = skills.filter((s) => !s.archived)

  // Skill names that appear in the text, longest first, and the keyword guess.
  const byName = live
    .filter((s) =>
      new RegExp(`\\b${s.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(all),
    )
    .sort((a, b) => b.name.length - a.name.length)[0]
  const byKeyword = KEYWORDS.map(([key, re]) =>
    re.test(all) ? live.find((s) => s.definitionKey === key) : undefined,
  ).find(Boolean)

  // A skill you named yourself wins; a built-in name ("Reading") gives way to the more
  // specific keyword match ("Bible reading" is Scripture).
  const pick = byName && !byName.definitionKey ? byName : (byKeyword ?? byName)
  const note = [...new Set(words.map((w) => w.trim()))].join(' · ')
  return {
    skillId: pick?.id,
    minutes: findMinutes(all),
    distanceKm: findDistanceKm(all),
    note: [note, shared.url?.trim()].filter(Boolean).join(' ').slice(0, 500) || undefined,
  }
}
