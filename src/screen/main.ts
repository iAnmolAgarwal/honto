import '../shared/theme.css'
import './stage.css'
import { BOOTH_PACE } from '../game/state'
import { keepAwake } from '../shared/awake'
import { connect } from '../shared/connect'
import { booth, el } from '../shared/dom'
import { loadSounds, muteButton } from '../shared/sound'
import { Stage } from './stage'

const HINT_MS = 12_000

const stage = new Stage({ alone: false, pace: BOOTH_PACE })
const notice = el('p', 'notice', 'Connecting')
const mute = muteButton()
document.body.append(stage.element, mute)
stage.element.append(notice)
loadSounds()
keepAwake()

let live = false
/** Browsers allow full screen and sound only after a click, so whoever sets up the booth is told once. */
let hint = document.fullscreenEnabled
setTimeout(() => { hint = false; say() }, HINT_MS)
document.addEventListener('click', () => {
  hint = false
  say()
  if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => { /* it plays in a window as well */ })
})

function say(): void {
  notice.textContent = live ? 'Click once for full screen and sound' : 'Reconnecting. Nothing is lost.'
  notice.hidden = live && !hint
}

connect({
  role: 'screen',
  booth: booth(),
  onView: (view) => stage.show(view),
  onStatus: (status) => { live = status === 'live'; say() },
})
