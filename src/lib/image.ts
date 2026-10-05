/** Longest edge kept for entry photos: plenty for a phone screen, small enough for IndexedDB. */
export const MAX_PHOTO_EDGE = 1600

/** Re-encodes an image file as a JPEG no larger than MAX_PHOTO_EDGE on its longest side. */
export async function shrinkImage(
  file: Blob,
  maxEdge = MAX_PHOTO_EDGE,
  quality = 0.82,
): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not read that image.'))),
      'image/jpeg',
      quality,
    ),
  )
}
