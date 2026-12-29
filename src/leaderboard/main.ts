import '../shared/theme.css'
import './leaderboard.css'
import '../shared/worlds.css'
import { ROUNDS, type DayEntry, type LeaderboardView, type Run } from '../game/contract'
import { keepAwake } from '../shared/awake'
import { connect, type Refusal, type Status } from '../shared/connect'
import { booth, el } from '../shared/dom'
import { picture } from '../shared/pictures'
import { qrCode } from '../shared/qr'
import { calmStyles } from '../shared/calm'
import { dress } from '../shared/world'
import { newRun, rowsOf } from './rows'

const FRESH_MS = 30_000
const PROBLEMS: Readonly<Record<Exclude<Status | Refusal, 'live'>, string>> = {
  'reconnecting': 'Reconnecting. Nothing is lost.',
  'opened-elsewhere': 'This leaderboard is open somewhere else.',
  'no-booth': 'There is no game at this address.',
  'wrong-key': 'There is no game at this address.',
  'over': 'This game is closed.',
  'too-fast': 'Load this page again.',
  'full': 'Too many leaderboards are open. Close one.',
}

dress()
calmStyles()
const board = el('main', 'board')
const side = el('aside', 'side')
const notice = el('p', 'notice', 'Connecting')
const painted = picture('title')
painted.alt = '本当'
painted.className = 'painted'
const giant = picture('giant')
giant.className = 'giant'
document.body.append(el('div', 'wall', giant, board, side, notice))
keepAwake()

let last: LeaderboardView | null = null
let drawn = ''
let fresh: DayEntry | null = null
let forget: ReturnType<typeof setTimeout> | undefined

connect({
  role: 'leaderboard',
  booth: booth(),
  onView: (view) => {
    const ended = newRun(last, view)
    last = view
    if (ended) {
      fresh = ended
      clearTimeout(forget)
      forget = setTimeout(() => { fresh = null; draw(last!) }, FRESH_MS)
    }
    draw(view, ended !== null)
  },
  onStatus: (status) => {
    notice.hidden = status === 'live'
    if (status !== 'live') notice.textContent = PROBLEMS[status]
  },
})

function draw(view: LeaderboardView, justEnded = false): void {
  // The server sends the same view again at every new stage. Only a real change may move anything.
  const key = JSON.stringify([view, fresh])
  if (key === drawn) return
  drawn = key
  const { today, runs, live, joinUrl } = view
  const rows = rowsOf(today, fresh).map((entry) => row(entry, entry.rank === fresh?.rank ? (justEnded ? 'new stamp' : 'new') : ''))
  board.replaceChildren(
    el('h1', 'big', 'Today’s best'),
    rows.length > 0 ? el('ol', '', ...rows) : el('p', 'empty', 'No scores yet. Be the first.'),
  )
  side.replaceChildren(painted, el('p', 'question big', 'Truth or lie?'), live ? running(live) : el('p', 'runs', runs === 0 ? '' : `${runs} ${runs === 1 ? 'game' : 'games'} today`), qrCode(joinUrl))
}

function row({ rank, badge, survived }: DayEntry, look: string): HTMLElement {
  const name = el('span', 'who', badge.name)
  name.style.color = badge.colour
  return el('li', look, el('span', 'rank', String(rank)), name, el('b', 'big', `${survived}/${ROUNDS}`))
}

function running({ runner, marks }: Run): HTMLElement {
  const name = el('b', '', runner.name)
  name.style.color = runner.colour
  return el('div', 'live', el('p', '', 'Playing now'), name, el('div', 'marks', ...Array.from({ length: ROUNDS }, (_, i) => el('i', marks[i] ?? ''))))
}
