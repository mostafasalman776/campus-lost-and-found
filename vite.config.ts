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
    test: {
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json-summary', 'html'],
        // Measured: the whole server and the web app's logic (API client, rules,
        // services, utils, validation schemas).
        include: [
          'server/**/*.ts',
          'src/lib/**/*.ts',
          'src/services/**/*.ts',
          'src/utils/**/*.ts',
          'src/features/*/*.ts',
          'src/features/*/services/**/*.ts',
          'src/features/*/types/**/*.ts',
        ],
        // Not measured: React components and pages (.tsx), contexts, React hooks,
        // translations and src/types. Those are checked by hand in the browser.
        thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
      },
    },
  }
})
