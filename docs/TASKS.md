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
- [x] Visual check in the browser
- [x] Playwright + axe setup (Phase 6)

## Phase 2: Skills and logging

- [x] Content: 7 categories, 44 skill templates (metric/imperial units, attribute weights), 12 avatars, icon set by key
- [x] Onboarding: name, avatar, starter skills from templates (redirects from the shell until done)
- [x] Skills list grouped by category with sort; editor from template or scratch (icon, colour, category,
      parent with cycle guard, tracking mode, units, session XP, difficulty, comeback bonus, attribute weights,
      re-pricing warning)
- [x] Quick Log: recent skills first, repeat last, minute chips, backdating up to 7 days, difficulty, note, mood,
      live XP breakdown from the same engine function the replay uses, edit and delete with level-loss warning;
      L shortcut
- [x] Focus timer: stopwatch and Pomodoro, timestamp based (survives lock/close), pill everywhere, stop pre-fills log
- [x] Skill detail: level/XP, stats and PBs, 30-day XP chart, rank roadmap with own milestones, sub-skills, notes,
      activity log, prestige at 99
- [x] Level-up overlay queue (skill, parents, character) with gold summed across levels crossed; toasts
- [x] Photos on entries and code-splitting (done in Phase 6)

## Phase 3: Quests, habits, dashboard

- [x] Dark theme is the default (set in index.html to avoid a flash); DB v2 migration moves stored "system" to dark
- [x] Engine: quest periods (repeating/non-repeating daily and weekly, one-off and epic deadlines), progress
      counting sub-skills and only entries logged after the quest/step started, epic steps in order, due
      completions, reward split; habit schedules (every day, weekdays, X a week) and streaks; seeded suggested
      dailies weighted to neglected skills; replay takes bonus XP (quests, habits) that doesn't count as practice
- [x] Data: DB v2 tables, commit pipeline (change → store earned completions → diff), quest/habit services,
      completions permanent (deleting a quest keeps its rewards), global streak counts habits and quests
- [x] Quest board with tabs, suggested dailies (accept, reroll once, dismiss), editor incl. epic step builder
- [x] Habits screen: check today, toggle the last 7 days, streaks, 12-week heatmap, optional skill XP
- [x] Dashboard: character card with freezes and 14-day XP sparkline, today's quests and habits, close to
      levelling, recently levelled

## Phase 4: Progression

- [x] Engine: achievement progress/unlock/gold by tier (rules are data: metric + target), class derivation
      (15 pairs, 6 single-attribute, Polymath, Adventurer = 23)
- [x] 57 achievements (7 hidden, 22 grant titles); derived stats incl. early/late/brutal entries, personal bests,
      comebacks, best day, longest session
- [x] DB v3: unlocks (sticky), rewards, purchases (snapshotted title/price, refunds); gold = levels + quests +
      achievements − spent
- [x] Commit pipeline syncs achievements; a watcher catches unlocks from changes outside it; race-safe storage
- [x] Character sheet: radar (scaled to strongest attribute), class, equippable title, showcase, lifetime stats,
      profile editing
- [x] Achievements gallery (unlocked/locked/hidden, progress, hidden sorted last); reward shop with ideas,
      buy/refund/history; prestige confirmation sheet

## Redesign

- [x] Researched WHOOP, Oura, Structured, Gentler Streak, Finch, Bevel and AI-design tell lists; direction in
      docs/DESIGN.md (training log × scoreboard)
- [x] Archivo (condensed scoreboard numbers), neutral ink chrome, skill-coloured level rings, grouped lists,
      Phosphor icons, avatar crests, grain, full-screen level-up moment, sentence-case labels, kinder copy
- [x] DB v4 remaps stored colours to the new muted palette

## Phase 5: Insights

- [x] Engine: totals by day/key/period, heatmap weeks and quartile bins, weekday/hour totals, habit due counts,
      weekly review (top skill, best day, levels, quests, habit rate, neglected skills), tidy tree layout
- [x] Insights screen: this week vs same days last week, year heatmap, XP by category, top skills, weekdays,
      time of day, streak history, level-up timeline; range control; readouts and table views
- [x] Journal with daily auto-summary and a note per day (DB v5); weekly review with prev/next and a Monday
      prompt on Today; zoomable, pannable, keyboard-operable skill tree

## Phase 6: Polish and ship

- [x] Settings: theme, motion, sounds, vibration, units, week start, reminders, category names, XP tuning
      with pacing preview and reset, How XP works page built from the live config
- [x] Backup: versioned JSON, Zod-validated preview (bad rows skipped), merge by newest updatedAt (idempotent,
      tombstones included) or replace, optional photos; guarded wipe (type DELETE)
