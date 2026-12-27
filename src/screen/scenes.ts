/**
 * What fills the big screen behind the words. Today every scene is one of our still drawings.
 * To use a moving scene instead, write anything that fits `Scene` (a canvas, a video, Three.js) and put it in `SCENES` under the same name.
 * The words, the buttons, the score and the sounds don't change.
 */
import type { Point } from '../shared/bubble'
import { el } from '../shared/dom'
import { picture, type Picture } from '../shared/pictures'

export interface Cue {
  /** Show it mirrored. The drawings have one side only, so the other side is the same drawing turned over. */
  readonly flip: boolean
  /** The colour of the person this scene is about. */
  readonly colour: string | null
}

export interface Scene {
  readonly element: HTMLElement
  /** The scene is on screen from now on. Called again if the cue changes. */
  play(cue: Cue): void
  /** Another scene has taken over. */
  stop(): void
  /** Where the speaker's mouth is right now, from 0 to 1 across and down the unflipped picture. Read on every frame, so a scene may move it. */
  readonly mouth?: Point
}

export type SceneName =
  | 'waiting' | 'lobby' | 'opening' | 'rule' | 'searching' | 'picking' | 'secret' | 'faceoff' | 'spirit-looks-away' | 'spirit-looks-along' | 'leap-left' | 'leap-right'
  | 'lie-caught' | 'truth-believed' | 'lie-believed' | 'truth-doubted'
  | 'new-round' | 'comeback' | 'came-back' | 'win' | 'ended' | 'next-player' | 'paused'

const GIANT_MOUTH: Point = { x: 0.5, y: 0.285 }
const SPIRIT_MOUTH: Point = { x: 0.529, y: 0.241 }

export const SCENES: Readonly<Record<SceneName, () => Scene>> = {
  'waiting': still('giant', 'at-face'),
  'lobby': still('lobby'),
  'opening': film,
  'rule': still('platform', 'dim'),
  'searching': still('platform', 'dim breathe'),
  'picking': still('pick', 'glow'),
  'secret': still('platform', 'dim breathe'),
  'faceoff': still('platform', 'breathe', GIANT_MOUTH),
  /** The drawing points right. These two differ only in where the eyes look. */
  'spirit-looks-away': still('alone', '', SPIRIT_MOUTH),
  'spirit-looks-along': still('alone-same', '', SPIRIT_MOUTH),
  'leap-left': still('leap-left'),
  'leap-right': still('leap'),
  'lie-caught': still('safe'),
  'truth-believed': still('safe-truth'),
  'lie-believed': still('fallen'),
  'truth-doubted': still('fallen-truth'),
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
      play({ flip, colour }) {
        element.classList.toggle('flip', flip)
        element.style.setProperty('--glow', colour ?? 'transparent')
      },
      stop() {},
    }
  }
}

/** The opening: the hood, the platform, the left tower, the right tower, the giant. Five shots of two seconds, then it stays on the platform. */
function film(): Scene {
  const shots = (['hood', 'platform', 'left', 'right', 'giant'] as const).map((shot) => el('div', `shot shot-${shot}`, picture(shot === 'hood' ? 'hood' : 'platform')))
  const element = el('div', 'scene film', picture('platform'), ...shots)
  return {
    element,
    play() { element.classList.add('rolling') },
    stop() { element.classList.remove('rolling') },
  }
}
