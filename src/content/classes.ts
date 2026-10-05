import type { ClassKey } from '../engine'

export interface ClassInfo {
  name: string
  description: string
}

/** 15 pairs, 6 single-attribute classes, the even-spread Polymath and the starting class: 23. */
export const CLASSES: Record<ClassKey, ClassInfo> = {
  adventurer: {
    name: 'Adventurer',
    description: 'Every legend starts somewhere. Train a few skills to discover your class.',
  },
  polymath: { name: 'Polymath', description: 'Strong across the board, with no single weakness.' },

  strength: { name: 'Titan', description: 'Raw power above all else.' },
  endurance: { name: 'Pathfinder', description: 'Goes further and lasts longer than anyone.' },
  intellect: { name: 'Sage', description: 'A mind that never stops learning.' },
  creativity: { name: 'Visionary', description: 'Sees what isn’t there yet, then makes it.' },
  charisma: { name: 'Envoy', description: 'Brings people together wherever they go.' },
  discipline: { name: 'Ascetic', description: 'Master of routine and self-control.' },

  'strength+endurance': { name: 'Berserker', description: 'Power that just keeps going.' },
  'strength+intellect': { name: 'Battlemage', description: 'Brains and brawn in equal measure.' },
  'strength+creativity': {
    name: 'Smith',
    description: 'Shapes the world with strong hands and a maker’s eye.',
  },
  'strength+charisma': {
    name: 'Champion',
    description: 'Strong, and the one others rally behind.',
  },
  'strength+discipline': { name: 'Warrior', description: 'Trains hard, every single day.' },
  'endurance+intellect': { name: 'Ranger', description: 'Covers ground and reads the land.' },
  'endurance+creativity': {
    name: 'Nomad',
    description: 'Wanders far and makes things along the way.',
  },
  'endurance+charisma': {
    name: 'Captain',
    description: 'Keeps the crew going through the long haul.',
  },
  'endurance+discipline': { name: 'Monk', description: 'Patient, steady and unshakeable.' },
  'intellect+creativity': {
    name: 'Artificer',
    description: 'Invents, tinkers and builds clever things.',
  },
  'intellect+charisma': { name: 'Diplomat', description: 'Wins arguments and friends alike.' },
  'intellect+discipline': {
    name: 'Scholar',
    description: 'Studies with rigour and remembers everything.',
  },
  'creativity+charisma': { name: 'Bard', description: 'Makes art and shares it with everyone.' },
  'creativity+discipline': { name: 'Artisan', description: 'Craft, practised until it’s perfect.' },
  'charisma+discipline': {
    name: 'Paladin',
    description: 'Principled, dependable, and good with people.',
  },
}
