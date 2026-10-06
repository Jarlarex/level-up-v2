import type { SkillDefinition } from '../types'
import { jobSkills, sideProject } from './career'
import { guitar } from './creative'
import { prayer, scripture } from './faith'
import { pushups, running, stretching, teamSport, walking } from './fitness'
import { gym } from './gym'
import { cleaning, cooking, diy, finance, gardening } from './life'
import { language, programming, reading } from './mind'
import { family, friends } from './social'
import { journaling, nutrition, sleep } from './wellbeing'

/**
 * Every built-in skill. Adding a skill means writing its definition and adding it here; see
 * docs/ADDING_A_SKILL.md.
 */
export const ALL_DEFINITIONS: SkillDefinition[] = [
  // Fitness
  gym,
  pushups,
  teamSport,
  running,
  walking,
  stretching,
  // Mind
  reading,
  programming,
  language,
  // Creative
  guitar,
  // Social
  friends,
  family,
  // Life
  cooking,
  cleaning,
  gardening,
  finance,
  diy,
  // Career
  sideProject,
  jobSkills,
  // Wellbeing
  nutrition,
  sleep,
  journaling,
  // Faith
  prayer,
  scripture,
]
