/** The big moment, in milliseconds from REVEAL: the leap, the hit, the landing, silence, the giant's question, the verdict, and only then the words and the true face. */

/** The giant asks and answers in: A both ("Honto?", then English), B Japanese, C English. The founder picks. */
export type Language = 'A' | 'B' | 'C'
export const VERDICT_LANGUAGE: Language = 'A'

/** `ready` and `leap` say nothing about the result to the ear. To the eye, `ready` is the same picture for everybody and the film starts with `leap`. */
export type Part = 'ready' | 'leap' | 'hit' | 'landed' | 'quiet' | 'verdict' | 'told'

export const FILM_AT = 500
/** Moments inside the film. A film for the falls has to hit and end at the same times. */
export const FILM = { takeOff: 1170, hit: 2000, landed: 3375, ends: 4500 } as const

export const SILENCE_MS = 800
const QUESTION_MS = 1600
/** From the first sound of the verdict until it has been said. */
const VERDICT_MS: Readonly<Record<Language, number>> = { A: 1300, B: 1700, C: 1300 }

const verdictAt = FILM_AT + FILM.ends + SILENCE_MS + QUESTION_MS

export const partsIn = (language: Language): readonly (readonly [part: Part, at: number])[] => [
  ['ready', 0],
  ['leap', FILM_AT],
  ['hit', FILM_AT + FILM.hit],
  ['landed', FILM_AT + FILM.landed],
  ['quiet', FILM_AT + FILM.ends],
  ['verdict', verdictAt],
  ['told', verdictAt + VERDICT_MS[language]],
]

export const toldAt = (language: Language): number => verdictAt + VERDICT_MS[language]

/** How long the result stays up before the crowd's board may replace it: until the giant and the runner have finished. */
export const AFTER_TOLD_MS = { safe: 2600, fell: 3400 } as const
