/**
 * The one place where the big screen and the solo page go from one view to the next. For now every change is a plain cut.
 * To use a transition, write it as a `Transition` and name it in `TRANSITIONS`, under the scene that it leads to.
 */
import { el } from '../shared/dom'
import type { SceneName } from './scenes'

export interface Pictures {
  /** The old view and the new one, whole: scene, words and score. The new one lies on top. Styles set on them are taken off afterwards. */
  readonly from: HTMLElement
  readonly to: HTMLElement
  /** An empty layer above both, for ink, speed lines or a canvas. It is thrown away afterwards. */
  readonly over: HTMLElement
}

export interface Transition {
  readonly ms: number
  /** Draws one moment. `at` runs from 0 to 1, and the same `at` always looks the same. */
  readonly draw: (at: number, pictures: Pictures) => void
}

const TRANSITIONS: Partial<Record<SceneName, Transition>> = {}

/** Browsers stop drawing a page that nobody sees. After this much extra time the change is finished anyway. */
const SPARE_MS = 150

export class Changes {
  private readonly place: HTMLElement
  private readonly transitions: Partial<Record<SceneName, Transition>>
  private current: HTMLElement | null = null
  private end: (() => void) | null = null

  constructor(place: HTMLElement, transitions = TRANSITIONS) {
    this.place = place
    this.transitions = transitions
  }

  /** Shows `to` from now on. If an earlier change is still playing it ends at once: the newest view always wins. `gone` is called when the old view has left. */
  show(to: HTMLElement, scene: SceneName, gone: () => void = () => {}): void {
    this.finish()
    const from = this.current
    this.current = to
    this.place.append(to)
    if (!from) return
    from.inert = true

    const over = el('div', 'over')
    let frame = 0
    let late: ReturnType<typeof setTimeout> | undefined
    this.end = () => {
      this.end = null
      cancelAnimationFrame(frame)
      clearTimeout(late)
      from.remove()
      over.remove()
      from.removeAttribute('style')
      to.removeAttribute('style')
      gone()
    }

    const transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : this.transitions[scene]
    if (!transition) { this.end(); return }
    this.place.append(over)
    const start = performance.now()
    const draw = () => {
      const at = Math.min(1, (performance.now() - start) / transition.ms)
      // A transition that breaks must never take the game with it.
      try { transition.draw(at, { from, to, over }) } catch (error) { console.error(error); this.finish(); return }
      if (at < 1) frame = requestAnimationFrame(draw)
      else this.finish()
    }
    late = setTimeout(() => this.finish(), transition.ms + SPARE_MS)
    draw()
  }

  /** Jumps to the end of a change that is still playing. */
  finish(): void { this.end?.() }
}
