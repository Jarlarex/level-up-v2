/**
 * Which of `count` columns get an axis label: every nth from the first, and, with an emphasised
 * column, that one too, with any regular tick within n of it making way so the labels don't
 * collide.
 */
export function axisTicks(count: number, every: number, emphasis?: number): boolean[] {
  return Array.from({ length: count }, (_, i) => {
    const regular = i % every === 0
    if (emphasis === undefined) return regular
    return i === emphasis || (regular && Math.abs(i - emphasis) >= every)
  })
}

/** The tallest column, the first of equals, or -1 when nothing rises above zero. */
export function peakIndex(values: number[]): number {
  const max = Math.max(...values, 0)
  return max > 0 ? values.indexOf(max) : -1
}

/** Sequential steps for activity heatmaps: one hue (progress) mixed into the surface. */
export const HEAT_STEPS = [
  'var(--raised)',
  'color-mix(in srgb, var(--positive) 28%, var(--surface))',
  'color-mix(in srgb, var(--positive) 50%, var(--surface))',
  'color-mix(in srgb, var(--positive) 75%, var(--surface))',
  'var(--positive)',
]