- [x] Demo mode in a separate database (deterministic 90-day generator), remembered across reloads
- [x] Photos on entries (resized to 1600px JPEG, DB v6), synthesised sound cues and haptics, reminders while open
- [x] PWA: generated icons incl. maskable, service worker with offline navigation, update prompt
- [x] Performance: lazy routes, LazyMotion, palette split from icons (initial JS 256 → 184 KB gzip)
- [x] Playwright: journeys, offline, axe scan of 13 screens × 2 themes (0 serious/critical), stable over repeats
- [x] README

### Fixed because of the e2e and accessibility runs

- Two level-up overlays could overlap while one animated out (now one at a time)
- Entering demo produced ~19 achievement toasts (now one summary toast, max three on screen)
- Level numbers and tier labels used skill/tier colours for text (now text colours, colour on the mark)
- Home figures put <p>/<div> inside a <dl>; heatmap scroll area wasn't keyboard reachable

## Skill definitions, Gym, faith and habits

- [x] Audit of all 44 templates plus Gym, Prayer and Scripture (docs/SKILL_AUDIT.md)
- [x] One definition per skill drives the log form, prefill, validation, XP, stats, records, charts,
      milestones, history lines and the template picker; generic definitions for custom skills
- [x] Gym: editable split and exercise library, sets × reps × kg with warm-ups, split rotation
      prefilled from that day's last session, Epley e1RM, PRs, records, progression and volume
      charts per exercise and per day
- [x] Prayer (type, setting, intentions, focus, streaks) and Scripture (book and chapters, mode,
      translation, memory verse, next-chapter prefill, book and whole-Bible coverage); Faith category
- [x] Habits: do and avoid kinds, discreet display name, before/after time, completion rate, best
      streak, 16-week heatmap, habit XP with a streak bonus feeding the character at half weight
- [x] DB v7: skills linked to their definition by template name and mode (imperial and custom
      skills stay generic), habits typed as "do"; old entries keep their exact XP via a pricing flag
- [x] Backup schemas for details, config and habit fields; old backups upgraded on import
- [x] Units setting removed (metric only); all formatting through the en-IE locale
- [x] Tests: every definition checked generically, Gym/Scripture/prayer maths, habit XP and streaks,
      the migration, backups; e2e for logging Gym and ticking an avoid habit

## Scoreboard, usability, habit times

- [x] Scoreboard rule: Gym is a session summary (day, duration, effort, note) with optional top
      sets via a searchable picker and +/- steppers; Prayer, Scripture and tracker-heavy skills
      (Running, Cycling, Swimming, Walking, Strength, Chess, Language, Meditation) trimmed
- [x] One celebration card per log; Undo toasts instead of every browser confirm; 7-day backfill
      strip in the habit sheet; skill page tabs (Overview, History, Records)
- [x] Habit times: notification when allowed, otherwise an in-app check-in; "avoid after" asks the
      next morning about the night before
- [x] Manifest shortcuts for Log and Habits; docs/SYNC_PLAN.md (not built, waiting)
- [x] Early states ("Log twice to see a trend", day-one prompt); ring fill and XP count-up; habit
      tick animation

## Data safety, logical days, share target, light pass

- [x] Persistent storage requested at startup, status in Settings; last backup tracked per device
      (meta table), shown in Settings, with a Today nudge after 14 days and one-tap export
- [x] "Day ends at" (default 04:00) via one logical-day function used by every service and screen
- [x] Pinned skills and search in the picker; most-used chips with "More" for long menus;
      suggested dailies off by default
- [x] Android share target with a tested parser for skill, duration, distance and note
- [x] Dark-mode radar fix (undefined CSS variables), 7-day strips on skill rows, light theme pass

## Phone pass: Settings, sticky footers, Today, stats, charts, badge

- [x] Settings reachable on a phone (gear and row on You; e2e gets there by tapping); tabs open
      at the top (ScrollRestoration); the demo banner is one line
- [x] Sheet "fill" layout and SheetForm: the footer with the main action stays in view while the
      fields scroll, in Quick Log and the quest, habit, skill and reward editors
- [x] A number field's unit is left off a label that already names it ("Pages", not "Pages (pages)")
- [x] Quests on Today that count logs open Quick Log on their skill with what's left filled in
- [x] Today: notices stack tightly, week-in-review is one row, the check-in card is lighter and
      its habit isn't listed twice
- [x] Skill stats: StatDef.field hides a stat until its optional field has been logged; the
      Time and plain Sessions stats went, the header already shows them
- [x] Insights shows the latest 8 level-ups with "Show all"
- [x] The unlayered `text-wrap` rule beat `truncate`; moved into `@layer base`, so skill rows
      are one height and lifetime values stay on one line
