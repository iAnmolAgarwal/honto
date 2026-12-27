import '../shared/theme.css'
import './leaderboard.css'
import { ROUNDS, type DayEntry, type LeaderboardView, type Run } from '../game/contract'
import { keepAwake } from '../shared/awake'
import { connect } from '../shared/connect'
import { booth, el } from '../shared/dom'
import { picture } from '../shared/pictures'
import { qrCode } from '../shared/qr'
import { newRun, rowsOf } from './rows'

const FRESH_MS = 30_000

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
      forget = setTimeout(() => { fresh = null; draw(view) }, FRESH_MS)
    }
    draw(last)
  },
  onStatus: (status) => { notice.textContent = 'Reconnecting. Nothing is lost.'; notice.hidden = status === 'live' },
})

function draw({ today, runs, live, joinUrl }: LeaderboardView): void {
  const rows = rowsOf(today, fresh).map((entry) => row(entry, entry.rank === fresh?.rank))
  board.replaceChildren(
    el('h1', 'big', 'Today’s best'),
    rows.length > 0 ? el('ol', '', ...rows) : el('p', 'empty', 'Nobody has finished a run yet. Be the first.'),
  )
  side.replaceChildren(painted, el('p', 'question big', 'Truth or lie?'), live ? running(live) : el('p', 'runs', runs === 0 ? '' : `${runs} ${runs === 1 ? 'run' : 'runs'} today`), qrCode(joinUrl))
}

function row({ rank, badge, survived }: DayEntry, isNew: boolean): HTMLElement {
  const name = el('span', 'who', badge.name)
  name.style.color = badge.colour
  return el('li', isNew ? 'new' : '', el('span', 'rank', String(rank)), name, el('b', 'big', `${survived}/${ROUNDS}`))
}

function running({ runner, marks, round }: Run): HTMLElement {
  const name = el('b', '', runner.name)
  name.style.color = runner.colour
  return el('div', 'live', el('p', '', 'Running now'), name, el('div', 'marks', ...Array.from({ length: ROUNDS }, (_, i) => el('i', marks[i] ?? ''))), el('p', '', `Round ${round} of ${ROUNDS}`))
}
