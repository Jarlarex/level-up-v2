import { beforeEach, describe, expect, it } from 'vitest'
import { MAIN_DB, db, switchDatabase } from './db'
import { attachPhoto, getPhoto, removePhoto } from './photos'
import { entries } from './repositories'
import { createSkill, logEntry, type SkillDraft } from './services'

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

const jpeg = (bytes: string) => new Blob([bytes], { type: 'image/jpeg' })

async function entryWithoutPhoto() {
  const s = await createSkill(guitar)
  const { record } = await logEntry(
    { skillId: s.id, minutes: 30 },
    new Date(2026, 2, 10, 9).getTime(),
  )
  return record
}

beforeEach(async () => {
  await switchDatabase(MAIN_DB)
  await db().delete()
  await db().open()
})

describe('photos', () => {
  it('attaches a photo and points the entry at it', async () => {
    const entry = await entryWithoutPhoto()
    const photo = await attachPhoto(entry.id, jpeg('one'))
    expect((await entries.get(entry.id))?.photoId).toBe(photo.id)
    expect((await getPhoto(photo.id))?.entryId).toBe(entry.id)
  })

  it('replaces a previous photo, leaving the old one tombstoned', async () => {
    const entry = await entryWithoutPhoto()
    const first = await attachPhoto(entry.id, jpeg('one'))
    const second = await attachPhoto(entry.id, jpeg('two'))
    expect((await entries.get(entry.id))?.photoId).toBe(second.id)
    expect(await getPhoto(first.id)).toBeUndefined()
    // Tombstoned, not hard-deleted: the row is still there, with a deletion time.
    expect((await db().photos.get(first.id))?.deletedAt).toBeTypeOf('number')
  })

  it('removing clears the entry and hides the photo', async () => {
    const entry = await entryWithoutPhoto()
    const photo = await attachPhoto(entry.id, jpeg('one'))
    await removePhoto(entry.id)
    expect((await entries.get(entry.id))?.photoId).toBeUndefined()
    expect(await getPhoto(photo.id)).toBeUndefined()
  })

  it('removing from an entry with no photo is a no-op', async () => {
    const entry = await entryWithoutPhoto()
    await expect(removePhoto(entry.id)).resolves.toBeUndefined()
  })
})
