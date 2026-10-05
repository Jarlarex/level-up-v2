import { CaretRightIcon, PlusIcon, StarIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import {
  Button,
  EmptyState,
  Group,
  LevelRing,
  SectionHeading,
  Segmented,
  SkillIcon,
} from '../../components/ui'
import type { Skill } from '../../data/types'
import type { World } from '../../data/world'
import { rankForLevel } from '../../engine'
import { SkillEditor } from './SkillEditor'

type Sort = 'level' | 'recent' | 'name'

export function SkillsScreen() {
  const world = useWorld()
  const [creating, setCreating] = useState(false)
  const [sort, setSort] = useState<Sort>('level')
  if (!world) return null

  const sorted = sortSkills(world, sort)
  const groups = [
    ...world.categories.map((c) => ({
      id: c.id,
      name: c.name,
      skills: sorted.filter((s) => s.categoryId === c.id),
    })),
    {
      id: 'none',
      name: 'Other',
      skills: sorted.filter((s) => !world.categories.some((c) => c.id === s.categoryId)),
    },
  ].filter((g) => g.skills.length)

  return (
    <div className="flex flex-col gap-7">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Skills</h1>
          {world.skills.length > 0 && (
            <p className="text-muted mt-0.5 text-sm">
              {world.skills.length} tracked · levels add up to{' '}
              <span className="font-num text-ink">
                {[...world.progress.skills.values()].reduce((sum, p) => sum + p.level.level, 0)}
              </span>
            </p>
          )}
        </div>
        <Button variant="primary" onClick={() => setCreating(true)}>
          <PlusIcon aria-hidden weight="bold" className="size-4" /> New skill
        </Button>
      </header>

      {world.skills.length === 0 ? (
        <EmptyState
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              Add your first skill
            </Button>
          }
        >
          Anything you practise can be a skill: guitar, deadlifts, Spanish, cooking. Each one levels
          from 1 to 99.
        </EmptyState>
      ) : (
        <>
          <Segmented
            label="Sort skills"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'level', label: 'Level' },
              { value: 'recent', label: 'Recent' },
              { value: 'name', label: 'Name' },
            ]}
          />
          {groups.map((g) => (
            <section key={g.id} aria-labelledby={`group-${g.id}`}>
              <SectionHeading id={`group-${g.id}`}>{g.name}</SectionHeading>
              <Group>
                {g.skills.map((s) => (
                  <li key={s.id}>
                    <SkillRow world={world} skill={s} />
                  </li>
                ))}
              </Group>
            </section>
          ))}
        </>
      )}

      <SkillEditor world={world} open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}

function sortSkills(world: World, sort: Sort): Skill[] {
  const p = world.progress.skills
  const list = world.skills.filter((s) => !s.archived)
  if (sort === 'name') return list.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'recent')
    return list.sort((a, b) =>
      (p.get(b.id)?.lastActiveDay ?? '').localeCompare(p.get(a.id)?.lastActiveDay ?? ''),
    )
  return list.sort((a, b) => (p.get(b.id)?.totalXp ?? 0) - (p.get(a.id)?.totalXp ?? 0))
}

/** A skill as a row inside a Group: level ring, name, rank and XP to go. */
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
          {!p.level.isMax && ` · ${toGo.toLocaleString()} XP to ${p.level.level + 1}`}
        </p>
      </div>
      <CaretRightIcon aria-hidden className="text-faint size-4" />
    </Link>
  )
}
