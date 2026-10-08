import { SparkleIcon, type Icon } from '@phosphor-icons/react'
import { useSyncExternalStore } from 'react'
import { DEFINITIONS } from './registry'

export type IconSet = Readonly<Record<string, Icon>>

/**
 * The icon set is the heaviest thing a first paint could carry (every icon ships in six
 * weights), so it loads as its own chunk the first time anything asks for an icon. Until it
 * lands, hooks return null and callers reserve the space; after that, every subscriber
 * re-renders once. Icons are stored by key, never by component, so this changes no data.
 */
let set: IconSet | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/**
 * Fetches the icon chunk once and merges in any icon a skill definition brings itself. A
 * failed fetch (a deploy mid-session, a flaky first visit) is forgotten, so the next subscriber
 * tries again instead of a session of blank icons.
 */
function loadIconSet(): Promise<void> {
  loading ??= import('../content/icons')
    .then(({ ICONS }) => {
      set = {
        ...ICONS,
        ...Object.fromEntries(
          DEFINITIONS.flatMap((d) => (d.iconComponent ? [[d.icon, d.iconComponent]] : [])),
        ),
      }
      for (const notify of listeners) notify()
    })
    .catch((error: unknown) => {
      loading = null
      throw error
    })
  return loading
}

/** The full set, for tests and anything that can wait for it. */
export async function iconSet(): Promise<IconSet> {
  await loadIconSet()
  return set!
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  // A failed fetch is retried by the next subscriber; nothing to report from here.
  loadIconSet().catch(() => {})
  return () => {
    listeners.delete(notify)
  }
}
const snapshot = () => set

/** Every icon a skill, habit, category or reward can use, or null until the chunk has loaded. */
export function useIconSet(): IconSet | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** The icon for a stored key (an unknown key gets a sparkle), or null until the chunk has loaded. */
export function useIcon(key: string): Icon | null {
  const icons = useIconSet()
  // Keys are stored data, so "__proto__" or "constructor" must miss, not reach Object.prototype.
  return icons ? (Object.hasOwn(icons, key) ? icons[key]! : SparkleIcon) : null
}
