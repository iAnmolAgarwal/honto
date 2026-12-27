import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { PICTURES, pictureUrl } from './src/shared/pictures.ts'

// index is the page for one player. It is also the front page.
const pages = ['index', 'phone', 'host', 'screen', 'leaderboard']

/** Writes offline.js with the names of every file the solo page needs. */
function offline(): Plugin {
  return {
    name: 'honto-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const needed = new Set<string>()
      const add = (file: string): void => {
        const chunk = bundle[file]
        if (needed.has(file) || !chunk) return
        needed.add(file)
        if (chunk.type !== 'chunk') return
        for (const each of [...chunk.imports, ...(chunk.viteMetadata?.importedCss ?? [])]) add(each)
      }
      for (const [file, chunk] of Object.entries(bundle)) if (chunk.type === 'chunk' && chunk.isEntry && chunk.name === 'index') add(file)
      const fixed = [...PICTURES.map(pictureUrl), ...['reggae-one', 'encode-sans-condensed-600', 'encode-sans-condensed-800'].map((font) => `/fonts/${font}.woff2`)]
      const hash = createHash('sha256').update(readFileSync('index.html')).update([...needed].sort().join())
      for (const file of fixed) hash.update(readFileSync(`public${file}`))
      const source = readFileSync('src/solo/offline.js', 'utf8')
        .replace('__NAME__', `honto-${hash.digest('hex').slice(0, 12)}`)
        .replace('__FILES__', JSON.stringify(['/', ...[...needed].map((file) => `/${file}`), ...fixed]))
      this.emitFile({ type: 'asset', fileName: 'offline.js', source })
    },
  }
}

// Vite builds the pages into dist/. The server is Cloudflare's own: `npm run booth` serves both on port 8787.
// While working on a page, run `npm run booth` and `npm run dev` side by side. The page then reloads by itself and talks to the real server.
export default defineConfig({
  plugins: [offline()],
  build: { rolldownOptions: { input: pages.map((page) => `${page}.html`) } },
  server: { proxy: { '/ws': { target: 'ws://127.0.0.1:8787', ws: true } } },
})
