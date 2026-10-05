import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { createHabit, toggleHabit } from './habits'
import { activities, journalDays, lastWeekStart, reviewFor, setJournalNote } from './insights'
import { journal } from './repositories'
import { createSkill, logEntry, type SkillDraft } from './services'
import { loadWorld } from './world'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()

const draft = (name: string): SkillDraft => ({
  name,
  icon: 'guitar',
  color: '#9a74a6',
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: false,
  weights: {},
})

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('journal and review', () => {
  it('writes a plain summary for each active day', async () => {
    const guitar = await createSkill(draft('Guitar'), at(9, 8))
    const piano = await createSkill(draft('Piano'), at(9, 8))
    const h = await createHabit(
      {
        title: 'Stretch',
        icon: 'wind',
        color: '#7d9b6a',
        schedule: { type: 'daily' },
        kind: 'do',
        skillId: null,
        xp: 0,
      },
      at(9, 8),
    )
    await logEntry({ skillId: guitar.id, minutes: 45, hour: 9 }, at(10, 9))
    await logEntry({ skillId: piano.id, minutes: 35, hour: 18 }, at(10, 18))
    await toggleHabit(h.id, '2026-03-10', at(10, 19))

    const w = await loadWorld('2026-03-10')
    expect(activities(w)).toHaveLength(2)
    const [day] = journalDays(w)
    expect(day!.dayKey).toBe('2026-03-10')
    expect(day!.entries.map((e) => e.skill?.name)).toEqual(['Guitar', 'Piano'])
    expect(day!.summary).toBe(
      '1 h 20 min on Guitar and Piano · 176 XP · Guitar reached level 2 · 1 habit kept',
    )
  })

  it('reviews last week', async () => {
    const guitar = await createSkill(draft('Guitar'), at(1, 8))
    await logEntry({ skillId: guitar.id, minutes: 30 }, at(3))
    const w = await loadWorld('2026-03-10') // Tuesday; last week started Mon 2 March
    expect(lastWeekStart(w)).toBe('2026-03-02')
    const r = reviewFor(w, '2026-03-02')
    expect(r.summary).toMatchObject({ xp: 66, minutes: 30, activeDays: 1 })
    expect(r.topSkill?.id).toBe(guitar.id)
  })

  it('saves, updates and clears a day note', async () => {
    await setJournalNote('2026-03-10', '  Felt strong today ', at(10))
    expect((await journal.all())[0]).toMatchObject({
      dayKey: '2026-03-10',
      text: 'Felt strong today',
    })
    await setJournalNote('2026-03-10', 'Edited', at(10, 13))
    expect((await journal.all()).map((n) => n.text)).toEqual(['Edited'])
    await setJournalNote('2026-03-10', '', at(10, 14))
    expect(await journal.all()).toEqual([])
    await setJournalNote('2026-03-10', 'Back again', at(10, 15))
    expect((await journal.all()).map((n) => n.text)).toEqual(['Back again'])
    await setJournalNote('2026-03-11', '')
    expect(await journal.all()).toHaveLength(1)
  })
})
