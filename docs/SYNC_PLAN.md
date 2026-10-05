# Sync plan

**Status: proposal. Nothing is built yet; waiting for your go-ahead.**

The goal is one person, one phone and one laptop, the same data on both, and the app still
working fully offline.

## Recommendation: Supabase, with a small sync of our own

Use a free Supabase project as a dumb store of records, and let the app sync to it.

Why this is the simplest fit:

- **The data is already sync-ready.** Every record has a UUID, `createdAt`, `updatedAt` and a
  `deletedAt` tombstone instead of a hard delete. Undo restores bump `updatedAt`.
- **Merging already exists and is tested.** Backup import uses newest-`updatedAt`-wins, and it
  is idempotent. Sync is the same merge, run automatically against a server instead of a file.
- **Nothing derived is stored.** XP, levels, streaks and gold are recomputed from the log. Two
  devices that hold the same records show the same numbers, so there's nothing to reconcile.
- **Supabase gives the hard parts for free:** Postgres, sign-in by email link, row-level
  security so only you can read your rows, and an HTTPS API. The free tier is far more than one
  person's log needs.

## How it would work

- **One table** holds every record:

  | Column       | Notes                                       |
  | ------------ | ------------------------------------------- |
  | `user_id`    | Whose record it is                          |
  | `kind`       | Which local table: skills, entries, habits… |
  | `id`         | The record's UUID                           |
  | `updated_at` | Copied from the record                      |
  | `deleted_at` | Copied from the record                      |
  | `data`       | The whole record as JSON                    |

  Row-level security limits every query to `user_id = auth.uid()`.

- **Push:** after each change (the commit pipeline already marks the moment), upload every local
  record whose `updatedAt` is newer than the last successful push.
- **Pull:** on open, on focus and every few minutes while open, fetch rows with `updated_at`
  newer than the last pull, and merge them with the existing backup merge (newest wins,
  tombstones included).
- **Offline:** changes queue locally as they do now; the next push sends them.
- **Settings** sync as one record. **Photos** stay on the device in the first version, because
  they're large. Adding them later means a Supabase Storage bucket.
- **Demo mode** never syncs; it already lives in a separate database.
- **Conflicts:** if the same record is edited on both devices before either syncs, the later
  edit wins whole. For one person on two devices that's rare, and entries are small and
  separate, so two logs never collide.
- **Signing in** is once per device, with a link sent to your email. Signing out doesn't touch
  local data.

## What you'd need to set up (about 15 minutes)

1. **Somewhere the app is served over HTTPS,** so the phone can install it: GitHub Pages,
   Netlify or Cloudflare Pages, all free. It's a static build, so any of them works. If it's
   already hosted, skip this.
2. **A free Supabase project** at supabase.com, in the region nearest you (Ireland is `eu-west-1`).
3. **In that project:**
   - Run one SQL script I'll provide, which creates the table and its row-level security.
   - Under Authentication, enable email sign-in and add the app's address as a redirect URL.
4. **Put two values in `.env.local`:** the project URL and the anon key, both under Project
   Settings → API. The anon key is designed to be public, because row-level security does the
   protecting, but `.env.local` keeps it out of git all the same. Don't paste the service-role
   key anywhere.

## What I'd build

- `src/data/sync.ts`: push, pull and the merge (reusing the backup merge), plus sync state in
  the `meta` table.
- **A "Sync" section in Settings:** sign in or out, last synced time, and a "Sync now" button.
- **A small status line:** "Synced 2 min ago" or "Offline, will sync".
- **Tests:** two simulated devices against a fake server. They check that edits, deletes, undo
  and edits made offline converge, and that merging twice changes nothing.
- **The SQL script and a short setup page** in `docs/`.

Roughly a day of work, mostly tests.

## Alternatives considered

| Option                              | Why not first                                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Dexie Cloud (Dexie's own sync)      | Least code, but the hosted service owns sign-in and sync rules, and its free tier and pricing are outside our control. A good plan B. |
| Firebase / Firestore                | Works, but its data model and SDK are heavier than this needs, and offline merging would duplicate what we have.                      |
| CouchDB / PouchDB                   | Proven sync, but means replacing Dexie and rewriting the data layer.                                                                  |
| A file in iCloud / OneDrive / Drive | No server, but browsers can't watch a cloud folder on a phone, so it would stay manual. Export and import already do this today.      |

## Until then

Settings → Data → Export backup on one device, then Import (Merge) on the other. It's the same
newest-wins merge sync would use, so nothing is lost or duplicated.
