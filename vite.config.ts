import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const MONTH = 60 * 60 * 24 * 30;

export default defineConfig({
  // Rutas relativas: funciona igual en la raíz de un dominio o en GitHub Pages (/pokedex/).
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon-48.png'],
      manifest: {
        name: 'Pokéctually',
        short_name: 'Pokéctually',
        description: 'A complete Pokédex with a battle damage calculator. No ads, no paywalls.',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#121216',
        theme_color: '#e3350d',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,json,svg}', '**/*-latin-*wght-normal-*.woff2', '**/*-latin-ext-*wght-normal-*.woff2'],
        runtimeCaching: [
          {
            // Datos de PokeAPI: se guardan para uso offline.
            urlPattern: /^https:\/\/pokeapi\.co\/api\/v2\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pokeapi',
              expiration: { maxEntries: 5000, maxAgeSeconds: MONTH * 3 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Imágenes y gritos (repos de PokeAPI en GitHub).
            urlPattern: /^https:\/\/raw\.githubusercontent\.com\/PokeAPI\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pokeapi-media',
              expiration: { maxEntries: 6000, maxAgeSeconds: MONTH * 12 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
