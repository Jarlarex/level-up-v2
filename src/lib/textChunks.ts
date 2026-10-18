/**
 * Splits text into pieces of at most `size` UTF-16 units (2 or more) without cutting a surrogate
 * pair, an emoji say, in two: half a pair on its own can't be written as UTF-8. Empty text is
 * one empty piece, so a writer always writes something.
 */
export function textChunks(text: string, size: number): string[] {
  const pieces: string[] = []
  let start = 0
  do {
    let end = Math.min(start + size, text.length)
    const last = text.charCodeAt(end - 1)
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--
    pieces.push(text.slice(start, end))
    start = end
  } while (start < text.length)
  return pieces
}
