import { CaretRightIcon, StarIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { LevelRing, SkillIcon } from '../../components/ui'
import type { Skill } from '../../data/types'
import type { World } from '../../data/world'
import { addDays, rankForLevel } from '../../engine'
import { LOCALE } from '../../lib/locale'

/**
 * The last seven days, today last: a filled square for each day with something logged. Shows at a
 * glance which skills are slipping without opening them.
 */
function WeekStrip({ world, skill }: { world: World; skill: Skill }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(world.today, i - 6))
  const practised = new Set(
    world.entries
      .filter((e) => e.skillId === skill.id && e.dayKey >= days[0]!)
      .map((e) => e.dayKey),
  )
  const count = days.filter((d) => practised.has(d)).length
  return (
    <span
      role="img"
      aria-label={`Practised ${count} of the last 7 days`}
      className="flex shrink-0 items-center gap-[3px]"
    >
      {days.map((d) => (
        <span
          key={d}
          className={`size-2 rounded-[2px] ${practised.has(d) ? '' : 'bg-raised'}`}
          style={practised.has(d) ? { backgroundColor: skill.color } : undefined}
        />
      ))}
    </span>
  )
}

/** A skill as a row inside a Group: level ring, name, rank, XP to go and the past week. */
export function SkillRow({ world, skill }: { world: World; skill: Skill }) {
  const p = world.progress.skills.get(skill.id)!
  const parent = world.skills.find((s) => s.id === skill.parentId)
  const toGo = Math.ceil(p.level.xpForLevel - p.level.xpIntoLevel)
  return (
    <Link
      to={`/skills/${skill.id}`}
      className="hover:bg-raised/60 flex items-center gap-3.5 px-4 py-3 transition-colors"
    >
      <LevelRing
        level={p.level.level}
        progress={p.level.progress}
        color={skill.color}
        label={`${skill.name}, level ${p.level.level}`}
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5">
          <SkillIcon icon={skill.icon} color={skill.color} size="sm" />
          <span className="truncate font-semibold">{skill.name}</span>
          {p.prestige > 0 && (
            <span className="text-gold flex items-center" title={`${p.prestige} prestige stars`}>
              <StarIcon aria-hidden weight="fill" className="size-3.5" />
              <span className="font-num text-xs">{p.prestige}</span>
            </span>
          )}
        </p>
        <p className="text-faint truncate text-xs">
          {rankForLevel(p.level.level).name}
          {parent && ` · part of ${parent.name}`}
          {!p.level.isMax && ` · ${toGo.toLocaleString(LOCALE)} XP to ${p.level.level + 1}`}
        </p>
      </div>
      <WeekStrip world={world} skill={skill} />
      <CaretRightIcon aria-hidden className="text-faint size-4" />
    </Link>
  )
}
