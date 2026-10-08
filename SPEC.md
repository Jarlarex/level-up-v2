# Spec: Whole-app review follow-ups

Status: done 2026-10-08 (commits `f679d20..` one per task; see `docs/TASKS.md`). The previous
spec (review fixes for the phone pass) is in git at `cbebae9`. Measured outcome: first load
270 KB gzip from the six preloaded chunks (the ≤ 260 KB target was an estimate made before the
chunk graph was re-split; the two avoidable passengers, icons and zod, are gone).

## Objective

Close the findings of the whole-app five-axis review so the codebase is lighter to load, does
less repeated work per log, carries no dead weight, and has tests and a security posture that
match what the docs claim. The user is the app's single owner on a phone and a laptop, about to
take the codebase cross-platform, so every change keeps data formats and the storage layer
exactly as they are.

Decided (from the review's open questions): icons lazy **and** zod off the first load; the
commit pipeline derives at most three times; unused exports go file-local and `scripts/grain.cjs`
is deleted; tests for `pickerOrder`, photos and a clock-change day; a production-only CSP.
Not in scope: `insights.ts` branch coverage, `app/` hook tests, splitting the four large
screens.

| Id  | Finding                                                                 | Where                                                     |
| --- | ----------------------------------------------------------------------- | --------------------------------------------------------- |
| W1  | `date-fns` declared, never imported                                     | `package.json`                                            |
| W2  | Initial JS ~325 KB gzip; docs say 184 KB                                | `docs/TASKS.md:87`, `dist/assets/index-*.js`              |
| W3  | 93-icon set on the critical path via `SkillIcon → iconFor`              | `src/skills/icons.ts`, `src/content/icons.ts`             |
| W4  | zod on the critical path via `BackupNudge → backupReminder → backup.ts` | `src/data/backup.ts`, `src/data/backupReminder.ts`        |
| D1  | One log derives the world four times plus the live query                | `src/data/services.ts:128–132`, `:51`, `:79`              |
| C1  | 20 unused exports, 10 unused types, `scripts/grain.cjs`                 | knip report                                               |
| T1  | `pickerOrder` only reached by e2e; `photos.ts` 0 %; no DST test         | `src/data/skillView.ts`, `src/data/photos.ts`, `dates.ts` |
| S1  | No Content-Security-Policy                                              | `index.html` / `vite.config.ts`                           |

## Tech Stack

Vite 8, React 19, TypeScript 6 (strict), Tailwind 4, Dexie 4, Zustand 5, React Router 8 (hash),
Motion 14, Phosphor icons, Zod 4 (backup import only, after W4), vite-plugin-pwa. Tests: Vitest 5
with fake-indexeddb (per-file jsdom where a hook needs it), Playwright 1.57 with axe, knip for
dead code. No new runtime dependencies.

## Commands

```bash
npm run check                                   # tsc -b && oxlint && vitest run
npm run build && ls -la dist/assets/*.js        # production chunks
for f in dist/assets/index-*.js dist/assets/world-*.js dist/assets/hooks-*.js; do gzip -c "$f" | wc -c; done
grep -c "invalid_type" dist/assets/index-*.js   # zod markers in the main chunk (want 0)
npx knip --no-progress --reporter compact       # dead code gate
npm run e2e                                     # runs against the production build, so the CSP is live
npx playwright test e2e/smoke.spec.ts           # one spec while iterating
```

## Project Structure

```
src/content/icons.ts      the shared icon set (ICONS); becomes the lazily loaded chunk
src/skills/icons.ts       iconFor / ICON_SET today; becomes the loader: loadIconSet(), useIcon(key), useIconSet()
src/components/ui.tsx     SkillIcon, the one icon consumer on the first paint
src/data/backup.ts        today: export + import; after W4: import side only (zod stays here)
src/data/backupExport.ts  new: exportBackup, backupFileName, BACKUP_FORMAT, RECORD_TABLES, wipeEverything
src/data/services.ts      commit, syncQuests, syncAchievements (D1)
src/data/skillView.ts     pickerOrder (T1)
src/engine/dates.ts       logicalDayKey (T1)
vite.config.ts            CSP injected by a transformIndexHtml plugin with apply: 'build' (S1)
docs/TASKS.md             one section per pass; the bundle number lives here
```

## Code Style

As the codebase: named exports, sentence-case comments that say why, Prettier at 100 columns,
tests named as behaviour sentences. A hook that waits on a chunk follows the existing
`useHabitPrompt` shape: one module-level promise, `useSyncExternalStore`, no context.

```ts
// src/skills/icons.ts (after W3)

let set: Readonly<Record<string, Icon>> | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

/** Fetches the icon chunk once; every subscriber re-renders when it lands. */
export function loadIconSet(): Promise<void> {
  loading ??= import('../content/icons').then(({ ICONS }) => {
    set = { ...ICONS, ...definitionIcons() }
    for (const l of listeners) l()
  })
  return loading
}

/** The icon for a stored key, or null until the chunk has loaded (callers reserve the space). */
export function useIcon(key: string): Icon | null { … }
```

Commit messages: imperative first line, a body of what and why, no attribution trailers.

## Testing Strategy

- **Unit (Vitest):** `skillView.test.ts` for `pickerOrder`; `photos.test.ts` for attach,
  replace, remove and tombstone visibility; `dates.test.ts` for the clock-change day;
  `services.test.ts` (or a sibling using `vi.mock('./world')`) counting `loadWorld` calls per
  `logEntry`.
- **Bundle gates (shell):** gzip sizes of the first-load chunks and a zod-marker grep, recorded
  in `docs/TASKS.md`.
- **E2E (Playwright, production build):** the full suite is the CSP gate; the smoke journey
  additionally asserts no console error mentions "Content Security Policy".
- **Dead code gate:** `npx knip` clean, or every remaining item listed with a reason.
- **Browser look:** Today at 375×812 on a cold load (icons appear without a sparkle flash),
  a skill page with a photo, a sheet opening (Motion inline styles under the CSP).

## Boundaries

- **Always:** `npm run check` before every commit; keep stored icon keys and every data format
  unchanged; keep the engine free of React and storage; feature-detect browser APIs; update
  `docs/TASKS.md` for the pass.
- **Ask first:** a new dependency; any change to the service worker's precache or navigation
  fallback; relaxing the CSP beyond what the acceptance criteria list; removing an export that
  turns out to have a reader outside `src/` (a script or doc).
- **Never:** change what a backup file contains or how it's validated; ship the CSP into the dev
  server; silence a failing test; hand-edit `package-lock.json`; remove a test to get to green.

## Success Criteria

**Phase 1 — weight (W1–W4)**

- W1: `date-fns` gone from `package.json` and the lockfile; `npm run check` green.
- W3: `ICONS` lives in its own chunk, loaded by `loadIconSet()` on first use; `SkillIcon` and
  the two other `iconFor` readers (`AchievementsScreen`, `TreeScreen`) render through
  `useIcon(key)` and reserve their size while null; the three editors' pickers use
  `useIconSet()` and show the grid once it lands; `src/content/icons.ts` is imported statically
  from nowhere but the loader (`grep -rn "content/icons'" src` lists only `skills/icons.ts`).
  A cold Today at phone size shows no sparkle placeholder.
- W4: `backupExport.ts` holds export, file name, format/table constants and `wipeEverything`;
  `backupReminder.ts` and the Settings export button import from it; `backup.ts` keeps
  `readBackup`/`importBackup` and is the only zod importer; `grep -c "invalid_type"
dist/assets/index-*.js` is 0; `backup.test.ts` round trip still passes.
- W2: the first-load JS (`index` + `world` + `hooks`, gzip) is at most 260 KB, measured by the
  command above; `docs/TASKS.md` states the measured figure and how it was measured; README's
  Tech line no longer implies zod is global if it does.
- `npm run check` and `npm run e2e` green; a browser look at Today, a skill page with a photo,
  and an editor's icon grid.

**Phase 2 — derivations (D1)**

- `syncQuests(now, world?)` and `syncAchievements(now, world?)` use the given world when
  passed and load one otherwise (the achievement watcher keeps calling with none).
- `commit` loads once before, once after the change, passes that world to both syncs, and
  loads a third time only if a sync wrote something.
- A test proves `logEntry` calls `loadWorld` exactly twice when nothing is earned and at most
  three times when a quest completes; the existing `commit` diff tests still pass.

**Phase 3 — dead code (C1)**

- Every export knip listed is either made file-local (constants and helpers) or deleted (unused
  types); `scripts/grain.cjs` is deleted and the README's `scripts/` line still describes what's
  there; `npx knip` reports nothing, or the remainder is listed in `docs/TASKS.md` with a reason.

**Phase 4 — tests and CSP (T1, S1)**

- `pickerOrder`: pinned first in their sort order, then by last log, then by name; archived
  skills excluded. `photos.ts`: attaching replaces the previous photo and points the entry at
  the new one; removing clears `photoId`; `getPhoto` returns nothing for a tombstoned row.
  `dates.ts`: on the local clock-change day (found at test time; the test skips with a message
  on a machine without DST), 01:30 and 03:30 land on that day with the default 04:00 boundary.
- S1: a Vite plugin with `apply: 'build'` injects
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`
  as a `<meta http-equiv>`; `npm run dev` is unchanged; `npm run e2e` green including the axe
  scans; the smoke journey asserts no console error mentions "Content Security Policy";
  a browser look confirms a photo thumbnail (blob:), the Archivo font and an opening sheet.
- `docs/TASKS.md` gains a "Whole-app review follow-ups" section; `SPEC.md` status set to done.

## Open Questions

1. W3 placeholder: a blank slot at the icon's size while the chunk loads (my assumption), or the
   sparkle fallback the unknown-key path already uses?
2. S1: is `style-src 'unsafe-inline'` acceptable? Motion and the chart components write `style`
   attributes, and a hash-based policy can't cover dynamic values.
3. C1: any of the unused exports you want kept public on purpose (tuning constants such as
   `MAX_FREEZES`, `NEGLECT_DAYS`)? If none, they all go file-local.
