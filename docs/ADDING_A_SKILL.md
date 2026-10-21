# Adding a skill

Every built-in skill is one **definition** in `src/skills/definitions/`. The definition is the
only place a skill's behaviour lives. Everything below is generated from it, and no skill has its
own screen:

- the Quick Log form: basic fields, then "More details";
- prefill and presets;
- validation messages;
- XP (base and effort);
- the skill page: stats, records, charts and milestones;
- history and journal lines;
- the template picker and onboarding list.

To add a skill, write a definition and list it. That's the whole job, with no exceptions: not
even an icon needs another file (see Icons below).

## 1. Write the definition

Pick the file for its category (`fitness.ts`, `mind.ts`, `faith.ts`…), or add a file if none
fits. This is a complete, real example:

```ts
const stretchFocus = f.select(
  'focus',
  'Focus',
  opts('Full body', 'Hips', 'Hamstrings', 'Shoulders', 'Back', 'After a run'),
)

export const stretching: SkillDefinition = {
  key: 'stretching', // the name in kebab case; stored on skills, so permanent
  name: 'Stretching',
  icon: 'wind', // a key from src/content/icons.ts, or bring your own (see Icons)
  category: 'fitness', // a key from src/content/categories.ts
  description: 'Time by focus area and type of stretching.',
  difficulty: 'easy',
  weights: { endurance: 0.4, discipline: 0.4 }, // attributes it trains, 0–1
  legacyMode: 'time', // closest plain tracking mode, see below
  fields: [
    f.duration({ basic: true, required: true, presets: [5, 10, 15, 20, 30] }),
    stretchFocus,
    f.select('type', 'Type', opts('Static', 'Dynamic', 'Foam rolling', 'Mobility drills')),
  ],
  xp: (v, ctx) => ({ base: timeXp(v, ctx), effort: effortOf(v, 0) }),
  summary: (v) =>
    line(
      num(v, 'minutes') && fmt.hours(num(v, 'minutes')!),
      optionLabel(stretchFocus, str(v, 'focus')),
    ),
  stats: [common.sessions(), common.time(), common.favourite(stretchFocus, 'Most common focus')],
  charts: [common.minutesPerWeek(), common.timeBy(stretchFocus, 'Time by focus')],
  milestones: [common.hoursMilestone(10), common.sessionsMilestone(50)],
}
```

### Icons

`icon` is a key from the shared set in `src/content/icons.ts`. If none fits, bring any Phosphor
icon in the definition itself, under a key of its own:

```ts
import { CarProfileIcon } from '@phosphor-icons/react'

export const carMechanics: SkillDefinition = {
  key: 'car-mechanics',
  name: 'Car Mechanics',
  icon: 'car',
  iconComponent: CarProfileIcon,
  // …
}
```

Either way the icon joins the full set (`src/skills/icons.ts`) that every picker offers, so any
skill, built-in or your own, and any habit or reward can use it. Icons are never removed from the
set, so nothing stored ever loses its icon.

## 2. List it

Add it to `ALL_DEFINITIONS` in `src/skills/definitions/index.ts`, in its category's block. That
order is the order of the template picker.

## 3. Run the tests

```bash
npm run test
```

`src/skills/definitions.test.ts` checks every definition automatically, so a new one is tested
without writing anything. It checks that:

- keys and option values are unique;
- the icon and category exist, and an icon a definition brings has a key of its own;
- every required field is basic, so a one-tap log is always possible;
- sample values validate and earn positive XP;
- empty values never earn negative XP or NaN;
- every stat, chart, record and milestone runs on empty and on real history.

Add a focused test as well if the skill has its own maths, as Gym's PRs and Scripture's coverage do.

## Scoreboard or tracker?

Level Up is the scoreboard, not the tracker. If a dedicated app obviously keeps the detail for
this activity (a lifting app, Strava, Duolingo, a prayer app), log only what's
needed to award XP, keep a streak and show progress: usually a duration, plus one headline
number or choice. Don't add fields people would be copying out of the other app.

