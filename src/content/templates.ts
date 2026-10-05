import type { AttributeWeights, Difficulty, TrackingMode } from '../engine'
import type { IconKey } from './icons'

export type CategoryKey =
  'fitness' | 'mind' | 'creative' | 'social' | 'life' | 'career' | 'wellbeing'

export interface CategoryTemplate {
  key: CategoryKey
  name: string
  icon: IconKey
  color: string
}

export const DEFAULT_CATEGORIES: CategoryTemplate[] = [
  { key: 'fitness', name: 'Fitness', icon: 'dumbbell', color: '#f87171' },
  { key: 'mind', name: 'Mind', icon: 'brain', color: '#60a5fa' },
  { key: 'creative', name: 'Creative', icon: 'palette', color: '#c084fc' },
  { key: 'social', name: 'Social', icon: 'users', color: '#f472b6' },
  { key: 'life', name: 'Life', icon: 'home', color: '#facc15' },
  { key: 'career', name: 'Career', icon: 'briefcase', color: '#2dd4bf' },
  { key: 'wellbeing', name: 'Wellbeing', icon: 'leaf', color: '#34d399' },
]

export interface SkillTemplate {
  key: string
  name: string
  icon: IconKey
  category: CategoryKey
  mode: TrackingMode
  /** Metric unit and XP per unit; `imperial` overrides both when the user prefers it. */
  unit?: string
  xpPerUnit?: number
  imperial?: { unit: string; xpPerUnit: number }
  sessionXp?: number
  difficulty?: Difficulty
  weights: AttributeWeights
}

const t = (tpl: SkillTemplate) => tpl

