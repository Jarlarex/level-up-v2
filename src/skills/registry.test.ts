import { describe, expect, it } from 'vitest'
import { reading } from './definitions/mind'
import { recentOptions, rememberedValues } from './registry'
import type { LoggedEntry, Option, Values } from './types'

let seq = 0
/** Newest first, like a skill's history. */
const logged = (values: Values): LoggedEntry => ({
  id: `e${++seq}`,
  dayKey: '2026-10-01',
  hour: 9,
  createdAt: 1000 - seq,
  values,
  xp: 10,
})
const options: Option[] = ['Fiction', 'Biography', 'Science', 'Horror'].map((label) => ({
  value: label.toLowerCase(),
  label,
}))

describe('recentOptions', () => {
  it('leads with the tags used most recently, then the rest as listed', () => {
    const history = [logged({ genre: ['science'] }), logged({ genre: ['horror', 'fiction'] })]
    expect(recentOptions(options, history, 'genre').map((o) => o.value)).toEqual([
      'science',
      'fiction',
      'horror',
      'biography',
    ])
  })

  it('reads the single genre older logs stored as a string', () => {
    const [first] = recentOptions(options, [logged({ genre: 'biography' })], 'genre')
    expect(first?.value).toBe('biography')
  })

  it('keeps the list order before anything is logged', () => {
    expect(recentOptions(options, [], 'genre')).toEqual(options)
  })
})

describe('rememberedValues', () => {
  const history = [
    logged({ book: 'Dune', genre: ['fiction'], format: 'paper' }),
    logged({
      book: 'Hunters of the Dusk',
      author: 'Darren Shan',
      genre: ['horror', 'fiction'],
      format: 'e-reader',
    }),
  ]

  it("fills a known title's author, genre and format, whatever the case typed", () => {
    expect(rememberedValues(reading, history, { book: 'hunters of the dusk' })).toEqual({
      author: 'Darren Shan',
      genre: ['horror', 'fiction'],
      format: 'e-reader',
    })
  })

  it('leaves a field alone when the earlier log never filled it', () => {
    expect(rememberedValues(reading, history, { book: 'Dune' })).not.toHaveProperty('author')
  })

  it('leaves everything alone for a new title or an empty one', () => {
    expect(rememberedValues(reading, history, { book: 'Something new' })).toEqual({})
    expect(rememberedValues(reading, history, { book: '' })).toEqual({})
  })

  it('only answers for the field that changed, when told which one', () => {
    expect(rememberedValues(reading, history, { book: 'Dune' }, 'amount')).toEqual({})
    expect(rememberedValues(reading, history, { book: 'Dune' }, 'book')).toEqual({
      genre: ['fiction'],
      format: 'paper',
    })
  })

  it('hands back copies, so editing the form never edits history', () => {
    const out = rememberedValues(reading, history, { book: 'Dune' })
    ;(out.genre as string[]).push('changed')
    expect(history[0]!.values.genre).toEqual(['fiction'])
  })
})
