import { calm } from '../shared/calm'
import { WORLD } from '../shared/world'
import type { Transition, Pictures } from './changes'
import type { SceneName } from './scenes'

const duration = { T1: 380, T2: 630, short: 330, T3: 540, T4: 750, T5: 500 }
export type Cut = keyof typeof duration
const ink = { black: '#09090a', wash: '#19191b', fibre: '#b2aa9b', cloth: '#98361e' }
const results = new Set<SceneName>(['leap', 'lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted'])

function route(from: SceneName, to: SceneName): Cut | undefined {
  if (from === to || from === 'paused' || to === 'paused') return
  if (from === 'waiting' && to === 'lobby' || from === 'opening' && to === 'rule') return 'T2'
  if (from === 'lobby' && to === 'opening') return 'T5'
  if (from === 'rule' && (to === 'searching' || to === 'picking')) return 'T1'
  if (from === 'secret' && (to === 'faceoff' || to.startsWith('spirit-looks-'))) return 'short'
  if (results.has(from) && to === 'new-round') return 'short'
  if (to === 'comeback') return 'T4'
  if (to === 'came-back') return 'T3'
  if (to === 'win') return 'T5'
  if (to === 'ended' || to === 'next-player') return 'T2'
}

export function cutFor(from: SceneName, to: SceneName, alone = false): Transition | undefined {
  const id = route(from, to)
  if (WORLD !== 'ink' || !id) return
  const quick = alone && (id === 'T1' || id === 'T4' || id === 'short')
  if (typeof matchMedia === 'function' && calm()) return dissolve
  return makeCut(id, Math.random() * 65536, quick)
}

export const dissolve: Transition = {
  ms: 300,
  draw(at, { from, to, over }) {
    from.style.cssText = 'z-index:1;pointer-events:none'
    from.style.opacity = String(1 - smooth(at))
    to.style.zIndex = '0'
    over.style.pointerEvents = 'none'
  },
}

type Pen = CanvasRenderingContext2D
type Point = [number, number]
const clamp = (p: number) => Math.max(0, Math.min(1, p))
const smooth = (p: number) => clamp(p) ** 2 * (3 - 2 * clamp(p))

// Work in thousandths of each axis. The clip belongs to the inert outgoing
// view, so even a completely covered new button can receive the first tap.
function clip(from: HTMLElement, shapes: Point[][]) {
  const points: string[] = []
  const add = ([x, y]: Point) => points.push((x / 10).toFixed(2) + '% ' + (y / 10).toFixed(2) + '%')
  for (const shape of shapes) {
    add([0, 0])
    shape.forEach(add)
    add(shape[0]!)
    add([0, 0])
  }
  from.style.clipPath = 'polygon(evenodd,' + points.join(',') + ')'
}

function paint(c: Pen, colour: string, points: Point[]) {
  c.fillStyle = colour
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.closePath()
  c.fill()
}

function surface({ over, from, to }: Pictures) {
  const canvas = over.querySelector('canvas') ?? document.createElement('canvas')
  const scale = Math.min(2, devicePixelRatio)
  canvas.width = Math.min(1920, Math.round(over.clientWidth * scale))
  canvas.height = Math.min(1080, Math.round(over.clientHeight * scale))
  canvas.style.cssText = 'width:100%;height:100%;display:block'
  over.style.cssText = 'pointer-events:none;z-index:2'
  from.style.cssText = 'pointer-events:none;z-index:1'
  to.style.zIndex = '0'
  over.append(canvas)
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / 1000, canvas.height / 1000)
  return c
}

