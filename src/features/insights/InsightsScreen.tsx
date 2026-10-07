import {
  CaretRightIcon,
  NotebookIcon,
  TreeStructureIcon,
  CalendarCheckIcon,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { BarList, ChartCard, Columns } from '../../components/charts'
import { EmptyState, Group, SectionHeading, Segmented, SkillIcon } from '../../components/ui'
import { activities, lastWeekStart } from '../../data/insights'
import type { World } from '../../data/world'
import {
  addDays,
  describeMinutes,
  heatmapWeeks,
  hourTotals,
  intensityLevel,
  intensityThresholds,
  periodSummary,
  startOfWeek,
  totalsBy,
  totalsByDay,
  weekdayTotals,
  type Activity,
} from '../../engine'
import { HEAT_STEPS } from '../../lib/charts'
import { formatHours } from '../../lib/format'
import { LOCALE } from '../../lib/locale'

type Range = '30' | '90' | '365' | 'all'

const RANGE_LABEL: Record<Range, string> = {
  '30': 'the last 30 days',
  '90': 'the last 90 days',
  '365': 'the last year',
  all: 'all time',
}

const longDate = (
  d: string,
  opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' },
) => new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, opts)

export function InsightsScreen() {
  const world = useWorld()
  const [range, setRange] = useState<Range>('90')
  if (!world) return null

  const all = activities(world)
  const from = range === 'all' ? '0000-01-01' : addDays(world.today, -(Number(range) - 1))
  const acts = all.filter((a) => a.dayKey >= from)

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-bold">Insights</h1>
        <p className="text-muted mt-0.5 text-sm">
          What the log says about how you’ve been spending your time.
        </p>
      </header>

      <Group>
        <NavRow
          to="/review"
          icon={<CalendarCheckIcon aria-hidden weight="duotone" className="size-5" />}
          label="Weekly review"
          detail={`Week of ${longDate(lastWeekStart(world), { day: 'numeric', month: 'short' })}`}
        />
        <NavRow
          to="/journal"
          icon={<NotebookIcon aria-hidden weight="duotone" className="size-5" />}
          label="Journal"
          detail="Day by day"
        />
        <NavRow
          to="/tree"
          icon={<TreeStructureIcon aria-hidden weight="duotone" className="size-5" />}
          label="Skill tree"
          detail={`${world.skills.length} skills`}
        />
      </Group>

      {all.length === 0 ? (
        <EmptyState>
          Log a few sessions and this page fills in: when you train, what you train, and how it’s
          trending.
        </EmptyState>
      ) : (
        <>
          <ThisWeek world={world} acts={all} />
          <YearHeatmap world={world} acts={all} />
          <div className="flex flex-col gap-3">
            <Segmented
              label="Time range"
              value={range}
              onChange={setRange}
              options={[
                { value: '30', label: '30 days' },
                { value: '90', label: '90 days' },
                { value: '365', label: 'Year' },
                { value: 'all', label: 'All' },
              ]}
            />
            {acts.length === 0 ? (
              <EmptyState>Nothing logged in {RANGE_LABEL[range]}.</EmptyState>
            ) : (
              <>
                <ByCategory world={world} acts={acts} range={range} />
                <TopSkills world={world} acts={acts} range={range} />
                <Weekdays world={world} acts={acts} range={range} />
                <Hours acts={acts} range={range} />
              </>
            )}
          </div>
          <Streaks world={world} />
          <LevelTimeline world={world} />
        </>
      )}
    </div>
  )
}

function NavRow({
  to,
  icon,
  label,
  detail,
}: {
  to: string
  icon: ReactNode
  label: string
  detail: string
}) {
  return (
    <li>
      <Link
        to={to}
        className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
      >
        <span className="text-muted">{icon}</span>
        <span className="flex-1 font-semibold">{label}</span>
        <span className="text-faint text-sm">{detail}</span>
        <CaretRightIcon aria-hidden className="text-faint size-4" />
      </Link>
    </li>
  )
}

