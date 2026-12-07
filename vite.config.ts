import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  // Only VITE_ variables reach the browser; PORT is read here for the dev proxy.
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'PORT'])
  const api = `http://127.0.0.1:${env.PORT || 3001}`

  return {
    // Optional sub-path deployment, e.g. VITE_BASE_PATH=/campus/
    base: env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: { '/api': api, '/uploads': api },
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
  }
})
