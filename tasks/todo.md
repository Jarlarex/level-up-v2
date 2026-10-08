# Tasks: Review fixes for the phone pass

Spec: `SPEC.md`. Plan: `tasks/plan.md`. Each task ends with `npm run check` green and Prettier
run on touched files. Built with `/build auto`, so each task landed as its own commit; the
"Commit 1" and "Commit 2" lines below mark the two phases' checkpoints (Tasks 8 and 9 share a
commit, as the plan allowed). Commit messages end with
`Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Phase 1: Fixes and nits (commit 1)

## Task 1: Skill-page tab switch keeps the tab bar in view (R1)

**Description:** Switching Overview / History / Records writes `?tab=` to the URL, and the new
`ScrollRestoration` in the shell treats that as a new page and scrolls to the top, defeating the
page's own "keep the stuck tab bar at the top" handling. Opt that one navigation out of the
scroll reset and prove it with an e2e test on a page long enough to scroll.

**Acceptance criteria:**

- [x] `setParams(…, { replace: true, preventScrollReset: true })` in `SkillDetail`
- [x] On a demo skill page scrolled by 400px, choosing History leaves `window.scrollY > 0` and the
      tab bar's top within 0–8px of the viewport top
- [x] Tab switches from an unscrolled page are unchanged (no jump)

**Verification:**

- [x] `npx playwright test e2e/usability.spec.ts -g "tab bar"` passes on phone and desktop
- [x] Browser: demo Guitar page, scroll, tap History, bar stays put
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/features/skills/SkillDetail.tsx`
- `e2e/usability.spec.ts`

**Estimated scope:** S

## Task 2: `hasValue` and `visibleStats` in helpers, tested (R3, R4)

**Description:** The "is this field filled in" rule exists twice (Quick Log's `hasValue`, the
stat gate in `SkillInsights`), and the gate survived a mutation because it lives in a component.
Move both into `src/skills/helpers.ts`, test them, and make the two callers use them.

**Acceptance criteria:**

- [x] `export const hasValue = (v: FieldValue): boolean` in `helpers.ts`; `QuickLog` imports it;
      no second definition (`grep -rn "v !== '' && v !== false" src` hits only helpers)
- [x] `export function visibleStats(def, history): StatDef[]` in `helpers.ts`; `SkillInsights`
      maps over its result instead of filtering inline
- [x] `helpers.test.ts` covers: a stat without `field` always shows; a stat with `field` is hidden
      on empty history and on history without that field, shown once an entry has it; a toggle
      logged `false` doesn't count, `true` does; `field: ['bedtime', 'wake']` shows when either
      is present
- [x] Mutation check: inverting `!s.field || logged(...)` makes at least one of those tests fail

**Verification:**

- [x] `npx vitest run src/skills/helpers.test.ts`
- [x] Mutation run, then `git checkout -- src/skills/helpers.ts`
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/skills/helpers.ts`
- `src/skills/helpers.test.ts`
- `src/features/skills/SkillInsights.tsx`
- `src/features/log/QuickLog.tsx`

**Estimated scope:** M

## Task 3: Habit streak slot: "Start today" only when due (R2)

**Description:** A habit with no streak that isn't due today (Mon/Wed/Fri on a Tuesday) reads
"Start today" in the Habits screen's "Not due today" group. Show the invitation only when the
habit is due today; otherwise the slot is empty.

**Acceptance criteria:**

- [x] `stats.current > 0` → flame and count (unchanged)
- [x] `stats.current === 0 && stats.dueToday` → "Start today"
- [x] `stats.current === 0 && !stats.dueToday` → nothing rendered in the slot
- [x] Row heights in a mixed group stay equal (the slot is inline, no fixed height needed)

**Verification:**

- [x] Browser at 375×812: Habits screen with a Mon/Wed/Fri habit on a day it isn't due
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/features/habits/HabitRow.tsx`

**Estimated scope:** XS

