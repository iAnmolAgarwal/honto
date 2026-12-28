/**
 * How the game looks. One name in the address picks the world: `?world=lantern` or `?world=storm`. Without it, or with a wrong name, it is black ink.
 * It works on the big screen, the leaderboard and the solo page. The words, places, sounds and rules are the same in all of them.
 * This file has everything that differs, except the colours, which are in worlds.css.
 */
import type { Films } from '../screen/films'
import type { Point } from './bubble'

export type WorldName = 'ink' | 'lantern' | 'storm'

/** How a world's drawings are kept alive. In shares of the picture, and in seconds. */
export interface Living {
  readonly kind: 'lantern' | 'storm'
  readonly texture: number
  readonly sway: number
  readonly wind: number
  /** How far lamps and windows breathe. */
  readonly shimmer: number
  /** How many small things are in the air, and their two colours, before and after a fall. */
  readonly amount: number
  readonly speck: readonly [string, string]
  readonly fell: readonly [string, string]
  /** A slow glow of the clouds. `every` is the time from one to the next. */
  readonly lightning?: { readonly every: number; readonly rise: number; readonly fall: number; readonly strength: number }
}

export interface World {
  /** Where the pictures are. */
  readonly pictures: '/pictures' | '/pictures/lantern' | '/pictures/storm'
  /** The six films of the big moment, or null: then the drawings tell it. */
  readonly films: Films | null
  /** The opening: a film cut from ink layers, or five shots of the world's own drawings. */
  readonly opening: 'film' | 'shots'
  /** The moving layer over a still picture, or null. */
  readonly living: Living | null
  /** Where the giant's mouth is on the platform. */
  readonly giantMouth: Point
}

export const WORLDS: Readonly<Record<WorldName, World>> = {
  ink: {
    pictures: '/pictures',
    films: {
      'safe': '/films/safe.mp4',
      'fell': '/films/fall.mp4',
      'lie-caught': '/films/safe-lie.mp4',
      'truth-believed': '/films/safe-truth.mp4',
      'lie-believed': '/films/fall-lie.mp4',
      'truth-doubted': '/films/fall-truth.mp4',
    },
    opening: 'film', living: null, giantMouth: { x: 0.5, y: 0.285 },
  },
  lantern: {
    pictures: '/pictures/lantern', films: null, opening: 'shots', giantMouth: { x: 0.5, y: 0.27 },
    living: { kind: 'lantern', texture: 0.05, sway: 0.007, wind: 0.0025, shimmer: 0.3, amount: 36, speck: ['#ffb347', '#ff7a3c'], fell: ['#ffe0a0', '#2a0610'] },
  },
  storm: {
    pictures: '/pictures/storm', films: null, opening: 'shots', giantMouth: { x: 0.5, y: 0.27 },
    living: { kind: 'storm', texture: 0.035, sway: 0.006, wind: 0.0025, shimmer: 0.38, amount: 24, speck: ['#bfefff', '#ffe21a'], fell: ['#ffd9d9', '#19060a'], lightning: { every: 9, rise: 0.7, fall: 1.8, strength: 0.3 } },
  },
}

/** The world that an address asks for. `search` is the part from the question mark on. */
export function worldIn(search: string): WorldName {
  const asked = new URLSearchParams(search).get('world')
  return asked !== null && Object.hasOwn(WORLDS, asked) ? (asked as WorldName) : 'ink'
}

/** This page's world. It is read once, so it never changes in the middle of a game. */
export const WORLD: WorldName = worldIn(globalThis.location?.search ?? '')

/** Gives the page the colours of its world. Black ink is what a page looks like without this. */
export function dress(): void {
  if (WORLD === 'ink') return
  document.documentElement.dataset['world'] = WORLD
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = getComputedStyle(document.documentElement).getPropertyValue('--ink')
}
