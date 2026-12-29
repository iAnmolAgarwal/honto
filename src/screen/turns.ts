/**
 * What the page for one player fetches after its title, and in which order: what the opening needs, then the first face-off, then the big moment, then the later rounds.
 * The order depends on the device, on "Less motion", on how fast the line is and on whether somebody skips the opening or the rule. It never depends on the coin, the speaker, the eyes or a choice, and nothing outside this list is fetched at all.
 */
import { urlOf } from '../alive/alive'
import { BEGINNING, type Drawing, drawingUrl, FLIGHTS, LANDING, LAST, RELIEFS, reliefUrl, smallOpening } from '../opening/files'
import { OPENING } from '../opening/cues'
import { calm } from '../shared/calm'
import { arrived, asked, hold, inOrder, over, settled, speed } from '../shared/door'
import { planOf, SONG_URL, soundUrl, type Listener, type Moment } from '../shared/plans'
import { LAST_PICTURES, pictureUrl, type Picture } from '../shared/pictures'
import { FILM, FULL, WIND_UP, type Telling } from '../shared/reveal'
import { WORLDS } from '../shared/world'
import { FILM_NAMES, leftFilms, smallFilms, type Films } from './films'

const HEARD_IN_ROUNDS: readonly Moment[] = [
  'waiting', 'rule', 'giant-picks', 'name-stops', 'says-left', 'says-right', 'leap', 'tower-holds', 'tower-goes', 'lands', 'drops', 'quiet', 'verdict-lie', 'verdict-truth',
  'lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted', 'new-round', 'comeback', 'no-more-falls', 'win', 'legend', 'came-back', 'run-ended', 'paused',
]
const HEARD_IN_ROUND_ONE: readonly Moment[] = [
  'rule', 'giant-picks', 'name-stops', 'says-left', 'says-right', 'leap', 'tower-holds', 'tower-goes', 'lands', 'drops', 'quiet', 'verdict-lie', 'verdict-truth',
  'lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted',
]
const SHORT: Telling = { windUp: 'short', ending: 'short' }

function sounds(moments: readonly Moment[], language: Listener['language'], rounds: readonly number[] = [1, 2, 3]): readonly string[] {
  const clips = moments.flatMap((moment) => rounds.flatMap((round) => [FULL, SHORT].flatMap((telling) => planOf(moment, { alone: true, round, language, telling }).clips.map(([, clip]) => clip))))
  return [...new Set(clips)].map(soundUrl)
}
const pictures = (...names: readonly Picture[]): readonly string[] => names.map((name) => pictureUrl(name, 'ink'))
const parts = (...names: readonly string[]): readonly string[] => names.map((name) => urlOf(`${name}.webp`))
const bothSides = (files: Films, names: readonly (keyof Films)[]): readonly string[] => [files, leftFilms(files)].flatMap((side) => names.map((name) => side[name]))

const ENDINGS = ['safe-lie', 'safe-truth', 'fall-lie', 'fall-truth'] as const
/** The first pictures of the leap. Whatever tells it, they are up before it begins. */
const READY = pictures('ready', 'left/ready')
/** The big moment without films: how the leap goes on, and how it ends, on both sides. */
const LEAPS = pictures('leap', 'leap-left')
const RESULTS = pictures('safe', 'left/safe', 'fallen', 'left/fallen', 'safe-truth', 'left/safe-truth', 'fallen-truth', 'left/fallen-truth')
const DRAWN = [...LEAPS, ...RESULTS]
/** The spirit pointing the other way, for a browser that can't draw it alive. */
const TURNED = pictures('left/alone', 'left/alone-same')
/** For less motion: the pictures on which the films end. */
const STILLS = pictures('leap', 'leap-left', ...Object.values(LAST_PICTURES).flatMap((name) => [name, `left/${name}`] as const))
/** What a face-off can't do without. */
const FACE_OFF = pictures('platform', 'pick', 'alone', 'alone-same')

/** What round one needs after the opening, up to both leaps on both sides, in bytes. A test compares it with the files. */
export const ROUND_ONE_WEIGHS = { large: 19_190_000, small: 15_330_000 } as const
/** What somebody who skips needs before the towers may open, and before the hit. A test compares these too. */
export const QUICKLY_WEIGHS = { opens: 5_210_000, results: 4_580_000 } as const

/** The order of the list. `drawnFirst`: the films won't be here for the next round, or never, so the drawings come before them. `skipped`: somebody wants to play and not to watch, so the rest of the opening comes last. */
export interface Order { readonly drawnFirst?: boolean; readonly skipped?: boolean }
export interface Device { readonly small: boolean; readonly smallOpening: boolean; readonly calm: boolean; readonly language: Listener['language'] }

