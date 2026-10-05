import { ArrowRight, Coins, Flame, Snowflake } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { EmptyState, SkillIcon, XpBar } from '../../components/ui'
import { avatarFor } from '../../content/avatars'
import { CLASSES } from '../../content/classes'
import { daysLeft } from '../../data/quests'
import { titleFor } from '../../data/shop'
import type { World } from '../../data/world'
import { addDays, dayRange, rankForLevel } from '../../engine'
import { formatDay } from '../../lib/format'
import { HabitRow } from '../habits/HabitRow'
import { QuestCard } from '../quests/QuestCard'
import { SuggestedDailies } from '../quests/SuggestedDailies'

export function HomeScreen() {
  const world = useWorld()
  if (!world) return null

  return (
    <div className="flex flex-col gap-6">
      <CharacterCard world={world} />
      {world.skills.length === 0 ? (
        <EmptyState
          action={
            <Link to="/skills" className="text-accent text-sm font-semibold">
              Add a skill
            </Link>
          }
        >
          No skills yet. Anything you practise can be a skill, from guitar to deadlifts to Spanish.
        </EmptyState>
      ) : (
        <>
          <Today world={world} />
          <div className="grid gap-6 md:grid-cols-2">
            <CloseToLevelling world={world} />
            <RecentlyLevelled world={world} />
          </div>
        </>
      )}
    </div>
  )
}

