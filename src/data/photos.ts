import { db } from './db'
import { entries, photos } from './repositories'
import type { Photo } from './types'

/** Attaches a photo to an entry, replacing any previous one. */
export async function attachPhoto(entryId: string, blob: Blob, now = Date.now()): Promise<Photo> {
  const entry = await entries.get(entryId)
  if (!entry) throw new Error('Entry not found')
  if (entry.photoId) await photos.remove(entry.photoId, now)
  const photo = await photos.create({ entryId, blob, mime: blob.type || 'image/jpeg' }, now)
  await entries.update(entryId, { photoId: photo.id }, now)
  return photo
}

export async function removePhoto(entryId: string, now = Date.now()): Promise<void> {
  const entry = await entries.get(entryId)
  if (!entry?.photoId) return
  await photos.remove(entry.photoId, now)
  const { photoId: _photoId, ...rest } = entry
  await entries.replace({ ...rest, updatedAt: now })
}

/** Live photos only; tombstoned ones keep their row (for sync) but not their image. */
export async function getPhoto(id: string): Promise<Photo | undefined> {
  const p = await db().photos.get(id)
  return p && p.deletedAt === null ? p : undefined
}
