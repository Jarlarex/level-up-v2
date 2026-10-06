import { PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useWorld } from '../../app/useWorld'
import { Button, EmptyState, Group, SectionHeading, Segmented } from '../../components/ui'
import type { Skill } from '../../data/types'
import type { World } from '../../data/world'
import { SkillEditor } from './SkillEditor'
import { SkillRow } from './SkillRow'

type Sort = 'level' | 'recent' | 'name'

export function SkillsScreen() {
  const world = useWorld()
  const [creating, setCreating] = useState(false)
  const [sort, setSort] = useState<Sort>('level')
  if (!world) return null

  const sorted = sortSkills(world, sort)
  const active = world.skills.filter((s) => !s.archived)
  const archived = world.skills
    .filter((s) => s.archived)
    .sort((a, b) => a.name.localeCompare(b.name))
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
          {active.length > 0 && (
            <p className="text-muted mt-0.5 text-sm">
              {active.length} tracked · levels add up to{' '}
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
          {archived.length > 0 && (
            <details className="group">
              <summary className="text-muted cursor-pointer px-1 text-sm font-semibold">
                Archived ({archived.length})
              </summary>
              <p className="text-faint mt-1 mb-2 px-1 text-xs">
                Out of the log and suggestions, with their history kept. Open one to unarchive it.
              </p>
              <Group>
                {archived.map((s) => (
                  <li key={s.id}>
                    <SkillRow world={world} skill={s} />
                  </li>
                ))}
              </Group>
            </details>
          )}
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
