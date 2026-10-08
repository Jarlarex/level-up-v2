import {
  ArrowCounterClockwiseIcon,
  CoinsIcon,
  PencilSimpleIcon,
  PlusIcon,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { useUi } from '../../app/store'
import { useAction } from '../../app/useAction'
import { useUndoToast } from '../../app/useUndoToast'
import { useWorld } from '../../app/useWorld'
import {
  Button,
  EmptyState,
  Field,
  Group,
  Sheet,
  SheetForm,
  SkillIcon,
  TextInput,
} from '../../components/ui'
import { useIconSet } from '../../skills/icons'
import { REWARD_IDEAS } from '../../content/rewards'
import {
  buyReward,
  createReward,
  deleteReward,
  refundPurchase,
  updateReward,
  type RewardDraft,
} from '../../data/shop'
import type { Reward } from '../../data/types'
import { formatDay } from '../../lib/format'
import { LOCALE } from '../../lib/locale'

export function ShopScreen() {
  const world = useWorld()
  const run = useAction()
  const toast = useUi((s) => s.toast)
  const undoToast = useUndoToast()
  const [editing, setEditing] = useState<Reward | 'new' | null>(null)
  if (!world) return null

  const list = world.rewards.filter((r) => !r.archived).sort((a, b) => a.price - b.price)
  const history = [...world.purchases].sort((a, b) => b.createdAt - a.createdAt)

  const buy = async (r: Reward) => {
    const result = await run(() => buyReward(r.id))
    if (result) undoToast(`Bought “${r.title}” for ${r.price} gold`, result, 'Purchase undone')
  }
  const refund = async (id: string, title: string, price: number) => {
    const result = await run(() => refundPurchase(id))
    if (result) undoToast(`Refunded “${title}”, +${price} gold`, result, 'Refund undone')
  }
  const removeReward = async (r: Reward) => {
    const result = await run(() => deleteReward(r.id))
    if (result) undoToast(`Deleted “${r.title}”`, result)
  }

  const addIdeas = async () => {
    for (const idea of REWARD_IDEAS) await createReward({ ...idea, notes: '' })
    toast('Added some ideas. Edit the prices to suit you.')
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Reward shop</h1>
          <p className="text-gold flex items-center gap-1.5 text-sm font-semibold">
            <CoinsIcon aria-hidden className="size-4" /> {world.gold.balance.toLocaleString(LOCALE)}{' '}
            gold
          </p>
        </div>
        <Button variant="primary" onClick={() => setEditing('new')}>
          <PlusIcon aria-hidden className="size-4" /> New reward
        </Button>
      </header>

      {list.length === 0 ? (
        <EmptyState
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => setEditing('new')}>
                Add a reward
              </Button>
              <Button onClick={() => void addIdeas()}>Add some ideas</Button>
            </div>
          }
        >
          Set real-life treats and give them a price. Earn gold by levelling up, completing quests
          and unlocking achievements, then spend it here.
        </EmptyState>
      ) : (
        <Group>
          {list.map((r) => {
            const affordable = world.gold.balance >= r.price
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <SkillIcon icon={r.icon} color="var(--brass)" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.title}</p>
                  <p className="text-gold flex items-center gap-1 text-sm tabular-nums">
                    <CoinsIcon aria-hidden className="size-3.5" /> {r.price}
                    {!affordable && (
                      <span className="text-faint ml-1 text-xs">
                        · {r.price - world.gold.balance} to go
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Edit ${r.title}`}
                  onClick={() => setEditing(r)}
                  className="text-faint hover:text-ink rounded-lg p-2"
                >
                  <PencilSimpleIcon aria-hidden className="size-4" />
                </button>
                <Button variant="secondary" disabled={!affordable} onClick={() => void buy(r)}>
                  Buy
                </Button>
              </li>
            )
          })}
        </Group>
      )}

      {history.length > 0 && (
        <section aria-labelledby="history-heading">
          <h2 id="history-heading" className="font-display mb-2 text-lg font-semibold">
            Purchases
          </h2>
          <ul className="divide-line bg-surface divide-y rounded-[var(--radius-group)]">
            {history.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className={`flex-1 ${p.refundedAt ? 'text-faint line-through' : ''}`}>
                  {p.title}
                </span>
                <span className="text-faint text-xs">{formatDay(p.dayKey, world.today)}</span>
                <span className="text-gold w-14 text-right tabular-nums">−{p.price}</span>
                {p.refundedAt === null ? (
                  <button
                    type="button"
                    aria-label={`Refund ${p.title}`}
                    title="Refund"
                    onClick={() => void refund(p.id, p.title, p.price)}
                    className="text-faint hover:text-ink rounded p-1"
                  >
                    <ArrowCounterClockwiseIcon aria-hidden className="size-4" />
                  </button>
                ) : (
                  <span className="text-faint text-xs">Refunded</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <RewardEditor
        reward={editing === 'new' ? undefined : (editing ?? undefined)}
        open={editing !== null}
        onClose={() => setEditing(null)}
        onDelete={(r) => void removeReward(r)}
      />
    </div>
  )
}

function RewardEditor({
  reward,
  open,
  onClose,
  onDelete,
}: {
  reward?: Reward
  open: boolean
  onClose: () => void
  onDelete: (r: Reward) => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={reward ? 'Edit reward' : 'New reward'}
      layout="fill"
    >
      {open && <RewardForm reward={reward} onClose={onClose} onDelete={onDelete} />}
    </Sheet>
  )
}

function RewardForm({
  reward,
  onClose,
  onDelete,
}: {
  reward?: Reward
  onClose: () => void
  onDelete: (r: Reward) => void
}) {
  const [d, setD] = useState<RewardDraft>(
    reward ?? { title: '', icon: 'gift', price: 100, notes: '' },
  )
  const icons = useIconSet()
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    try {
      if (reward) await updateReward(reward.id, d)
      else await createReward(d)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.')
    }
  }

  return (
    <SheetForm
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      footer={
        <>
          {error && (
            <p role="alert" className="text-danger basis-full text-sm">
              {error}
            </p>
          )}
          {reward && (
            <Button
              variant="danger"
              onClick={() => {
                // Past purchases keep their snapshot, and Undo brings the reward back.
                onDelete(reward)
                onClose()
              }}
            >
              Delete
            </Button>
          )}
          <Button type="submit" variant="primary" className="flex-1">
            {reward ? 'Save' : 'Add reward'}
          </Button>
        </>
      }
    >
      <Field label="Reward">
        {(p) => (
          <TextInput
            {...p}
            data-autofocus
            maxLength={60}
            placeholder="e.g. Takeaway night"
            value={d.title}
            onChange={(e) => setD({ ...d, title: e.target.value })}
          />
        )}
      </Field>
      <Field label="Price in gold" hint="As a guide, levelling a skill from 9 to 10 pays 100 gold.">
        {(p) => (
          <TextInput
            {...p}
            type="number"
            min={1}
            step={1}
            value={d.price}
            onChange={(e) => setD({ ...d, price: Number(e.target.value) })}
          />
        )}
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Icon</legend>
        <div aria-busy={!icons} className="grid min-h-72 grid-cols-9 gap-1">
          {Object.entries(icons ?? {}).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              aria-pressed={d.icon === key}
              onClick={() => setD({ ...d, icon: key })}
              className={`flex aspect-square items-center justify-center rounded-lg ${d.icon === key ? 'bg-gold/15 text-gold' : 'text-muted hover:bg-raised'}`}
            >
              <Icon aria-hidden className="size-4" />
            </button>
          ))}
        </div>
      </fieldset>
    </SheetForm>
  )
}
