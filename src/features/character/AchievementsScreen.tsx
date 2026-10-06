import { ArrowLeftIcon, LockIcon } from '@phosphor-icons/react'
import { createElement, useState } from 'react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { Group, Segmented, XpBar } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { iconFor } from '../../content/icons'
import { TIER_GOLD, achievementProgress, type AchievementTier } from '../../engine'
import { formatDay } from '../../lib/format'
import { logicalDayKey } from '../../engine'
import { LOCALE } from '../../lib/locale'

/** Tier colours: metal names, muted so they sit with the rest of the palette. */
const TIER_COLOR: Record<AchievementTier, string> = {
  bronze: '#c08457',
  silver: '#aab2bd',
  gold: 'var(--brass)',
  platinum: '#9fd0dc',
}

type Filter = 'all' | 'unlocked' | 'locked'

export function AchievementsScreen() {
  const world = useWorld()
  const [filter, setFilter] = useState<Filter>('all')
  if (!world) return null

  const rows = ACHIEVEMENTS.map((def) => ({
    def,
    unlockedAt: world.unlocked.get(def.id),
    progress: achievementProgress(def, world.achievementStats),
  }))
    .filter((r) => (filter === 'all' ? true : filter === 'unlocked' ? r.unlockedAt : !r.unlockedAt))
    // Unlocked first (newest first), then locked by how close they are, hidden ones last so
    // their position doesn't give them away.
    .sort((a, b) => {
      if (a.unlockedAt && b.unlockedAt) return b.unlockedAt - a.unlockedAt
      if (a.unlockedAt || b.unlockedAt) return a.unlockedAt ? -1 : 1
      if (!!a.def.hidden !== !!b.def.hidden) return a.def.hidden ? 1 : -1
      return b.progress.current / b.progress.target - a.progress.current / a.progress.target
    })

  return (
    <div className="flex flex-col gap-5">
      <Link
        to="/character"
        className="text-muted hover:text-ink -mb-2 flex w-fit items-center gap-1 text-sm"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Character
      </Link>
      <header>
        <h1 className="font-display text-3xl font-bold">Achievements</h1>
        <p className="text-muted text-sm">
          {world.unlocked.size} of {ACHIEVEMENTS.length} unlocked · {world.gold.fromAchievements}{' '}
          gold earned
        </p>
        <XpBar
          progress={world.unlocked.size / ACHIEVEMENTS.length}
          label="Achievements unlocked"
          tone="accent"
          className="mt-3"
        />
      </header>
      <Segmented
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'unlocked', label: 'Unlocked' },
          { value: 'locked', label: 'Locked' },
        ]}
      />
      <Group>
        {rows.map(({ def, unlockedAt, progress }) => {
          const secret = def.hidden && !unlockedAt
          return (
            <li key={def.id} className="flex gap-3.5 px-4 py-3.5">
              <span
                aria-hidden
                className="mt-0.5 shrink-0"
                style={{ color: unlockedAt ? TIER_COLOR[def.tier] : 'var(--faint)' }}
              >
                {secret ? (
                  <LockIcon className="size-6" />
                ) : (
                  createElement(iconFor(def.icon), {
                    className: 'size-6',
                    weight: unlockedAt ? 'duotone' : 'regular',
                  })
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className={`truncate font-semibold ${unlockedAt ? '' : 'text-muted'}`}>
                    {secret ? '???' : def.name}
                  </span>
                  <span className="text-muted shrink-0 text-xs capitalize">
                    {def.tier} · {TIER_GOLD[def.tier]}g
                  </span>
                </p>
                <p className="text-muted text-sm">
                  {secret ? 'A hidden achievement. Keep playing.' : def.description}
                </p>
                {def.title && !secret && (
                  <p className="text-muted mt-0.5 text-xs italic">Grants the title “{def.title}”</p>
                )}
                {unlockedAt ? (
                  <p className="text-xp mt-1 text-xs">
                    Unlocked{' '}
                    {formatDay(
                      logicalDayKey(unlockedAt, world.settings.dayEndsAt),
                      world.today,
                    ).toLowerCase()}
                  </p>
                ) : (
                  !secret && (
                    <div className="mt-2 flex items-center gap-2">
                      <XpBar
                        progress={progress.current / progress.target}
                        label={`${def.name} progress`}
                        tone="accent"
                        className="flex-1"
                      />
                      <span className="text-faint text-xs tabular-nums">
                        {formatProgress(def.metric, progress.current, progress.target)}
                      </span>
                    </div>
                  )
                )}
              </div>
            </li>
          )
        })}
      </Group>
    </div>
  )
}

/** Time is tracked in minutes but reads better in hours. */
function formatProgress(metric: string, current: number, target: number): string {
  if (metric === 'minutes') {
    const h = (m: number) => (m / 60).toLocaleString(LOCALE, { maximumFractionDigits: 1 })
    return `${h(current)}/${h(target)} h`
  }
  if (metric === 'longestSession') return `${Math.floor(current)}/${target} min`
  return `${Math.floor(current).toLocaleString(LOCALE)}/${target.toLocaleString(LOCALE)}`
}
