import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    vue(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  // Dev only: forward /api calls to the Express backend so the app and API share
  // one origin (no CORS, and the attendance device cookie works).
  // Use with VITE_API_URL empty in .env.
  server: {
    proxy: {
      '/api': 'http://localhost:3000'
    }
  }
})
