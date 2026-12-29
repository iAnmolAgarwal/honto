import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, runnerImport, type Plugin } from 'vite'
// index is the page for one player. It is also the front page. friends is where a visitor of the public site opens a booth.
const pages = ['index', 'friends', 'phone', 'host', 'screen', 'leaderboard']

/** Writes offline.js with the names of every file the solo page needs, for each copy. */
function offline(): Plugin {
  return {
    name: 'honto-offline',
    apply: 'build',
    async generateBundle(_options, bundle) {
      const { module: { COPIES } } = await runnerImport<typeof import('./src/solo/copies')>('./src/solo/copies.ts')
      const needed = new Set<string>()
      const add = (file: string): void => {
        const chunk = bundle[file]
        if (needed.has(file) || !chunk) return
        needed.add(file)
        if (chunk.type !== 'chunk') return
        for (const each of [...chunk.imports, ...chunk.dynamicImports, ...(chunk.viteMetadata?.importedCss ?? [])]) add(each)
      }
      for (const [file, chunk] of Object.entries(bundle)) if (chunk.type === 'chunk' && chunk.isEntry && chunk.name === 'index') add(file)
      const digests = new Map<string, string>()
      const digestOf = (file: string): string => {
        if (!digests.has(file)) digests.set(file, createHash('sha256').update(readFileSync(file === '/song.mp3' ? SONG : `public${file}`)).digest('hex'))
        return digests.get(file)!
      }
      const listOf = (copy: readonly string[]) => {
        const fixed = copy.filter((file) => file !== '/song.mp3' || HAS_SONG)
        const hash = createHash('sha256').update(readFileSync('index.html')).update([...needed].sort().join())
        for (const file of fixed) hash.update(digestOf(file))
        return { name: `honto-${hash.digest('hex').slice(0, 12)}`, files: ['/', ...[...needed].map((file) => `/${file}`), ...fixed] }
      }
      const lists = Object.fromEntries(Object.entries(COPIES).map(([name, files]) => [name, listOf(files)]))
      const source = readFileSync('src/solo/offline.js', 'utf8').replace('__LISTS__', JSON.stringify(lists))
      this.emitFile({ type: 'asset', fileName: 'offline.js', source })
    },
  }
}

/** The song's licence forbids handing the file out, so it is never in git. It lies in private/, and without it the game plays with no music. */
const SONG = 'private/S1.mp3'
const HAS_SONG = existsSync(SONG)

function song(): Plugin {
  return {
    name: 'honto-song',
    buildStart() { if (!HAS_SONG) this.warn(`${SONG} is missing, so the game has no music.`) },
    configureServer(server) {
      server.middlewares.use('/song.mp3', (_request, response, next) => { if (HAS_SONG) response.setHeader('Content-Type', 'audio/mpeg').end(readFileSync(SONG)); else next() })
    },
    generateBundle() { if (HAS_SONG) this.emitFile({ type: 'asset', fileName: 'song.mp3', source: readFileSync(SONG) }) },
  }
}

// Vite builds the pages into dist/. The server is Cloudflare's own: `npm run booth` serves both on port 8787.
// While working on a page, run `npm run booth` and `npm run dev` side by side. The page then reloads by itself and talks to the real server.
export default defineConfig({
  plugins: [offline(), song()],
  define: { __HAS_SONG__: JSON.stringify(HAS_SONG), __SERVER__: JSON.stringify(process.env.HONTO_SERVER ?? '') },
  build: { rolldownOptions: { input: pages.map((page) => `${page}.html`) } },
  server: { proxy: { '/ws': { target: 'ws://127.0.0.1:8787', ws: true } } },
})
