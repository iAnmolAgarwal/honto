import { existsSync, statSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * Which file a page asks for, and when, must never tell which tower falls, whether the spirit lies or where it looks.
 * So the page itself is played here in a pretend browser without a graphics chip, on a line that carries the real files at a chosen speed. Then the coin changes, and every request has to stay the same.
 */
type Asked = readonly [ms: number, url: string]
interface Visit { readonly asked: Asked[]; /** When a file was complete. */ readonly came: Map<string, number>; /** When the opening was skipped. */ skipped: number; /** A drawn leap lay under a film. */ covered: boolean; readonly moments: (readonly [ms: number, what: string])[]; readonly scenes: Set<string>; chosen: number }
interface Line { readonly mbit: number; readonly phone?: boolean; readonly search?: string; /** Every film arrives, but the browser won't open it. */ readonly refuses?: boolean; readonly missing?: string; /** How long the player looks at the open towers. */ readonly thinks?: number; readonly takes?: 'ArrowLeft' | 'ArrowRight' }

const sizeOf = (url: string): number => (existsSync(`public${url}`) ? statSync(`public${url}`).size : 1_400_000)

class Element_ {
  parentElement: Element_ | null = null
  children: Element_[] = []
  readonly style: Record<string, unknown> = { setProperty() {}, removeProperty() {} }
  readonly dataset: Record<string, string> = {}
  textContent = ''
  className = ''
  hidden = false
  disabled = false
  inert = false
  open = false
  width = 0
  height = 0
  private readonly heard: [string, (event: object) => void][] = []
  constructor(readonly tag = 'div') {}
  get classList() {
    const names = () => new Set(this.className.split(' ').filter(Boolean))
    const set = (change: (all: Set<string>) => void) => { const all = names(); change(all); this.className = [...all].join(' ') }
    return {
      add: (...some: string[]) => set((all) => { for (const each of some) all.add(each) }), remove: (...some: string[]) => set((all) => { for (const each of some) all.delete(each) }),
      toggle: (name: string, on = !names().has(name)) => set((all) => { if (on) all.add(name); else all.delete(name) }), contains: (name: string) => names().has(name),
    }
  }
  get firstElementChild(): Element_ | null { return this.children[0] ?? null }
  get isConnected(): boolean { return true }
  get clientWidth(): number { return 100 }
  private take(some: readonly (Element_ | string)[]): Element_[] {
    return some.flatMap((each) => { if (!(each instanceof Element_)) { this.textContent += each; return [] } each.remove(); each.parentElement = this; return [each] })
  }
  append(...some: (Element_ | string)[]): void { this.children.push(...this.take(some)) }
  prepend(...some: (Element_ | string)[]): void { this.children.unshift(...this.take(some)) }
  after(): void {}
  replaceChildren(...some: (Element_ | string)[]): void { for (const each of [...this.children]) each.remove(); this.append(...some) }
  replaceWith(other: Element_): void { const at = this.parentElement; this.remove(); at?.append(other) }
  remove(): void { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((each) => each !== this); this.parentElement = null }
  private *all(): Generator<Element_> { for (const each of this.children) { yield each; yield* each.all() } }
  querySelectorAll(what: string): Element_[] { return [...this.all()].filter((each) => (what.startsWith('.') ? each.classList.contains(what.slice(1)) : each.tag === what)) }
  querySelector(what: string): Element_ | null { return this.querySelectorAll(what)[0] ?? null }
  setAttribute(): void {}
  removeAttribute(): void {}
  addEventListener(what: string, tell: (event: object) => void): void { this.heard.push([what, tell]) }
  removeEventListener(what: string, tell: unknown): void { const at = this.heard.findIndex((each) => each[0] === what && each[1] === tell); if (at >= 0) this.heard.splice(at, 1) }
  tell(what: string): void { for (const [each, tell] of [...this.heard]) if (each === what) tell({ target: this, stopPropagation() {}, preventDefault() {} }) }
  getBoundingClientRect() { return { left: 0, right: 100, top: 0, bottom: 100, x: 0, y: 0, width: 100, height: 100 } }
  getContext(): null { return null }
  focus(): void {}
  showModal(): void {}
  close(): void {}
}

// Drawn as SVG, and it loads nothing.
vi.mock('../shared/bubble', () => ({ claim: () => null }))

/** Pictures and films tell when they have arrived. */
class Media extends Element_ {
  static refuses = false
  static direct: (url: string) => Promise<unknown> = () => Promise.resolve()
  naturalWidth = 0
  complete = true
  currentTime = 0
  paused = true
  ended = false
  seeking = false
  private address = ''
  get src(): string { return this.address }
  set src(url: string) {
    this.address = url
    this.complete = false
    void (url.startsWith('blob:') ? Promise.resolve() : Media.direct(url)).then(() => {
      this.complete = true
      if (this.tag === 'video' && Media.refuses) return
      this.naturalWidth = 1920
      this.tell(this.tag === 'video' ? 'loadeddata' : 'load')
    })
  }
  async decode(): Promise<void> { while (!this.complete) await new Promise((resolve) => { setTimeout(resolve, 5) }); if (!this.naturalWidth) throw new Error('nothing to unpack') }
  play(): Promise<void> { if (Media.refuses) return Promise.reject(new DOMException('no', 'NotAllowedError')); this.paused = false; return Promise.resolve() }
  pause(): void { this.paused = true }
  load(): void {}
}

/** A file as heavy as the real one, without its bytes. A part of a film says which other film it belongs to. */
class Packed {
  readonly size: number
  private readonly url: string
  constructor(parts: readonly { readonly length?: number; readonly size?: number; readonly url?: string }[] = []) {
    this.size = parts.reduce((sum, { length, size }) => sum + (length ?? size ?? 0), 0)
    this.url = parts[0]?.url ?? ''
  }
  slice(): Packed { return this }
  arrayBuffer(): Promise<ArrayBuffer> { return Promise.resolve(new Uint32Array([sizeOf(this.url.replace('fall.part', 'safe.mp4'))]).buffer) }
}

/** One player presses PLAY a second after the title, takes LEFT two and a half seconds after the spirit has spoken, and watches to the end of round one. */
async function visit(seed: number, { mbit, phone = false, search = '', refuses = false, missing, thinks = 2500, takes = 'ArrowLeft' }: Line, skips = false): Promise<Visit> {
  vi.useFakeTimers({ now: 1_000_000 })
  vi.resetModules()
  const it: Visit = { asked: [], came: new Map(), skipped: 0, covered: false, moments: [], scenes: new Set(), chosen: 0 }
  const now = () => Math.round(performance.now() - began)
  const began = performance.now()
  let random = seed * 7919 + 1
  /** Everybody who waits for bytes gets the same share of the line, 40 KB at a time. What is called off leaves it at once. */
  const waiting: { left: number; readonly done: () => void }[] = []
  const serve = () => {
    const next = waiting.shift()
    if (!next) { serving = false; return }
    const piece = Math.min(next.left, 40_000)
    setTimeout(() => {
      next.left -= piece
      if (next.left > 0) waiting.push(next); else if (next.left === 0) next.done()
      serve()
    }, (piece * 8) / (mbit * 1000))
  }
  let serving = false
  const carry = (bytes: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    const job = { left: bytes, done: resolve }
    waiting.push(job)
    signal?.addEventListener('abort', () => { const at = waiting.indexOf(job); if (at >= 0) waiting.splice(at, 1); job.left = -1; reject(signal.reason) })
    if (!serving) { serving = true; serve() }
  })
  const come = (url: string) => { it.asked.push([now(), url]); return carry(sizeOf(url)) }
  /** A large file comes in pieces, and the page may count them. */
  const read = (url: string, signal: AbortSignal) => {
    let left = sizeOf(url)
    return { read: async () => {
      if (left === 0) { it.came.set(url, now()); return { done: true } }
      const length = Math.min(left, 80_000)
      left -= length
      await carry(length, signal)
      return { done: false, value: { length, url } }
    } }
  }
  Media.refuses = refuses
  // A picture that is on the page already isn't fetched again.
  Media.direct = (url) => (it.asked.some((each) => each[1] === url) ? Promise.resolve() : come(url))
  const make = (tag: string) => (['img', 'video'].includes(tag) ? new Media(tag) : new Element_(tag))
  const body = new Element_('body')
  let press = (_event: object): void => {}
  const page = {
    body, documentElement: new Element_('html'), createElement: make, createElementNS: (_: string, tag: string) => make(tag), fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]) }, hidden: false,
    addEventListener: (what: string, tell: (event: object) => void) => { if (what === 'keydown') press = tell },
  }
  for (const [name, value] of Object.entries({
    document: page, location: new URL(`http://x/${search}`), screen: { width: 1920, height: 1080 }, innerWidth: 1440, devicePixelRatio: 2, localStorage: { getItem: () => null, setItem: () => {} },
    matchMedia: (what: string) => ({ matches: phone && what.includes('coarse') }), Image: class extends Media { constructor() { super('img') } }, Element: Element_, HTMLButtonElement: Element_, history: { pushState: () => {} },
    ResizeObserver: class { observe() {} }, requestAnimationFrame: (draw: (at: number) => void) => setTimeout(() => draw(performance.now()), 16), cancelAnimationFrame: (id: number) => clearTimeout(id),
    OfflineAudioContext: class { decodeAudioData() { return Promise.resolve({ duration: 1 }) } }, createImageBitmap: () => Promise.resolve({ width: 1, height: 1, close() {} }),
    navigator: { vendor: '', wakeLock: { request: () => Promise.resolve({ released: false }) } }, addEventListener: () => {},
    dispatchEvent: ({ type, detail }: CustomEvent<string>) => { if (type === 'honto-moment') it.moments.push([now(), detail]) },
    fetch: async (url: string, { signal }: { signal: AbortSignal }) => {
      it.asked.push([now(), url])
      await new Promise((resolve) => { setTimeout(resolve, 30) })
      return url === missing ? { ok: false, status: 404 } : { ok: true, headers: new Headers(), body: { getReader: () => read(url, signal) } }
    },
    Blob: Packed,
  })) vi.stubGlobal(name, value)
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:here')
  vi.spyOn(Math, 'random').mockImplementation(() => { random = (random * 16807) % 2147483647; return random / 2147483647 })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const look = () => {
    const leap = body.querySelector('.leap')
    if (/^(jump|on-roof|in-drop)/.test(leap?.dataset['shows'] ?? '') && search === '' && leap!.querySelectorAll('.film').some((film) => film.classList.contains('on'))) it.covered = true
  }
  const until = async (what: () => boolean, ms = 60_000) => { for (const end = now() + ms; !what(); await vi.advanceTimersByTimeAsync(20), look()) if (now() > end) throw new Error(`waited too long: ${it.moments.map(([, moment]) => moment).join(' ')}`) }
  const scene = () => body.querySelector('.stage')?.dataset['scene'] ?? ''
  const button = (label: string) => body.querySelectorAll('button').find(({ textContent }) => textContent === label)!

  await import('../solo/main')
  await until(() => it.asked.some(([, url]) => url.includes('/opening/')) || search !== '')
  await vi.advanceTimersByTimeAsync(1000)
  button('Play alone').tell('click')
  // As fast as anybody can: the game takes everything in the first half second for the end of a double tap.
  if (skips) for (const view of ['opening', 'rule']) { await until(() => scene() === view); await vi.advanceTimersByTimeAsync(520); it.skipped ||= now(); button('Skip').tell('click') }
  await until(() => it.moments.some(([, what]) => what.startsWith('says-')))
  it.scenes.add(scene())
  await vi.advanceTimersByTimeAsync(thinks)
  it.chosen = now()
  press({ key: takes, target: null, preventDefault() {} })
  await until(() => it.moments.some(([, what]) => what === 'new-round'))
  return it
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

