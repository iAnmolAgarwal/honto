import '../shared/theme.css'
import './stage.css'
import '../shared/worlds.css'
import { BOOTH_PACE } from '../game/state'
import { keepAwake } from '../shared/awake'
import { connect } from '../shared/connect'
import { booth, el } from '../shared/dom'
import { loadSounds, muteButton, soundOn } from '../shared/sound'
import { calmStyles } from '../shared/calm'
import { dress } from '../shared/world'
import { Stage } from './stage'

const HINT_MS = 12_000

dress()
calmStyles()
const stage = new Stage({ alone: false, pace: BOOTH_PACE })
const notice = el('p', 'notice', 'Connecting')
const mute = muteButton()
document.body.append(stage.element, mute)
stage.element.append(notice)
void loadSounds({ onChange: () => say() })
keepAwake()

let live = false
/** Browsers allow full screen and sound only after a click, so whoever sets up the booth is told once. */
let hint = true
/** Nobody is playing yet, so the note may stay up until the click has come. */
let waiting = true
setTimeout(() => { hint = false; say() }, HINT_MS)
document.addEventListener('click', () => {
  if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => { /* it plays in a window as well */ })
})

function say(): void {
  notice.textContent = live ? 'Click once for full screen and sound' : 'Reconnecting. Nothing is lost.'
  notice.hidden = live && (soundOn() || (!hint && !waiting))
}

connect({
  role: 'screen',
  booth: booth(),
  onView: (view, _clock, elapsed) => { waiting = view.kind === 'title' || view.kind === 'lobby'; stage.show(view, elapsed); say() },
  onStatus: (status) => { live = status === 'live'; say() },
})
