import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '../content/categories'
import { ICONS } from '../content/icons'
import { iconSet } from './icons'

// The set loads as its own chunk in the app; here we simply wait for it once.
const ICON_SET = await iconSet()
import { DEFAULT_CONFIG, baseXp, type TrackingMode } from '../engine'
import { BOOKS } from './definitions/bible'
import { calisthenics } from './definitions/fitness'
import {
  DEFAULT_PRAYER_MINUTES,
  chapterRange,
  prayer,
  scripture,
  scriptureInternals,
} from './definitions/faith'
import {
  DEFAULT_GYM_LIBRARY,
  MINUTES_PER_SET,
  e1rm,
  gym,
  nextGymDay,
  prsIn,
  sessionVolume,
  withUpperLower,
} from './definitions/gym'
import { genericDefinition } from './generic'
import { legacyDefinitionKey } from './legacy'
import {
  DEFINITIONS,
  contextFor,
  definitionFor,
  entryValues,
  evaluate,
  optionsFor,
  prefillValues,
  splitValues,
  validateValues,
} from './registry'
import type {
  ExerciseLog,
  FieldDef,
  LoggedEntry,
  SkillContext,
  SkillDefinition,
  Values,
} from './types'

const TODAY = '2026-03-10'
const settings = { timeRate: DEFAULT_CONFIG.timeRate, sessionXp: DEFAULT_CONFIG.sessionXp }
const ctxOf = (def: SkillDefinition, extra: Partial<Parameters<typeof contextFor>[0]> = {}) =>
  contextFor(
    {
      definitionKey: def.key,
      mode: def.legacyMode,
      unit: def.unit ?? '',
      xpPerUnit: def.xpPerUnit ?? 0,
      sessionXp: def.sessionXp,
      ...extra,
    },
    settings,
    TODAY,
  )

/** A plausible value for any field, so every definition can be exercised generically. */
function sampleValue(field: FieldDef, ctx: SkillContext, values: Values) {
  switch (field.type) {
    case 'duration':
      return 30
    case 'number':
      return field.default ?? field.presets?.[0] ?? Math.max(field.min ?? 0, 5)
    case 'select':
    case 'library-group':
      return optionsFor(field, ctx)[0]?.value
    case 'multiselect':
      return optionsFor(field, ctx)
        .slice(0, 2)
        .map((o) => o.value)
    case 'rating':
      return 4
    case 'text':
      return 'Something'
    case 'toggle':
      return true
    case 'time':
      return '22:30'
    case 'exercises': {
      const group = (ctx.config.library ?? []).find((g) => g.id === values[field.groupField])
      return (group?.items ?? []).slice(0, 2).map((it): ExerciseLog => ({
        exerciseId: it.id,
        name: it.name,
        sets: [
          { reps: 10, kg: 20, warmup: true },
          { reps: 5, kg: 60 },
          { reps: 5, kg: 60 },
        ],
      }))
    }
  }
}

function sampleValues(def: SkillDefinition, ctx: SkillContext): Values {
  const v: Values = {}
  // Library groups first so exercise fields can pick from the chosen group.
  const ordered = [...def.fields].sort(
    (a, b) => (a.type === 'exercises' ? 1 : 0) - (b.type === 'exercises' ? 1 : 0),
  )
  for (const f of ordered) v[f.key] = sampleValue(f, ctx, v)
  return v
}

let seq = 0
const logged = (values: Values, dayKey = TODAY, xp = 10): LoggedEntry => ({
  id: `e${++seq}`,
  dayKey,
  hour: 9,
  createdAt: Date.parse(`${dayKey}T09:00:00Z`) + seq,
  values,
  xp,
})

describe('icons', () => {
  it('offers the whole set, and the icons definitions bring, to every skill', () => {
    // The shared set, back to all of it: the six the first cleanup dropped are here again.
    for (const key of ['bike', 'flower', 'piano', 'mic', 'brush', 'camera'])
      expect(Object.keys(ICONS)).toContain(key)
    // Definitions bring their own; the pickers and every skill (built-in or not) can use them.
    const brought = DEFINITIONS.filter((d) => d.iconComponent)
    expect(brought.map((d) => d.icon).sort()).toEqual(['bodyweight', 'car', 'dance', 'lego'])
    for (const d of brought) expect(ICON_SET[d.icon]).toBe(d.iconComponent)
    expect(Object.keys(ICON_SET)).toHaveLength(Object.keys(ICONS).length + brought.length)
  })
})

