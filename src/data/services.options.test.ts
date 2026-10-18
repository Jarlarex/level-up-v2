import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { skills } from './repositories'
import { addSkillOption, createSkill, type SkillDraft } from './services'

const readingDraft: SkillDraft = {
  name: 'Reading',
  icon: 'book',
  color: '#9a74a6',
  categoryId: null,
  mode: 'amount',
  unit: 'pages',
  xpPerUnit: 3,
  difficulty: 'normal',
  rustEnabled: true,
  weights: {},
  definitionKey: 'reading',
}

const genres = async (id: string) =>
  ((await skills.get(id))!.config?.options?.genre ?? []).map((o) => o.label)

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('addSkillOption', () => {
  it("adds a tag after the definition's defaults and returns its value", async () => {
    const s = await createSkill(readingDraft)
    expect(await addSkillOption(s.id, 'genre', 'Horror')).toBe('horror')
    expect(await genres(s.id)).toEqual([
      'Fiction',
      'Non-fiction',
      'Biography',
      'Faith',
      'Self-development',
      'History',
      'Science',
      'Poetry',
      'Horror',
    ])
  })

  it('returns the existing tag for a label already on the list, in any case', async () => {
    const s = await createSkill(readingDraft)
    expect(await addSkillOption(s.id, 'genre', 'science')).toBe('science')
    await addSkillOption(s.id, 'genre', 'Horror')
    expect(await addSkillOption(s.id, 'genre', 'HORROR')).toBe('horror')
    expect((await genres(s.id)).filter((l) => l.toLowerCase() === 'horror')).toHaveLength(1)
  })

  it('keeps stored values unique when two labels slug the same', async () => {
    const s = await createSkill(readingDraft)
    expect(await addSkillOption(s.id, 'genre', 'Sci Fi')).toBe('sci-fi')
    expect(await addSkillOption(s.id, 'genre', 'Sci-Fi!')).toBe('sci-fi-2')
  })

  it('refuses a blank tag', async () => {
    const s = await createSkill(readingDraft)
    await expect(addSkillOption(s.id, 'genre', '   ')).rejects.toThrow()
  })
})
