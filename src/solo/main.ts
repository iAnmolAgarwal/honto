/** The front page: one person against spirits, with no server. The whole game runs here. */
import '../shared/theme.css'
import '../screen/stage.css'
import '../shared/worlds.css'
import './solo.css'
import { menu } from './menu'
import type { Side } from '../game/contract'
import { newSolo, soloChoice, soloChoose, soloHearsIn, soloPlayAgain, soloSkip, soloTick, soloView, soloWake } from '../game/solo'
import { SOLO_PACE, type State } from '../game/state'
import { Stage } from '../screen/stage'
import type { Step } from '../screen/turns'
import { keepAwake } from '../shared/awake'
import { button, el } from '../shared/dom'
import { browserScores } from '../shared/scores'
import { extraSound, loadSounds, muteButton, pauseSound, resumeSound } from '../shared/sound'
import { calmStyles } from '../shared/calm'
import { dress } from '../shared/world'
import { keepOffline } from './keep'

/** A key held down, or the second half of a double click, must not run on into the next screen. */
const SETTLE_MS = 350
/** On a slow line somebody waits for the opening, but never longer than this. Without it the still picture tells it. */
const PATIENCE_MS = 10_000
/** A round needs its pictures, or the big moment would be empty. This only ends the wait on a line that has stopped answering. */
const ROUND_PATIENCE_MS = 45_000

dress()
calmStyles()
const scores = browserScores(storage())
let game: State | null = null
let timer: ReturnType<typeof setTimeout> | undefined
/** A choice that was made too early to count, waiting until it does. */
let early: ReturnType<typeof setTimeout> | undefined
// The game keeps absolute deadlines. Subtract breaks from its clock, including the
// half second in which a player can still change an early choice.
let pending: Side | null = null
let frozen: number | null = null
let breaks = 0
const now = () => (frozen ?? Date.now()) - breaks
let changedAt = 0
let kind = ''
let loading = false
let awake = false
/** Somebody wants to go on to a round that isn't here yet. */
let waits: object | null = null

const stage = new Stage({ alone: true, pace: SOLO_PACE, onChoose: choose })
const play = button('go big', begin, 'Play alone')
const again = button('go again big', begin, 'Play again')
const skip = button('skip', next, 'Skip')
const keys = el('p', 'keys', 'Press ← or →, or click')
const hasKeys = !matchMedia('(pointer: coarse)').matches
const menus = menu({ pause, resume, restart, title })
menus.home.prepend(play)
stage.controls.append(menus.home, again, menus.end, menus.pause, skip, keys)
document.body.append(stage.element, muteButton())
// A translated or wrapped label must never cover the painted title on a phone.
new ResizeObserver(([entry]) => {
  const height = entry?.borderBoxSize[0]?.blockSize
  if (height) stage.element.style.setProperty('--menu-height', height + 'px')
}).observe(menus.home)
void loadSounds({ quietWhenHidden: true })
stage.show({ kind: 'title', joinUrl: '' })
showControls()

document.addEventListener('keydown', (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
  if (menus.open) return // Native dialog handles Escape.
  if (event.key === 'Escape' && game && kind !== 'ending') { event.preventDefault(); menus.stop(false) }
  else if (event.key === 'ArrowLeft') choose('left')
  else if (event.key === 'ArrowRight') choose('right')
  else if ((event.key === 'Enter' || event.key === ' ') && !(event.target instanceof Element && event.target.closest('button,a'))) next()
})
// A stray click must not wipe the final score, so playing again takes the button or a key.
stage.element.addEventListener('click', (event) => { if (game && kind !== 'ending' && !(event.target instanceof Element && event.target.closest('button,a'))) next() })

/** Whatever the page is waiting for: start, go past the opening or the rule, or play again. Never a choice of tower. */
function next(): void {
  if (menus.open || !settled()) return
  if (!game || kind === 'ending') begin()
  else {
    const skip = (run: State) => soloSkip(run, now(), Math.random)
    // The second half of a double tap skips nothing.
    if (skip(game).stage.kind === game.stage.kind) return
    stage.skips()
    onward(skip)
  }
}

const patiently = (ready: Promise<void>, ms: number): Promise<void> => Promise.race([ready, new Promise<void>((resolve) => { setTimeout(resolve, ms) })])

function begin(): void {
  if (menus.open || !settled() || loading) return
  if (game) update(soloPlayAgain(game, now(), Math.random))
  else open()
}

