import { Check } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Field, SkillIcon, TextInput } from '../../components/ui'
import { AVATARS } from '../../content/avatars'
import { DEFAULT_CATEGORIES, SKILL_TEMPLATES } from '../../content/templates'
import { completeOnboarding } from '../../data/onboarding'

const SUGGESTED = [
  'reading',
  'running',
  'guitar',
  'meditation',
  'language',
  'strength',
  'cooking',
  'programming',
]

export function Welcome() {
  const navigate = useNavigate()
  const [step, setStep] = useState<1 | 2>(1)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0]!.key)
  const [picked, setPicked] = useState<string[]>([])
  const [showAll, setShowAll] = useState(false)
  const [busy, setBusy] = useState(false)

  const toggle = (key: string) =>
    setPicked((p) => (p.includes(key) ? p.filter((k) => k !== key) : [...p, key]))
  const templates = showAll
    ? SKILL_TEMPLATES
    : SKILL_TEMPLATES.filter((t) => SUGGESTED.includes(t.key) || picked.includes(t.key))

  const finish = async () => {
    setBusy(true)
    await completeOnboarding({ name, avatar, templateKeys: picked })
    navigate('/', { replace: true })
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-8 px-4 py-10">
      <header>
        <p className="text-accent text-xs font-bold tracking-[0.2em] uppercase">Level Up</p>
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
            <div className="grid grid-cols-6 gap-2">
              {AVATARS.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  aria-label={a.label}
                  aria-pressed={avatar === a.key}
                  onClick={() => setAvatar(a.key)}
                  className={`flex aspect-square items-center justify-center rounded-xl border text-2xl transition-colors ${avatar === a.key ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}
                >
                  {a.emoji}
                </button>
              ))}
            </div>
          </fieldset>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            Next
          </Button>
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
                  {on && <Check aria-hidden className="text-accent size-4" />}
                </button>
              )
            })}
          </div>
          {!showAll && (
            <Button variant="ghost" onClick={() => setShowAll(true)}>
              Show all {SKILL_TEMPLATES.length} templates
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
