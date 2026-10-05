import { DiceFiveIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { useAction } from '../../app/useAction'
import { Group, SectionHeading, SkillIcon } from '../../components/ui'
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
    <section aria-labelledby="suggested-heading">
      <SectionHeading
        id="suggested-heading"
        action={
          canReroll && (
            <button
              type="button"
              onClick={() => void run(() => rerollSuggestions(world.today))}
              className="text-muted hover:text-ink flex items-center gap-1 text-xs font-semibold transition-colors"
            >
              <DiceFiveIcon aria-hidden className="size-4" /> Different ones
            </button>
          )
        }
      >
        Suggested for today
      </SectionHeading>
      <Group>
        {world.suggestions.map((s) => {
          const skill = world.skills.find((x) => x.id === s.skillId)
          if (!skill) return null
          const c = suggestionCondition(skill)
          const goal = c.type === 'minutes' ? `${c.target} minutes` : 'one session'
          const title = suggestionTitle(skill, s.daysSince)
          return (
            <li key={s.skillId} className="flex items-center gap-3 px-4 py-3">
              <SkillIcon icon={skill.icon} color={skill.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{title}</p>
                <p className="text-faint text-xs">
                  Log {goal} for <span className="text-xp">+{SUGGESTED_REWARD.xp} XP</span> and{' '}
                  <span className="text-gold">{SUGGESTED_REWARD.gold} gold</span>
                </p>
              </div>
              <button
                type="button"
                aria-label={`Dismiss suggestion for ${skill.name}`}
                onClick={() => void run(() => dismissSuggestion(skill.id, world.today))}
                className="text-faint hover:text-ink rounded-full p-2 transition-colors"
              >
                <XIcon aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Accept: ${title}`}
                onClick={() => void run(() => acceptSuggestion(skill, s.daysSince))}
                className="bg-raised hover:bg-line flex h-8 items-center gap-1 rounded-full pr-3 pl-2 text-xs font-semibold transition-colors"
              >
                <PlusIcon aria-hidden weight="bold" className="size-3.5" /> Take it
              </button>
            </li>
          )
        })}
      </Group>
    </section>
  )
}
