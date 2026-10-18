import type { KeyboardEvent } from 'react'

/**
 * A sticky tab bar for breaking up a long page. Arrow keys move between tabs; the caller renders
 * the panel with role="tabpanel", id `${idBase}-panel` and aria-labelledby `${idBase}-${value}`.
 */
export function Tabs<T extends string>({
  label,
  idBase,
  tabs,
  value,
  onChange,
}: {
  label: string
  idBase: string
  tabs: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = tabs.findIndex((t) => t.value === value)
    const next = tabs[(i + step + tabs.length) % tabs.length]!
    onChange(next.value)
    requestAnimationFrame(() => document.getElementById(`${idBase}-${next.value}`)?.focus())
  }
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKey}
      className="bg-bg/90 border-line sticky top-[var(--safe-top)] z-20 -mx-4 flex gap-1 border-b px-4 backdrop-blur-md md:-mx-8 md:px-8"
    >
      {tabs.map((t) => {
        const active = t.value === value
        return (
          <button
            key={t.value}
            id={`${idBase}-${t.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idBase}-panel`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            className={`relative -mb-px h-11 border-b-2 px-3 text-sm font-semibold transition-colors ${active ? 'border-ink text-ink' : 'text-muted hover:text-ink border-transparent'}`}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}
