import { describe, expect, it } from 'vitest'
import { textChunks } from './textChunks'

describe('textChunks', () => {
  it('splits into pieces of the given size that join back to the text', () => {
    expect(textChunks('abcdefg', 3)).toEqual(['abc', 'def', 'g'])
    expect(textChunks('abcdef', 3)).toEqual(['abc', 'def'])
  })

  it('gives one empty piece for empty text, so a writer still creates the file', () => {
    expect(textChunks('', 4)).toEqual([''])
  })

  it('never cuts an emoji in two, so every piece is valid UTF-8 on its own', () => {
    // "ab" then 💪 (two UTF-16 units): a cut at 3 would land between them.
    const text = 'ab💪cd'
    const pieces = textChunks(text, 3)
    expect(pieces).toEqual(['ab', '💪c', 'd'])
    expect(pieces.join('')).toBe(text)
    // Half a pair would come back from UTF-8 as U+FFFD.
    const utf8 = (s: string) => new TextDecoder().decode(new TextEncoder().encode(s))
    for (const p of pieces) expect(utf8(p)).toBe(p)
  })
})
