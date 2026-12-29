/** The films of the big moment: which files they are, which one is on screen when, and how they are played. */
import type { Mark } from '../game/contract'
import { calm } from '../shared/calm'
import { bytes, takesTurns } from '../shared/door'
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

const inside = (folder: string, files: Films): Films => Object.fromEntries(FILM_NAMES.map((name) => [name, files[name].replace(/[^/]+$/, `${folder}/$&`)])) as Films
/** These frames already carry the band on the opposite sleeve before the stage mirrors them. */
export const leftFilms = (files: Films): Films => inside('left', files)
/** The same films, 720 pixels high instead of 1080. lab/films-web.sh makes both. */
export const smallFilms = (files: Films): Films => inside('small', files)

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
export type Film = Pick<HTMLVideoElement, 'src' | 'currentTime' | 'seeking' | 'paused' | 'ended' | 'play' | 'pause' | 'load' | 'addEventListener' | 'removeEventListener'>

/** A film this close to where it should be is left alone, because moving it would show. */
const CLOSE_MS = 100

/** Holds all the films from the start of the page, and plays them one on top of the other. */
export class Reel<Each extends Film = HTMLVideoElement> {
  readonly films: Readonly<Record<FilmName, Each>>
  /** Each settles when its film can be shown, or never will be. */
  private readonly shown: Readonly<Record<FilmName, Promise<void>>>
  /** The films that have shown the browser their first picture. A film that is only jumping back for the next round still counts. */
  private readonly arrived = new Set<FilmName>()
  private readonly started = new Set<FilmName>()
  /** They couldn't be fetched, opened or played. */
  private readonly lost = new Set<FilmName>()
  /** Ends the waiting for one film. */
  private readonly answer = new Map<FilmName, () => void>()
  /** Starts an ending that is waiting for the film before it. */
  private waiting: (() => void) | null = null
  /** Looks whether the film that somebody waits for stands on its last picture. */
  private looking: (() => void) | null = null
  /** The ending that should be on by now, but is still on its way. */
  private late: object | null = null
  private touched = false
  private readonly endingsMayFollow: boolean

  /** `endingsMayFollow`: the endings come on seven seconds after the leaps, so a round may begin while they are still on their way. */
  constructor(addresses: Films, make: () => Each, fetchOne: (url: string) => Promise<string> = fetchFilm, endingsMayFollow = false) {
    this.endingsMayFollow = endingsMayFollow
    this.films = Object.fromEntries(FILM_NAMES.map((name) => [name, make()])) as Record<FilmName, Each>
    this.shown = Object.fromEntries(FILM_NAMES.map((name) => [name, this.bring(name, fetchOne(addresses[name]))])) as Record<FilmName, Promise<void>>
  }

  private async bring(name: FilmName, address: Promise<string>): Promise<void> {
    const film = this.films[name]
    const shown = new Promise<void>((resolve) => {
      this.answer.set(name, resolve)
      film.addEventListener('loadeddata', () => { this.arrived.add(name); resolve() })
      film.addEventListener('error', () => { this.arrived.delete(name); this.lost.add(name); resolve() })
    })
    try { film.src = await address } catch { this.lost.add(name); return }
    if (this.touched) this.open(name)
    return shown
  }

  /** All or none: if only some rounds had a film, its absence would tell the result before the hit. So both leaps count, and all four endings. */
  get ready(): boolean {
    if (this.hopeless) return false
    return FILM_NAMES.every((name) => this.arrived.has(name) || (this.endingsMayFollow && name !== 'safe' && name !== 'fell'))
  }

  /** The drawings have to tell the rounds from now on. */
  get hopeless(): boolean { return this.lost.size > 0 }

  /** Call it while a tap is being handled. An iPhone opens no video before that, not even one that is already in memory. */
  touch(): void {
    if (this.touched) return
    this.touched = true
    for (const name of FILM_NAMES) {
      if (this.films[name].src) this.open(name)
      // It hasn't arrived yet. Loading nothing is enough for an iPhone to remember that this one was touched, so it may be opened and played later.
      else this.films[name].load()
    }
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
      this.lost.add(name)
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
    this.late = null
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
    if (this.endingsMayFollow && !this.arrived.has(name)) { this.follow(name, failed); return }
    if (Math.abs(at - film.currentTime * 1000) > CLOSE_MS) film.currentTime = at / 1000
    // Playing a film that has ended would start it again.
    if (at >= lastOf(name) || film.ended) return
    film.play().catch((error: unknown) => {
      // `stop` interrupts `play`, which isn't a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return
      this.lost.add(name)
      failed()
    })
  }

  /** The leap stands on its last picture until this ending is here. Then it is shown whole. */
  private follow(name: FilmName, failed: () => void): void {
    const mine = this.late = {}
    void this.shown[name].then(() => {
      if (this.late !== mine) return
      this.late = null
      if (this.arrived.has(name)) this.roll({ film: name, at: 0 }, failed)
      else failed()
    })
  }
}

const addresses = new Map<string, Promise<string>>()

/** Every film is fetched whole and played from memory, so nothing is loaded while a leap is on. Calm pictures have no films: at the booth none are fetched, and for one player their turn never comes. */
function fetchFilm(url: string): Promise<string> {
  if (calm() && !takesTurns()) return Promise.reject(new Error('Calm pictures have no films'))
  const known = addresses.get(url) ?? whole(url).then((film) => URL.createObjectURL(film))
  addresses.set(url, known)
  return known
}

/** Up to the hit both leaps are the same, byte for byte. So the fall comes without those bytes and takes them from `safe`. lab/films-part.mjs cuts them out. */
async function whole(url: string): Promise<Blob> {
  if (!url.endsWith('.part')) return bytes(url)
  const [safe, part] = await Promise.all([bytes(url.replace('fall.part', 'safe.mp4')), bytes(url)])
  return joined(safe, part)
}

/** A part begins with four numbers: how large `safe` has to be, how long the fall's own head is, and where in `safe` the shared bytes lie and how many there are. Then come the head and everything after the hit. */
export async function joined(safe: Blob, part: Blob): Promise<Blob> {
  const [size, head = 0, from = 0, length = 0] = new Uint32Array(await part.slice(0, 16).arrayBuffer())
  if (safe.size !== size) throw new Error('This part belongs to another film')
  return new Blob([part.slice(16, 16 + head), safe.slice(from, from + length), part.slice(16 + head)], { type: 'video/mp4' })
}