function Delta({ now, before, unit }: { now: number; before: number; unit: string }) {
  if (before === 0)
    return <span className="text-faint text-xs">{now ? 'Nothing the week before' : '–'}</span>
  const diff = now - before
  const pct = Math.round((diff / before) * 100)
  if (Math.round(diff) === 0) return <span className="text-faint text-xs">Same as last week</span>
  return (
    <span className={`text-xs ${diff >= 0 ? 'text-xp' : 'text-muted'}`}>
      {diff >= 0 ? '+' : '−'}
      {Math.abs(pct)}% ({diff >= 0 ? '+' : '−'}
      {unit === 'min'
        ? describeMinutes(Math.abs(diff))
        : `${Math.abs(Math.round(diff)).toLocaleString(LOCALE)} ${unit}`}
      )
    </span>
  )
}

function ThisWeek({ world, acts }: { world: World; acts: Activity[] }) {
  const start = startOfWeek(world.today, world.settings.weekStartsOn)
  const now = periodSummary(acts, start, world.today)
  // Compare like with like: the same number of days into last week.
  const elapsed = Math.round((Date.parse(world.today) - Date.parse(start)) / 86_400_000)
  const before = periodSummary(acts, addDays(start, -7), addDays(start, -7 + elapsed))
  const figures = [
    {
      label: 'XP',
      value: Math.round(now.xp).toLocaleString(LOCALE),
      d: <Delta now={now.xp} before={before.xp} unit="XP" />,
    },
    {
      label: 'Time',
      value: formatHours(now.minutes),
      d: <Delta now={now.minutes} before={before.minutes} unit="min" />,
    },
    {
      label: 'Active days',
      value: String(now.activeDays),
      d: <Delta now={now.activeDays} before={before.activeDays} unit="days" />,
    },
  ]
  return (
    <section aria-labelledby="week-heading">
      <SectionHeading id="week-heading">
        This week so far, against the same days last week
      </SectionHeading>
      <dl className="divide-line grid grid-cols-3 divide-x px-1">
        {figures.map((f) => (
          <div key={f.label} className="px-3 first:pl-0 last:pr-0">
            <dt className="text-muted text-xs font-medium">{f.label}</dt>
            <dd className="font-num mt-0.5 text-3xl">{f.value}</dd>
            <dd>{f.d}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function YearHeatmap({ world, acts }: { world: World; acts: Activity[] }) {
  const weeks = heatmapWeeks(world.today, 53, world.settings.weekStartsOn)
  const byDay = totalsByDay(acts)
  const thresholds = intensityThresholds([...byDay.values()].map((t) => t.xp))
  const [active, setActive] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // Start scrolled to today on narrow screens.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const yearDays = weeks.flat().filter((d) => d <= world.today)
  const activeDays = yearDays.filter((d) => byDay.has(d)).length
  const t = active ? byDay.get(active) : undefined
  const readout = active
    ? `${longDate(active, { weekday: 'long', day: 'numeric', month: 'long' })}: ${t ? `${Math.round(t.xp)} XP · ${describeMinutes(t.minutes)}` : 'nothing logged'}`
    : `${activeDays} active ${activeDays === 1 ? 'day' : 'days'} in the last year`

  const months = weeks.map((w, i) => {
    const first = w[0]!
    const prev = weeks[i - 1]?.[0]
    // A label in the last two columns would overflow the grid and force a scrollbar.
    if (i > weeks.length - 3) return ''
    return !prev || first.slice(5, 7) !== prev.slice(5, 7)
      ? longDate(first, { month: 'short' })
      : ''
  })

  const monthRows = new Map<string, { xp: number; minutes: number; days: number }>()
  for (const [d, v] of byDay) {
    if (d < weeks[0]![0]!) continue
    const m = d.slice(0, 7)
    const row = monthRows.get(m) ?? { xp: 0, minutes: 0, days: 0 }
    row.xp += v.xp
    row.minutes += v.minutes
    row.days++
    monthRows.set(m, row)
  }

  return (
    <ChartCard
      id="heatmap-heading"
      title="The year"
      readout={readout}
      table={{
        columns: ['Month', 'Active days', 'Time', 'XP'],
        rows: [...monthRows]
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([m, r]) => [
            longDate(`${m}-15`, { month: 'long', year: 'numeric' }),
            r.days,
            formatHours(r.minutes),
            Math.round(r.xp).toLocaleString(LOCALE),
          ]),
      }}
    >
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label="Activity over the last year (scrolls sideways)"
        className="-mx-1 overflow-x-auto px-1 pb-1"
      >
        {/* One grid for labels and cells, so they line up and stretch to the card. */}
        <div
          className="grid min-w-[calc(53*8px+52*2px)] gap-[2px]"
          style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(8px, 1fr))` }}
          onMouseLeave={() => setActive(null)}
        >
          {months.map((m, i) => (
            <span
              key={`m${i}`}
              aria-hidden
              className="text-faint overflow-visible text-[10px] leading-4 whitespace-nowrap"
            >
              {m}
            </span>
          ))}
          {weeks.map((w) => (
            <div key={w[0]} className="flex flex-col gap-[2px]">
              {w.map((d) => {
                const future = d > world.today
                const level = intensityLevel(byDay.get(d)?.xp ?? 0, thresholds)
                return (
                  <span
                    key={d}
                    onMouseEnter={() => !future && setActive(d)}
                    className={`aspect-square w-full rounded-[2px] ${active === d ? 'ring-ink ring-1' : ''}`}
                    style={{ backgroundColor: future ? 'transparent' : HEAT_STEPS[level] }}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div
        aria-hidden
        className="text-faint mt-3 flex items-center justify-end gap-1.5 text-[11px]"
      >
        Less
        {HEAT_STEPS.map((c) => (
          <span key={c} className="size-[11px] rounded-[2px]" style={{ backgroundColor: c }} />
        ))}
        More
      </div>
    </ChartCard>
  )
}

function ByCategory({ world, acts, range }: { world: World; acts: Activity[]; range: Range }) {
  const skillCat = new Map(world.skills.map((s) => [s.id, s.categoryId]))
  const totals = totalsBy(acts, (a) => skillCat.get(a.skillId) ?? 'none')
  // XP, not time: it's the one measure that works for time, amount and session tracking alike.
  const sum = [...totals.values()].reduce((s, t) => s + t.xp, 0)
  const rows = [...totals]
    .map(([id, t]) => ({
      key: id,
      label: world.categories.find((c) => c.id === id)?.name ?? 'Other',
      value: t.xp,
      display: `${Math.round((t.xp / sum) * 100)}%`,
      minutes: t.minutes,
    }))
    .sort((a, b) => b.value - a.value)
  const [active, setActive] = useState<string | null>(null)
  const hit = rows.find((r) => r.key === active)

  return (
    <ChartCard
      id="category-heading"
      title="Where your XP came from"
      readout={
        hit
          ? `${hit.label}: ${Math.round(hit.value).toLocaleString(LOCALE)} XP${hit.minutes ? `, ${describeMinutes(hit.minutes)}` : ''}`
          : `By category, across ${RANGE_LABEL[range]}`
      }
      table={{
        columns: ['Category', 'Share', 'Time', 'XP'],
        rows: rows.map((r) => [
          r.label,
          r.display,
          r.minutes ? formatHours(r.minutes) : '–',
          Math.round(r.value).toLocaleString(LOCALE),
        ]),
      }}
    >
      <BarList rows={rows} onActive={setActive} />
    </ChartCard>
  )
}

function TopSkills({ world, acts, range }: { world: World; acts: Activity[]; range: Range }) {
  const totals = totalsBy(acts, (a) => a.skillId)
  const rows = [...totals]
    .flatMap(([id, t]) => {
      const s = world.skills.find((x) => x.id === id)
      return s
        ? [
            {
              key: id,
              label: s.name,
              marker: s.color,
              value: t.xp,
              display: Math.round(t.xp).toLocaleString(LOCALE),
              minutes: t.minutes,
              entries: t.entries,
            },
          ]
        : []
    })
    .sort((a, b) => b.value - a.value)
  const shown = rows.slice(0, 6)
  const [active, setActive] = useState<string | null>(null)
  const hit = rows.find((r) => r.key === active)

  return (
    <ChartCard
      id="skills-heading"
      title="Top skills by XP"
      readout={
        hit
          ? `${hit.label}: ${hit.entries} ${hit.entries === 1 ? 'entry' : 'entries'}, ${describeMinutes(hit.minutes)}`
          : `${rows.length} ${rows.length === 1 ? 'skill' : 'skills'} practised in ${RANGE_LABEL[range]}`
      }
      table={{
        columns: ['Skill', 'Entries', 'Time', 'XP'],
        rows: rows.map((r) => [r.label, r.entries, formatHours(r.minutes), r.display]),
      }}
    >
      <BarList rows={shown} onActive={setActive} />
    </ChartCard>
  )
}

function Weekdays({ world, acts, range }: { world: World; acts: Activity[]; range: Range }) {
  const wso = world.settings.weekStartsOn
  const totals = weekdayTotals(acts, wso)
  const names = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2026, 2, 1 + ((i + wso) % 7))).toLocaleDateString(LOCALE, {
      weekday: 'short',
      timeZone: 'UTC',
    }),
  )
  const [active, setActive] = useState<number | null>(null)
  const best = totals.reduce((b, t, i) => (t.xp > totals[b]!.xp ? i : b), 0)
  const line = (i: number) =>
    `${names[i]}: ${Math.round(totals[i]!.xp).toLocaleString(LOCALE)} XP over ${totals[i]!.entries} ${totals[i]!.entries === 1 ? 'entry' : 'entries'}`

  return (
    <ChartCard
      id="weekday-heading"
      title="Best days of the week"
      readout={
        active !== null
          ? line(active)
          : `${names[best]} is your strongest day in ${RANGE_LABEL[range]}`
      }
      table={{
        columns: ['Day', 'Entries', 'XP'],
        rows: totals.map((t, i) => [names[i]!, t.entries, Math.round(t.xp).toLocaleString(LOCALE)]),
      }}
    >
      <Columns
        values={totals.map((t) => t.xp)}
        labels={names}
        describe={line}
        onActive={setActive}
      />
    </ChartCard>
  )
}

function Hours({ acts, range }: { acts: Activity[]; range: Range }) {
  const totals = hourTotals(acts)
  const labels = totals.map((_, h) => String(h).padStart(2, '0'))
  const [active, setActive] = useState<number | null>(null)
  const peak = totals.reduce((b, t, i) => (t.entries > totals[b]!.entries ? i : b), 0)
  const line = (h: number) =>
    `${labels[h]}:00–${labels[h]}:59: ${totals[h]!.entries} ${totals[h]!.entries === 1 ? 'entry' : 'entries'}`

  return (
    <ChartCard
      id="hours-heading"
      title="Time of day"
      readout={
        active !== null
          ? line(active)
          : `Most often around ${labels[peak]}:00 in ${RANGE_LABEL[range]}`
      }
      table={{
        columns: ['Hour', 'Entries', 'XP'],
        rows: totals.flatMap((t, h) =>
          t.entries
            ? [[`${labels[h]}:00`, t.entries, Math.round(t.xp).toLocaleString(LOCALE)]]
            : [],
        ),
      }}
    >
      <Columns
        values={totals.map((t) => t.entries)}
        labels={labels}
        tickEvery={6}
        describe={line}
        onActive={setActive}
        height={96}
      />
    </ChartCard>
  )
}

function Streaks({ world }: { world: World }) {
  const past = world.streak.history
  const runs = [
    ...past.map((r) => ({ ...r, current: false })),
    ...(world.streak.current > 0
      ? [{ start: '', end: world.today, length: world.streak.current, current: true }]
      : []),
  ]
    .sort((a, b) => b.end.localeCompare(a.end))
    .slice(0, 8)
  if (!runs.length) return null
  const max = Math.max(...runs.map((r) => r.length))

  return (
    <ChartCard
      id="streaks-heading"
      title="Streaks"
      readout={`Longest ${world.streak.longest} ${world.streak.longest === 1 ? 'day' : 'days'} · current ${world.streak.current}`}
    >
      <ol className="flex flex-col gap-2">
        {runs.map((r, i) => (
          <li key={i} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-sm">
            <span className="text-muted truncate text-xs">
              {r.current ? 'Now' : `Ended ${longDate(r.end, { day: 'numeric', month: 'short' })}`}
            </span>
            <span className="bg-raised h-1.5 overflow-hidden rounded-[3px]">
              <span
                className="block h-full rounded-[3px]"
                style={{
                  width: `${(r.length / max) * 100}%`,
                  backgroundColor:
                    r.length === world.streak.longest
                      ? 'var(--ember)'
                      : 'color-mix(in srgb, var(--ember) 45%, var(--surface))',
                }}
              />
            </span>
            <span className="font-num text-right text-base">{r.length}</span>
          </li>
        ))}
      </ol>
    </ChartCard>
  )
}

const RECENT_LEVEL_UPS = 8

function LevelTimeline({ world }: { world: World }) {
  const [all, setAll] = useState(false)
  const skills = new Map(world.skills.map((s) => [s.id, s]))
  // Latest level per skill per day, newest first.
  const seen = new Set<string>()
  const every = [...world.progress.levelUps]
    .sort((a, b) => b.at - a.at)
    .filter((l) => {
      const k = `${l.skillId}|${l.dayKey}`
      if (seen.has(k) || !skills.has(l.skillId)) return false
      seen.add(k)
      return true
    })
  if (!every.length) return null
  const items = all ? every : every.slice(0, RECENT_LEVEL_UPS)
  const byMonth = new Map<string, typeof items>()
  for (const l of items) {
    const m = l.dayKey.slice(0, 7)
    if (!byMonth.has(m)) byMonth.set(m, [])
    byMonth.get(m)!.push(l)
  }

  return (
    <section aria-labelledby="timeline-heading">
      <SectionHeading
        id="timeline-heading"
        action={
          every.length > RECENT_LEVEL_UPS && (
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              className="text-muted hover:text-ink text-xs font-medium transition-colors"
            >
              {all ? 'Show recent' : `Show all ${every.length}`}
            </button>
          )
        }
      >
        Level-ups
      </SectionHeading>
      <div className="flex flex-col gap-4">
        {[...byMonth].map(([m, list]) => (
          <div key={m}>
            <p className="text-faint mb-1.5 px-1 text-xs">
              {longDate(`${m}-15`, { month: 'long', year: 'numeric' })}
            </p>
            <Group>
              {list.map((l) => {
                const s = skills.get(l.skillId)!
                return (
                  <li
                    key={`${l.skillId}${l.dayKey}`}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm"
                  >
                    <SkillIcon icon={s.icon} color={s.color} size="sm" />
                    <span className="flex-1 truncate">{s.name}</span>
                    <span className="text-faint text-xs">
                      {longDate(l.dayKey, { day: 'numeric', month: 'short' })}
                    </span>
                    <span className="font-num w-8 text-right text-base">{l.level}</span>
                  </li>
                )
              })}
            </Group>
          </div>
        ))}
      </div>
    </section>
  )
}
