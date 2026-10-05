import type { ReactNode } from 'react'

/**
 * Chart conventions (see the dataviz notes in docs/DESIGN.md):
 * - One hue per chart; the peak is emphasised in ink, the rest recede.
 * - Hover or focus writes the value into the chart's readout line instead of a floating tooltip,
 *   so nothing overflows on a phone and it works from the keyboard.
 * - Every chart has a table view.
 */

export function ChartCard({
  id,
  title,
  readout,
  children,
  table,
  action,
}: {
  id: string
  title: string
  /** The default line under the title; replaced by the hovered mark's value. */
  readout: ReactNode
  children: ReactNode
  table?: { columns: string[]; rows: (string | number)[][] }
  action?: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="bg-surface rounded-[var(--radius-group)] p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="font-semibold">
            {title}
          </h2>
          <p aria-live="polite" className="text-muted min-h-5 truncate text-sm">
            {readout}
          </p>
        </div>
        {action}
      </div>
      {children}
      {table && (
        <details className="mt-4">
          <summary className="text-faint hover:text-ink cursor-pointer text-xs transition-colors">
            Show as table
          </summary>
          <div className="mt-2 max-h-72 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-faint text-xs">
                  {table.columns.map((c, i) => (
                    <th key={c} scope="col" className={`py-1 font-medium ${i ? 'text-right' : ''}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-line divide-y">
                {table.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, j) => (
                      <td key={j} className={`py-1.5 ${j ? 'font-num text-right' : ''}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

/**
 * Vertical columns from one baseline, one hue. The largest column is drawn in ink (emphasis);
 * the rest sit back. Each column is focusable and reports to the readout.
 */
export function Columns({
  values,
  labels,
  tickEvery = 1,
  describe,
  onActive,
  height = 120,
}: {
  values: number[]
  labels: string[]
  /** Show every nth label under the axis. */
  tickEvery?: number
  describe: (i: number) => string
  onActive: (i: number | null) => void
  height?: number
}) {
  const max = Math.max(...values, 0)
  const peak = max > 0 ? values.indexOf(max) : -1
  return (
    <div>
      <div className="border-line flex items-end gap-[2px] border-b" style={{ height }}>
        {values.map((v, i) => (
          <button
            key={labels[i]}
            type="button"
            aria-label={describe(i)}
            onMouseEnter={() => onActive(i)}
            onMouseLeave={() => onActive(null)}
            onFocus={() => onActive(i)}
            onBlur={() => onActive(null)}
            className="group flex h-full flex-1 items-end justify-center focus-visible:outline-offset-0"
          >
            <span
              className={`block w-full max-w-6 rounded-t-[4px] transition-[background-color,height] duration-300 ${i === peak ? 'bg-ink' : 'bg-ink/30 group-hover:bg-ink/55'}`}
              style={{ height: v > 0 ? `${Math.max(3, (v / max) * 100)}%` : 0 }}
            />
          </button>
        ))}
      </div>
      <div aria-hidden className="text-faint mt-1.5 flex gap-[2px] text-[11px]">
        {labels.map((l, i) => (
          <span key={l} className="flex-1 text-center">
            {i % tickEvery === 0 ? l : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Ranked horizontal bars with names and values written out; one hue, the leader in ink. */
export function BarList({
  rows,
  onActive,
}: {
  rows: { key: string; label: ReactNode; value: number; display: string; marker?: string }[]
  onActive?: (key: string | null) => void
}) {
  const max = Math.max(...rows.map((r) => r.value), 0)
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r, i) => (
        <li
          key={r.key}
          tabIndex={onActive ? 0 : undefined}
          onMouseEnter={() => onActive?.(r.key)}
          onMouseLeave={() => onActive?.(null)}
          onFocus={() => onActive?.(r.key)}
          onBlur={() => onActive?.(null)}
          className="rounded-[4px]"
        >
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {r.marker && (
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: r.marker }}
                />
              )}
              <span className="truncate">{r.label}</span>
            </span>
            <span className="font-num shrink-0 text-base">{r.display}</span>
          </div>
          <div className="bg-raised h-1.5 overflow-hidden rounded-[3px]">
            <div
              className={`h-full rounded-[3px] transition-[width] duration-500 ${i === 0 ? 'bg-ink' : 'bg-ink/40'}`}
              style={{ width: max ? `${(r.value / max) * 100}%` : 0 }}
            />
          </div>
        </li>
      ))}
    </ol>
  )
}
