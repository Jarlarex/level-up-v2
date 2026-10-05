import { Coins, Flame } from 'lucide-react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { EmptyState, XpBar } from '../../components/ui'
import { avatarFor } from '../../content/avatars'
import { SkillCard } from '../skills/SkillsScreen'

export function HomeScreen() {
  const world = useWorld()
  if (!world) return null

  const { character, streak, gold, settings, skills, progress } = world
  const name = settings.profile.name || 'Adventurer'
  const top = [...skills]
    .sort(
      (a, b) =>
        (progress.skills.get(b.id)?.totalXp ?? 0) - (progress.skills.get(a.id)?.totalXp ?? 0),
    )
    .slice(0, 6)

  return (
    <div className="flex flex-col gap-6">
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
          <div>
            <p className="text-muted text-sm">Welcome back</p>
            <h1 id="character-heading" className="font-display text-2xl font-bold tracking-tight">
              {name}
            </h1>
          </div>
        </div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-faint text-xs font-medium tracking-wide uppercase">
              Character level
            </p>
            <p className="font-display text-4xl font-bold tabular-nums">{character.level}</p>
          </div>
          <dl className="flex gap-4 text-sm">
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
      </section>

      <section aria-labelledby="skills-heading">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="skills-heading" className="font-display text-lg font-semibold">
            Top skills
          </h2>
          {skills.length > top.length && (
            <Link to="/skills" className="text-accent text-sm font-medium">
              All {skills.length}
            </Link>
          )}
        </div>
        {skills.length === 0 ? (
          <EmptyState
            action={
              <Link to="/skills" className="text-accent text-sm font-semibold">
                Add a skill
              </Link>
            }
          >
            No skills yet. Anything you practise can be a skill, from guitar to deadlifts to
            Spanish.
          </EmptyState>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {top.map((s) => (
              <li key={s.id}>
                <SkillCard world={world} skill={s} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
