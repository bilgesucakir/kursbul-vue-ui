/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    // The polyfill is an inline script; the CSP allows no inline scripts.
    modulePreload: { polyfill: false },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // The dev server talks to the real API (owner, 2026-12-18). KURSBUL_API=http://localhost:8080 npm run dev uses a local one.
      '/api': {
        target: process.env.KURSBUL_API ?? 'https://api.kursbul.app',
        changeOrigin: true,
        secure: true,
        // Same-origin for the API: drop the localhost Origin so its CORS check does not refuse the dev server
        configure: (proxy) => proxy.on('proxyReq', (req) => req.removeHeader('origin')),
      },
    },
  },
  // Unit tests (npm test): components in a simulated browser, never the real API.
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
})
