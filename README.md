# Level Up

**Real life is the game.** Level Up is a local-first skill tracker with RPG rules. Every hobby,
habit, sport or study topic is a skill that earns XP and levels from 1 to 99. Quests and habits
pay XP and gold, gold buys real-life rewards you set yourself, and your character grows with
every level.

It runs in the browser, installs on your phone, works offline and keeps everything on your
device. There's no account and no tracking. You can export a backup whenever you like.

This is version 2, a clean rebuild of `../life-app` that uses the original's notes as its spec.

## What's in it

- **Skills.** 28 built-in skills, each with its own log fields, stats, charts, records and
  milestones. Level Up is the scoreboard, not the tracker: where a dedicated app keeps the detail
  (a lifting app, Strava, Hallow, a chess site), the log records only that the session happened.
  Gym is the day of your split, a duration and how hard it was, with optional top sets and PRs.
  Prayer is the type and duration; Scripture is the book and chapters, with whole-Bible
  coverage. Or build your own from time, an amount, sessions or both. Every skill stands on its
  own, with its own XP and time; categories are the only grouping. Skill pages have Overview,
  History and Records tabs.
- **Quick Log** (`L` anywhere). Built from the skill's definition: the basics first, the rest
  under "More details", filled in from last time, so a basic log is a tap or two. Tag fields
  (Reading's genre) take more than one pick, most recently used first, and a "+" chip adds your
  own to the list for good; a book you've logged before brings its author, genre and format
  with it. Recent skills come first, with repeat-last, backdating up to 7 days, difficulty,
  note, mood and a photo. Before you save, it shows every bonus that applies. Afterwards, one
  card shows everything the log earned (XP counting up, the level ring filling, level-ups,
  quests and unlocks), and a plain log's card goes by itself. An old entry opens from a skill's
  History tab with its details ready to fill in.
- **Focus timer.** Stopwatch or Pomodoro. It stores timestamps, so it keeps time when your phone
  is locked, and stopping it fills in the log.
- **Quests.** Dailies and weeklies (repeating or one-off), one-off goals with deadlines, and epic
  chains. They can complete themselves when you log enough, and on Today a tap on one opens
  Quick Log with what's still needed filled in. Three suggested dailies each morning favour
  skills you've been neglecting.
- **Habits.** A daily yes or no, separate from skills. "Do" habits and "avoid" habits (tick the
  days you held), every day or chosen weekdays, an optional before/after time and an optional
  discreet display name. Today's checklist comes first, with streaks, best streak, completion
  rate, a 16-week heatmap and a tappable "Last 7 days" strip for missed ticks. A habit's time
  sends a reminder when notifications are allowed, or asks "Held?" next time the app is open.
  Ticks earn modest XP with a streak bonus that feeds your character level at half weight.
- **Progression.** 57 achievements (7 hidden, 22 with titles), ranks every ten levels, prestige at
  99, six attributes on a radar and 23 classes, plus a reward shop with refunds.
- **Insights.** A year heatmap, where your XP came from, top skills, best weekdays, time of day,
  streak history, level-ups, a journal written from your log, a weekly review and a skill tree.
- **Settings** (from the You screen, or the sidebar on a desktop). Theme (dark by default),
  motion, sounds, vibration, week start, reminders, category names, XP tuning, backup and
  restore, demo mode, and a guarded delete.
- **Undo, not "are you sure?".** Deleting, buying, refunding or discarding a timer happens at
  once, with 5 seconds to undo.
- **Install shortcuts.** Long-press the installed icon for Log and Habits. Where the platform
  shows badges, the icon counts the habits still to tick today.
- **Share to Level Up (Android).** Share a run, workout or prayer from another app and Quick Log
  opens with the skill, duration, distance and note filled in to confirm.
- **Late nights count for the right day.** The day ends at 04:00 by default (Settings > Calendar).
- **Your data stays safe.** The app asks the browser to keep its storage, Settings shows the last
  backup, and Today nudges after two weeks without one.

Want a look first? On the welcome screen, tap **Just looking? Explore with demo data**. It builds
90 days of history in a separate database, so nothing touches your real data, and leaving demo
mode deletes it.

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

| Command                 | What it does                                                        |
| ----------------------- | ------------------------------------------------------------------- |
| `npm run dev`           | Development server                                                  |
| `npm run build`         | Type-check and build into `dist/` (with the service worker)         |
| `npm run preview`       | Serve the production build                                          |
| `npm test`              | Unit and integration tests (Vitest)                                 |
| `npm run test:coverage` | Tests with engine coverage (thresholds enforced)                    |
| `npm run e2e`           | Playwright: journeys, offline and an axe scan, on phone and desktop |
| `npm run check`         | Type-check, lint and unit tests                                     |
| `npm run icons`         | Re-render the app icons from `public/favicon.svg`                   |
| `npm run grain`         | Re-render the page grain tile into `src/assets/grain.png`           |
| `npm run android`       | Build the signed Android APK (see [Android app](#android-app))      |

The end-to-end tests use the Chromium build that Playwright 1.57 expects
(`npx playwright install chromium` if it isn't there yet).

## Install it on your phone

A web app can only be installed from an HTTPS address. Build it, then put `dist/` on any static
host (Netlify Drop, Cloudflare Pages, GitHub Pages, Vercel). It uses hash routing and relative
paths, so a sub-folder works too, with no server rules needed.

- **Android (Chrome):** menu › **Install app**.
- **iPhone (Safari):** Share › **Add to Home Screen**.

It then opens full screen, works offline, and asks before updating itself.

## Android app

The same app also ships as an APK (Capacitor 8, in `android/`), with no hosting needed. It works
offline from inside the package and adds what a browser can't do:

- **Reminders arrive with the app closed.** The next week's daily, streak and habit reminders
  are booked with Android, and booked again whenever something changes.
- **Export backup** opens Android's "Save to" screen, so the file can go to Downloads or Drive.
- **Share to Level Up** and the **Log** and **Habits** long-press shortcuts work as in the
  installed web app. Quick Log gets a **Take photo** button.
- **Back** closes the open sheet first, then goes back a screen.

### Build it

Requires JDK 21 and the Android SDK (platform 36). The simplest way to get both is Android
Studio; otherwise set `JAVA_HOME` and `ANDROID_HOME` to a JDK and an SDK.

```bash
npm run android
```

This builds the web app, copies it into `android/` and writes the signed APK to
`android/app/build/outputs/apk/release/app-release.apk`. With a phone connected over USB and
USB debugging on, `npm run android -- --install` installs it as well. Otherwise copy the APK to
the phone and open it (Android asks to allow installs from that app once).

**Signing.** Release builds are signed with `android/level-up-release.jks`, and its passwords sit
in `android/keystore.properties`. Neither is in git. **Back both up somewhere safe**: Android
only installs an update signed with the same key, and installing over it any other way means
uninstalling first, which deletes the app's data. Without `keystore.properties` the build
still runs but produces an unsigned APK. To make a new key:

```bash
keytool -genkeypair -keystore android/level-up-release.jks -storetype PKCS12 -alias level-up -keyalg RSA -keysize 4096 -validity 10000
```

Then write `storeFile=level-up-release.jks`, `storePassword=…`, `keyAlias=level-up` and
`keyPassword=…` into `android/keystore.properties`.

**Moving from the web app.** The app has its own storage on the phone, separate from the
browser's. Export a backup in the web app, then use **Import backup** in the Android app.

**Version.** The APK takes `package.json`'s version, so `versionName` 2.1.3 becomes
`versionCode` 20103. Bump it before a build you want to install over an older one.

## Your data

Everything lives in the browser's IndexedDB on that device.

- **Settings › Your data › Export backup** saves one JSON file, optionally with photos.
- **Daily backup** writes one to a folder you choose every day at 21:00, or the next time the
  app opens if it wasn't open then, and keeps the latest 5 (`level-up-auto-…json`; nothing
  else in the folder is touched). A day with nothing new writes nothing, so quiet days don't
  push older backups out. It needs a browser that can write to a folder (Chrome, Edge, Opera);
  after a browser restart it may ask for a click on Today, unless you chose "Allow on every
  visit". Not in the Android app yet.
- **Import backup** checks the file first and shows what's in it. Then choose **Merge**, which
  keeps the newest copy of every record and is safe to repeat, or **Replace everything**.
- **Protect my data** asks the browser not to clear storage when space runs low.

To move to a new phone, export on the old one and import on the new one.

## How XP works

The full rules, with numbers taken from the live config, are under **Settings › How XP works**.
In short: time earns 2 XP a minute, and amounts and sessions earn per skill. Then come
difficulty, streak, first-of-the-day, personal-best, comeback and prestige bonuses, and long days
slow down after 4 and 8 hours. Level L to L+1 costs `floor(4 × L^1.55 + 80)` XP, which makes
level 2 one decent session and level 99 a multi-year goal. Everything is recalculated from your
log, so editing an old entry re-prices what came after it.

## Project layout

```
src/
  engine/     pure game rules, no React or storage (levels, XP, replay, streaks, quests,
              habits, achievements, classes, insights, tree layout), tested to 100% statements
  skills/     one definition per built-in skill (fields, XP, stats, charts, milestones), the
              registry and helpers; see docs/ADDING_A_SKILL.md
  content/    categories, achievements, classes, icons, colours, avatars
  data/       Dexie database and migrations, repositories, the derived World, services
              (commit pipeline, quests, habits, shop, backup, demo, photos, insights)
  features/   one folder per screen
  components/ shared UI (sheet, level ring, grouped lists, charts, photo thumbnails)
  app/        shell, routing, store, hooks (world, theme, reminders, actions)
  lib/        formatting, sound and haptic cues, image resizing, chart steps
  platform/   browser or Android app; the Capacitor side loads only inside the app
android/      the Android project (Capacitor): manifest, icons, share and save-file plugins
e2e/          Playwright journeys, offline check and accessibility scan
docs/         DESIGN.md (direction and research), TASKS.md (build log), SKILL_AUDIT.md
              (every skill's fields, XP and stats), ADDING_A_SKILL.md, SYNC_PLAN.md (proposed)
scripts/      icon and grain generators
```

Screens talk to services, never to the database directly. Every derived number (XP, levels,
gold, streaks, classes) is recomputed from the log by the engine and never stored.

## Design

The look is a training logbook crossed with a scoreboard. Chrome is neutral, colour comes from
your skills and a few fixed meanings, numbers are set in condensed Archivo, and levels sit in
rings. The research behind it (WHOOP, Oura, Structured, Gentler Streak and others) and the rules
are in [docs/DESIGN.md](docs/DESIGN.md).

## Tech

Vite 8, React 19, TypeScript 6 (strict), Tailwind CSS 4, Dexie, Zustand, React Router, Motion,
Phosphor icons (the skill set loads on demand), Zod (backup import only), vite-plugin-pwa
(Workbox), Capacitor 8 (the Android app), Vitest, Playwright and axe-core.

## Quality

- 273 unit and integration tests; the engine is at 100% statements and about 97% branches.
- 22 Playwright tests on phone and desktop sizes: onboarding, logging and levelling up, a quest
  completing itself and one opening Quick Log pre-filled, demo mode, a backup round trip, offline
  use, reaching Settings by tapping, a sheet's button staying in reach, a skill page's tabs
  keeping their place, a habit's check-in card, and an axe scan of 13 screens in dark and light
  themes with no serious or critical issues.
