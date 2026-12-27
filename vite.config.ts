import { defineConfig } from 'vite'

const pages = ['phone', 'host', 'screen', 'leaderboard']

// Vite builds the pages into dist/. The server is Cloudflare's own: `npm run booth` serves both on port 8787.
// While working on a page, run `npm run booth` and `npm run dev` side by side. The page then reloads by itself and talks to the real server.
export default defineConfig({
  build: { rollupOptions: { input: pages.map((page) => `${page}.html`) } },
  server: { proxy: { '/ws': { target: 'ws://127.0.0.1:8787', ws: true } } },
})