describe('every definition', () => {
  it('has a unique key and well-formed fields', () => {
    const keys = DEFINITIONS.map((d) => d.key)
    expect(new Set(keys).size).toBe(keys.length)
    // The key is the name in kebab case: "DIY & Repairs" is diy-and-repairs.
    const kebab = (name: string) =>
      name
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    for (const def of DEFINITIONS) expect(def.key).toBe(kebab(def.name))
    const categories = new Set(DEFAULT_CATEGORIES.map((c) => c.key))
    for (const def of DEFINITIONS) {
      const fieldKeys = def.fields.map((f) => f.key)
      expect(new Set(fieldKeys).size, def.key).toBe(fieldKeys.length)
      expect(ICON_SET[def.icon], `${def.key} icon`).toBeDefined()
      // An icon a definition brings has a key of its own, so it never shadows a shared one.
      if (def.iconComponent) expect(Object.keys(ICONS), def.key).not.toContain(def.icon)
      expect(categories.has(def.category), `${def.key} category`).toBe(true)
      // A basic log is always possible without opening "More details".
      expect(
        def.fields.filter((f) => f.required).every((f) => f.basic),
        def.key,
      ).toBe(true)
      for (const k of def.requireAny ?? []) expect(fieldKeys, def.key).toContain(k)
      // A stat that waits for a field names one the definition actually has.
      for (const s of def.stats) {
        for (const k of s.field ? [s.field].flat() : [])
          expect(fieldKeys, `${def.key} stat ${s.key}`).toContain(k)
      }
      for (const f of def.fields) {
        if (f.type === 'exercises') expect(fieldKeys).toContain(f.groupField)
        if ((f.type === 'select' || f.type === 'multiselect') && f.options.length) {
          const values = f.options.map((o) => o.value)
          expect(new Set(values).size, `${def.key}.${f.key} options`).toBe(values.length)
        }
      }
    }
  })

  it('is the trimmed library: 24 kept and 4 new', () => {
    for (const key of ['gym', 'prayer', 'scripture'])
      expect(DEFINITIONS.map((d) => d.key)).toContain(key)
    expect(DEFINITIONS.length).toBe(28)
    for (const key of ['dancing', 'gaming', 'lego-building', 'car-mechanics'])
      expect(DEFINITIONS.map((d) => d.key)).toContain(key)
  })

  it('prices sample and empty values as finite, non-negative XP', () => {
    for (const def of DEFINITIONS) {
      const ctx = ctxOf(def)
      for (const values of [{}, sampleValues(def, ctx)]) {
        const r = evaluate(def, values, ctx)
        expect(Number.isFinite(r.base) && r.base >= 0, `${def.key} base`).toBe(true)
        expect(Number.isFinite(r.effort) && r.effort >= 0, `${def.key} effort`).toBe(true)
      }
      expect(evaluate(def, sampleValues(def, ctx), ctx).base, def.key).toBeGreaterThan(0)
    }
  })

  it('accepts its own sample values and its prefill for a first log', () => {
    for (const def of DEFINITIONS) {
      const ctx = ctxOf(def)
      expect(validateValues(def, sampleValues(def, ctx)), def.key).toEqual([])
    }
  })

  it('keeps scoreboard skills to at most one choice on a first log', () => {
    const scoreboard = DEFINITIONS.filter((d) => d.scoreboard)
    expect(scoreboard.map((d) => d.key)).toEqual(
      expect.arrayContaining([
        'gym',
        'prayer',
        'scripture',
        'running',
        'walking',
        'language-learning',
      ]),
    )
    for (const def of scoreboard) {
      const ctx = ctxOf(def)
      expect(validateValues(def, prefillValues(def, [], ctx)).length, def.key).toBeLessThanOrEqual(
        1,
      )
      // The extras stay optional: nothing outside the basic fields is ever required.
      expect(
        def.fields.filter((f) => !f.basic && f.required),
        def.key,
      ).toEqual([])
    }
  })

  it('rejects an empty log when something is required', () => {
    for (const def of DEFINITIONS) {
      const needs = def.fields.some((f) => f.required) || def.requireAny
      if (needs) expect(validateValues(def, {}).length, def.key).toBeGreaterThan(0)
    }
  })

  it('summarises, computes stats, charts, records and milestones on empty and real history', () => {
    for (const def of DEFINITIONS) {
      const ctx = ctxOf(def)
      const history = [
        logged(sampleValues(def, ctx), TODAY),
        logged(sampleValues(def, ctx), '2026-03-09'),
        logged({}, '2026-03-02'),
      ]
      expect(typeof def.summary(sampleValues(def, ctx), ctx)).toBe('string')
      expect(typeof def.summary({}, ctx)).toBe('string')
      for (const es of [[], history]) {
        for (const s of def.stats) {
          const v = s.compute(es, ctx)
          expect(v === null || typeof v === 'string', `${def.key}.${s.key}`).toBe(true)
        }
        for (const m of def.milestones) {
          const p = m.progress(es, ctx)
          expect(p.target, `${def.key}.${m.id}`).toBeGreaterThan(0)
          expect(Number.isFinite(p.current), `${def.key}.${m.id}`).toBe(true)
        }
        def.records?.(es, ctx)
        for (const c of def.charts) {
          for (const e of es) {
            if (c.type === 'weekly') expect(Number.isFinite(c.value(e))).toBe(true)
            if (c.type === 'series') c.value(e)
            if (c.type === 'breakdown') c.key(e, ctx)
            if (c.type === 'grouped') for (const g of c.groups(es, ctx)) c.value(e, g.value)
          }
        }
      }
    }
  })
})

