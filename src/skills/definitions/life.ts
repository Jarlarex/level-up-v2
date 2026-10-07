import { CarProfileIcon } from '@phosphor-icons/react'
import {
  avgRating,
  bool,
  common,
  f,
  fmt,
  line,
  num,
  opts,
  optionLabel,
  sessionXp,
  str,
  sum,
  timeOnly,
  topText,
  minutesOf,
} from '../helpers'
import type { LoggedEntry, SkillDefinition, Values } from '../types'

const minutesLine = (v: Values) => num(v, 'minutes') && fmt.hours(num(v, 'minutes')!)

// ── Cooking ─────────────────────────────────────────────────────────────────────────────────

const meal = f.select(
  'meal',
  'Meal',
  opts('Breakfast', 'Lunch', 'Dinner', 'Baking', 'Batch cooking', 'Dessert'),
  { basic: true },
)
export const NEW_RECIPE_BONUS = 15

export const cooking: SkillDefinition = {
  key: 'cooking',
  name: 'Cooking',
  icon: 'chef',
  category: 'life',
  description: 'Meals by type and dish, with servings, new recipes and how they turned out.',
  weights: { creativity: 0.5, discipline: 0.5 },
  legacyMode: 'session',
  fields: [
    meal,
    f.text('dish', 'Dish', { basic: true, prefill: false }),
    f.duration({ prefill: false }),
    f.number('servings', 'Servings', { prefill: false }),
    f.toggle('newRecipe', 'New recipe'),
    f.rating('rating', 'How it turned out'),
  ],
  xp: (v, ctx) => {
    const s = sessionXp(v, ctx)
    return { ...s, base: s.base + (bool(v, 'newRecipe') ? NEW_RECIPE_BONUS : 0) }
  },
  summary: (v) =>
    line(
      optionLabel(meal, str(v, 'meal')),
      str(v, 'dish'),
      num(v, 'servings') && `${num(v, 'servings')} servings`,
      bool(v, 'newRecipe') && 'new recipe',
    ),
  stats: [
    common.sessions('Meals'),
    {
      key: 'new',
      label: 'New recipes',
      field: 'newRecipe',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'newRecipe')).length),
    },
    {
      key: 'batch',
      label: 'Batch-cooked servings',
      field: 'servings',
      compute: (es) =>
        fmt.n(
          sum(
            es.filter((e) => e.values.meal === 'batch-cooking'),
            (e) => num(e.values, 'servings'),
          ),
        ),
    },
    { key: 'dish', label: 'Favourite dish', field: 'dish', compute: (es) => topText(es, 'dish') },
    avgRating('rating', 'Average result'),
  ],
  charts: [common.entriesPerWeek('Meals per week'), common.countBy(meal, 'Meals by type')],
  milestones: [
    {
      id: 'new25',
      label: '25 new recipes',
      progress: (es) => ({
        current: es.filter((e) => bool(e.values, 'newRecipe')).length,
        target: 25,
      }),
    },
    common.sessionsMilestone(100, 'meals'),
  ],
}

// ── Cleaning ────────────────────────────────────────────────────────────────────────────────

const area = f.select(
  'area',
  'Area',
  opts(
    'Kitchen',
    'Bathroom',
    'Bedroom',
    'Living room',
    'Whole house',
    'Laundry',
    'Decluttering',
    'Outdoors',
  ),
)
const isDeep = (e: LoggedEntry) => e.values.type === 'deep-clean'

export const cleaning: SkillDefinition = {
  key: 'cleaning',
  name: 'Cleaning',
  icon: 'home',
  category: 'life',
  description: 'Time by area, tidies and deep cleans.',
  difficulty: 'easy',
  weights: { discipline: 1 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [10, 20, 30, 60] }),
    area,
    f.select('type', 'Type', opts('Tidy', 'Deep clean')),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      optionLabel(area, str(v, 'area')),
      v.type === 'deep-clean' && 'deep clean',
    ),
  stats: [
    { key: 'deep', label: 'Deep cleans', compute: (es) => fmt.n(es.filter(isDeep).length) },
    common.favourite(area, 'Area most cleaned'),
  ],
  charts: [common.minutesPerWeek(), common.timeBy(area, 'Time by area')],
  milestones: [
    common.hoursMilestone(10),
    {
      id: 'deep25',
      label: '25 deep cleans',
      progress: (es) => ({ current: es.filter(isDeep).length, target: 25 }),
    },
  ],
}

// ── Gardening ───────────────────────────────────────────────────────────────────────────────

const task = f.select(
  'task',
  'Task',
  opts(
    'Planting',
    'Weeding',
    'Watering',
    'Mowing',
    'Pruning',
    'Harvesting',
    'Composting',
    'Planning',
  ),
)
const harvest = (e: LoggedEntry) => num(e.values, 'harvest')
const planted = (e: LoggedEntry) => num(e.values, 'planted')

