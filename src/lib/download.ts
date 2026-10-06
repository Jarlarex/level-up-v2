/**
 * Saves a file the user can keep. In a browser that's a download; a native shell would swap this
 * one function for its own file or share sheet.
 */
export async function saveFile(name: string, contents: string, type: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([contents], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
