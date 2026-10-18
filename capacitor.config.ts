import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The Android app: the same build as the web app, served from inside the APK. `npm run android`
 * builds, copies it in and assembles the APK; see README "Android app".
 */
const config: CapacitorConfig = {
  appId: 'com.jarla.levelup',
  appName: 'Level Up',
  webDir: 'dist',
  // The dark theme's page colour, so there's no white flash before the first paint.
  backgroundColor: '#121413',
  plugins: {
    SystemBars: {
      // Safe-area insets reach CSS as --safe-area-inset-*, with env() as the fallback.
      insetsHandling: 'css',
      // index.html sets viewport-fit=cover; saying so up front avoids a layout jump on launch.
      initialViewportFitValueHint: 'cover',
      // Light icons for the default dark theme; the app switches this as the theme changes.
      style: 'DARK',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_level_up',
      iconColor: '#95c27f',
    },
  },
}

export default config
