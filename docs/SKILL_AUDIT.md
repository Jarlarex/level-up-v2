# Skill audit

What every skill logs today, and what a purpose-built log for it should capture. This is the spec
the skill definitions in `src/skills/definitions/` implement.

## How logging works today

Every skill uses one of four generic modes, set by its template:

| Mode         | Form fields         | Base XP                                         |
| ------------ | ------------------- | ----------------------------------------------- |
| `time`       | minutes             | 2 XP a minute                                   |
| `amount`     | an amount in a unit | amount × the skill's XP per unit                |
| `session`    | nothing             | a flat amount (50 XP unless the skill sets one) |
| `timeAmount` | minutes and amount  | both added together                             |

Every entry can also carry a difficulty, date, note, mood and photo. The skill page shows the same
four figures for every skill (total XP, time, entries, best), one 30-day XP chart and the rank
roadmap. A guitar session, a deadlift session and a prayer look identical. None of the things that
make each activity worth tracking are captured: distance and pace, sets and weights, songs,
books and chapters, grades, results.

## Principles for the new logs

- **One definition per skill** owns its fields, option menus, units, presets, XP mapping, stats,
  charts, milestones and the one-line summary shown in history.
- **Basic log under five seconds.** Each definition marks one or two fields as basic. Everything
  else sits under "More details". Fields prefill from the last entry, and some definitions prefill
  smarter (Gym suggests the next day in your split, Scripture continues from the next chapter).
- **XP stays effort-based.** Time is still 2 XP a minute, and per-unit rates still come from the
  skill's own setting. New fields only add XP where they measure real extra effort (distance,
  games, chapters, working sets). An old entry with none of the new fields gets exactly the XP it
  got before. The diminishing-returns budget uses minutes, or an effort estimate the definition
  supplies when no time was logged.
- **Metric units, 24-hour times, weeks from Monday.**
- **Editable menus** where your own list matters (gym split and exercises, prayer types, Bible
  translations, team sports). Everything else is a fixed, sensible list.

## Level Up is the scoreboard, not the tracker

Where a dedicated app obviously keeps the detail (LiftOff for the gym, Hallow for prayer, Strava
for runs, a chess site, Duolingo, a meditation app), Level Up records that a session happened,
with enough to award XP, keep streaks and show progress, and nothing that would have to be
entered twice. These skills are marked `scoreboard` in their definition: the note sits in the
main log form, and any optional extras are folded away under "Add detail".

What the rule removed from the forms (values already logged stay stored and exported):

| Skill             | Log now                                        | Removed from the form                   |
| ----------------- | ---------------------------------------------- | --------------------------------------- |
| Gym               | day, duration, effort, note; optional top sets | bodyweight, session RPE, prefilled sets |
| Prayer            | type, duration, note                           | setting, intentions, focus              |
| Scripture         | book and chapters, duration, note              | verses, mode, translation, memory verse |
| Running           | duration, distance, note                       | run type, elevation, heart rate, feel   |
| Walking           | steps, duration, note                          | distance, walk type, elevation          |
| Language Learning | duration, language, level, note                | activity, new words                     |
| Early Night       | bedtime, wake time, screens off                | sleep quality                           |
| Healthy Eating    | portions, water, home-cooked, no junk          | protein                                 |

Stats, charts and milestones that only read a removed field went with it. XP rules didn't
change, so entries that noted puzzles, new words or sets keep the XP they earned.

Abbreviations below: **B** marks a basic field (the rest are optional details), **P** marks a field
that prefills from the last entry, and **E** marks a menu you can edit.

---

## Retired skills

Twenty-three built-in skills were taken out to keep the library to what's actually used: Strength
Training, Cycling, Swimming, Yoga, Climbing, Martial Arts, Studying, Chess, Mathematics, Online
Course, Piano, Singing, Drawing, Painting, Writing, Photography, Woodworking, Game Making, Public
Speaking, Networking, Volunteering, Deep Work and Meditation.

- Strength Training's entries move into Gym, and Woodworking's into DIY & Repairs (either is
  created if missing). Moved time-based entries keep their XP.
- Any other retired skill with history is archived with it, and can be unarchived from Skills.
- Retired skills with nothing logged are removed.
- The same applies to backups imported later. Today shows a one-time note of what happened.
- Study time is logged under the skill being studied: Programming, Language Learning, Guitar and
  Professional Skills mark a session as practice or study.

## Fitness

### Running (today: time + km, 2 XP/min + 20 XP/km)