Mark such a definition `scoreboard: true`. The log form then shows the note in the main form and
labels the folded section "Add detail" instead of "More details". A test checks that a
scoreboard skill's first log needs at most one choice and that nothing optional is required.

`difficultyLabel` renames the log's difficulty control for a skill (Gym calls it "Effort").

## Fields

Build fields with the `f` helpers in `src/skills/helpers.ts`:

| Helper                              | Renders as                                      | Value              |
| ----------------------------------- | ----------------------------------------------- | ------------------ |
| `f.duration()`                      | minutes, with preset chips                      | `minutes` (number) |
| `f.duration({ seconds: true })`     | h : mm : ss, kept to the second                 | `minutes` (number) |
| `f.amount(label, unit)`             | the skill's main amount                         | `amount` (number)  |
| `f.number(key, label, { unit })`    | a decimal input with optional presets           | number             |
| `f.select(key, label, opts(...))`   | chips; longer menus show the 5 most used + More | option value       |
| `f.multi(key, label, opts(...))`    | toggle chips                                    | string[]           |
| `f.rating(key, label)`              | 1–5 buttons                                     | number             |
| `f.text(key, label)`                | text, optionally with suggestions from history  | string             |
| `f.toggle(key, label)`              | a switch                                        | boolean            |
| `f.time(key, label)`                | 24-hour time                                    | "HH:MM"            |
| `{ type: 'library-group' }`         | a day or group from the skill's library         | group id           |
| `{ type: 'exercises', groupField }` | the exercise and set editor (see Gym)           | ExerciseLog[]      |

Options common to all fields:

- `basic: true` shows the field straight away. Anything else goes under "More details".
  Keep a basic log down to one or two taps.
- `required: true` must be filled in. A required field must also be basic.
- A required duration starts at 30 minutes.
- `default` sets the starting value for a first log.
- `prefill: false` stops the field copying from the last entry. Use it for things that change
  every time, such as distance, notes or a score.
- On a select, `editable: true` lets people change the option list in the skill editor. Their
  list is saved on the skill as `config.options[key]`.
- A required select whose list has only one option is picked automatically, so Car Mechanics
  with one car in the list needs no tap.
- `hint` puts a short line under a select's chips, for example where to edit its list.

Two values have fixed keys: `minutes` and `amount`. They're stored on the entry itself, because
the XP engine, quests and insights read them. Every other key is stored in `entry.details`.

Use `requireAny: ['amount', 'minutes']` when a log needs either one, as Reading takes pages or
a duration.

## XP

`xp(values, ctx)` returns:

- `base`: XP before the multipliers. Difficulty, streak, first of the day, personal best,
  comeback, prestige and the long-day damper are all applied afterwards by the engine, exactly as
  for every other skill.
- `effort`: minutes of effort. It feeds the daily diminishing-returns budget, which stops spam:
  past 4 and 8 hours of effort a day, XP is halved and then quartered. If there's no duration,
  estimate one. Gym uses 3 minutes per working set.
- `primary` (optional): the headline amount (distance, volume, chapters) used for personal bests.

Rules of thumb:

- Time is worth `ctx.timeRate` XP a minute (2 by default). Anything else should land in the same
  range as the equivalent time.
- Use `ctx.xpPerUnit` and `ctx.sessionXp` rather than hard-coded rates, so people can tune them
  in the editor.
- Never pay XP for money, or for anything you can inflate without effort.
- The result is cleaned before use: negative numbers and NaN become 0.

Helpers: `timeOnly`, `timeXp`, `sessionXp`, `effortOf`.

## Stats, charts, records and milestones

These all receive the skill's history as `LoggedEntry[]`, newest first. Each entry has its
`values`, `dayKey` and the XP it earned.