## Task 4: `habitsLeftToday` into the data layer; badge cleared in demo (C8, R5)

**Description:** `habitsLeftToday(world)` is derived data and belongs beside the habit services;
the hook should hold only the browser side effect. While there, the badge must not reflect demo
data: in demo mode it clears the badge and never sets it.

**Acceptance criteria:**

- [x] `export function habitsLeftToday(world: World): number` in `src/data/habits.ts` (type-only
      import of `World`); `useAppBadge.ts` imports it and contains only the hook
- [x] The existing test moves to `src/data/habits.test.ts` (new file) unchanged in substance
- [x] `useAppBadge`: when `isDemo()` is true the effect calls `clearAppBadge()` (if available) and
      never `setAppBadge`; outside demo behaviour is unchanged
- [x] `src/app/useAppBadge.test.ts` is deleted (its test moved)

**Verification:**

- [x] `npx vitest run src/data/habits.test.ts`
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/data/habits.ts`
- `src/data/habits.test.ts`
- `src/app/useAppBadge.ts`
- `src/app/useAppBadge.test.ts` (removed)

**Estimated scope:** S

## Task 5: Columns: peak label always, label row always reserved (C7)

**Description:** With `emphasis` set, the peak's value label is skipped when the peak is the
emphasised column, and the 16px label row is only added when a label is drawn, so the bar area
changes height between states. Draw the label whenever `emphasis` and `format` are given, and
reserve the row in the same condition.

**Acceptance criteria:**

- [x] `const labelPeak = emphasis !== undefined && !!format && peak >= 0` (no `peak !== emphasis`)
- [x] `pt-4` applies whenever `emphasis !== undefined && format` is given, regardless of data
- [x] Insights charts (no `emphasis`) render exactly as before: no label, no padding

**Verification:**

- [x] Browser: a demo skill whose best week is this week (log a long session first) shows the
      value above the ink column; a skill whose peak is earlier is unchanged
- [x] Browser: Insights "Best days of the week" unchanged
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/components/charts.tsx`

**Estimated scope:** XS

## Task 6: Nits: 30-day axis tick, redundant `!done` (N10, N11)

**Description:** Two readability nits from the review.

**Acceptance criteria:**

- [x] `XpChart`: `const tick = (days.length - 1 - i) % 7 === 0` and the unreachable
      `i === 0 ? 'justify-start'` branch is gone; the Guitar page still shows four dates and "Today"
