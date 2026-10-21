import { CalendarCheckIcon, CaretRightIcon, PlusIcon, SnowflakeIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { useUi } from '../../app/store'
import { Avatar, Button, EmptyState, Group, SectionHeading, SkillIcon } from '../../components/ui'
import { CLASSES } from '../../content/classes'
import { lastWeekStart } from '../../data/insights'
import { daysLeft } from '../../data/quests'
import { titleFor } from '../../data/shop'
import type { World } from '../../data/world'
import { addDays, dayRange, daysBetween, startOfWeek } from '../../engine'
import { formatDay } from '../../lib/format'
import { HabitPromptCard } from '../habits/HabitPromptCard'
import { HabitRow } from '../habits/HabitRow'
import { useHabitPrompt } from '../habits/useHabitPrompt'
import { promptKey } from '../../data/habitPrompts'
import { AutoBackupCard } from './AutoBackupCard'
import { BackupNudge } from './BackupNudge'
import { LibraryNotice } from './LibraryNotice'
import { QuestCard } from '../quests/QuestCard'
import { SuggestedDailies } from '../quests/SuggestedDailies'
import { SkillRow } from '../skills/SkillRow'
import { LOCALE } from '../../lib/locale'

export function HomeScreen() {
  const world = useWorld()
  // A "Held?" question sits at the top; that habit stays out of today's list meanwhile.
  const asking = useHabitPrompt(world)
  if (!world) return null

  return (
    <div className="flex flex-col gap-8">
      {asking && (
        <HabitPromptCard
          key={promptKey(asking.prompt)}
          world={world}
          habit={asking.habit}
          prompt={asking.prompt}
          onNo={asking.dismiss}
        />
      )}
      <Hero world={world} />
      {world.skills.length === 0 ? (
        <EmptyState
          action={
            <Link
              to="/skills"
              className="text-ink text-sm font-semibold underline underline-offset-4"
            >
              Add a skill
            </Link>
          }
        >
          No skills yet. Anything you practise can be a skill, from guitar to deadlifts to Spanish.
        </EmptyState>
      ) : world.entries.length === 0 ? (
        // Day one: one clear thing to do, and nothing competing with it.
        <>
          <FirstSession world={world} />
          <Today world={world} hidden={asking?.hiddenHabit} fresh />
        </>
      ) : (
        <>
          {/* Notices sit close together so today's list stays near the top of the screen. */}
          <div className="flex flex-col gap-3 empty:hidden">
            <LibraryNotice world={world} />
            <AutoBackupCard />
            <BackupNudge world={world} />
            <ReviewPrompt world={world} />
          </div>
          {world.settings.showSuggestions && <SuggestedDailies world={world} />}
          <Today world={world} hidden={asking?.hiddenHabit} />
          <CloseToLevelling world={world} />
          <RecentlyLevelled world={world} />
        </>
      )}
    </div>
  )
}

/** XP earned per day: entries plus quest and habit rewards. */
function xpByDay(world: World): Map<string, number> {
  const byDay = new Map<string, number>()
  const add = (day: string, xp: number) => byDay.set(day, (byDay.get(day) ?? 0) + xp)
  for (const e of world.entries) add(e.dayKey, world.progress.entryXp.get(e.id)?.total ?? 0)
  const quests = new Map(world.allQuests.map((q) => [q.id, q]))
  for (const c of world.completions) {
    const q = quests.get(c.questId)
    if (q && c.stepId === null && q.skillIds.length) add(c.dayKey, q.xpReward)
  }
  const habits = new Map(world.habits.map((h) => [h.id, h]))
  for (const c of world.checks) {
    const h = habits.get(c.habitId)
    if (h?.skillId) add(c.dayKey, h.xp)
  }
  return byDay
}

function Hero({ world }: { world: World }) {
  const { character, streak, gold, settings } = world
  const title = titleFor(settings.profile.titleId)
  const byDay = xpByDay(world)
  const days = dayRange(addDays(world.today, -13), world.today)
  const values = days.map((d) => Math.round(byDay.get(d) ?? 0))
  const week = values.slice(7).reduce((a, b) => a + b, 0)
  const lastWeek = values.slice(0, 7).reduce((a, b) => a + b, 0)
  const change = lastWeek > 0 ? Math.round(((week - lastWeek) / lastWeek) * 100) : null
  const max = Math.max(1, ...values)
  const pct = Math.round(character.progress * 100)
  const date = new Date(`${world.today}T12:00:00`).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <section aria-labelledby="character-heading" className="flex flex-col gap-6">
      <header className="flex items-center gap-3">
        <Avatar avatar={settings.profile.avatar} size={44} />
        <div className="min-w-0 flex-1">
          <h1 id="character-heading" className="font-display truncate text-xl font-bold">
            {settings.profile.name || 'Adventurer'}
          </h1>
          <p className="text-muted truncate text-sm">
            {[title, CLASSES[world.characterClass].name].filter(Boolean).join(' · ')}
          </p>
        </div>
        <p className="text-faint hidden text-sm sm:block">{date}</p>
      </header>

      <div>
        <p className="text-muted text-sm font-medium">Character level</p>
        <div className="flex items-end gap-4">
          <p className="font-num text-[5.5rem] leading-[0.85] tracking-tight">{character.level}</p>
          <div className="mb-1.5 flex-1">
            <p className="text-muted mb-1.5 text-xs">
              <span className="font-num text-ink text-sm">{pct}%</span> of the way to{' '}
              {character.level + 1}
            </p>
            <div
              role="progressbar"
              aria-label="Progress to next character level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="bg-raised h-1 overflow-hidden rounded-full"
            >
              <div
                className="bg-ink h-full rounded-full transition-[width] duration-700 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <dl className="divide-line grid grid-cols-3 divide-x">
        <div className="pr-4">
          <dt className="text-muted text-xs font-medium">Streak</dt>
          <dd className="mt-1 flex items-baseline gap-1">
            <span className={`font-num text-3xl ${streak.current ? 'text-flame' : ''}`}>
              {streak.current}
            </span>
            <span className="text-faint text-xs">{streak.current === 1 ? 'day' : 'days'}</span>
          </dd>
          <dd className="text-faint mt-0.5 flex items-center gap-1 text-xs">
            {streak.atRisk ? (
              <span className="text-flame">Log today to keep it</span>
            ) : streak.freezes > 0 ? (
              <>
                <SnowflakeIcon aria-hidden className="size-3.5" /> {streak.freezes}{' '}
                {streak.freezes === 1 ? 'freeze' : 'freezes'} saved
              </>
            ) : streak.current ? (
              'Done for today'
            ) : (
              'Rest days count too'
            )}
          </dd>
        </div>
        <div className="px-4">
          <dt className="text-muted text-xs font-medium">This week</dt>
          <dd className="mt-1 flex items-baseline gap-1">
            <span className="font-num text-3xl">{week.toLocaleString(LOCALE)}</span>
            <span className="text-faint text-xs">XP</span>
          </dd>
          <dd aria-hidden className="mt-1.5 flex h-5 items-end gap-[2px]">
            {values.slice(7).map((v, i) => (
              <div
                key={days[i + 7]}
                className={`flex-1 rounded-[2px] ${v ? 'bg-xp' : 'bg-raised'}`}
                style={{ height: v ? `${Math.max(15, (v / max) * 100)}%` : '2px' }}
              />
            ))}
          </dd>
          {change !== null && (
            <dd className="text-faint mt-1 text-xs">
              {change >= 0 ? '+' : '−'}
              {Math.abs(change)}% on last week
            </dd>
          )}
        </div>
        <div className="pl-4">
          <dt className="text-muted text-xs font-medium">Gold</dt>
          <dd className="mt-1">
            <Link to="/shop" className="font-num text-gold text-3xl hover:underline">
              {gold.balance.toLocaleString(LOCALE)}
            </Link>
          </dd>
          <dd className="text-faint mt-0.5 text-xs">Spend it in the shop</dd>
        </div>
      </dl>
    </section>
  )
}

