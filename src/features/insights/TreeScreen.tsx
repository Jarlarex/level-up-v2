import { ArrowLeftIcon, ArrowsInIcon, MinusIcon, PlusIcon } from '@phosphor-icons/react'
import {
  createElement,
  useCallback,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react'
import { Link, useNavigate } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { EmptyState } from '../../components/ui'
import { layoutTree, rankForLevel } from '../../engine'
import { iconFor } from '../../skills/icons'

const COL = 112
const ROW = 128
const R = 26
const PAD = 60
/** Skills without a category hang from this node. */
const OTHER = 'category-none'

/**
 * Zoomable, pannable tree of skills: each category above its skills, each skill a level ring.
 * Skills stand on their own, so a category is the only branch.
 */
export function TreeScreen() {
  const world = useWorld()
  const navigate = useNavigate()
  const [view, setView] = useState({ x: 0, y: 0, k: 1, touched: false })
  // The frame's width, kept current so the tree can stay centred until the user moves it.
  const [frame, setFrame] = useState(0)
  const frameRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const ro = new ResizeObserver(([e]) => setFrame(e!.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null)
  if (!world) return null

  const known = new Set(world.categories.map((c) => c.id))
  const categoryOf = (s: { categoryId: string | null }) =>
    s.categoryId && known.has(s.categoryId) ? s.categoryId : OTHER
  const branches = [
    ...world.categories,
    { id: OTHER, name: 'Other', icon: 'sparkles', color: 'var(--faint)' },
  ].filter((c) => world.skills.some((s) => categoryOf(s) === c.id))
  const branchOrder = new Map(branches.map((c, i) => [c.id, i]))
  const xp = (id: string) => world.progress.skills.get(id)?.totalXp ?? 0
  const { nodes, width } = layoutTree(
    [
      ...branches.map((c) => ({ id: c.id, parentId: null })),
      ...world.skills.map((s) => ({ id: s.id, parentId: categoryOf(s) })),
    ],
    (a, b) => (branchOrder.has(a) ? branchOrder.get(a)! - branchOrder.get(b)! : xp(b) - xp(a)),
  )
  const byId = new Map(world.skills.map((s) => [s.id, s]))
  const branchById = new Map(branches.map((c) => [c.id, c]))
  const pos = new Map(nodes.map((n) => [n.id, { x: PAD + n.x * COL, y: PAD + n.depth * ROW }]))
  const treeWidth = PAD * 2 + Math.max(0, width - 1) * COL
  // Until the user moves the view, keep the tree centred in the frame.
  const offsetX = view.touched ? view.x : Math.max(0, (frame - treeWidth * view.k) / 2)

  const zoom = (by: number) => setView((v) => ({ ...v, k: Math.min(2.5, Math.max(0.4, v.k * by)) }))
  const onWheel = (e: WheelEvent) => zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1)
  const onKey = (e: KeyboardEvent) => {
    const step = 40
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    }
    if (moves[e.key]) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]!
      setView((v) => ({ ...v, x: (v.touched ? v.x : offsetX) + dx, y: v.y + dy, touched: true }))
    } else if (e.key === '+' || e.key === '=') zoom(1.2)
    else if (e.key === '-') zoom(1 / 1.2)
    else if (e.key === '0') setView({ x: 0, y: 0, k: 1, touched: false })
  }
  const onDown = (e: PointerEvent) => {
    drag.current = { px: e.clientX, py: e.clientY, x: offsetX, y: view.y, moved: false }
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.px
    const dy = e.clientY - d.py
    // Only start panning (and capture the pointer) once it's clearly a drag, so taps still open skills.
    if (!d.moved && Math.hypot(dx, dy) > 4) {
      d.moved = true
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    }
    if (d.moved) setView((v) => ({ ...v, x: d.x + dx, y: d.y + dy, touched: true }))
  }
  const onUp = () => {
    drag.current = null
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        to="/insights"
        className="text-muted hover:text-ink -mb-1 flex w-fit items-center gap-1 text-sm"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Insights
      </Link>
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Skill tree</h1>
          <p className="text-muted text-sm">
            Every skill under its category. Drag to move, scroll or use the buttons to zoom. Tap a
            skill to open it.
          </p>
        </div>
        <div className="bg-surface flex rounded-full p-1">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => zoom(1 / 1.2)}
            className="hover:bg-raised rounded-full p-1.5"
          >
            <MinusIcon aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            onClick={() => setView({ x: 0, y: 0, k: 1, touched: false })}
            className="hover:bg-raised rounded-full p-1.5"
          >
            <ArrowsInIcon aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => zoom(1.2)}
            className="hover:bg-raised rounded-full p-1.5"
          >
            <PlusIcon aria-hidden className="size-4" />
          </button>
        </div>
      </header>

      {world.skills.length === 0 ? (
        <EmptyState>Add skills to grow the tree.</EmptyState>
      ) : (
        <div
          ref={frameRef}
          role="application"
          aria-label="Skill tree. Arrow keys move, plus and minus zoom, 0 resets."
          tabIndex={0}
          onKeyDown={onKey}
          onWheel={onWheel}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="bg-surface h-[65dvh] cursor-grab touch-none overflow-hidden rounded-[var(--radius-group)] select-none active:cursor-grabbing"
        >
          <svg width="100%" height="100%">
            <g transform={`translate(${offsetX} ${view.y}) scale(${view.k})`}>
              {nodes.map((n) => {
                if (!n.parentId) return null
                const a = pos.get(n.parentId)!
                const b = pos.get(n.id)!
                const mid = (a.y + b.y) / 2
                return (
                  <path
                    key={`e-${n.id}`}
                    d={`M ${a.x} ${a.y + R} V ${mid} H ${b.x} V ${b.y - R}`}
                    fill="none"
                    stroke="var(--line)"
                    strokeWidth={2}
                  />
                )
              })}
              {nodes.map((n) => {
                const branch = branchById.get(n.id)
                if (branch) {
                  const { x, y } = pos.get(n.id)!
                  const count = world.skills.filter((s) => categoryOf(s) === branch.id).length
                  return (
                    <g key={n.id}>
                      <circle
                        cx={x}
                        cy={y}
                        r={R}
                        fill="var(--bg)"
                        stroke={branch.color}
                        strokeWidth={2}
                      />
                      {createElement(iconFor(branch.icon), {
                        x: x - 12,
                        y: y - 12,
                        size: 24,
                        color: branch.color,
                        weight: 'duotone',
                        'aria-hidden': true,
                      })}
                      <text
                        x={x}
                        y={y + R + 18}
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize={12}
                        fontWeight={600}
                      >
                        {branch.name}
                      </text>
                      <text
                        x={x}
                        y={y + R + 32}
                        textAnchor="middle"
                        fill="var(--faint)"
                        fontSize={10}
                      >
                        {count} {count === 1 ? 'skill' : 'skills'}
                      </text>
                    </g>
                  )
                }
                const s = byId.get(n.id)!
                const p = world.progress.skills.get(n.id)!
                const { x, y } = pos.get(n.id)!
                const c = 2 * Math.PI * R
                return (
                  <a
                    key={n.id}
                    href={`#/skills/${n.id}`}
                    aria-label={`${s.name}, level ${p.level.level}`}
                    onClick={(e) => {
                      e.preventDefault()
                      if (!drag.current?.moved) navigate(`/skills/${n.id}`)
                    }}
                    className="outline-none [&:focus-visible>circle:first-child]:stroke-[var(--ink)]"
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={R + 6}
                      fill="var(--surface)"
                      stroke="transparent"
                      strokeWidth={2}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={R}
                      fill="var(--bg)"
                      stroke="var(--raised)"
                      strokeWidth={4}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={R}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeDasharray={c}
                      strokeDashoffset={c * (1 - p.level.progress)}
                      transform={`rotate(-90 ${x} ${y})`}
                    />
                    <text
                      x={x}
                      y={y + 1}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="var(--ink)"
                      className="font-num"
                      fontSize={18}
                    >
                      {p.level.level}
                    </text>
                    <text
                      x={x}
                      y={y + R + 18}
                      textAnchor="middle"
                      fill="var(--ink)"
                      fontSize={12}
                      fontWeight={600}
                    >
                      {s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name}
                    </text>
                    <text
                      x={x}
                      y={y + R + 32}
                      textAnchor="middle"
                      fill="var(--faint)"
                      fontSize={10}
                    >
                      {rankForLevel(p.level.level).name}
                    </text>
                  </a>
                )
              })}
            </g>
          </svg>
        </div>
      )}
    </div>
  )
}
