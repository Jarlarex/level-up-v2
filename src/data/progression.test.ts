import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { suggestDailies } from '../engine'
import { MAIN_DB, db, switchDatabase } from './db'
import { HABIT_EDIT_DAYS, createHabit, deleteHabit, toggleHabit } from './habits'
import {
  acceptSuggestion,
  completeQuest,
  createQuest,
  deleteQuest,
  dismissSuggestion,
  rerollSuggestions,
  suggestionTitle,
  uncompleteQuest,
  updateQuest,
  type QuestDraft,
} from './quests'
import { getSettings } from './repositories'
import { createSkill, deleteEntry, logEntry, type SkillDraft } from './services'
import { loadWorld } from './world'

const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).getTime()
const TODAY = '2026-03-10'

const skillDraft: SkillDraft = {
  name: 'Running',
  icon: 'footprints',
  color: '#f87171',
  categoryId: null,
  parentId: null,
  mode: 'time',
  unit: '',
  xpPerUnit: 0,
  difficulty: 'normal',
  rustEnabled: false,
  weights: {},
}

const questDraft = (over: Partial<QuestDraft> = {}): QuestDraft => ({
  title: 'Run 30 minutes',
  notes: '',
  kind: 'daily',
  repeat: true,
  deadline: null,
  condition: { type: 'manual' },
  steps: [],
  skillIds: [],
  xpReward: 0,
  goldReward: 15,
  ...over,
})

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('quests', () => {
  it('completes automatically when logging meets the target and pays XP and gold', async () => {
    const run = await createSkill(skillDraft, at(10, 8))
    const q = await createQuest(
      questDraft({
        condition: { type: 'minutes', target: 30, skillId: run.id },
        skillIds: [run.id],
        xpReward: 200,
      }),
      at(10, 9),
    )
    const partial = await logEntry({ skillId: run.id, minutes: 20 }, at(10, 10))
    expect(partial.completedQuests).toEqual([])
    const r = await logEntry({ skillId: run.id, minutes: 10 }, at(10, 11))
    expect(r.completedQuests.map((x) => x.id)).toEqual([q.id])
    // 44 + 20 from entries, +200 from the quest: the quest pushes it past level 2 and 3.
    expect(r.gained.map((l) => l.level)).toEqual([2, 3])

    const w = await loadWorld(TODAY)
    expect(w.questStates.get(q.id)!.status).toBe('done')
    expect(w.gold.fromQuests).toBe(15)
    expect(w.progress.skills.get(run.id)!.totalXp).toBe(44 + 20 + 200)

    // Completions are permanent: deleting the entry doesn't take the quest back.
    await deleteEntry(r.record.id, at(10, 12))
    expect((await loadWorld(TODAY)).questStates.get(q.id)!.status).toBe('done')
  })

  it('ticks and unticks manual quests, and keeps rewards when the quest is deleted', async () => {
    const q = await createQuest(questDraft(), at(10, 9))
    await completeQuest(q.id, at(10, 10))
    expect((await loadWorld(TODAY)).gold.fromQuests).toBe(15)
    await expect(completeQuest(q.id, at(10, 11))).rejects.toThrow('can’t be completed')
    await uncompleteQuest(q.id, at(10, 12))
    expect((await loadWorld(TODAY)).gold.fromQuests).toBe(0)

    await completeQuest(q.id, at(10, 13))
    await deleteQuest(q.id, at(10, 14))
    const w = await loadWorld(TODAY)
    expect(w.quests).toEqual([])
    expect(w.gold.fromQuests).toBe(15)
  })

  it('refuses to tick automatic quests by hand', async () => {
    const run = await createSkill(skillDraft, at(10, 8))
    const q = await createQuest(
      questDraft({ condition: { type: 'sessions', target: 1, skillId: run.id } }),
      at(10, 9),
    )
    await expect(completeQuest(q.id, at(10, 10))).rejects.toThrow('completes itself')
  })

  it('walks manual epic steps in order and pays out at the end', async () => {
    const epic = await createQuest(
      questDraft({
        kind: 'epic',
        title: 'Learn to swim',
        steps: [
          { id: 'a', title: 'Book lessons', condition: { type: 'manual' } },
          { id: 'b', title: 'Swim a length', condition: { type: 'manual' } },
        ],
        goldReward: 100,
      }),
      at(10, 9),
    )
    const first = await completeQuest(epic.id, at(10, 10))
    expect(first.completedQuests).toEqual([])
    expect((await loadWorld(TODAY)).questStates.get(epic.id)!.stepIndex).toBe(1)
    await expect(
      updateQuest(epic.id, { ...questDraft({ kind: 'epic', title: 'x' }), steps: [] }),
    ).rejects.toThrow('two steps')
    await expect(
      updateQuest(
        epic.id,
        questDraft({
          kind: 'epic',
          steps: [
            { id: 'a', title: 'Changed', condition: { type: 'manual' } },
            { id: 'b', title: 'Swim a length', condition: { type: 'manual' } },
          ],
        }),
      ),
    ).rejects.toThrow('once an epic has begun')
    await completeQuest(epic.id, at(10, 11))
    const w = await loadWorld(TODAY)
    expect(w.questStates.get(epic.id)!.status).toBe('done')
    expect(w.gold.fromQuests).toBe(100)
  })

  it('validates drafts', async () => {
    await expect(createQuest(questDraft({ title: ' ' }))).rejects.toThrow('title')
    await expect(
      createQuest(questDraft({ condition: { type: 'minutes', target: 0, skillId: 'x' } })),
    ).rejects.toThrow('above zero')
    await expect(createQuest(questDraft({ goldReward: -1 }))).rejects.toThrow('negative')
  })
})

