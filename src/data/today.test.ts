import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { createHabit, toggleHabit } from './habits'
import { updateSettings } from './repositories'
import { createSkill, logEntry, type SkillDraft } from './services'
import { currentDay } from './today'
import { loadWorld } from './world'

const at = (day: number, h: number, m = 0) => new Date(2026, 2, day, h, m).getTime()

const guitar: SkillDraft = {
  name: 'Guitar',
  icon: 'music',
  color: '#7d9b6a',
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: true,
  weights: {},
}

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('day ends at', () => {
  it('defaults to 04:00, so a 00:30 log counts for the day before and keeps the streak', async () => {
    const s = await createSkill(guitar, at(8, 12))
    await logEntry({ skillId: s.id, minutes: 30 }, at(8, 20))
    const late = await logEntry({ skillId: s.id, minutes: 30 }, at(10, 0, 30))
    expect(late.record.dayKey).toBe('2026-03-09')
    expect(await currentDay(at(10, 0, 30))).toBe('2026-03-09')
    const w = await loadWorld('2026-03-09')
    expect(w.streak.current).toBe(2)
  })

  it('follows the setting, and never rewrites what was stored', async () => {
    const s = await createSkill(guitar, at(8, 12))
    const before = await logEntry({ skillId: s.id, minutes: 30 }, at(10, 0, 30))
    await updateSettings({ dayEndsAt: '00:00' })
    const after = await logEntry({ skillId: s.id, minutes: 30 }, at(10, 0, 40))
    expect(after.record.dayKey).toBe('2026-03-10')
    expect((await db().entries.get(before.record.id))!.dayKey).toBe('2026-03-09')
  })

  it('ticks a habit at 01:00 for the day before', async () => {
    const h = await createHabit(
      {
        title: 'Floss',
        icon: 'sun',
        color: '#7d9b6a',
        schedule: { type: 'daily' },
        skillId: null,
        xp: 0,
        kind: 'do',
      },
      at(9, 9),
    )
    // "Today" at 01:00 on the 10th is still the 9th.
    await toggleHabit(h.id, '2026-03-09', at(10, 1))
    const w = await loadWorld(await currentDay(at(10, 1)))
    expect(w.today).toBe('2026-03-09')
    expect(w.habitStats.get(h.id)).toMatchObject({ doneToday: true, current: 1 })
    // And a tick for the 10th isn't possible yet: it's still in the future.
    await expect(toggleHabit(h.id, '2026-03-10', at(10, 1))).rejects.toThrow()
  })
})
