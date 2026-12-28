/**
 * What fills the big screen behind the words. Every scene is one of our still drawings, and in some worlds a living layer moves over it.
 * To use a moving scene instead, write anything that fits `Scene` (a canvas, a video, Three.js) and put it in `SCENES` under the same name.
 * The words, the buttons, the score and the sounds don't change.
 */
import type { Point } from '../shared/bubble'
import type { Moment } from '../shared/plans'
import { calm } from '../shared/calm'
import { el } from '../shared/dom'
import { LAST_PICTURES, picture, type Picture } from '../shared/pictures'
import { WORLD, WORLDS } from '../shared/world'
import type { Alive, Living } from '../alive/alive'
import { arena, finale, hand, lobby, spirit, title, type Eyes, type Mood } from '../alive/modules'
import { BONES } from '../living/bones'
import { LivingLayer } from '../living/layer'
import { opening } from '../opening/scene'
import { WIND_UP } from '../shared/reveal'
import { NOBODY, type Leap } from './beats'
import { FILM_NAMES, framesOf, leftFilms, Reel, type Ending } from './films'

export interface Cue {
  /** What this beat is about. Some scenes play it differently: a legend's win is larger than a win. */
  readonly moment: Moment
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
  /** The colours of everybody in the lobby, oldest first. */
  readonly people: readonly string[]
  /** One player at home, who doesn't wait for a crowd. */
  readonly alone: boolean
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
  /** No game is running, and the next one may begin soon. For a scene that lets go of its pictures in between. */
  soon?(): void
}

export type SceneName =
  | 'waiting' | 'lobby' | 'opening' | 'rule' | 'searching' | 'picking' | 'secret' | 'faceoff' | 'spirit-looks-away' | 'spirit-looks-along' | 'leap' | Ending
  | 'new-round' | 'comeback' | 'came-back' | 'win' | 'ended' | 'next-player' | 'paused'

const { films: FILMS, living: LIVING } = WORLDS[WORLD]
/** Moves the drawings, in a world that has it. There is one, and it goes from scene to scene. */
const layer = LIVING && new LivingLayer(LIVING)
/** Alone a new round is over in 0.9 seconds and the giant picks somebody in one. The towers have to be up and the hand open by then. */
const QUICK = 1.9
const SPIRIT_MOUTH: Point = { x: 0.529, y: 0.277 }

export const SCENES: Readonly<Record<SceneName, () => Scene>> = {
  'waiting': over(title, 'giant', 'at-face'),
  'lobby': over(lobby, 'lobby', '', (module, { people }) => module.people(people)),
  'opening': opening,
  'rule': inArena('rule', 'platform', 'dim'),
  'searching': inArena('searching', 'platform', 'dim breathe'),
  'picking': over(hand, 'pick', 'glow', (module, { colour, alone }) => { const speed = alone ? QUICK : 1; if (colour === null || colour === NOBODY) module.search(speed); else module.take(colour, speed) }),
  'secret': inArena('secret', 'platform', 'dim breathe'),
  'faceoff': inArena('faceoff', 'platform', 'breathe'),
  /** The drawing points right. These two differ only in where the eyes look. */
  'spirit-looks-away': inSpirit('away', 'alone'),
  'spirit-looks-along': inSpirit('along', 'alone-same'),
  'leap': leap,
  'lie-caught': still('safe', 'from-roof fury'),
  'truth-believed': still('safe-truth', 'from-roof calm'),
  'lie-believed': still('fallen', 'from-drop'),
  'truth-doubted': still('fallen-truth', 'from-drop'),
  'new-round': inArena('newRound', 'reset'),
  'comeback': over(finale, 'comeback', 'breathe', (module, { moment }) => moment === 'no-more-falls' ? module.lastFall() : module.comeback()),
  'came-back': over(finale, 'comeback', 'breathe', (module) => module.cameBack()),
  'win': over(finale, 'win', '', (module, { moment }) => moment === 'legend' ? module.legend() : module.win()),
  'ended': over(finale, 'end', 'breathe', (module) => module.end()),
  'next-player': over(hand, 'next', 'glow keep-eye', (module, { colour }) => module.raise(colour ?? '#ffffff')),
  'paused': inArena('paused', 'platform', 'dim'),
}

/** A screen mirror changes the arm as well as the direction. Load the
 * alternate drawing with its partner, regardless of the player's choice. */
function drawing(name: Picture) {
  const original = picture(name)
  let alternate: HTMLImageElement | undefined
  const paired = WORLD === 'ink' && (name === 'alone' || name === 'alone-same' ||
    name === 'safe' || name === 'safe-truth' || name === 'fallen' || name === 'fallen-truth')
  const load = () => {
    if (paired) alternate ??= picture(`left/${name}`)
    return alternate
  }
  if (paired) original.addEventListener('load', load, { once: true })
  let current = original
  return {
    original,
    face(mirrored: boolean) {
      const target = (mirrored && load()) || original
      if (current === target) return
      current.replaceWith(target)
      current = target
    },
  }
}

