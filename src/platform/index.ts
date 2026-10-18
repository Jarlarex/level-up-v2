/**
 * Where the app is running. The Android app is this same build inside a native shell
 * (Capacitor; see capacitor.config.ts), which defines `window.Capacitor` before any of the app's
 * own scripts run. Browsers never have it, so they never download the native half.
 */
type CapacitorGlobal = { isNativePlatform?: () => boolean }

export const isNative: boolean =
  typeof window !== 'undefined' &&
  (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor?.isNativePlatform?.() === true

/** The Android half: Capacitor plugins, loaded on first use and only inside the app. */
export const loadNative = () => import('./native')