const ENDINGS = ['lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted']
const endingOf = ({ moments }: Visit) => moments.find(([, what]) => ENDINGS.includes(what))![1]
const hitOf = ({ moments }: Visit) => moments.find(([, what]) => what.startsWith('tower-'))![0]
const before = ({ asked }: Visit, ms: number) => asked.filter(([at]) => at < ms)

const LINES: Readonly<Record<string, readonly [Line, skips: boolean]>> = {
  'a laptop at 10 Mbit/s': [{ mbit: 10 }, false],
  'a phone at 50 Mbit/s': [{ mbit: 50, phone: true }, false],
  'a line too slow for films, and a player who skips': [{ mbit: 4 }, true],
  'a laptop at 10 Mbit/s, and a player who skips and chooses at once': [{ mbit: 10, thinks: 400 }, true],
  'a phone at 50 Mbit/s, and a player who skips and chooses at once': [{ mbit: 50, phone: true, thinks: 400 }, true],
  'a phone that refuses to open films': [{ mbit: 50, phone: true, refuses: true }, false],
  'an ending that is missing on the server': [{ mbit: 50, missing: '/films/fall-truth.mp4' }, false],
  'less motion': [{ mbit: 10, search: '?calm' }, false],
}
describe.each(Object.entries(LINES))('%s', (_name, [line, skips]) => {
  it('asks for the same files at the same moments, however the round goes, and for nothing between the choice and the hit', async () => {
    const seen = new Set<string>()
    let first: Visit | null = null
    for (let seed = 1; seed <= 40 && seen.size < 8; seed++) {
      const now = await visit(seed, line, skips)
      const kind = `${endingOf(now)} ${[...now.scenes].join()}`
      if (seen.has(kind)) continue
      seen.add(kind)
      expect(now.asked.filter(([at]) => at > now.chosen && at < hitOf(now))).toEqual([])
      first ??= now
      // The results themselves take different times to tell, so later on only the order is the same.
      expect(before(now, hitOf(now) + 1000)).toEqual(before(first, hitOf(first) + 1000))
      const shorter = Math.min(now.asked.length, first.asked.length)
      expect(now.asked.slice(0, shorter).map(([, url]) => url)).toEqual(first.asked.slice(0, shorter).map(([, url]) => url))
    }
    // Every ending, and the eyes in both directions.
    expect(seen.size).toBeGreaterThanOrEqual(6)
  }, 120_000)
})

