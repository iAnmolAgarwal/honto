/**
 * What the page for one player fetches after its title, and in which order: what the opening needs, then the first face-off, then the big moment, then the later rounds.
 * The order depends on the device, on "Less motion" and on how fast the line is. It never depends on the coin, the speaker, the eyes or a choice, and nothing outside this list is fetched at all.
 */
import { urlOf } from '../alive/alive'
import { BEGINNING, type Drawing, drawingUrl, FLIGHTS, LANDING, LAST, RELIEFS, reliefUrl, smallOpening } from '../opening/files'
import { OPENING } from '../opening/cues'
import { calm } from '../shared/calm'
import { arrived, hold, inOrder, over, settled, speed } from '../shared/door'
import { EXTRAS, planOf, SONG_URL, soundUrl, type Listener, type Moment } from '../shared/plans'
import { LAST_PICTURES, pictureUrl, type Picture } from '../shared/pictures'
import { FULL, type Telling } from '../shared/reveal'
import { WORLDS } from '../shared/world'
import { FILM_NAMES, leftFilms, smallFilms, type Films } from './films'

const HEARD_IN_ROUNDS: readonly Moment[] = [
  'waiting', 'rule', 'giant-picks', 'name-stops', 'says-left', 'says-right', 'leap', 'tower-holds', 'tower-goes', 'lands', 'drops', 'quiet', 'verdict-lie', 'verdict-truth',
  'lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted', 'new-round', 'comeback', 'no-more-falls', 'win', 'legend', 'came-back', 'run-ended', 'paused',
]
const SHORT: Telling = { windUp: 'short', ending: 'short' }

function sounds(moments: readonly Moment[], language: Listener['language']): readonly string[] {
  const clips = moments.flatMap((moment) => [1, 2, 3].flatMap((round) => [FULL, SHORT].flatMap((telling) => planOf(moment, { alone: true, round, language, telling }).clips.map(([, clip]) => clip))))
  return [...new Set(clips)].map(soundUrl)
}
const pictures = (...names: readonly Picture[]): readonly string[] => names.map((name) => pictureUrl(name, 'ink'))
const parts = (...names: readonly string[]): readonly string[] => names.map((name) => urlOf(`${name}.webp`))
const bothSides = (files: Films, names: readonly (keyof Films)[]): readonly string[] => [files, leftFilms(files)].flatMap((side) => names.map((name) => side[name]))

const ENDINGS = ['safe-lie', 'safe-truth', 'fall-lie', 'fall-truth'] as const
/** The first pictures of the leap. Whatever tells it, they are up before it begins. */
const READY = pictures('ready', 'left/ready')
/** The big moment without films. */
const DRAWN = pictures('leap', 'leap-left', 'safe', 'safe-truth', 'fallen', 'fallen-truth', 'left/safe', 'left/safe-truth', 'left/fallen', 'left/fallen-truth', 'left/alone', 'left/alone-same')
/** For less motion: the pictures on which the films end. */
const STILLS = pictures('leap', 'leap-left', ...Object.values(LAST_PICTURES).flatMap((name) => [name, `left/${name}`] as const))
/** What a face-off can't do without. */
const FACE_OFF = pictures('platform', 'pick', 'alone', 'alone-same')

/** What round one needs after the opening, up to both leaps on both sides, in bytes. A test compares it with the files. */
export const ROUND_ONE_WEIGHS = { large: 19_190_000, small: 15_330_000 } as const

export interface Device { readonly small: boolean; readonly smallOpening: boolean; readonly calm: boolean; readonly language: Listener['language'] }

const filmsFor = (small: boolean): Films => (small ? smallFilms(WORLDS.ink.films!) : WORLDS.ink.films!)
/** What the face-off needs, and the sounds. */
const faceOff = (language: Listener['language']): readonly (readonly string[])[] => [
  [...pictures('platform', 'reset'), ...parts('stage', 'handL', 'smokeA'), ...READY],
  [...pictures('pick', 'alone', 'alone-same'), ...parts('knuckles', 'recess', 'glance', 'hollow', 'wraith', 'witness')],
  sounds(HEARD_IN_ROUNDS, language),
]
/** Everything between the opening and the first leap. */
export const roundOne = ({ small, language }: Omit<Device, 'calm'>): readonly string[] => [...faceOff(language).flat(), ...bothSides(filmsFor(small), ['safe', 'fell'])]

