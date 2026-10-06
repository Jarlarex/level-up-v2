import { ArrowLeftIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { RANKS, levelUpGold, totalXpForLevel, xpToNext } from '../../engine'
import { LOCALE } from '../../lib/locale'

const pct = (n: number) => `${Math.round(n * 100)}%`

/** The rules, in plain words, with numbers read from the live config so they're never stale. */
export function HowXpWorks() {
  const world = useWorld()
  const navigate = useNavigate()
  if (!world) return null
  const c = world.config
  const rows = [1, 2, 5, 10, 20, 30, 50, 70, 90, 99]

  return (
    <article className="flex max-w-prose flex-col gap-7">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="text-muted hover:text-ink -mb-3 flex w-fit items-center gap-1 text-sm"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Back
      </button>
      <header>
        <h1 className="font-display text-3xl font-bold">How XP works</h1>
        <p className="text-muted mt-1">
          Every number here comes from the rules the app is using right now.
        </p>
      </header>

      <Part title="What an entry is worth">
        <ul className="text-muted list-disc space-y-1 pl-5">
          <li>
            Time: <B>{c.timeRate} XP</B> a minute. Gaming earns half that.
          </li>
          <li>Amount: each skill sets its own rate, like 20 XP per km or 3 XP per page.</li>
          <li>
            Session: a flat <B>{c.sessionXp} XP</B>, unless the skill says otherwise.
          </li>
          <li>Time and amount: both, added together.</li>
        </ul>
      </Part>

      <Part title="Then the bonuses, in this order">
        <ol className="text-muted list-decimal space-y-1 pl-5">
          <li>
            Difficulty: easy ×{c.difficulty.easy}, normal ×{c.difficulty.normal}, hard ×
            {c.difficulty.hard}, brutal ×{c.difficulty.brutal}.
          </li>
          <li>
            Streak: +{pct(c.streakBonusPerDay)} for each day in a row in that skill, up to +
            {pct(c.streakBonusCap)}.
          </li>
          <li>
            First of the day: +{pct(c.firstOfDayBonus)} for your first entry in a skill each day.
          </li>
          <li>
            Personal best: +{pct(c.personalBestBonus)} when you beat your longest session or biggest
            amount.
          </li>
          <li>
            Comeback: +{pct(c.rustBonus)} on your first session after {c.rustIdleDays} days away.
          </li>
          <li>Prestige: +{pct(c.prestigeBonusPerStar)} for every prestige star.</li>
          <li>
            Long days: after {c.diminishingThresholds[0] / 60} hours in one skill in a day, XP is ×
            {c.diminishingFactors[0]}; after {c.diminishingThresholds[1] / 60} hours, ×
            {c.diminishingFactors[1]}.
          </li>
        </ol>
        <p className="text-muted mt-2">
          The Quick Log shows each step before you save. Backdated entries (up to{' '}
          {c.maxBackdateDays} days) don’t get the streak or first-of-the-day bonus. Every skill
          keeps its own XP and time, sub-skills included; only its category adds them up.
        </p>
      </Part>

      <Part title="Levels">
        <p className="text-muted mb-3">
          Each level needs a little more than the last: {c.levelCurve.scale} × level
          <sup>{c.levelCurve.exponent}</sup> + {c.levelCurve.base}. Level 99 is a multi-year goal.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-faint text-left text-xs">
              <th scope="col" className="py-1 font-medium">
                Level
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                To next
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Total XP
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Hours at {c.timeRate} XP/min
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Gold for it
              </th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {rows.map((l) => (
              <tr key={l}>
                <td className="font-num py-1.5 text-base">{l}</td>
                <td className="font-num py-1.5 text-right text-base">
                  {l < 99 ? xpToNext(l, c.levelCurve).toLocaleString(LOCALE) : '–'}
                </td>
                <td className="font-num py-1.5 text-right text-base">
                  {totalXpForLevel(l, c.levelCurve).toLocaleString(LOCALE)}
                </td>
                <td className="font-num py-1.5 text-right text-base">
                  {Math.round(totalXpForLevel(l, c.levelCurve) / c.timeRate / 60)}
                </td>
                <td className="font-num text-gold py-1.5 text-right text-base">
                  {l > 1 ? levelUpGold(l) : '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-muted mt-3">
          Ranks: {RANKS.map((r) => `${r.name} (${r.minLevel})`).join(', ')}.
        </p>
      </Part>

      <Part title="Gold, character and prestige">
        <p className="text-muted">
          Gold comes from levelling up, quests and achievements, and you spend it on rewards you set
          yourself. Your character level grows with every level in every skill. At 99 a skill can
          prestige: it starts again at 1 with a star and a permanent XP bonus, and your character
          level never goes down.
        </p>
      </Part>

      <Part title="Nothing is lost">
        <p className="text-muted">
          Everything is worked out from your log. Edit or delete an old entry and the app re-prices
          what came after it. If that takes a level back, it tells you. Achievements stay once
          earned.
        </p>
      </Part>
    </article>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display mb-2 text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}

function B({ children }: { children: ReactNode }) {
  return <strong className="text-ink font-semibold">{children}</strong>
}