const names = ({ asked }: Visit) => asked.map(([, url]) => url)
it('round one is told by films on a line of 10 Mbit/s, with everything it needs asked for before the choice', async () => {
  const slow = await visit(1, { mbit: 10 })
  const leaps = ['/films/safe.mp4', '/films/fall.part', '/films/left/safe.mp4', '/films/left/fall.part']
  expect(before(slow, slow.chosen).map(([, url]) => url)).toEqual(expect.arrayContaining([...leaps, '/films/safe-lie.mp4', '/films/safe-truth.mp4', '/films/fall-lie.mp4', '/films/fall-truth.mp4']))
  // The title first, then the opening, then the films.
  expect(names(slow).slice(0, 2).sort()).toEqual(['/pictures/giant.webp', '/pictures/title.webp'])
  expect(names(slow).indexOf('/opening/P1.webp')).toBeLessThan(names(slow).indexOf('/pictures/pick.webp'))
  expect(names(slow).indexOf('/pictures/pick.webp')).toBeLessThan(names(slow).indexOf('/films/safe.mp4'))
})

it('decides once whether films will come in time, so no line is wasted on half of one', async () => {
  for (const [mbit, filmed] of [[6, false], [8.5, true], [9.5, true]] as const) {
    const all = names(await visit(1, { mbit }))
    expect(all.find((url) => ['/films/safe.mp4', '/pictures/fallen.webp'].includes(url)), `${mbit} Mbit/s`).toBe(filmed ? '/films/safe.mp4' : '/pictures/fallen.webp')
    expect(new Set(all).size).toBe(all.length)
  }
})

