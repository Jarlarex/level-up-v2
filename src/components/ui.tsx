import { XIcon, type IconProps } from '@phosphor-icons/react'
import {
  createElement,
  useEffect,
  useId,
  useRef,
  type ComponentPropsWithRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { avatarFor } from '../content/avatars'
import { useIcon } from '../skills/icons'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  // Primary is inverted ink: neutral, never a brand hue.
  primary: 'bg-ink text-bg hover:bg-ink/85',
  secondary: 'bg-raised text-ink hover:bg-line',
  ghost: 'text-muted hover:bg-raised hover:text-ink',
  danger: 'text-danger hover:bg-danger/10',
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ComponentPropsWithRef<'button'> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 text-sm font-semibold whitespace-nowrap transition-[background-color,color,transform] duration-150 select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

/** The scrolling middle of a sheet. */
const sheetBodyClass = 'min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-6'
/** A sheet's footer stays put while the body scrolls, so the main action is always in reach. */
const sheetFooterClass =
  'border-line flex shrink-0 flex-wrap items-center gap-2 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]'

/**
 * Modal built on <dialog>: focus trapping, Escape and the top layer come from the browser.
 * A bottom sheet with a grab handle on phones, a centred panel from `sm` up.
 *
 * By default the children scroll under the header and the optional `footer` stays put. A
 * `layout` of "fill" hands the whole space below the header to the children instead, for a
 * SheetForm that brings its own body and footer.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  layout = 'scroll',
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  layout?: 'scroll' | 'fill'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // showModal() focuses the first focusable element; React's autoFocus runs too early to win.
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="sheet bg-surface text-ink fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none rounded-t-[22px] p-0 shadow-[0_-12px_40px_-12px_rgb(0_0_0/0.5)] backdrop:bg-black/55 sm:inset-0 sm:m-auto sm:max-w-lg sm:rounded-[var(--radius-group)]"
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div aria-hidden className="bg-line mx-auto mt-2 h-1 w-9 rounded-full sm:hidden" />
          <header className="flex items-center justify-between px-5 pt-3 pb-2 sm:pt-5">
            <h2 id={titleId} className="font-display text-xl font-bold">
              {title}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="text-muted hover:bg-raised hover:text-ink -mr-2 rounded-full p-2 transition-colors"
            >
              <XIcon aria-hidden className="size-5" />
            </button>
          </header>
          {layout === 'fill' ? children : <SheetBody>{children}</SheetBody>}
          {footer && <footer className={sheetFooterClass}>{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}

/** The scrolling part of a `layout="fill"` Sheet that isn't a form (a picker, say). */
export function SheetBody({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`${sheetBodyClass} ${className}`}>{children}</div>
}

/**
 * A form that fills a `layout="fill"` Sheet: the fields scroll, the footer with the submit
 * button stays in view. Anything that should sit beside the buttons (an error, a total) goes
 * in `footer` too; a `basis-full` child takes its own line.
 */
export function SheetForm({
  footer,
  children,
  className = '',
  ...props
}: ComponentPropsWithRef<'form'> & { footer: ReactNode }) {
  return (
    <form {...props} className="flex min-h-0 flex-1 flex-col">
      <SheetBody className={className}>{children}</SheetBody>
      <footer className={sheetFooterClass}>{footer}</footer>
    </form>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: (props: {
    id: string
    'aria-describedby'?: string
    'aria-invalid'?: boolean
  }) => ReactNode
}) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-muted text-sm font-medium">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p id={`${id}-error`} className="text-danger text-xs">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-faint text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export const inputClass =
  'bg-raised placeholder:text-faint h-11 w-full rounded-[var(--radius-control)] border border-transparent px-3 text-base transition-colors hover:border-line focus-visible:border-ink/40 focus-visible:outline-none sm:text-sm'

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

/** Radio-group style segmented control with arrow-key navigation. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  const onKey = (e: KeyboardEvent) => {
    const i = options.findIndex((o) => o.value === value)
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0
    if (!step) return
    e.preventDefault()
    const next = options[(i + step + options.length) % options.length]!
    onChange(next.value)
    const group = e.currentTarget as HTMLElement
    requestAnimationFrame(() =>
      group.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus(),
    )
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      className="bg-raised flex rounded-[var(--radius-control)] p-[3px]"
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            data-value={o.value}
            onClick={() => onChange(o.value)}
            className={`h-8 flex-1 rounded-[7px] px-2 text-sm font-medium transition-[background-color,color] duration-150 ${active ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.25)]' : 'text-muted hover:text-ink'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Thin progress bar. Takes a skill's colour; defaults to the "progress made" colour. */
export function XpBar({
  progress,
  label,
  className = '',
  color,
  tone = 'xp',
}: {
  progress: number
  label: string
  className?: string
  color?: string
  tone?: 'xp' | 'accent'
}) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={`bg-raised h-1.5 overflow-hidden rounded-[3px] ${className}`}
    >
      <div
        className={`h-full rounded-[3px] transition-[width] duration-700 ease-out ${color ? '' : tone === 'xp' ? 'bg-xp' : 'bg-ink'}`}
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  )
}

