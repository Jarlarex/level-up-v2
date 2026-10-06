import { SparkleIcon, type Icon } from '@phosphor-icons/react'
import { ICONS } from '../content/icons'
import { DEFINITIONS } from './registry'

/**
 * Every icon a skill, habit, category or reward can use: the shared set, plus any a skill
 * definition brings with it. Built-in or your own, any skill can pick any of them.
 */
export const ICON_SET: Readonly<Record<string, Icon>> = {
  ...ICONS,
  ...Object.fromEntries(
    DEFINITIONS.flatMap((d) => (d.iconComponent ? [[d.icon, d.iconComponent]] : [])),
  ),
}

export function iconFor(key: string): Icon {
  return ICON_SET[key] ?? SparkleIcon
}
