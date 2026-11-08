import { defineConfig } from 'vite'

// Point the lab at any backend port without editing this file:
//   CHAT_LAB_BACKEND=http://localhost:8099 npm run dev
const backendUrl = process.env.CHAT_LAB_BACKEND ?? 'http://localhost:8080'

const proxy = {
  // Proxying keeps the SockJS traffic same-origin for the browser. sockjs-client
  // always sends its XHR with credentials, which the backend's CORS config does
  // not allow cross-origin (allowCredentials=false). Proxying avoids that entirely.
  '/chat': {
    target: backendUrl,
    changeOrigin: true,
    ws: true,
  },
}

export default defineConfig({
  // SockJS reaches for `global`, which does not exist in the browser.
  define: {
    global: 'globalThis',
  },
  server: {
    port: 5181,
    strictPort: true,
    proxy,
  },
  preview: {
    port: 5181,
    proxy,
  },
})