- **Fields:** Duration, min (B, P) · Distance, km, 0.01 steps, presets 5 / 10 / 21.1 (B, P) · Run
  type: Easy, Long run, Tempo, Intervals, Race, Recovery, Trail, Treadmill (P) · Elevation gain, m ·
  Average heart rate, bpm · How it felt, 1–5.
- **XP:** 2/min + the skill's XP per km (20).
- **Stats:** total distance · runs · longest run · best pace (runs of 1 km or more) · distance this
  week · average pace over the last 30 days.
- **Charts:** km per week · pace per run (lower is better).
- **Milestones:** first 5 km run · first 10 km · half marathon (21.1 km) · marathon (42.2 km) ·
  100 km in total · 1,000 km in total.

### Gym (new, scoreboard)

A session summary. LiftOff, or any lifting app, keeps the sets; Level Up records that the session
happened, which day of the split it was, and how hard it felt.

- **Day (B, P):** your split, Push · Pull · Legs by default (E). It suggests the next day in the
  rotation after your last session.
- **Duration (B, P):** 60 minutes to start, then whatever you logged last time. Presets 45 · 60 ·
  75 · 90.
- **Effort:** the log's difficulty control, labelled "Effort" for Gym (Easy · Normal · Hard ·
  Brutal, Hard by default). It scales XP like every other skill's difficulty.
- **Note:** shown in the main form.
- **Add detail (optional, folded away):** top sets and PRs. A searchable exercise picker (your
  library, the chosen day first, or any name you type) adds an exercise with one set, starting
  from last time's top set. Reps and kg have +/− steppers (1 rep, 2.5 kg). Exercise detail is
  never prefilled, so nothing has to be entered twice.
- **Default library:**
  - Push: Bench press, Incline dumbbell press, Overhead press, Lateral raise, Chest fly, Dips,
    Triceps pushdown.
  - Pull: Deadlift, Pull-up, Barbell row, Lat pulldown, Seated cable row, Face pull, Biceps curl,
    Hammer curl.
  - Legs: Back squat, Romanian deadlift, Leg press, Walking lunge, Leg curl, Leg extension, Hip
    thrust, Calf raise.
- **XP:** 2/min of the duration. A session with sets but no duration (logged before the slimmer
  log) still earns 6 XP per working set, so old entries keep their XP. Noted volume is the
  session's "primary amount" for the personal-best bonus.
