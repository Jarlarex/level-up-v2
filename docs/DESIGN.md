# Level Up v2: design direction

The idea is a **training logbook crossed with a scoreboard**. The app records real effort, so it
should feel like a well-kept log: plain ink on a dark page, with numbers set big like a scoreboard.
Colour belongs to your skills and to a few meanings that never change. It isn't decoration.

## Research it's based on

- **WHOOP**: score first. One big number answers "how am I doing?", and detail sits behind it in
  tiers. A small set of colours, each with a job. A separate numeric face (DIN) for figures.
- **Oura (2024 redesign)**: "one big thing" per screen; colour signals state, it isn't brand.
- **Structured** (Apple Design Award): one colour plus greys; the day is a single vertical spine;
  finished items stay visible (struck through) instead of vanishing.
- **Gentler Streak** (2024 Apple Design Award, Social Impact): copy is "supportive but not cheesy,
  motivating but not fake-hyped"; rest days are allowed; numbers become plain-language status.
- **Finch**: gamified self-care that stays calm, with rewards that feel good without shouting.
- AI-design tell lists (avoid-ai-design, Mania, 925 Studios): avoid purple/indigo accents,
  Inter/Space Grotesk/Geist, the shadcn rounded-2xl + 1px border card, icons in rounded squares,
  tracked all-caps eyebrows, coloured left-border strips, and the "tasteful" second wave of cream
  with terracotta, or near-black with one acid green.

## Colour

- **Chrome is neutral.** Graphite page, slightly lifted surfaces, warm-white ink. There is no
  brand accent. Primary buttons are inverted ink (ink fill, page-coloured text).
- **Skills bring the colour.** Each skill has a colour from a muted, earthy palette (moss, lake,
  clay, ochre, plum, teal, rose, slate, lichen, rust). Its ring, bar and chart marks use it.
- **Fixed meanings:** brass = gold, ember = streak, positive = progress made (XP gained, a habit
  done), red = destructive or lost. Nothing else gets a colour.
- Text contrast meets WCAG AA in both themes, including muted text.

## Type

- **Archivo** (variable weight and width), one family:
  - Text: normal width, 400/500/600.
  - Numbers and display: condensed (`font-stretch: 75%`), 700–800, tabular figures, tight
    tracking. Levels, XP, gold and streaks are always set this way.
- Sentence case everywhere. Section labels are small, muted and sentence case, never tracked
  all-caps eyebrows.

## Shape and layout

- **Grouped lists, not card grids.** Related rows sit in one rounded group with hairline dividers
  (like iOS inset lists). Standalone cards are rare and have no border, just a lifted surface.
- Radii vary on purpose: 14px for groups and sheets, 10px for controls, 6px for chips and bars.
- **Level rings, not icon tiles.** A skill is shown as its level number inside a thin ring that
  fills in the skill's colour. The icon is small and sits beside the name, uncontained.
- The home screen leads with **one big number** (character level) and three supporting figures.
- A subtle grain sits over the page so it doesn't feel like flat vector UI.

## Motion

- Springs for things that arrive (sheets, the moment card), short ease-out for state changes.
  No identical fade-up on everything. Reduced motion is respected.
- Motion is spent where progress happens and nowhere else: after a log the level ring fills
  (over the top and round again on a level-up) and the XP counts up; a habit tick pops and its
  check draws itself in. Everything else stays still.

## Voice

- Plain, specific and kind. Say what happened ("+66 XP to Guitar"), not hype. No exclamation
  marks. Missed days are framed as normal ("Rest days count too").

## Charts

- The skill palette was run through a colour-vision validator and **fails as a colour-only chart
  palette** (several pairs are too close for colour-blind readers, some even for full colour
  vision: plum/lake ΔE 2.2 under deuteranopia, moss/teal 7.0 normal). So charts never rely on
  telling skills or categories apart by colour: ranked bars carry written names and values, and a
  skill's colour only appears as a marker beside its name.
- Magnitude uses one hue: the heatmap mixes the progress green into the surface in four quartile
  steps; bars and columns are ink, with the peak emphasised and the rest at low opacity.
- Hover or focus writes into a readout line under the chart title (no floating tooltips to
  overflow on a phone). Every chart has a "Show as table" view.