function Section({
  title,
  link,
  children,
}: {
  title: string
  link?: { to: string; label: string }
  children: ReactNode
}) {
  const id = `home-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id={id} className="font-display text-lg font-semibold">
          {title}
        </h2>
        {link && (
          <Link to={link.to} className="text-accent flex items-center gap-1 text-sm font-medium">
            {link.label} <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function CharacterCard({ world }: { world: World }) {
  const { character, streak, gold, settings } = world
  return (
    <section
      aria-labelledby="character-heading"
      className="bg-surface border-line rounded-2xl border p-5"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="bg-raised flex size-12 items-center justify-center rounded-2xl text-2xl"
        >
          {avatarFor(settings.profile.avatar).emoji}
        </span>
        <div className="min-w-0">
          <h1
            id="character-heading"
            className="font-display truncate text-2xl font-bold tracking-tight"
          >
            {settings.profile.name || 'Adventurer'}
          </h1>
          <p className="text-muted truncate text-sm">
            {[titleFor(settings.profile.titleId), CLASSES[world.characterClass].name]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-faint text-xs font-medium tracking-wide uppercase">Character level</p>
          <p className="font-display text-4xl font-bold tabular-nums">{character.level}</p>
        </div>
        <dl className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-sm">
          <div className="flex items-center gap-1.5">
            <Flame
              aria-hidden
              className={`size-4 ${streak.current ? 'text-flame' : 'text-faint'}`}
            />
            <dt className="sr-only">Streak</dt>
            <dd className="tabular-nums">
              {streak.current} {streak.current === 1 ? 'day' : 'days'}
              {streak.atRisk && <span className="text-flame ml-1 text-xs">· log today</span>}
            </dd>
          </div>
          {streak.freezes > 0 && (
            <div className="flex items-center gap-1.5" title="Streak freezes cover a missed day">
              <Snowflake aria-hidden className="size-4 text-sky-400" />
              <dt className="sr-only">Streak freezes</dt>
              <dd className="tabular-nums">{streak.freezes}</dd>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Coins aria-hidden className="text-gold size-4" />
            <dt className="sr-only">Gold</dt>
            <dd className="tabular-nums">{gold.balance}</dd>
          </div>
        </dl>
      </div>
      <XpBar
        progress={character.progress}
        label="Progress to next character level"
        tone="accent"
        className="mt-3"
      />
      <Sparkline world={world} />
    </section>
  )
}

/** XP earned per day over the last two weeks, entries plus quest and habit rewards. */
function Sparkline({ world }: { world: World }) {
  const days = dayRange(addDays(world.today, -13), world.today)
  const byDay = new Map<string, number>()
  const add = (day: string, xp: number) => byDay.set(day, (byDay.get(day) ?? 0) + xp)
  for (const e of world.entries) add(e.dayKey, world.progress.entryXp.get(e.id)?.total ?? 0)
  for (const c of world.completions) {
    const q = world.allQuests.find((x) => x.id === c.questId)
    if (q && c.stepId === null && q.skillIds.length) add(c.dayKey, q.xpReward)
  }
  for (const c of world.checks) {
    const h = world.habits.find((x) => x.id === c.habitId)
    if (h?.skillId) add(c.dayKey, h.xp)
  }
  const values = days.map((d) => Math.round(byDay.get(d) ?? 0))
  const max = Math.max(1, ...values)
  const week = values.slice(7).reduce((a, b) => a + b, 0)
  const lastWeek = values.slice(0, 7).reduce((a, b) => a + b, 0)

  return (
    <div className="mt-4 flex items-end gap-4">
      <div aria-hidden className="flex h-10 flex-1 items-end gap-[3px]">
        {values.map((v, i) => (
          <div
            key={days[i]}
            title={`${days[i]}: ${v} XP`}
            className={`flex-1 rounded-sm ${v ? 'bg-accent' : 'bg-raised'}`}
            style={{
              height: v ? `${Math.max(10, (v / max) * 100)}%` : '3px',
              opacity: i < 7 ? 0.5 : 1,
            }}
          />
        ))}
      </div>
      <p className="text-right text-xs">
        <span className="font-display block text-lg font-semibold tabular-nums">
          {week.toLocaleString()}
        </span>
        <span className="text-faint">
          XP this week
          {lastWeek > 0 &&
            ` · ${week >= lastWeek ? '+' : ''}${Math.round(((week - lastWeek) / lastWeek) * 100)}%`}
        </span>
      </p>
    </div>
  )
}

function Today({ world }: { world: World }) {
  const quests = world.quests.filter((q) => {
    const s = world.questStates.get(q.id)!
    if (q.archived) return false
    if (q.kind === 'daily') return s.status !== 'expired'
    if (q.kind === 'weekly') return s.status === 'active'
    // One-offs and epics show up when they're due within three days.
    const left = daysLeft(q.deadline, world.today)
    return s.status === 'active' && left !== null && left <= 3
  })
  const habits = world.habits.filter((h) => !h.archived && world.habitStats.get(h.id)!.dueToday)
  const doneCount =
    quests.filter((q) => world.questStates.get(q.id)!.status === 'done').length +
    habits.filter((h) => world.habitStats.get(h.id)!.doneToday).length
  const total = quests.length + habits.length

  return (
    <div className="flex flex-col gap-4">
      <SuggestedDailies world={world} />
      <Section
        title={total ? `Today · ${doneCount}/${total}` : 'Today'}
        link={{ to: '/quests', label: 'Quests' }}
      >
        {total === 0 ? (
          <EmptyState>
            Nothing on for today. Accept a suggestion above, or add a quest or habit.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-2">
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
          </ul>
        )}
        <Link to="/habits" className="text-muted hover:text-ink mt-2 inline-block text-sm">
          Manage habits
        </Link>
      </Section>
    </div>
  )
}

function CloseToLevelling({ world }: { world: World }) {
  const close = world.skills
    .map((s) => ({ s, p: world.progress.skills.get(s.id)! }))
    .filter(({ p }) => !p.level.isMax && p.level.progress >= 0.6)
    .sort((a, b) => b.p.level.progress - a.p.level.progress)
    .slice(0, 3)

  return (
    <Section title="Close to levelling">
      {close.length === 0 ? (
        <p className="text-muted text-sm">No skill is within reach of its next level yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {close.map(({ s, p }) => (
            <li key={s.id}>
              <Link
                to={`/skills/${s.id}`}
                className="bg-surface border-line hover:border-faint flex items-center gap-3 rounded-xl border p-3"
              >
                <SkillIcon icon={s.icon} color={s.color} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex justify-between text-sm">
                    <span className="truncate font-medium">{s.name}</span>
                    <span className="text-muted tabular-nums">
                      {Math.ceil(p.level.xpForLevel - p.level.xpIntoLevel)} XP to{' '}
                      {p.level.level + 1}
                    </span>
                  </p>
                  <XpBar
                    progress={p.level.progress}
                    label={`${s.name} progress`}
                    className="mt-1.5 h-1.5"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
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

  return (
    <Section title="Recently levelled">
      {list.length === 0 ? (
        <p className="text-muted text-sm">No level-ups this week yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map(({ s, level, dayKey }) => (
            <li key={s.id}>
              <Link
                to={`/skills/${s.id}`}
                className="bg-surface border-line hover:border-faint flex items-center gap-3 rounded-xl border p-3"
              >
                <SkillIcon icon={s.icon} color={s.color} size="sm" />
                <span className="flex-1 truncate text-sm font-medium">{s.name}</span>
                <span className="text-faint text-xs">{formatDay(dayKey, world.today)}</span>
                <span className="font-display text-sm font-semibold tabular-nums">
                  Lv {level}
                  <span className="text-faint ml-1 text-xs font-normal">
                    {rankForLevel(level).name}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
