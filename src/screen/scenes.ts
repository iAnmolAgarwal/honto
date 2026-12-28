/**
 * What fills the big screen behind the words. Today every scene is one of our still drawings.
 * To use a moving scene instead, write anything that fits `Scene` (a canvas, a video, Three.js) and put it in `SCENES` under the same name.
 * The words, the buttons, the score and the sounds don't change.
 */
import type { Point } from '../shared/bubble'
import { el } from '../shared/dom'
import { LAST_PICTURES, picture, type Picture } from '../shared/pictures'
import { opening } from '../opening/scene'
import { WIND_UP } from '../shared/reveal'
import type { Leap } from './beats'
import { FILM_NAMES, framesOf, Reel, type Ending } from './films'

export interface Cue {
  /** Show it mirrored. The drawings have one side only, so the other side is the same drawing turned over. */
  readonly flip: boolean
  /** The colour of the person this scene is about. */
  readonly colour: string | null
  /** How the leap goes, for the leap scene. */
  readonly leap: Leap | null
  /** Milliseconds since this view began, so a film can go on where a pause stopped it. */
  readonly at: number
  /** Where in this view the leap's film begins. Below zero if it is joined in the middle. */
  readonly filmAt: number
  /** Where in this view the film of the giant's true face begins. */
  readonly endingAt: number
  /** The leap has just ended here, so the picture starts where the leap left the eye and draws back. */
  readonly fromLeap: boolean
  /** To be called when a film won't play, so the drawings take over. */
  readonly failed: () => void
}

export interface Scene {
  readonly element: HTMLElement
  /** The scene is on screen from now on. Called again if the cue changes. */
  play(cue: Cue): void
  /** Another scene has taken over. After a pause this one may go on from where it is. */
  stop(paused: boolean): void
  /** Whether every film this scene could need is here. */
  readonly films?: () => boolean
  /** Called while the player's first tap is being handled. */
  touch?(): void
  /** Where the speaker's mouth is right now, from 0 to 1 across and down the unflipped picture. Read on every frame, so a scene may move it. */
  readonly mouth?: Point
  /** Settles when everything the scene needs has arrived, or has failed to. */
  readonly ready?: Promise<void>
}

export type SceneName =
  | 'waiting' | 'lobby' | 'opening' | 'rule' | 'searching' | 'picking' | 'secret' | 'faceoff' | 'spirit-looks-away' | 'spirit-looks-along' | 'leap' | Ending
  | 'new-round' | 'comeback' | 'came-back' | 'win' | 'ended' | 'next-player' | 'paused'

const GIANT_MOUTH: Point = { x: 0.5, y: 0.285 }
const SPIRIT_MOUTH: Point = { x: 0.529, y: 0.241 }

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
  'leap': leap,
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
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Everything from the crouch to the crowd's board, drawn for a leap to the right. It has to be one scene, because a film stops when it is taken off the page.
 * The films lie on top of each other in the order they are told, and each stays up under the next. So there is never a gap while the first picture of the next one is being put on the screen.
 */
function leap(): Scene {
  const reel = new Reel(() => {
    const film = el('video')
    film.muted = true
    film.playsInline = true
    film.preload = 'auto'
    film.disablePictureInPicture = true
    return film
  })
  const shots = new Map(FILM_NAMES.map((name) => [name, el('div', 'shot film', reel.films[name])]))
  // For less motion: the picture on which each film ends, so the roof is as large as it is for everybody else.
  const stills = new Map(FILM_NAMES.map((name) => [name, picture(LAST_PICTURES[name])]))
  const stillShots = new Map([...stills].map(([name, still]) => [name, el('div', 'shot film', still)]))
  const dust = el('div', 'dust', ...Array.from({ length: 26 }, (_, i) => {
    const speck = el('i')
    speck.style.cssText = `left:${(i * 61.8034) % 100}%;top:${20 + ((i * 75.4878) % 70)}%;--size:${0.25 + (i % 4) * 0.13}cqw;animation-delay:${-i * 0.7}s`
    return speck
  }))
  const late = el('div', 'shot ready-late', picture('ready-late'))
  const element = el('div', 'scene leap',
    el('div', 'shot ready', picture('ready')), late,
    el('div', 'shot jump-right', picture('leap')),
    // This one was drawn for the left.
    el('div', 'shot jump-left turned', picture('leap-left')),
    // Close up, so that the giant's face stays out of the picture until it has spoken.
    el('div', 'shot on-roof', picture('safe')),
    // In this drawing the left tower falls.
    el('div', 'shot in-drop turned', picture('fallen')),
    ...shots.values(), ...stillShots.values(),
    dust)
  const showing = (what: string) => { element.dataset['shows'] = what }
  showing('ready')
  let up = false
  /** The leap's own first picture is up, before anybody knows how it goes. It is always the one from `safe`, which up to the hit is the same as `fell`. */
  let primed = false
  const prime = () => { if (up && !primed && element.dataset['shows']?.startsWith('ready')) { primed = true; shots.get('safe')!.classList.add('on') } }
  return {
    element,
    films: () => (calm() ? [...stills.values()].every((still) => still.complete && still.naturalWidth > 0) : reel.ready),
    ready: reel.settled.then(() => {}),
    touch: () => reel.touch(),
    play({ leap: now, flip, at, filmAt, endingAt, failed }) {
      const joins = !up
      up = true
      const less = calm()
      element.classList.toggle('flip', flip)
      element.classList.toggle('dusty', now?.still === true)
      element.classList.toggle('fallen', now?.film === true && now.how === 'fell' && now.over)
      const jump = flip ? 'jump-left' : 'jump-right'
      const frames = now?.film ? framesOf(now, { at, filmAt, endingAt }) : []
      const on = (name: string, there: boolean) => there && frames.some(({ film }) => film === name)
      for (const [name, shot] of shots) shot.classList.toggle('on', on(name, !less) || (primed && name === 'safe'))
      for (const [name, shot] of stillShots) shot.classList.toggle('on', on(name, less && now?.over === true))
      if (!now) {
        // A short reveal joins the film a little later, so it starts with the picture from there.
        const joined = filmAt < 0
        showing(less ? jump : joined ? 'ready-late' : 'ready')
        // Both films go there now. So nothing has to jump when one of them starts, and which one it will be can't be told.
        reel.cue(joined ? WIND_UP.short.from : 0)
        // Browsers give a video slightly other light than a still, so the film's own picture takes over as soon as it can. Then nothing changes when it starts.
        if (!less && reel.ready) {
          if (reel.films.safe.seeking) reel.films.safe.addEventListener('seeked', prime, { once: true })
          else prime()
        }
      } else if (now.film && less) showing(jump)
      else if (now.film) {
        reel.play(frames, failed)
        // A page that joins in the middle has nothing on screen yet. It waits for the right picture instead of showing a wrong one first.
        const top = reel.films[frames.at(-1)!.film]
        if (joins && top.seeking) {
          element.classList.add('finding')
          top.addEventListener('seeked', () => element.classList.remove('finding'), { once: true })
        }
      }
      else showing(!now.over ? jump : now.how === 'safe' ? 'on-roof' : 'in-drop')
    },
    stop(paused) {
      up = false
      primed = false
      element.classList.remove('finding')
      reel.stop()
      // The films jump back before the page has drawn the next scene, and a first picture would flash up in between. So they go back a little later.
      if (!paused) setTimeout(() => { if (!up) reel.cue(0) }, REWIND_AFTER_MS)
    },
  }
}
