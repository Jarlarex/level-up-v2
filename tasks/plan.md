# Implementation Plan: Whole-app review follow-ups

Spec: `SPEC.md` (whole-app review follow-ups). Tasks: `tasks/todo.md`. Replaces the completed
phone-pass plan (in git at `cbebae9`).

## Overview

Four phases, ten tasks, each its own commit. Weight first, because the icon chunk is the only
change that touches first paint and is best found out early; then the derivation pipeline; then
dead code with knip as the gate; then the tests and the production-only CSP. `npm run check`
is green after every task; the e2e suite runs at every checkpoint (it runs against the
production build, so it is also the bundle and CSP gate).

## Decisions taken from the spec's open questions (correct me before approving)

- **Icon placeholder:** a blank slot at the icon's final size while the chunk loads; no sparkle.
- **CSP:** `style-src 'unsafe-inline'` is accepted, because Motion and the charts write `style`
  attributes and hashes cannot cover dynamic values.
- **Dead exports:** all 20 go file-local and the 10 unused types lose `export`, unless a script
  or doc turns out to read one (none found).
- **`scripts/grain.cjs` is kept, not deleted.** The review assumed a `.mjs` sibling; there is
  none. It is the only grain generator and the README documents it. It becomes
  `npm run grain`, which also makes knip count it as used.

## Architecture Decisions

- **Icons load as one chunk behind a tiny store.** `src/content/icons.ts` keeps `ICONS` but is
  imported statically from nowhere; `src/skills/icons.ts` becomes the loader with a
  module-level promise, a `useSyncExternalStore` subscription, `useIcon(key)` and
  `useIconSet()`. The two colour re-exports in `content/icons.ts` go, and the two editors that
  reached `SKILL_COLORS` through it import `content/colors` directly, otherwise Vite would keep
  the icons in the main chunk. Stored icon keys are untouched.
- **Backup splits along the zod line.** `backupExport.ts` (export, file name, the format and
  table constants) has no zod; `backup.ts` keeps read, import, `wipeEverything` and the
  schemas, and imports the constants from the export module, so there is no cycle. Only
  `backupReminder.ts` and Settings change their imports.
- **One world per commit.** `syncQuests` and `syncAchievements` take an optional `World`; the
  achievement watcher keeps calling them without one. `commit` derives before, derives after
  the change, hands that world to both syncs, and derives a third time only if one of them
  wrote. The count is proven by a test that mocks `./world` with `importOriginal` and spies
  on `loadWorld`.
- **CSP is a build-time plugin.** A small Vite plugin with `apply: 'build'` and
  `transformIndexHtml` adds the `<meta http-equiv>`; the dev server, which needs inline scripts
  for refresh, never sees it. `dist/index.html` must contain no inline `<script>` for the
  policy to hold; that is checked, not assumed.

## Task List

### Phase 1: Weight (W1–W4)

- [x] Task 1: Remove `date-fns` (W1)
- [x] Task 2: Split backup export from import so zod leaves the first load (W4)
- [x] Task 3: Icon chunk loader and `SkillIcon` on the first paint (W3, core)
- [x] Task 4: Remaining icon readers and the three icon-grid pickers (W3)
- [x] Task 5: Measure the first load and record it (W2)

### Checkpoint: Weight

- [ ] `npm run check`, `npm run e2e` green
- [ ] First-load JS (`index` + `world` + `hooks`, gzip) ≤ 260 KB; zod markers in `index` = 0
- [ ] Browser at 375×812: cold Today shows icons with no sparkle flash; a skill page with a
      photo; an editor's icon grid
- [ ] Commits 1–5

### Phase 2: Derivations (D1)

- [x] Task 6: Syncs accept a world; `commit` derives at most three times; count proven

### Checkpoint: Derivations

- [ ] `npm run check` green; the `commit` diff tests and the quest e2e journeys pass
- [ ] Commit 6

### Phase 3: Dead code (C1)

- [ ] Task 7: Unused exports go file-local, unused types lose `export`, `grain` becomes a script

### Checkpoint: Dead code

- [ ] `npx knip --no-progress` reports nothing, or the remainder is listed in `docs/TASKS.md`
- [ ] Commit 7

### Phase 4: Tests and CSP (T1, S1)

- [ ] Task 8: Unit tests for `pickerOrder` and `photos.ts`
- [ ] Task 9: A clock-change-day test for `logicalDayKey`
- [ ] Task 10: Production-only Content-Security-Policy, proven by the e2e suite

### Checkpoint: Complete

- [ ] `npm run check`, `npm run e2e`, `npx knip` green
- [ ] `docs/TASKS.md` gains "Whole-app review follow-ups"; README test counts and the
      `scripts/` line updated; `SPEC.md` status set to done
- [ ] Commits 8–10 plus a docs commit

## Risks and Mitigations

| Risk                                                                                     | Impact | Mitigation                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite keeps the icons in the main chunk because one static import remains                | High   | Task 3's gate greps `content/icons'` across `src` (only the loader may match) and checks the build for a separate icons chunk before commit                                |
| First paint shows blank icon slots for longer than expected on a slow connection        | Medium | Slots reserve their size so layout is stable; the service worker precaches the chunk after the first visit, so only the first ever load waits                             |
| `vi.mock('./world')` in the count test leaks into the other `services` tests             | Medium | The count test lives in its own file (`services.derivations.test.ts`) so the mock is file-scoped                                                                           |
| The CSP breaks something only a browser shows (blob photos, font, Motion styles, the SW) | Medium | The e2e suite runs against the production build with the CSP live; the smoke journey asserts no CSP console error; plus a browser look                                    |
| vite-plugin-pwa injects an inline register script that the CSP would block               | Medium | Task 10 checks `dist/index.html` for inline `<script>`; if present, switch `injectRegister` to `'script'` (external file) or `null` with the existing virtual import      |
| The DST test is machine-dependent                                                        | Low    | It finds the local clock-change day at run time and skips, with a message, where there is none                                                                             |
| A "dead" export is read by a script or doc                                               | Low    | Task 7 greps `scripts/`, `docs/`, `e2e/` before each removal; anything found stays and is listed                                                                           |

## Open Questions

None blocking; the four decisions above are the defaults. Say so if `grain.cjs` should go after
all, or if any export should stay public.
