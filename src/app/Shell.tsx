import {
  CalendarCheck,
  Home,
  type LucideIcon,
  Plus,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Store,
  Trophy,
} from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { Navigate, NavLink, Outlet } from 'react-router'
import { getSettings } from '../data/repositories'
import { AchievementWatcher, LevelUpOverlay, Toasts } from '../features/celebrate/Celebrations'
import { QuickLogHost } from '../features/log/QuickLog'
import { TimerPill } from '../features/timer/Timer'
import { useUi } from './store'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  mobile: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: Home, mobile: true },
  { to: '/skills', label: 'Skills', icon: Sparkles, mobile: true },
  { to: '/quests', label: 'Quests', icon: ScrollText, mobile: true },
  { to: '/habits', label: 'Habits', icon: CalendarCheck, mobile: false },
  { to: '/character', label: 'Character', icon: Shield, mobile: true },
  { to: '/achievements', label: 'Achievements', icon: Trophy, mobile: false },
  { to: '/shop', label: 'Shop', icon: Store, mobile: false },
  { to: '/settings', label: 'Settings', icon: Settings, mobile: false },
]

function LogButton({
  className = '',
  withLabel = false,
}: {
  className?: string
  withLabel?: boolean
}) {
  const open = useUi((s) => s.openQuickLog)
  return (
    <button
      type="button"
      aria-label={withLabel ? undefined : 'Log activity'}
      title="Log activity (L)"
      onClick={() => open()}
      className={`bg-accent text-accent-ink flex items-center justify-center gap-2 rounded-full font-semibold shadow-lg transition-transform active:scale-95 ${className}`}
    >
      <Plus aria-hidden className="size-6" strokeWidth={2.5} />
      {withLabel && 'Log activity'}
    </button>
  )
}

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

export function Shell() {
  const mobile = NAV.filter((n) => n.mobile)
  const settings = useLiveQuery(getSettings)
  useLogShortcut()
  if (settings && !settings.profile.onboarded) return <Navigate to="/welcome" replace />
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="border-line bg-surface sticky top-0 hidden h-dvh flex-col gap-1 border-r p-4 md:flex">
        <p className="font-display mb-6 px-3 text-xl font-bold tracking-tight">Level Up</p>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-raised text-ink' : 'text-muted hover:bg-raised hover:text-ink'
                }`
              }
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <LogButton withLabel className="mt-auto h-11 w-full !rounded-lg" />
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-28 md:px-8 md:pb-10">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="border-line bg-surface/95 fixed inset-x-0 bottom-0 grid grid-cols-5 items-center border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {mobile.slice(0, 2).map((n) => (
          <TabLink key={n.to} {...n} />
        ))}
        <div className="flex justify-center">
          <LogButton className="-mt-6 size-14" />
        </div>
        {mobile.slice(2).map((n) => (
          <TabLink key={n.to} {...n} />
        ))}
      </nav>

      <TimerPill />
      <QuickLogHost />
      <Toasts />
      <LevelUpOverlay />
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
        `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-faint'}`
      }
    >
      <Icon aria-hidden className="size-5" />
      {label}
    </NavLink>
  )
}
