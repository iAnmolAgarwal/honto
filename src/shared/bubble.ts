/**
 * A manga speech bubble: an oval inked by hand, with a tail that points at whoever is speaking. It is as large as its words.
 *
 *   const bubble = new Bubble('LEFT', { under: 'is safe' })
 *   parent.append(bubble.element)
 *   bubble.pointAt({ x, y })   again whenever the speaker or the bubble has moved
 */
import './bubble.css'
import type { Side } from '../game/contract'
import { el } from './dom'

export interface Point { readonly x: number; readonly y: number }

export interface Tail {
  /** How far the tip stays away from its target, so it never lies over a face. In pixels. */
  readonly gap?: number
  /** The longest the tail may be, measured from the edge of the oval. In pixels. */
  readonly reach?: number
}

const STEPS = 144
const TAU = Math.PI * 2
/** Half of the tail's width where it leaves the oval, as an angle. */
const TAIL_HALF = 0.2
const SPIKES = 17
/** More letters than this go over several lines. */
const ONE_LINE = 10

export class Bubble {
  readonly element: HTMLElement
  private readonly shape: SVGSVGElement
  private readonly loud: boolean

  /** `under` is a smaller line below the words. `loud` draws the jagged one, for shouting. */
  constructor(words: string, { under, loud = false }: { readonly under?: string; readonly loud?: boolean } = {}) {
    this.loud = loud
    this.shape = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    this.shape.ariaHidden = 'true'
    this.shape.innerHTML = '<path class="line"/><path class="inside"/>'
    // Keep the measured box still while the drawing springs out of the speaker.
    const label = el('span', '', words)
    const content = under ? [el('div', 'voice', this.shape, label, ' ', el('span', 'under', under))] : [this.shape, label]
    this.element = el('div', `bubble big ${loud ? 'loud' : ''} ${under ? 'two' : words.length > ONE_LINE ? 'long' : ''}`, ...content)
    if (under) this.shape.insertAdjacentHTML('beforeend', '<path class="nib" d="M-88 -29 Q-74 -80 -19 -91 Q-77 -75 -88 -29 M38 84 Q74 69 89 30 Q79 68 38 84 M70 64 L86 42 Q81 55 70 64"/>')
  }

  /** Draws the bubble with its tail towards a place in the window (the same numbers as `getBoundingClientRect`). */
  pointAt(target: Point, { gap = 0, reach = Infinity }: Tail = {}): void {
    const box = this.element.getBoundingClientRect()
    if (box.width === 0) return
    const across = box.width / 2
    const down = box.height / 2
    const x = target.x - box.x - across
    const y = target.y - box.y - down
    const far = Math.hypot(x, y) || 1
    // Angles are measured on a circle that is then squashed into the oval.
    const towards = Math.atan2(y / down, x / across)
    const edge = Math.hypot(Math.cos(towards) * across, Math.sin(towards) * down)
    const tip = Math.max(edge * 1.12, Math.min(far - gap, edge + reach))
    const ink = Math.max(2, box.height * 0.045)
    const outline = (grow: number) => this.outline(across, down, towards, { x: (x / far) * tip, y: (y / far) * tip }, grow, ink)
    this.shape.setAttribute('viewBox', `${-across} ${-down} ${box.width} ${box.height}`)
    this.shape.querySelector('.nib')?.setAttribute('transform', `scale(${across / 100} ${down / 100})`)
    this.shape.querySelector('.line')!.setAttribute('d', outline(1))
    this.shape.querySelector('.inside')!.setAttribute('d', outline(0))
  }

  /** `grow` 0 is the paper, 1 the ink around it. The ink is thicker in some places than in others, like a brush. */
  private outline(across: number, down: number, towards: number, tip: Point, grow: number, ink: number): string {
    const at = (angle: number): Point => {
      const line = grow * ink * (1 + 0.55 * Math.sin(angle + 0.7) + 0.2 * Math.sin(angle * 5))
      const size = this.loud ? spike(angle) : 1 + 0.018 * Math.sin(angle * 3 + 1) + 0.011 * Math.sin(angle * 7) + 0.003 * Math.cos(angle * 17)
      return { x: Math.cos(angle) * (across * size + line), y: Math.sin(angle) * (down * size + line) }
    }
    const start = at(towards - TAIL_HALF)
    const end = at(towards + TAIL_HALF)
    const reach = Math.hypot(tip.x, tip.y)
    const point: Point = { x: tip.x * (1 + (grow * ink * 2.4) / reach), y: tip.y * (1 + (grow * ink * 2.4) / reach) }
    // Both sides of the tail bend the same way, so it looks drawn and not built.
    const bend = (from: Point, pull: number): Point => ({ x: from.x + (point.x - from.x) * 0.5 - (point.y - from.y) * pull, y: from.y + (point.y - from.y) * 0.5 + (point.x - from.x) * pull })
    const rim: string[] = []
    // The oval needs many steps to look round. The jagged one goes straight from each point to the next dip.
    const step = TAU / (this.loud ? SPIKES * 2 : STEPS)
    for (let i = Math.ceil((towards + TAIL_HALF) / step); i * step < towards + TAU - TAIL_HALF; i++) rim.push(`L${text(at(i * step))}`)
    rim.push(`L${text(start)}`)
    return `M${text(end)}${rim.join('')}Q${text(bend(start, 0.1))} ${text(point)}Q${text(bend(end, 0.06))} ${text(end)}Z`
  }
}

/** What a stranger or a spirit claims. It may be a lie. */
export const claim = (side: Side): Bubble => new Bubble(side, { under: 'is safe' })

const text = ({ x, y }: Point): string => `${x.toFixed(1)} ${y.toFixed(1)}`

/** Between 1 and 1.45: a dip, a point, a dip, and no two points alike. */
function spike(angle: number): number {
  const turn = ((((angle % TAU) + TAU) % TAU) / TAU) * SPIKES
  const nearPoint = 1 - Math.abs((turn % 1) * 2 - 1)
  return 1 + nearPoint * (0.22 + 0.23 * Math.abs(Math.sin(Math.floor(turn + 0.001) * 2.4)))
}