- [x] `QuestCard`: `loggable` no longer tests `!done`; behaviour unchanged (e2e "quest that counts
      minutes" still passes)

**Verification:**

- [x] Browser: skill page 30-day axis labels unchanged
- [x] `npx playwright test e2e/usability.spec.ts -g "counts minutes"`
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/features/skills/SkillDetail.tsx`
- `src/features/quests/QuestCard.tsx`

**Estimated scope:** XS

## Task 7: Amount-quest prefill e2e (N12)

**Description:** Only the minutes branch of the quest-to-Quick-Log prefill is tested. Add the
amount branch.

**Acceptance criteria:**

- [x] New test: onboard with Running, create a weekly quest "Run 10 km" with an Amount target of
      10, go to Today, tap it, expect Quick Log on Running with `Distance (km)` = `10`
- [x] Passes on phone and desktop

**Verification:**

- [x] `npx playwright test e2e/usability.spec.ts -g "amount"`

**Dependencies:** None

**Files likely touched:**

- `e2e/usability.spec.ts`

**Estimated scope:** XS

## Checkpoint: After Tasks 1–7

- [x] `npm run check` green
- [x] `npm run e2e` green (phone and desktop, including the axe scans)
- [x] Browser look at 375×812: skill tabs, Habits "Not due today", a this-week-peak chart
- [x] `docs/TASKS.md`: "Review fixes" section listing R1–R5, C7, C8, N10–N12, and the C9 decision
      ("custom-noun session stats stay: they're the skill's own vocabulary")
- [x] Commit 1: "Review fixes: tab scroll, honest streak copy, tested stat gating, badge in demo"

## Phase 2: Prompt hook (commit 2)

## Task 8: `useHabitPrompt(world)` hook; `HabitPromptCard` becomes presentational (C6)

**Description:** Pull the prompt selection (minute tick, dismissed set, `currentHabitPrompts`)
out of `HabitPromptCard` into a hook, so the screen that lists habits can both show the card and
hide the row in one render. The card takes what to show and what to do on "no".

**Acceptance criteria:**

- [x] `src/features/habits/useHabitPrompt.ts` exports
      `useHabitPrompt(world: World): { habit: Habit; prompt: HabitPrompt; dismiss: () => void } | null`
- [x] `HabitPromptCard` props are `{ world, habit, prompt, onNo }`; it has no state of its own
      beyond what `Prompt` had, and no store access
- [x] `readDismissed` / `writeDismissed` are called only from the hook

**Verification:**

- [x] `npm run check` (the Shell still compiles against the old props until Task 9, so do Tasks
      8 and 9 together before committing if the types force it)

**Dependencies:** None (Phase 1 committed first)

**Files likely touched:**

- `src/features/habits/useHabitPrompt.ts`
- `src/features/habits/HabitPromptCard.tsx`

**Estimated scope:** S

## Task 9: Today owns the card and filters its list; Shell and store lose the prompt (C6)

**Description:** `HomeScreen` calls the hook, renders the card above its content and filters the
prompted habit out of Today's list in the same render. The Shell no longer renders the card and
the store's `promptedHabit` / `setPromptedHabit` are removed.

**Acceptance criteria:**

- [x] `HomeScreen` renders `<HabitPromptCard>` first (under the demo banner, where it was) when
      the hook returns a prompt, and `Today` receives the prompted habit id to exclude
- [x] `Shell.tsx` has no `HabitPromptCard` import or render
- [x] `store.ts` has no `promptedHabit`; `grep -rn promptedHabit src` is empty
- [x] No first-frame flash: the exclusion is computed from the hook's return, not an effect

**Verification:**

- [x] Browser: demo Today with a check-in due shows the card once and the habit not in the list;
      "Not today" removes the card and the habit appears in the list
- [x] `npm run check`

**Dependencies:** Task 8

**Files likely touched:**

- `src/features/home/HomeScreen.tsx`
- `src/app/Shell.tsx`
- `src/app/store.ts`

**Estimated scope:** S

## Task 10: Habits owns the card and filters its lists; e2e proves one appearance (C6)

**Description:** Same wiring on the Habits screen, which previously got the card from the Shell
but kept listing the habit. An e2e makes the prompt due deterministically and asserts the habit
appears once.

**Acceptance criteria:**

- [x] `HabitsScreen` calls the hook, renders the card above the header, and excludes the prompted
      habit from both `due` and `rest`; the "n of m done today" count excludes it too
- [x] e2e: set "Day ends at" to 00:00 in Settings, create a "do" habit "Stretch" with a "before"
      time two minutes earlier than the browser's current time, open Habits, expect the check-in
      card (`getByRole('region', { name: 'Habit check-in' })`) visible and
      `getByRole('button', { name: /^Stretch/ })` to have count 0; after "Not today" the button
      count is 1 and the card is gone
- [x] Passes on phone and desktop

**Verification:**

- [x] `npx playwright test e2e/usability.spec.ts -g "check-in"`
- [x] `npm run check`

**Dependencies:** Task 8, Task 9

**Files likely touched:**

- `src/features/habits/HabitsScreen.tsx`
- `e2e/usability.spec.ts`

**Estimated scope:** S

## Checkpoint: Complete

- [x] `npm run check` and `npm run e2e` green
- [x] `docs/TASKS.md`: C6 noted under "Review fixes"; `SPEC.md` status set to done
- [x] Commit 2: "Habit check-in is owned by the screen that lists habits"
- [x] `tasks/todo.md` fully ticked