export const gardening: SkillDefinition = {
  key: 'gardening',
  name: 'Gardening',
  icon: 'leaf',
  category: 'life',
  description: 'Time by task, with plants planted and harvest weight.',
  weights: { endurance: 0.4, discipline: 0.5 },
  legacyMode: 'time',
  fields: [
    f.duration({ basic: true, required: true, presets: [15, 30, 60, 120] }),
    task,
    f.number('planted', 'Plants planted', { prefill: false }),
    f.number('harvest', 'Harvest', { unit: 'kg', step: 0.1, prefill: false }),
  ],
  xp: timeOnly,
  summary: (v) =>
    line(
      minutesLine(v),
      optionLabel(task, str(v, 'task')),
      num(v, 'planted') && `${num(v, 'planted')} planted`,
      num(v, 'harvest') && `${fmt.kg(num(v, 'harvest')!)} harvested`,
    ),
  stats: [
    {
      key: 'planted',
      label: 'Plants planted',
      field: 'planted',
      compute: (es) => fmt.n(sum(es, planted)),
    },
    {
      key: 'harvest',
      label: 'Total harvest',
      field: 'harvest',
      compute: (es) => (sum(es, harvest) ? fmt.kg(sum(es, harvest)) : null),
    },
  ],
  charts: [common.minutesPerWeek(), common.timeBy(task, 'Time by task')],
  milestones: [
    common.total('first', 'First harvest', 0.1, harvest),
    common.total('p50', '50 plants', 50, planted),
    common.total('h10', '10 kg harvested', 10, harvest),
  ],
}

// ── Personal Finance ────────────────────────────────────────────────────────────────────────

const financeActivity = f.select(
  'activity',
  'Activity',
  opts(
    'Budget review',
    'Bills',
    'Investing research',
    'Tax and admin',
    'Saving',
    'Paying off debt',
    'Learning',
  ),
  { basic: true },
)
const saved = (e: LoggedEntry) => num(e.values, 'saved')

export const personalFinance: SkillDefinition = {
  key: 'personal-finance',
  name: 'Personal Finance',
  icon: 'piggy',
  category: 'life',
  description: 'Money admin by activity. Amounts saved are recorded but never earn XP.',
  weights: { intellect: 0.6, discipline: 0.6 },
  legacyMode: 'session',
  fields: [
    financeActivity,
    f.duration({ prefill: false }),
    f.number('saved', 'Moved to savings', { unit: '€', step: 10, prefill: false }),
  ],
  // Money amounts deliberately don't affect XP: there's no reason to inflate them.
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(
      optionLabel(financeActivity, str(v, 'activity')),
      minutesLine(v),
      num(v, 'saved') && `€${fmt.n(num(v, 'saved')!)} saved`,
    ),
  stats: [
    {
      key: 'reviews',
      label: 'Budget reviews',
      compute: (es) => fmt.n(es.filter((e) => e.values.activity === 'budget-review').length),
    },
    {
      key: 'saved',
      label: 'Saved (as logged)',
      field: 'saved',
      compute: (es) => (sum(es, saved) ? `€${fmt.n(sum(es, saved))}` : null),
    },
  ],
  charts: [
    common.entriesPerWeek(),
    {
      type: 'weekly',
      title: 'Saved per week',
      value: (e) => saved(e) ?? 0,
      format: (n) => `€${fmt.n(n)}`,
    },
  ],
  milestones: [
    {
      id: 'reviews12',
      label: '12 budget reviews',
      progress: (es) => ({
        current: es.filter((e) => e.values.activity === 'budget-review').length,
        target: 12,
      }),
    },
    common.total('saved1000', '€1,000 saved', 1000, saved),
  ],
}

// ── DIY & Repairs ───────────────────────────────────────────────────────────────────────────

const job = f.select(
  'job',
  'Job',
  opts(
    'Repair',
    'Painting and decorating',
    'Plumbing',
    'Electrical (minor)',
    'Assembly',
    'Garden',
    'Car',
    'Bike',
  ),
  { basic: true },
)

export const diyAndRepairs: SkillDefinition = {
  key: 'diy-and-repairs',
  name: 'DIY & Repairs',
  icon: 'hammer',
  category: 'life',
  description: 'Jobs by type, time spent and whether they’re finished.',
  weights: { strength: 0.4, intellect: 0.4 },
  legacyMode: 'session',
  fields: [job, f.duration({ prefill: false }), f.toggle('finished', 'Job finished')],
  xp: (v, ctx) => sessionXp(v, ctx),
  summary: (v) =>
    line(optionLabel(job, str(v, 'job')), minutesLine(v), bool(v, 'finished') && 'finished'),
  stats: [
    common.sessions('Jobs'),
    {
      key: 'done',
      label: 'Finished',
      field: 'finished',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'finished')).length),
    },
    common.favourite(job, 'Most common job'),
  ],
  charts: [common.entriesPerWeek('Jobs per week'), common.countBy(job, 'Jobs by type')],
  milestones: [
    {
      id: 'done10',
      label: '10 jobs finished',
      progress: (es) => ({
        current: es.filter((e) => bool(e.values, 'finished')).length,
        target: 10,
      }),
    },
  ],
}

