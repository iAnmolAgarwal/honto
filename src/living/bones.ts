/** What is where in each drawing. The worlds with a living layer share one composition, so they share this too. Numbers run from 0 to 1 across and down. */
import type { Picture } from '../shared/pictures'

/** Middle, half width, half height, and how near it is: 0 far, 1 close to the camera. */
type Blob = readonly [x: number, y: number, rx: number, ry: number, near: number]

export interface Bones {
  readonly depth: readonly Blob[]
  /** The giant's face. Its light never flickers. */
  readonly face?: Blob
  /** Nothing floats past here, because the picture is close and somebody small stands in it. */
  readonly close?: true
  /** The wave of a safe landing turns every lamp of the giant another colour. */
  readonly many?: true
  /** Loose cloth that the wind moves. */
  readonly cloth?: readonly Blob[]
  /** The light of the person this scene is about. */
  readonly light?: readonly [x: number, y: number, r: number]
  /** Where the blow or the landing happens. The movement of a reveal starts there. */
  readonly hit?: readonly [x: number, y: number]
  readonly mood?: 'calm' | 'safe' | 'fell'
}

const TOWERS: readonly Blob[] = [[0.17, 0.82, 0.18, 0.2, 0.5], [0.83, 0.82, 0.18, 0.2, 0.5]]
const HANDS: readonly Blob[] = [[0.18, 0.34, 0.2, 0.22, 0.42], [0.82, 0.34, 0.2, 0.22, 0.42]]
const FACE: Blob = [0.5, 0.16, 0.14, 0.24, 0.3]
const RUNNER: readonly Blob[] = [[0.5, 0.78, 0.13, 0.26, 0.9], [0.5, 1, 0.26, 0.14, 1]]
const platform: Bones = { face: [0.5, 0.14, 0.17, 0.24, 1], depth: [FACE, ...HANDS, ...TOWERS, ...RUNNER], cloth: [[0.38, 0.72, 0.1, 0.14, 1]] }
const safe: Bones = { many: true, face: [0.51, 0.18, 0.13, 0.24, 1], depth: [[0.5, 0.2, 0.12, 0.24, 0.3], [0.16, 0.6, 0.2, 0.26, 0.6], [0.82, 0.34, 0.2, 0.2, 0.4], [0.82, 0.72, 0.18, 0.24, 0.7]], hit: [0.81, 0.72], mood: 'safe' }
const fallen: Bones = { depth: [[0.68, 0.22, 0.16, 0.26, 0.35], [0.2, 0.55, 0.24, 0.3, 0.75], [0.43, 0.76, 0.12, 0.2, 0.9]], hit: [0.2, 0.68], mood: 'fell' }

const alone: Bones = { face: [0.53, 0.18, 0.12, 0.2, 1], depth: [[0.55, 0.3, 0.2, 0.32, 0.5], ...TOWERS, [0.44, 0.76, 0.1, 0.26, 0.95]], cloth: [[0.5, 0.6, 0.07, 0.05, 1]] }

export const BONES: Partial<Record<Picture, Bones>> = {
  platform, reset: platform, ready: platform, 'ready-late': platform, alone, 'alone-same': alone,
  leap: { face: [0.5, 0.14, 0.17, 0.24, 1], depth: [FACE, ...HANDS, ...TOWERS, [0.5, 0.68, 0.18, 0.22, 0.9]], cloth: [[0.4, 0.56, 0.14, 0.1, 1]] },
  'leap-left': { face: [0.5, 0.14, 0.17, 0.24, 1], depth: [FACE, ...HANDS, ...TOWERS, [0.5, 0.68, 0.18, 0.22, 0.9]], cloth: [[0.6, 0.56, 0.14, 0.1, 1]] },
  safe, 'safe-truth': safe, fallen, 'fallen-truth': fallen,
  pick: { close: true, face: [0.62, 0.24, 0.2, 0.32, 1], depth: [[0.62, 0.22, 0.16, 0.28, 0.35], [0.74, 0.72, 0.26, 0.26, 0.9]], light: [0.725, 0.55, 0.3] },
  next: { close: true, face: [0.62, 0.12, 0.24, 0.3, 1], depth: [[0.6, 0.12, 0.18, 0.2, 0.2], [0.72, 0.7, 0.26, 0.3, 0.9]], light: [0.655, 0.46, 0.34] },
  lobby: { close: true, face: [0.93, 0.25, 0.14, 0.4, 1], depth: [[0.93, 0.2, 0.12, 0.3, 0.6], [0.4, 0.4, 0.5, 0.26, 0.35], ...TOWERS] },
  giant: { close: true, face: [0.74, 0.3, 0.24, 0.5, 1], depth: [[0.74, 0.32, 0.2, 0.5, 0.6]] },
  comeback: { close: true, depth: [[0.72, 0.6, 0.24, 0.5, 0.9]], cloth: [[0.5, 0.55, 0.1, 0.16, 1]] },
  win: { close: true, face: [0.5, 0.22, 0.16, 0.26, 1], depth: [[0.86, 0.5, 0.12, 0.3, 0.9], [0.5, 0.3, 0.2, 0.3, 0.3]], cloth: [[0.7, 0.55, 0.16, 0.12, 1]] },
  end: { close: true, depth: [[0.24, 0.5, 0.14, 0.46, 0.9], [0.62, 0.5, 0.2, 0.36, 0.25]], cloth: [[0.17, 0.3, 0.08, 0.08, 1]] },
}
