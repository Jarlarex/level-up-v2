import { useState, type ChangeEvent, type InputHTMLAttributes } from 'react'
import { TextInput } from '../../components/ui'

/** "5,5" and "5.5" both work; anything unreadable is NaN so validation can flag it. */
function parseNumber(text: string): number | undefined {
  if (text.trim() === '') return undefined
  const n = Number(text.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

const sameNumber = (a: number | undefined, b: number | undefined) =>
  a === b || (Number.isNaN(a) && Number.isNaN(b))

/** A decimal input that keeps what's typed ("5.") while handing the parent a number. */
export function NumberInput({
  value,
  onChange,
  compact = false,
  ...rest
}: {
  value: number | undefined
  onChange: (n: number | undefined) => void
  /** A small centred box for steppers, without the full-width input styling. */
  compact?: boolean
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  const [seen, setSeen] = useState(value)
  // Follow changes from outside (presets, prefill, steppers) without clobbering half-typed text.
  if (!sameNumber(seen, value)) {
    setSeen(value)
    if (!sameNumber(parseNumber(text), value)) setText(value === undefined ? '' : String(value))
  }
  const props = {
    ...rest,
    inputMode: 'decimal' as const,
    value: text,
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setText(e.target.value)
      onChange(parseNumber(e.target.value))
    },
  }
  return compact ? (
    <input
      {...props}
      className={`bg-raised font-num hover:border-line focus-visible:border-ink/40 h-9 min-w-0 rounded-[var(--radius-control)] border border-transparent text-center text-base transition-colors focus-visible:outline-none ${rest.className ?? ''}`}
    />
  ) : (
    <TextInput {...props} />
  )
}
