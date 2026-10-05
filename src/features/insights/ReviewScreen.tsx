import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { Link, useNavigate, useParams } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { EmptyState, Group, SectionHeading, SkillIcon } from '../../components/ui'
import { lastWeekStart, reviewFor } from '../../data/insights'
import { addDays, describeMinutes, isDayKey, startOfWeek } from '../../engine'
import { formatHours } from '../../lib/format'
import { LOCALE } from '../../lib/locale'

const short = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })

/** The week in review: one week at a time, with what went well and what slipped. */
export function ReviewScreen() {
  const world = useWorld()
  const { week } = useParams()
  const navigate = useNavigate()
  if (!world) return null

  const wso = world.settings.weekStartsOn
  const weekStart = week && isDayKey(week) ? startOfWeek(week, wso) : lastWeekStart(world)
  const thisWeek = startOfWeek(world.today, wso)
  const r = reviewFor(world, weekStart)
  const skills = new Map(world.skills.map((s) => [s.id, s]))
  const top = r.topSkill ? skills.get(r.topSkill.id) : undefined
  const isCurrent = weekStart === thisWeek
  const go = (by: number) => navigate(`/review/${addDays(weekStart, by * 7)}`)

  const change =
    r.previous.xp > 0 ? Math.round(((r.summary.xp - r.previous.xp) / r.previous.xp) * 100) : null
  const headline =
    r.summary.entries === 0
      ? 'A quiet week. Rest is part of training too.'
      : change === null
        ? `${Math.round(r.summary.xp).toLocaleString(LOCALE)} XP across ${r.summary.activeDays} ${r.summary.activeDays === 1 ? 'day' : 'days'}.`
        : change >= 0
          ? `Up ${change}% on the week before.`
          : `${Math.abs(change)}% down on the week before. Some weeks are like that.`

  return (
    <div className="flex flex-col gap-7">
      <Link
        to="/insights"
        className="text-muted hover:text-ink -mb-3 flex w-fit items-center gap-1 text-sm"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Insights
      </Link>
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-muted text-sm">
            {short(r.weekStart)} – {short(r.weekEnd)}
            {isCurrent && ' · so far'}
          </p>
          <h1 className="font-display text-3xl font-bold">Week in review</h1>
          <p className="text-muted mt-1 max-w-md">{headline}</p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Previous week"
            onClick={() => go(-1)}
            className="bg-surface hover:bg-raised rounded-full p-2 transition-colors"
          >
            <CaretLeftIcon aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Next week"
            disabled={isCurrent}
            onClick={() => go(1)}
            className="bg-surface hover:bg-raised rounded-full p-2 transition-colors disabled:opacity-30"
          >
            <CaretRightIcon aria-hidden className="size-4" />
          </button>
        </div>
      </header>

      <dl className="divide-line grid grid-cols-2 gap-y-5 px-1 sm:grid-cols-4 sm:divide-x">
        {[
          ['XP', Math.round(r.summary.xp).toLocaleString(LOCALE)],
          ['Time', formatHours(r.summary.minutes)],
          ['Active days', `${r.summary.activeDays}/7`],
          ['Levels gained', String(r.levelsGained)],
        ].map(([label, value]) => (
          <div key={label} className="sm:px-4 sm:first:pl-0">
            <dt className="text-muted text-xs font-medium">{label}</dt>
            <dd className="font-num text-3xl">{value}</dd>
          </div>
        ))}
      </dl>

      {r.summary.entries === 0 ? (
        <EmptyState>Nothing was logged this week.</EmptyState>
      ) : (
        <section aria-labelledby="highlights-heading">
          <SectionHeading id="highlights-heading">Highlights</SectionHeading>
          <Group>
            {top && r.topSkill && (
              <li className="flex items-center gap-3 px-4 py-3 text-sm">
                <SkillIcon icon={top.icon} color={top.color} />
                <span className="flex-1">
                  Most work went into <strong className="font-semibold">{top.name}</strong>
                </span>
                <span className="text-muted">
                  {r.topSkill.minutes
                    ? describeMinutes(r.topSkill.minutes)
                    : `${Math.round(r.topSkill.xp)} XP`}
                </span>
              </li>
            )}
            {r.bestDay && (
              <li className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="flex-1">
                  Best day was{' '}
                  <strong className="font-semibold">
                    {new Date(`${r.bestDay.dayKey}T12:00:00`).toLocaleDateString(LOCALE, {
                      weekday: 'long',
                    })}
                  </strong>
                </span>
                <span className="font-num text-base">
                  {Math.round(r.bestDay.xp).toLocaleString(LOCALE)} XP
                </span>
              </li>
            )}
            <li className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className="flex-1">Quests completed</span>
              <span className="font-num text-base">{r.questsCompleted}</span>
            </li>
            {r.habitRate !== null && (
              <li className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="flex-1">Habits kept</span>
                <span className="font-num text-base">{Math.round(r.habitRate * 100)}%</span>
              </li>
            )}
          </Group>
        </section>
      )}

      {r.neglected.length > 0 && (
        <section aria-labelledby="neglected-heading">
          <SectionHeading id="neglected-heading">Waiting for you</SectionHeading>
          <p className="text-muted mb-2 px-1 text-sm">
            Untouched for two weeks or more. A short session brings them back, with a comeback bonus
            where it’s on.
          </p>
          <Group>
            {r.neglected.flatMap((id) => {
              const s = skills.get(id)
              if (!s) return []
              const last = world.progress.skills.get(id)?.lastActiveDay
              return [
                <li key={id}>
                  <Link
                    to={`/skills/${id}`}
                    className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3 text-sm transition-colors"
                  >
                    <SkillIcon icon={s.icon} color={s.color} />
                    <span className="flex-1 font-semibold">{s.name}</span>
                    <span className="text-faint text-xs">
                      {last ? `Last on ${short(last)}` : 'Not started'}
                    </span>
                  </Link>
                </li>,
              ]
            })}
          </Group>
        </section>
      )}
    </div>
  )
}
