import { useLiveQuery } from 'dexie-react-hooks'
import { MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { ensureCategories } from '../data/onboarding'
import { getSettings } from '../data/repositories'
import { HomeScreen } from '../features/home/HomeScreen'
import { Welcome } from '../features/onboarding/Welcome'
import { NotFound, Placeholder } from '../features/placeholder/Placeholder'
import { SkillDetail } from '../features/skills/SkillDetail'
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
      { path: 'quests', element: <Placeholder title="Quests" phase={3} /> },
      { path: 'habits', element: <Placeholder title="Habits" phase={3} /> },
      { path: 'character', element: <Placeholder title="Character" phase={4} /> },
      { path: 'settings', element: <Placeholder title="Settings" phase={6} /> },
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

  const reduced = settings?.reducedMotion
  return (
    <MotionConfig
      reducedMotion={reduced === 'on' ? 'always' : reduced === 'off' ? 'never' : 'user'}
    >
      <RouterProvider router={router} />
    </MotionConfig>
  )
}
