/** The films of the big moment: which files they are, which one is on screen when, and how they are played. */
import type { Mark } from '../game/contract'
import { calm } from '../shared/calm'
import { FILM } from '../shared/reveal'
import type { Leap } from './beats'

/** The four ways a round can end. */
export type Ending = 'lie-caught' | 'truth-believed' | 'lie-believed' | 'truth-doubted'
export type FilmName = Mark | Ending

/**
 * Which six films tell the big moment is in shared/world.ts. A world without films is told by the drawings.
 * They are made for a leap to the right and shown mirrored for the left. Up to the hit, `safe` and `fell` must be the same, picture for picture.
 * They hit and end when FILM in reveal.ts says. Each ending starts on the last picture of the film before it and lasts ENDING_MS.
 */
export type Films = Readonly<Record<FilmName, string>>
export const FILM_NAMES = ['safe', 'fell', 'lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted'] as const satisfies readonly FilmName[]

// These frames already carry the band on the opposite sleeve before the
// stage mirrors them. Fetch the whole set before a choice can be known.
export function leftFilms(files: Films): Films {
  return Object.fromEntries(FILM_NAMES.map((name) => [name, files[name].replace('/films/', '/films/left/')])) as Films
}

const PICTURE_MS = 1000 / 24
export const ENDING_MS = 32 * PICTURE_MS
/** The middle of a film's last picture, where it stays. */
const lastOf = (film: FilmName): number => (film === 'safe' || film === 'fell' ? FILM.ends : ENDING_MS) - PICTURE_MS / 2

/** One film, and how many milliseconds into it. */
export interface Frame { readonly film: FilmName; readonly at: number }

/** What is on screen, from the bottom up. */
export function framesOf({ how, ending }: Leap, { at, filmAt, endingAt }: { readonly at: number; readonly filmAt: number; readonly endingAt: number }): readonly Frame[] {
  const frame = (film: FilmName, from: number): Frame => ({ film, at: Math.max(0, Math.min(at - from, lastOf(film))) })
  return [frame(how, filmAt), ...(ending ? [frame(ending, endingAt)] : [])]
}

/** The part of a video element that the reel uses. */
export type Film = Pick<HTMLVideoElement, 'src' | 'currentTime' | 'seeking' | 'paused' | 'ended' | 'play' | 'pause' | 'addEventListener' | 'removeEventListener'>

/** A film this close to where it should be is left alone, because moving it would show. */
const CLOSE_MS = 100

/** Holds all the films from the start of the page, and plays them one on top of the other. */
export class Reel<Each extends Film = HTMLVideoElement> {
  readonly films: Readonly<Record<FilmName, Each>>
  /** Settles when every film can be shown, or never will be. */
  readonly settled: Promise<unknown>
  /** The films that have shown the browser their first picture. A film that is only jumping back for the next round still counts. */
  private readonly arrived = new Set<FilmName>()
  private readonly started = new Set<FilmName>()
  /** Ends the waiting for one film. */
  private readonly answer = new Map<FilmName, () => void>()
  /** Starts an ending that is waiting for the film before it. */
  private waiting: (() => void) | null = null
  /** Looks whether the film that somebody waits for stands on its last picture. */
  private looking: (() => void) | null = null
  private broken = false
  private touched = false

  constructor(addresses: Films, make: () => Each, fetchOne: (url: string) => Promise<string> = fetchFilm) {
    this.films = Object.fromEntries(FILM_NAMES.map((name) => [name, make()])) as Record<FilmName, Each>
    this.settled = Promise.allSettled(FILM_NAMES.map(async (name) => {
      const film = this.films[name]
      const shown = new Promise<void>((resolve) => {
        this.answer.set(name, resolve)
        film.addEventListener('loadeddata', () => { this.arrived.add(name); resolve() })
        film.addEventListener('error', () => { this.arrived.delete(name); resolve() })
      })
      film.src = await fetchOne(addresses[name])
      if (this.touched) this.open(name)
      return shown
    }))
  }

  /** All or none: if only some rounds had a film, its absence would tell the result before the hit. */
  get ready(): boolean { return !this.broken && this.arrived.size === FILM_NAMES.length }

