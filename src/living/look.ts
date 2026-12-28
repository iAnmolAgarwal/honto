/** What the shaders are told for one moment of one picture. The layer over the still pictures and the shots of the opening both draw with this. */
import type { Picture } from '../shared/pictures'
import type { Living } from '../shared/world'
import type { Bones } from './bones'

export interface Moment {
  /** The clock of the wind and the weather. */
  readonly seconds: number
  /** Seconds since the picture of a result came up. Its wave of colour is over after about three. */
  readonly since: number
  /** The colour of the person this picture is about. */
  readonly colour: string | null
  /** The camera of the opening. Without one the whole picture is seen. */
  readonly view?: View
}
/** The middle of what a camera sees, how close it is, how far it leans, and how far near things slide against far ones. */
export interface View { readonly x: number; readonly y: number; readonly zoom: number; readonly lean: number; readonly push: readonly [number, number] }
/** A `since` for pictures whose wave has already gone by. */
export const LONG_AGO = 99

export type Values = Readonly<Record<string, readonly number[]>>
type Size = readonly [width: number, height: number]

const MOODS = { calm: 0, safe: 1, fell: 2 } as const
const KINDS = { lantern: 1, storm: 2 } as const
const MOST = 60
/** Which part stays when a picture is cropped. The giant's is the corner that `at-face` keeps in stage.css, and the hood is nearly square. */
const FOCUS: Partial<Record<Picture, readonly [number, number]>> = { giant: [0.7, 0], hood: [0.5, 0] }
export const WHOLE: View = { x: 0.5, y: 0.5, zoom: 1, lean: 0, push: [0, 0] }
const rgb = (hex: string): readonly number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

/** How bright the sky's glow is at one moment, from 0 to 1. One slow swell, so it can never flicker. */
export function glowAt(seconds: number, { every, rise, fall }: { readonly every: number; readonly rise: number; readonly fall: number }): number {
  const t = seconds % every
  if (t < rise) return 0.5 - 0.5 * Math.cos((Math.PI * t) / rise)
  return t < rise + fall ? 0.5 + 0.5 * Math.cos((Math.PI * (t - rise)) / fall) : 0
}

export function paintValues(living: Living, picture: Picture, bones: Bones | undefined, size: Size, screen: Size, { seconds, since, colour, view = WHOLE }: Moment): Values {
  const { lightning } = living
  const mood = MOODS[bones?.mood ?? 'calm']
  return {
    uScreen: screen, uPicture: size,
    uFocus: FOCUS[picture] ?? [0.5, 0.5],
    uView: [view.x, view.y, view.zoom, view.lean], uPush: view.push,
    uTime: [seconds], uSince: [since], uHit: bones?.hit ?? [0.5, 0.5], uMany: [bones?.many && living.kind === 'lantern' ? 1 : 0],
    uKind: [KINDS[living.kind]], uMood: [mood], uSway: [living.sway], uWind: [living.wind], uShimmer: [living.shimmer], uTexture: [living.texture],
    // After a fall the power is out and nothing lights the sky.
    uGlow: [lightning && mood !== MOODS.fell ? glowAt(seconds + 5, lightning) * lightning.strength : 0],
    uLight: (colour && bones?.light) || [0, 0, 0], uLightColour: rgb(colour ?? '#ffffff'),
  }
}

export function speckValues(living: Living, bones: Bones | undefined, screen: Size, { seconds, since }: Moment): Values {
  const mood = MOODS[bones?.mood ?? 'calm']
  const [one, two] = mood === MOODS.fell ? living.fell : living.speck
  return { uScreen: screen, uTime: [seconds], uKind: [KINDS[living.kind]], uMood: [mood], uSince: [since], uClose: [bones?.close ? 1 : 0], uOne: rgb(one), uTwo: rgb(two) }
}

/** In the storm nothing but rain is in the air until the result. */
export const specksIn = (living: Living, bones: Bones | undefined): number => (living.kind === 'storm' && (bones?.mood ?? 'calm') === 'calm' ? 0 : Math.min(MOST, living.amount))

/** Paints depth in red, wind in green and the face in blue, small and soft. */
export function sketch(bones: Bones = { depth: [] }): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 144
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, 256, 144)
  // The lighter colour wins in each channel, so near things cover far ones and the wind keeps its own channel.
  pen.globalCompositeOperation = 'lighten'
  for (const [channel, blobs] of [[0, bones.depth], [1, bones.cloth ?? []], [2, bones.face ? [bones.face] : []]] as const) {
    for (const [x, y, rx, ry, near] of blobs) {
      const tone = (k: number) => { const v = Math.round(255 * near * k); return `rgb(${[0, 1, 2].map((i) => (i === channel ? v : 0)).join()})` }
      pen.save()
      pen.translate(x * 256, y * 144)
      pen.scale(rx * 256, ry * 144)
      const soft = pen.createRadialGradient(0, 0, 0.35, 0, 0, 1.25)
      soft.addColorStop(0, tone(1))
      soft.addColorStop(0.5, tone(0.55))
      soft.addColorStop(1, tone(0))
      pen.fillStyle = soft
      pen.fillRect(-1.25, -1.25, 2.5, 2.5)
      pen.restore()
    }
  }
  return canvas
}