/** Group by group. `drawnFirst`: the films won't be here for the next round, or never, so the drawings come before them. */
export function turns({ small, smallOpening, calm, language }: Device, drawnFirst: boolean): readonly (readonly string[])[] {
  const films = filmsFor(small)
  const drawings = (names: readonly Drawing[]) => names.map((name) => drawingUrl(name, smallOpening))
  const heard = sounds(['opening'], language)
  const opening = [
    // In the order in which they are heard.
    [...heard.slice(0, 3), ...RELIEFS.map(reliefUrl), ...drawings(BEGINNING)], drawings(LANDING), drawings(FLIGHTS), [...heard, SONG_URL], drawings(LAST),
  ]
  if (calm) return [...opening, FACE_OFF, sounds(HEARD_IN_ROUNDS, language), pictures('left/alone', 'left/alone-same'), STILLS, ...(drawnFirst ? [DRAWN] : []), pictures('reset', 'comeback', 'end', 'win')]
  const second = [...pictures('ready-late', 'left/ready-late'), ...parts('rise', 'tower')]
  const last = pictures('comeback', 'end', 'win')
  const filmed = [
    bothSides(films, ['safe', 'fell']), bothSides(films, FILM_NAMES.filter((name) => name !== 'safe' && name !== 'fell')),
    // The last pictures of the endings, which come to life.
    ENDINGS.flatMap((name) => pictures(`last-${name}`, `left/last-${name}`)),
  ]
  return [
    parts('buried'), ...opening,
    ...faceOff(language),
    ...(drawnFirst ? [DRAWN, second, last, ...filmed] : [...filmed, second, DRAWN, last]),
  ]
}

const LOOK_MS = 100
const LOOK_AGAIN_MS = 500
/** From leaving the rule to the first possible leap: the giant picks, the spirit speaks, and nobody chooses faster. */
const QUICKEST_MS = 3000
/** From the first picture of the opening to the first leap, if nobody skips. */
const ROUND_ONE_MS = OPENING.ends + 5000 + QUICKEST_MS

declare const __HAS_SONG__: boolean

/** Keeps the page supplied, for as long as it is open. */
export class Supply {
  private readonly device: Omit<Device, 'calm'>
  private readonly films: () => 'here' | 'coming' | 'never'
  private started = false
  private drawnFirst = false
  /** When the opening began. */
  private began: number | null = null
  private timer: ReturnType<typeof setInterval> | undefined

  /** `films` says how the big moment stands: with "Less motion" its still pictures, otherwise its films. */
  constructor(language: Listener['language'], films: () => 'here' | 'coming' | 'never') {
    this.device = { small: matchMedia('(pointer: coarse)').matches, smallOpening: smallOpening(), language }
    this.films = films
    // Until the title stands, nothing gets through.
    inOrder([])
  }

  /** The title stands. */
  start(): void {
    this.started = true
    this.order()
    void settled([...FACE_OFF, ...READY]).then(() => {
      const left = this.began === null ? ROUND_ONE_MS : this.began + ROUND_ONE_MS - performance.now()
      if (!this.inTime(left)) this.draw()
    })
    // An iPhone that saves its battery may refuse the films at any time.
    this.timer = setInterval(() => { if (this.films() === 'never') { this.draw(); clearInterval(this.timer) } }, LOOK_AGAIN_MS)
  }

  /** "Less motion" was switched on or off. */
  order(): void {
    if (!this.started) return
    const groups = turns({ ...this.device, calm: calm() }, this.drawnFirst)
    inOrder(__HAS_SONG__ ? groups : groups.map((urls) => urls.filter((url) => url !== SONG_URL)))
  }

  opens(): void { this.began ??= performance.now() }

  /** Whether the next round can be told from beginning to end. */
  get ready(): boolean { return over(calm() ? FACE_OFF : [...FACE_OFF, ...READY]) && (this.films() === 'here' || over(DRAWN)) }

  /** Somebody wants to go on to a round and it isn't ready. Settles when it is. Whatever takes less time to arrive comes first. */
  async hurry(): Promise<void> {
    if (!this.ready && !this.inTime(QUICKEST_MS)) this.draw()
    while (!this.ready) await new Promise((resolve) => { setTimeout(resolve, LOOK_MS) })
  }

  /** From the choice to the hit nothing new is asked for. */
  hold(still: boolean): void { hold(still) }

  private draw(): void {
    if (this.drawnFirst) return
    this.drawnFirst = true
    this.order()
  }

  /** Whether round one will be here in so many milliseconds, with both leaps. */
  private inTime(ms: number): boolean {
    if (calm() || this.films() === 'here') return true
    return ROUND_ONE_WEIGHS[this.device.small ? 'small' : 'large'] - arrived(roundOne(this.device)) < speed() * ms
  }
}
