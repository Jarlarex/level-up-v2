import type { TrackingMode } from '../engine'
import {
  amountOf,
  common,
  effortOf,
  f,
  fmt,
  line,
  max,
  num,
  sessionXp,
  sum,
  timeXp,
} from './helpers'
import type { SkillDefinition } from './types'

const cache = new Map<string, SkillDefinition>()

/**
 * The definition for a skill built from scratch: its fields follow its tracking mode, and its
 * XP is exactly the original rule for that mode.
 */
export function genericDefinition(mode: TrackingMode, unit: string): SkillDefinition {
  const key = `${mode}|${unit}`
  const hit = cache.get(key)
  if (hit) return hit
  const u = unit || 'units'
  const hasTime = mode === 'time' || mode === 'timeAmount'
  const hasAmount = mode === 'amount' || mode === 'timeAmount'

  const def: SkillDefinition = {
    key: `custom-${mode}`,
    name: 'Custom',
    icon: 'sparkles',
    category: 'life',
    description: {
      time: 'Time spent.',
      amount: `An amount in ${u}.`,
      session: 'One session at a time.',
      timeAmount: `Time and an amount in ${u}.`,
    }[mode],
    weights: {},
    legacyMode: mode,
    unit,
    generic: true,
    fields: [
      ...(hasTime ? [f.duration({ basic: true, required: true })] : []),
      ...(hasAmount ? [f.amount('Amount', u, { basic: true, required: true })] : []),
    ],
    xp: (v, ctx) => {
      if (mode === 'session') return sessionXp({}, ctx)
      const base =
        (hasTime ? timeXp(v, ctx) : 0) + (hasAmount ? (num(v, 'amount') ?? 0) * ctx.xpPerUnit : 0)
      return {
        base,
        effort: effortOf(v, base / ctx.timeRate),
        primary: hasAmount ? num(v, 'amount') : undefined,
      }
    },
    summary: (v) =>
      line(
        hasTime && num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
        hasAmount && num(v, 'amount') !== undefined && `${fmt.n(num(v, 'amount')!, 2)} ${u}`,
      ) || 'Session',
    stats: [
      common.sessions(),
      ...(hasTime ? [common.time(), common.longest()] : []),
      ...(hasAmount
        ? [
            {
              key: 'amount',
              label: `Total ${u}`,
              compute: (es: Parameters<typeof sum>[0]) => fmt.n(sum(es, amountOf), 2),
            },
            {
              key: 'best',
              label: 'Best',
              compute: (es: Parameters<typeof sum>[0]) =>
                max(es, amountOf) ? `${fmt.n(max(es, amountOf)!, 2)} ${u}` : null,
            },
          ]
        : []),
    ],
    charts: [
      hasAmount
        ? {
            type: 'weekly',
            title: `${u[0]!.toUpperCase()}${u.slice(1)} per week`,
            value: (e) => amountOf(e) ?? 0,
            format: (n) => fmt.n(n, 1),
          }
        : hasTime
          ? common.minutesPerWeek()
          : common.entriesPerWeek(),
    ],
    milestones: hasTime
      ? [common.hoursMilestone(10), common.hoursMilestone(50), common.hoursMilestone(100)]
      : [common.sessionsMilestone(10), common.sessionsMilestone(50), common.sessionsMilestone(100)],
  }
  cache.set(key, def)
  return def
}
