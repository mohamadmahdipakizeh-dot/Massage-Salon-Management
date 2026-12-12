import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),

    // PWA support (Phase 8.14a). In `npm run build` this plugin:
    //  1. generates `manifest.webmanifest` (the "install this app" description),
    //  2. generates the service worker `sw.js` with a list of files to cache
    //     (the app code only; the customer/appointment data lives in IndexedDB
    //     and is NOT touched by the service worker).
    // It is disabled by default in `npm run dev`, so development is unchanged.
    VitePWA({
      // 'prompt' = a new version is NOT applied silently. The app will show a
      // "new version ready" notice (added in part 2) and the user decides when
      // to reload, so an open form is never wiped by a surprise reload.
      registerType: 'prompt',

      // Extra static files from /public to cache with the app shell.
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],

      // The web app manifest: how the installed app looks on the phone.
      manifest: {
        name: 'MSM — مدیریت سالن ماساژ',
        short_name: 'MSM',
        description: 'مدیریت نوبت‌ها و مشتریان سالن ماساژ',
        lang: 'fa',
        dir: 'rtl',
        // 'standalone' = opens like a normal app, without the browser bar.
        display: 'standalone',
        // Same values as --color-primary and --color-bg in global.css.
        theme_color: '#1E5B3A',
        background_color: '#FAF8F3',
        // If the app is ever hosted in a sub-folder (not at the domain root),
        // these two must be changed. Revisit when the hosting is chosen.
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            // "maskable" = Android may crop it to a circle/rounded shape;
            // the lotus is drawn inside the safe zone so it is not cut off.
            src: 'icons/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },

      // Service worker settings (Workbox).
      workbox: {
        // Which built files are pre-cached. Only .woff2 fonts are listed
        // because every modern browser supports woff2; older font formats
        // that @fontsource also ships are skipped to keep the cache small.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],

        // Page navigations that are not real files (for example opening
        // /history directly) are answered with index.html, so the React
        // router can draw the right screen while offline.
        navigateFallback: 'index.html',

        // Remove caches of older app versions automatically.
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