describe('suggested dailies', () => {
  it('suggests, accepts, rerolls once and dismisses', async () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F']
    for (const name of names) await createSkill({ ...skillDraft, name }, at(10, 8))
    let w = await loadWorld(TODAY)
    expect(w.suggestions).toHaveLength(3)

    const pick = w.suggestions[0]!
    const skill = w.skills.find((s) => s.id === pick.skillId)!
    await acceptSuggestion(skill, pick.daysSince, at(10, 9))
    w = await loadWorld(TODAY)
    expect(w.suggestions.map((s) => s.skillId)).not.toContain(pick.skillId)
    expect(w.suggestions).toHaveLength(2)
    expect(w.quests[0]).toMatchObject({
      title: `First steps in ${skill.name}`,
      repeat: false,
      source: { type: 'suggested', skillId: skill.id },
    })

    await rerollSuggestions(TODAY)
    await rerollSuggestions(TODAY) // second reroll is ignored
    w = await loadWorld(TODAY)
    expect(w.daily.variant).toBe(1)
    // The reroll draws a fresh three; the accepted skill is still hidden.
    const taken = new Set([pick.skillId])
    const pool = w.skills.map((s) => ({ id: s.id, lastActiveDay: null }))
    expect(w.suggestions).toEqual(
      suggestDailies(pool, TODAY, 1).filter((s) => !taken.has(s.skillId)),
    )

    await dismissSuggestion(w.suggestions[0]!.skillId, TODAY)
    expect((await loadWorld(TODAY)).suggestions).toHaveLength(w.suggestions.length - 1)
    // A new day starts fresh.
    expect((await loadWorld('2026-03-11')).daily).toEqual({
      dayKey: '2026-03-11',
      variant: 0,
      dismissed: [],
    })
  })

  it('words suggestions by how long it has been', () => {
    const s = { name: 'Guitar' } as Parameters<typeof suggestionTitle>[0]
    expect(suggestionTitle(s, null)).toBe('First steps in Guitar')
    expect(suggestionTitle(s, 5)).toBe('It’s been 5 days: back to Guitar')
    expect(suggestionTitle(s, 1)).toBe('Keep Guitar going')
  })
})

describe('habits', () => {
  it('toggles check-offs, pays XP to the linked skill and keeps the global streak alive', async () => {
    const run = await createSkill(skillDraft, at(9, 8))
    const h = await createHabit(
      {
        title: 'Stretch',
        kind: 'do',
        icon: 'wind',
        color: '#34d399',
        schedule: { type: 'daily' },
        skillId: run.id,
        xp: 100,
      },
      at(9, 8),
    )
    const r = await toggleHabit(h.id, '2026-03-09', at(10))
    expect(r.checked).toBe(true)
    expect(r.gained.map((l) => l.level)).toEqual([2])
    await toggleHabit(h.id, TODAY, at(10, 13))

    let w = await loadWorld(TODAY)
    expect(w.habitStats.get(h.id)).toMatchObject({ current: 2, doneToday: true })
    expect(w.streak.current).toBe(2)
    expect(w.progress.skills.get(run.id)!.totalXp).toBe(200)

    const off = await toggleHabit(h.id, TODAY, at(10, 14))
    expect(off.checked).toBe(false)
    w = await loadWorld(TODAY)
    expect(w.habitStats.get(h.id)).toMatchObject({ current: 1, doneToday: false })

    await expect(toggleHabit(h.id, '2026-03-11', at(10))).rejects.toThrow('last 7 days')
    await expect(toggleHabit(h.id, '2026-03-01', at(10))).rejects.toThrow('last 7 days')
    expect(HABIT_EDIT_DAYS).toBe(7)

    await deleteHabit(h.id, at(10, 15))
    w = await loadWorld(TODAY)
    expect(w.habits).toEqual([])
    expect(w.progress.skills.get(run.id)!.totalXp).toBe(0)
  })

  it('validates drafts', async () => {
    const base = {
      title: 'x',
      icon: 'sun',
      color: '#fff',
      skillId: null,
      xp: 0,
      kind: 'do' as const,
    }
    await expect(createHabit({ ...base, title: '', schedule: { type: 'daily' } })).rejects.toThrow(
      'name',
    )
    await expect(
      createHabit({ ...base, schedule: { type: 'weekdays', days: [] } }),
    ).rejects.toThrow('day')
    await expect(createHabit({ ...base, schedule: { type: 'perWeek', times: 9 } })).rejects.toThrow(
      '1 and 7',
    )
  })
})

describe('migrations', () => {
  it('moves a stored "system" theme to the new dark default in v2', async () => {
    await db().delete()
    const v1 = new Dexie(MAIN_DB)
    v1.version(1).stores({ settings: 'key' })
    await v1.table('settings').put({
      key: 'settings',
      value: { theme: 'system', profile: { name: 'Old', avatar: 'owl', onboarded: true } },
      updatedAt: 1,
    })
    v1.close()

    await switchDatabase('other')
    await switchDatabase(MAIN_DB)
    expect(await getSettings()).toMatchObject({ theme: 'dark', profile: { name: 'Old' } })
  })
})