it('on a line that is too slow for films the drawings are complete before the first choice', async () => {
  for (const mbit of [3, 4, 7]) {
    const slow = await visit(1, { mbit }, true)
    const drawn = ['leap', 'leap-left', 'safe', 'safe-truth', 'fallen', 'fallen-truth', 'left/safe', 'left/safe-truth', 'left/fallen', 'left/fallen-truth'].map((name) => `/pictures/${name}.webp`)
    expect(before(slow, slow.chosen).map(([, url]) => url)).toEqual(expect.arrayContaining(drawn))
  }
})

it('never fetches anything twice, nor what one player never sees', async () => {
  for (const line of [{ mbit: 200 }, { mbit: 200, phone: true }, { mbit: 200, search: '?calm' }]) {
    const all = names(await visit(2, line))
    expect(new Set(all).size).toBe(all.length)
    expect(all.filter((url) => /lobby|next\.webp|lantern|storm|giant-stranger|giant-next/.test(url))).toEqual([])
    expect(all.some((url) => url.startsWith('/films/'))).toBe(!('search' in line))
    expect(all.filter((url) => url.startsWith('/films/')).every((url) => url.startsWith('/films/small/') === 'phone' in line)).toBe(true)
    expect(all.some((url) => /last-(safe|fall)\.webp/.test(url))).toBe('search' in line)
  }
})