/** A new game from its opening. The rest of the game arrives while that plays, so only the opening itself is waited for: whoever started without it would miss its beginning. */
function open(begun = (): void => {}): void {
  loading = true
  menus.home.inert = true
  waits = null
  stage.touch()
  if (!awake) { awake = true; keepAwake() }
  play.textContent = 'Loading'
  play.disabled = true
  void patiently(stage.opens(), PATIENCE_MS).then(() => {
    loading = false
    menus.home.inert = false
    play.disabled = false
    play.textContent = 'Play alone'
    if (!history.state?.solo) history.pushState({ solo: true }, '')
    update(newSolo(scores, now(), Math.random))
    begun()
  })
}

/** Where the game stands, if it may have to wait there for its pictures. */
const step = (): Step | null => (kind === 'rule' || kind === 'picking' ? kind : kind === 'faceoff' && game && soloChoice(game) ? kind : null)

/** Moves the game on, once nothing will be missing. Whoever watches the opening never notices, but somebody may skip it on a slow line. Then the rule waits, and what is guessed there is made sure of twice: before the towers open and before the leap. */
function onward(move: (run: State) => State): void {
  if (!game || waits) return
  const from = step()
  if (!from || stage.ready(from)) { update(move(game)); return }
  const mine = waits = {}
  showControls()
  void patiently(stage.hurry(from), ROUND_PATIENCE_MS).then(() => {
    if (waits !== mine) return
    waits = null
    showControls()
    // After a pause the clock moves the game on by itself.
    if (game && frozen === null) update(move(game))
  })
}

function choose(side: Side): void {
  if (frozen !== null || !game || kind !== 'faceoff' || soloChoice(game) || !settled()) return
  clearTimeout(early)
  const wait = soloHearsIn(game, now())
  // The player meant it, so it counts as soon as it can. Until then another key still changes it.
  pending = wait > 0 ? side : null
  if (wait > 0) { stage.choose(side); early = setTimeout(() => choose(side), wait); return }
  extraSound('choice-locked')
  update(soloChoose(game, side, now(), Math.random))
}

const settled = (): boolean => now() - changedAt >= SETTLE_MS

function update(changed: State): void {
  game = changed
  const view = soloView(game)
  if (view.kind !== kind) { kind = view.kind; changedAt = now() }
  if (kind === 'ending') keepOffline()
  stage.show(view)
  stage.choose(pending ?? soloChoice(game))
  showControls()
  clearTimeout(timer)
  const wake = soloWake(game)
  if (wake === null) return
  // The board goes on by itself, but nothing here hurries the giant.
  const wait = view.kind === 'board' ? stage.busyFor() : 0
  timer = setTimeout(() => onward((run) => soloTick(run, scores, now(), Math.random)), Math.max(wait, wake - now()))
}

function showControls(): void {
  menus.show(!game, kind === 'ending')
  again.hidden = kind !== 'ending'
  skip.hidden = kind !== 'opening' && kind !== 'rule'
  skip.disabled = waits !== null
  skip.textContent = waits ? 'Loading' : 'Skip'
  // The towers are buttons that say LEFT and RIGHT, so only the keys need a word, and only once.
  keys.hidden = !(hasKeys && game?.stage.kind === 'faceoff' && game.stage.run.played.length === 0)
}

function pause(): void {
  frozen = Date.now()
  clearTimeout(timer)
  clearTimeout(early)
  pauseSound()
  stage.show({ kind: 'paused' })
}

function unfreeze(): void {
  if (frozen === null) return
  breaks += Date.now() - frozen
  frozen = null
}

function resume(): void {
  unfreeze()
  if (game) update(game)
  resumeSound()
  if (pending) choose(pending)
}

function restart(): void {
  pending = waits = null
  unfreeze()
  // Even restarting during the opening must give the story a fresh start. The title stays up for as long as the opening needs to be ready again.
  game = null
  kind = ''
  stage.show({ kind: 'title', joinUrl: '' })
  showControls()
  open(resumeSound)
}

function title(): void {
  pending = waits = null
  unfreeze()
  game = null
  kind = ''
  changedAt = now()
  stage.show({ kind: 'title', joinUrl: '' })
  resumeSound()
  showControls()
  if (history.state?.solo) history.back()
}

// One history entry per run, including retries. Back during a live run asks first.
addEventListener('popstate', () => {
  if (!game) { menus.shut(); return }
  if (kind === 'ending') { title(); return }
  history.pushState({ solo: true }, '')
  menus.stop(true)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && kind !== 'ending' && !menus.open) menus.stop(false)
})

/** Some browsers throw when storage is blocked. The game then forgets its scores and works. */
function storage(): Pick<Storage, 'getItem' | 'setItem'> {
  try { return localStorage } catch { return { getItem: () => null, setItem: () => {} } }
}
