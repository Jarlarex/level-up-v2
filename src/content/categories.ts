import type { IconKey } from './icons'

export type CategoryKey =
  'fitness' | 'mind' | 'creative' | 'social' | 'life' | 'career' | 'wellbeing' | 'faith'

export interface CategoryTemplate {
  key: CategoryKey
  name: string
  icon: IconKey
  color: string
}

/** Default categories. Ids are derived from the key, so never rename a key. */
export const DEFAULT_CATEGORIES: CategoryTemplate[] = [
  { key: 'fitness', name: 'Fitness', icon: 'dumbbell', color: '#b0613f' },
  { key: 'mind', name: 'Mind', icon: 'brain', color: '#5b8db3' },
  { key: 'creative', name: 'Creative', icon: 'palette', color: '#9a74a6' },
  { key: 'social', name: 'Social', icon: 'users', color: '#c4677c' },
  { key: 'life', name: 'Life', icon: 'home', color: '#c49a45' },
  { key: 'career', name: 'Career', icon: 'briefcase', color: '#4c9a90' },
  { key: 'wellbeing', name: 'Wellbeing', icon: 'leaf', color: '#7d9b6a' },
  { key: 'faith', name: 'Faith', icon: 'church', color: '#7f8ea3' },
]
