import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

/**
 * The app makes no external calls and escapes everything it renders; this says so to the
 * browser. Inline styles stay allowed because Motion injects a <style> element for layout
 * animations (styles set through the CSSOM, as React does, aren't governed by CSP). A <meta>
 * policy can't carry frame-ancestors; add that as a response header once a host is chosen.
 * Production only: the dev server needs inline scripts for refresh, the built app has none.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
      injectTo: 'head-prepend',
    },
  ],
})

// Relative base + hash routing: the build works from any static host or sub-folder.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    csp(),
    react(),
    tailwindcss(),
    VitePWA({
      // Ask before swapping in a new version, so nothing reloads mid-log.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Level Up',
        short_name: 'Level Up',
        description: 'Real life is the game. Track skills, habits and quests, and level up.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#121413',
        theme_color: '#121413',
        categories: ['health', 'lifestyle', 'productivity'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // Android: Level Up appears in the share menu. The app reads ?title=&text=&url= on
        // launch and opens a pre-filled Quick Log (see src/app/useShareTarget.ts).
        share_target: {
          action: './',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        // Long-press the installed icon for these.
        shortcuts: [
          {
            name: 'Log activity',
            short_name: 'Log',
            url: './#/log',
            icons: [{ src: 'icons/shortcut-log-96.png', sizes: '96x96', type: 'image/png' }],
          },
          {
            name: 'Habits',
            short_name: 'Habits',
            url: './#/habits',
            icons: [{ src: 'icons/shortcut-habits-96.png', sizes: '96x96', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
