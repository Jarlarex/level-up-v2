# Implementation Plan: Review fixes for the phone pass

Spec: `SPEC.md` (approved 2026-10-08). Tasks: `tasks/todo.md`.

## Overview

Close the twelve review findings on commits `3ce11ba..dade9d2` in two commits: first the
regression, the behaviour slips, the missing test, the duplicated helper and the nits; then the
one refactor, moving the habit check-in prompt into a hook the Today and Habits screens own.
Each task leaves `npm run check` green; the e2e suite runs at each checkpoint.

## Architecture Decisions

- **Scroll reset is opted out per navigation, not globally.** `ScrollRestoration` stays in the
  shell (it fixed a real bug); the skill page's tab switch passes `preventScrollReset: true`
  because it changes the URL without changing the page. It is the only `useSearchParams` caller.
- **Definition logic lives in `src/skills/helpers.ts`.** `hasValue` and `visibleStats` are
  about definitions and logged values, so they sit beside `common`, `num`, `str`, where
  `helpers.test.ts` can cover them without React.
- **Derived habit counts live in `src/data/habits.ts`.** `habitsLeftToday(world)` moves next to
  the habit services; `useAppBadge` keeps only the side effect. `habits.ts` imports the `World`
  type only, so no runtime cycle with `world.ts`.
- **The prompt is owned by the screen that lists habits.** `useHabitPrompt(world)` returns
  `{ habit, prompt, dismiss }` and owns the minute tick and the dismissed set; Today and Habits
  each call it, render `HabitPromptCard` from it, and filter the prompted habit out of their own
  lists in the same render. The Shell stops rendering the card and the store loses
  `promptedHabit`. One screen is mounted at a time, so there is one interval.
- **C9 is declined on purpose** and recorded in `docs/TASKS.md`.

## Task List

### Phase 1: Fixes and nits (commit 1)

- [x] Task 1: Skill-page tab switch keeps the tab bar in view (R1)
- [x] Task 2: `hasValue` and `visibleStats` in helpers, tested; used by Quick Log and the skill page (R3, R4)
- [x] Task 3: Habit streak slot: "Start today" only when due (R2)
- [x] Task 4: `habitsLeftToday` into the data layer; badge cleared in demo (C8, R5)
- [x] Task 5: Columns: peak label always, label row always reserved (C7)
- [x] Task 6: Nits: 30-day axis tick, redundant `!done` (N10, N11)
- [x] Task 7: Amount-quest prefill e2e (N12)

### Checkpoint: Fixes

- [x] `npm run check` green; `npm run e2e` green on phone and desktop
- [x] Browser look at 375×812: skill page tabs, Habits "Not due today", a chart whose peak is this week
- [x] `docs/TASKS.md` gains a "Review fixes" section, including the C9 decision
- [x] Commit 1

### Phase 2: Prompt hook (commit 2)

- [ ] Task 8: `useHabitPrompt(world)` hook; `HabitPromptCard` becomes presentational (C6)
- [ ] Task 9: Today owns the card and filters its list; Shell and store lose the prompt (C6)
- [ ] Task 10: Habits owns the card and filters its lists; e2e proves the habit shows once (C6)

### Checkpoint: Complete

- [ ] `npm run check` and `npm run e2e` green
- [ ] No reference to `promptedHabit` remains (`grep -rn promptedHabit src` is empty)
- [ ] `docs/TASKS.md` updated; `SPEC.md` status set to done
- [ ] Commit 2

## Risks and Mitigations

| Risk                                                                                                       | Impact | Mitigation                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preventScrollReset` doesn't apply to `setSearchParams` the way it does to `<Link>`                        | High   | Task 1 is first and verified in the browser before anything else; fallback is `navigate(…, { replace: true, preventScrollReset: true })` with the same search string                     |
| A `field` annotation names a value that is never "present" by `hasValue` (e.g. a toggle logged as `false`) | Medium | `hasValue` treats `false` as absent on purpose (unticked); the unit test covers a toggle ticked once; the definitions test already checks every `field` key exists                       |
| The C6 e2e depends on wall-clock time to trigger a check-in                                                | Medium | The test sets "Day ends at" to 00:00 in Settings, then creates a "before" habit timed two minutes earlier than now, so the prompt is due immediately; the only blind spot is 00:00–00:02 |
| Moving the card out of the Shell changes its position relative to the demo banner                          | Low    | Screens render it first, under the banner, where it was; checked at phone size                                                                                                           |
| Two screens each run a minute interval                                                                     | Low    | Only one of Today/Habits is mounted at a time; the hook owns the interval                                                                                                                |

## Open Questions

None. All four decisions are recorded in `SPEC.md`.