export const SKILL_TEMPLATES: SkillTemplate[] = [
  // Fitness
  t({
    key: 'running',
    name: 'Running',
    icon: 'footprints',
    category: 'fitness',
    mode: 'timeAmount',
    unit: 'km',
    xpPerUnit: 20,
    imperial: { unit: 'mi', xpPerUnit: 32 },
    weights: { endurance: 1, discipline: 0.3 },
  }),
  t({
    key: 'cycling',
    name: 'Cycling',
    icon: 'bike',
    category: 'fitness',
    mode: 'timeAmount',
    unit: 'km',
    xpPerUnit: 5,
    imperial: { unit: 'mi', xpPerUnit: 8 },
    weights: { endurance: 1 },
  }),
  t({
    key: 'swimming',
    name: 'Swimming',
    icon: 'waves',
    category: 'fitness',
    mode: 'time',
    weights: { endurance: 1, strength: 0.3 },
  }),
  t({
    key: 'strength',
    name: 'Strength Training',
    icon: 'dumbbell',
    category: 'fitness',
    mode: 'time',
    difficulty: 'hard',
    weights: { strength: 1, discipline: 0.3 },
  }),
  t({
    key: 'yoga',
    name: 'Yoga',
    icon: 'flower',
    category: 'fitness',
    mode: 'time',
    weights: { endurance: 0.5, discipline: 0.5 },
  }),
  t({
    key: 'climbing',
    name: 'Climbing',
    icon: 'mountain',
    category: 'fitness',
    mode: 'time',
    difficulty: 'hard',
    weights: { strength: 0.8, endurance: 0.4 },
  }),
  t({
    key: 'walking',
    name: 'Walking',
    icon: 'footprints',
    category: 'fitness',
    mode: 'amount',
    unit: 'steps',
    xpPerUnit: 0.01,
    weights: { endurance: 0.6 },
  }),
  t({
    key: 'martial',
    name: 'Martial Arts',
    icon: 'swords',
    category: 'fitness',
    mode: 'time',
    difficulty: 'hard',
    weights: { strength: 0.6, discipline: 0.6 },
  }),
  t({
    key: 'pushups',
    name: 'Push-ups',
    icon: 'dumbbell',
    category: 'fitness',
    mode: 'amount',
    unit: 'reps',
    xpPerUnit: 1,
    weights: { strength: 1 },
  }),
  t({
    key: 'stretching',
    name: 'Stretching',
    icon: 'wind',
    category: 'fitness',
    mode: 'time',
    difficulty: 'easy',
    weights: { endurance: 0.4, discipline: 0.4 },
  }),
  t({
    key: 'team-sport',
    name: 'Team Sport',
    icon: 'users',
    category: 'fitness',
    mode: 'time',
    weights: { endurance: 0.7, charisma: 0.4 },
  }),
  // Mind
  t({
    key: 'reading',
    name: 'Reading',
    icon: 'book',
    category: 'mind',
    mode: 'amount',
    unit: 'pages',
    xpPerUnit: 3,
    weights: { intellect: 1 },
  }),
  t({
    key: 'language',
    name: 'Language Learning',
    icon: 'languages',
    category: 'mind',
    mode: 'time',
    weights: { intellect: 0.8, charisma: 0.3 },
  }),
  t({
    key: 'programming',
    name: 'Programming',
    icon: 'code',
    category: 'mind',
    mode: 'time',
    weights: { intellect: 1, creativity: 0.3 },
  }),
  t({
    key: 'studying',
    name: 'Studying',
    icon: 'cap',
    category: 'mind',
    mode: 'time',
    weights: { intellect: 1, discipline: 0.3 },
  }),
  t({
    key: 'chess',
    name: 'Chess',
    icon: 'brain',
    category: 'mind',
    mode: 'session',
    sessionXp: 40,
    weights: { intellect: 1 },
  }),
  t({
    key: 'math',
    name: 'Mathematics',
    icon: 'brain',
    category: 'mind',
    mode: 'time',
    difficulty: 'hard',
    weights: { intellect: 1 },
  }),
  t({
    key: 'courses',
    name: 'Online Course',
    icon: 'cap',
    category: 'mind',
    mode: 'session',
    weights: { intellect: 0.8, discipline: 0.3 },
  }),
  // Creative
  t({
    key: 'guitar',
    name: 'Guitar',
    icon: 'guitar',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 1, discipline: 0.2 },
  }),
  t({
    key: 'piano',
    name: 'Piano',
    icon: 'piano',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 1, discipline: 0.2 },
  }),
  t({
    key: 'singing',
    name: 'Singing',
    icon: 'mic',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 0.8, charisma: 0.4 },
  }),
  t({
    key: 'drawing',
    name: 'Drawing',
    icon: 'brush',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 1 },
  }),
  t({
    key: 'painting',
    name: 'Painting',
    icon: 'palette',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 1 },
  }),
  t({
    key: 'writing',
    name: 'Writing',
    icon: 'pen',
    category: 'creative',
    mode: 'amount',
    unit: 'words',
    xpPerUnit: 0.1,
    weights: { creativity: 0.8, intellect: 0.4 },
  }),
  t({
    key: 'photography',
    name: 'Photography',
    icon: 'camera',
    category: 'creative',
    mode: 'session',
    weights: { creativity: 1 },
  }),
  t({
    key: 'woodwork',
    name: 'Woodworking',
    icon: 'hammer',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 0.7, strength: 0.3 },
  }),
  t({
    key: 'gamedev',
    name: 'Game Making',
    icon: 'gamepad',
    category: 'creative',
    mode: 'time',
    weights: { creativity: 0.8, intellect: 0.5 },
  }),
  // Social
  t({
    key: 'friends',
    name: 'Time with Friends',
    icon: 'users',
    category: 'social',
    mode: 'session',
    difficulty: 'easy',
    weights: { charisma: 1 },
  }),
  t({
    key: 'family',
    name: 'Family Time',
    icon: 'heart',
    category: 'social',
    mode: 'time',
    difficulty: 'easy',
    weights: { charisma: 0.8 },
  }),
  t({
    key: 'public-speaking',
    name: 'Public Speaking',
    icon: 'mic',
    category: 'social',
    mode: 'session',
    sessionXp: 80,
    difficulty: 'hard',
    weights: { charisma: 1, discipline: 0.3 },
  }),
  t({
    key: 'networking',
    name: 'Networking',
    icon: 'users',
    category: 'social',
    mode: 'session',
    weights: { charisma: 1 },
  }),
  t({
    key: 'volunteering',
    name: 'Volunteering',
    icon: 'heart',
    category: 'social',
    mode: 'time',
    weights: { charisma: 0.7, discipline: 0.4 },
  }),
  // Life
  t({
    key: 'cooking',
    name: 'Cooking',
    icon: 'chef',
    category: 'life',
    mode: 'session',
    weights: { creativity: 0.5, discipline: 0.5 },
  }),
  t({
    key: 'cleaning',
    name: 'Cleaning',
    icon: 'home',
    category: 'life',
    mode: 'time',
    difficulty: 'easy',
    weights: { discipline: 1 },
  }),
  t({
    key: 'gardening',
    name: 'Gardening',
    icon: 'leaf',
    category: 'life',
    mode: 'time',
    weights: { endurance: 0.4, discipline: 0.5 },
  }),
  t({
    key: 'finance',
    name: 'Personal Finance',
    icon: 'piggy',
    category: 'life',
    mode: 'session',
    weights: { intellect: 0.6, discipline: 0.6 },
  }),
  t({
    key: 'diy',
    name: 'DIY & Repairs',
    icon: 'hammer',
    category: 'life',
    mode: 'session',
    weights: { strength: 0.4, intellect: 0.4 },
  }),
  // Career
  t({
    key: 'deep-work',
    name: 'Deep Work',
    icon: 'zap',
    category: 'career',
    mode: 'time',
    weights: { intellect: 0.7, discipline: 0.7 },
  }),
  t({
    key: 'side-project',
    name: 'Side Project',
    icon: 'briefcase',
    category: 'career',
    mode: 'time',
    weights: { creativity: 0.6, discipline: 0.6 },
  }),
  t({
    key: 'job-skills',
    name: 'Professional Skills',
    icon: 'cap',
    category: 'career',
    mode: 'time',
    weights: { intellect: 0.8, discipline: 0.4 },
  }),
  // Wellbeing
  t({
    key: 'meditation',
    name: 'Meditation',
    icon: 'sun',
    category: 'wellbeing',
    mode: 'time',
    weights: { discipline: 1 },
  }),
  t({
    key: 'journaling',
    name: 'Journaling',
    icon: 'pen',
    category: 'wellbeing',
    mode: 'session',
    sessionXp: 30,
    weights: { discipline: 0.6, creativity: 0.4 },
  }),
  t({
    key: 'sleep',
    name: 'Early Night',
    icon: 'sun',
    category: 'wellbeing',
    mode: 'session',
    sessionXp: 30,
    difficulty: 'easy',
    weights: { discipline: 0.8, endurance: 0.3 },
  }),
  t({
    key: 'nutrition',
    name: 'Healthy Eating',
    icon: 'apple',
    category: 'wellbeing',
    mode: 'session',
    sessionXp: 30,
    weights: { discipline: 0.8, endurance: 0.3 },
  }),
]
