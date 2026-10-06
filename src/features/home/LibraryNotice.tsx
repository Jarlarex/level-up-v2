import { Button } from '../../components/ui'
import { dismissTrimNotice } from '../../data/repositories'
import type { World } from '../../data/world'
import { LOCALE } from '../../lib/locale'

const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`

/** Once, after the skill library changed: what happened to skills that are no longer built in. */
export function LibraryNotice({ world }: { world: World }) {
  const r = world.libraryNotice
  if (!r) return null
  const lines = [
    ...r.moved.map((m) => `${m.from}: ${entries(m.entries)} moved into ${m.to}.`),
    ...r.deleted.map((d) =>
      d.entries
        ? `${d.name}: deleted for good, with its ${entries(d.entries)} and ${d.xp.toLocaleString(LOCALE)} XP.`
        : `${d.name}: deleted (nothing logged).`,
    ),
    ...r.renamed.map((x) => `${x.from} is now ${x.to}, with all its entries.`),
  ]
  return (
    <section
      aria-labelledby="library-notice"
      className="bg-surface flex flex-col gap-3 rounded-[var(--radius-group)] p-4"
    >
      <div>
        <h2 id="library-notice" className="font-semibold">
          The skill library changed
        </h2>
        <p className="text-muted text-sm">
          Some built-in skills were retired. Your levels, streaks and insights now count what’s
          left.
        </p>
      </div>
      <ul className="text-muted flex list-disc flex-col gap-1 pl-5 text-sm">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <Button className="h-9 self-start" onClick={() => void dismissTrimNotice()}>
        Got it
      </Button>
    </section>
  )
}