- **Stats** return a formatted string, or `null` to hide the stat until there's data.
- **Charts** come in four types. Each gets one hue, a readout line and a "Show as table" option
  for free.
  - `weekly`: a total or maximum per week, as columns over 12 weeks.
  - `series`: one point per entry, as a line. Set `lowerIsBetter` for pace.
  - `breakdown`: totals by a key, as ranked bars.
  - `grouped`: a series or weekly total for one chosen group, such as one exercise. It comes
    with a picker.
- **Records** are a table of label, value and detail rows (Gym uses one row per exercise).
- **Milestones** return `{ current, target }` and show as progress bars.

The `common.*` factories cover the usual cases: sessions, total time, longest, minutes per week,
time by an option, hours, sessions and streak milestones.

Format with `fmt` (`fmt.hours`, `fmt.km`, `fmt.kg`, `fmt.pace`, `fmt.day`…). It uses the
`en-IE` locale: metric units, 24-hour time and day-month dates. Weeks start on Monday unless the
person changes it.

## Prefill

By default a new log starts from the field defaults, then copies the last entry's prefillable
values. For anything smarter, add `prefill(history, ctx)`. Two examples:

- Gym picks the day that usually follows your last one, learnt from your recent sessions.
- Scripture continues from the chapter after the last reading.

## Editable lists and libraries

`defaultConfig` holds the starting option lists or library. The skill editor's "Lists and
options" section edits a copy saved on the skill, so the definition's defaults never change.
Removing an option only hides it from the form: old entries keep their value and their label.

## Removing a field

Take it out of the definition, then list its key under the definition's key in `DROPPED_FIELDS`
in `src/data/libraryTrim.ts` and add a database version that runs `trimLibrary`. Old entries
(and backups imported later) lose that value and keep everything else. Only do this for a field
that never counted towards XP; if it did, keep reading it in `xp()` so old entries keep their XP.

## Removing a skill

Take its definition out of `ALL_DEFINITIONS` and add its key to `RETIRED_SKILLS` in
`src/data/libraryTrim.ts`, with `mergeInto` if its history belongs in another skill. Then add a
database version in `src/data/db.ts` that runs `trimLibrary`. A merged skill's entries move into
its replacement; any other is deleted for good with everything logged to it, and achievements
that rested on it are checked again. Backups imported later get the same treatment, and Today
shows a one-time note of what happened, with the entries and XP that went. Keep the key in `RETIRED_SKILLS`
for good.

## Legacy mode and old data

`legacyMode` is the plain tracking mode closest to the skill (`time`, `amount`, `session` or
`timeAmount`). It is stored on the skill, so backups stay readable by older versions.

Entries logged before definitions existed have no `pricing` flag. The engine keeps pricing them
by that mode, so their XP never changes. Entries logged since are priced by the definition.

If a definition's XP rule changes, its old entries must keep what they earned. Either keep
reading their old fields in `xp()` (as Language Learning does for words), or, when the old rule
is gone for good, store what each one earned: `pricing: 'fixed'` with `base` and `effort` on
the entry, worked out once in `trimLibrary`. Calisthenics did this when it stopped counting reps.
Only change existing XP on purpose, as Gaming did when it dropped to 1 XP a minute.

If you rename a skill's display name, nothing breaks, because skills are linked by `key`. Never
change a field `key` or an option `value` that has shipped; add new ones instead. A skill's
`key` is its name in kebab case (a test checks). If a key ever has to change, map the old one
to the new in `RENAMED_KEYS` in `src/data/libraryTrim.ts`, so existing data and backups follow.

## Checklist

- [ ] Definition written, with a stable `key` and British/Irish spelling
- [ ] Listed in `ALL_DEFINITIONS`
- [ ] Required fields are basic, and a basic log takes under 5 seconds
- [ ] Scoreboard or tracker decided; no fields that copy another app's detail
- [ ] XP is in line with time spent; effort is estimated when there's no duration
- [ ] Icon is a key from the shared set, or the definition brings its own with `iconComponent`;
      no colours or emoji in the definition
- [ ] `npm run check` passes
- [ ] A row added to `docs/SKILL_AUDIT.md`
