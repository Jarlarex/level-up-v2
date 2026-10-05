import {
  BirdIcon,
  CatIcon,
  FireIcon,
  FlaskIcon,
  FlowerLotusIcon,
  LeafIcon,
  MagicWandIcon,
  MusicNotesIcon,
  RobotIcon,
  ShieldIcon,
  SwordIcon,
  TargetIcon,
  type Icon,
} from '@phosphor-icons/react'

export interface Avatar {
  key: string
  label: string
  icon: Icon
  /** Avatar crest colour, from the same muted palette as skills. */
  color: string
}

export const AVATARS: Avatar[] = [
  { key: 'knight', label: 'Knight', icon: ShieldIcon, color: '#7f8ea3' },
  { key: 'mage', label: 'Mage', icon: MagicWandIcon, color: '#9a74a6' },
  { key: 'ranger', label: 'Ranger', icon: TargetIcon, color: '#7d9b6a' },
  { key: 'bard', label: 'Bard', icon: MusicNotesIcon, color: '#c4677c' },
  { key: 'monk', label: 'Monk', icon: FlowerLotusIcon, color: '#c49a45' },
  { key: 'rogue', label: 'Rogue', icon: SwordIcon, color: '#5b8db3' },
  { key: 'druid', label: 'Druid', icon: LeafIcon, color: '#a2a85a' },
  { key: 'alchemist', label: 'Alchemist', icon: FlaskIcon, color: '#4c9a90' },
  { key: 'dragon', label: 'Dragon', icon: FireIcon, color: '#b0613f' },
  { key: 'fox', label: 'Fox', icon: CatIcon, color: '#c27a5a' },
  { key: 'owl', label: 'Owl', icon: BirdIcon, color: '#8a7f6a' },
  { key: 'robot', label: 'Robot', icon: RobotIcon, color: '#6f8a96' },
]

export function avatarFor(key: string): Avatar {
  return AVATARS.find((a) => a.key === key) ?? AVATARS[0]!
}
