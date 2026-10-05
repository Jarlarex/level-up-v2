import { Link } from 'react-router'

export function NotFound() {
  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Nothing here</h1>
      <p className="text-muted mt-2">
        This page doesn't exist.{' '}
        <Link to="/" className="text-accent underline underline-offset-2">
          Back to Today
        </Link>
      </p>
    </div>
  )
}
