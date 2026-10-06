import { Button } from '../../components/ui'
import { dismissTrimNotice } from '../../data/repositories'
import type { World } from '../../data/world'

const entries = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`

/**
 * Once, after the skill library was trimmed: what happened to skills that are no longer built
 * in. Nothing was deleted that had history; this says where it went.
 */
export function LibraryNotice({ world }: { world: World }) {
  const r = world.libraryNotice
  if (!r) return null
  const lines = [
    ...r.moved.map((m) => `${m.from}: ${entries(m.entries)} moved into ${m.to}.`),
    ...r.archived.map((a) => `${a.name}: archived with its ${entries(a.entries)}.`),
    ...r.renamed.map((x) => `${x.from} is now ${x.to}, with all its entries.`),
    ...(r.removed.length ? [`Removed (nothing logged): ${r.removed.join(', ')}.`] : []),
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
          Some built-in skills were retired. Nothing you logged was deleted.
        </p>
      </div>
      <ul className="text-muted flex list-disc flex-col gap-1 pl-5 text-sm">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="text-faint text-xs">
        Archived skills are under Skills, at the bottom of the list, and you can unarchive them.
      </p>
      <Button className="h-9 self-start" onClick={() => void dismissTrimNotice()}>
        Got it
      </Button>
    </section>
  )
}