describe('legacy compatibility', () => {
  const modes: TrackingMode[] = ['time', 'amount', 'session', 'timeAmount']

  it('generic definitions price exactly as the original tracking-mode rule', () => {
    for (const mode of modes) {
      const def = genericDefinition(mode, 'pages')
      const skill = { mode, unit: 'pages', xpPerUnit: 3, sessionXp: 70 }
      const ctx = contextFor(skill, settings, TODAY)
      for (const [minutes, amount] of [
        [45, 12],
        [10, undefined],
        [undefined, 7],
      ] as const) {
        const values = entryValues({ minutes, amount })
        const legacy = baseXp(
          { ...skill, rustEnabled: false, id: 's' },
          { minutes, amount },
          DEFAULT_CONFIG,
        )
        expect(evaluate(def, values, ctx).base, `${mode} ${minutes}/${amount}`).toBeCloseTo(legacy)
      }
    }
  })

  it('links template-made skills by name and mode, and nothing else', () => {
    expect(legacyDefinitionKey('Running', 'timeAmount')).toBe('running')
    expect(legacyDefinitionKey('running ', 'timeAmount')).toBe('running')
    expect(legacyDefinitionKey('Running', 'time')).toBeNull()
    expect(legacyDefinitionKey('Strength Training', 'time')).toBe('strength')
    expect(legacyDefinitionKey('Underwater basket weaving', 'time')).toBeNull()
  })

  it('falls back to a generic definition for unknown or missing keys', () => {
    expect(
      definitionFor({ definitionKey: 'nope', mode: 'time', unit: '', xpPerUnit: 0 }).generic,
    ).toBe(true)
    expect(definitionFor({ mode: 'amount', unit: 'km', xpPerUnit: 1 }).generic).toBe(true)
    expect(
      definitionFor({ definitionKey: 'gym', mode: 'session', unit: 'kg', xpPerUnit: 0 }).key,
    ).toBe('gym')
  })

  it('round-trips form values through the stored entry', () => {
    const values: Values = { minutes: 30, amount: 5, runType: 'tempo', note: '  ', empty: '' }
    const stored = splitValues(values)
    expect(stored).toEqual({ minutes: 30, amount: 5, details: { runType: 'tempo' } })
    expect(entryValues(stored)).toEqual({ minutes: 30, amount: 5, runType: 'tempo' })
  })
})

// ── Gym ─────────────────────────────────────────────────────────────────────────────────────

const ex = (id: string, sets: [number, number, boolean?][]): ExerciseLog => ({
  exerciseId: id,
  name: id,
  sets: sets.map(([reps, kg, warmup]) => ({ reps, kg, ...(warmup && { warmup }) })),
})