- [x] Habit rows say "Start today" instead of a grey "0" streak
- [x] Weekly skill charts keep this week in ink and label the peak; the 30-day XP chart is dated
- [x] Icon badge with the habits left today (Badging API, skipped where missing); lucide-react
      removed

## Review fixes for the phone pass

A five-axis review of the phone pass (see `SPEC.md` and `tasks/plan.md`) found one regression
and a handful of slips; all closed here.

- [x] Skill-page tab switches opt out of the shell's scroll restoration (`preventScrollReset`),
      so the stuck tab bar stays put; e2e covers it on a scrolled page
- [x] "Start today" only on a habit that is due today; a not-due habit with no streak shows nothing
- [x] `hasValue` and `visibleStats` live once in `skills/helpers.ts`, unit-tested, and a mutation
      of the stat gate now fails a test
- [x] `habitsLeftToday` moved to `data/habits.ts` with its test; the icon badge is cleared in
      demo mode rather than showing demo habits
- [x] Weekly charts always reserve the peak-label row and label the peak even when it is this week
- [x] 30-day axis tick expressed as whole weeks before today; `loggable` no longer repeats `!done`
- [x] e2e for an amount quest pre-filling the distance left
- [x] The habit check-in belongs to the screen that lists habits: `useHabitPrompt(world)` picks
      the question, Today and Habits each render the card and leave that habit out of their lists
      in the same render; the Shell no longer renders it and the store's `promptedHabit` is gone
      (the avoid-habit e2e now ticks through the card when it runs after 08:00)
- Decided and kept: the custom-noun session stats ("Runs", "Meals", "Visits", "Times prayed",
  "Nights logged", "Days logged") equal the header's Entries count but read as the skill's own
  vocabulary on its page, so they stay

## Whole-app review follow-ups

A five-axis review of the whole app (`SPEC.md`, `tasks/plan.md`) found weight and repetition
rather than bugs.

- [x] `date-fns` removed; nothing imported it
- [x] Backup export split from import (`backupExport.ts`), so zod no longer ships in the main
      chunk (markers 5 → 0)
- [x] The icon set loads as its own chunk behind `useIcon` / `useIconSet`; `SkillIcon` and
      `IconGlyph` hold their size until it lands; main chunk 235 → 175 KB gzip
- [x] First load measured, not estimated: the script plus every `modulepreload` in
      `dist/index.html` (`index` 175 KB, `world` 66 KB, `hooks` 24 KB, `react` 3 KB, `store`
      3 KB, `IconBase` 0.4 KB) = **270 KB gzip**; the Phase 6 figure of 184 KB predates the
      skill definitions. Measure after `npm run build` with
      `for f in $(grep -o 'assets/[^"]*\.js' dist/index.html | sort -u); do gzip -c "dist/$f" | wc -c; done`
- [x] `commit` derives the world twice for a quiet log instead of four times: the syncs take
      the post-change world and it is derived again only after a sync that wrote (three when a
      quest completes, four only when that also unlocks an achievement)
- [x] knip clean: unused exports made file-local, four dead definitions deleted
      (`DIFFICULTIES`, `list`, `daysSince`, `FieldType`), `scripts/grain.cjs` kept as
      `npm run grain`
- [x] Tests for `pickerOrder`, `photos.ts` and a clock-change day; mutation-checked
- [x] A Content-Security-Policy in the production build (build-only Vite plugin; the dev
      server keeps its inline refresh script); the smoke journey fails on any violation

### Known follow-ups

- The main chunk still carries the Shell's own Phosphor imports in six weights each
- Reminders in a browser need the app open or in the background; reliable closed-app reminders
  there need a push server (the Android app books them with the system instead)
- Sync between devices: proposed in docs/SYNC_PLAN.md, not built

## Android app

The same build in a Capacitor 8 shell (`capacitor.config.ts`, `android/`), so it ships as an
APK that works offline from inside the package. `src/platform/index.ts` detects the shell from
`window.Capacitor` without importing anything; everything Capacitor lives in
`src/platform/native.ts`, a chunk only the app loads. The web build is unchanged apart from
+2 KB gzip on the first load (272,840 → 274,896 bytes, the planner and the platform glue).

- [x] `npm run android` builds, syncs and assembles a signed release APK (`--install` puts it on
      a USB-connected phone); package `com.jarla.levelup`, version from `package.json`
      (2.1.3 → versionCode 20103), signing from the gitignored `android/keystore.properties`
- [x] Reminders arrive with the app closed: `planReminders` (data/reminderPlan.ts, tested) books
      the next 7 days with the system through local notifications, by the open app's rules, and
      books them again on every change of the World; demo data books nothing. The open-app check
      only toasts when notifications are off
