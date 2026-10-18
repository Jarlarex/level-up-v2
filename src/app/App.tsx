import { useLiveQuery } from 'dexie-react-hooks'
import { LazyMotion, MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { createHashRouter, RouterProvider } from 'react-router'
import { ensureCategories } from '../data/onboarding'
import { requestPersistence } from '../data/persistence'
import { getSettings } from '../data/repositories'
import { HomeScreen } from '../features/home/HomeScreen'
import { NotFound } from '../features/placeholder/Placeholder'
import { setFeedbackPrefs } from '../lib/feedback'
import { isNative } from '../platform'
import { LogShortcut, Shell } from './Shell'
import { UpdatePrompt } from './UpdatePrompt'
import { useTheme } from './useTheme'

const loadMotion = () => import('./motionFeatures').then((m) => m.default)

/** Loads a screen on demand: everything but Today is fetched the first time it's opened. */
const lazy =
  <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  () =>
    load().then((m) => ({ Component: m[name] }))

// Hash routing keeps the build working from any static host or sub-folder with no rewrites.
const router = createHashRouter([
  {
    path: 'welcome',
    lazy: lazy(() => import('../features/onboarding/Welcome'), 'Welcome'),
    // Shown for the moment the first screen's code is loading; the page background is enough.
    hydrateFallbackElement: null,
  },
  {
    element: <Shell />,
    hydrateFallbackElement: null,
    children: [
      { index: true, element: <HomeScreen /> },
      // The "Log" install shortcut: open Quick Log over Today.
      { path: 'log', element: <LogShortcut /> },
      {
        path: 'skills',
        lazy: lazy(() => import('../features/skills/SkillsScreen'), 'SkillsScreen'),
      },
      {
        path: 'skills/:id',
        lazy: lazy(() => import('../features/skills/SkillDetail'), 'SkillDetail'),
      },
      {
        path: 'quests',
        lazy: lazy(() => import('../features/quests/QuestsScreen'), 'QuestsScreen'),
      },
      {
        path: 'habits',
        lazy: lazy(() => import('../features/habits/HabitsScreen'), 'HabitsScreen'),
      },
      {
        path: 'character',
        lazy: lazy(() => import('../features/character/CharacterScreen'), 'CharacterScreen'),
      },
      {
        path: 'achievements',
        lazy: lazy(() => import('../features/character/AchievementsScreen'), 'AchievementsScreen'),
      },
      { path: 'shop', lazy: lazy(() => import('../features/shop/ShopScreen'), 'ShopScreen') },
      {
        path: 'insights',
        lazy: lazy(() => import('../features/insights/InsightsScreen'), 'InsightsScreen'),
      },
      {
        path: 'journal',
        lazy: lazy(() => import('../features/insights/JournalScreen'), 'JournalScreen'),
      },
      {
        path: 'review',
        lazy: lazy(() => import('../features/insights/ReviewScreen'), 'ReviewScreen'),
      },
      {
        path: 'review/:week',
        lazy: lazy(() => import('../features/insights/ReviewScreen'), 'ReviewScreen'),
      },
      { path: 'tree', lazy: lazy(() => import('../features/insights/TreeScreen'), 'TreeScreen') },
      {
        path: 'settings',
        lazy: lazy(() => import('../features/settings/SettingsScreen'), 'SettingsScreen'),
      },
      {
        path: 'how-xp-works',
        lazy: lazy(() => import('../features/settings/HowXpWorks'), 'HowXpWorks'),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export function App() {
  const settings = useLiveQuery(getSettings)
  useTheme(settings?.theme)
  useEffect(() => {
    void ensureCategories()
    // Everything lives on this device, so ask the browser to keep it (it may say no).
    void requestPersistence()
  }, [])
  useEffect(() => {
    if (settings) setFeedbackPrefs({ sounds: settings.sounds, haptics: settings.haptics })
  }, [settings])

  const reduced = settings?.reducedMotion
  return (
    <MotionConfig
      reducedMotion={reduced === 'on' ? 'always' : reduced === 'off' ? 'never' : 'user'}
    >
      <LazyMotion features={loadMotion} strict>
        {/* Behind the status bar, where the page scrolls under it (the Android app, iOS). */}
        <div
          aria-hidden
          className="bg-bg/90 pointer-events-none fixed inset-x-0 top-0 z-30 h-[var(--safe-top)] backdrop-blur-md"
        />
        <RouterProvider router={router} />
        {/* The Android app updates with the APK: no service worker, nothing to prompt about. */}
        {!isNative && <UpdatePrompt />}
      </LazyMotion>
    </MotionConfig>
  )
}
