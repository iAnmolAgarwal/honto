/** The opening on the page: the film on a canvas, and under it a still of its last picture for a browser that can't draw it or draws it too slowly. The game never waits for it. */
import type { Cue, Scene } from '../screen/scenes'
import { el } from '../shared/dom'
import { picture } from '../shared/pictures'
import { WORLD } from '../shared/world'
import type { OpeningFilm } from './film.js'

const LARGE = { width: 1920, height: 1080, shrink: false } as const
const SMALL = { width: 1280, height: 720, shrink: true } as const
/** Below this many pictures in a second it looks broken, and the still looks better. */
const FEWEST = 14

export function opening(): Scene {
  const canvas = el('canvas')
  canvas.hidden = true
  const element = el('div', 'scene opening', picture('platform'), canvas)
  let film: OpeningFilm | null = null
  let zero: number | null = null
  let frame = 0
  let counted = { from: 0, frames: 0 }

  const giveUp = () => { film = null; canvas.hidden = true; cancelAnimationFrame(frame) }
  canvas.addEventListener('webglcontextlost', giveUp)
  document.addEventListener('visibilitychange', () => { counted = { from: performance.now(), frames: 0 } })

  const draw = () => {
    if (!film || zero === null) return
    const now = performance.now()
    counted.frames++
    if (now - counted.from >= 1000) {
      if (counted.frames < FEWEST) { giveUp(); return }
      counted = { from: now, frames: 0 }
    }
    try { film.renderAt((now - zero) / 1000, matchMedia('(prefers-reduced-motion: reduce)').matches) } catch (error) { console.error(error); giveUp(); return }
    frame = requestAnimationFrame(draw)
  }
  const roll = () => {
    if (!film || zero === null) return
    cancelAnimationFrame(frame)
    canvas.hidden = false
    counted = { from: performance.now(), frames: 0 }
    // The first picture is drawn now, or the last one of the time before would flash up.
    draw()
  }

  return {
    element,
    ready: load(canvas).then((loaded) => { film = loaded; roll() }, () => { /* the still tells it instead */ }),
    play({ at }: Cue) { zero = performance.now() - at; roll() },
    stop() { zero = null; cancelAnimationFrame(frame) },
  }
}

async function load(canvas: HTMLCanvasElement): Promise<OpeningFilm | null> {
  const size = Math.max(screen.width, screen.height, innerWidth) * devicePixelRatio >= 1400 && !matchMedia('(pointer: coarse)').matches ? LARGE : SMALL
  canvas.width = size.width
  canvas.height = size.height
  // A browser without a graphics chip says no here.
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' })
  if (!gl) return null
  return WORLD === 'ink' ? (await import('./film.js')).openFilm(canvas, gl, size) : (await import('./shots')).openShots(canvas, gl, size, WORLD)
}