- **Stats:** sessions · this week · total time · most-trained day · PRs noted · volume noted (the
  last two hide until something's been noted).
- **Records:** per noted exercise, the heaviest set and best estimated 1RM (Epley).
- **Charts:** sessions per week · sessions by day · estimated 1RM for a chosen exercise and weekly
  volume for a chosen day (both appear only once something's been noted).
- **Milestones:** 10 · 50 · 100 · 250 sessions · 100 hours · first PR noted.
- **Removed from the form:** bodyweight and session RPE. Values already logged stay stored.

### Walking (today: steps, 0.01 XP/step)

- **Fields:** Steps (B, P) · Duration · Distance, km · Type: Walk, Hike, Commute, Dog walk (P) ·
  Elevation gain, m.
- **XP:** the skill's XP per step (0.01). With no steps, 1.5 XP a minute.
- **Stats:** total steps · best day · average per logged day · total distance · hikes.
- **Charts:** steps per week · steps per entry.
- **Milestones:** 10,000-step day · 20,000-step day · first hike · 1,000,000 steps in total.

### Calisthenics (was Push-ups; reps, 1 XP/rep)

Push-ups widened to bodyweight training. The key is still `pushups`, so its history stays with
it; logs from before have no movement and count as push-ups.

- **Fields:** Movement (B, P, E, push-ups to start): Push-ups, Pull-ups, Chin-ups, Dips,
  Muscle-ups, Rows, Squats, Pistol squats, Lunges, Handstand push-ups, Leg raises, Circuit ·
  Total reps (B) · Duration (for holds or a timed session) · Sets · Best set · Variation:
  Standard, Strict, Weighted, Assisted, Negatives, Explosive, Kipping, Knee, Incline, Decline,
  Diamond, Wide, Archer, One-arm · Added weight, kg · Longest hold, seconds.
- **Needs:** reps or a duration.
- **XP:** reps × the skill's XP per rep × the movement's factor (push-ups 1, pull-ups and
  chin-ups 2, dips and rows 1.5, muscle-ups 4, handstand push-ups 3, pistol squats 2, squats
  and lunges 0.5), or 2/min of the duration, whichever is more. Old push-up logs keep their XP.
- **Stats:** total reps · sessions · best day · longest hold · main movement.
- **Records:** per movement, the best set (or total reps) and when it was last done.
- **Charts:** reps per week · reps by movement · best set for a chosen movement.
- **Milestones:** 50 push-ups in one set · 100 reps in one day · 10,000 reps · your first
  pull-up · 10 pull-ups in a set · 20 dips in a set · your first muscle-up.

### Stretching (today: time only, easy)

- **Fields:** Duration (B, P) · Focus: Full body, Hips, Hamstrings, Shoulders, Back, After a run
  (P) · Type: Static, Dynamic, Foam rolling, Mobility drills (P).
- **XP:** 2/min. **Stats:** sessions · time · most common focus. **Charts:** minutes per week.
- **Milestones:** 10 hours · 50 sessions.

### Team Sport (today: time only)

- **Fields:** Duration (B, P) · Sport: Football, Gaelic football, Hurling / camogie, Rugby,
  Basketball, Hockey, Volleyball, Tennis, Padel, Badminton (E, P) · Type: Training, Match,
  Kickabout (P) · Result (matches): Win, Draw, Loss · Scores you made, count.
- **XP:** 2/min.
- **Stats:** sessions · matches · win / draw / loss record · scores.
- **Charts:** minutes per week · results breakdown.
- **Milestones:** first match · first win · 10 matches · 50 sessions.

## Mind

### Reading (today: pages, 3 XP/page)

- **Fields:** Pages (B, P) · Book, text with suggestions from history (P) · Duration · Format:
  Paper, E-reader, Audiobook (P) · Genre: Fiction, Non-fiction, Biography, Faith, Self-development,
  History, Science, Poetry (P) · Finished the book, toggle.
- **XP:** the skill's XP per page (3); with no pages, 2/min.
- **Stats:** total pages · books finished · pages this month · average pages per sitting ·
  current book.
- **Charts:** pages per week · pages by genre.
- **Milestones:** first book finished · 10 books · 50 books · 5,000 pages.

### Language Learning (today: time only)

- **Fields:** Duration (B, P) · Language, text (P) · Activity: App lesson, Class, Conversation,
  Reading, Listening, Writing, Vocabulary review, Grammar (P) · New words learnt, count · Level
  now: A1–C2 (P).
- **XP:** 2/min + 1 per new word.
- **Stats:** time · sessions · words learnt · conversation time · current level.
- **Charts:** minutes per week · time by activity.
- **Milestones:** 100 words · 1,000 words · 10 hours of conversation · reached B1 · reached B2.

### Programming (today: time only)

- **Fields:** Duration (B, P) · Project, text (P) · Language or stack, text (P) · Activity: New
  features, Bug fixing, Learning, Code review, Open source, Exercises (P) · Commits, count.
- **XP:** 2/min.
- **Stats:** hours · sessions · commits · most-worked project.
- **Charts:** minutes per week · time by activity.
- **Milestones:** 100 hours · 500 hours · first open-source contribution.

### Gaming (new, scoreboard)

- **Fields:** Duration (B, P) · Game (B, P, suggestions from history) · Mode: Solo, Co-op, Online,
  Ranked, Speedrun, Tournament · Platform (E): PC, PlayStation, Xbox, Switch, Mobile, Retro ·
  Result: Win, Loss, Draw · Rank afterwards, text.
- **XP:** 2/min, like other time-based skills (the daily long-day damper applies).
- **Stats:** hours · sessions · most played · games played · win rate (from sessions with a
  result) · latest rank.
- **Charts:** minutes per week · time by game · time by mode.
- **Milestones:** 10 · 50 · 100 hours · 10 different games · 25 wins.

## Creative

### Guitar (today: time only)

- **Fields:** Duration (B, P) · Practice focus: Chords, Scales, Technique, Songs, Improvisation,
  Theory, Ear training, Songwriting, Jamming (P) · Song or piece, text (P) · Metronome, bpm ·
  Instrument: Acoustic, Electric, Classical, Bass (P) · How it went, 1–5.
- **XP:** 2/min.
- **Stats:** hours · sessions · songs practised · fastest metronome · time by focus.
- **Charts:** minutes per week · time by focus.
- **Milestones:** 10 hours · 100 hours · 500 hours · 10 different songs · 120 bpm.

### Dancing (new)

- **Fields:** Duration (B, P) · Style (B, P, E): Salsa, Bachata, Hip-hop, Contemporary, Ballet,
  Ballroom, Latin, Swing, Tango, Irish, Breaking, Freestyle · Setting: Class, Practice, Social,
  Rehearsal, Performance, Competition · Routine or song · New moves learnt · How it felt, 1–5.
- **XP:** 2/min.
- **Stats:** hours · sessions · main style · performances · moves learnt.
- **Charts:** minutes per week · time by style.
- **Milestones:** 10 · 50 · 100 hours · first performance · 25 new moves · 100 sessions.

### LEGO Building (new)

- **Fields:** Duration (B, P) · Set or build (B, P, suggestions) · Kind: Set build, Own design,
  Rebuild, Sorting · Theme (E): Technic, City, Star Wars, Creator, Icons, Ideas, Architecture,
  Botanicals, Speed Champions, Other · Finished it · Pieces.
- **XP:** 2/min.
- **Stats:** hours · builds finished · pieces built (finished builds) · main theme · working on.
- **Records:** each finished build with its pieces, total time and sessions, and when it was
  finished.
- **Charts:** minutes per week · time by theme.
- **Milestones:** first build finished · 10 builds · 10,000 pieces · first own design · 50 hours.

## Social

### Time with Friends (today: a 50 XP session, easy)

- **Fields:** Activity: Coffee, Meal, Call, Sport, Night out, Walk, Games, Event (B, P) · Who, text
  with suggestions (P) · Duration · How it was, 1–5.
- **XP:** the skill's session XP (50); 2/min when a duration is logged.
- **Stats:** catch-ups · different people seen · hours together · most common activity.
- **Charts:** catch-ups per week · activities.
- **Milestones:** 10 catch-ups · 50 catch-ups · 10 different people.

### Family Time (today: time only, easy)

- **Fields:** Duration (B, P) · Who, text (P) · Activity: Meal, Outing, Call, Helping out, Games,
  Visit (P) · How it was.
- **XP:** 2/min. **Stats:** hours · visits · most common activity. **Charts:** minutes per week.
- **Milestones:** 10 hours · 50 visits.

## Life

### Cooking (today: a 50 XP session)

- **Fields:** Meal: Breakfast, Lunch, Dinner, Baking, Batch cooking, Dessert (B, P) · Dish, text
  (P) · Duration · Servings · New recipe, toggle · How it turned out, 1–5.
- **XP:** the skill's session XP (50), +15 for a new recipe; 2/min when a duration is logged.
- **Stats:** meals · new recipes · batch-cooked servings · favourite dish.
- **Charts:** meals per week · meals by type.
- **Milestones:** 25 new recipes · 100 meals.

### Cleaning (today: time only, easy)

- **Fields:** Duration (B, P) · Area: Kitchen, Bathroom, Bedroom, Living room, Whole house,
  Laundry, Decluttering, Outdoors (P) · Type: Tidy, Deep clean (P).
- **XP:** 2/min. **Stats:** hours · deep cleans · area most cleaned. **Charts:** minutes per week.
- **Milestones:** 10 hours · 25 deep cleans.

### Gardening (today: time only)

- **Fields:** Duration (B, P) · Task: Planting, Weeding, Watering, Mowing, Pruning, Harvesting,
  Composting, Planning (P) · Plants planted · Harvest, kg.
- **XP:** 2/min. **Stats:** hours · plants planted · total harvest.
- **Charts:** minutes per week · harvest per month. **Milestones:** first harvest · 50 plants ·
  10 kg harvested.

### Personal Finance (today: a 50 XP session)

- **Fields:** Activity: Budget review, Bills, Investing research, Tax and admin, Saving, Paying
  off debt, Learning (B, P) · Duration · Amount moved to savings, €.
- **XP:** the skill's session XP (50); 2/min when a duration is logged. Money amounts never earn
  XP, so there's no incentive to inflate them.
- **Stats:** sessions · budget reviews · total saved (as logged).
- **Charts:** sessions per month · saved per month.
- **Milestones:** 12 budget reviews · €1,000 saved (as logged).

### DIY & Repairs (today: a 50 XP session)

- **Fields:** Job: Repair, Painting and decorating, Plumbing, Electrical (minor), Assembly,
  Garden, Car, Bike (B, P) · Duration · Job finished, toggle.
- **XP:** the skill's session XP (50); 2/min when a duration is logged.
- **Stats:** jobs · jobs finished · most common job. **Charts:** jobs per month.
- **Milestones:** 10 jobs finished.

### Car Mechanics (new)

Working on your own cars.

- **Fields:** Car (B, P, required, E: your own list, "My car" to start, edited under the skill's
  Edit > Lists and options) · Job (B, P, E): Service, Oil change, Brakes, Tyres and wheels,
  Suspension, Engine, Gearbox and clutch, Electrical, Cooling, Exhaust, Bodywork and paint,
  Interior, Diagnostics, Detailing, Modification, NCT prep · Duration (B, 60 to start) · Job done
  · Odometer, km · Parts cost, €.
- **XP:** 2/min. Money never earns XP.
- **Stats:** hours · sessions · jobs done · spent on parts · most common job.
- **Records:** per car, the time spent on it, its last job and date, and the latest odometer.
- **Charts:** minutes per week · time by car · time by job.
- **Milestones:** first job done · 25 sessions · 50 · 100 hours.

## Career

### Side Project (today: time only)

- **Fields:** Duration (B, P) · Project, text (P) · Work: Building, Marketing, Planning, Research,
  Admin, Shipping (P) · Shipped something, toggle.
- **XP:** 2/min. **Stats:** hours · hours by project · things shipped.
- **Charts:** minutes per week · time by work. **Milestones:** first ship · 100 hours.

### Professional Skills (today: time only)

- **Fields:** Duration (B, P) · Skill area, text (P) · Format: Course, Book, Mentoring, Practice,
  Conference, Certification study (P) · Certification earned, toggle.
- **XP:** 2/min. **Stats:** hours · hours by skill area · certifications.
- **Charts:** minutes per week. **Milestones:** first certification · 50 hours.

## Wellbeing

### Journaling (today: a 30 XP session)

- **Fields:** Type: Daily reflection, Gratitude, Free writing, Prompt, Planning, Morning pages (B,
  P) · Words · Things you're grateful for, count · Mood, 1–5 · Duration.
- **XP:** the skill's session XP (30); 2/min when a duration is logged.
- **Stats:** entries · words · gratitude items · average mood.
- **Charts:** entries per week · mood over time.
- **Milestones:** 30 entries · 100 gratitude items.

### Early Night (today: a 30 XP session, easy)

- **Fields:** Bedtime, 24-hour time (B, P) · Woke at, time (P) · Sleep quality, 1–5 · Screens off
  an hour before bed, toggle.
- **XP:** the skill's session XP (30). Quality never changes XP, so there's nothing to game.
- **Stats:** average sleep · average bedtime · nights of 7 hours or more · nights logged.
- **Charts:** hours of sleep per night · bedtime per night.
- **Milestones:** 7 nights of 7 hours or more · 30 nights logged.

### Healthy Eating (today: a 30 XP session)

- **Fields:** Fruit and veg portions (B, P) · Water, litres · Home-cooked, toggle · No junk food,
  toggle · Protein, g.
- **XP:** the skill's session XP (30).
- **Stats:** days logged · average portions · days at five a day or more · average water.
- **Charts:** portions per day · water per day.
- **Milestones:** five a day, 7 times · 30 days logged.

## Faith (new category)

### Prayer (new, scoreboard)

- **Fields:** Type (B, P, E): Morning offering, Morning prayer, Evening prayer, Night prayer,
  Rosary, Mass, Adoration, Liturgy of the Hours, Lectio Divina, Contemplative prayer, Intercession,
  Thanksgiving, Spontaneous prayer, Grace before meals, Chaplet of Divine Mercy · Duration (B, P,
  default 10) · Note, in the main form.
- **XP:** 2/min (a short prayer with no duration counts as 5 minutes).
- **Stats:** total time · times prayed · days prayed this month · current daily prayer streak ·
  longest session.
- **Charts:** minutes per week · time by type.
- **Milestones:** 7-day prayer streak · 30-day prayer streak · first Rosary · 52 Masses (a year of
  Sundays) · 50 hours.

### Scripture (new, scoreboard)

- **Fields:** Book (B, P), the Bible's books grouped by Old Testament, New Testament and
  Deuterocanonical · From chapter (B, prefilled with the next chapter after your last reading) ·
  To chapter (B) · Duration (B, optional) · Note, in the main form.
- **XP:** 2/min + 4 per chapter when a duration is logged; otherwise 12 per chapter (about 5
  minutes of effort each).
- **Stats:** chapters read · coverage of the whole Bible · books completed · where to continue ·
  longest reading streak.
- **Charts:** chapters per week · chapters by book.
- **Milestones:** first book completed · a whole Gospel · 7-day reading streak · the whole New
  Testament · the whole Bible.

## Custom skills (from scratch)

Skills you build yourself keep their mode, and get a generic definition built from it.

- **Fields:** Duration and/or amount in your unit, per mode.
- **XP:** as today.
- **Stats:** total time or amount · sessions · longest session · best amount.
- **Charts:** per week.
- **Milestones:** 10 · 50 · 100 hours, or the equivalent sessions.

## Existing data

- Skills created from a template are linked to their new definition by matching the template's
  name. Renamed skills keep a generic definition, so their XP doesn't change.
- Entries without the new fields keep their exact XP. Every definition falls back to the old rule
  when its new fields are empty.
- Units stay metric. The old imperial option is removed for new skills; existing skills keep the
  units they were created with.