describe('gym', () => {
  const ctx = ctxOf(gym)

  it('estimates one-rep maxes and ignores warm-ups in volume', () => {
    expect(e1rm({ reps: 1, kg: 100 })).toBe(100)
    expect(e1rm({ reps: 5, kg: 100 })).toBeCloseTo(116.67, 1)
    expect(
      sessionVolume([
        ex('bench', [
          [10, 20, true],
          [5, 60],
          [5, 60],
        ]),
      ]),
    ).toBe(600)
  })

  it('earns XP from working sets, or from the duration when given', () => {
    const values = {
      category: 'push',
      exercises: [
        ex('bench', [
          [10, 20, true],
          [5, 60],
          [5, 60],
        ]),
      ],
    }
    const r = evaluate(gym, values, ctx)
    expect(r.base).toBe(2 * MINUTES_PER_SET * settings.timeRate)
    expect(r.effort).toBe(2 * MINUTES_PER_SET)
    expect(r.primary).toBe(600)
    expect(evaluate(gym, { ...values, minutes: 60 }, ctx).base).toBe(60 * settings.timeRate)
  })

  it('needs exercises or a duration', () => {
    expect(validateValues(gym, { category: 'push' })).not.toEqual([])
    expect(validateValues(gym, { category: 'push', minutes: 45 })).toEqual([])
    expect(
      validateValues(gym, { category: 'push', exercises: [ex('bench', [[-1, 60]])] }),
    ).toContain('Reps and weights can’t be negative.')
  })

  it('flags personal records against everything before', () => {
    const a = logged({ category: 'push', exercises: [ex('bench', [[5, 60]])] }, '2026-03-02')
    const b = logged(
      { category: 'push', exercises: [ex('bench', [[5, 62.5]]), ex('ohp', [[5, 40]])] },
      '2026-03-05',
    )
    const c = logged({ category: 'push', exercises: [ex('bench', [[3, 60]])] }, '2026-03-09')
    expect(prsIn(b, [a, b, c])).toEqual(['bench'])
    expect(prsIn(c, [a, b, c])).toEqual([])
  })

  it('prefills the next day of the split and the usual duration, never the sets', () => {
    expect(prefillValues(gym, [], ctx)).toMatchObject({ category: 'push', minutes: 60 })
    const pull = logged({ category: 'pull', exercises: [ex('deadlift', [[5, 120]])] }, '2026-03-03')
    const push = logged({ category: 'push', minutes: 50 }, '2026-03-09')
    // Newest first: last was push, so pull is next. Sets live in the lifting app.
    const v = prefillValues(gym, [push, pull], ctx)
    expect(v).toMatchObject({ category: 'pull', minutes: 50, exercises: [] })
  })

  it('offers Upper and Lower days alongside Push, Pull and Legs', () => {
    expect(optionsFor(gym.fields[0]!, ctx).map((o) => o.label)).toEqual([
      'Push',
      'Pull',
      'Legs',
      'Upper',
      'Lower',
    ])
    // Shared exercises keep one id, so their history and PRs are one across days.
    const upper = DEFAULT_GYM_LIBRARY.find((g) => g.id === 'upper')!
    expect(upper.items.map((i) => i.id)).toContain('bench-press')
  })

  it('learns which day comes next from your own sessions', () => {
    // Newest first, as history always is.
    const days = (...ids: string[]) => ids.map((category) => logged({ category, minutes: 60 }))
    // Push/Pull/Legs: after Legs comes Push, not the Upper day that follows it in the list.
    expect(
      nextGymDay(days('legs', 'pull', 'push', 'legs', 'pull', 'push'), DEFAULT_GYM_LIBRARY),
    ).toBe('push')
    // Upper/Lower: after Lower comes Upper.
    expect(nextGymDay(days('lower', 'upper', 'lower', 'upper'), DEFAULT_GYM_LIBRARY)).toBe('upper')
    // Both mixed (PPLUL): after Lower comes Push, after Legs comes Upper.
    const ppul = [
      'lower',
      'upper',
      'legs',
      'pull',
      'push',
      'lower',
      'upper',
      'legs',
      'pull',
      'push',
    ]
    expect(nextGymDay(days(...ppul), DEFAULT_GYM_LIBRARY)).toBe('push')
    expect(nextGymDay(days(...ppul.slice(2)), DEFAULT_GYM_LIBRARY)).toBe('upper')
    // Nothing learnt yet: the list's order, from the first day.
    expect(nextGymDay([], DEFAULT_GYM_LIBRARY)).toBe('push')
    expect(nextGymDay(days('legs'), DEFAULT_GYM_LIBRARY)).toBe('upper')
    // A change of routine takes over, because only the last 20 sessions count: ten rounds of
    // Push → Pull → Legs, then seven of Upper → Lower → Legs. Over all of history, Push would
    // still follow Legs more often; lately it's Upper.
    const old = Array.from({ length: 10 }, () => ['legs', 'pull', 'push']).flat()
    const now = Array.from({ length: 7 }, () => ['legs', 'lower', 'upper']).flat()
    expect(nextGymDay(days(...now, ...old), DEFAULT_GYM_LIBRARY)).toBe('upper')
    expect(nextGymDay(days(...now.slice(0, 3), ...old), DEFAULT_GYM_LIBRARY)).toBe('push')
  })

  it('adds Upper and Lower to an edited split, once, and not over days of those names', () => {
    const lib = (...names: string[]) =>
      names.map((n) => ({ id: n.toLowerCase(), name: n, items: [] }))
    expect(withUpperLower(lib('Push', 'Pull')).map((g) => g.name)).toEqual([
      'Push',
      'Pull',
      'Upper',
      'Lower',
    ])
    const own = [...lib('Full body'), { id: 'top-half', name: ' upper ', items: [] }]
    expect(withUpperLower(own).map((g) => g.name)).toEqual(['Full body', ' upper ', 'Lower'])
    const done = lib('Upper', 'Lower')
    expect(withUpperLower(done)).toBe(done)
  })

  it('logs a session from a day and a duration alone', () => {
    const values = { category: 'legs', minutes: 60 }
    expect(validateValues(gym, values)).toEqual([])
    expect(evaluate(gym, values, ctx)).toMatchObject({ base: 60 * settings.timeRate, effort: 60 })
    expect(gym.summary(values, ctx)).toBe('Legs · 1 h')
  })

  it('reads fine with no exercise detail at all', () => {
    const es = [
      logged({ category: 'push', minutes: 60 }),
      logged({ category: 'pull', minutes: 45 }),
    ]
    const shown = gym.stats.map((s) => [s.key, s.compute(es, ctx)])
    // Sessions and time live in the page header, so the stats are the gym-specific ones.
    expect(Object.fromEntries(shown)).toMatchObject({ 'fav-day': 'Push', prs: null, volume: null })
    expect(gym.records!(es, ctx)).toEqual([])
    const grouped = gym.charts.filter((c) => c.type === 'grouped')
    for (const c of grouped) if (c.type === 'grouped') expect(c.groups(es, ctx)).toEqual([])
  })

  it('follows an edited split', () => {
    const custom = ctxOf(gym, {
      config: {
        library: [
          { id: 'upper', name: 'Upper', items: [] },
          { id: 'lower', name: 'Lower', items: [] },
        ],
      },
    })
    expect(prefillValues(gym, [], custom).category).toBe('upper')
    expect(optionsFor(gym.fields[0]!, custom).map((o) => o.label)).toEqual(['Upper', 'Lower'])
    expect(optionsFor(gym.fields[0]!, ctx).map((o) => o.label)).toEqual(
      DEFAULT_GYM_LIBRARY.map((g) => g.name),
    )
  })
})

