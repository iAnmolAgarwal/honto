/**
 * The living scenes of black ink: the giant on the first screen, the arena and the spirit, each drawn by one of Astra's modules (lab/title3d, lab/arena3d).
 * A module has one canvas. It moves from scene to scene and lies over the still drawing, so the giant goes on breathing where the words change.
 * The still drawing is what people see who asked for less motion, or whose browser can't draw it or draws it too slowly.
 */
import { calm } from '../shared/calm'
import { bytes, takesTurns } from '../shared/door'
import { quiet } from '../opening/quiet'
import { el } from '../shared/dom'
import { picturesOf } from '../shared/pictures'

/** The modules use the game's own drawings, and a few pictures more: what lies behind the parts that move. */
const DRAWINGS: ReadonlySet<string> = new Set(picturesOf('ink').map((name) => `${name}.webp`))
export const urlOf = (file: string): string => `/${DRAWINGS.has(file) ? 'pictures' : 'alive'}/${file}`

/** A phone never needs more pixels than it has. Several of these scenes are ready at once, and its memory is small. */
export const levelFor = (pixels: number): number => pixels > 1600 ? 0 : pixels > 1280 ? 1 : pixels > 960 ? 2 : 3

export interface Living {
  readonly ready: Promise<void>
  start(): void
  stop(): void
  /** Draws its last picture again, at once. */
  redraw?(): void
}
export interface LivingOptions {
  /** Where a picture of the module is. */
  readonly url: (file: string) => string
  /** The same picture from the page's one door, packed. */
  readonly packed: (file: string) => Promise<Blob>
  /** Settles when a hitch of three pictures would not be seen. */
  readonly quiet: () => Promise<void>
  /** One player: the files come in turns. What only a later round needs comes later, and what one player never sees doesn't come at all. */
  readonly inTurns: boolean
  /** The size it starts at: 0 is 1920 wide, 1 is 1600, 2 is 1280 and 3 is 960. A slow computer goes on from there by itself. */
  readonly level: number
  /** Called when the still has to take over for good. */
  readonly fallback: () => void
}

/** How long a hidden scene keeps its canvas. A cut still shows the old scene for about half a second. */
const REST_MS = 1500

export class Alive<Module extends Living> {
  private readonly open: (canvas: HTMLCanvasElement, options: LivingOptions) => Promise<Module>
  private readonly canvas = el('canvas', 'alive')
  private loading: Promise<void> | null = null
  private module: Module | null = null
  private broken = false
  private host: HTMLElement | null = null
  private act: (module: Module, cut: boolean) => void = () => {}
  /** If it isn't ready by then, the still drawing tells this scene to its end. */
  private latest = Infinity
  /** It was on the screen until now, and nobody has taken over yet. */
  private leaving = false
  /** The last picture of a scene that is still leaving in a cut, while the canvas is in the next one already. */
  private last: HTMLCanvasElement | null = null
  /** How large its canvas was before it gave it up. A hidden one holds about 60 MB for nothing, and there are six of them. */
  private size: readonly [number, number] | null = null
  private resting: ReturnType<typeof setTimeout> | undefined

  constructor(open: (canvas: HTMLCanvasElement, options: LivingOptions) => Promise<Module>) { this.open = open }

  /** Whether it can be seen right now, or could until a moment ago. */
  get live(): boolean { return this.module !== null && (this.host !== null || this.leaving) }

  /** Gets it ready before it is needed, so that nobody sees the still drawing first. Settles when it is, or never will be. */
  prepare(): Promise<void> {
    if (calm()) return Promise.resolve()
    return this.loading ??= this.load().then(() => this.restSoon(), (error: unknown) => { console.error(error); this.giveUp() })
  }

  /** Lets it get something ready that will be on the screen soon. */
  ahead(get: (module: Module) => void): void { if (this.module) get(this.module) }

  /** Lies over the drawing in `host` from now on. `act` tells it what to do, and hears whether something else was on the screen before. `within`: so many milliseconds late it may still come on. */
  play(host: HTMLElement, act: (module: Module, cut: boolean) => void = () => {}, within = Infinity): void {
    this.latest = performance.now() + within
    const cut = this.host === null && !this.leaving
    this.host = host
    this.act = act
    void this.prepare()
    this.wake(cut)
  }

  /** The old scene leaves before the new one plays. Only if the new one doesn't want this too does it stop. */
  leave(host: HTMLElement): void {
    if (this.last?.parentElement === host) { this.last.remove(); this.last = null }
    if (this.host !== host) return
    this.host = null
    this.leaving = true
    queueMicrotask(() => {
      this.leaving = false
      if (this.host) return
      this.module?.stop()
      this.canvas.remove()
      this.restSoon()
    })
  }

  private restSoon(): void {
    clearTimeout(this.resting)
    this.resting = setTimeout(() => this.rest(), REST_MS)
  }

  /** Off the screen it needs its pictures, but no canvas to draw on. */
  private rest(): void {
    if (this.host || !this.module || this.size) return
    this.size = [this.canvas.width, this.canvas.height]
    this.canvas.width = this.canvas.height = 1
  }

  /** The canvas is back before anything is drawn. If the module has chosen a size of its own meanwhile, that one stays. */
  private rise(): void {
    clearTimeout(this.resting)
    if (this.size && this.canvas.width === 1) [this.canvas.width, this.canvas.height] = this.size
    this.size = null
  }

  private async load(): Promise<void> {
    const module = await this.open(this.canvas, { url: urlOf, packed: (file) => bytes(urlOf(file)), inTurns: takesTurns(), quiet, level: levelFor(innerWidth * devicePixelRatio), fallback: () => this.giveUp() })
    await module.ready
    if (this.broken) return
    this.module = module
    if (performance.now() > this.latest) this.host = null
    this.wake(true)
  }

  private wake(cut: boolean): void {
    if (!this.module || !this.host) return
    this.rise()
    if (this.canvas.parentElement !== this.host) {
      this.leavePicture()
      this.host.append(this.canvas)
    }
    this.act(this.module, cut)
    this.module.start()
  }

  private leavePicture(): void {
    this.last?.remove()
    this.last = null
    const old = this.canvas.parentElement
    if (!old?.isConnected) return
    const last = el('canvas', 'alive')
    last.width = this.canvas.width
    last.height = this.canvas.height
    this.module?.redraw?.()
    last.getContext('2d')?.drawImage(this.canvas, 0, 0)
    this.last = last
    old.append(last)
  }

  private giveUp(): void {
    this.broken = true
    this.module?.stop()
    this.module = null
    this.canvas.remove()
  }
}