function FirstSession({ world }: { world: World }) {
  const open = useUi((s) => s.openQuickLog)
  const first = [...world.skills].sort((a, b) => a.sortOrder - b.sortOrder)[0]
  return (
    <section
      aria-labelledby="first-heading"
      className="bg-surface flex flex-col items-start gap-4 rounded-[var(--radius-group)] p-5"
    >
      <div>
        <h2 id="first-heading" className="font-display text-2xl font-bold">
          Log your first session
        </h2>
        <p className="text-muted mt-1 max-w-sm text-sm">
          Anything you did today counts. It takes a few seconds, and the first log of the day earns
          a bonus.
        </p>
      </div>
      <Button variant="primary" onClick={() => open(first ? { skillId: first.id } : undefined)}>
        <PlusIcon aria-hidden weight="bold" className="size-4" />
        Log {first ? first.name : 'a session'}
      </Button>
    </section>
  )
}

function Today({
  world,
  hidden,
  fresh = false,
}: {
  world: World
  /** A habit the check-in card above stands in for today; it isn't listed here as well. */
  hidden?: string | null
  fresh?: boolean
}) {
  const quests = world.quests.filter((q) => {
    const s = world.questStates.get(q.id)!
    if (q.archived) return false
    if (q.kind === 'daily') return s.status !== 'expired'
    if (q.kind === 'weekly') return s.status === 'active'
    // One-offs and epics show up when they're due within three days.
    const left = daysLeft(q.deadline, world.today)
    return s.status === 'active' && left !== null && left <= 3
  })
  const habits = world.habits.filter(
    (h) => !h.archived && h.id !== hidden && world.habitStats.get(h.id)!.dueToday,
  )
  const doneCount =
    quests.filter((q) => world.questStates.get(q.id)!.status === 'done').length +
    habits.filter((h) => world.habitStats.get(h.id)!.doneToday).length
  const total = quests.length + habits.length

  return (
    <section aria-labelledby="today-heading">
      <SectionHeading
        id="today-heading"
        action={
          total > 0 && (
            <span className="text-faint text-xs">
              <span className="font-num text-ink text-sm">{doneCount}</span> of {total} done
            </span>
          )
        }
      >
        Today
      </SectionHeading>
      {total === 0 ? (
        <EmptyState>
          {fresh || !world.settings.showSuggestions
            ? 'Nothing planned yet. Add a'
            : 'Nothing planned. Take a suggestion above, or add a'}{' '}
          <Link to="/quests" className="text-ink underline underline-offset-4">
            quest
          </Link>{' '}
          or a{' '}
          <Link to="/habits" className="text-ink underline underline-offset-4">
            habit
          </Link>
          .
        </EmptyState>
      ) : (
        <Group>
          {quests.map((q) => (
            <li key={q.id}>
              <QuestCard world={world} quest={q} />
            </li>
          ))}
          {habits.map((h) => (
            <li key={h.id}>
              <HabitRow world={world} habit={h} compact />
            </li>
          ))}
        </Group>
      )}
      <div className="mt-2 flex gap-4 px-1 text-sm">
        <Link to="/quests" className="text-muted hover:text-ink transition-colors">
          All quests
        </Link>
        <Link to="/habits" className="text-muted hover:text-ink transition-colors">
          All habits
        </Link>
      </div>
    </section>
  )
}

