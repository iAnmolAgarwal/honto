import { afterEach, expect, it, vi } from 'vitest'

/** What the booth's big screen asks for when it makes every scene, all at once and before anybody plays. The page for one player is in requests.test.ts. */
const INK_PICTURES = [
  'alone', 'alone-same', 'comeback', 'end', 'fallen', 'fallen-truth', 'giant', 'last-fall', 'last-fall-lie', 'last-fall-truth', 'last-safe', 'last-safe-lie', 'last-safe-truth',
  'leap', 'leap-left', 'lobby', 'next', 'pick', 'platform', 'ready', 'ready-late', 'reset', 'safe', 'safe-truth', 'win',
  ...['alone', 'alone-same', 'fallen', 'fallen-truth', 'last-fall', 'last-fall-lie', 'last-fall-truth', 'last-safe', 'last-safe-lie', 'last-safe-truth', 'ready', 'ready-late', 'safe', 'safe-truth'].map((name) => `left/${name}`),
].map((name) => `/pictures/${name}.webp`).sort()
const INK_FILMS = ['', 'left/'].flatMap((side) => ['fall.part', 'fall-lie.mp4', 'fall-truth.mp4', 'safe.mp4', 'safe-lie.mp4', 'safe-truth.mp4'].map((name) => `/films/${side}${name}`)).sort()

/** Just enough of a page to make the scenes, and to write down every file they ask for. */
class Node_ {
  src = ''
  hidden = false
  style = { cssText: '', setProperty: () => {} }
  dataset: Record<string, string> = {}
  classList = { add: () => {}, remove: () => {}, toggle: () => {} }
  append(): void {}
  addEventListener(): void {}
  getContext(): null { return null }
  querySelectorAll(): [] { return [] }
}

async function asked(address: string): Promise<{ pictures: readonly string[]; films: readonly string[] }> {
  const pictures = new Set<string>()
  const films = new Set<string>()
  vi.resetModules()
  vi.stubGlobal('location', new URL(address))
  vi.stubGlobal('screen', { width: 1920, height: 1080 })
  vi.stubGlobal('innerWidth', 1920)
  vi.stubGlobal('devicePixelRatio', 1)
  // A big screen may be one that people touch. It gets the large films all the same.
  vi.stubGlobal('matchMedia', (what: string) => ({ matches: what.includes('coarse') }))
  vi.stubGlobal('document', { createElement: () => new Node_(), addEventListener: () => {} })
  vi.stubGlobal('Image', class extends Node_ { constructor() { super(); Object.defineProperty(this, 'src', { set: (url: string) => pictures.add(url) }) } })
  vi.stubGlobal('fetch', (url: string) => { films.add(url); return Promise.resolve(new Response('film')) })
  const { SCENES } = await import('./scenes')
  for (const make of Object.values(SCENES)) make()
  return { pictures: [...pictures].sort(), films: [...films].sort() }
}
afterEach(() => { vi.unstubAllGlobals() })

it.each(['', '?booth=main', '?world=ink', '?world=nowhere', '?world=toString'])('black ink asks for exactly its pictures and films, on both sides (%s)', async (search) => {
  expect(await asked(`http://x/${search}`)).toEqual({ pictures: INK_PICTURES, films: INK_FILMS })
})

it.each(['lantern', 'storm'] as const)('%s asks only for its own drawings, for every one of them, and for no film', async (world) => {
  const { pictures, films } = await asked(`http://x/?world=${world}`)
  const { picturesOf, pictureUrl } = await import('../shared/pictures')
  expect(films).toEqual([])
  // The painted title is on the page around the scenes. The hood is only for a browser that can draw the opening, and this one can't.
  expect(pictures).toEqual([...new Set(picturesOf(world).filter((name) => name !== 'title' && name !== 'hood').map((name) => pictureUrl(name, world)))].sort())
})