// ── Faith ───────────────────────────────────────────────────────────────────────────────────

describe('prayer', () => {
  it('counts a prayer with no duration as a few minutes', () => {
    const ctx = ctxOf(prayer)
    expect(evaluate(prayer, { type: 'rosary' }, ctx).effort).toBe(DEFAULT_PRAYER_MINUTES)
    expect(evaluate(prayer, { type: 'rosary', minutes: 20 }, ctx).base).toBe(20 * settings.timeRate)
    expect(prefillValues(prayer, [], ctx).minutes).toBe(10)
  })
})

describe('scripture', () => {
  const ctx = ctxOf(scripture)

  it('reads chapter ranges clamped to the book', () => {
    expect(chapterRange({ book: 'jude', from: 1, to: 5 })).toEqual([1])
    expect(chapterRange({ book: 'mark', from: 3 })).toEqual([3])
    expect(chapterRange({ book: 'nowhere', from: 1 })).toEqual([])
  })

  it('continues from the next chapter, then the next book', () => {
    expect(prefillValues(scripture, [], ctx)).toMatchObject({ book: 'john', from: 1, to: 1 })
    const mid = logged({ book: 'mark', from: 3, to: 4 })
    expect(prefillValues(scripture, [mid], ctx)).toMatchObject({ book: 'mark', from: 5, to: 6 })
    const end = logged({ book: 'mark', from: 16, to: 16 })
    expect(prefillValues(scripture, [end], ctx)).toMatchObject({ book: 'luke', from: 1, to: 1 })
  })

  it('tracks coverage and finished books', () => {
    const jude = logged({ book: 'jude', from: 1, to: 1 })
    const ruth = logged({ book: 'ruth', from: 1, to: 3 })
    expect(scriptureInternals.completedBooks([jude, ruth]).map((b) => b.id)).toEqual(['jude'])
    expect(scriptureInternals.readSet([jude, ruth]).size).toBe(4)
  })

  it('earns XP per chapter, more with time spent', () => {
    const r = evaluate(scripture, { book: 'mark', from: 1, to: 2 }, ctx)
    expect(r.primary).toBe(2)
    expect(r.base).toBeGreaterThan(0)
    expect(evaluate(scripture, { book: 'mark', from: 1, to: 2, minutes: 30 }, ctx).base).toBe(
      30 * settings.timeRate + 8,
    )
  })

  it('knows the canon', () => {
    expect(BOOKS.filter((b) => b.section !== 'Deuterocanonical')).toHaveLength(66)
    expect(
      BOOKS.filter((b) => b.section !== 'Deuterocanonical').reduce((n, b) => n + b.chapters, 0),
    ).toBe(1189)
  })
})