- [x] Backup export opens Android's "Save to" screen (Downloads, Drive…) through the app's own
      `SaveFile` plugin: written to the cache in emoji-safe chunks (`textChunks`, tested), then
      copied. A share sheet can't tell saving from backing out; this can, so "Backup saved"
      and the nudge's date only follow a real save (`exportAndRecord` returns whether it did)
- [x] Import accepts any file type in the app (Android's picker filters by MIME alone, and a
      backup via Drive or a chat is often text/plain); the import checks the contents anyway
- [x] Share to Level Up: a `SEND text/plain` intent filter and the `ShareTarget` plugin hand
      the text to `useShareTarget`, at launch or while open, exactly once
- [x] Long-press shortcuts (Log, Habits) as Android static shortcuts, opened through
      `levelup://` URLs; a reload doesn't replay the launch shortcut
- [x] Back closes the top sheet (as Escape: cancel, then close), then the full-screen moment
      card, then goes back a screen; on the first screen the app goes to the background
- [x] Edge to edge: `--safe-top` / `--safe-bottom` read Capacitor's injected insets with `env()`
      as the fallback, on the main column, sidebar, bottom bar, sheet footers, tabs, timer pill,
      toasts and Welcome; a blurred strip sits behind the status bar, whose icons follow the
      app's theme rather than the phone's
- [x] Quick Log gets a separate "Take photo" button in the app (the web view's picker offers
      the gallery alone)
- [x] No service worker or update prompt in the app; updates come with the APK
- [x] Icons as vectors from the favicon's geometry: adaptive, themed (monochrome), legacy,
      notification and shortcut icons; a dark splash with the ring
- [x] Cloud backup of app data off (`allowBackup="false"`), as the web app keeps everything on
      the device; phone-to-phone transfer and the app's own backup files still work
- [x] Settings speaks of Android, not "the browser", for notifications and storage protection

## Genre as tags

Reading's genre was a single pick; a horror fantasy or a scientist's memoir needs two. Genre is
now a tag field: several per log, the same defaults, a "+" chip that adds your own to the skill's
list, and the most recently used tags first so the row stays short.

- [x] A `multiselect` field can be `editable`: the "+" chip takes a name (Enter adds, Escape
      cancels) and `addSkillOption` (tested) stores it in `skill.config.options`, the same place
      the skill editor's option overrides live, so it comes along in backups; a name already on
      the list, in any case, picks that tag instead, and values are slugged to stay unique
- [x] Stored as an array in the entry's details; older logs that kept one string read as one
      tag (`tags`, tested), so there is no migration
- [x] `recentOptions` (tested) orders the chips by last use in that skill's history, behind the
      8-chip limit and "More…"; a chosen tag is always shown
- [x] A text field can `remember` other fields: a book title that matches an earlier log (any
      case) fills in its genre and format, when the log opens and on every change of the title,
      and never clears what is there (`rememberedValues`, tested). It is the "Repeat last" logic
      keyed on the title rather than on the last log
- [x] "Pages by genre" counts a log's pages under each of its tags
- [x] e2e: two tags and a typed one on "Hunters of the Dusk"; next time the title brings both
      back, and the new tag is still on the list

## Author, and old entries

- [x] Reading has an Author field of its own, under More details with suggestions from earlier
      logs; the title brings it along with genre and format, so it is typed once per book, and
      the entry's summary line shows it
- [x] Editing an entry opens with its details showing, whether or not any were filled in, so an
      old log takes its author and genre without a hunt for "More details"

## Running timed to the second

A run reads 45:12 on a watch, and pace needs the seconds; whole minutes put 4:30 and 4:31 /km in
the same bucket.

- [x] A duration field can be `seconds: true`: Running's is entered as h : mm : ss (`ClockInput`,
      two digits move to the next box, ":" or space skips ahead) and stored as minutes with a
      fraction, so nothing else changes shape; the preset chips stay
- [x] The summary shows it as "45:12" (`fmt.clock`), and pace comes out to the second
- [x] The timer and a shared "in 28:14" hand over the seconds; a skill that counts whole minutes
      rounds them off when Quick Log opens

## The web app asks for updates

- [x] A new version only showed once the browser chose to check for it, which can be a day
      later; a tab left open kept the old build. The app now asks on every return to the tab and
      hourly while it stays open, then shows the usual "A new version is ready" bar
- [x] While a sheet is open the bar stays away: a sheet is a modal dialog, so a bar beneath its
      backdrop showed through dimly, looked tappable and was inert (a popover in the top layer
      draws above the sheet but is just as inert). It appears the moment the sheet closes