function still(name: Picture, look = '', mouth?: Point): () => Scene {
  return () => {
    const art = drawing(name)
    const element = el('div', `scene ${look}`, art.original)
    const [x, y, r] = BONES[name]?.light ?? []
    if (layer && x !== undefined) element.style.cssText = `--light-x:${x * 100}%;--light-y:${y! * 100}%;--light-r:${r! * 100}%`
    return {
      element,
      ...(mouth && { mouth }),
      play({ flip, colour, fromLeap }) {
        element.classList.toggle('flip', flip)
        art.face(flip)
        element.classList.toggle('draw-back', fromLeap)
        element.style.setProperty('--glow', colour ?? 'transparent')
        if (!calm()) layer?.play(element, name, { colour: x === undefined ? null : colour, reveals: fromLeap })
      },
      stop() { layer?.leave(element) },
    }
  }
}

/** What a living scene hears when it comes on, and again whenever the colour or the people change. */
interface Turn extends Pick<Cue, 'moment' | 'colour' | 'people' | 'alone' | 'flip'> {
  /** Something else was on the screen before. */
  readonly cut: boolean
  /** How many seconds of this are over already. */
  readonly at: number
}
/** In black ink one of the living scenes lies over the drawing. The other worlds have their own layer. */
function over<Module extends Living>(who: Alive<Module>, name: Picture, look: string, act?: (module: Module, turn: Turn) => void, mouth?: Point): () => Scene {
  if (WORLD !== 'ink') return still(name, look, mouth)
  return () => {
    const art = drawing(name)
    const element = el('div', `scene ${look}`, art.original)
    let told: string | null = null
    return {
      element,
      ...(mouth && { mouth }),
      play({ moment, flip, at, colour, people, alone }) {
        element.classList.toggle('flip', flip)
        element.style.setProperty('--glow', colour ?? 'transparent')
        const now = JSON.stringify([moment, colour, people, flip])
        if (now === told) return
        told = now
        art.face(flip)
        const began = performance.now() - at
        who.play(element, (module, cut) => act?.(module, { cut, moment, colour, people, alone, flip, at: (performance.now() - began) / 1000 }))
      },
      stop() { told = null; who.leave(element) },
    }
  }
}
function inArena(mood: Mood, name: Picture, look = ''): () => Scene {
  return over(arena, name, look, (module, { cut, at, alone }) => module.set(mood, { cut, at, speed: alone && mood === 'newRound' ? QUICK : 1 }))
}
function inSpirit(eyes: Eyes, name: Picture): () => Scene {
  return over(spirit, name, '', (module, { at, flip }) => { module.appear(at, flip); module.look(eyes) }, SPIRIT_MOUTH)
}
/** How long the arena takes to become the drawing in which the leap begins. A short wind-up has only a tenth of a second. */
const SETTLE_MS = { full: 182, short: 90 } as const

const REWIND_AFTER_MS = 300

/**
 * Everything from the crouch to the crowd's board, drawn for a leap to the right. It has to be one scene, because a film stops when it is taken off the page.
 * The films lie on top of each other in the order they are told, and each stays up under the next. So there is never a gap while the first picture of the next one is being put on the screen.
 */
