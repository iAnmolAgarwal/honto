/**
 * A whole game for one person against spirits, with no server and no host. For the page a judge opens alone.
 *
 *   let game = newSolo(scores, Date.now(), Math.random)
 *   show(soloView(game)), then call soloTick again at soloWake(game)
 */
import { OPENING } from '../opening/cues'
import type { ScreenView, Side } from './contract'
import { nextTimer, newBooth, playAlone, step } from './machine'
import { SETTLE_MS, SOLO_PACE, type DayRun, type Random, type State } from './state'
import { screenView } from './views'

const YOU = 'you'
/** What a host would press, and how long to wait first. Stages not listed end by themselves or wait for the player. */
/** `opening`: the title has just been torn away. */
const PRESS_AFTER: Partial<Record<State['stage']['kind'], number>> = { opening: OPENING.faceOff + 400, rule: 5000, board: SETTLE_MS }
const REVEAL_AFTER = 300

/** Where the best scores are kept. In a browser that is `browserScores` from src/shared/scores.ts. */
export interface ScoreStore {
  load(): readonly DayRun[]
  save(runs: readonly DayRun[]): void
}

export function newSolo(scores: ScoreStore, now: number, random: Random): State {
  const joined = step(newBooth(now, SOLO_PACE), { kind: 'connect', id: YOU }, now, random)
  return playAlone({ ...joined, today: scores.load() }, YOU, now, random)
}

export const soloView = (game: State): ScreenView => screenView(game, '')

/** The side the player locked this round, or `null` while the game still waits for them. */
export const soloChoice = (game: State): Side | null => (game.stage.kind === 'faceoff' ? game.stage.choice?.side ?? null : null)

/** How many milliseconds until a choice counts. In the first half second the rules take every tap for the end of a double tap. */
export const soloHearsIn = (game: State, now: number): number => Math.max(0, game.stage.at + SETTLE_MS - now)

export const soloChoose = (game: State, side: Side, now: number, random: Random): State =>
  step(game, { kind: 'phone', id: YOU, tap: { version: game.version, message: { kind: 'choose', side } } }, now, random)

/** Skips the opening film or the rule. Does nothing anywhere else. */
export const soloSkip = (game: State, now: number, random: Random): State =>
  game.stage.kind === 'opening' || game.stage.kind === 'rule' ? pressNext(game, now, random) : game

/** From the score straight to round one. */
export const soloPlayAgain = (game: State, now: number, random: Random): State => (game.stage.kind === 'ending' ? playAlone(game, YOU, now, random, true) : game)

/** Moves the game on if it is time to, and saves the score when a run has ended. */
export function soloTick(game: State, scores: ScoreStore, now: number, random: Random): State {
  const ticked = step(game, { kind: 'tick' }, now, random)
  const at = pressAt(ticked)
  const next = at !== null && at <= now ? pressNext(ticked, now, random) : ticked
  if (next.today !== game.today) scores.save(next.today)
  return next
}

/** When to call `soloTick` next, or `null` while the game waits for the player. */
export function soloWake(game: State): number | null {
  const times = [nextTimer(game), pressAt(game)].filter((at) => at !== null)
  return times.length > 0 ? Math.min(...times) : null
}

const pressNext = (game: State, now: number, random: Random): State => step(game, { kind: 'host', tap: { version: game.version, message: { kind: 'next' } } }, now, random)

function pressAt({ stage }: State): number | null {
  if (stage.kind === 'faceoff') return stage.choice ? stage.choice.at + REVEAL_AFTER : null
  const wait = PRESS_AFTER[stage.kind]
  return wait === undefined ? null : stage.at + wait
}
