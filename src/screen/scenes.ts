/**
 * What fills the big screen behind the words. Today every scene is one of our still drawings.
 * To use a moving scene instead, write anything that fits `Scene` (a canvas, a video, Three.js) and put it in `SCENES` under the same name.
 * The words, the buttons, the score and the sounds don't change.
 */
import type { Side } from '../game/contract'
import type { Point } from '../shared/bubble'
import { el } from '../shared/dom'
import { picture, type Picture } from '../shared/pictures'
import { opening } from '../opening/scene'
import { FILM, WIND_UP } from '../shared/reveal'
import type { Leap } from './beats'

export interface Cue {
  /** Show it mirrored. The drawings have one side only, so the other side is the same drawing turned over. */
  readonly flip: boolean
  /** The colour of the person this scene is about. */
  readonly colour: string | null
  /** How the leap goes, for the two leap scenes. */
  readonly leap: Leap | null
  /** Milliseconds since this view began, so a film can go on where a pause stopped it. */
  readonly at: number
  /** Where in this view the leap's film begins. Below zero if it is joined in the middle. */
  readonly filmAt: number
  /** The leap has just ended here, so the picture starts where the leap left the eye and draws back. */
  readonly fromLeap: boolean
}

export interface Scene {
  readonly element: HTMLElement
  /** The scene is on screen from now on. Called again if the cue changes. */
  play(cue: Cue): void
  /** Another scene has taken over. */
  stop(): void
  /** Where the speaker's mouth is right now, from 0 to 1 across and down the unflipped picture. Read on every frame, so a scene may move it. */
  readonly mouth?: Point
  /** Settles when everything the scene needs has arrived, or has failed to. */
  readonly ready?: Promise<void>
}

export type SceneName =
  | 'waiting' | 'lobby' | 'opening' | 'rule' | 'searching' | 'picking' | 'secret' | 'faceoff' | 'spirit-looks-away' | 'spirit-looks-along' | 'leap-left' | 'leap-right'
  | 'lie-caught' | 'truth-believed' | 'lie-believed' | 'truth-doubted'
  | 'new-round' | 'comeback' | 'came-back' | 'win' | 'ended' | 'next-player' | 'paused'

const GIANT_MOUTH: Point = { x: 0.5, y: 0.285 }
const SPIRIT_MOUTH: Point = { x: 0.529, y: 0.241 }

/**
 * The films of the leap, both drawn for a leap to the right and shown mirrored for the left. Without one, today's drawings are used.
 * A film for the falls goes here, as soon as there is one. It must start with the same picture, and hit and end when FILM in reveal.ts says.
 */
const FILMS: Readonly<Record<Leap['how'], string | null>> = { safe: '/films/leap-safe.mp4', fell: null }
export const FILM_URLS = Object.values(FILMS).filter((url) => url !== null)

export const SCENES: Readonly<Record<SceneName, () => Scene>> = {
  'waiting': still('giant', 'at-face'),
  'lobby': still('lobby'),
  'opening': opening,
  'rule': still('platform', 'dim'),
  'searching': still('platform', 'dim breathe'),
  'picking': still('pick', 'glow'),
  'secret': still('platform', 'dim breathe'),
  'faceoff': still('platform', 'breathe', GIANT_MOUTH),
  /** The drawing points right. These two differ only in where the eyes look. */
  'spirit-looks-away': still('alone', '', SPIRIT_MOUTH),
  'spirit-looks-along': still('alone-same', '', SPIRIT_MOUTH),
  'leap-left': leap('left'),
  'leap-right': leap('right'),
  'lie-caught': still('safe', 'from-roof fury'),
  'truth-believed': still('safe-truth', 'from-roof calm'),
  'lie-believed': still('fallen', 'from-drop'),
  'truth-doubted': still('fallen-truth', 'from-drop'),
  'new-round': still('reset'),
  'comeback': still('comeback', 'breathe'),
  'came-back': still('comeback', 'breathe'),
  'win': still('win'),
  'ended': still('end', 'breathe'),
  'next-player': still('next', 'glow keep-eye'),
  'paused': still('platform', 'dim'),
}

function still(name: Picture, look = '', mouth?: Point): () => Scene {
  return () => {
    const element = el('div', `scene ${look}`, picture(name))
    return {
      element,
      ...(mouth && { mouth }),
      play({ flip, colour, fromLeap }) {
        element.classList.toggle('flip', flip)
        element.classList.toggle('draw-back', fromLeap)
        element.style.setProperty('--glow', colour ?? 'transparent')
      },
      stop() {},
    }
  }
}

