/** The living layer. One canvas moves from scene to scene and redraws the still picture with depth, wind, weather and light. If anything fails, the still picture is what you see. */
import { el } from '../shared/dom'
import type { Picture } from '../shared/pictures'
import type { Living } from '../shared/world'
import { BONES } from './bones'
import { LONG_AGO, paintValues, sketch, speckValues, specksIn, type Values } from './look'
import { FRAGMENT, SPECK_FRAGMENT, SPECK_VERTEX, VERTEX } from './shaders'

const WIDEST = 1920
/** Below this many pictures in a second it looks broken, and the still looks better. */
const FEWEST = 14

interface Shown {
  readonly host: HTMLElement
  readonly picture: Picture
  readonly size: readonly [number, number]
  readonly began: number | null
  colour: string | null
}
interface Tools { readonly gl: WebGL2RenderingContext; readonly paint: Program; readonly specks: Program; readonly image: WebGLTexture; readonly bones: WebGLTexture }

export class LivingLayer {
  private readonly canvas = el('canvas', 'living')
  private readonly living: Living
  private tools: Tools | null = null
  private broken = false
  private shown: Shown | null = null
  private frame = 0
  private counted = { from: 0, last: 0, frames: 0 }

  constructor(living: Living) {
    this.living = living
    this.canvas.addEventListener('webglcontextlost', () => this.giveUp())
  }

  /** Lies over the picture in `host` from now on. With `reveals` the colour of a result arrives as a wave. Without it, it is already there. */
  play(host: HTMLElement, picture: Picture, { colour = null, reveals = false }: { readonly colour?: string | null; readonly reveals?: boolean } = {}): void {
    if (this.shown?.host === host) { this.shown.colour = colour; return }
    this.clear()
    const image = host.querySelector<HTMLImageElement>(':scope > img')
    if (this.broken || !image) return
    if (!image.complete) {
      // Only if this picture is still the one on screen by then.
      const shown: Shown = { host, picture, size: [0, 0], began: null, colour }
      this.shown = shown
      image.addEventListener('load', () => { if (this.shown === shown) { this.shown = null; this.play(host, picture, { colour: shown.colour, reveals }) } }, { once: true })
      return
    }
    if (image.naturalWidth === 0) return
    try {
      const tools = this.tools ??= open(this.canvas)
      if (!tools) { this.broken = true; return }
      fill(tools.gl, 0, tools.image, image)
      fill(tools.gl, 1, tools.bones, sketch(BONES[picture]))
    } catch (error) { console.error(error); this.broken = true; return }
    image.after(this.canvas)
    const now = performance.now()
    this.shown = { host, picture, size: [image.naturalWidth, image.naturalHeight], began: reveals ? now : null, colour }
    this.counted = { from: now, last: now, frames: 0 }
    this.draw(now)
    this.frame = requestAnimationFrame(this.next)
  }

  /** The scene is no longer on screen. */
  leave(scene: HTMLElement): void { if (this.shown && scene.contains(this.shown.host)) this.clear() }

  private clear(): void {
    this.shown = null
    cancelAnimationFrame(this.frame)
    this.canvas.remove()
  }

  private giveUp(): void { this.broken = true; this.clear() }

  private readonly next = (now: number): void => {
    const { counted } = this
    // Browsers stop drawing a page that nobody sees. That is not slowness.
    if (now - counted.last > 500) this.counted = { from: now, last: now, frames: 0 }
    else {
      counted.last = now
      counted.frames++
      if (now - counted.from >= 2000) {
        if (counted.frames < FEWEST * 2) { this.giveUp(); return }
        this.counted = { from: now, last: now, frames: 0 }
      }
    }
    this.draw(now)
    this.frame = requestAnimationFrame(this.next)
  }

  private draw(now: number): void {
    const { tools, shown, canvas, living } = this
    if (!tools || !shown) return
    const { gl, paint, specks } = tools
    const { clientWidth, clientHeight } = canvas
    if (clientWidth === 0 || clientHeight === 0) return
    const wide = Math.min(WIDEST, Math.round(clientWidth * Math.min(devicePixelRatio, 1.5)))
    const screen = [wide, Math.round((wide * clientHeight) / clientWidth)] as const
    if (canvas.width !== screen[0] || canvas.height !== screen[1]) { canvas.width = screen[0]; canvas.height = screen[1] }
    gl.viewport(0, 0, ...screen)
    const bones = BONES[shown.picture]
    const moment = { seconds: now / 1000, since: shown.began === null ? LONG_AGO : Math.max(0, now - shown.began) / 1000, colour: shown.colour }

    gl.disable(gl.BLEND)
    paint.use(paintValues(living, shown.picture, bones, shown.size, screen, moment))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const many = specksIn(living, bones)
    if (many === 0) return
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    specks.use(speckValues(living, bones, screen, moment))
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many)
  }
}

/** A shader pair, and the places of its settings. */
class Program {
  private readonly gl: WebGL2RenderingContext
  private readonly made: WebGLProgram
  private readonly places = new Map<string, WebGLUniformLocation | null>()

  constructor(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    this.gl = gl
    this.made = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader')
      gl.attachShader(this.made, shader)
    }
    gl.linkProgram(this.made)
    if (!gl.getProgramParameter(this.made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.made) ?? 'link')
  }

  at(name: string): WebGLUniformLocation | null {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.made, name))
    return this.places.get(name)!
  }

  use(values: Values): void {
    const { gl } = this
    gl.useProgram(this.made)
    for (const [name, value] of Object.entries(values)) {
      const place = this.at(name)
      const v = [...value]
      if (v.length === 1) gl.uniform1fv(place, v)
      else if (v.length === 2) gl.uniform2fv(place, v)
      else if (v.length === 3) gl.uniform3fv(place, v)
      else gl.uniform4fv(place, v)
    }
  }
}

function open(canvas: HTMLCanvasElement): Tools | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true })
  if (!gl) return null
  const paint = new Program(gl, VERTEX, FRAGMENT)
  const specks = new Program(gl, SPECK_VERTEX, SPECK_FRAGMENT)
  gl.bindVertexArray(gl.createVertexArray())
  paint.use({})
  gl.uniform1i(paint.at('uImage'), 0)
  gl.uniform1i(paint.at('uBones'), 1)
  return { gl, paint, specks, image: gl.createTexture(), bones: gl.createTexture() }
}

function fill(gl: WebGL2RenderingContext, unit: number, texture: WebGLTexture, source: HTMLImageElement | HTMLCanvasElement): void {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
  for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR)
}
