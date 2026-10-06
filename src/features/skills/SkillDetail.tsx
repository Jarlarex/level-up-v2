import {
  ArrowLeftIcon,
  CheckIcon,
  PencilSimpleIcon,
  PlusIcon,
  PushPinIcon,
  StarIcon,
  TimerIcon,
  TrashIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Tabs } from '../../components/Tabs'
import { useUi } from '../../app/store'
import { useAction } from '../../app/useAction'
import { useUndoToast } from '../../app/useUndoToast'
import { useWorld } from '../../app/useWorld'
import {
  Button,
  EmptyState,
  Group,
  LevelRing,
  SectionHeading,
  Sheet,
  SkillIcon,
  TextInput,
} from '../../components/ui'
import { skills as skillRepo } from '../../data/repositories'
import { deleteSkill, prestigeSkill, setArchived, updateSkill } from '../../data/services'
import type { Skill } from '../../data/types'
import type { World } from '../../data/world'
import { MAX_LEVEL, RANKS, addDays, dayRange, nextRank, rankForLevel } from '../../engine'
import { formatDay, formatHours } from '../../lib/format'
import { NotFound } from '../placeholder/Placeholder'
import { StartTimerSheet } from '../timer/Timer'
import { SkillRow } from './SkillRow'
import { SkillEditor } from './SkillEditor'
import { SkillInsights } from './SkillInsights'
import { entrySummary, historyFor, viewFor } from '../../data/skillView'
import { LOCALE } from '../../skills/helpers'

type SkillTab = 'overview' | 'history' | 'records'
const TABS: { value: SkillTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'history', label: 'History' },
  { value: 'records', label: 'Records' },
]
const PAGE = 50

