# Level Up v2: task list

Clean-slate rebuild of `../life-app`, using its README and docs/DESIGN.md as the product spec.
No code carried over.

## Phase 1: Foundations
- [x] Vite 8 + React 19 + TypeScript 6 (strict, noUncheckedIndexedAccess), Tailwind 4, Vitest, Prettier, oxlint
- [x] Engine: dates, config, levels, ranks, XP pricing (7 ordered multipliers), validation,
      replay, global streak + freezes, character level, attributes, gold (100% statements)
- [x] Data: Dexie schema v1, soft-delete repositories, settings, derived World (no persisted caches),
      services: log/delete entry with level-up diff, skill CRUD with cycle guard, prestige, demo DB switch
- [x] Shell: hash router, mobile tab bar + Log button, desktop sidebar, light/dark/system theme
- [ ] Visual check in the browser
- [ ] Playwright + axe setup

## Phase 2: Skills and logging
## Phase 3: Quests, habits, dashboard
## Phase 4: Progression (achievements, titles, shop, classes, prestige UI)
## Phase 5: Insights
## Phase 6: Polish and ship (PWA, notifications, settings, backup, a11y, perf)
