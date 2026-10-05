/** Sequential steps for activity heatmaps: one hue (progress) mixed into the surface. */
export const HEAT_STEPS = [
  'var(--raised)',
  'color-mix(in srgb, var(--positive) 28%, var(--surface))',
  'color-mix(in srgb, var(--positive) 50%, var(--surface))',
  'color-mix(in srgb, var(--positive) 75%, var(--surface))',
  'var(--positive)',
]
