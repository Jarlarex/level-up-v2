import { ACHIEVEMENTS } from '../content/achievements'
import { getSettings, purchases, rewards, updateSettings } from './repositories'
import { commit, type ChangeDiff } from './services'
import type { Reward } from './types'
import { Snapshot, type Undoable } from './undo'
import { loadWorld } from './world'
import { currentDay } from './today'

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
export async function deleteReward(id: string, now = Date.now()): Promise<Undoable> {
  const snapshot = new Snapshot()
  await snapshot.keep('rewards', [id])
  await rewards.remove(id, now)
  return { undo: () => snapshot.restore() }
}

export class NotEnoughGoldError extends Error {
  readonly short: number
  constructor(short: number) {
    super(`You need ${short} more gold.`)
    this.short = short
  }
}

export async function buyReward(
  rewardId: string,
  now = Date.now(),
): Promise<ChangeDiff & Undoable> {
  let purchaseId = ''
  const today = await currentDay(now)
  const { diff } = await commit(now, async (before) => {
    const reward = before.rewards.find((r) => r.id === rewardId)
    if (!reward) throw new Error('Reward not found')
    if (before.gold.balance < reward.price) {
      throw new NotEnoughGoldError(reward.price - before.gold.balance)
    }
    const p = await purchases.create(
      {
        rewardId,
        title: reward.title,
        price: reward.price,
        dayKey: today,
        refundedAt: null,
      },
      now,
    )
    purchaseId = p.id
  })
  // Undoing a purchase takes it off the list entirely, rather than recording a refund.
  const undo = async (at = Date.now()) =>
    (await commit(at, () => purchases.remove(purchaseId, at))).diff
  return { ...diff, undo }
}

/** Gives the gold back. Achievements already unlocked by the purchase stay unlocked. */
export async function refundPurchase(id: string, now = Date.now()): Promise<ChangeDiff & Undoable> {
  const snapshot = new Snapshot()
  const { diff } = await commit(now, async () => {
    const p = await purchases.get(id)
    if (!p || p.refundedAt !== null) throw new Error('This purchase can’t be refunded.')
    await snapshot.keep('purchases', [id])
    await purchases.update(id, { refundedAt: now }, now)
  })
  return { ...diff, undo: () => snapshot.restore() }
}

/** Titles come from unlocked achievements; null takes the title off. */
export async function equipTitle(achievementId: string | null, now = Date.now()) {
  if (achievementId !== null) {
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId)
    const world = await loadWorld(await currentDay(now))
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