// ── Car Mechanics ───────────────────────────────────────────────────────────────────────────

/** Your own cars. Edit the list in the skill's settings (Edit > Lists and options). */
const vehicle = f.select('vehicle', 'Car', [{ value: 'my-car', label: 'My car' }], {
  basic: true,
  required: true,
  editable: true,
  hint: 'Add your cars in this skill’s Edit > Lists and options.',
})
const carJob = f.select(
  'job',
  'Job',
  opts(
    'Service',
    'Oil change',
    'Brakes',
    'Tyres and wheels',
    'Suspension',
    'Engine',
    'Gearbox and clutch',
    'Electrical',
    'Cooling',
    'Exhaust',
    'Bodywork and paint',
    'Interior',
    'Diagnostics',
    'Detailing',
    'Modification',
    'NCT prep',
  ),
  { basic: true, editable: true },
)
const odometer = (e: LoggedEntry) => num(e.values, 'odometer')
const parts = (e: LoggedEntry) => num(e.values, 'parts')

export const carMechanics: SkillDefinition = {
  key: 'car-mechanics',
  name: 'Car Mechanics',
  icon: 'car',
  iconComponent: CarProfileIcon,
  category: 'life',
  description:
    'Working on your own cars: which car, what job and how long, with the odometer and parts. Money never earns XP.',
  weights: { intellect: 0.6, strength: 0.3, discipline: 0.4 },
  legacyMode: 'time',
  defaultConfig: { options: { vehicle: [{ value: 'my-car', label: 'My car' }] } },
  fields: [
    vehicle,
    carJob,
    f.duration({ basic: true, required: true, default: 60, presets: [30, 60, 120, 180] }),
    f.toggle('finished', 'Job done', { prefill: false }),
    f.number('odometer', 'Odometer', { unit: 'km', step: 1, prefill: false }),
    f.number('parts', 'Parts cost', { unit: '€', step: 0.01, prefill: false }),
  ],
  xp: timeOnly,
  summary: (v, ctx) =>
    line(
      optionLabel(vehicle, str(v, 'vehicle'), ctx),
      optionLabel(carJob, str(v, 'job'), ctx),
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      bool(v, 'finished') && 'done',
      num(v, 'odometer') && `${fmt.n(num(v, 'odometer')!)} km`,
      num(v, 'parts') && fmt.eur(num(v, 'parts')!),
    ),
  stats: [
    {
      key: 'done',
      label: 'Jobs done',
      field: 'finished',
      compute: (es) => fmt.n(es.filter((e) => bool(e.values, 'finished')).length),
    },
    {
      key: 'parts',
      label: 'Spent on parts',
      field: 'parts',
      compute: (es) => (sum(es, parts) ? fmt.eur(sum(es, parts)) : null),
    },
    common.favourite(carJob, 'Most common job'),
  ],
  // One row per car: time spent on it, its last job and latest odometer reading.
  records: (entries, ctx) => {
    const byCar = new Map<string, LoggedEntry[]>()
    for (const e of entries) {
      const c = str(e.values, 'vehicle')
      if (c) byCar.set(c, [...(byCar.get(c) ?? []), e])
    }
    return [...byCar].map(([car, es]) => {
      const last = es[0]!
      const km = es.find(odometer)
      return {
        label: optionLabel(vehicle, car, ctx) ?? car,
        value: fmt.hours(sum(es, minutesOf)),
        detail: [
          `last: ${optionLabel(carJob, str(last.values, 'job'), ctx) ?? 'a job'} on ${fmt.day(last.dayKey)}`,
          km && `${fmt.n(odometer(km)!)} km`,
        ]
          .filter(Boolean)
          .join(' · '),
      }
    })
  },
  charts: [
    common.minutesPerWeek(),
    {
      type: 'breakdown',
      title: 'Time by car',
      key: (e, ctx) => optionLabel(vehicle, str(e.values, 'vehicle'), ctx),
      value: (e) => minutesOf(e) ?? 0,
      format: (n) => fmt.hours(n),
    },
    common.timeBy(carJob, 'Time by job'),
  ],
  milestones: [
    common.once('first', 'First job done', (e) => bool(e.values, 'finished')),
    common.sessionsMilestone(25, 'sessions'),
    common.hoursMilestone(50),
    common.hoursMilestone(100),
  ],
}
