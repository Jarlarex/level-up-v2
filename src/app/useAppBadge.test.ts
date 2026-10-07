import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from '../data/db'
import { createHabit, toggleHabit } from '../data/habits'
import { loadWorld } from '../data/world'
import { habitsLeftToday } from './useAppBadge'

const habit = (title: string) => ({
  title,
  icon: 'sun',
  color: '#7d9b6a',
  schedule: { type: 'daily' as const },
  skillId: null,
  xp: 0,
  kind: 'do' as const,
})

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('app badge', () => {
  it('counts the habits still to tick today and reaches zero once they are done', async () => {
    const water = await createHabit(habit('Water'))
    const stretch = await createHabit(habit('Stretch'))
    let world = await loadWorld()
    expect(habitsLeftToday(world)).toBe(2)

    await toggleHabit(water.id, world.today)
    world = await loadWorld()
    expect(habitsLeftToday(world)).toBe(1)

    await toggleHabit(stretch.id, world.today)
    world = await loadWorld()
    expect(habitsLeftToday(world)).toBe(0)
  })
})