const filmsFor = (small: boolean): Films => (small ? smallFilms(WORLDS.ink.films!) : WORLDS.ink.films!)
/** What the face-off needs, and the sounds. */
const faceOff = (language: Listener['language']): readonly (readonly string[])[] => [
  [...pictures('platform', 'reset'), ...parts('stage', 'handL', 'smokeA'), ...READY],
  [...pictures('pick', 'alone', 'alone-same'), ...parts('knuckles', 'recess', 'glance', 'hollow', 'wraith', 'witness')],
  sounds(HEARD_IN_ROUNDS, language),
]
/** What the hand and the spirit need to move, with both directions of its eyes. */
const HAND = [...pictures('pick'), ...parts('knuckles', 'recess')]
const ALIVE = parts('glance', 'hollow', 'wraith', 'witness', 'smokeA')
/** For somebody who skips: everything up to the moment in which the towers open, and the beginning of the leap, which follows less than a second after the fastest choice. */
export const quickly = (language: Listener['language']): { readonly opens: readonly string[]; readonly results: readonly string[] } => ({
  opens: [...new Set([...FACE_OFF, ...HAND, ...ALIVE, ...sounds(HEARD_IN_ROUND_ONE, language, [1]), ...READY, ...LEAPS])], results: RESULTS,
})
/** Everything between the opening and the first leap. */
export const roundOne = ({ small, language }: Omit<Device, 'calm'>): readonly string[] => [...faceOff(language).flat(), ...bothSides(filmsFor(small), ['safe', 'fell'])]

/** Group by group. */
export function turns({ small, smallOpening, calm, language }: Device, { drawnFirst = false, skipped = false }: Order = {}): readonly (readonly string[])[] {
  const films = filmsFor(small)
  const drawings = (names: readonly Drawing[]) => names.map((name) => drawingUrl(name, smallOpening))
  const heard = sounds(['opening'], language)
  const opening = [
    // In the order in which they are heard.
    [...heard.slice(0, 3), ...RELIEFS.map(reliefUrl), ...drawings(BEGINNING)],
    // The first picture of the rule, for whoever skips.
    pictures('platform'), drawings(LANDING), drawings(FLIGHTS), [...heard, SONG_URL], drawings(LAST),
  ]
  const now = skipped ? [] : opening, later = skipped ? [[SONG_URL], ...opening] : []
  if (calm) return [...now, FACE_OFF, sounds(HEARD_IN_ROUNDS, language), TURNED, STILLS, ...(drawnFirst ? [DRAWN] : []), pictures('reset', 'comeback', 'end', 'win'), ...later]
  const second = [...pictures('ready-late', 'left/ready-late'), ...parts('rise', 'tower')]
  const last = pictures('comeback', 'end', 'win')
  const filmed = [
    bothSides(films, ['safe', 'fell']), bothSides(films, FILM_NAMES.filter((name) => name !== 'safe' && name !== 'fell')),
    // The last pictures of the endings, which come to life.
    ENDINGS.flatMap((name) => pictures(`last-${name}`, `left/last-${name}`)),
  ]
  if (skipped) return [
    pictures('platform'), HAND, [...pictures('alone', 'alone-same'), ...ALIVE, ...sounds(HEARD_IN_ROUND_ONE, language, [1])], [...READY, ...LEAPS], RESULTS,
    ...faceOff(language), second, last, ...filmed, TURNED, parts('buried'), ...later,
  ]
  return [
    parts('buried'), ...opening,
    ...faceOff(language),
    ...(drawnFirst ? [LEAPS, RESULTS, second, last, ...filmed, TURNED] : [...filmed, second, DRAWN, TURNED, last]),
  ]
}

const LOOK_MS = 50
const LOOK_AGAIN_MS = 500
/** From leaving the rule to the first possible leap: the giant picks, the spirit speaks, and nobody chooses faster. */
const QUICKEST_MS = 3000
/** From the first picture of the opening to the first leap, if nobody skips. */
const ROUND_ONE_MS = OPENING.ends + 5000 + QUICKEST_MS
/** Whoever skips can wait this long for films. For more than that the drawings tell the first round. */
const WORTH_MS = 1000
/** The giant picks for a second. Then the towers open, half a second later a choice counts, and 0.3 seconds after it the leap begins. */
const PICKS_MS = 1000
const CHOOSES_MS = 800
const HITS_MS = WIND_UP.full.at + FILM.hit

declare const __HAS_SONG__: boolean

