import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// BASE = "/<nom-du-depot>/" pour GitHub Pages (défini dans le workflow)
export default defineConfig({
  define: { __BUILD__: JSON.stringify(new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' })) },
  base: process.env.BASE ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // appliquée toute seule par src/pwaUpdate.ts, jamais pendant une saisie
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-icon-v2.png'],
      manifest: {
        name: 'Paddock',
        short_name: 'Paddock',
        lang: 'fr',
        display: 'standalone',
        background_color: '#0b0d14',
        theme_color: '#0b0d14',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,svg,png,woff2}'],
        // La page elle-même : toujours la version en ligne (cache seulement hors connexion)
        navigateFallback: null,
        // Calendriers sportifs : réseau d'abord, cache si hors ligne
        runtimeCaching: [
          // Objets du décor : un nom de fichier par version, donc gardés sans rien redemander
          { urlPattern: /\/assets\/.*\.mesh$/, handler: 'CacheFirst', options: { cacheName: 'decor', expiration: { maxEntries: 40 } } },
          { urlPattern: ({ request }) => request.mode === 'navigate', handler: 'NetworkFirst', options: { cacheName: 'pages', networkTimeoutSeconds: 4 } },
          // Gros catalogues (recherche) : affichés tout de suite depuis le téléphone, rafraîchis derrière
          { urlPattern: /\/data\/(medias|lego-sets|parfums-.*)\.json$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'catalogues' } },
          { urlPattern: /\/data\/.*\.json$/, handler: 'NetworkFirst', options: { cacheName: 'donnees', networkTimeoutSeconds: 4 } },
        ],
      },
    }),
  ],
})
