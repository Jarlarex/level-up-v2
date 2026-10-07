import {
  BarbellIcon,
  CalendarCheckIcon,
  ChartBarIcon,
  GearIcon,
  HouseIcon,
  PlusIcon,
  ScrollIcon,
  StorefrontIcon,
  TrophyIcon,
  UserCircleIcon,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { exitDemo, isDemo } from '../data/demo'
import { getSettings } from '../data/repositories'
import { AchievementWatcher, MomentCard, Toasts } from '../features/celebrate/Celebrations'
import { HabitPromptCard } from '../features/habits/HabitPromptCard'
import { QuickLogHost } from '../features/log/QuickLog'
import { TimerPill } from '../features/timer/Timer'
import { useUi } from './store'
import { useAppBadge } from './useAppBadge'
import { useReminders } from './useReminders'
import { useShareTarget } from './useShareTarget'
import { useWorld } from './useWorld'

interface NavItem {
  to: string
  label: string
  icon: PhosphorIcon
  mobile: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Today', icon: HouseIcon, mobile: true },
  { to: '/skills', label: 'Skills', icon: BarbellIcon, mobile: true },
  { to: '/quests', label: 'Quests', icon: ScrollIcon, mobile: true },
  { to: '/habits', label: 'Habits', icon: CalendarCheckIcon, mobile: false },
  { to: '/insights', label: 'Insights', icon: ChartBarIcon, mobile: false },
  { to: '/character', label: 'You', icon: UserCircleIcon, mobile: true },
  { to: '/achievements', label: 'Achievements', icon: TrophyIcon, mobile: false },
  { to: '/shop', label: 'Shop', icon: StorefrontIcon, mobile: false },
  { to: '/settings', label: 'Settings', icon: GearIcon, mobile: false },
]

/** Pressing L anywhere outside a text field opens the Quick Log. */
function useLogShortcut() {
  const open = useUi((s) => s.openQuickLog)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key.toLowerCase() !== 'l' || e.metaKey || e.ctrlKey || e.altKey) return
      if (t.closest('input, textarea, select, [contenteditable], dialog[open]')) return
      e.preventDefault()
      open()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
}

/** Where the "Log" shortcut on the installed app's icon lands: Today, with Quick Log open. */
export function LogShortcut() {
  const open = useUi((s) => s.openQuickLog)
  useEffect(() => open(), [open])
  return <Navigate to="/" replace />
}

export function Shell() {
  const settings = useLiveQuery(getSettings)
  const open = useUi((s) => s.openQuickLog)
  const world = useWorld()
  useLogShortcut()
  useReminders(world)
  useAppBadge(world)
  useShareTarget(world, !!settings?.profile.onboarded)
  const { pathname } = useLocation()
  if (settings && !settings.profile.onboarded) return <Navigate to="/welcome" replace />

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[13.5rem_minmax(0,1fr)]">
      {/* A new screen opens at the top; going back returns to where you were. */}
      <ScrollRestoration />
      <aside className="sticky top-0 hidden h-dvh flex-col px-3 py-6 md:flex">
        <p className="font-num mb-8 px-3 text-2xl tracking-tight uppercase">
          Level<span className="text-faint">/</span>Up
        </p>
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-surface text-ink' : 'text-muted hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    aria-hidden
                    weight={isActive ? 'fill' : 'regular'}
                    className="size-[18px]"
                  />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          title="Log activity (L)"
          onClick={() => open()}
          className="bg-ink text-bg hover:bg-ink/85 mt-auto flex h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] text-sm font-semibold transition-[background-color,transform] active:scale-[0.97]"
        >
          <PlusIcon aria-hidden weight="bold" className="size-4" />
          Log activity
          <kbd className="text-bg/60 ml-1 font-sans text-xs">L</kbd>
        </button>
      </aside>

      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-32 md:px-8 md:pt-10 md:pb-12">
        {isDemo() && (
          <p className="bg-surface text-muted mb-5 flex items-center justify-between gap-3 rounded-[var(--radius-group)] px-4 py-2.5 text-sm">
            <span>You’re exploring demo data. Nothing is saved to your profile.</span>
            <button
              type="button"
              onClick={() =>
                void exitDemo().then(() => {
                  window.location.hash = '#/'
                  window.location.reload()
                })
              }
              className="text-ink shrink-0 font-semibold underline underline-offset-4"
            >
              Leave demo
            </button>
          </p>
        )}
        {world && (pathname === '/' || pathname === '/habits') && <HabitPromptCard world={world} />}
        <Outlet />
      </main>

      {/* Phone: four tabs and a log button at the thumb's end of the bar. */}
      <nav
        aria-label="Main"
        className="bg-bg/90 border-line fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        {NAV.filter((n) => n.mobile).map((n) => (
          <TabLink key={n.to} {...n} />
        ))}
        <button
          type="button"
          aria-label="Log activity"
          onClick={() => open()}
          className="bg-ink text-bg ml-1 flex h-11 w-14 shrink-0 items-center justify-center rounded-[14px] transition-transform active:scale-95"
        >
          <PlusIcon aria-hidden weight="bold" className="size-5" />
        </button>
      </nav>

      <TimerPill />
      <QuickLogHost />
      <Toasts />
      <MomentCard />
      <AchievementWatcher />
    </div>
  )
}

function TabLink({ to, label, icon: Icon }: NavItem) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${isActive ? 'text-ink' : 'text-faint'}`
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden weight={isActive ? 'fill' : 'regular'} className="size-[22px]" />
          {label}
        </>
      )}
    </NavLink>
  )
}
