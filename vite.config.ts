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
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
  // Unit tests (npm test): components in a simulated browser, never the real API.
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
  },
})
