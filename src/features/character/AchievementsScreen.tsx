import { ArrowLeft, Lock } from 'lucide-react'
import { createElement, useState } from 'react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { Segmented, XpBar } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { iconFor } from '../../content/icons'
import { TIER_GOLD, achievementProgress, type AchievementTier } from '../../engine'
import { formatDay } from '../../lib/format'
import { localDayKey } from '../../engine'

const TIER_STYLE: Record<AchievementTier, string> = {
  bronze: 'text-[#d08b55] bg-[#d08b55]/15',
  silver: 'text-[#b9c0cc] bg-[#b9c0cc]/15',
  gold: 'text-gold bg-gold/15',
  platinum: 'text-[#9fe7ff] bg-[#9fe7ff]/15',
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
        <ArrowLeft aria-hidden className="size-4" /> Character
      </Link>
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">Achievements</h1>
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
      <ul className="grid gap-2 sm:grid-cols-2">
        {rows.map(({ def, unlockedAt, progress }) => {
          const secret = def.hidden && !unlockedAt
          return (
            <li
              key={def.id}
              className={`bg-surface border-line flex gap-3 rounded-xl border p-3 ${unlockedAt ? '' : 'opacity-75'}`}
            >
              <span
                aria-hidden
                className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${unlockedAt ? TIER_STYLE[def.tier] : 'bg-raised text-faint'}`}
              >
                {secret ? (
                  <Lock className="size-5" />
                ) : (
                  createElement(iconFor(def.icon), { className: 'size-5' })
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{secret ? '???' : def.name}</span>
                  <span className="text-faint shrink-0 text-xs capitalize">
                    {def.tier} · {TIER_GOLD[def.tier]}g
                  </span>
                </p>
                <p className="text-muted text-sm">
                  {secret ? 'A hidden achievement. Keep playing.' : def.description}
                </p>
                {def.title && !secret && (
                  <p className="text-accent mt-0.5 text-xs">Title: {def.title}</p>
                )}
                {unlockedAt ? (
                  <p className="text-xp mt-1 text-xs">
                    Unlocked {formatDay(localDayKey(unlockedAt), world.today).toLowerCase()}
                  </p>
                ) : (
                  !secret && (
                    <div className="mt-2 flex items-center gap-2">
                      <XpBar
                        progress={progress.current / progress.target}
                        label={`${def.name} progress`}
                        tone="accent"
                        className="h-1.5 flex-1"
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
      </ul>
    </div>
  )
}

/** Time is tracked in minutes but reads better in hours. */
function formatProgress(metric: string, current: number, target: number): string {
  if (metric === 'minutes') {
    const h = (m: number) => (m / 60).toLocaleString(undefined, { maximumFractionDigits: 1 })
    return `${h(current)}/${h(target)} h`
  }
  if (metric === 'longestSession') return `${Math.floor(current)}/${target} min`
  return `${Math.floor(current).toLocaleString()}/${target.toLocaleString()}`
}