describe('calisthenics', () => {
  const ctx = ctxOf(calisthenics)

  it('is a session summary: duration, an optional focus, effort and a note', () => {
    expect(calisthenics).toMatchObject({
      key: 'calisthenics',
      scoreboard: true,
      difficultyLabel: 'Effort',
    })
    expect(calisthenics.fields.map((f) => f.key)).toEqual(['minutes', 'focus'])
    expect(calisthenics.fields.find((f) => f.key === 'focus')!.required).toBeFalsy()
    // A first log is one tap: the duration starts filled in.
    const values = prefillValues(calisthenics, [], ctx)
    expect(values.minutes).toBe(45)
    expect(validateValues(calisthenics, values)).toEqual([])
    expect(calisthenics.summary({ minutes: 45, focus: 'muscle-up-work' }, ctx)).toBe(
      '45 min · Muscle-up work',
    )
  })

  it('earns time XP at the standard rate, whatever the focus', () => {
    expect(evaluate(calisthenics, { minutes: 30 }, ctx)).toEqual({
      base: 60,
      effort: 30,
      primary: undefined,
    })
    expect(evaluate(calisthenics, { minutes: 30, focus: 'muscle-up-work' }, ctx).base).toBe(60)
  })

  it('shows this week and the main focus, and leaves sessions and time to the header', () => {
    const es = [
      logged({ minutes: 40, focus: 'pull-ups' }),
      logged({ minutes: 30, focus: 'pull-ups' }),
      logged({ minutes: 50, focus: 'dips' }),
    ]
    const stat = (key: string) => calisthenics.stats.find((s) => s.key === key)?.compute(es, ctx)
    expect(stat('sessions')).toBeUndefined()
    expect(stat('time')).toBeUndefined()
    expect(stat('week')).toBe('3')
    expect(stat('fav-focus')).toBe('Pull-ups')
  })
})

describe('study time', () => {
  it('counts as a session of the skill studied, with nothing to mark', () => {
    expect(DEFINITIONS.some((d) => d.key === 'studying')).toBe(false)
    for (const def of DEFINITIONS) {
      expect(
        def.fields.some((f) => f.key === 'study'),
        def.key,
      ).toBe(false)
      expect(
        def.stats.some((s) => s.key === 'study'),
        def.key,
      ).toBe(false)
    }
  })
})

