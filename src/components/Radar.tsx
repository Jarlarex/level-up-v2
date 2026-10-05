/** Hexagonal radar chart for the six attributes. Purely visual: callers provide a text version. */
export function Radar({
  values,
  labels,
  max = 100,
  size = 260,
}: {
  values: number[]
  labels: string[]
  max?: number
  size?: number
}) {
  const c = size / 2
  const r = c - 34
  const n = values.length
  const point = (i: number, scale: number) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2
    return [c + Math.cos(angle) * r * scale, c + Math.sin(angle) * r * scale] as const
  }
  const ring = (scale: number) =>
    Array.from({ length: n }, (_, i) => point(i, scale).join(',')).join(' ')
  const shape = values
    .map((v, i) => point(i, Math.max(0.04, Math.min(1, v / max))).join(','))
    .join(' ')

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-72" aria-hidden>
      {[0.25, 0.5, 0.75, 1].map((s) => (
        <polygon key={s} points={ring(s)} fill="none" stroke="var(--line)" strokeWidth={1} />
      ))}
      {values.map((_, i) => {
        const [x, y] = point(i, 1)
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" strokeWidth={1} />
      })}
      <polygon
        points={shape}
        fill="var(--accent)"
        fillOpacity={0.25}
        stroke="var(--accent)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {values.map((v, i) => {
        const [x, y] = point(i, Math.max(0.04, Math.min(1, v / max)))
        return <circle key={i} cx={x} cy={y} r={3} fill="var(--accent)" />
      })}
      {labels.map((label, i) => {
        const [x, y] = point(i, 1.2)
        return (
          <text
            key={label}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={11}
            fontWeight={600}
            fill="var(--muted)"
          >
            {label}
          </text>
        )
      })}
    </svg>
  )
}
