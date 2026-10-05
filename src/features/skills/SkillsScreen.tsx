import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useWorld } from '../../app/useWorld'
import { Button, EmptyState, Segmented, SkillIcon, XpBar } from '../../components/ui'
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
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Skills</h1>
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Plus aria-hidden className="size-4" /> New skill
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
              <h2
                id={`group-${g.id}`}
                className="text-faint mb-2 text-xs font-semibold tracking-wide uppercase"
              >
                {g.name}
              </h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {g.skills.map((s) => (
                  <li key={s.id}>
                    <SkillCard world={world} skill={s} />
                  </li>
                ))}
              </ul>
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

export function SkillCard({ world, skill }: { world: World; skill: Skill }) {
  const p = world.progress.skills.get(skill.id)!
  const parent = world.skills.find((s) => s.id === skill.parentId)
  return (
    <Link
      to={`/skills/${skill.id}`}
      className="bg-surface border-line hover:border-faint flex items-center gap-3 rounded-xl border p-3 transition-colors"
    >
      <SkillIcon icon={skill.icon} color={skill.color} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium">{skill.name}</span>
          <span className="font-display shrink-0 text-sm font-semibold tabular-nums">
            {p.prestige > 0 && (
              <span className="text-gold mr-1">{'★'.repeat(Math.min(p.prestige, 3))}</span>
            )}
            Lv {p.level.level}
          </span>
        </div>
        <p className="text-faint truncate text-xs">
          {rankForLevel(p.level.level).name}
          {parent && ` · ${parent.name}`}
        </p>
        <XpBar
          progress={p.level.progress}
          label={`${skill.name} progress to next level`}
          className="mt-2 h-1.5"
        />
      </div>
    </Link>
  )
}
