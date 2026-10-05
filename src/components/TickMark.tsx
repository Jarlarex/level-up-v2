import { m, useReducedMotionConfig } from 'motion/react'

/** A check that draws itself in when it appears: the one bit of motion on a habit tick. */
export function TickMark({ className = '' }: { className?: string }) {
  const reduce = useReducedMotionConfig()
  return (
    <svg viewBox="0 0 256 256" aria-hidden fill="none" className={className}>
      <m.path
        d="M64 136l44 44 84-96"
        stroke="currentColor"
        strokeWidth={32}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.28, ease: [0.65, 0, 0.35, 1] }}
      />
    </svg>
  )
}