/** What the game wants to leave: the rule, the giant's pick or a face-off in which the player has chosen. */
export type Step = 'rule' | 'picking' | 'faceoff'

/** Keeps the page supplied, for as long as it is open. */
export class Supply {
  private readonly device: Omit<Device, 'calm'>
  private readonly films: () => 'here' | 'coming' | 'never'
  private readonly quickly: ReturnType<typeof quickly>
  private started = false
  private drawnFirst = false
  private skipped = false
  /** When the opening began. */
  private began: number | null = null
  private timer: ReturnType<typeof setInterval> | undefined

  /** `films` says how the big moment stands: with "Less motion" its still pictures, otherwise its films. */
  constructor(language: Listener['language'], films: () => 'here' | 'coming' | 'never') {
    this.device = { small: matchMedia('(pointer: coarse)').matches, smallOpening: smallOpening(), language }
    this.quickly = quickly(language)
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
      if (!this.filmsWithin(left)) this.draw()
    })
    // An iPhone that saves its battery may refuse the films at any time.
    this.timer = setInterval(() => { if (this.films() === 'never') { this.draw(); clearInterval(this.timer) } }, LOOK_AGAIN_MS)
  }

  /** "Less motion" was switched on or off. */
  order(): void {
    if (!this.started) return
    const groups = turns({ ...this.device, calm: calm() }, { drawnFirst: this.drawnFirst, skipped: this.skipped })
    inOrder(__HAS_SONG__ ? groups : groups.map((urls) => urls.filter((url) => url !== SONG_URL)))
  }

  opens(): void { this.began ??= performance.now() }

  /** Somebody wants to see the opening, so its drawings come first again. */
  watches(): void {
    if (!this.skipped) return
    this.skipped = false
    this.order()
  }

  /** Somebody has skipped the opening or the rule. What the first choice needs comes first from now on, and the films take over in the first round for which all of them are here. */
  skips(): void {
    if (this.skipped || this.filmsWithin(WORTH_MS)) return
    this.skipped = this.drawnFirst = true
    this.order()
  }

  /** Whether the game may go on from here without anything missing later. It never depends on what the coin, the spirit or the player says, because everything is always there for both. */
  ready(step: Step): boolean {
    const filmed = this.films() === 'here'
    const { opens, results } = this.quickly
    if (calm()) return step !== 'rule' || (over(FACE_OFF) && (filmed || over(DRAWN)))
    if (step === 'faceoff') return filmed || this.within([[results, QUICKLY_WEIGHS.results]], HITS_MS)
    if (step === 'picking') return over([...FACE_OFF, ...READY]) && (filmed || (over(opens) && asked(results)))
    if (filmed) return over([...FACE_OFF, ...READY])
    return this.drawnFirst && over(FACE_OFF) && this.within([[opens, QUICKLY_WEIGHS.opens]], PICKS_MS)
      && this.within([[opens, QUICKLY_WEIGHS.opens], [results, QUICKLY_WEIGHS.results]], PICKS_MS + CHOOSES_MS + HITS_MS)
  }

  /** Settles when the game may go on. Whatever takes less time to arrive comes first. */
  async hurry(step: Step): Promise<void> {
    if (this.ready(step)) return
    if (step !== 'faceoff' && !this.filmsWithin(QUICKEST_MS)) this.skips()
    // Only somebody who has just switched "Less motion" off gets here. What is asked for then is always the same, for both sides and both results.
    if (step === 'faceoff' && !asked(this.quickly.results)) { this.skips(); hold(false) }
    for (const began = performance.now(); !this.ready(step);) {
      await new Promise((resolve) => { setTimeout(resolve, LOOK_MS) })
      if (performance.now() - began > QUICKEST_MS) this.skips()
    }
  }

  /** From the choice to the hit nothing new is asked for. */
  hold(still: boolean): void { hold(still) }

  private draw(): void {
    if (this.drawnFirst) return
    this.drawnFirst = true
    this.order()
  }

  /** Whether round one will be here in so many milliseconds, with both leaps. */
  private filmsWithin(ms: number): boolean {
    if (calm() || this.films() === 'here') return true
    return ROUND_ONE_WEIGHS[this.device.small ? 'small' : 'large'] - arrived(roundOne(this.device)) < speed() * ms
  }

  /** Whether these will be here in so many milliseconds, going by how fast the line has been. */
  private within(parts: readonly (readonly [urls: readonly string[], weight: number])[], ms: number): boolean {
    return parts.reduce((left, [urls, weight]) => left + (over(urls) ? 0 : Math.max(0, weight - arrived(urls))), 0) <= speed() * ms
  }
}
