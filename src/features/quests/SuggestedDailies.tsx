import { Dices, Plus, X } from 'lucide-react'
import { useAction } from '../../app/useAction'
import { SkillIcon } from '../../components/ui'
import {
  SUGGESTED_REWARD,
  acceptSuggestion,
  dismissSuggestion,
  rerollSuggestions,
  suggestionCondition,
  suggestionTitle,
} from '../../data/quests'
import type { World } from '../../data/world'

/** Today's three suggested dailies, weighted towards skills you've been neglecting. */
export function SuggestedDailies({ world }: { world: World }) {
  const run = useAction()
  if (!world.suggestions.length) return null
  const canReroll = world.daily.variant === 0

  return (
    <section aria-labelledby="suggested-heading" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2
          id="suggested-heading"
          className="text-faint text-xs font-semibold tracking-wide uppercase"
        >
          Suggested for today
        </h2>
        {canReroll && (
          <button
            type="button"
            onClick={() => void run(() => rerollSuggestions(world.today))}
            className="text-accent flex items-center gap-1 text-xs font-semibold"
          >
            <Dices aria-hidden className="size-3.5" /> Reroll
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {world.suggestions.map((s) => {
          const skill = world.skills.find((x) => x.id === s.skillId)
          if (!skill) return null
          const c = suggestionCondition(skill)
          const goal = c.type === 'minutes' ? `Log ${c.target} minutes` : 'Log a session'
          return (
            <li
              key={s.skillId}
              className="border-accent/40 bg-accent/5 flex items-center gap-3 rounded-xl border border-dashed p-3"
            >
              <SkillIcon icon={skill.icon} color={skill.color} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {suggestionTitle(skill, s.daysSince)}
                </p>
                <p className="text-faint text-xs">
                  {goal} · <span className="text-xp">+{SUGGESTED_REWARD.xp} XP</span> ·{' '}
                  <span className="text-gold">{SUGGESTED_REWARD.gold} gold</span>
                </p>
              </div>
              <button
                type="button"
                aria-label={`Accept: ${suggestionTitle(skill, s.daysSince)}`}
                onClick={() => void run(() => acceptSuggestion(skill, s.daysSince))}
                className="bg-accent text-accent-ink rounded-lg p-2"
              >
                <Plus aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Dismiss suggestion for ${skill.name}`}
                onClick={() => void run(() => dismissSuggestion(skill.id, world.today))}
                className="text-faint hover:text-ink rounded-lg p-2"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
