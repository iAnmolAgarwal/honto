/** The opening on the page: the film on a canvas, and under it a still of its last picture for a browser that can't draw it or draws it too slowly. The game never waits for it. */
import type { Cue, Scene } from '../screen/scenes'
import { calm } from '../shared/calm'
import { el } from '../shared/dom'
import { Pace } from '../shared/pace'
import { picture } from '../shared/pictures'
import { WORLD } from '../shared/world'
import type { OpeningFilm } from './film.js'

const LARGE = { width: 1920, height: 1080, shrink: false } as const
const SMALL = { width: 1280, height: 720, shrink: true } as const
const WIDTHS = [1920, 1600, 1280, 960] as const

/** The film and its canvas hold about 500 MB, for 15 seconds of a whole game. So they go once the cut to the next scene is over, and come back when the game has ended. */
const LET_GO_MS = 3000

export function opening(): Scene {
  let canvas = el('canvas')
  canvas.hidden = true
  const element = el('div', 'scene opening', picture('platform'), canvas)
  let film: (OpeningFilm & { width: number }) | null = null
  let loading: Promise<void> | null = null
  /** It can't be drawn here, or not fast enough. The still tells it from now on. */
  let broken = false
  let zero: number | null = null
  let frame = 0
  /** Lives as long as the page: what one opening has learned about this computer, the next one starts with. */
  const pace = new Pace()
  let leaving: ReturnType<typeof setTimeout> | undefined

  const letGo = () => {
    cancelAnimationFrame(frame)
    clearTimeout(leaving)
    if (!film) return
    film.dispose?.()
    film = null
    loading = null
    const old = canvas
    canvas = el('canvas')
    canvas.hidden = true
    old.replaceWith(canvas)
    old.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    old.width = old.height = 1
  }
  const giveUp = () => { broken = true; letGo() }
  const resize = () => {
    const width = Math.min(film!.width, WIDTHS[pace.level] ?? 960)
    film!.resize?.(width, width * 9 / 16)
  }

  const draw = (now: number) => {
    if (!film || zero === null) return
    frame = requestAnimationFrame(draw)
    const step = pace.step(now)
    if (step === 'skip') return
    if (step === 'still') { giveUp(); return }
    try {
      if (step === 'resize') resize()
      film.renderAt((performance.now() - zero) / 1000, calm())
    } catch (error) { console.error(error); giveUp() }
  }
  const roll = () => {
    if (!film || zero === null) return
    cancelAnimationFrame(frame)
    canvas.hidden = false
    pace.begin(performance.now())
    if (pace.level) resize()
    // The first picture is drawn now, or the last one of the time before would flash up.
    draw(performance.now())
  }
  const get = (): Promise<void> => {
    if (broken) return Promise.resolve()
    const mine = canvas
    mine.addEventListener('webglcontextlost', () => { if (mine === canvas) giveUp() })
    return loading ??= load(mine).then((loaded) => { film = loaded; if (loaded) roll(); else broken = true }, () => { broken = true /* the still tells it instead */ })
  }

  return {
    element,
    ready: get(),
    play({ at }: Cue) { clearTimeout(leaving); zero = performance.now() - at; void get(); roll() },
    stop(paused) {
      zero = null
      cancelAnimationFrame(frame)
      clearTimeout(leaving)
      if (!paused) leaving = setTimeout(letGo, LET_GO_MS)
    },
    soon() { clearTimeout(leaving); void get() },
  }
}

async function load(canvas: HTMLCanvasElement): Promise<(OpeningFilm & { width: number }) | null> {
  const size = Math.max(screen.width, screen.height, innerWidth) * devicePixelRatio >= 1400 && !matchMedia('(pointer: coarse)').matches ? LARGE : SMALL
  canvas.width = size.width
  canvas.height = size.height
  // A browser without a graphics chip says no here.
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' })
  if (!gl) return null
  const film = WORLD === 'ink' ? await (await import('./film.js')).openFilm(canvas, gl, size) : await (await import('./shots')).openShots(canvas, gl, size, WORLD)
  return { ...film, width: size.width }
}