export function SkillDetail() {
  const { id } = useParams()
  const world = useWorld()
  const navigate = useNavigate()
  const openQuickLog = useUi((s) => s.openQuickLog)
  const undoToast = useUndoToast()
  const [editing, setEditing] = useState(false)
  const [timer, setTimer] = useState(false)
  const [prestiging, setPrestiging] = useState(false)
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((x) => x.value === params.get('tab'))
    ? (params.get('tab') as SkillTab)
    : 'overview'

  if (!world) return null
  const skill = world.skills.find((s) => s.id === id)
  if (!skill) return <NotFound />
  const p = world.progress.skills.get(skill.id)!
  const rank = rankForLevel(p.level.level)
  const next = nextRank(p.level.level)
  const children = world.skills.filter((s) => s.parentId === skill.id)
  const entries = world.entries
    .filter((e) => e.skillId === skill.id)
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey) || b.createdAt - a.createdAt)

  const { def, ctx } = viewFor(world, skill)
  const history = historyFor(world, skill.id)
  const hasDuration = def.fields.some((f) => f.type === 'duration')

  // Child skills move up a level; Undo puts the skill, its entries and its children back.
  const remove = async () => {
    const { undo } = await deleteSkill(skill.id)
    navigate('/skills')
    undoToast(
      `Deleted ${skill.name} and ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`,
      { undo },
      `${skill.name} restored`,
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="-mb-2 flex items-center justify-between">
        <Link
          to="/skills"
          className="text-muted hover:text-ink flex w-fit items-center gap-1 text-sm"
        >
          <ArrowLeftIcon aria-hidden className="size-4" /> Skills
        </Link>
        <button
          type="button"
          aria-pressed={!!skill.pinned}
          onClick={() => void updateSkill(skill.id, { pinned: !skill.pinned })}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm transition-colors ${skill.pinned ? 'text-ink bg-raised' : 'text-muted hover:text-ink'}`}
        >
          <PushPinIcon aria-hidden weight={skill.pinned ? 'fill' : 'regular'} className="size-4" />
          {skill.pinned ? 'Pinned to the log' : 'Pin to the log'}
        </button>
      </div>

      {skill.archived && (
        <section
          aria-label="Archived"
          className="bg-surface flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-group)] px-4 py-3"
        >
          <p className="text-muted text-sm">
            Archived: out of the log and suggestions. Its history and XP are kept.
          </p>
          <Button className="h-9" onClick={() => void setArchived(skill.id, false)}>
            Unarchive
          </Button>
        </section>
      )}

      <header className="flex items-center gap-5">
        <LevelRing
          level={p.level.level}
          progress={p.level.progress}
          color={skill.color}
          size={112}
          stroke={5}
          label={`Level ${p.level.level}`}
        />
        <div className="min-w-0 flex-1">
          <h1 className="font-display flex items-center gap-2 text-3xl font-bold">
            <SkillIcon icon={skill.icon} color={skill.color} size="lg" />
            <span className="truncate">{skill.name}</span>
          </h1>
          <p className="text-muted mt-0.5 text-sm">
            {[rank.name, world.categories.find((c) => c.id === skill.categoryId)?.name]
              .filter(Boolean)
              .join(' · ')}
            {p.prestige > 0 && (
              <span className="text-gold ml-2 inline-flex items-center gap-0.5">
                <StarIcon aria-hidden weight="fill" className="size-3.5" />
                <span className="font-num">{p.prestige}</span>
              </span>
            )}
          </p>
          <p className="text-faint mt-2 text-xs">
            {p.level.isMax ? (
              'Max level'
            ) : (
              <>
                <span className="font-num text-ink text-sm">
                  {Math.floor(p.level.xpIntoLevel).toLocaleString(LOCALE)}
                </span>{' '}
                of {p.level.xpForLevel.toLocaleString(LOCALE)} XP ·{' '}
                {Math.ceil(p.level.xpForLevel - p.level.xpIntoLevel).toLocaleString(LOCALE)} to
                level {p.level.level + 1}
              </>
            )}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => openQuickLog({ skillId: skill.id })}>
          <PlusIcon aria-hidden weight="bold" className="size-4" /> Log
        </Button>
        {hasDuration && (
          <Button onClick={() => setTimer(true)}>
            <TimerIcon aria-hidden className="size-4" /> Timer
          </Button>
        )}
        <Button onClick={() => setEditing(true)}>
          <PencilSimpleIcon aria-hidden className="size-4" /> Edit
        </Button>
        <Button
          variant="ghost"
          aria-label={`Delete ${skill.name}`}
          className="ml-auto"
          onClick={() => void remove()}
        >
          <TrashIcon aria-hidden className="size-4" />
        </Button>
        {p.level.level >= MAX_LEVEL && (
          <Button className="w-full" variant="primary" onClick={() => setPrestiging(true)}>
            <StarIcon aria-hidden weight="fill" className="size-4" /> Prestige
          </Button>
        )}
      </div>

      <Tabs
        label={`${skill.name} sections`}
        idBase="skill-tab"
        tabs={TABS}
        value={tab}
        onChange={(v) => {
          setParams(v === 'overview' ? {} : { tab: v }, { replace: true })
          // If the bar is stuck to the top, start the new tab at its top rather than mid-page.
          const bar = document.getElementById('skill-tab-overview')?.parentElement
          if (bar && bar.getBoundingClientRect().top <= 0) {
            const panel = document.getElementById('skill-tab-panel')
            const y =
              (panel?.getBoundingClientRect().top ?? 0) + window.scrollY - bar.offsetHeight - 8
            window.scrollTo({ top: Math.max(0, y) })
          }
        }}
      />

      <div
        id="skill-tab-panel"
        role="tabpanel"
        aria-labelledby={`skill-tab-${tab}`}
        className="-mt-2 flex flex-col gap-6"
      >
        {tab === 'overview' && (
          <>
            <dl
              className={`divide-line grid divide-x ${p.totalMinutes ? 'grid-cols-3' : 'grid-cols-2'}`}
            >
              <Stat label="Total XP" value={Math.round(p.totalXp).toLocaleString(LOCALE)} />
              {p.totalMinutes > 0 && <Stat label="Time" value={formatHours(p.totalMinutes)} />}
              <Stat label="Entries" value={String(p.entryCount)} />
            </dl>
            <XpChart world={world} skill={skill} />
            <SkillInsights
              part="overview"
              def={def}
              ctx={ctx}
              history={history}
              weekStartsOn={world.settings.weekStartsOn}
            />
            {children.length > 0 && (
              <section aria-labelledby="children-heading">
                <SectionHeading id="children-heading">Sub-skills</SectionHeading>
                <Group>
                  {children.map((c) => (
                    <li key={c.id}>
                      <SkillRow world={world} skill={c} />
                    </li>
                  ))}
                </Group>
              </section>
            )}
            <Notes skill={skill} />
          </>
        )}

        {tab === 'history' && (
          <ActivityList
            world={world}
            entries={entries}
            onOpen={(id) => openQuickLog({ entryId: id })}
          />
        )}

        {tab === 'records' && (
          <>
            <SkillInsights
              part="records"
              def={def}
              ctx={ctx}
              history={history}
              weekStartsOn={world.settings.weekStartsOn}
            />
            <Roadmap skill={skill} level={p.level.level} />
            {next && (
              <p className="text-muted -mt-4 text-sm">
                {next.name} at level {next.minLevel}.
              </p>
            )}
          </>
        )}
      </div>

      <SkillEditor world={world} skill={skill} open={editing} onClose={() => setEditing(false)} />
      <StartTimerSheet skillId={skill.id} open={timer} onClose={() => setTimer(false)} />
      <PrestigeSheet
        skill={skill}
        stars={p.prestige}
        bonus={world.config.prestigeBonusPerStar}
        open={prestiging}
        onClose={() => setPrestiging(false)}
      />
    </div>
  )
}

/** Every entry, newest first, fifty at a time. */
function ActivityList({
  world,
  entries,
  onOpen,
}: {
  world: World
  entries: World['entries']
  onOpen: (id: string) => void
}) {
  const [shown, setShown] = useState(PAGE)
  if (!entries.length) {
    return (
      <EmptyState>Nothing logged yet. Your first entry gets a first-of-the-day bonus.</EmptyState>
    )
  }
  return (
    <section aria-label="Activity" className="flex flex-col gap-3">
      <ul className="divide-line bg-surface divide-y rounded-[var(--radius-group)]">
        {entries.slice(0, shown).map((e) => (
          <li key={e.id}>
            <button
              type="button"
              onClick={() => onOpen(e.id)}
              className="hover:bg-raised/60 flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition-colors"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {entrySummary(world, e) || 'Session'}
                </span>
                <span className="text-faint block truncate text-xs">
                  {formatDay(e.dayKey, world.today)}
                  {e.difficulty !== 'normal' && ` · ${e.difficulty}`}
                  {e.note && ` · ${e.note}`}
                </span>
              </span>
              <span className="font-num text-xp shrink-0 text-base">
                +{world.progress.entryXp.get(e.id)?.total ?? 0}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {entries.length > shown && (
        <Button className="self-center" onClick={() => setShown((n) => n + PAGE)}>
          Show {Math.min(PAGE, entries.length - shown)} more
        </Button>
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="text-muted text-xs font-medium">{label}</dt>
      <dd className="font-num mt-0.5 truncate text-xl">{value}</dd>
    </div>
  )
}

/** Own XP per day for the last 30 days, as simple bars with a text alternative. */
function XpChart({ world, skill }: { world: World; skill: Skill }) {
  const days = dayRange(addDays(world.today, -29), world.today)
  const byDay = new Map<string, number>()
  for (const e of world.entries) {
    if (e.skillId !== skill.id) continue
    byDay.set(e.dayKey, (byDay.get(e.dayKey) ?? 0) + (world.progress.entryXp.get(e.id)?.total ?? 0))
  }
  const values = days.map((d) => byDay.get(d) ?? 0)
  const max = Math.max(1, ...values)
  const total = values.reduce((a, b) => a + b, 0)
  const activeDays = values.filter(Boolean).length

  return (
    <section
      aria-labelledby="chart-heading"
      className="bg-surface rounded-[var(--radius-group)] p-4"
    >
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="chart-heading" className="text-sm font-semibold">
          Last 30 days
        </h2>
        <p className="text-muted text-xs tabular-nums">
          {total.toLocaleString(LOCALE)} XP · {activeDays} active{' '}
          {activeDays === 1 ? 'day' : 'days'}
        </p>
      </div>
      <div aria-hidden className="flex h-20 items-end gap-[3px]">
        {values.map((v, i) => (
          <div
            key={days[i]}
            title={`${days[i]}: ${v} XP`}
            className="flex-1 rounded-sm"
            style={{
              height: v ? `${Math.max(8, (v / max) * 100)}%` : '3px',
              backgroundColor: v ? skill.color : 'var(--raised)',
            }}
          />
        ))}
      </div>
    </section>
  )
}

function Roadmap({ skill, level }: { skill: Skill; level: number }) {
  const [adding, setAdding] = useState(false)
  const [noteLevel, setNoteLevel] = useState(String(Math.min(99, level + 5)))
  const [noteText, setNoteText] = useState('')

  const saveMilestone = async () => {
    const lv = Math.round(Number(noteLevel))
    if (!noteText.trim() || !(lv >= 2 && lv <= 99)) return
    const milestones = [
      ...skill.milestones.filter((m) => m.level !== lv),
      { level: lv, note: noteText.trim() },
    ].sort((a, b) => a.level - b.level)
    await skillRepo.update(skill.id, { milestones })
    setAdding(false)
    setNoteText('')
  }
  const removeMilestone = (lv: number) =>
    skillRepo.update(skill.id, { milestones: skill.milestones.filter((m) => m.level !== lv) })

  const stops = [
    ...RANKS.map((r) => ({ level: r.minLevel, label: r.name, kind: 'rank' as const })),
    ...skill.milestones.map((m) => ({ level: m.level, label: m.note, kind: 'milestone' as const })),
  ].sort((a, b) => a.level - b.level || (a.kind === 'rank' ? -1 : 1))

  return (
    <section aria-labelledby="roadmap-heading">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="roadmap-heading" className="font-display text-lg font-semibold">
          Roadmap
        </h2>
        <Button variant="ghost" className="h-8" onClick={() => setAdding((a) => !a)}>
          <PlusIcon aria-hidden className="size-4" /> Milestone
        </Button>
      </div>
      {adding && (
        <form
          className="mb-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void saveMilestone()
          }}
        >
          <TextInput
            aria-label="Milestone level"
            type="number"
            min={2}
            max={99}
            className="w-20"
            value={noteLevel}
            onChange={(e) => setNoteLevel(e.target.value)}
          />
          <TextInput
            aria-label="Milestone"
            placeholder="e.g. Play a song for friends"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            autoFocus
          />
          <Button type="submit" variant="primary" aria-label="Save milestone">
            <CheckIcon aria-hidden className="size-4" />
          </Button>
        </form>
      )}
      <ol className="border-line ml-2 border-l">
        {stops.map((s) => {
          const reached = level >= s.level
          return (
            <li
              key={`${s.kind}-${s.level}`}
              className="relative flex items-center gap-3 py-1.5 pl-5 text-sm"
            >
              <span
                aria-hidden
                className="absolute -left-[5px] size-2.5 rounded-full"
                style={{ backgroundColor: reached ? skill.color : 'var(--line)' }}
              />
              <span className="text-faint w-8 shrink-0 text-xs tabular-nums">{s.level}</span>
              <span
                className={`flex-1 ${s.kind === 'rank' ? 'font-medium' : 'italic'} ${reached ? '' : 'text-muted'}`}
              >
                {s.label}
                <span className="sr-only">{reached ? ' (reached)' : ''}</span>
              </span>
              {s.kind === 'milestone' && (
                <button
                  type="button"
                  aria-label={`Remove milestone ${s.label}`}
                  onClick={() => void removeMilestone(s.level)}
                  className="text-faint hover:text-ink p-1"
                >
                  <XIcon aria-hidden className="size-3.5" />
                </button>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Notes({ skill }: { skill: Skill }) {
  const [text, setText] = useState(skill.notes)
  return (
    <section aria-labelledby="notes-heading">
      <h2 id="notes-heading" className="font-display mb-2 text-lg font-semibold">
        Notes
      </h2>
      <textarea
        aria-labelledby="notes-heading"
        rows={3}
        value={text}
        placeholder="Goals, routines, things to remember…"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text !== skill.notes && void skillRepo.update(skill.id, { notes: text })}
        className="bg-surface placeholder:text-faint w-full rounded-[var(--radius-group)] p-3 text-base sm:text-sm"
      />
    </section>
  )
}

function PrestigeSheet({
  skill,
  stars,
  bonus,
  open,
  onClose,
}: {
  skill: Skill
  stars: number
  bonus: number
  open: boolean
  onClose: () => void
}) {
  const run = useAction()
  const toast = useUi((s) => s.toast)
  const next = stars + 1
  const confirm = async () => {
    const diff = await run(() => prestigeSkill(skill.id))
    if (diff) toast(`${skill.name} earned prestige star ${next}`, 'gold')
    onClose()
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Prestige ${skill.name}`}
      footer={
        <>
          <Button onClick={onClose}>Not yet</Button>
          <Button variant="primary" className="flex-1" onClick={() => void confirm()}>
            <StarIcon aria-hidden className="size-4" /> Prestige
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-gold flex gap-1" aria-hidden>
          {Array.from({ length: next }, (_, i) => (
            <StarIcon key={i} weight="fill" className="size-6" />
          ))}
        </p>
        <p>
          You reached level 99. Start again from level 1 with prestige star {next} and a permanent{' '}
          <strong>+{Math.round(next * bonus * 100)}% XP</strong> on every {skill.name} entry.
        </p>
        <ul className="text-muted list-disc pl-5 text-left text-sm">
          <li>Your total XP, history and personal bests are kept.</li>
          <li>Your character level never goes down: each star counts as a full 98 levels.</li>
          <li>You can level all the way to 99 again and keep going.</li>
        </ul>
      </div>
    </Sheet>
  )
}
