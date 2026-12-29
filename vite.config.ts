import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { picturesOf, pictureUrl } from './src/shared/pictures.ts'
import { WORLDS, type WorldName } from './src/shared/world.ts'

// index is the page for one player. It is also the front page. friends is where a visitor of the public site opens a booth.
const pages = ['index', 'friends', 'phone', 'host', 'screen', 'leaderboard']

const inFolder = (folder: string): readonly string[] => readdirSync(`public/${folder}`, { withFileTypes: true })
  .flatMap((entry) => entry.isDirectory() ? inFolder(`${folder}/${entry.name}`) : [`/${folder}/${entry.name}`])

/** Everything in public/ that the solo page needs in one world. Nobody fetches the drawings or films of a world they aren't in. */
const filesOf = (world: WorldName): readonly string[] => [
  ...new Set(picturesOf(world).map((name) => pictureUrl(name, world))),
  ...(WORLDS[world].films ? inFolder('films') : []),
  ...(world === 'ink' ? inFolder('alive') : []),
  ...(WORLDS[world].opening === 'film' ? inFolder('opening') : SHARED_BY_SHOTS),
  ...inFolder('sounds'), ...['reggae-one', 'encode-sans-condensed-600', 'encode-sans-condensed-800'].map((font) => `/fonts/${font}.woff2`),
]
/** What the shots of an opening take from the film: the title in strokes, and the stones. */
const SHARED_BY_SHOTS = ['/opening/title.png', '/opening/rocks.webp']

/** Writes offline.js with the names of every file the solo page needs, for each world. */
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
        for (const each of [...chunk.imports, ...chunk.dynamicImports, ...(chunk.viteMetadata?.importedCss ?? [])]) add(each)
      }
      for (const [file, chunk] of Object.entries(bundle)) if (chunk.type === 'chunk' && chunk.isEntry && chunk.name === 'index') add(file)
      const listOf = (world: WorldName) => {
        const fixed = [...filesOf(world)]
        const hash = createHash('sha256').update(readFileSync('index.html')).update([...needed].sort().join())
        for (const file of fixed) hash.update(readFileSync(`public${file}`))
        if (HAS_SONG) { fixed.push('/song.mp3'); hash.update(readFileSync(SONG)) }
        return { name: `honto-${hash.digest('hex').slice(0, 12)}`, files: ['/', ...[...needed].map((file) => `/${file}`), ...fixed] }
      }
      const lists = Object.fromEntries((Object.keys(WORLDS) as WorldName[]).map((world) => [world, listOf(world)]))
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
