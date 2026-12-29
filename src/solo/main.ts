/** The front page: one person against spirits, with no server. The whole game runs here. */
import '../shared/theme.css'
import '../screen/stage.css'
import '../shared/worlds.css'
import './solo.css'
import type { Side } from '../game/contract'
import { newSolo, soloChoice, soloChoose, soloHearsIn, soloPlayAgain, soloSkip, soloTick, soloView, soloWake } from '../game/solo'
import { SOLO_PACE, type State } from '../game/state'
import { fetchFilms } from '../screen/films'
import { Stage } from '../screen/stage'
import { keepAwake } from '../shared/awake'
import { button, el } from '../shared/dom'
import { browserScores } from '../shared/scores'
import { extraSound, loadSounds, muteButton } from '../shared/sound'
import { calmStyles } from '../shared/calm'
import { dress, WORLD, WORLDS } from '../shared/world'

/** A key held down, or the second half of a double click, must not run on into the next screen. */
const SETTLE_MS = 350
const PATIENCE_MS = 10_000

dress()
calmStyles()
const scores = browserScores(storage())
let game: State | null = null
let timer: ReturnType<typeof setTimeout> | undefined
/** A choice that was made too early to count, waiting until it does. */
let early: ReturnType<typeof setTimeout> | undefined
let changedAt = 0
let kind = ''
let loading = false
/** The opening and the films have arrived, or have been waited for long enough. */
let opened = false

const stage = new Stage({ alone: true, pace: SOLO_PACE, onChoose: choose })
const play = button('go big', begin, 'Play')
const again = button('go again big', begin, 'Play again')
const skip = button('skip', next, 'Skip')
const keys = el('p', 'keys', 'Press ← or →, or click')
const hasKeys = !matchMedia('(pointer: coarse)').matches
stage.controls.append(play, again, skip, keys)
document.body.append(stage.element, muteButton())
const loaded = Promise.allSettled([loadSounds({ quietWhenHidden: true }), fetchFilms(WORLDS[WORLD].films)])
// Everything is in its place before the tap, because an iPhone opens a video only while it handles one.
void loaded.then(() => stage.ready())
stage.show({ kind: 'title', joinUrl: '' })
showControls()

document.addEventListener('keydown', (event) => {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
  if (event.key === 'ArrowLeft') choose('left')
  else if (event.key === 'ArrowRight') choose('right')
  else if ((event.key === 'Enter' || event.key === ' ') && !(event.target instanceof HTMLButtonElement)) next()
})
// A stray click must not wipe the final score, so playing again takes the button or a key.
stage.element.addEventListener('click', (event) => { if (kind !== 'ending' && !(event.target instanceof Element && event.target.closest('button'))) next() })

/** Whatever the page is waiting for: start, go past the opening or the rule, or play again. Never a choice of tower. */
function next(): void {
  if (!settled()) return
  if (!game || kind === 'ending') begin()
  else update(soloSkip(game, Date.now(), Math.random))
}

function begin(): void {
  if (!settled() || loading) return
  if (!opened) {
    // On a slow line they may still be on their way. They are worth a few seconds, but never more.
    loading = true
    stage.touch()
    keepAwake()
    play.textContent = 'Loading'
    play.disabled = true
    void Promise.race([stage.ready(), new Promise((resolve) => { setTimeout(resolve, PATIENCE_MS) })]).then(() => { loading = false; opened = true; begin() })
    return
  }
  update(game ? soloPlayAgain(game, Date.now(), Math.random) : newSolo(scores, Date.now(), Math.random))
}

function choose(side: Side): void {
  if (!game || kind !== 'faceoff' || soloChoice(game) || !settled()) return
  clearTimeout(early)
  const wait = soloHearsIn(game, Date.now())
  // The player meant it, so it counts as soon as it can. Until then another key still changes it.
  if (wait > 0) { stage.choose(side); early = setTimeout(() => choose(side), wait); return }
  extraSound('choice-locked')
  update(soloChoose(game, side, Date.now(), Math.random))
}

const settled = (): boolean => Date.now() - changedAt >= SETTLE_MS

function update(changed: State): void {
  game = changed
  const view = soloView(game)
  if (view.kind !== kind) { kind = view.kind; changedAt = Date.now(); stage.show(view) } else stage.show(view)
  stage.choose(soloChoice(game))
  showControls()
  clearTimeout(timer)
  const wake = soloWake(game)
  if (wake === null) return
  // The board goes on by itself, but nothing here hurries the giant.
  const wait = view.kind === 'board' ? stage.busyFor() : 0
  timer = setTimeout(() => { if (game) update(soloTick(game, scores, Date.now(), Math.random)) }, Math.max(wait, wake - Date.now()))
}

function showControls(): void {
  play.hidden = game !== null
  again.hidden = kind !== 'ending'
  skip.hidden = kind !== 'opening' && kind !== 'rule'
  // The towers are buttons that say LEFT and RIGHT, so only the keys need a word, and only once.
  keys.hidden = !(hasKeys && game?.stage.kind === 'faceoff' && game.stage.run.played.length === 0)
}

/** Some browsers throw when storage is blocked. The game then forgets its scores and works. */
function storage(): Pick<Storage, 'getItem' | 'setItem'> {
  try { return localStorage } catch { return { getItem: () => null, setItem: () => {} } }
}

// The copy for playing offline comes last, so it doesn't slow down the first game.
if (import.meta.env.PROD && 'serviceWorker' in navigator) void loaded.then(() => navigator.serviceWorker.register(WORLD === 'ink' ? '/offline.js' : `/offline.js?world=${WORLD}`)).catch(() => { /* it still plays while online */ })