it.each([[10, false, 4500], [10, true, 4500], [50, false, 1700], [50, true, 1700]])('whoever skips everything can choose soon (%i Mbit/s, phone: %s), and has every drawing in time', async (mbit, phone, ms) => {
  const quick = await visit(1, { mbit, phone, thinks: 400 }, true)
  const at = (what: RegExp) => quick.moments.find(([, moment]) => what.test(moment))![0]
  const last = (...drawings: string[]) => Math.max(...drawings.flatMap((name) => [`/pictures/${name}.webp`, `/pictures/left/${name}.webp`]).map((url) => quick.came.get(url)!))
  expect(at(/^says-/) - quick.skipped).toBeLessThan(ms)
  expect(last('ready')).toBeLessThan(at(/^leap$/))
  expect(last('safe', 'fallen', 'safe-truth', 'fallen-truth')).toBeLessThan(at(/^tower-/))
  // The films come after the drawings, and all of them.
  expect(names(quick).indexOf('/pictures/fallen-truth.webp')).toBeLessThan(names(quick).findIndex((url) => url.startsWith('/films/')))
})

it('a leap that is drawn is never hidden by a film that has just arrived', async () => {
  // At some speeds the films to the right are complete when the leap begins, and those to the left aren't. Then both sides are drawn, and the film's first picture must not lie over them.
  let found = 0
  for (let mbit = 20; mbit <= 60; mbit += 2) {
    const quick = await visit(1, { mbit, takes: 'ArrowRight' }, true)
    const begins = quick.moments.find(([, what]) => what === 'leap')![0]
    const last = (...films: string[]) => Math.max(...films.map((film) => quick.came.get(`/films/${film}`) ?? Infinity))
    if (last('safe.mp4', 'fall.part') < begins && last('left/safe.mp4', 'left/fall.part') > begins) found++
    expect(quick.covered, `${mbit} Mbit/s`).toBe(false)
  }
  expect(found).toBeGreaterThan(0)
}, 60_000)
