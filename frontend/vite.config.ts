import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

// Dev-server ports are overridable so this app can run next to another project
// that already owns 5173/8080. Defaults keep the documented behaviour.
const devPort = Number(process.env.VITE_PORT ?? 5173)
const proxyTarget = process.env.VITE_PROXY_TARGET ?? 'http://localhost:8080'
const devOrigin = process.env.VITE_DEV_ORIGIN ?? `http://localhost:${devPort}`

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    // sockjs-client references Node's `global`; browsers only have `globalThis`.
    global: 'globalThis',
  },
  optimizeDeps: {
    // Vite optimizes dependencies separately, so the define has to be mirrored
    // here for the dev prebundle as well as the production build.
    rolldownOptions: {
      transform: {
        define: {
          global: 'globalThis',
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: devPort,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
        // The backend allowlist uses the dev origin, so normalize the Origin
        // when the dev server is opened through 127.0.0.1 or another hostname.
        headers: { Origin: devOrigin },
      },
      '/chat': {
        target: proxyTarget,
        changeOrigin: true,
        ws: true,
        headers: { Origin: devOrigin },
      },
      // GitHub OAuth: the browser navigates here, so the backend can start the flow.
      '/oauth2': {
        target: proxyTarget,
        changeOrigin: true,
        headers: { Origin: devOrigin },
      },
      '/login': {
        target: proxyTarget,
        changeOrigin: true,
        headers: { Origin: devOrigin },
      },
    },
  },
  preview: {
    port: 4173,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
})
