# Spec: Review fixes for the phone pass

Status: done 2026-10-08 (commits `ffd5ddf..471b154`, one per task). Decisions: C6 as the
hook refactor in its own commits; C9 kept; R2 shows nothing when not due.

## Objective

Close the findings from the five-axis review of commits `3ce11ba..dade9d2` (the phone pass) so
the pass can be considered merged clean. The user is the app's single owner using it on a phone
and a laptop. Success is: the one regression is gone, the three copy/behaviour slips are fixed,
the rule that hides skill stats is tested, duplicated logic is folded into one helper, and the
two structural suggestions are either done or explicitly declined.

The findings, by id, with the review's severity:

| Id  | Severity | Finding                                                                 | Where                                      |
| --- | -------- | ----------------------------------------------------------------------- | ------------------------------------------ |
| R1  | Critical | Skill-page tab switch scrolls to the top (ScrollRestoration regression) | `src/features/skills/SkillDetail.tsx:175`  |
| R2  | Required | "Start today" shows on habits not due today                             | `src/features/habits/HabitRow.tsx:124`     |
| R3  | Required | `StatDef.field` gating has no test (mutation survived)                  | `src/features/skills/SkillInsights.tsx:47` |
| R4  | Required | Two copies of the "is this value present" rule                          | `SkillInsights.tsx:50`, `QuickLog.tsx:84`  |
| R5  | Required | Icon badge shows demo data while in demo mode                           | `src/app/useAppBadge.ts:23`                |
| C6  | Consider | Prompt → store → Today coupling; Habits screen still lists the habit    | `src/features/habits/HabitPromptCard.tsx`  |
| C7  | Consider | Peak label missing when this week is the peak; 16px height shift        | `src/components/charts.tsx:106`            |
| C8  | Consider | `habitsLeftToday` is derived logic living in `src/app/`                 | `src/app/useAppBadge.ts:11`                |
| C9  | Consider | Custom-noun session stats still equal the header's Entries              | skill definitions                          |
| N10 | Nit      | Unreachable `justify-start` branch in the 30-day axis                   | `src/features/skills/SkillDetail.tsx:363`  |
| N11 | Nit      | `!done` is implied by `status === 'active'`                             | `src/features/quests/QuestCard.tsx:62`     |
| N12 | Nit      | Amount-quest prefill has no e2e test                                    | `e2e/usability.spec.ts`                    |

## Tech Stack

Vite 8, React 19, TypeScript 6 (strict, `noUncheckedIndexedAccess`), Tailwind CSS 4, Dexie 4,
Zustand 5, React Router 8 (`createHashRouter`), Motion 14, Phosphor icons. Tests: Vitest 5 with
`fake-indexeddb`, Playwright 1.57 with axe. No new dependencies are needed for this work.

## Commands

```bash
npm run dev                    # Vite on the default port (the preview config uses 5174)
npm run check                  # tsc -b && oxlint && vitest run
npm test                       # vitest run
npx vitest run src/skills      # one area while iterating
npm run e2e                    # builds, serves on 4174, runs Playwright (phone + desktop)
npx playwright test e2e/usability.spec.ts --project=phone
npx prettier --write "src/**/*.{ts,tsx,css}" e2e/*.ts
```

## Project Structure

```
src/engine/       pure rules, no React or storage; 100% statement coverage enforced
src/skills/       skill definitions, registry, helpers.ts (shared definition helpers)
src/data/         Dexie DB, repositories, services, the derived World
src/features/     one folder per screen; components talk to services, never to the DB
src/components/   shared UI (ui.tsx: Sheet, SheetForm, Button…; charts.tsx: Columns…)
src/app/          shell, routing, Zustand store, hooks with side effects
e2e/              Playwright journeys; usability.spec.ts holds the phone-pass tests
docs/TASKS.md     build log; every pass adds a section
```

Where each finding's code should live after the fix:

- R3/R4: the presence rule and the stat filter are definition logic → `src/skills/helpers.ts`,
  tested in `src/skills/helpers.test.ts`.
- C8: `habitsLeftToday(world)` is derived data → `src/data/habits.ts`; `src/app/useAppBadge.ts`
  keeps only the effect.
- C6: `useHabitPrompt(world)` → `src/features/habits/useHabitPrompt.ts`; `HabitPromptCard`
  becomes presentational and is rendered by the Today and Habits screens, not the Shell.

## Code Style

Matches the codebase: sentence-case prose comments that say why, named exports, no default
exports, Tailwind utilities inline, Prettier 100 columns, tests named as behaviour sentences.

```ts
// src/skills/helpers.ts

/** True when a field has been filled in: not blank, not an unticked toggle, not an empty list. */
export const hasValue = (v: FieldValue): boolean =>
  v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && v.length === 0)

/**
 * The stats a page shows: one that names an optional `field` waits until that field has been
 * logged at least once, so a page never opens with a row of zeros.
 */
export function visibleStats(def: SkillDefinition, history: LoggedEntry[]): StatDef[] {
  const logged = (keys: string | string[]) =>
    history.some((e) => [keys].flat().some((k) => hasValue(e.values[k])))
  return def.stats.filter((s) => !s.field || logged(s.field))
}
```

