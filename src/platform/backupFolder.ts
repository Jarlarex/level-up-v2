import { isNative } from './index'

/**
 * A folder on this device that the daily backup writes to. In a browser it's the File System
 * Access API, which Chromium browsers (Chrome, Edge, Opera) have and others don't; the Android
 * app doesn't offer it yet. Everywhere else the setting says so and points to Export backup.
 */
export interface BackupFolder {
  /** The folder's own name, to show. */
  name: string
  /** "granted" writes now; "prompt" needs a click first (requestAccess). */
  access(): Promise<PermissionState>
  /** Asks for access to write. Only works from a click. */
  requestAccess(): Promise<boolean>
  /** The names of the files in the folder. */
  list(): Promise<string[]>
  write(name: string, contents: string): Promise<void>
  remove(name: string): Promise<void>
}

// The parts of the API that TypeScript's DOM types don't cover yet.
type Mode = { mode: 'readwrite' }
interface DirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission?(options: Mode): Promise<PermissionState>
  requestPermission?(options: Mode): Promise<PermissionState>
}
type DirectoryPicker = (options: {
  id: string
  mode: 'readwrite'
  startIn: 'documents'
}) => Promise<DirectoryHandle>

const picker = (): DirectoryPicker | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window as Window & { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker

/** Whether this browser can write to a folder the person picks. */
export const canBackUpToFolder = (): boolean => !isNative && typeof picker() === 'function'

const READ_WRITE: Mode = { mode: 'readwrite' }

function wrap(handle: DirectoryHandle): BackupFolder {
  return {
    name: handle.name,
    access: async () =>
      handle.queryPermission ? await handle.queryPermission(READ_WRITE) : 'granted',
    requestAccess: async () =>
      (handle.requestPermission ? await handle.requestPermission(READ_WRITE) : 'granted') ===
      'granted',
    list: async () => {
      const names: string[] = []
      for await (const [name, entry] of handle.entries())
        if (entry.kind === 'file') names.push(name)
      return names
    },
    write: async (name, contents) => {
      const file = await handle.getFileHandle(name, { create: true })
      const out = await file.createWritable()
      await out.write(contents)
      await out.close()
    },
    remove: (name) => handle.removeEntry(name),
  }
}

/**
 * Asks the person to pick a folder. Returns it, and the handle to store so it can be opened
 * again later; null if they backed out.
 */
export async function pickBackupFolder(): Promise<{
  folder: BackupFolder
  token: unknown
} | null> {
  const pick = picker()
  if (!pick) return null
  try {
    const handle = await pick({ id: 'level-up-backups', mode: 'readwrite', startIn: 'documents' })
    return { folder: wrap(handle), token: handle }
  } catch {
    // Backing out of the picker throws an AbortError; nothing was chosen.
    return null
  }
}

/** The folder from a stored handle, or null if this browser can't use it. */
export function folderFromToken(token: unknown): BackupFolder | null {
  if (!canBackUpToFolder() || !token || typeof token !== 'object') return null
  return wrap(token as DirectoryHandle)
}
