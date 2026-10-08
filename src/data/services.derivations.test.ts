import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { createQuest } from './quests'
import { createSkill, logEntry, type SkillDraft } from './services'
import * as world from './world'

// Every full derivation replays the whole log, so the commit pipeline must not re-derive what
// it already holds. The spy counts them; the mock is file-scoped so no other test sees it.
vi.mock('./world', async (importOriginal) => {
  const mod = await importOriginal<typeof import('./world')>()
  return { ...mod, loadWorld: vi.fn(mod.loadWorld) }
})
const loadWorld = vi.mocked(world.loadWorld)

const guitar: SkillDraft = {
  name: 'Guitar',
  icon: 'music',
  color: '#7d9b6a',
  categoryId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: true,
  weights: {},
}

const at = (h: number) => new Date(2026, 2, 10, h).getTime()

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('derivations per log', () => {
  it('derives the world twice for a log that earns nothing: before and after', async () => {
    const s = await createSkill(guitar)
    // The very first log unlocks an achievement; the second quiet one is the plain case.
    await logEntry({ skillId: s.id, minutes: 30 }, at(9))
    loadWorld.mockClear()
    await logEntry({ skillId: s.id, minutes: 1 }, at(10))
    expect(loadWorld).toHaveBeenCalledTimes(2)
  })

  it('derives a third time when a quest completes, and no more', async () => {
    const s = await createSkill(guitar)
    const quest = (title: string, target: number, hour: number) =>
      createQuest(
        {
          title,
          notes: '',
          kind: 'daily',
          repeat: true,
          deadline: null,
          condition: { type: 'minutes', target, skillId: s.id },
          steps: [],
          skillIds: [s.id],
          xpReward: 40,
          goldReward: 10,
        },
        at(hour),
      )
    // Earn the first-log and first-quest achievements up front, so the quest below is the
    // only thing the last log completes.
    await quest('Warm up', 5, 9)
    await logEntry({ skillId: s.id, minutes: 10 }, at(10))
    await quest('Practise for 20 minutes', 20, 11)
    loadWorld.mockClear()
    await logEntry({ skillId: s.id, minutes: 30 }, at(12))
    expect(loadWorld).toHaveBeenCalledTimes(3)
  })

  it('derives a fourth time when the quest it completes also unlocks an achievement', async () => {
    const s = await createSkill(guitar)
    await logEntry({ skillId: s.id, minutes: 1 }, at(9))
    await createQuest(
      {
        title: 'Practise for 20 minutes',
        notes: '',
        kind: 'daily',
        repeat: true,
        deadline: null,
        condition: { type: 'minutes', target: 20, skillId: s.id },
        steps: [],
        skillIds: [s.id],
        xpReward: 40,
        goldReward: 10,
      },
      at(10),
    )
    loadWorld.mockClear()
    // The first quest ever completed also unlocks "quest-1", which the achievement sync can only
    // see in a world derived after the quest sync wrote; the result reports both.
    const result = await logEntry({ skillId: s.id, minutes: 30 }, at(11))
    expect(loadWorld).toHaveBeenCalledTimes(4)
    expect(result.completedQuests.map((q) => q.title)).toEqual(['Practise for 20 minutes'])
    expect(result.unlockedAchievements.map((a) => a.id)).toContain('quest-1')
  })
})
