import type { SkillDefinition } from '../types'
import { deepWork, jobSkills, sideProject } from './career'
import { chess, courses, language, math, programming, reading, studying } from './mind'
import {
  drawing,
  gamedev,
  guitar,
  painting,
  photography,
  piano,
  singing,
  woodwork,
  writing,
} from './creative'
import { prayer, scripture } from './faith'
import {
  climbing,
  cycling,
  martial,
  pushups,
  running,
  strength,
  stretching,
  swimming,
  teamSport,
  walking,
  yoga,
} from './fitness'
import { gym } from './gym'
import { cooking, cleaning, diy, finance, gardening } from './life'
import { family, friends, networking, publicSpeaking, volunteering } from './social'
import { journaling, meditation, nutrition, sleep } from './wellbeing'

/**
 * Every built-in skill. Adding a skill means writing its definition and adding it here; see
 * docs/ADDING_A_SKILL.md.
 */
export const ALL_DEFINITIONS: SkillDefinition[] = [
  // Fitness
  gym,
  running,
  cycling,
  swimming,
  strength,
  yoga,
  climbing,
  walking,
  martial,
  pushups,
  stretching,
  teamSport,
  // Mind
  reading,
  language,
  programming,
  studying,
  chess,
  math,
  courses,
  // Creative
  guitar,
  piano,
  singing,
  drawing,
  painting,
  writing,
  photography,
  woodwork,
  gamedev,
  // Social
  friends,
  family,
  publicSpeaking,
  networking,
  volunteering,
  // Life
  cooking,
  cleaning,
  gardening,
  finance,
  diy,
  // Career
  deepWork,
  sideProject,
  jobSkills,
  // Wellbeing
  meditation,
  journaling,
  sleep,
  nutrition,
  // Faith
  prayer,
  scripture,
]
