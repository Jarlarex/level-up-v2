export interface Avatar {
  key: string
  label: string
  emoji: string
}

export const AVATARS: Avatar[] = [
  { key: 'knight', label: 'Knight', emoji: '🛡️' },
  { key: 'mage', label: 'Mage', emoji: '🔮' },
  { key: 'ranger', label: 'Ranger', emoji: '🏹' },
  { key: 'bard', label: 'Bard', emoji: '🎻' },
  { key: 'monk', label: 'Monk', emoji: '🧘' },
  { key: 'rogue', label: 'Rogue', emoji: '🗡️' },
  { key: 'druid', label: 'Druid', emoji: '🌿' },
  { key: 'alchemist', label: 'Alchemist', emoji: '⚗️' },
  { key: 'dragon', label: 'Dragon', emoji: '🐉' },
  { key: 'fox', label: 'Fox', emoji: '🦊' },
  { key: 'owl', label: 'Owl', emoji: '🦉' },
  { key: 'robot', label: 'Robot', emoji: '🤖' },
]

export function avatarFor(key: string): Avatar {
  return AVATARS.find((a) => a.key === key) ?? AVATARS[0]!
}
