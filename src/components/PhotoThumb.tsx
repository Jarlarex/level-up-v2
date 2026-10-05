import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { getPhoto } from '../data/photos'

/** An entry photo from IndexedDB, as an object URL that's released when no longer shown. */
export function PhotoThumb({
  photoId,
  className = 'size-12',
  alt = 'Photo attached to this entry',
}: {
  photoId: string
  className?: string
  alt?: string
}) {
  const photo = useLiveQuery(() => getPhoto(photoId), [photoId])
  const url = useMemo(() => (photo ? URL.createObjectURL(photo.blob) : null), [photo])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  if (!url) return null
  return <img src={url} alt={alt} className={`rounded-[8px] object-cover ${className}`} />
}