/**
 * Any icon by its stored key, once the icon chunk has loaded; `fallback` (nothing by default)
 * until then. Works inside SVG too, since a Phosphor icon is itself an <svg>.
 */
export function IconGlyph({
  icon,
  fallback = null,
  ...props
}: { icon: string; fallback?: ReactNode } & IconProps) {
  const Icon = useIcon(icon)
  return Icon ? createElement(Icon, props) : fallback
}

/** A skill's icon as a plain coloured glyph: no tile behind it. Holds its size while loading. */
export function SkillIcon({
  icon,
  color,
  size = 'md',
}: {
  icon: string
  color: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const glyph = { sm: 'size-4', md: 'size-5', lg: 'size-7' }[size]
  return (
    <IconGlyph
      icon={icon}
      aria-hidden
      weight="duotone"
      className={`shrink-0 ${glyph}`}
      style={{ color }}
      fallback={<span aria-hidden className={`inline-block shrink-0 ${glyph}`} />}
    />
  )
}

/**
 * A level number inside a ring that fills with progress to the next level, in the skill's colour.
 * Replaces the icon-in-a-tile pattern: the number is the thing you care about.
 */
export function LevelRing({
  level,
  progress,
  color,
  size = 44,
  stroke = 3,
  label,
  instant = false,
}: {
  level: number
  progress: number
  color: string
  size?: number
  stroke?: number
  label?: string
  /** Jump to the progress without the fill transition (for resetting after a level-up). */
  instant?: boolean
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const p = Math.min(1, Math.max(0, progress))
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `Level ${level}, ${Math.round(p * 100)}% to the next`}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--raised)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          className={instant ? '' : 'transition-[stroke-dashoffset] duration-700 ease-out'}
        />
      </svg>
      <span
        aria-hidden
        className="font-num relative leading-none"
        style={{ fontSize: size * 0.38 }}
      >
        {level}
      </span>
    </span>
  )
}

/** Inset grouped list: one surface, hairline dividers, no per-row borders. */
export function Group({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <ul
      className={`bg-surface divide-line divide-y overflow-hidden rounded-[var(--radius-group)] ${className}`}
    >
      {children}
    </ul>
  )
}

/** Small, muted, sentence-case section heading with an optional trailing action. */
export function SectionHeading({
  id,
  children,
  action,
}: {
  id: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
      <h2 id={id} className="text-muted text-sm font-semibold">
        {children}
      </h2>
      {action}
    </div>
  )
}

export function Avatar({ avatar, size = 48 }: { avatar: string; size?: number }) {
  const a = avatarFor(avatar)
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-[30%]"
      style={{
        width: size,
        height: size,
        color: a.color,
        backgroundColor: `color-mix(in srgb, ${a.color} 18%, var(--surface))`,
      }}
    >
      {createElement(a.icon, {
        weight: 'duotone',
        style: { width: size * 0.55, height: size * 0.55 },
      })}
    </span>
  )
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="bg-surface text-muted flex flex-col items-start gap-3 rounded-[var(--radius-group)] p-5 text-sm">
      <p className="max-w-prose">{children}</p>
      {action}
    </div>
  )
}
