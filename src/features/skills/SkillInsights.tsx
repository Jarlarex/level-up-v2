import { useState } from 'react'
import { BarList, ChartCard, Columns, Series } from '../../components/charts'
import { inputClass } from '../../components/ui'
import { addDays, startOfWeek, type DayKey } from '../../engine'
import { LOCALE, fmt } from '../../skills/helpers'
import type { ChartDef, LoggedEntry, SkillContext, SkillDefinition } from '../../skills/types'

const WEEKS = 12

const shortDate = (d: DayKey) =>
  new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })

const safe = <T,>(f: () => T, fallback: T): T => {
  try {
    return f()
  } catch {
    return fallback
  }
}

/**
 * Everything on a skill's page that its definition describes: headline stats, records, charts
 * and milestones. No skill has its own screen; this renders them all.
 */
export function SkillInsights({
  part,
  def,
  ctx,
  history,
  weekStartsOn,
}: {
  /** The overview tab shows stats and charts; the records tab shows records and milestones. */
  part: 'overview' | 'records'
  def: SkillDefinition
  ctx: SkillContext
  /** Newest first. */
  history: LoggedEntry[]
  weekStartsOn: 0 | 1
}) {
  // A stat about an optional field waits until that field has been logged at least once.
  const logged = (keys: string | string[]) =>
    history.some((e) =>
      (Array.isArray(keys) ? keys : [keys]).some((k) => {
        const v = e.values[k]
        return v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && !v.length)
      }),
    )
  const stats = def.stats
    .filter((s) => !s.field || logged(s.field))
    .map((s) => ({ ...s, value: safe(() => s.compute(history, ctx), null) }))
    .filter((s) => s.value !== null)
  const records = def.records ? safe(() => def.records!(history, ctx), []) : []
  const milestones = def.milestones.map((m) => ({
    ...m,
    ...safe(() => m.progress(history, ctx), { current: 0, target: 1 }),
  }))

  return (
    <>
      {part === 'overview' && stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.key} className="min-w-0">
              <dt className="text-muted truncate text-xs font-medium">{s.label}</dt>
              <dd className="font-num mt-0.5 truncate text-xl">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {part === 'overview' &&
        history.length > 0 &&
        def.charts.map((c, i) => (
          <SkillChart
            key={c.title}
            id={`chart-${i}`}
            chart={c}
            ctx={ctx}
            history={history}
            weekStartsOn={weekStartsOn}
          />
        ))}

      {part === 'records' && records.length > 0 && (
        <section aria-labelledby="records-heading">
          <h2 id="records-heading" className="font-display mb-2 text-lg font-semibold">
            Records
          </h2>
          <table className="bg-surface w-full rounded-[var(--radius-group)] text-left text-sm">
            <tbody className="divide-line divide-y">
              {records.map((r) => (
                <tr key={r.label}>
                  <th scope="row" className="px-4 py-2.5 font-medium">
                    {r.label}
                  </th>
                  <td className="px-4 py-2.5 text-right">
                    <span className="font-num block text-base">{r.value}</span>
                    {r.detail && <span className="text-faint block text-xs">{r.detail}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {part === 'records' && milestones.length > 0 && (
        <section aria-labelledby="milestones-heading">
          <h2 id="milestones-heading" className="font-display mb-2 text-lg font-semibold">
            Milestones
          </h2>
          <ul className="bg-surface divide-line divide-y rounded-[var(--radius-group)]">
            {milestones.map((m) => {
              const done = m.current >= m.target
              const pct = Math.min(1, m.target ? m.current / m.target : 0)
              return (
                <li key={m.id} className="px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className={done ? 'font-medium' : 'text-muted'}>
                      {m.label}
                      {done && <span className="sr-only"> (reached)</span>}
                    </span>
                    <span className="font-num text-faint shrink-0 text-xs">
                      {done
                        ? 'Done'
                        : `${fmt.n(Math.min(m.current, m.target), m.target < 10 ? 1 : 0)} / ${fmt.n(m.target)}`}
                    </span>
                  </div>
                  <div className="bg-raised mt-1.5 h-1 overflow-hidden rounded-full">
                    <div
                      className={`h-full rounded-full ${done ? 'bg-xp' : 'bg-ink/50'}`}
                      style={{ width: `${pct * 100}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function weekStarts(today: DayKey, weekStartsOn: 0 | 1) {
  const last = startOfWeek(today, weekStartsOn)
  return Array.from({ length: WEEKS }, (_, i) => addDays(last, (i - WEEKS + 1) * 7))
}

function perWeek(
  history: LoggedEntry[],
  value: (e: LoggedEntry) => number | null,
  today: DayKey,
  weekStartsOn: 0 | 1,
  aggregate: 'sum' | 'max' = 'sum',
) {
  const weeks = weekStarts(today, weekStartsOn)
  const totals = new Map(weeks.map((w) => [w, 0]))
  for (const e of history) {
    const w = startOfWeek(e.dayKey, weekStartsOn)
    if (!totals.has(w)) continue
    const v = value(e) ?? 0
    totals.set(w, aggregate === 'max' ? Math.max(totals.get(w)!, v) : totals.get(w)! + v)
  }
  return { weeks, values: weeks.map((w) => totals.get(w)!) }
}

function SkillChart({
  id,
  chart,
  ctx,
  history,
  weekStartsOn,
}: {
  id: string
  chart: ChartDef
  ctx: SkillContext
  history: LoggedEntry[]
  weekStartsOn: 0 | 1
}) {
  const [active, setActive] = useState<number | null>(null)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const groups = chart.type === 'grouped' ? safe(() => chart.groups(history, ctx), []) : []
  const [picked, setGroup] = useState(groups[0]?.value ?? '')
  // Groups can appear after the first render (the first exercise noted), so fall back to the first.
  const group = groups.some((g) => g.value === picked) ? picked : (groups[0]?.value ?? '')
  const today = ctx.today

  // A grouped chart with nothing to group (no exercises noted yet) isn't drawn at all.
  if (chart.type === 'grouped' && !groups.length) return null

  if (chart.type === 'weekly' || (chart.type === 'grouped' && chart.per === 'week')) {
    const value = chart.type === 'weekly' ? chart.value : (e: LoggedEntry) => chart.value(e, group)
    const { weeks, values } = perWeek(
      history,
      (e) => safe(() => value(e), null),
      today,
      weekStartsOn,
      chart.type === 'weekly' ? chart.aggregate : 'sum',
    )
    if (!values.some((v) => v > 0) && chart.type === 'weekly') return null
    const describe = (i: number) => `Week of ${shortDate(weeks[i]!)}: ${chart.format(values[i]!)}`
    const total = values.reduce((a, b) => a + b, 0)
    return (
      <ChartCard
        id={id}
        title={chart.title}
        readout={
          active !== null
            ? describe(active)
            : `${chart.format(total / WEEKS)} a week on average, last ${WEEKS} weeks`
        }
        table={{
          columns: ['Week of', chart.title],
          rows: weeks.map((w, i) => [shortDate(w), chart.format(values[i]!)]),
        }}
      >
        <GroupPicker groups={groups} value={group} onChange={setGroup} />
        {/* The current week is the one you can still change, so it's the one in ink. */}
        <Columns
          values={values}
          labels={weeks.map((w, i) => (i === WEEKS - 1 ? 'This week' : shortDate(w)))}
          tickEvery={3}
          describe={describe}
          onActive={setActive}
          emphasis={WEEKS - 1}
          format={chart.format}
        />
      </ChartCard>
    )
  }

  if (chart.type === 'series' || chart.type === 'grouped') {
    const read = chart.type === 'series' ? chart.value : (e: LoggedEntry) => chart.value(e, group)
    // Oldest first, only entries that have a value, the most recent 30.
    const points = [...history]
      .reverse()
      .map((e) => ({ e, v: safe(() => read(e), null) }))
      .filter((p): p is { e: LoggedEntry; v: number } => p.v !== null && Number.isFinite(p.v))
      .slice(-30)
    if (!points.length && chart.type === 'series') return null
    const describe = (i: number) =>
      `${shortDate(points[i]!.e.dayKey)}: ${chart.format(points[i]!.v)}`
    const lowerIsBetter = chart.type === 'series' && chart.lowerIsBetter
    const best = points.length
      ? (lowerIsBetter ? Math.min : Math.max)(...points.map((p) => p.v))
      : null
    return (
      <ChartCard
        id={id}
        title={chart.title}
        readout={
          active !== null && points[active]
            ? describe(active)
            : points.length === 1
              ? `${chart.format(points[0]!.v)} on ${shortDate(points[0]!.e.dayKey)} so far`
              : best !== null
                ? `Best ${chart.format(best)} · latest ${chart.format(points[points.length - 1]!.v)}`
                : 'Nothing logged for this yet'
        }
        table={{
          columns: ['Date', chart.title],
          rows: points.map((p) => [shortDate(p.e.dayKey), chart.format(p.v)]),
        }}
      >
        <GroupPicker groups={groups} value={group} onChange={setGroup} />
        {points.length > 1 ? (
          <Series
            values={points.map((p) => p.v)}
            labels={points.map((p) => shortDate(p.e.dayKey))}
            describe={describe}
            onActive={setActive}
            lowerIsBetter={lowerIsBetter}
          />
        ) : (
          <EarlyTrend>
            {points.length ? 'Log twice to see a trend.' : 'Log this to see it over time.'}
          </EarlyTrend>
        )}
      </ChartCard>
    )
  }

  // Breakdown: totals by a category, ranked.
  const totals = new Map<string, number>()
  for (const e of history) {
    const k = safe(() => chart.key(e, ctx), null)
    if (!k) continue
    totals.set(k, (totals.get(k) ?? 0) + (chart.value ? safe(() => chart.value!(e), 0) : 1))
  }
  const rows = [...totals]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
  if (!rows.length) return null
  const sum = rows.reduce((a, [, v]) => a + v, 0)
  const activeRow = rows.find(([k]) => k === activeKey)
  return (
    <ChartCard
      id={id}
      title={chart.title}
      readout={
        activeRow
          ? `${activeRow[0]}: ${chart.format(activeRow[1])} (${fmt.pct(activeRow[1] / sum)})`
          : `${rows.length} ${rows.length === 1 ? 'kind' : 'kinds'}, ${rows[0]![0]} leads`
      }
      table={{ columns: ['', chart.title], rows: rows.map(([k, v]) => [k, chart.format(v)]) }}
    >
      <BarList
        rows={rows.map(([k, v]) => ({ key: k, label: k, value: v, display: chart.format(v) }))}
        onActive={setActiveKey}
      />
    </ChartCard>
  )
}

/** Where a trend line will go: one point isn't a trend, so say what's needed instead. */
function EarlyTrend({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-line text-faint grid h-[140px] place-items-center rounded-[var(--radius-control)] border border-dashed px-4 text-center text-sm">
      <p>{children}</p>
    </div>
  )
}

function GroupPicker({
  groups,
  value,
  onChange,
}: {
  groups: { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
}) {
  if (!groups.length) return null
  return (
    <select
      aria-label="Show"
      className={`${inputClass} mb-4 h-9 sm:max-w-xs`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {groups.map((g) => (
        <option key={g.value} value={g.value}>
          {g.label}
        </option>
      ))}
    </select>
  )
}
