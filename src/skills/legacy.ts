import type { TrackingMode } from '../engine'

/**
 * The template library before skill definitions: name and tracking mode → definition key. The
 * v7 migration uses it to link existing skills to their definitions. Never edit a row.
 */
const LEGACY_TEMPLATES: [name: string, mode: TrackingMode, key: string][] = [
  ['Running', 'timeAmount', 'running'],
  ['Cycling', 'timeAmount', 'cycling'],
  ['Swimming', 'time', 'swimming'],
  ['Strength Training', 'time', 'strength'],
  ['Yoga', 'time', 'yoga'],
  ['Climbing', 'time', 'climbing'],
  ['Walking', 'amount', 'walking'],
  ['Martial Arts', 'time', 'martial'],
  ['Push-ups', 'amount', 'pushups'],
  ['Stretching', 'time', 'stretching'],
  ['Team Sport', 'time', 'team-sport'],
  ['Reading', 'amount', 'reading'],
  ['Language Learning', 'time', 'language'],
  ['Programming', 'time', 'programming'],
  ['Studying', 'time', 'studying'],
  ['Chess', 'session', 'chess'],
  ['Mathematics', 'time', 'math'],
  ['Online Course', 'session', 'courses'],
  ['Guitar', 'time', 'guitar'],
  ['Piano', 'time', 'piano'],
  ['Singing', 'time', 'singing'],
  ['Drawing', 'time', 'drawing'],
  ['Painting', 'time', 'painting'],
  ['Writing', 'amount', 'writing'],
  ['Photography', 'session', 'photography'],
  ['Woodworking', 'time', 'woodwork'],
  ['Game Making', 'time', 'gamedev'],
  ['Time with Friends', 'session', 'friends'],
  ['Family Time', 'time', 'family'],
  ['Public Speaking', 'session', 'public-speaking'],
  ['Networking', 'session', 'networking'],
  ['Volunteering', 'time', 'volunteering'],
  ['Cooking', 'session', 'cooking'],
  ['Cleaning', 'time', 'cleaning'],
  ['Gardening', 'time', 'gardening'],
  ['Personal Finance', 'session', 'finance'],
  ['DIY & Repairs', 'session', 'diy'],
  ['Deep Work', 'time', 'deep-work'],
  ['Side Project', 'time', 'side-project'],
  ['Professional Skills', 'time', 'job-skills'],
  ['Meditation', 'time', 'meditation'],
  ['Journaling', 'session', 'journaling'],
  ['Early Night', 'session', 'sleep'],
  ['Healthy Eating', 'session', 'nutrition'],
]

/** The definition an old template-made skill should use, or null for one built from scratch. */
export function legacyDefinitionKey(name: string, mode: TrackingMode): string | null {
  const n = name.trim().toLowerCase()
  return LEGACY_TEMPLATES.find(([tn, tm]) => tn.toLowerCase() === n && tm === mode)?.[2] ?? null
}
