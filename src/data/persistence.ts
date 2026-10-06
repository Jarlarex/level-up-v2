/**
 * Whether the browser has promised not to clear this app's storage when space runs low (or, in
 * Safari, after a week without a visit). Not every browser supports asking; those that don't
 * report 'unsupported' and the app carries on as before.
 */
export type PersistState = 'granted' | 'not-granted' | 'unsupported'

// Typed as always present, but older browsers (and some webviews) don't have it.
const storage = (): StorageManager | null => {
  const s =
    typeof navigator === 'undefined' ? undefined : (navigator.storage as StorageManager | undefined)
  return s && typeof s.persist === 'function' && typeof s.persisted === 'function' ? s : null
}

export async function persistenceState(): Promise<PersistState> {
  const s = storage()
  if (!s) return 'unsupported'
  try {
    return (await s.persisted()) ? 'granted' : 'not-granted'
  } catch {
    return 'unsupported'
  }
}

/** Asks once; browsers decide for themselves (installed apps are usually granted). */
export async function requestPersistence(): Promise<PersistState> {
  const s = storage()
  if (!s) return 'unsupported'
  try {
    if (await s.persisted()) return 'granted'
    return (await s.persist()) ? 'granted' : 'not-granted'
  } catch {
    return 'unsupported'
  }
}

/** Space used, in MB, where the browser will say. */
export async function storageUsageMb(): Promise<number | null> {
  try {
    const e = await navigator.storage?.estimate?.()
    return e?.usage !== undefined ? e.usage / 1_048_576 : null
  } catch {
    return null
  }
}
