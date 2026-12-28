import '../shared/theme.css'
import './host.css'
import type { HelpAction, HostView } from '../game/contract'
import { keepAwake } from '../shared/awake'
import { connect } from '../shared/connect'
import { booth, button, el } from '../shared/dom'

/** None of these can be undone, so each needs a finger held on it. Clearing the day needs the longest. */
const HELP: Readonly<Record<HelpAction, { readonly title: string; readonly text: string; readonly holdMs: number }>> = {
  'pick-again': { title: 'Pick someone else', text: 'They can’t come, or don’t want to.', holdMs: 1000 },
  'ask-next-guesser': { title: 'Ask the next guesser', text: 'This one doesn’t answer.', holdMs: 1000 },
  'hand-over': { title: 'End this game', text: 'The runner is gone. The best guesser plays next. This game isn’t counted.', holdMs: 1500 },
  'reset-booth': { title: 'Clear the whole day', text: 'Ends the game and empties today’s leaderboard.', holdMs: 3000 },
}

const SETTLE_MS = 550

const key = new URLSearchParams(location.hash.slice(1)).get('key') ?? ''
const now = el('p', 'now')
const note = el('p', 'note')
const warning = el('p', 'warning')
const next = button('next big', () => { if (view?.button.command) { line.send({ kind: view.button.command }); rest() } })
const pause = button('', () => line.send({ kind: 'pause' }), 'PAUSE')
const help = button('', () => { sheet.showModal() }, 'HELP')
const actions = el('div', 'panel')
const sheet = el('dialog', 'sheet', actions)
document.body.append(el('main', 'panel', now, next, note, warning, el('div', 'two', pause, help)), sheet)
warning.role = 'status'
// Listened for on the whole window, because the held button may be gone by the time the finger lifts.
for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, () => letGo())

let view: HostView | null = null
let live = false
let offered = ''
let letGo = (): void => {}
let resting: ReturnType<typeof setTimeout> | null = null
keepAwake()

const line = key
  ? connect({ role: 'host', booth: booth(), key, onView: (sent) => { view = sent; show() }, onStatus: (status) => { live = status === 'live'; show() } })
  : { send() {} }
show()

function show(): void {
  const problem = !key ? { now: 'This link has no host key', note: 'Open the host link from the booth computer.' }
    : !view ? { now: 'Connecting', note: 'No luck after a few seconds? Check the Wi-Fi and the host link.' }
    : !live ? { now: 'Reconnecting', note: 'Nothing is lost. Check the Wi-Fi if this doesn’t go away.' }
    : null
  now.textContent = problem?.now ?? view!.now
  note.textContent = problem?.note ?? view!.note
  const label = problem ? 'WAIT' : view!.button.label
  if (label !== next.textContent) rest()
  next.textContent = label
  next.classList.toggle('waiting', problem !== null || view!.button.command === null)
  next.disabled = next.classList.contains('waiting') || resting !== null
  warning.textContent = problem ? '' : view!.warning
  warning.hidden = !warning.textContent
  pause.disabled = problem !== null || !view!.canPause
  help.disabled = problem !== null
  if (problem) { letGo(); sheet.close(); return }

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
