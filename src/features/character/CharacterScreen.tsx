import {
  CaretRightIcon,
  ChartBarIcon,
  GearIcon,
  PencilSimpleIcon,
  StorefrontIcon,
  TrophyIcon,
} from '@phosphor-icons/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAction } from '../../app/useAction'
import { useWorld } from '../../app/useWorld'
import { Radar } from '../../components/Radar'
import { AvatarPicker } from '../../components/AvatarPicker'
import { Avatar, Group, SectionHeading, Sheet } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { CLASSES } from '../../content/classes'
import { getSettings, updateSettings } from '../../data/repositories'
import { equipTitle, titleFor } from '../../data/shop'
import type { World } from '../../data/world'
import { ATTRIBUTES } from '../../engine'
import { formatHours } from '../../lib/format'
import { ATTRIBUTE_LABELS } from '../../content/attributes'
import { SkillRow } from '../skills/SkillRow'
import { LOCALE } from '../../lib/locale'

export function CharacterScreen() {
  const world = useWorld()
  const [editing, setEditing] = useState(false)
  if (!world) return null

  const {
    settings,
    character,
    attributes,
    characterClass,
    achievementStats: st,
    gold,
    streak,
  } = world
  const cls = CLASSES[characterClass]
  // Scale to the strongest attribute so the shape is readable from day one.
  const radarMax = Math.min(
    100,
    Math.max(20, Math.ceil(Math.max(...Object.values(attributes)) / 10) * 10),
  )
  const title = titleFor(settings.profile.titleId)
  const totalXp = [...world.progress.skills.values()].reduce((sum, p) => sum + p.totalXp, 0)
  const showcase = [...world.skills]
    .sort(
      (a, b) =>
        (world.progress.skills.get(b.id)?.totalXp ?? 0) -
        (world.progress.skills.get(a.id)?.totalXp ?? 0),
    )
    .slice(0, 3)
  // Short labels: each cell is half a phone wide, and the value must stay on one line.
  const lifetime: [string, string][] = [
    ['Total XP', Math.round(totalXp).toLocaleString(LOCALE)],
    ['Time practised', formatHours(st.minutes)],
    ['Entries', st.entries.toLocaleString(LOCALE)],
    ['Active days', st.activeDays.toLocaleString(LOCALE)],
    ['Best streak', `${streak.longest} ${streak.longest === 1 ? 'day' : 'days'}`],
    ['Quests done', st.questsCompleted.toLocaleString(LOCALE)],
    ['Habit ticks', st.habitChecks.toLocaleString(LOCALE)],
    [
      'Gold earned',
      (gold.fromLevels + gold.fromQuests + gold.fromAchievements).toLocaleString(LOCALE),
    ],
  ]

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-start gap-4">
        <Avatar avatar={settings.profile.avatar} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-3xl font-bold">
            {settings.profile.name || 'Adventurer'}
          </h1>
          <p className="text-muted text-sm">{title ?? 'No title yet'}</p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-muted hover:text-ink mt-1 flex items-center gap-1 text-sm transition-colors"
          >
            <PencilSimpleIcon aria-hidden className="size-3.5" /> Edit profile
          </button>
        </div>
        <div className="text-right">
          <p className="font-num text-6xl leading-none">{character.level}</p>
          <p className="text-faint mt-1 text-xs">character level</p>
        </div>
        {/* On a phone this is the way into Settings: the sidebar that lists it is desktop-only. */}
        <Link
          to="/settings"
          aria-label="Settings"
          className="text-muted hover:bg-raised hover:text-ink -mt-2 -mr-2 rounded-full p-2 transition-colors"
        >
          <GearIcon aria-hidden className="size-5" />
        </Link>
      </header>

      <section
        aria-labelledby="class-heading"
        className="grid items-center gap-2 sm:grid-cols-[1fr_auto]"
      >
        <div>
          <p className="text-muted text-sm font-medium">Your class</p>
          <h2 id="class-heading" className="font-display text-2xl font-bold">
            {cls.name}
          </h2>
          <p className="text-muted mt-1 max-w-sm text-sm">{cls.description}</p>
          <dl className="mt-5 grid grid-cols-2 gap-x-8 text-sm">
            {ATTRIBUTES.map((a) => (
              <div
                key={a}
                className="border-line flex items-baseline justify-between gap-2 border-b py-1.5"
              >
                <dt className="text-muted">{ATTRIBUTE_LABELS[a]}</dt>
                <dd className="font-num text-base">{Math.floor(attributes[a])}</dd>
              </div>
            ))}
          </dl>
        </div>
        <figure className="flex flex-col items-center">
          <Radar
            values={ATTRIBUTES.map((a) => attributes[a])}
            labels={ATTRIBUTES.map((a) => ATTRIBUTE_LABELS[a].slice(0, 3))}
            max={radarMax}
          />
          <figcaption className="text-faint text-xs">Scale 0–{radarMax}</figcaption>
        </figure>
      </section>

      {showcase.length > 0 && (
        <section aria-labelledby="showcase-heading">
          <SectionHeading id="showcase-heading">Strongest skills</SectionHeading>
          <Group>
            {showcase.map((s) => (
              <li key={s.id}>
                <SkillRow world={world} skill={s} />
              </li>
            ))}
          </Group>
        </section>
      )}

      <Group>
        <li>
          <Link
            to="/insights"
            className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <ChartBarIcon aria-hidden weight="duotone" className="text-muted size-5" />
            <span className="flex-1 font-semibold">Insights</span>
            <span className="text-muted text-sm">Journal, review, tree</span>
            <CaretRightIcon aria-hidden className="text-faint size-4" />
          </Link>
        </li>
        <li>
          <Link
            to="/achievements"
            className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <TrophyIcon aria-hidden weight="duotone" className="text-muted size-5" />
            <span className="flex-1 font-semibold">Achievements</span>
            <span className="text-muted text-sm">
              <span className="font-num text-ink text-base">{world.unlocked.size}</span> of{' '}
              {ACHIEVEMENTS.length}
            </span>
            <CaretRightIcon aria-hidden className="text-faint size-4" />
          </Link>
        </li>
        <li>
          <Link
            to="/shop"
            className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <StorefrontIcon aria-hidden weight="duotone" className="text-muted size-5" />
            <span className="flex-1 font-semibold">Reward shop</span>
            <span className="font-num text-gold text-base">
              {gold.balance.toLocaleString(LOCALE)}
            </span>
            <CaretRightIcon aria-hidden className="text-faint size-4" />
          </Link>
        </li>
        <li>
          <Link
            to="/settings"
            className="hover:bg-raised/60 flex items-center gap-3 px-4 py-3.5 transition-colors"
          >
            <GearIcon aria-hidden weight="duotone" className="text-muted size-5" />
            <span className="flex-1 font-semibold">Settings</span>
            <span className="text-muted text-sm">Theme, backup, reminders</span>
            <CaretRightIcon aria-hidden className="text-faint size-4" />
          </Link>
        </li>
      </Group>

      <section aria-labelledby="lifetime-heading">
        <SectionHeading id="lifetime-heading">Lifetime</SectionHeading>
        <dl className="bg-surface grid grid-cols-2 rounded-[var(--radius-group)] px-4 py-1">
          {lifetime.map(([label, value], i) => (
            <div
              key={label}
              className={`flex items-baseline justify-between gap-2 py-2.5 ${i % 2 === 0 ? 'pr-4' : 'border-line border-l pl-4'} ${i >= 2 ? 'border-line border-t' : ''}`}
            >
              <dt className="text-muted text-sm">{label}</dt>
              <dd className="font-num text-base whitespace-nowrap">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ProfileSheet world={world} open={editing} onClose={() => setEditing(false)} />
    </div>
  )
}

function ProfileSheet({
  world,
  open,
  onClose,
}: {
  world: World
  open: boolean
  onClose: () => void
}) {
  const run = useAction()
  const titles = ACHIEVEMENTS.filter((a) => a.title && world.unlocked.has(a.id))
  const profile = world.settings.profile
  const [name, setName] = useState(profile.name)

  const setAvatar = async (avatar: string) => {
    const s = await getSettings()
    await updateSettings({ profile: { ...s.profile, avatar } })
  }
  const saveName = async () => {
    const s = await getSettings()
    if (name.trim() && name.trim() !== s.profile.name) {
      await updateSettings({ profile: { ...s.profile, name: name.trim() } })
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        void saveName()
        onClose()
      }}
      title="Profile"
    >
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Name
          <input
            data-autofocus
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => void saveName()}
            className="bg-bg border-line h-10 rounded-lg border px-3 text-base font-normal sm:text-sm"
          />
        </label>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Avatar</legend>
          <AvatarPicker value={profile.avatar} onChange={(k) => void setAvatar(k)} />
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Title</legend>
          {titles.length === 0 ? (
            <p className="text-muted text-sm">
              Some achievements grant a title. Earn one to show it here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {[
                { id: null, title: 'None' },
                ...titles.map((t) => ({ id: t.id, title: t.title! })),
              ].map((t) => (
                <button
                  key={t.id ?? 'none'}
                  type="button"
                  aria-pressed={(profile.titleId ?? null) === t.id}
                  onClick={() => void run(() => equipTitle(t.id))}
                  className={`rounded-full border px-3 py-1.5 text-sm ${(profile.titleId ?? null) === t.id ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted'}`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          )}
        </fieldset>
      </div>
    </Sheet>
  )
}
