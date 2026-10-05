import { ArrowRight, Coins, Pencil, Star } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAction } from '../../app/useAction'
import { useWorld } from '../../app/useWorld'
import { Radar } from '../../components/Radar'
import { Button, Sheet, SkillIcon, XpBar } from '../../components/ui'
import { ACHIEVEMENTS } from '../../content/achievements'
import { AVATARS, avatarFor } from '../../content/avatars'
import { CLASSES } from '../../content/classes'
import { getSettings, updateSettings } from '../../data/repositories'
import { equipTitle, titleFor } from '../../data/shop'
import type { World } from '../../data/world'
import { ATTRIBUTES, rankForLevel } from '../../engine'
import { formatHours } from '../../lib/format'
import { ATTRIBUTE_LABELS } from '../../content/attributes'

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
  const totalXp = [...world.progress.skills.values()].reduce((sum, p) => sum + p.ownXp, 0)
  const showcase = [...world.skills]
    .sort(
      (a, b) =>
        (world.progress.skills.get(b.id)?.totalXp ?? 0) -
        (world.progress.skills.get(a.id)?.totalXp ?? 0),
    )
    .slice(0, 3)

  return (
    <div className="flex flex-col gap-6">
      <header className="bg-surface border-line flex flex-col items-center gap-2 rounded-2xl border p-6 text-center">
        <span
          aria-hidden
          className="bg-raised flex size-20 items-center justify-center rounded-3xl text-5xl"
        >
          {avatarFor(settings.profile.avatar).emoji}
        </span>
        <h1 className="font-display mt-1 text-2xl font-bold tracking-tight">
          {settings.profile.name || 'Adventurer'}
          {title && <span className="text-accent block text-base font-semibold">{title}</span>}
        </h1>
        <p className="text-muted text-sm">
          Level {character.level} {cls.name}
        </p>
        <XpBar
          progress={character.progress}
          label="Progress to next character level"
          tone="accent"
          className="mt-2 w-full max-w-xs"
        />
        <Button variant="ghost" className="mt-1 h-8" onClick={() => setEditing(true)}>
          <Pencil aria-hidden className="size-3.5" /> Edit profile
        </Button>
      </header>

      <section
        aria-labelledby="class-heading"
        className="grid items-center gap-4 sm:grid-cols-[1fr_auto]"
      >
        <div>
          <p className="text-faint text-xs font-semibold tracking-wide uppercase">Class</p>
          <h2 id="class-heading" className="font-display text-xl font-bold">
            {cls.name}
          </h2>
          <p className="text-muted mt-1 text-sm">{cls.description}</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {ATTRIBUTES.map((a) => (
              <div key={a} className="flex justify-between gap-2">
                <dt className="text-muted">{ATTRIBUTE_LABELS[a]}</dt>
                <dd className="font-display font-semibold tabular-nums">
                  {Math.floor(attributes[a])}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <figure className="flex flex-col items-center">
          <Radar
            values={ATTRIBUTES.map((a) => attributes[a])}
            labels={ATTRIBUTES.map((a) => ATTRIBUTE_LABELS[a].slice(0, 3).toUpperCase())}
            max={radarMax}
          />
          <figcaption className="text-faint text-xs">Scale 0–{radarMax}</figcaption>
        </figure>
      </section>

      {showcase.length > 0 && (
        <section aria-labelledby="showcase-heading">
          <h2 id="showcase-heading" className="font-display mb-3 text-lg font-semibold">
            Showcase
          </h2>
          <ul className="grid gap-2 sm:grid-cols-3">
            {showcase.map((s) => {
              const p = world.progress.skills.get(s.id)!
              return (
                <li key={s.id}>
                  <Link
                    to={`/skills/${s.id}`}
                    className="bg-surface border-line hover:border-faint flex flex-col items-center gap-2 rounded-xl border p-4 text-center"
                  >
                    <SkillIcon icon={s.icon} color={s.color} size="lg" />
                    <span className="font-medium">{s.name}</span>
                    <span className="text-muted text-xs">
                      Lv {p.level.level} {rankForLevel(p.level.level).name}
                      {p.prestige > 0 && (
                        <span className="text-gold ml-1 inline-flex items-center gap-0.5">
                          <Star aria-hidden className="size-3 fill-current" />
                          {p.prestige}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <Link
          to="/achievements"
          className="bg-surface border-line hover:border-faint flex items-center justify-between rounded-xl border p-4"
        >
          <span>
            <span className="block font-medium">Achievements</span>
            <span className="text-muted text-sm">
              {world.unlocked.size} of {ACHIEVEMENTS.length} unlocked
            </span>
          </span>
          <ArrowRight aria-hidden className="text-faint size-4" />
        </Link>
        <Link
          to="/shop"
          className="bg-surface border-line hover:border-faint flex items-center justify-between rounded-xl border p-4"
        >
          <span>
            <span className="block font-medium">Reward shop</span>
            <span className="text-gold flex items-center gap-1 text-sm">
              <Coins aria-hidden className="size-3.5" /> {gold.balance} gold
            </span>
          </span>
          <ArrowRight aria-hidden className="text-faint size-4" />
        </Link>
      </div>

      <section aria-labelledby="lifetime-heading">
        <h2 id="lifetime-heading" className="font-display mb-3 text-lg font-semibold">
          Lifetime
        </h2>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['Total XP', Math.round(totalXp).toLocaleString()],
            ['Time', formatHours(st.minutes)],
            ['Entries', st.entries.toLocaleString()],
            ['Active days', st.activeDays.toLocaleString()],
            ['Longest streak', `${streak.longest} ${streak.longest === 1 ? 'day' : 'days'}`],
            ['Quests done', st.questsCompleted.toLocaleString()],
            ['Habit check-offs', st.habitChecks.toLocaleString()],
            [
              'Gold earned',
              (gold.fromLevels + gold.fromQuests + gold.fromAchievements).toLocaleString(),
            ],
          ].map(([label, value]) => (
            <div key={label} className="bg-surface border-line rounded-xl border p-3">
              <dt className="text-faint text-xs">{label}</dt>
              <dd className="font-display mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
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
          <div className="grid grid-cols-6 gap-2">
            {AVATARS.map((a) => (
              <button
                key={a.key}
                type="button"
                aria-label={a.label}
                aria-pressed={profile.avatar === a.key}
                onClick={() => void setAvatar(a.key)}
                className={`flex aspect-square items-center justify-center rounded-xl border text-2xl ${profile.avatar === a.key ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}
              >
                {a.emoji}
              </button>
            ))}
          </div>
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
