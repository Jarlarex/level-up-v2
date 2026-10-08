import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { skills } from './repositories'
import { createSkill, logEntry, updateSkill, type SkillDraft } from './services'
import { pickerOrder } from './skillView'
import { loadWorld } from './world'

const draft = (name: string): SkillDraft => ({
  name,
  icon: 'music',
  color: '#7d9b6a',
  categoryId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: true,
  weights: {},
})

const at = (h: number) => new Date(2026, 2, 10, h).getTime()
const names = async () => pickerOrder(await loadWorld()).map((s) => s.name)

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('pickerOrder', () => {
  it('lists skills by name when nothing has been logged or pinned', async () => {
    for (const n of ['Reading', 'Guitar', 'Running']) await createSkill(draft(n))
    expect(await names()).toEqual(['Guitar', 'Reading', 'Running'])
  })

  it('puts the most recently logged skill first', async () => {
    const guitar = await createSkill(draft('Guitar'))
    const running = await createSkill(draft('Running'))
    await logEntry({ skillId: running.id, minutes: 10 }, at(9))
    await logEntry({ skillId: guitar.id, minutes: 10 }, at(10))
    expect(await names()).toEqual(['Guitar', 'Running'])
  })

  it('leads with pinned skills in their own order, whatever was logged last', async () => {
    const guitar = await createSkill(draft('Guitar'))
    const reading = await createSkill(draft('Reading'))
    const running = await createSkill(draft('Running'))
    await logEntry({ skillId: guitar.id, minutes: 10 }, at(9))
    await updateSkill(running.id, { pinned: true })
    await updateSkill(reading.id, { pinned: true })
    // Pinned ones sort by their list position (Reading was created before Running).
    expect(await names()).toEqual(['Reading', 'Running', 'Guitar'])
  })

  it('leaves archived skills out', async () => {
    const guitar = await createSkill(draft('Guitar'))
    await createSkill(draft('Running'))
    // Nothing in the app archives a skill yet; the flag exists for the data, so set it directly.
    await skills.update(guitar.id, { archived: true })
    expect(await names()).toEqual(['Running'])
  })
})
