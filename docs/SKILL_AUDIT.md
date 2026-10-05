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

| Skill             | Log now                                        | Removed from the form                           |
| ----------------- | ---------------------------------------------- | ----------------------------------------------- |
| Gym               | day, duration, effort, note; optional top sets | bodyweight, session RPE, prefilled sets         |
| Prayer            | type, duration, note                           | setting, intentions, focus                      |
| Scripture         | book and chapters, duration, note              | verses, mode, translation, memory verse         |
| Running           | duration, distance, note                       | run type, elevation, heart rate, feel           |
| Cycling           | duration, distance, note                       | ride type, elevation, heart rate                |
| Swimming          | duration, distance, note                       | stroke, pool, feel                              |
| Walking           | steps, duration, note                          | distance, walk type, elevation                  |
| Strength Training | duration, focus, note                          | sets, RPE                                       |
| Chess             | games, rating, duration, note                  | time control, where, wins/draws/losses, puzzles |
| Language Learning | duration, language, level, note                | activity, new words                             |
| Meditation        | duration, note                                 | practice, guided, calm before and after         |
| Early Night       | bedtime, wake time, screens off                | sleep quality                                   |
| Healthy Eating    | portions, water, home-cooked, no junk          | protein                                         |

Stats, charts and milestones that only read a removed field went with it. XP rules didn't
change, so entries that noted puzzles, new words or sets keep the XP they earned.

Abbreviations below: **B** marks a basic field (the rest are optional details), **P** marks a field
that prefills from the last entry, and **E** marks a menu you can edit.

---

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

### Cycling (today: time + km, 2 XP/min + 5 XP/km)

- **Fields:** Duration (B, P) · Distance, km (B, P) · Ride type: Commute, Road, Gravel, Mountain
  bike, Indoor trainer, Spin class (P) · Elevation gain, m · Average heart rate.
- **XP:** 2/min + the skill's XP per km (5).
- **Stats:** total distance · rides · longest ride · fastest average speed · total climbing.
- **Charts:** km per week · average speed per ride.
- **Milestones:** 50 km ride · 100 km ride · 1,000 km in total · 10,000 m climbed.

### Swimming (today: time only)

- **Fields:** Duration (B, P) · Distance, m, presets 1,000 / 1,500 / 2,000 (B, P) · Main stroke:
  Freestyle, Breaststroke, Backstroke, Butterfly, Mixed / IM, Drills (P) · Pool: 25 m, 50 m, Open
  water (P) · How it felt.
- **XP:** 2/min + 4 XP per 100 m.
- **Stats:** total distance · swims · longest swim · best pace per 100 m.
- **Charts:** metres per week · pace per 100 m per swim.
- **Milestones:** 1 km swim · 2 km swim · open-water swim · 50 km in total.

### Strength Training (today: time only, hard)

General strength work outside a full gym log: home, bodyweight, kettlebells.

- **Fields:** Duration (B, P) · Focus: Full body, Upper body, Lower body, Core, Bodyweight
  circuit, Kettlebell, Bands (P) · Sets, count · Effort (RPE 1–10).
- **XP:** 2/min.
- **Stats:** sessions · total time · most common focus · average effort.
- **Charts:** minutes per week · sessions by focus.
- **Milestones:** 10 · 50 · 100 sessions.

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

### Yoga (today: time only)

- **Fields:** Duration (B, P) · Style: Hatha, Vinyasa, Yin, Ashtanga, Restorative, Power, Mobility
  flow (P) · Setting: Class, Home, Online video (P) · Focus: Hips, Back, Shoulders, Hamstrings,
  Balance, Core, Full body · Calm afterwards, 1–5.
- **XP:** 2/min.
- **Stats:** sessions · total time · longest session · favourite style.
- **Charts:** minutes per week · sessions by style.
- **Milestones:** 10 hours · 50 sessions · 100 sessions.

### Climbing (today: time only, hard)

- **Fields:** Duration (B, P) · Discipline: Bouldering, Top rope, Lead, Trad (P) · Venue: Indoor,
  Outdoor (P) · Hardest boulder: V0–V12 · Hardest route: French grades 4 to 8c · Problems or routes
  sent, count.
- **XP:** 2/min + 5 per send.
- **Stats:** sessions · hardest boulder · hardest route · total sends.
- **Charts:** hardest boulder per session · sends per week.
- **Milestones:** first V3 · first V5 · first 6a route · first 7a route · 100 sends.

### Walking (today: steps, 0.01 XP/step)

- **Fields:** Steps (B, P) · Duration · Distance, km · Type: Walk, Hike, Commute, Dog walk (P) ·
  Elevation gain, m.
- **XP:** the skill's XP per step (0.01). With no steps, 1.5 XP a minute.
- **Stats:** total steps · best day · average per logged day · total distance · hikes.
- **Charts:** steps per week · steps per entry.
- **Milestones:** 10,000-step day · 20,000-step day · first hike · 1,000,000 steps in total.

### Martial Arts (today: time only, hard)

