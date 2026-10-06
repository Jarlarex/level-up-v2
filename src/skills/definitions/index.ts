import type { SkillDefinition } from '../types'
import { professionalSkills, sideProject } from './career'
import { dancing, guitar, legoBuilding } from './creative'
import { prayer, scripture } from './faith'
import { calisthenics, running, stretching, teamSport, walking } from './fitness'
import { gym } from './gym'
import { carMechanics, cleaning, cooking, diyAndRepairs, gardening, personalFinance } from './life'
import { gaming, languageLearning, programming, reading } from './mind'
import { familyTime, timeWithFriends } from './social'
import { earlyNight, healthyEating, journaling } from './wellbeing'

/**
 * Every built-in skill. Adding a skill means writing its definition and adding it here; see
 * docs/ADDING_A_SKILL.md.
 */
export const ALL_DEFINITIONS: SkillDefinition[] = [
  // Fitness
  gym,
  calisthenics,
  teamSport,
  running,
  walking,
  stretching,
  // Mind
  reading,
  programming,
  languageLearning,
  gaming,
  // Creative
  guitar,
  dancing,
  legoBuilding,
  // Social
  timeWithFriends,
  familyTime,
  // Life
  cooking,
  cleaning,
  gardening,
  personalFinance,
  diyAndRepairs,
  carMechanics,
  // Career
  sideProject,
  professionalSkills,
  // Wellbeing
  healthyEating,
  earlyNight,
  journaling,
  // Faith
  prayer,
  scripture,
]