const REWIND_AFTER_MS = 300

/** Everything from the crouch to the verdict. It has to be one scene, because a film stops when it is taken off the page. */
function leap(side: Side): () => Scene {
  return () => {
    const turned = side === 'left' ? 'turned' : ''
    const films = { safe: filmOf(FILMS.safe), fell: filmOf(FILMS.fell) }
    const dust = el('div', 'dust', ...Array.from({ length: 26 }, (_, i) => {
      const speck = el('i')
      speck.style.cssText = `left:${(i * 61.8034) % 100}%;top:${20 + ((i * 75.4878) % 70)}%;--size:${0.25 + (i % 4) * 0.13}cqw;animation-delay:${-i * 0.7}s`
      return speck
    }))
    const element = el('div', 'scene leap',
      el('div', `shot ready ${turned}`, picture('ready')),
      el('div', 'shot jump', picture(side === 'left' ? 'leap-left' : 'leap')),
      // Close up, so that the giant's face stays out of the picture until it has spoken.
      el('div', `shot on-roof ${turned}`, picture('safe')),
      // In this drawing the left tower falls.
      el('div', `shot in-drop ${side === 'right' ? 'turned' : ''}`, picture('fallen')),
      ...Object.values(films).filter((film) => film !== null).map((film) => el('div', `shot film-${film === films.safe ? 'safe' : 'fell'} ${turned}`, film)),
      dust)
    let film: HTMLVideoElement | null = null
    let begun = false
    const showing = (what: string) => { element.dataset['shows'] = what }
    const drawing = (how: Leap['how'], over: boolean) => showing(!over ? 'jump' : how === 'safe' ? 'on-roof' : 'in-drop')
    showing('ready')
    return {
      element,
      play({ leap: now, at, filmAt }) {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
        element.classList.toggle('dusty', now?.still === true)
        if (!now) {
          showing(calm ? 'jump' : 'ready')
          // A short reveal comes into the film a little later. Both films go there now, so nothing has to jump when one of them starts, and which one it will be can't be told.
          if (filmAt < 0) for (const each of Object.values(films)) if (each) each.currentTime = (WIND_UP.short.at - filmAt) / 1000
          return
        }
        if (!begun) {
          begun = true
          const wanted = films[now.how]
          // A film that hasn't arrived yet would stand still, so this leap is told with the drawings.
          film = !calm && wanted && wanted.readyState >= wanted.HAVE_CURRENT_DATA ? wanted : null
          if (film) roll(film, at - filmAt, () => { film = null; drawing(now.how, true) })
        }
        if (film) showing(`film-${now.how}`)
        else drawing(now.how, now.over)
      },
      stop() {
        begun = false
        film = null
        element.classList.remove('dusty')
        // A film jumps back before the page has drawn the next scene, and its first picture would flash up in between. So it goes back a little later.
        for (const each of Object.values(films)) if (each) { each.pause(); setTimeout(() => { if (!begun) each.currentTime = 0 }, REWIND_AFTER_MS) }
      },
    }
  }
}

/** Starts a film as far in as the story already is. A finished film stays on its last picture. */
function roll(film: HTMLVideoElement, at: number, failed: () => void): void {
  const last = FILM.ends - 1000 / 24 / 2
  if (Math.abs(at - film.currentTime * 1000) > 100) film.currentTime = Math.max(0, Math.min(at, last)) / 1000
  // `stop` interrupts `play`, which isn't a failure.
  if (at < last) film.play().catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) failed() })
}

const fetched = new Map<string, Promise<string>>()

/** Every film is fetched whole at the start and played from memory, so nothing is loaded while the game is on. */
export const fetchFilm = (url: string): Promise<string> => {
  const known = fetched.get(url) ?? fetch(url).then(async (answer) => {
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
    return URL.createObjectURL(await answer.blob())
  })
  fetched.set(url, known)
  return known
}

function filmOf(url: string | null): HTMLVideoElement | null {
  if (!url) return null
  const film = el('video')
  film.muted = true
  film.playsInline = true
  film.preload = 'auto'
  film.disablePictureInPicture = true
  fetchFilm(url).then((address) => { film.src = address }, () => { /* the drawings tell it instead */ })
  return film
}