describe('the new skills', () => {
  const def = (key: string) => DEFINITIONS.find((d) => d.key === key)!

  it('car mechanics keeps records per car from your own list of cars', () => {
    const car = def('car-mechanics')
    const ctx = ctxOf(car, {
      config: {
        options: {
          vehicle: [
            { value: 'golf', label: 'Golf' },
            { value: 'van', label: 'Van' },
          ],
        },
      },
    })
    expect(
      optionsFor(
        car.fields.find((f) => f.key === 'vehicle')!,
        ctx,
      ).map((o) => o.label),
    ).toEqual(['Golf', 'Van'])
    const es = [
      logged(
        { vehicle: 'golf', job: 'brakes', minutes: 90, odometer: 152300, finished: true },
        '2026-03-09',
      ),
      logged({ vehicle: 'van', job: 'oil-change', minutes: 45, parts: 39.5 }, '2026-03-08'),
      logged({ vehicle: 'golf', job: 'service', minutes: 60 }, '2026-03-02'),
    ]
    expect(car.records!(es, ctx)).toEqual([
      { label: 'Golf', value: '2 h 30 min', detail: 'last: Brakes on 9 Mar · 152,300 km' },
      { label: 'Van', value: '45 min', detail: 'last: Oil change on 8 Mar' },
    ])
    expect(car.stats.find((s) => s.key === 'parts')!.compute(es, ctx)).toBe('€39.50')
    // With one car in the list, a first log needs no tap to pick it.
    expect(prefillValues(car, [], ctxOf(car))).toMatchObject({ vehicle: 'my-car', minutes: 60 })
    expect(prefillValues(car, [], ctx).vehicle).toBeUndefined()
    // Money never earns XP.
    expect(evaluate(car, { vehicle: 'van', minutes: 45, parts: 500 }, ctx).base).toBe(90)
  })

  it('LEGO counts pieces and time for finished builds', () => {
    const lego = def('lego-building')
    const ctx = ctxOf(lego)
    const es = [
      logged({ set: 'Lamborghini', minutes: 120, finished: true, pieces: 3696 }, '2026-03-09'),
      logged({ set: 'Lamborghini', minutes: 90 }, '2026-03-05'),
      logged({ set: 'Castle', minutes: 60, kind: 'own-design' }, '2026-03-01'),
    ]
    expect(lego.records!(es, ctx)).toEqual([
      {
        label: 'Lamborghini',
        value: '3,696 pieces',
        detail: '3 h 30 min over 2 sessions · finished 9 Mar',
      },
    ])
    expect(lego.stats.find((s) => s.key === 'pieces')!.compute(es, ctx)).toBe('3,696')
  })

  it('gaming works out a win rate only from sessions with a result', () => {
    const gaming = def('gaming')
    const ctx = ctxOf(gaming)
    const es = [
      logged({ game: 'Rocket League', minutes: 60, result: 'win' }),
      logged({ game: 'Rocket League', minutes: 30, result: 'loss' }),
      logged({ game: 'Zelda', minutes: 120 }),
    ]
    const stat = (k: string) => gaming.stats.find((s) => s.key === k)!.compute(es, ctx)
    expect([stat('winRate'), stat('top'), stat('games')]).toEqual(['50%', 'Zelda', '2'])
  })

  it('gaming earns 1 XP a minute, half the standard rate', () => {
    const gaming = def('gaming')
    const ctx = ctxOf(gaming)
    expect(evaluate(gaming, { minutes: 90 }, ctx)).toEqual({
      base: 90,
      effort: 90,
      primary: undefined,
    })
    // It follows the global rate if that's tuned.
    expect(evaluate(gaming, { minutes: 90 }, { ...ctx, timeRate: 3 }).base).toBe(135)
  })

  it('dancing counts performances and competitions', () => {
    const dancing = def('dancing')
    const ctx = ctxOf(dancing)
    const es = [
      logged({ style: 'salsa', setting: 'class', minutes: 60 }),
      logged({ style: 'salsa', setting: 'performance', minutes: 15 }),
    ]
    expect(dancing.stats.find((s) => s.key === 'stage')!.compute(es, ctx)).toBe('1')
    expect(dancing.summary(es[1]!.values, ctx)).toBe('15 min · Salsa · Performance')
  })
})
