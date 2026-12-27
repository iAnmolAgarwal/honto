/**
 * The places where sound goes. Every moment of the game fires exactly one of these names, on the page that shows it.
 * To add a sound, put the file in public/sounds and name it in FILES. Nothing else has to change.
 */
import { el } from './dom'

export type Moment =
  | 'waiting' | 'lobby' | 'someone-joined' | 'opening' | 'rule'
  | 'giant-searches' | 'giant-picks' | 'stranger-knows'
  | 'says-left' | 'says-right' | 'choice-locked'
  | 'leap' | 'lie-caught' | 'truth-believed' | 'lie-believed' | 'truth-doubted'
  | 'crowd-result' | 'new-round' | 'comeback' | 'no-more-falls'
  | 'win' | 'legend' | 'came-back' | 'run-ended' | 'next-player' | 'paused'

const FILES: Partial<Record<Moment, string>> = {}

const KEY = 'honto-muted'
let muted = read()
const loaded = new Map<Moment, HTMLAudioElement>()

/** Gets every sound at the start, so which file is fetched when can't tell anybody anything. */
export function loadSounds(): void {
  for (const [moment, file] of Object.entries(FILES) as [Moment, string][]) {
    const audio = new Audio(`/sounds/${file}`)
    audio.preload = 'auto'
    loaded.set(moment, audio)
  }
}

export function sound(moment: Moment): void {
  dispatchEvent(new CustomEvent<Moment>('honto-moment', { detail: moment }))
  const audio = loaded.get(moment)
  if (!audio || muted) return
  audio.currentTime = 0
  audio.play().catch(() => { /* the browser wants a click first, and the game goes on without the sound */ })
}

export function muteButton(): HTMLButtonElement {
  const node = el('button', 'mute')
  node.type = 'button'
  node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path class="waves" d="M16 9q2 3 0 6M19 6q4 6 0 12"/><path class="cross" d="M16 9l6 6M22 9l-6 6"/></svg>'
  const show = () => { node.ariaPressed = String(muted); node.ariaLabel = 'Mute' }
  const flip = () => {
    muted = !muted
    for (const audio of loaded.values()) audio.muted = muted
    try { localStorage.setItem(KEY, String(muted)) } catch { /* it still works until the page closes */ }
    show()
  }
  node.addEventListener('click', (event) => { event.stopPropagation(); flip() })
  addEventListener('keydown', (event) => { if (event.key.toLowerCase() === 'm' && !event.repeat) flip() })
  show()
  return node
}

function read(): boolean {
  try { return localStorage.getItem(KEY) === 'true' } catch { return false }
}
