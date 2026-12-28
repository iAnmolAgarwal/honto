/** The giant on the first screen, alive: its eye burns, it breathes, and it notices you. Under it lies the same drawing, for less motion and for a browser that can't draw it. */
import type { Scene } from '../screen/scenes'
import { calm } from '../shared/calm'
import { el } from '../shared/dom'
import { picture } from '../shared/pictures'
import type { LivingTitle } from './title.js'

export function livingTitle(): Scene {
  const canvas = el('canvas')
  canvas.hidden = true
  const element = el('div', 'scene at-face', picture('giant'), canvas)
  let giant: LivingTitle | null = null
  let playing = false
  let loading: Promise<void> | null = null
  const giveUp = () => { giant = null; canvas.hidden = true }
  const wake = () => { if (giant && playing) { canvas.hidden = false; giant.start() } }

  const load = async () => {
    const { create } = await import('./title.js')
    const made = create(canvas, { url: (file) => `/pictures/${file}`, fallback: giveUp })
    giant = made
    await made.ready
    wake()
  }
  return {
    element,
    play() {
      playing = true
      if (calm()) return
      wake()
      loading ??= load().catch((error: unknown) => { console.error(error); giveUp() })
    },
    stop() { playing = false; giant?.stop() },
  }
}
