import { Link } from 'react-router'

export function Placeholder({ title, phase }: { title: string; phase: number }) {
  return (
    <div>
      <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-muted mt-2">Coming in Phase {phase}.</p>
    </div>
  )
}

export function NotFound() {
  return (
    <div>
      <h1 className="font-display text-2xl font-bold tracking-tight">Nothing here</h1>
      <p className="text-muted mt-2">
        This page doesn't exist.{' '}
        <Link to="/" className="text-accent underline underline-offset-2">
          Back to Home
        </Link>
      </p>
    </div>
  )
}