function leap(): Scene {
  const makeFilm = () => {
    const film = el('video')
    film.muted = true
    film.playsInline = true
    film.preload = 'auto'
    film.disablePictureInPicture = true
    return film
  }
  const right = FILMS && new Reel(FILMS, makeFilm)
  let left: Reel | null = null
  let reel = right
  const names = reel ? FILM_NAMES : []
  const shots = new Map(names.map((name) => [name, el('div', 'shot film', reel!.films[name])]))
  // For less motion: the picture on which each film ends, so the roof is as large as it is for everybody else.
  const stills = new Map(names.map((name) => [name, picture(LAST_PICTURES[name])]))
  const mirroredStills = new Map<typeof names[number], HTMLImageElement>()
  const stillShots = new Map([...stills].map(([name, still]) => [name, el('div', 'shot film', still)]))
  const dust = el('div', 'dust', ...Array.from({ length: 26 }, (_, i) => {
    const speck = el('i')
    speck.style.cssText = `left:${(i * 61.8034) % 100}%;top:${20 + ((i * 75.4878) % 70)}%;--size:${0.25 + (i % 4) * 0.13}cqw;animation-delay:${-i * 0.7}s`
    return speck
  }))
  const drawn = (name: Picture, look: string) => {
    const art = drawing(name)
    return { name, element: el('div', `shot ${look}`, art.original), face: art.face }
  }
  const drawings = {
    'ready': drawn('ready', 'ready'),
    'ready-late': drawn('ready-late', 'ready-late'),
    'jump-right': drawn('leap', 'jump-right'),
    // This one was drawn for the left.
    'jump-left': drawn('leap-left', 'jump-left turned'),
    // Close up, so that the giant's face stays out of the picture until it has spoken.
    'on-roof': drawn('safe', 'on-roof'),
    // In this drawing the left tower falls.
    'in-drop': drawn('fallen', 'in-drop turned'),
  } as const
  /** Where the last picture of the film comes to life. It is turned over together with the films. */
  const after = el('div', 'after')
  const element = el('div', 'scene leap', ...Object.values(drawings).map((drawing) => drawing.element), ...shots.values(), ...stillShots.values(), after, dust)
  const starts = (['ready', 'ready-late'] as const).map((name) => ({
    slot: drawings[name].element, right: drawings[name].element.firstElementChild!, name,
  }))
  // Keep the initial page requests small. Start the whole second set at
  // the first stage readiness check (even in the lobby), never per verdict.
  const mirroredStarts = new Map<typeof starts[number]['name'], HTMLImageElement>()
  function prepareLeft() {
    if (!left && FILMS) {
      left = new Reel(leftFilms(FILMS), makeFilm)
      for (const name of names) mirroredStills.set(name, picture(`left/${LAST_PICTURES[name]}`))
      for (const { name } of starts) mirroredStarts.set(name, picture(`left/${name}`))
    }
    return left
  }
  let up = false
  /** The ending that goes on, or will as soon as its film stands on its last picture. */
  let goesOn: Ending | null = null
  const goOn = (ending: Ending) => {
    if (goesOn === ending || !reel) return
    goesOn = ending
    const mirrored = reel === left
    finale.ahead((module) => void module.prepare(ending, mirrored))
    reel.atEnd(ending, () => finale.play(after, (module) => module.after(ending, mirrored)))
  }
  const showing = (what: keyof typeof drawings) => {
    element.dataset['shows'] = what
    // The wave of colour comes later, with the whole picture. Here the close-up is as it was drawn.
    if (up && !calm()) layer?.play(drawings[what].element, drawings[what].name)
  }
  showing('ready')
  /** The leap's own first picture is up, before anybody knows how it goes. It is always the one from `safe`, which up to the hit is the same as `fell`. */
  let primed = false
  const prime = () => { if (up && !primed && element.dataset['shows']?.startsWith('ready')) { primed = true; shots.get('safe')!.classList.add('on') } }
  return {
    element,
    films: () => right !== null && prepareLeft() !== null && (calm() ? [...stills.values(), ...mirroredStills.values()].every((still) => still.complete && still.naturalWidth > 0) : right.ready && left!.ready),
    // Without films the drawings tell the round, so they are what a game waits for.
    get ready() { return (right ? Promise.all([right.settled, prepareLeft()!.settled]) : Promise.allSettled([...element.querySelectorAll('img')].map((image) => image.decode()))).then(() => {}) },
    touch: () => { right?.touch(); prepareLeft()?.touch() },
    play({ leap: now, flip, at, filmAt, endingAt, failed }) {
      const selected = flip ? prepareLeft() : right
      if (selected && selected !== reel) {
        reel?.stop()
        reel?.films.safe.removeEventListener('seeked', prime)
        reel = selected
        primed = false
        goesOn = null
        for (const [name, shot] of shots) shot.replaceChildren(selected.films[name])
        for (const [name, shot] of stillShots) shot.replaceChildren((flip ? mirroredStills : stills).get(name)!)
        for (const start of starts) start.slot.replaceChildren(flip ? mirroredStarts.get(start.name)! : start.right)
      }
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
        reel?.cue(joined ? WIND_UP.short.from : 0)
        if (!less && joins && arena.live) {
          const ms = SETTLE_MS[joined ? 'short' : 'full']
          arena.play(element, (module) => module.settle({ late: joined, mirrored: flip, ms }))
          setTimeout(() => arena.leave(element), ms + 20)
        }
        // Browsers give a video slightly other light than a still, so the film's own picture takes over as soon as it can. Then nothing changes when it starts.
        if (!less && reel?.ready) {
          if (reel.films.safe.seeking) reel.films.safe.addEventListener('seeked', prime, { once: true })
          else prime()
        }
      } else if (now.film && less) showing(jump)
      else if (now.film && reel) {
        reel.play(frames, failed)
        if (now.ending) goOn(now.ending)
        else { goesOn = null; finale.leave(after) }
        // A page that joins in the middle has nothing on screen yet. It waits for the right picture instead of showing a wrong one first.
        const top = reel.films[frames.at(-1)!.film]
        if (joins && top.seeking) {
          element.classList.add('finding')
          top.addEventListener('seeked', () => element.classList.remove('finding'), { once: true })
        }
      }
      else {
        drawings['on-roof'].face(flip)
        drawings['in-drop'].face(!flip) // the original fall faces left
        showing(!now.over ? jump : now.how === 'safe' ? 'on-roof' : 'in-drop')
      }
    },
    stop(paused) {
      up = false
      primed = false
      goesOn = null
      element.classList.remove('finding')
      reel?.stop()
      arena.leave(element)
      finale.leave(after)
      layer?.leave(element)
      // The films jump back before the page has drawn the next scene, and a first picture would flash up in between. So they go back a little later.
      if (!paused) setTimeout(() => { if (!up) reel?.cue(0) }, REWIND_AFTER_MS)
    },
  }
}
