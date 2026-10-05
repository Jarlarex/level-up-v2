import { useLiveQuery } from 'dexie-react-hooks'
import { MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { ensureCategories } from '../data/onboarding'
import { getSettings } from '../data/repositories'
import { setFeedbackPrefs } from '../lib/feedback'
import { AchievementsScreen } from '../features/character/AchievementsScreen'
import { CharacterScreen } from '../features/character/CharacterScreen'
import { HabitsScreen } from '../features/habits/HabitsScreen'
import { HomeScreen } from '../features/home/HomeScreen'
import { InsightsScreen } from '../features/insights/InsightsScreen'
import { JournalScreen } from '../features/insights/JournalScreen'
import { ReviewScreen } from '../features/insights/ReviewScreen'
import { TreeScreen } from '../features/insights/TreeScreen'
import { Welcome } from '../features/onboarding/Welcome'
import { NotFound } from '../features/placeholder/Placeholder'
import { QuestsScreen } from '../features/quests/QuestsScreen'
import { SkillDetail } from '../features/skills/SkillDetail'
import { HowXpWorks } from '../features/settings/HowXpWorks'
import { SettingsScreen } from '../features/settings/SettingsScreen'
import { ShopScreen } from '../features/shop/ShopScreen'
import { SkillsScreen } from '../features/skills/SkillsScreen'
import { Shell } from './Shell'
import { useTheme } from './useTheme'

// Hash routing keeps the build working from any static host or sub-folder with no rewrites.
const router = createHashRouter([
  { path: 'welcome', element: <Welcome /> },
  {
    element: <Shell />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'skills', element: <SkillsScreen /> },
      { path: 'skills/:id', element: <SkillDetail /> },
      { path: 'quests', element: <QuestsScreen /> },
      { path: 'habits', element: <HabitsScreen /> },
      { path: 'character', element: <CharacterScreen /> },
      { path: 'achievements', element: <AchievementsScreen /> },
      { path: 'shop', element: <ShopScreen /> },
      { path: 'insights', element: <InsightsScreen /> },
      { path: 'journal', element: <JournalScreen /> },
      { path: 'review', element: <ReviewScreen /> },
      { path: 'review/:week', element: <ReviewScreen /> },
      { path: 'tree', element: <TreeScreen /> },
      { path: 'settings', element: <SettingsScreen /> },
      { path: 'how-xp-works', element: <HowXpWorks /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export function App() {
  const settings = useLiveQuery(getSettings)
  useTheme(settings?.theme)
  useEffect(() => {
    void ensureCategories()
  }, [])
  useEffect(() => {
    if (settings) setFeedbackPrefs({ sounds: settings.sounds, haptics: settings.haptics })
  }, [settings])

  const reduced = settings?.reducedMotion
  return (
    <MotionConfig
      reducedMotion={reduced === 'on' ? 'always' : reduced === 'off' ? 'never' : 'user'}
    >
      <RouterProvider router={router} />
    </MotionConfig>
  )
}
