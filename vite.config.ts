import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const BACKGROUND = '#14100d';

export default defineConfig({
  server: { host: true },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/pwa.ts, and never inside the Android app
      includeAssets: ['favicon.svg', 'icons/apple-touch-180.png'],
      manifest: {
        name: 'Zar — DnD zar atıcı',
        short_name: 'Zar',
        description: 'DnD için 3D zar atıcı',
        lang: 'tr',
        display: 'standalone',
        start_url: '/',
        background_color: BACKGROUND,
        theme_color: BACKGROUND,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webmanifest}'],
        // The 3D bundle (three + cannon) is larger than Workbox's 2 MB default.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // Take over the open page at once, so even the first visit is ready to work offline.
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
