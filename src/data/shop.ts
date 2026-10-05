import { ACHIEVEMENTS } from '../content/achievements'
import { localDayKey } from '../engine'
import { getSettings, purchases, rewards, updateSettings } from './repositories'
import { commit, type ChangeDiff } from './services'
import type { Reward } from './types'
import { loadWorld } from './world'

export type RewardDraft = Pick<Reward, 'title' | 'icon' | 'price' | 'notes'>

function validate(d: RewardDraft) {
  if (!d.title.trim()) throw new Error('Give the reward a name.')
  if (!(Number.isInteger(d.price) && d.price > 0))
    throw new Error('Price must be a whole number above zero.')
}

export async function createReward(draft: RewardDraft, now = Date.now()): Promise<Reward> {
  validate(draft)
  return rewards.create({ ...draft, title: draft.title.trim(), archived: false }, now)
}

export async function updateReward(id: string, draft: RewardDraft, now = Date.now()) {
  validate(draft)
  return rewards.update(id, { ...draft, title: draft.title.trim() }, now)
}

/** Past purchases keep their snapshot, so deleting a reward doesn't change history or gold. */
export async function deleteReward(id: string, now = Date.now()) {
  await rewards.remove(id, now)
}

export class NotEnoughGoldError extends Error {
  readonly short: number
  constructor(short: number) {
    super(`You need ${short} more gold.`)
    this.short = short
  }
}

export async function buyReward(rewardId: string, now = Date.now()): Promise<ChangeDiff> {
  return (
    await commit(now, async (before) => {
      const reward = before.rewards.find((r) => r.id === rewardId)
      if (!reward) throw new Error('Reward not found')
      if (before.gold.balance < reward.price) {
        throw new NotEnoughGoldError(reward.price - before.gold.balance)
      }
      await purchases.create(
        {
          rewardId,
          title: reward.title,
          price: reward.price,
          dayKey: localDayKey(now),
          refundedAt: null,
        },
        now,
      )
    })
  ).diff
}

/** Gives the gold back. Achievements already unlocked by the purchase stay unlocked. */
export async function refundPurchase(id: string, now = Date.now()): Promise<ChangeDiff> {
  return (
    await commit(now, async () => {
      const p = await purchases.get(id)
      if (!p || p.refundedAt !== null) throw new Error('This purchase can’t be refunded.')
      await purchases.update(id, { refundedAt: now }, now)
    })
  ).diff
}

/** Titles come from unlocked achievements; null takes the title off. */
export async function equipTitle(achievementId: string | null, now = Date.now()) {
  if (achievementId !== null) {
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId)
    const world = await loadWorld(localDayKey(now))
    if (!def?.title || !world.unlocked.has(achievementId)) {
      throw new Error('That title hasn’t been earned yet.')
    }
  }
  const { profile } = await getSettings()
  await updateSettings({ profile: { ...profile, titleId: achievementId } })
}

export function titleFor(titleId: string | null | undefined): string | null {
  return ACHIEVEMENTS.find((a) => a.id === titleId)?.title ?? null
}
