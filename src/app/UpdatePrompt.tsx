import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '../components/ui'

const CHECK_EVERY = 60 * 60_000

/** A quiet bar when a new version is ready; the update only applies when the user says so. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    // The browser checks for a new version on its own schedule, which can be a day; a tab left
    // open would keep the old build. Ask on every return to the app, and hourly while it stays open.
    onRegisteredSW(_url, registration) {
      if (!registration) return
      const check = () => void registration.update().catch(() => {})
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check()
      })
      setInterval(check, CHECK_EVERY)
    },
  })

  if (!needRefresh && !offlineReady) return null
  return (
    <div
      role="status"
      className="bg-raised fixed inset-x-3 bottom-[calc(6rem+var(--safe-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-group)] px-4 py-3 text-sm shadow-[0_8px_30px_rgb(0_0_0/0.35)] md:bottom-6"
    >
      <span className="flex-1">
        {needRefresh ? 'A new version is ready.' : 'Ready to work offline.'}
      </span>
      {needRefresh && (
        <Button variant="primary" className="h-8" onClick={() => void updateServiceWorker(true)}>
          Update
        </Button>
      )}
      <Button
        variant="ghost"
        className="h-8"
        onClick={() => {
          setNeedRefresh(false)
          setOfflineReady(false)
        }}
      >
        {needRefresh ? 'Later' : 'OK'}
      </Button>
    </div>
  )
}
