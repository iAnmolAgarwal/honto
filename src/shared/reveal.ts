/** The big moment, in milliseconds from REVEAL: the leap, the hit, the landing, silence, the giant's question, the verdict, in which its true face breaks out, and only then the words. */
import { ROUNDS, WIN_AT, type Mark } from '../game/contract'

/** The one switch for the rhythm. `false` tells every round at full length. */
export const SHORT_REVEALS = true

/** The giant asks and answers in: A both ("Honto?", then English), B Japanese, C English. The founder picks. */
export type Language = 'A' | 'B' | 'C'
export const VERDICT_LANGUAGE: Language = 'A'

/** `ready` and `leap` say nothing about the result to the ear. To the eye, `ready` is the same picture for everybody and the film starts with `leap`. */
export type Part = 'ready' | 'leap' | 'hit' | 'landed' | 'quiet' | 'verdict' | 'told'

/** Moments inside the films of the leap. Every world's films have to hit and end at these times. */
export const FILM = { takeOff: 1170, hit: 2000, landed: 3375, ends: 4500 } as const

export type Length = 'full' | 'short'
/** How long the two halves of a reveal are. They are separate because the first half is seen before anybody knows the result. */
export interface Telling { readonly windUp: Length; readonly ending: Length }

export const FULL: Telling = { windUp: 'full', ending: 'full' }

/** `before` are the marks of the rounds already played. The wind-up never depends on `mark`: a longer one would give a second fall away before the hit. */
export function tellingOf(before: readonly Mark[], mark: Mark, short = SHORT_REVEALS): Telling {
  const falls = before.filter((each) => each === 'fell').length
  const round = before.length + 1
  const matters = !short || round === 1 || round === ROUNDS || before.length - falls === WIN_AT - 1
  return { windUp: matters ? 'full' : 'short', ending: matters || (mark === 'fell' && falls === 1) ? 'full' : 'short' }
}

/** When the film comes on, and how far into itself it is then. */
export const WIND_UP = { full: { at: 500, from: 0 }, short: { at: 100, from: 700 } } as const
/** The sounds of the landing have faded this long after it, and the silence begins. The short one also leaves out the giant's question. */
const RINGS_MS = { full: FILM.ends - FILM.landed, short: 600 } as const
const QUESTION_MS = { full: 1600, short: 0 } as const
export const SILENCE_MS = 800
/** From the first sound of the verdict until it has been said. */
const VERDICT_MS: Readonly<Record<Language, number>> = { A: 1300, B: 1700, C: 1300 }
/** How long the result stays up before the crowd's board may replace it: until the giant and the runner have finished. */
const RESULT_MS = { safe: 2600, fell: 3400 } as const
/** Alone the board shows the same picture for another half second. A short one ends with the giant, and the runner doesn't answer. */
const RESULT_ALONE_MS = { full: { safe: 2100, fell: 2900 }, short: { safe: 1400, fell: 2000 } } as const

export interface Timetable {
  readonly parts: readonly (readonly [part: Part, at: number])[]
  /** Where the film's own beginning lies. Before zero if the film is joined in the middle. */
  readonly filmAt: number
  /** Where the giant's true face begins: with the first sound of the verdict. */
  readonly endingAt: number
  /** How long the landing rings. */
  readonly rings: number
  /** The end of the verdict's words. Nothing may show the result anywhere before. */
  readonly told: number
  /** From here the crowd's board may come. */
  readonly over: number
}

export function timetable(telling: Telling, mark: Mark, alone: boolean, language: Language = VERDICT_LANGUAGE): Timetable {
  const { at, from } = WIND_UP[telling.windUp]
  const filmAt = at - from
  const rings = RINGS_MS[telling.ending]
  const quiet = filmAt + FILM.landed + rings
  const verdict = quiet + SILENCE_MS + QUESTION_MS[telling.ending]
  const told = verdict + VERDICT_MS[language]
  const result = alone ? RESULT_ALONE_MS[telling.ending] : RESULT_MS
  return {
    parts: [['ready', 0], ['leap', at], ['hit', filmAt + FILM.hit], ['landed', filmAt + FILM.landed], ['quiet', quiet], ['verdict', verdict], ['told', told]],
    filmAt, endingAt: verdict, rings, told, over: told + result[mark],
  }
}