export function makeCut(id: Cut, seed: number, quick = false): Transition {
  let pen: Pen | undefined
  const noise = (i: number) => {
    const a = Math.sin(i * 71.73 + seed * 12.41) * 43758.5453
    return a - Math.floor(a)
  }
  const grain = Array.from({ length: 2048 }, (_, i) => noise(i))
  const r = (i: number) => grain[i & 2047]!
  const slope = -95 - 90 * r(131)
  function brush(c: Pen, from: HTMLElement, p: number) {
    const count = id === 'short' ? 1 : 3
    const masks: Point[][] = []
    for (let band = 0; band < count; band++) {
      const forward = band !== 1
      const xAt = (x: number) => forward ? x : 1000 - x
      const z = clamp((p - band * .197) / (count === 1 ? 1 : .606))
      const front = -310 + 1770 * (.44 * z + .56 * smooth(z))
      const h = count === 1 ? 1260 : band === 1 ? 360 : 450
      const y0 = count === 1 || band === 0 ? -130 : band === 1 ? 320 : 680
      const point = (x: number, y: number): Point => {
        const a = xAt(x)
        return [a, y0 + h * y + (a / 1000 - .5) * slope + 19 * Math.sin(a * .005) + 3 * Math.sin(a * .043) + 1.5 * Math.sin(a * .072)]
      }
      // Adjacent strokes meet along the same bent seam. Their ink overlaps it.
      const mask: Point[] = []
      const edge = Math.max(-10, front - 50)
      const seam = [edge]
      for (let i = 0; i <= 1000; i += 25) if (i > edge) seam.push(i)
      seam.push(1010)
      for (const a of seam) mask.push(point(a, 0))
      for (const a of seam.reverse()) mask.push(point(a, 1))
      if (edge < 1010) masks.push(mask)
      if (z === 0 || z === 1) continue
      const rows = count === 1 ? 240 : 96
      const nose: Point[] = [], tail: Point[] = []
      const tuft = (i: number) => {
        const k = i + band * 371
        const y = i / rows
        const bow = 84 - 340 * (y - .49) ** 2
        const x = front + bow + 43 * r((k >> 2) + 311) + 27 * r(k)
        const back = front - 105 - 56 * r(k + 920) - 51 * r(k >> 3)
        return { x, back, y, k }
      }
      for (let i = -5; i <= rows + 5; i++) {
        const { x, back, y } = tuft(i)
        nose.push(point(x, y))
        tail.push(point(back, y))
      }
      paint(c, ink.black, nose.concat(tail.reverse()))
      for (let i = -5; i <= rows + 5; i++) {
        const { x, back, y, k } = tuft(i)
        const dy = 1 / rows
        const length = 16 + 120 * r(k + 94)
        const end = back - length * (.4 + z)
        const line = (a: number, b: number, width: number, colour: string) =>
          paint(c, colour, [point(a, y), point(b, y - dy * width), point(b + 7, y), point(b, y + dy * width)])
        line(end, back + 56, .22 + r(k + 81), ink.black)
        line(x - length, x - 17, .16 + r(k + 20), ink.wash)
        if (r(k + 4) > .45) {
          const wet = x - 6 - 9 * r(k)
          paint(c, '#88857e', [point(wet, y - .63 * dy), point(wet - 4, y),
            point(wet + 2, y + dy), point(wet + 1, y)])
        }
        if (r(k + 74) > .74) line(x + length * .55, x - 28, .27, ink.black)
        if (r(k + 83) > .82) {
          const [a, b] = point(x + 9 + 116 * r(k + 26) ** 2, y)
          const radius = .6 + 4 * r(k + 138) ** 3
          c.beginPath()
          c.ellipse(a, b, radius, radius * 1.31, .6, 0, Math.PI * 2)
          c.fillStyle = ink.black
          c.fill()
        }
      }
    }
    if (masks.length) clip(from, masks)
    else from.style.opacity = '0'
  }

  function tear(c: Pen, from: HTMLElement, p: number) {
    const open = clamp((p - .2) / .8)
    const masks: Point[][] = []
    for (const side of [-1, 1]) {
      const edge: Point[] = [], lip: Point[] = [], shade: Point[] = []
      for (let i = 0; i <= 250; i++) {
        const y = i * 4
        const rip = smooth(p * 5 - y / 1000 + .05) * smooth(p * 10)
        const seam = 500 + 29 * Math.sin(y * .011) + 16 * Math.sin(y * .039) + 11 * r(i >> 2) + 8 * r(i)
        const x = seam + side * open ** 2 * (835 - .26 * y)
        const w = rip * (4 + 22 * r(i + side + 91) * r(i >> 3) + 6 * r(i >> 4))
        edge.push([x, y])
        lip.push([x + side * w, y])
        shade.push([x - side * 27 * rip, y])
      }
      const far = 500 + side * 1000
      masks.push([[far, 0], ...edge, [far, 1000]])
      paint(c, '#09080983', edge.concat(shade.reverse()))
      paint(c, ink.fibre, edge.concat(lip.reverse()))
      c.save()
      c.clip()
      for (const [a, b] of edge) {
        paint(c, '#e2d9c9', [[a, b - 6], [a + side * (6 + r(b) * 22), b - 11], [a, b + 5]])
      }
      c.restore()
    }
    clip(from, masks)
  }

  function cloth(c: Pen, from: HTMLElement, p: number) {
    const lead: Point[] = [], trail: Point[] = []
    const x = 2420 * p - 450
    for (let i = 0; i <= 200; i++) {
      const y = i * 5
      const wave = 72 * Math.sin(i * .027 + p * 8) + .15 * y
      lead.push([x + wave + 19 * r(i), y])
      trail.push([x - 470 + wave + 81 * Math.sin(i * .11) - 115 * r(i >> 3) - 47 * r(i), y])
    }
    clip(from, [[[2200, 0], ...lead.map(([a, b]): Point => [a - 100, b]), [2200, 1000]]])
    c.save()
    paint(c, ink.cloth, lead.concat(trail.reverse()))
    c.clip()
    // Sweep the folds across the wind. Uneven shadows split into hatching
    // at the crests, with loose threads shearing off at the trailing edge.
    for (let i = -2; i < 10; i++) {
      const y = 158 * i + 74 * Math.sin(i + 7 * p)
      const a = x + 220 * r(i + 31) - 68
      const depth = 46 + 155 * r(i + 87)
      const wave = 130 * Math.sin(8 * p + 3 * i)
      c.beginPath()
      c.moveTo(a + 195, y - 186)
      c.bezierCurveTo(a - 100, y + wave, a - 360, y - depth, a - 920, y + 246)
      c.quadraticCurveTo(a - 422, y - 54, a - 342, y + depth * .37)
      c.quadraticCurveTo(a - 113, y + wave + depth, a + 195, y - 186)
      c.fillStyle = ink.black
      c.fill()
      for (let j = 0; j < 7; j++) {
        const offset = j * 4 + 3
        c.beginPath()
        c.moveTo(a + 66 - j * 22, y - 91 - offset)
        c.quadraticCurveTo(a - 209, y + wave - offset, a - 733 + j * 60, y + 106 - offset)
        c.strokeStyle = j === 0 ? '#d77042' : '#341817'
        c.lineWidth = j === 0 ? 4 : 1.6
        c.stroke()
      }
    }
    c.strokeStyle = '#110c0b'
    c.lineWidth = 8
    c.beginPath()
    for (const [a, b] of lead) c.lineTo(a, b)
    c.stroke()
    c.restore()
  }

  function speed(c: Pen, from: HTMLElement, p: number) {
    const rush = id === 'T5'
    const power = smooth(p / .5) * smooth((1 - p) / .5)
    from.style.opacity = String(1 - smooth((p - .33) / .28))
    // Pin the right edge through the whip so the incoming view never
    // peeks through a straight vertical gap ahead of the ink.
    from.style.transform = rush ? 'scale(' + (1 + 5 * p ** 3) + ')'
      : 'translateX(' + (-165 * p ** 3) + '%) scaleX(' + (1 + 3.3 * p ** 3) + ')'
    c.fillStyle = 'rgba(7,6,6,' + power * .76 + ')'
    c.fillRect(0, 0, 1000, 1000)
    c.globalAlpha = power
    for (let i = 0; i < 182; i++) {
      const tone = r(i + 104) > .91 ? '#948d81' : ink.black
      const w = 1 + 21 * r(i + 50) ** 3
      if (rush) {
        const a = i * Math.PI / 91
        const ray = (d: number, delta: number): Point => [500 + d * Math.cos(a) - delta * Math.sin(a), 500 + d * Math.sin(a) + delta * Math.cos(a)]
        paint(c, tone, [ray(520 - power * (140 + 342 * r(i)), 0), ray(800, -w), ray(800, w)])
      } else {
        const x = 1800 * r(i) - 1150 * p, y = 1000 * r(i + 47)
        paint(c, tone, [[x - 350, y], [x, y - w], [x + 530, y], [x, y + w]])
      }
    }
    c.globalAlpha = 1
  }

  return {
    ms: quick ? Math.min(350, duration[id]) : duration[id],
    draw(at, pictures) {
      if (!pen || pen.canvas.parentElement !== pictures.over) pen = surface(pictures)
      const { from } = pictures
      pen.clearRect(0, 0, 1000, 1000)
      from.style.opacity = at >= 1 ? '0' : '1'
      from.style.clipPath = from.style.transform = 'none'
      if (at <= 0 || at >= 1) return
      if (id === 'T2' || id === 'short') brush(pen, from, at)
      else if (id === 'T4') tear(pen, from, at)
      else if (id === 'T3') cloth(pen, from, at)
      else speed(pen, from, at)
    },
  }
}