- **Fields:** Duration (B, P) · Art: Boxing, Kickboxing, Brazilian jiu-jitsu, Judo, Karate,
  Taekwondo, Muay Thai, MMA, Wrestling (E, P) · Session: Technique, Drilling, Sparring / rolling,
  Conditioning, Competition, Grading (P) · Rounds, count · Effort (RPE).
- **XP:** 2/min.
- **Stats:** sessions · mat time · sparring rounds · competitions.
- **Charts:** minutes per week · sessions by type.
- **Milestones:** 50 hours of mat time · 100 sessions · first competition · first grading.

### Push-ups (today: reps, 1 XP/rep)

- **Fields:** Total reps (B, P) · Sets · Best set, reps · Variation: Standard, Knee, Incline,
  Decline, Diamond, Wide, Archer, One-arm (P).
- **XP:** the skill's XP per rep (1).
- **Stats:** total reps · best day · best single set · average per set.
- **Charts:** reps per week · best set per entry.
- **Milestones:** 50 in one set · 100 in one day · 10,000 in total.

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

### Studying (today: time only)

- **Fields:** Duration (B, P) · Subject, text (P) · Method: Notes, Practice questions, Flashcards,
  Past papers, Lectures, Group study, Revision (P) · Pomodoros, count · Focus, 1–5.
- **XP:** 2/min.
- **Stats:** hours · hours by subject · average focus · pomodoros.
- **Charts:** minutes per week · time by subject.
- **Milestones:** 50 hours · 100 pomodoros.

### Chess (today: a 40 XP session)

- **Fields:** Games (B, P, default 1) · Time control: Bullet, Blitz, Rapid, Classical,
  Correspondence (P) · Where: Online, Over the board (P) · Wins, Draws, Losses · Rating afterwards ·
  Puzzles solved · Duration.
- **XP:** the skill's session XP (40) for the first game, +15 for each extra game and +2 per
  puzzle. With a duration logged, 2/min instead.
- **Stats:** games · win rate · current rating · peak rating · puzzles solved.
- **Charts:** rating over time · games per week.
- **Milestones:** 100 games · rating 1,200 · 1,500 · 1,800 · 500 puzzles.

### Mathematics (today: time only, hard)

- **Fields:** Duration (B, P) · Topic, text (P) · Activity: Problem sets, Theory, Proofs,
  Competition practice, Course (P) · Problems solved, count.
- **XP:** 2/min + 2 per problem.
- **Stats:** hours · problems solved · most-studied topic.
- **Charts:** minutes per week · problems per week.
- **Milestones:** 100 problems · 50 hours.

### Online Course (today: a 50 XP session)

- **Fields:** Lessons completed (B, P, default 1) · Course, text (P) · Duration · Platform, text
  (P) · Finished the course, toggle · Certificate earned, toggle.
- **XP:** the skill's session XP (50) for the first lesson, +20 per extra lesson; 2/min when a
  duration is logged.
- **Stats:** lessons · courses finished · certificates · hours.
- **Charts:** lessons per week.
- **Milestones:** first course finished · first certificate · 100 lessons.

## Creative

### Guitar (today: time only)

- **Fields:** Duration (B, P) · Practice focus: Chords, Scales, Technique, Songs, Improvisation,
  Theory, Ear training, Songwriting, Jamming (P) · Song or piece, text (P) · Metronome, bpm ·
  Instrument: Acoustic, Electric, Classical, Bass (P) · How it went, 1–5.
- **XP:** 2/min.
- **Stats:** hours · sessions · songs practised · fastest metronome · time by focus.
- **Charts:** minutes per week · time by focus.
- **Milestones:** 10 hours · 100 hours · 500 hours · 10 different songs · 120 bpm.

### Piano (today: time only)

- **Fields:** Duration (B, P) · Practice focus: Scales and arpeggios, Technique, Sight-reading,
  Pieces, Theory, Improvisation, Exam preparation (P) · Piece, text (P) · Metronome, bpm · Grade
  you're working on: Initial, Grade 1–8, Diploma (P).
- **XP:** 2/min.
- **Stats:** hours · pieces · current grade · time by focus.
- **Charts:** minutes per week · time by focus.
- **Milestones:** 10 hours · 100 hours · 10 pieces.

### Singing (today: time only)

- **Fields:** Duration (B, P) · Focus: Warm-ups, Breathing, Range, Technique, Songs, Performance
  practice (P) · Song, text (P) · Setting: Solo practice, Lesson, Choir, Performance (P).
- **XP:** 2/min.
- **Stats:** hours · songs · performances · lessons.
- **Charts:** minutes per week · time by setting.
- **Milestones:** first performance · 25 hours · 10 songs.

### Drawing (today: time only)

- **Fields:** Duration (B, P) · Medium: Pencil, Ink, Charcoal, Pastel, Digital, Mixed (P) ·
  Subject: Figure, Portrait, Still life, Landscape, Animals, Architecture, Imagination, Studies (P) ·
  Reference: From life, From a photo, From imagination (P) · Pieces finished, count.
