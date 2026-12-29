import type { Badge, Guess, HostMessage, PhoneMessage, Side, Tap } from './contract'

export type PersonId = string
export type Random = () => number

export interface Person {
  readonly badge: Badge
  /** When they were let in. `null` while they wait for the round to finish. */
  readonly admittedAt: number | null
  /** `silent` means the phone just stopped answering. Otherwise its owner locked it or left the page. */
  readonly away: { readonly since: number; readonly silent: boolean; readonly gone: boolean } | null
  readonly volunteered: boolean
  readonly points: number
  /** Rounds of this game in which they could win a point: by a guess, or as the picked person. */
  readonly chances: number
  /** Drawn at random every game, so ties are settled once and the board doesn't shuffle. */
  readonly lot: number
  readonly timesPicked: number
}

/** Who said it. The tower that is safe is tossed at the moment a speaker learns it, never earlier. */
export type Voice =
  | { readonly kind: 'person'; readonly id: PersonId; readonly badge: Badge }
  | { readonly kind: 'spirit'; readonly index: number; readonly eyes: Side }

export interface Speech {
  readonly voice: Voice
  readonly says: Side
  readonly safe: Side
}

export interface Played {
  readonly says: Side
  readonly safe: Side
  readonly choice: Side
  readonly at: number
}

export interface Result extends Played {
  readonly voice: Voice
  readonly guesses: Readonly<Record<PersonId, Guess>>
  /** People only. A spirit's guess is never counted. */
  readonly correct: number
  readonly wrong: number
}

export interface RunState {
  readonly runner: PersonId
  readonly badge: Badge
  readonly played: readonly Played[]
  /** People who were picked this round and replaced. The value is when they were told, `null` until they come back. */
  readonly replaced: Readonly<Record<PersonId, number | null>>
  readonly spiritPicks: readonly number[]
}

export type Pick = { readonly kind: 'person'; readonly id: PersonId } | { readonly kind: 'spirit'; readonly index: number }

/** Who was asked to run next, after which run, and who has already said no. */
export interface Asked { readonly run: RunState; readonly declined: readonly PersonId[] }

export type StageBody =
  /** `next` has said yes to the next game. `asked` is kept in case they don't come after all. */
  | { readonly kind: 'lobby'; readonly next: PersonId | null; readonly asked?: Asked }
  | { readonly kind: 'opening' | 'rule'; readonly run: RunState }
  | { readonly kind: 'comeback' | 'new-round'; readonly run: RunState; readonly until: number }
  /** With `spirit` a spirit is next, because the last person let their minute run out. */
  | { readonly kind: 'searching'; readonly run: RunState; readonly until: number; readonly spirit: boolean }
  | { readonly kind: 'spinning'; readonly run: RunState; readonly pick: Pick; readonly spin: readonly string[]; readonly until: number }
  | { readonly kind: 'called'; readonly run: RunState; readonly who: PersonId; readonly spin: readonly string[]; readonly deadline: number }
  | { readonly kind: 'secret'; readonly run: RunState; readonly who: PersonId; readonly safe: Side; readonly deadline: number }
  | { readonly kind: 'spirit'; readonly run: RunState; readonly index: number; readonly until: number }
  | { readonly kind: 'faceoff'; readonly run: RunState; readonly speech: Speech; readonly guesses: Readonly<Record<PersonId, Guess>>; readonly choice: { readonly side: Side; readonly at: number } | null }
  | { readonly kind: 'leap' | 'fall'; readonly run: RunState; readonly result: Result; readonly until: number }
  | { readonly kind: 'board'; readonly run: RunState; readonly result: Result }
  | { readonly kind: 'ending'; readonly run: RunState }
  /** `drawn`: somebody else who could be asked has as many points, so the lot has decided. */
  | ({ readonly kind: 'handover'; readonly who: PersonId; readonly drawn: boolean } & Asked)

/** `from` is the version at which this stage began. A tap made on an older version belongs to an older stage. */
export type Stage = StageBody & { readonly at: number; readonly from: number }
export type RunStage = Extract<Stage, { run: RunState }>

export interface DayRun {
  readonly badge: Badge
  readonly survived: number
  readonly at: number
}

/** How long the automatic stages last, in milliseconds, and how long a quiet stretch must be before today's board starts afresh. */
export interface Pace {
  readonly comeback: number
  readonly newRound: number
  readonly searching: number
  readonly spinning: number
  readonly spirit: number
  /** One person against spirits. How long a reveal takes is in shared/reveal.ts. */
  readonly alone: boolean
  readonly newDayAfter: number
}

export interface State {
  readonly version: number
  readonly pace: Pace
  readonly people: Readonly<Record<PersonId, Person>>
  /** The runners of the last two games, newest first. */
  readonly recent: readonly PersonId[]
  readonly today: readonly DayRun[]
  readonly stage: Stage
  readonly paused: { readonly why: 'host' | 'runner' | 'network' | 'slept'; readonly at: number; readonly from: number } | null
  /** Nobody counts as missing for longer than since this moment. Moves forward on RESUME, and a little into the future when the server restarts. */
  readonly grace: number
}

export type Command =
  | { readonly kind: 'connect'; readonly id: PersonId }
  | { readonly kind: 'lost'; readonly id: PersonId; readonly since: number }
  | { readonly kind: 'seen'; readonly id: PersonId }
  | { readonly kind: 'phone'; readonly id: PersonId; readonly tap: Tap<PhoneMessage> }
  | { readonly kind: 'host'; readonly tap: Tap<HostMessage> }
  | { readonly kind: 'restarted'; readonly connected: readonly PersonId[] }
  /** The computer was asleep since then, so the clocks should have stood still. */
  | { readonly kind: 'slept'; readonly since: number }
  | { readonly kind: 'tick' }

export const BOOTH_PACE: Pace = { comeback: 4000, newRound: 3000, searching: 2500, spinning: 3000, spirit: 2500, alone: false, newDayAfter: 8 * 3_600_000 }
/** A new round's screen stands at least this long when it also says that the goal is lost: nine words to read. */
export const GOAL_LOST_MS = 2400
/** `comeback` and `newRound` together leave time for the giant's sentence and the runner's answer: see 'comeback' in shared/plans.ts. */
export const SOLO_PACE: Pace = { comeback: 6000, newRound: 900, searching: 1000, spinning: 1000, spirit: 0, alone: true, newDayAfter: Number.MAX_SAFE_INTEGER }

export const CROWD_SEATS = 9
export const ANSWER_MS = 60_000
export const REPLACE_AFTER_MS = 8000
/** Taps this soon after a change are the second half of a double tap, aimed at the button that was there before. */
export const SETTLE_MS = 500
