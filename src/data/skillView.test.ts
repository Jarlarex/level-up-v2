import { describe, expect, it } from 'vitest'
import { topOptions } from '../skills/registry'
import type { LoggedEntry, Option } from '../skills/types'
import { pickerOrder } from './skillView'
import type { Entry, Skill } from './types'

const skill = (id: string, sortOrder: number, pinned = false) =>
  ({ id, name: id, sortOrder, pinned, archived: false }) as Skill
const entry = (skillId: string, createdAt: number) => ({ skillId, createdAt }) as Entry

describe('skill picker order', () => {
  it('puts pinned skills first, then the most recently logged, then by name', () => {
    const skills = [
      skill('b', 0),
      skill('a', 1),
      skill('pin2', 3, true),
      skill('pin1', 2, true),
      skill('c', 4),
    ]
    const entries = [entry('c', 100), entry('b', 50), entry('pin2', 999)]
    expect(pickerOrder({ skills, entries }).map((s) => s.id)).toEqual([
      'pin1',
      'pin2',
      'c',
      'b',
      'a',
    ])
  })

  it('leaves archived skills out', () => {
    const skills = [skill('a', 0), { ...skill('gone', 1), archived: true }]
    expect(pickerOrder({ skills, entries: [] }).map((s) => s.id)).toEqual(['a'])
  })
})

describe('most-used options', () => {
  const options: Option[] = 'abcdefghij'
    .split('')
    .map((v) => ({ value: v, label: v.toUpperCase() }))
  const logged = (type: string) => ({ values: { type } }) as unknown as LoggedEntry

  it('leads with what the history uses most, then tops up from the list', () => {
    const history = [logged('h'), logged('j'), logged('h'), logged('h'), logged('j'), logged('c')]
    expect(topOptions(options, history, 'type').map((o) => o.value)).toEqual([
      'h',
      'j',
      'c',
      'a',
      'b',
    ])
  })

  it('offers the start of the list before anything is logged', () => {
    expect(topOptions(options, [], 'type', 4).map((o) => o.value)).toEqual(['a', 'b', 'c', 'd'])
  })
})
