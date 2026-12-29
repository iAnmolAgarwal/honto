import '../shared/theme.css'
import './host.css'
import type { HelpAction, HostView } from '../game/contract'
import { tellPlace } from '../friends/beside'
import { recall } from '../friends/own'
import { leaderboardAddress, leaderboardLink } from '../leaderboard/link'
import { keepAwake } from '../shared/awake'
import { connect, publicServer, type Refusal, type Status } from '../shared/connect'
import { booth, button, el } from '../shared/dom'

/** None of these can be undone, so each needs a finger held on it. Clearing the day needs the longest. */
const HELP: Readonly<Record<HelpAction, { readonly title: string; readonly text: string; readonly holdMs: number }>> = {
  'pick-again': { title: 'Pick someone else', text: 'They can’t come, or don’t want to.', holdMs: 1000 },
  'ask-next-guesser': { title: 'Ask the next guesser', text: 'They don’t answer, or didn’t come.', holdMs: 1000 },
  'hand-over': { title: 'End this game', text: 'The runner is gone. The best guesser plays next. This game isn’t counted.', holdMs: 1500 },
  'reset-booth': { title: 'Clear the whole day', text: 'Ends the game and empties today’s leaderboard.', holdMs: 3000 },
}

const SETTLE_MS = 550

/** What stands on the page instead of the game. With `reload` the big button loads the page again. */
interface Problem { readonly now: string; readonly note: string; readonly reload?: true }
const NETWORK = publicServer() ? 'your internet' : 'the Wi-Fi'
const NO_KEY: Problem = { now: 'This link has no host key', note: publicServer() ? 'Scan the host’s code again.' : 'Open the host link from the booth computer.' }
const PROBLEMS: Readonly<Record<Exclude<Status | Refusal, 'live'>, Problem>> = {
  'reconnecting': { now: 'Reconnecting', note: `Nothing is lost. Check ${NETWORK} if this doesn’t go away.` },
  'opened-elsewhere': { now: 'The host is on another device now', note: 'Do you want to lead the game here?', reload: true },
  'no-booth': { now: 'No game at this address', note: publicServer() ? 'Scan the host’s code again.' : 'Open the host link from the booth computer.' },
  'wrong-key': { now: 'This host link is wrong', note: publicServer() ? 'Scan the host’s code again.' : 'Open the host link from the booth computer.' },
  'over': { now: 'This game is closed', note: 'Nobody played for a long time. The big screen can open a new one.' },
  'too-fast': { now: 'Too many taps', note: 'Nothing is lost.', reload: true },
  'full': { now: 'Too many devices', note: 'This page tries again by itself.' },
}

/** From the link, or from the window that opened this booth. */
const key = new URLSearchParams(location.hash.slice(1)).get('key') ?? ownKey() ?? ''
const now = el('p', 'now')
const note = el('p', 'note')
const warning = el('p', 'warning')
const next = button('next big', () => {
  if (problem()?.reload) location.reload()
  else if (view?.button.command) { line.send({ kind: view.button.command }); rest() }
})
const pause = button('', () => line.send({ kind: 'pause' }), 'PAUSE')
const help = button('', () => { sheet.showModal() }, 'HELP')
const explained = el('div', 'explained')
const actions = el('div', 'actions')
const board = leaderboardLink(booth(), 'board', el('b', '', 'Leaderboard for a second monitor'), el('span', '', leaderboardAddress(location.host, booth())))
const sheet = el('dialog', 'sheet', el('div', 'panel', explained, actions, board))
document.body.append(el('main', 'panel', now, next, note, warning, el('div', 'two', pause, help)), sheet)
warning.role = 'status'
// Listened for on the whole window, because the held button may be gone by the time the finger lifts.
for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, () => letGo())

let view: HostView | null = null
let status: Status | Refusal | 'connecting' = 'connecting'
let offered = ''
let told = ''
let letGo = (): void => {}
let resting: ReturnType<typeof setTimeout> | null = null
keepAwake()
tellPlace(booth())

const line = key
  ? connect({ role: 'host', booth: booth(), key, onView: (sent) => { view = sent; show() }, onStatus: (next) => { status = next === 'reconnecting' && !view ? 'connecting' : next; show() } })
  : { send() {} }
show()

function ownKey(): string | undefined {
  const own = recall()
  return own?.booth === booth() ? own.key : undefined
}

function problem(): Problem | null {
  if (!key) return NO_KEY
  if (status === 'connecting' || (status === 'live' && !view)) return { now: 'Connecting', note: `Still not connected? Check ${NETWORK} and the host link.` }
  return status === 'live' ? null : PROBLEMS[status]
}

function show(): void {
  const wrong = problem()
  now.textContent = wrong?.now ?? view!.now
  note.textContent = wrong?.note ?? view!.note
  const label = wrong ? (wrong.reload ? 'USE THIS ONE' : 'WAIT') : view!.button.label
  if (label !== next.textContent) rest()
  next.textContent = label
  next.classList.toggle('waiting', wrong ? !wrong.reload : view!.button.command === null)
  next.disabled = next.classList.contains('waiting') || resting !== null
  warning.textContent = wrong ? '' : view!.warning
  warning.hidden = !warning.textContent
  pause.disabled = wrong !== null || !view!.canPause
  help.disabled = wrong !== null
  if (wrong) { letGo(); sheet.close(); return }

  // These lines may get longer, so they wait for a finger that is holding a button below them.
  const words = view!.explained
  if (words.join() !== told && !actions.querySelector('.held')) { told = words.join(); explained.replaceChildren(...words.map((line) => el('p', '', line))) }
  // Drawn again only when the list changes, so a finger that is holding a button isn't interrupted.
  const list = view!.help.join()
  if (list === offered) return
  offered = list
  letGo()
  actions.replaceChildren(el('p', '', 'Press and hold'), ...view!.help.map(holdButton), button('back', () => sheet.close(), 'BACK TO THE GAME'))
}

/** The server ignores a press this soon after a change, because it was meant for the button that was there before. So does the button. */
function rest(): void {
  if (resting) clearTimeout(resting)
  next.disabled = true
  resting = setTimeout(() => { resting = null; show() }, SETTLE_MS)
}

function holdButton(action: HelpAction): HTMLButtonElement {
  const { title, text, holdMs } = HELP[action]
  const node = button(`hold ${action === 'reset-booth' ? 'grave' : ''}`, () => {}, el('b', '', title), el('span', '', text))
  node.style.setProperty('--time', `${holdMs}ms`)
  let timer: ReturnType<typeof setTimeout> | undefined
  const start = () => {
    letGo()
    letGo = stop
    node.classList.add('held')
    timer = setTimeout(() => { stop(); line.send({ kind: 'help', action }); sheet.close() }, holdMs)
  }
  const stop = () => { clearTimeout(timer); node.classList.remove('held') }
  node.addEventListener('pointerdown', start)
  for (const end of ['pointerleave', 'blur'] as const) node.addEventListener(end, stop)
  node.addEventListener('keydown', (event) => { if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) start() })
  node.addEventListener('keyup', stop)
  node.addEventListener('contextmenu', (event) => event.preventDefault())
  return node
}
