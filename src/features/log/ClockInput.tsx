import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { clockMinutes, clockParts } from '../../lib/format'

type Part = 'h' | 'm' | 's'
const PARTS: { key: Part; label: string; max: number }[] = [
  { key: 'h', label: 'Hours', max: 99 },
  { key: 'm', label: 'Minutes', max: 59 },
  { key: 's', label: 'Seconds', max: 59 },
]
type Texts = Record<Part, string>

const two = (n: number) => String(n).padStart(2, '0')
const textsFor = (minutes: number | undefined): Texts => {
  if (minutes === undefined) return { h: '', m: '', s: '' }
  const { h, m, s } = clockParts(minutes)
  return { h: two(h), m: two(m), s: two(s) }
}
const minutesOf = (t: Texts): number | undefined =>
  t.h === '' && t.m === '' && t.s === ''
    ? undefined
    : clockMinutes(Number(t.h || 0), Number(t.m || 0), Number(t.s || 0))
// The same to the half second, which is as close as whole seconds can get.
const same = (a: number | undefined, b: number | undefined) =>
  a === b || (a !== undefined && b !== undefined && Math.abs(a - b) < 1 / 120)

const boxClass =
  'bg-raised font-num hover:border-line focus-visible:border-ink/40 h-9 w-12 rounded-[var(--radius-control)] border border-transparent text-center text-base transition-colors focus-visible:outline-none'

/**
 * Hours, minutes and seconds in one row ("0 : 45 : 12"), handed to the parent as minutes with a
 * fraction. Two digits move on to the next box, so a run is typed as it reads on a watch.
 */
export function ClockInput({
  label,
  value,
  onChange,
  id,
  autoFocus,
  ...aria
}: {
  label: string
  value: number | undefined
  onChange: (minutes: number | undefined) => void
  id?: string
  autoFocus?: boolean
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}) {
  const [texts, setTexts] = useState(() => textsFor(value))
  const [seen, setSeen] = useState(value)
  // Follow changes from outside (presets, prefill, the timer) without clobbering half-typed digits.
  if (!same(seen, value)) {
    setSeen(value)
    if (!same(minutesOf(texts), value)) setTexts(textsFor(value))
  }
  const refs = useRef<Partial<Record<Part, HTMLInputElement | null>>>({})
  const focus = (part: Part | undefined) => part && refs.current[part]?.select()

  const set = (i: number, raw: string) => {
    const part = PARTS[i]!
    const digits = raw.replace(/\D/g, '').slice(0, 2)
    const text = digits && Number(digits) > part.max ? String(part.max) : digits
    const next = { ...texts, [part.key]: text }
    setTexts(next)
    onChange(minutesOf(next))
    if (text.length === 2) focus(PARTS[i + 1]?.key)
  }
  // A typed "5" settles as "05" once the box is left.
  const settle = (part: Part) =>
    setTexts((t) => (t[part] ? { ...t, [part]: t[part].padStart(2, '0') } : t))
  const onKey = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === ':' || e.key === ' ') {
      e.preventDefault()
      focus(PARTS[i + 1]?.key)
    }
  }

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      {PARTS.map((part, i) => (
        <span key={part.key} className="flex items-center gap-1.5">
          {i > 0 && (
            <span aria-hidden className="text-muted font-num text-base">
              :
            </span>
          )}
          <input
            ref={(el) => {
              refs.current[part.key] = el
            }}
            id={i === 0 ? id : undefined}
            aria-label={part.label}
            aria-describedby={aria['aria-describedby']}
            aria-invalid={aria['aria-invalid']}
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="00"
            maxLength={2}
            value={texts[part.key]}
            onChange={(e: ChangeEvent<HTMLInputElement>) => set(i, e.target.value)}
            onBlur={() => settle(part.key)}
            onKeyDown={onKey(i)}
            onFocus={(e) => e.target.select()}
            data-autofocus={autoFocus && i === 0 ? true : undefined}
            className={boxClass}
          />
        </span>
      ))}
    </div>
  )
}
