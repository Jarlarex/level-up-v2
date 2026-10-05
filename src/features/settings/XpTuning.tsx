import { useState } from 'react'
import { useUi } from '../../app/store'
import { Button, Group, SectionHeading, TextInput } from '../../components/ui'
import { updateSettings } from '../../data/repositories'
import type { World } from '../../data/world'
import { DEFAULT_CONFIG, totalXpForLevel, xpToNext, type XpConfig } from '../../engine'
import { LOCALE } from '../../lib/locale'

type Path = {
  label: string
  get: (c: XpConfig) => number
  set: (c: XpConfig, v: number) => XpConfig
  step: number
  pct?: boolean
}

const FIELDS: Path[] = [
  {
    label: 'XP per minute',
    step: 0.5,
    get: (c) => c.timeRate,
    set: (c, v) => ({ ...c, timeRate: v }),
  },
  {
    label: 'XP per session (default)',
    step: 5,
    get: (c) => c.sessionXp,
    set: (c, v) => ({ ...c, sessionXp: v }),
  },
  {
    label: 'Easy multiplier',
    step: 0.05,
    get: (c) => c.difficulty.easy,
    set: (c, v) => ({ ...c, difficulty: { ...c.difficulty, easy: v } }),
  },
  {
    label: 'Hard multiplier',
    step: 0.05,
    get: (c) => c.difficulty.hard,
    set: (c, v) => ({ ...c, difficulty: { ...c.difficulty, hard: v } }),
  },
  {
    label: 'Brutal multiplier',
    step: 0.05,
    get: (c) => c.difficulty.brutal,
    set: (c, v) => ({ ...c, difficulty: { ...c.difficulty, brutal: v } }),
  },
  {
    label: 'Streak bonus per day',
    step: 0.5,
    pct: true,
    get: (c) => c.streakBonusPerDay,
    set: (c, v) => ({ ...c, streakBonusPerDay: v }),
  },
  {
    label: 'Streak bonus cap',
    step: 5,
    pct: true,
    get: (c) => c.streakBonusCap,
    set: (c, v) => ({ ...c, streakBonusCap: v }),
  },
  {
    label: 'First of the day bonus',
    step: 5,
    pct: true,
    get: (c) => c.firstOfDayBonus,
    set: (c, v) => ({ ...c, firstOfDayBonus: v }),
  },
  {
    label: 'Personal best bonus',
    step: 5,
    pct: true,
    get: (c) => c.personalBestBonus,
    set: (c, v) => ({ ...c, personalBestBonus: v }),
  },
  {
    label: 'Comeback bonus',
    step: 5,
    pct: true,
    get: (c) => c.rustBonus,
    set: (c, v) => ({ ...c, rustBonus: v }),
  },
  {
    label: 'Prestige bonus per star',
    step: 5,
    pct: true,
    get: (c) => c.prestigeBonusPerStar,
    set: (c, v) => ({ ...c, prestigeBonusPerStar: v }),
  },
  {
    label: 'Share passed to parent',
    step: 5,
    pct: true,
    get: (c) => c.parentShare,
    set: (c, v) => ({ ...c, parentShare: v }),
  },
  {
    label: 'Level curve scale',
    step: 0.5,
    get: (c) => c.levelCurve.scale,
    set: (c, v) => ({ ...c, levelCurve: { ...c.levelCurve, scale: v } }),
  },
  {
    label: 'Level curve base',
    step: 5,
    get: (c) => c.levelCurve.base,
    set: (c, v) => ({ ...c, levelCurve: { ...c.levelCurve, base: v } }),
  },
]

/** Only what differs from the defaults is stored, so future default changes still reach you. */
function overridesFrom(c: XpConfig): Partial<XpConfig> {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(DEFAULT_CONFIG) as (keyof XpConfig)[]) {
    if (JSON.stringify(c[key]) !== JSON.stringify(DEFAULT_CONFIG[key])) out[key] = c[key]
  }
  return out as Partial<XpConfig>
}

export function XpTuning({ world }: { world: World }) {
  const toast = useUi((s) => s.toast)
  const [draft, setDraft] = useState<XpConfig>(world.config)
  const changed = JSON.stringify(draft) !== JSON.stringify(world.config)
  const isDefault = JSON.stringify(world.config) === JSON.stringify(DEFAULT_CONFIG)
  const weeksTo50 = totalXpForLevel(50, draft.levelCurve) / 1000

  const save = async (c: XpConfig) => {
    await updateSettings({ xpOverrides: overridesFrom(c) })
    toast('XP rules saved. Your history has been re-priced.')
  }

  return (
    <section aria-labelledby="settings-xp">
      <SectionHeading id="settings-xp">XP tuning</SectionHeading>
      <details className="bg-surface rounded-[var(--radius-group)]">
        <summary className="cursor-pointer px-4 py-3.5 font-semibold">
          Adjust the numbers
          {!isDefault && <span className="text-faint ml-2 text-xs font-normal">customised</span>}
        </summary>
        <div className="flex flex-col gap-4 px-4 pb-4">
          <p className="text-muted text-sm">
            Changes re-price your whole history, so levels can go up or down. Percentages are
            bonuses on top of the base.
          </p>
          <Group className="bg-raised">
            {FIELDS.map((f) => {
              const v = f.get(draft)
              const shown = f.pct ? Math.round(v * 1000) / 10 : v
              return (
                <li key={f.label} className="flex items-center justify-between gap-3 px-3 py-1.5">
                  <label htmlFor={`xp-${f.label}`} className="text-sm">
                    {f.label}
                  </label>
                  <span className="flex items-center gap-1">
                    <TextInput
                      id={`xp-${f.label}`}
                      type="number"
                      min={0}
                      step={f.step}
                      value={shown}
                      onChange={(e) => {
                        const n = Number(e.target.value)
                        if (Number.isFinite(n) && n >= 0)
                          setDraft(f.set(draft, f.pct ? n / 100 : n))
                      }}
                      className="h-9 w-24 text-right"
                    />
                    <span className="text-faint w-3 text-xs">{f.pct ? '%' : ''}</span>
                  </span>
                </li>
              )
            })}
          </Group>
          <p className="text-muted text-sm">
            With these numbers, level 2 takes{' '}
            <span className="font-num text-ink">{xpToNext(1, draft.levelCurve)}</span> XP and level
            50 takes{' '}
            <span className="font-num text-ink">
              {totalXpForLevel(50, draft.levelCurve).toLocaleString(LOCALE)}
            </span>{' '}
            XP in total: about{' '}
            {weeksTo50 < 52
              ? `${Math.round(weeksTo50)} weeks`
              : `${(weeksTo50 / 52).toFixed(1)} years`}{' '}
            at an hour a day.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={!changed} onClick={() => void save(draft)}>
              Save and re-price
            </Button>
            <Button
              variant="ghost"
              disabled={isDefault && !changed}
              onClick={() => {
                setDraft(DEFAULT_CONFIG)
                void save(DEFAULT_CONFIG)
              }}
            >
              Reset to defaults
            </Button>
          </div>
        </div>
      </details>
    </section>
  )
}
