import { Coins, Flame } from 'lucide-react'
import { useWorld } from '../../app/useWorld'
import { rankForLevel } from '../../engine'

export function HomeScreen() {
  const world = useWorld()
  if (!world) return <p className="text-muted">Loading…</p>

  const { character, streak, gold, settings, skills, progress } = world
  const name = settings.profile.name || 'Adventurer'

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="character-heading"
        className="bg-surface border-line rounded-2xl border p-5"
      >
        <p className="text-muted text-sm">Welcome back</p>
        <h1 id="character-heading" className="font-display text-2xl font-bold tracking-tight">
          {name}
        </h1>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-faint text-xs font-medium tracking-wide uppercase">
              Character level
            </p>
            <p className="font-display text-4xl font-bold tabular-nums">{character.level}</p>
          </div>
          <dl className="flex gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <Flame aria-hidden className="text-flame size-4" />
              <dt className="sr-only">Streak</dt>
              <dd className="tabular-nums">
                {streak.current} {streak.current === 1 ? 'day' : 'days'}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <Coins aria-hidden className="text-gold size-4" />
              <dt className="sr-only">Gold</dt>
              <dd className="tabular-nums">{gold.balance}</dd>
            </div>
          </dl>
        </div>
        <div
          role="progressbar"
          aria-label="Progress to next character level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(character.progress * 100)}
          className="bg-raised mt-3 h-2 overflow-hidden rounded-full"
        >
          <div
            className="bg-accent h-full rounded-full transition-[width] duration-500"
            style={{ width: `${character.progress * 100}%` }}
          />
        </div>
      </section>

      <section aria-labelledby="skills-heading">
        <h2 id="skills-heading" className="font-display mb-3 text-lg font-semibold">
          Skills
        </h2>
        {skills.length === 0 ? (
          <p className="text-muted border-line rounded-2xl border border-dashed p-6 text-center text-sm">
            No skills yet. Anything you practise can be a skill, from guitar to deadlifts to
            Spanish.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {skills.map((s) => {
              const p = progress.skills.get(s.id)!
              return (
                <li key={s.id} className="bg-surface border-line rounded-xl border p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-muted text-sm tabular-nums">Lv {p.level.level}</span>
                  </div>
                  <p className="text-faint text-xs">{rankForLevel(p.level.level).name}</p>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