function CloseToLevelling({ world }: { world: World }) {
  const close = world.skills
    .map((s) => ({ s, p: world.progress.skills.get(s.id)! }))
    .filter(({ p }) => !p.level.isMax && p.level.progress >= 0.6)
    .sort((a, b) => b.p.level.progress - a.p.level.progress)
    .slice(0, 3)
  if (!close.length) return null

  return (
    <section aria-labelledby="close-heading">
      <SectionHeading id="close-heading">Nearly there</SectionHeading>
      <Group>
        {close.map(({ s }) => (
          <li key={s.id}>
            <SkillRow world={world} skill={s} />
          </li>
        ))}
      </Group>
    </section>
  )
}

function RecentlyLevelled({ world }: { world: World }) {
  const since = addDays(world.today, -6)
  const latest = new Map<string, { level: number; dayKey: string; at: number }>()
  for (const l of world.progress.levelUps) {
    if (l.dayKey < since) continue
    const prev = latest.get(l.skillId)
    if (!prev || l.at >= prev.at) latest.set(l.skillId, l)
  }
  const list = [...latest]
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 4)
    .flatMap(([id, l]) => {
      const s = world.skills.find((x) => x.id === id)
      return s ? [{ s, ...l }] : []
    })
  if (!list.length) return null

  return (
    <section aria-labelledby="recent-heading">
      <SectionHeading id="recent-heading">Levelled up this week</SectionHeading>
      <Group>
        {list.map(({ s, level, dayKey }) => (
          <li key={s.id}>
            <Link
              to={`/skills/${s.id}`}
              className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3 text-sm transition-colors"
            >
              <SkillIcon icon={s.icon} color={s.color} />
              <span className="flex-1 truncate">
                <span className="font-semibold">{s.name}</span>
                <span className="text-muted"> reached level </span>
                <span className="font-num text-base">{level}</span>
              </span>
              <span className="text-faint text-xs">{formatDay(dayKey, world.today)}</span>
            </Link>
          </li>
        ))}
      </Group>
    </section>
  )
}

/** For the first two days of a week, a quiet pointer to last week's review. */
function ReviewPrompt({ world }: { world: World }) {
  const weekStart = startOfWeek(world.today, world.settings.weekStartsOn)
  if (daysBetween(weekStart, world.today) > 1) return null
  const last = lastWeekStart(world)
  if (!world.entries.some((e) => e.dayKey >= last && e.dayKey < weekStart)) return null
  return (
    <Link
      to={`/review/${last}`}
      className="bg-surface hover:bg-raised/60 flex items-center gap-3 rounded-[var(--radius-group)] px-4 py-3 text-sm transition-colors"
    >
      <CalendarCheckIcon aria-hidden weight="duotone" className="text-muted size-5" />
      <span className="flex-1 font-semibold">Your week in review</span>
      <span className="text-muted">Last week</span>
      <CaretRightIcon aria-hidden className="text-faint size-4" />
    </Link>
  )
}