  /** Call it while a tap is being handled. An iPhone opens no video before that, not even one that is already in memory. */
  touch(): void {
    if (this.touched) return
    this.touched = true
    for (const name of FILM_NAMES) if (this.films[name].src) this.open(name)
  }

  /** Playing it for a moment, unseen, makes the browser get its first picture. */
  private open(name: FilmName): void {
    const film = this.films[name]
    if (this.arrived.has(name) || this.started.has(name)) return
    film.play().then(() => {
      if (this.started.has(name)) return
      film.pause()
      film.currentTime = 0
    }, () => {
      // An iPhone that saves its battery refuses. No event ever says so, and whoever waits for the films would wait for nothing. The drawings tell the rounds.
      this.answer.get(name)?.()
    })
  }

  /** Puts the leap at `from`, the same for both results, and every ending at its beginning. */
  cue(from: number): void {
    this.stop()
    for (const name of FILM_NAMES) {
      const wanted = name === 'safe' || name === 'fell' ? from / 1000 : 0
      if (this.films[name].currentTime !== wanted) this.films[name].currentTime = wanted
    }
  }

  /** Can be called again at any time. A film that has been started is left to run and stays on its last picture. */
  play(frames: readonly Frame[], failed: () => void): void {
    // An ending is up that isn't part of this: a new leap has begun, and this page missed what was in between.
    if ([...this.started].some((name) => !frames.some(({ film }) => film === name))) this.stop()
    this.waiting?.()
    for (const [i, frame] of frames.entries()) {
      if (this.started.has(frame.film)) continue
      this.started.add(frame.film)
      const before = i > 0 ? this.films[frames[i - 1]!.film] : null
      // A slow computer may still be on the last pictures of the leap, so the ending lets it finish.
      if (before && !before.paused && !before.ended) this.wait(before, frame, failed)
      else this.roll(frame, failed)
    }
  }

  /** Calls `then` once this film stands on its last picture. Stopping the reel, or asking again, calls it off. */
  atEnd(name: FilmName, then: () => void): void {
    const film = this.films[name]
    const look = () => {
      const stands = film.ended || (film.paused && !film.seeking && film.currentTime * 1000 >= lastOf(name) - CLOSE_MS)
      if (this.looking === look && !stands) return
      film.removeEventListener('ended', look)
      film.removeEventListener('seeked', look)
      if (this.looking !== look) return
      this.looking = null
      then()
    }
    this.looking = look
    film.addEventListener('ended', look)
    film.addEventListener('seeked', look)
    look()
  }

  stop(): void {
    this.waiting = null
    this.looking = null
    this.started.clear()
    for (const film of Object.values(this.films)) film.pause()
  }

  private wait(before: Each, frame: Frame, failed: () => void): void {
    const start = () => {
      before.removeEventListener('ended', start)
      if (this.waiting !== start) return
      this.waiting = null
      this.roll(frame, failed)
    }
    this.waiting = start
    before.addEventListener('ended', start)
  }

  private roll({ film: name, at }: Frame, failed: () => void): void {
    const film = this.films[name]
    if (Math.abs(at - film.currentTime * 1000) > CLOSE_MS) film.currentTime = at / 1000
    // Playing a film that has ended would start it again.
    if (at >= lastOf(name) || film.ended) return
    film.play().catch((error: unknown) => {
      // `stop` interrupts `play`, which isn't a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return
      this.broken = true
      failed()
    })
  }
}

const fetched = new Map<string, Promise<string>>()

/** Every film is fetched whole at the start and played from memory, so nothing is loaded while the game is on. Calm pictures have no films, so none are fetched. */
function fetchFilm(url: string): Promise<string> {
  if (calm()) return Promise.reject(new Error('Calm pictures have no films'))
  const known = fetched.get(url) ?? fetch(url).then(async (answer) => {
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
    return URL.createObjectURL(await answer.blob())
  })
  fetched.set(url, known)
  return known
}

/** Settles when every film has arrived or failed to: first those for RIGHT, then those for LEFT. */
export async function fetchFilms(films: Films | null): Promise<void> {
  for (const side of films ? [films, leftFilms(films)] : []) await Promise.allSettled(Object.values(side).map(fetchFilm))
}
