# Tasks: Whole-app review follow-ups

Spec: `SPEC.md`. Plan: `tasks/plan.md`. Each task ends with `npm run check` green and Prettier on
touched files; one commit per task, no attribution trailers.

## Phase 1: Weight (W1–W4)

## Task 1: Remove `date-fns` (W1)

**Description:** Declared in `dependencies`, imported nowhere (knip and grep agree). Remove it as
`lucide-react` was.

**Acceptance criteria:**

- [x] `date-fns` absent from `package.json` and `package-lock.json`
- [x] `grep -rn "date-fns" src` is empty (already true; stays true)

**Verification:**

- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `package.json`
- `package-lock.json`

**Estimated scope:** XS

## Task 2: Split backup export from import so zod leaves the first load (W4)

**Description:** `BackupNudge` on Today reaches `backup.ts` for the one-tap export, and
`backup.ts` also holds the zod schemas for import. Move the export side into `backupExport.ts`;
leave read, import, `wipeEverything` and the schemas in `backup.ts`, which imports the shared
constants from the new module.

**Acceptance criteria:**

- [x] `src/data/backupExport.ts` exports `exportBackup`, `backupFileName`, `BACKUP_FORMAT`,
      `RECORD_TABLES`, `RecordTable`; it does not import `zod`
- [x] `backup.ts` imports those constants from `./backupExport`; it is the only `from 'zod'`
      importer in `src`
- [x] `backupReminder.ts` imports from `./backupExport`; `SettingsScreen` imports the export
      side from `backupExport` and the import side from `backup`
- [x] `backup.test.ts` still round-trips; a production build has `grep -c "invalid_type"
    dist/assets/index-*.js` = 0

**Verification:**

