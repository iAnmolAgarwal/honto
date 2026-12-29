import '../shared/theme.css'
import './stage.css'
import '../shared/worlds.css'
import { keepClear } from '../friends/beside'
import { forget, recall } from '../friends/own'
import { BOOTH_PACE } from '../game/state'
import { keepAwake } from '../shared/awake'
import { connect, publicServer, type Refusal, type Status } from '../shared/connect'
import { booth, el } from '../shared/dom'
import { loadSounds, muteButton, soundOn } from '../shared/sound'
import { calmStyles } from '../shared/calm'
import { dress } from '../shared/world'
import { privateControls } from '../friends/private-controls'
import { Stage } from './stage'

const HINT_MS = 12_000
const PROBLEMS: Readonly<Record<Exclude<Status | Refusal, 'live'>, string>> = {
  'reconnecting': 'Reconnecting. Nothing is lost.',
  'opened-elsewhere': 'This screen is open somewhere else.',
  'no-booth': 'There is no game at this address.',
  'wrong-key': 'There is no game at this address.',
  'over': 'This game is closed.',
  'too-fast': 'Load this page again.',
  'full': 'Too many big screens are open. Close one.',
}
/** A host's phone that is locked for a moment is not worth a word. */
const HOST_GONE_MS = 5000
const asked = new URLSearchParams(location.search)
/** The host's window is on the same computer, and full screen would hide it. */
const HOST_BESIDE = asked.has('window')

dress()
calmStyles()
const stage = new Stage({ alone: false, pace: BOOTH_PACE })
const notice = el('p', 'notice', 'Connecting')
const mute = muteButton()
document.body.append(stage.element, mute)
stage.element.append(notice)
if (HOST_BESIDE) keepClear(booth())
void loadSounds({ onChange: () => say() })
keepAwake()

let status: Status | Refusal = 'reconnecting'
/** On the public site: nobody has led this game for a while, so a way back to the host's code is shown. */
let noHost = false
let missing: ReturnType<typeof setTimeout> | undefined
/** Browsers allow full screen and sound only after a click, so whoever sets up the booth is told once. */
let hint = true
/** Nobody is playing yet, so the note may stay up until the click has come. */
let waiting = true
setTimeout(() => { hint = false; say() }, HINT_MS)
if (publicServer()) privateControls(mute, HOST_BESIDE)
document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('button,a')) return
  if (!document.fullscreenElement && !HOST_BESIDE) void document.documentElement.requestFullscreen?.().catch(() => { /* it plays in a window as well */ })
})

function say(): void {
  if (status === 'live' && noHost) {
    notice.textContent = 'This game has no host. '
    // Only the window that opened the booth knows the code.
    if (recall()?.booth === booth()) {
      const back = el('a', '', 'Show the host’s code')
      back.href = '/friends'
      back.style.color = 'inherit'
      notice.append(back)
    }
    notice.hidden = false
    return
  }
  notice.textContent = status !== 'live' ? PROBLEMS[status] : HOST_BESIDE ? 'Click once for sound' : 'Click once for full screen and sound'
  notice.hidden = status === 'live' && (soundOn() || (!hint && !waiting))
}

/** On the public site a big screen without a game goes where one can be opened. The music of a game that is over stops with it. */
const openAnother = (): void => location.replace('/friends')

if (publicServer() && !asked.get('booth')) openAnother()
else connect({
  role: 'screen',
  booth: booth(),
  onView: (view, _clock, elapsed) => { waiting = view.kind === 'title' || view.kind === 'lobby'; stage.show(view, elapsed); say() },
  onHost: (here) => {
    clearTimeout(missing)
    if (here) { noHost = false; say() } else missing = setTimeout(() => { noHost = true; say() }, HOST_GONE_MS)
  },
  onStatus: (next) => {
    status = next
    say()
    if (!publicServer() || (next !== 'over' && next !== 'no-booth')) return
    if (next === 'no-booth' && recall()?.booth === booth()) forget()
    openAnother()
  },
})
