import { useLiveQuery } from 'dexie-react-hooks'
import { createHashRouter, RouterProvider } from 'react-router'
import { getSettings } from '../data/repositories'
import { HomeScreen } from '../features/home/HomeScreen'
import { NotFound, Placeholder } from '../features/placeholder/Placeholder'
import { Shell } from './Shell'
import { useTheme } from './useTheme'

// Hash routing keeps the build working from any static host or sub-folder with no rewrites.
const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { index: true, element: <HomeScreen /> },
      { path: 'skills', element: <Placeholder title="Skills" phase={2} /> },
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
  return <RouterProvider router={router} />
}