```ts
// src/skills/helpers.test.ts
it('hides a stat about an optional field until that field has been logged', () => { … })
```

Commit messages: imperative first line, a short body of what and why, and the trailer
`Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Testing Strategy

- **Unit (Vitest, `src/**/*.test.ts`)** for pure logic: `hasValue`, `visibleStats`,
  `habitsLeftToday` (already covered; moves with the function).
- **E2E (Playwright, `e2e/*.spec.ts`, phone and desktop projects)** for behaviour the user sees:
  tab switch keeps the tab bar in view (R1), amount-quest prefill (N12), prompted habit hidden on
  Habits as well as Today (C6).
- **Mutation check before calling R3 done:** invert the gating condition, run `npm test`, see
  the new test fail, restore.
- Coverage thresholds on `src/engine` (95/90/95/95) stay untouched; nothing here changes the
  engine.

## Boundaries

- **Always:** run `npm run check` before every commit; Prettier on touched files; keep data
  access behind `src/data` services; feature-detect browser APIs and fail quietly elsewhere
  (cross-platform later); keep the existing `Sheet` `footer` prop working; update
  `docs/TASKS.md` for the pass.
- **Ask first:** adding a dependency; a DB schema version bump; changing XP rules or a skill's
  fields; dropping the custom-noun session stats (C9); deleting or skipping any existing test.
- **Never:** commit secrets or `dist/`; hand-edit `package-lock.json`; silence a failing test
  to get green; introduce `@ts-ignore`/`eslint-disable`; render the habit prompt from two places
  at once.

## Success Criteria

Each item is done when its condition holds and the stated check passes.

**Commit 1: fixes (R1–R5, N10–N12)**

- R1: On a skill page scrolled so the tab bar is stuck at the top, choosing History leaves the
  tab bar visible (`window.scrollY > 0`, tab bar `top <= 8`). Implemented with
  `setParams(…, { replace: true, preventScrollReset: true })`. Verified by a new assertion in the
  existing "deleting an entry" e2e journey, which already clicks History.
- R2: A habit with no current streak shows "Start today" only when `stats.dueToday`; otherwise
  the streak slot renders nothing. Verified by reading `HabitRow` and the Habits screen's
  "Not due today" group at phone size.
- R3: `visibleStats` exists in `src/skills/helpers.ts`, `SkillInsights` uses it, and
  `helpers.test.ts` covers: empty history, history without the field, history with the field,
  and a multi-field `field: ['bedtime', 'wake']`. Inverting the condition makes a test fail.
- R4: `hasValue` is exported once from `src/skills/helpers.ts` and used by `QuickLog` and
  `visibleStats`; no second definition remains (`grep -rn "v !== '' && v !== false" src` is
  empty outside helpers).
- R5: `useAppBadge` clears the badge (`clearAppBadge`) while `isDemo()` is true and never sets
  it from demo data. Verified by reading; the demo flag has no unit-test seam today.
- C7: `Columns` reserves the label row whenever `emphasis` and `format` are given, and labels
  the peak even when it is the emphasised column. Verified in the browser on a skill whose best
  week is the current one (demo data after a log).
- C8: `habitsLeftToday` lives in `src/data/habits.ts`; the test moves with it; `useAppBadge.ts`
  contains only the hook.
- N10: the 30-day axis tick is expressed as "whole weeks before today" with no unreachable
  branch; labels on the Guitar page are unchanged (four dates and "Today").
- N11: `loggable` no longer tests `!done`.
- N12: a phone-and-desktop e2e creates a 10 km weekly Running quest, taps it on Today, and
  expects Quick Log on Running with Distance = `10`.
- `npm run check` and `npm run e2e` pass; `docs/TASKS.md` gains a "Review fixes" section.

**Commit 2: refactor (C6)**

- `useHabitPrompt(world)` owns the dismissed set and the current prompt; `HabitPromptCard` takes
  `{ habit, prompt, onNo }` and nothing else.
- Today and Habits each render the card and filter the prompted habit out of their own lists;
  the Shell no longer renders it; `promptedHabit`/`setPromptedHabit` are removed from the store.
- No first-frame flash: the list is filtered in the same render that shows the card.
- E2E: on Habits with a timed habit past its time, the habit appears once (in the card) and
  `getByRole('button', { name: /^Habit name/ })` has count 0 until the card is answered.
- `npm run check` and `npm run e2e` pass.

**Declined (recorded, not built)**

- C9: custom-noun session stats stay; the reason ("the skill's own vocabulary") goes in
  `docs/TASKS.md` so it isn't re-raised.

## Decisions (were open questions)

1. C6: the `useHabitPrompt(world)` hook refactor, as commit 2.
2. C9: the custom-noun session stats stay; the reason is recorded in `docs/TASKS.md`.
3. R2: a not-due habit with no streak shows nothing in the streak slot.
4. Two commits: fixes and nits first, the refactor second.
