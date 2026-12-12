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
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Mon Calendrier',
        short_name: 'Calendrier',
        lang: 'fr',
        display: 'standalone',
        background_color: '#111114',
        theme_color: '#111114',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        // Calendriers sportifs : réseau d'abord, cache si hors ligne
        runtimeCaching: [{ urlPattern: /\/data\/.*\.json$/, handler: 'NetworkFirst' }],
      },
    }),
  ],
})