- **XP:** 2/min. **Stats:** hours · pieces finished · favourite subject.
- **Charts:** minutes per week · time by subject.
- **Milestones:** first finished piece · 10 pieces · 100 pieces · 100 hours.

### Painting (today: time only)

- **Fields:** Duration (B, P) · Medium: Oil, Acrylic, Watercolour, Gouache, Digital (P) · Subject
  (P) · Pieces finished.
- **XP:** 2/min. **Stats:** hours · pieces finished · time by medium. **Charts:** minutes per week.
- **Milestones:** first finished painting · 10 paintings · 50 hours.

### Writing (today: words, 0.1 XP/word)

- **Fields:** Words (B, P) · Duration · Project, text (P) · Type: Fiction, Non-fiction, Poetry,
  Blog, Screenplay, Academic, Copywriting (P) · Stage: Planning, Drafting, Editing (P).
- **XP:** the skill's XP per word (0.1). Planning and editing sessions earn 2/min instead, so they
  aren't worth nothing.
- **Stats:** total words · best day · words this month · projects.
- **Charts:** words per week · words by project.
- **Milestones:** 1,000-word day · 10,000 words · 50,000 words (a novel's worth) · 100,000 words.

### Photography (today: a 50 XP session)

- **Fields:** Activity: Shooting, Editing, Studying (B, P) · Genre: Street, Landscape, Portrait,
  Wildlife, Macro, Events, Product, Night sky (P) · Camera: Phone, Mirrorless / DSLR, Film (P) ·
  Shots taken · Keepers · Duration.
- **XP:** the skill's session XP (50); 2/min when a duration is logged.
- **Stats:** sessions · keepers · keeper rate · favourite genre.
- **Charts:** keepers per week · sessions by genre.
- **Milestones:** 50 sessions · 100 keepers · 1,000 shots.

### Woodworking (today: time only)

- **Fields:** Duration (B, P) · Project, text (P) · Work: Design, Cutting, Joinery, Turning,
  Carving, Finishing, Repairs (P) · Tools: Hand tools, Power tools, Both (P) · Project finished,
  toggle.
- **XP:** 2/min. **Stats:** hours · projects finished · time by type of work.
- **Charts:** minutes per week. **Milestones:** first finished project · 50 hours.

### Game Making (today: time only)

- **Fields:** Duration (B, P) · Project, text (P) · Focus: Programming, Art, Design, Audio, Level
  design, Writing, Testing (P) · Engine: Godot, Unity, Unreal, GameMaker, Custom (P) · Game jam,
  toggle · Shipped a build, toggle.
- **XP:** 2/min. **Stats:** hours · jams · builds shipped.
- **Charts:** minutes per week · time by focus. **Milestones:** first game jam · first shipped build
  · 100 hours.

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

### Public Speaking (today: an 80 XP session, hard)

- **Fields:** Type: Talk, Presentation, Toastmasters, Meeting, Reading at church, Speech, Podcast,
  Teaching (B, P) · Duration · Audience, people · How it went, 1–5.
- **XP:** the skill's session XP (80); 3/min when a duration is logged (speaking is intense).
- **Stats:** talks · biggest audience · longest talk · total audience.
- **Charts:** talks per month · talks by type.
- **Milestones:** first talk · 10 talks · an audience of 100 or more.

### Networking (today: a 50 XP session)

- **Fields:** Event: Meetup, Conference, Coffee chat, Online, Outreach (B, P) · New contacts ·
  Followed up, toggle · Duration.
- **XP:** the skill's session XP (50) + 5 per new contact.
- **Stats:** events · new contacts · follow-up rate. **Charts:** contacts per month.
- **Milestones:** 10 events · 50 contacts.

### Volunteering (today: time only)

- **Fields:** Duration (B, P) · Organisation, text (P) · Cause: Community, Church, Environment,
  Coaching, Charity shop, Food bank, Older people, Young people, Animals (P) · Role, text (P).
- **XP:** 2/min. **Stats:** hours · hours by cause · organisations.
- **Charts:** minutes per week · hours by cause. **Milestones:** 10 hours · 50 hours · 100 hours.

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

## Career

### Deep Work (today: time only)

- **Fields:** Duration (B, P) · Project or task, text (P) · Focus, 1–5 · Interruptions, count ·
  Pomodoros, count.
- **XP:** 2/min. **Stats:** hours · longest block · average focus · best day.
- **Charts:** minutes per week · focus per session.
- **Milestones:** a 4-hour day · 100 hours · 500 hours.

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

### Meditation (today: time only)

- **Fields:** Duration (B, P) · Practice: Breath, Body scan, Loving-kindness, Mindfulness,
  Visualisation, Mantra, Walking, Christian meditation (P) · Guided, toggle (P) · Calm before, 1–5
  · Calm after, 1–5.
- **XP:** 2/min.
- **Stats:** sessions · total time · longest sit · average change in calm.
- **Charts:** minutes per week · calm after each session.
- **Milestones:** a 20-minute sit · a 45-minute sit · 100 sessions · 50 hours.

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
