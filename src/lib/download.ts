import { isNative, loadNative } from '../platform'

/**
 * Saves a file the user can keep. In a browser that's a download; in the Android app it's
 * Android's own "Save to" screen. False when the user backed out, so nothing was saved.
 */
export async function saveFile(name: string, contents: string, type: string): Promise<boolean> {
  if (isNative) return (await loadNative()).saveFile(name, contents, type)
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
