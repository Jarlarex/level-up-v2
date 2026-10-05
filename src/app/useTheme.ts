import { useEffect } from 'react'
import type { ThemePreference } from '../data/types'

/** Applies the theme to <html data-theme>. Dark by default; "system" follows the OS. */
export function useTheme(pref: ThemePreference = 'dark') {
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = pref === 'dark' || (pref === 'system' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [pref])
}