- [x] `npx vitest run src/data/backup.test.ts src/data/backupReminder.test.ts`
- [x] `npm run build` then the grep above
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/data/backupExport.ts` (new)
- `src/data/backup.ts`
- `src/data/backupReminder.ts`
- `src/features/settings/SettingsScreen.tsx`
- `src/data/backup.test.ts`

**Estimated scope:** M

## Task 3: Icon chunk loader and `SkillIcon` on the first paint (W3, core)

**Description:** The 93-icon set is on the critical path through `SkillIcon → iconFor`. Make
`content/icons.ts` a chunk loaded on first use, with a small store the components subscribe
to, and give `SkillIcon` a size-reserving blank until it lands. Two editors reach
`SKILL_COLORS` through `content/icons`; point them at `content/colors` so no static import of
the icon module remains.

**Acceptance criteria:**

- [x] `src/skills/icons.ts` exports `loadIconSet(): Promise<void>`, `useIcon(key): Icon | null`
      and `useIconSet(): Readonly<Record<string, Icon>> | null`, built on one module-level
      promise and `useSyncExternalStore`; the definitions' own icons are merged in as today
- [x] `content/icons.ts` no longer re-exports colours; `HabitEditor` and `SkillEditor` import
      `SKILL_COLORS` from `content/colors`
- [x] `grep -rn "content/icons'" src` matches only the dynamic `import()` in `skills/icons.ts`
- [x] `SkillIcon` renders a `span` of the icon's size while `useIcon` returns null, then the icon
- [x] A production build emits a separate icons chunk; the main chunk's Phosphor path count
      drops from ~718 to the Shell's own nav icons
- [x] Browser, 375×812, cold load of demo Today: no sparkle glyphs appear before the icons

**Verification:**

- [x] `npm run build` and `for f in dist/assets/*.js; do grep -o 'M[0-9]\{1,3\},[0-9]\{1,3\}[A-Za-z]' "$f" | wc -l; done`
- [x] `npx playwright test e2e/smoke.spec.ts`
- [x] Browser look as above
- [x] `npm run check`

**Dependencies:** None (Task 4 depends on this)

**Files likely touched:**

- `src/skills/icons.ts`
- `src/content/icons.ts`
- `src/components/ui.tsx`
- `src/features/habits/HabitEditor.tsx`
- `src/features/skills/SkillEditor.tsx`

**Estimated scope:** M

## Task 4: Remaining icon readers and the three icon-grid pickers (W3)

**Description:** `AchievementsScreen` and `TreeScreen` call `iconFor` synchronously; the habit,
skill and reward editors render `Object.entries(ICON_SET)` grids. Move them to the hooks so the
sync `iconFor`/`ICON_SET` exports can go.

**Acceptance criteria:**

- [x] `AchievementsScreen` and `TreeScreen` use `useIcon(key)` (a small `IconGlyph` in `ui.tsx`
      if that reads better than three inline hooks)
- [x] The three pickers call `useIconSet()` and render the grid once it is non-null; before that,
      a reserved-height block
- [x] `iconFor` and `ICON_SET` are no longer exported (knip would otherwise list them)
- [x] The definitions e2e (gym session, avoid habit) and the shop flow still pass

**Verification:**

- [x] `npx playwright test e2e/definitions.spec.ts`
- [x] Browser: a habit editor's icon grid at 375×812
- [x] `npm run check`

**Dependencies:** Task 3

**Files likely touched:**

- `src/features/character/AchievementsScreen.tsx`
- `src/features/insights/TreeScreen.tsx`
- `src/features/habits/HabitEditor.tsx`
- `src/features/skills/SkillEditor.tsx`
- `src/features/shop/ShopScreen.tsx`

**Estimated scope:** M

## Task 5: Measure the first load and record it (W2)

**Description:** Replace the stale 184 KB figure with the measured one and say how it was
measured, so the next pass can compare like with like.

**Acceptance criteria:**

- [x] First-load JS (`index` + `world` + `hooks`, gzip) ≤ 260 KB, from a fresh `npm run build`
- [x] `docs/TASKS.md` records the figure, the chunks summed and the one-line command
- [x] README's Tech line is accurate about where zod is used

**Verification:**

- [x] The gzip loop from `SPEC.md` Commands

**Dependencies:** Tasks 2–4

**Files likely touched:**

- `docs/TASKS.md`
- `README.md`

**Estimated scope:** XS

## Checkpoint: After Tasks 1–5

- [x] `npm run check` green; `npm run e2e` green (phone and desktop, axe included)
- [x] First-load ≤ 260 KB gzip; zod markers in `index` = 0; icons chunk separate
- [x] Browser look: cold Today, a skill page with a photo, an editor's icon grid
- [x] Commits 1–5 in

## Phase 2: Derivations (D1)

## Task 6: Syncs accept a world; `commit` derives at most three times; count proven

**Description:** `commit` loads the world before and after a change, and `syncQuests` and
`syncAchievements` each load it again: four full derivations per log, five with the live query.
Let the syncs take the post-change world and reuse it.

**Acceptance criteria:**

- [x] `syncQuests(now, world?)` and `syncAchievements(now, world?)` use `world` when given and
      load one otherwise; the achievement watcher's no-argument call is unchanged
- [x] `commit`: load before → change → load once → both syncs with that world → load again only
      if either returned something written
- [x] New `src/data/services.derivations.test.ts` mocks `./world` with `importOriginal`, spies on
      `loadWorld`, and proves: a plain `logEntry` calls it exactly twice; a log that completes a
      quest calls it three times
- [x] Existing `services.test.ts` diff assertions unchanged and green

**Verification:**

- [x] `npx vitest run src/data/services.derivations.test.ts src/data/services.test.ts`
- [x] `npx playwright test e2e/usability.spec.ts -g "quest"`
- [x] `npm run check`

**Dependencies:** None (Phase 1 committed first)

**Files likely touched:**

- `src/data/services.ts`
- `src/data/services.derivations.test.ts` (new)

**Estimated scope:** S

## Checkpoint: After Task 6

- [x] `npm run check` green; quest e2e journeys green
- [x] Commit 6 in

## Phase 3: Dead code (C1)

## Task 7: Unused exports go file-local, unused types lose `export`, `grain` becomes a script

**Description:** knip lists 20 unused exports, 10 unused types and `scripts/grain.cjs`. The
constants stay (they document tuning) but stop being public; the types drop `export`; the grain
generator is wired as `npm run grain` rather than deleted, since it is the only one and the
README documents it.

**Acceptance criteria:**

- [x] Before each removal, `grep -rn <name> scripts docs e2e` is empty; anything found stays and
      is listed in `docs/TASKS.md`
- [x] `package.json` gains `"grain": "node scripts/grain.cjs"`; README's `scripts/` line and
      Commands table mention it
- [x] `npx knip --no-progress --reporter compact` reports nothing (or only the listed keepers)

**Verification:**

- [x] knip as above
- [x] `npm run check`

**Dependencies:** Tasks 3–4 (they remove `iconFor`/`ICON_SET` exports)

**Files likely touched:**

- the 15 files knip named, `package.json`, `README.md`

**Estimated scope:** M (many files, one-line edits)

## Checkpoint: After Task 7

- [x] knip clean; `npm run check` green
- [x] Commit 7 in

## Phase 4: Tests and CSP (T1, S1)

## Task 8: Unit tests for `pickerOrder` and `photos.ts`

**Description:** `pickerOrder` is reached only by one e2e; `photos.ts` has no test at all. Both
are pure data-layer logic that the fake IndexedDB and a `Blob` can exercise.

**Acceptance criteria:**

- [x] `src/data/skillView.test.ts`: pinned skills first in their sort order; then by last log,
      newest first; then by name; archived skills excluded
- [x] `src/data/photos.test.ts`: attaching stores a photo and points the entry at it; attaching
      again replaces the first (old one tombstoned); removing clears `photoId`; `getPhoto`
      returns undefined for a tombstoned row
- [x] Each file's tests fail against an obvious mutation (one inverted comparison), restored
      from a copy

**Verification:**

- [x] `npx vitest run src/data/skillView.test.ts src/data/photos.test.ts`
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `src/data/skillView.test.ts` (new)
- `src/data/photos.test.ts` (new)

**Estimated scope:** S

## Task 9: A clock-change-day test for `logicalDayKey`

**Description:** The function claims DST safety by using the local clock; nothing pins it.

**Acceptance criteria:**

- [x] `dates.test.ts` finds the local clock-change day at run time (first day of the year whose
      noon offset differs from the day before's); with the default 04:00 boundary, 01:30 and
      03:30 on that day land on the day before and 05:00 on the day itself
- [x] On a machine without DST the test skips with a message rather than failing

**Verification:**

- [x] `npx vitest run src/engine/dates.test.ts`
- [x] `npm run test:coverage` thresholds unchanged

**Dependencies:** None

**Files likely touched:**

- `src/engine/dates.test.ts`

**Estimated scope:** XS

## Task 10: Production-only Content-Security-Policy, proven by the e2e suite

**Description:** The app makes no external calls and escapes everything, but nothing says so to
the browser. Inject a conservative policy at build time only; the dev server keeps its inline
refresh script.

**Acceptance criteria:**

- [x] `vite.config.ts` has a plugin `{ name: 'csp', apply: 'build', transformIndexHtml }`
      adding `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'">`
- [x] `dist/index.html` contains no inline `<script>`; if vite-plugin-pwa injects one, switch
      `injectRegister` so the register script is an external file (or `null` with the existing
      virtual import)
- [x] `e2e/smoke.spec.ts`'s first journey collects console errors and asserts none mentions
      "Content Security Policy"
- [x] `npm run e2e` green, including offline and the axe scans
- [x] Browser look at the production preview: a photo thumbnail (blob:), the Archivo font, a
      sheet opening, the update prompt path untouched

**Verification:**

- [x] `npm run build && grep -c "<script>" dist/index.html` → 0
- [x] `npm run e2e`
- [x] `npm run check`

**Dependencies:** None

**Files likely touched:**

- `vite.config.ts`
- `e2e/smoke.spec.ts`

**Estimated scope:** S

## Checkpoint: Complete

- [x] `npm run check`, `npm run e2e`, `npx knip` green
- [x] `docs/TASKS.md`: "Whole-app review follow-ups" with the measured bundle figure, the knip
      keepers (if any) and the CSP; README counts and `scripts/` line updated; `SPEC.md` done
- [x] Commits 8–10 plus a docs commit; `tasks/todo.md` fully ticked
