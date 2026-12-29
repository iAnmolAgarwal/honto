/** When a booth looks up by itself, and when it stops. Every look costs a little of the free plan's day, and a booth that somebody left open must not use it up. */
import { nextTimer } from '../game/machine'
import type { State } from '../game/state'
import { nextWarning } from '../game/views'

/** A line this long without a sign of life is dead. */
export const DEAD_LINE_MS = 60_000

export interface Clock {
  /** How often it looks for phones that vanished, during a game and between two. A phone counts as lost after 3 seconds and is replaced after 8. */
  readonly inGame: number
  readonly between: number
  /** After this long without anybody doing anything it stops looking. The next tap wakes it, and it looks before it obeys. */
  readonly quietAfter: number
  /** After this long it ends: everything saved is wiped, and nothing is left that could ring. */
  readonly overAfter: number
  /** A laptop falls asleep, and on a busy one the runtime's alarm can be late. */
  readonly onLaptop: boolean
}

export const LAPTOP: Clock = { inGame: 1000, between: 5000, quietAfter: Infinity, overAfter: Infinity, onLaptop: true }

/** `minutes` is how long an unused booth is kept. */
export const online = (minutes: number): Clock => ({ inGame: 5000, between: 60_000, quietAfter: Math.min(10, minutes / 2) * 60_000, overAfter: minutes * 60_000, onLaptop: false })

/** When somebody last did something that anybody else could see: a person came in, or the game went a step further. */
export const lastStep = ({ stage, paused, people }: State): number =>
  Math.max(stage.at, paused?.at ?? 0, ...Object.values(people).map((person) => person.admittedAt ?? 0))

const dayEnds = ({ today, pace }: State): number | null => { const last = today.at(-1); return last ? last.at + pace.newDayAfter : null }

/** START begins a new day by itself. Until somebody presses it, a leaderboard that was left on must not show yesterday. */
export function withoutYesterday(state: State, now: number): State {
  const ends = dayEnds(state)
  return ends !== null && now > ends ? { ...state, today: [] } : state
}

export interface Around {
  readonly now: number
  /** The last tap. It is only remembered while the booth is awake, so `lastStep` counts as well. */
  readonly tapped: number
  readonly phones: number
  readonly lines: number
}

export const isOver = (clock: Clock, state: State, { now, tapped }: Pick<Around, 'now' | 'tapped'>): boolean => now - Math.max(tapped, lastStep(state)) >= clock.overAfter

/** One alarm for everything that will happen by itself: deadlines, the host's warnings, the look for lost phones, a new day and the end. */
export function nextRing(clock: Clock, state: State, { now, tapped, phones, lines }: Around): number | null {
  const used = Math.max(tapped, lastStep(state))
  const between = state.paused !== null || state.stage.kind === 'lobby' || state.stage.kind === 'ending'
  const look = now - used >= clock.quietAfter ? null : phones > 0 ? now + (between ? clock.between : clock.inGame) : lines > 0 ? now + DEAD_LINE_MS : null
  const ends = lines > 0 ? dayEnds(state) : null
  const times = [nextTimer(state), nextWarning(state, now), look, ends !== null && ends >= now ? ends + 1 : null, used + clock.overAfter]
    .filter((at) => at !== null && at !== Infinity) as number[]
  return times.length > 0 ? Math.min(...times) : null
}
