import { CheckIcon } from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AvatarPicker } from '../../components/AvatarPicker'
import { Button, Field, SkillIcon, TextInput } from '../../components/ui'
import { AVATARS } from '../../content/avatars'
import { DEFAULT_CATEGORIES } from '../../content/categories'
import { DEFINITIONS } from '../../skills/registry'
import { enterDemo } from '../../data/demo'
import { completeOnboarding } from '../../data/onboarding'
import { getSettings } from '../../data/repositories'

const SUGGESTED = [
  'gym',
  'running',
  'reading',
  'prayer',
  'scripture',
  'guitar',
  'journaling',
  'language-learning',
  'cooking',
  'programming',
]

export function Welcome() {
  const navigate = useNavigate()
  const settings = useLiveQuery(getSettings)
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0]!.key)
  const [picked, setPicked] = useState<string[]>([])
  const [showAll, setShowAll] = useState(false)
  const [busy, setBusy] = useState(false)

  // Set up already (a bookmark to this page, say): go to Today rather than set up again, which
  // would add the chosen skills a second time. Nothing shows while the settings are read.
  if (!settings) return null
  if (settings.profile.onboarded && !busy) return <Navigate to="/" replace />

  const toggle = (key: string) =>
    setPicked((p) => (p.includes(key) ? p.filter((k) => k !== key) : [...p, key]))
  const templates = showAll
    ? DEFINITIONS
    : DEFINITIONS.filter((t) => SUGGESTED.includes(t.key) || picked.includes(t.key))

  const finish = async () => {
    setBusy(true)
    await completeOnboarding({ name, avatar, templateKeys: picked })
    navigate('/', { replace: true })
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-8 px-4 pt-[calc(2.5rem+var(--safe-top))] pb-[calc(2.5rem+var(--safe-bottom))]">
      <header>
        <p className="font-num text-xl uppercase">
          Level<span className="text-faint">/</span>Up
        </p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">
          {step === 1 ? 'Real life is the game.' : 'What do you want to level up?'}
        </h1>
        <p className="text-muted mt-2">
          {step === 1
            ? 'Every hobby, habit and skill earns XP and levels from 1 to 99. Your data stays on this device.'
            : 'Pick a few to start. You can add, change or remove skills any time.'}
        </p>
      </header>

      {step === 1 ? (
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault()
            setStep(2)
          }}
        >
          <Field label="What should we call you?">
            {(p) => (
              <TextInput
                {...p}
                value={name}
                maxLength={30}
                autoComplete="nickname"
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            )}
          </Field>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Choose an avatar</legend>
            <AvatarPicker value={avatar} onChange={setAvatar} />
          </fieldset>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            Next
          </Button>
          <button
            type="button"
            onClick={() =>
              void enterDemo().then(() => {
                window.location.hash = '#/'
                window.location.reload()
              })
            }
            className="text-muted hover:text-ink self-center text-sm transition-colors"
          >
            Just looking? Explore with demo data
          </button>
        </form>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-2">
            {templates.map((t) => {
              const on = picked.includes(t.key)
              const color = DEFAULT_CATEGORIES.find((c) => c.key === t.category)!.color
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.key)}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm font-medium transition-colors ${on ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}
                >
                  <SkillIcon icon={t.icon} color={color} size="sm" />
                  <span className="flex-1">{t.name}</span>
                  {on && <CheckIcon aria-hidden className="text-accent size-4" />}
                </button>
              )
            })}
          </div>
          {!showAll && (
            <Button variant="ghost" onClick={() => setShowAll(true)}>
              Show all {DEFINITIONS.length} templates
            </Button>
          )}
          <div className="flex gap-2">
            <Button onClick={() => setStep(1)}>Back</Button>
            <Button
              variant="primary"
              className="flex-1"
              disabled={busy}
              onClick={() => void finish()}
            >
              {picked.length
                ? `Start with ${picked.length} ${picked.length === 1 ? 'skill' : 'skills'}`
                : 'Skip for now'}
            </Button>
          </div>
        </div>
      )}
    </main>
  )
}
