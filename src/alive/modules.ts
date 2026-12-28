/** One of each, for the whole page. */
import type { Eyes, Mood } from './arena.js'
import { Alive } from './alive'

export const title = new Alive(async (canvas, options) => (await import('./title.js')).create(canvas, options))
export const arena = new Alive(async (canvas, options) => (await import('./arena.js')).create(canvas, options))
export const lobby = new Alive(async (canvas, options) => (await import('./lobby.js')).create(canvas, options))
export const hand = new Alive(async (canvas, options) => (await import('./hand.js')).create(canvas, options))
export const spirit = new Alive(async (canvas, options) => (await import('./spirit.js')).create(canvas, options))
export const finale = new Alive(async (canvas, options) => (await import('./finale.js')).create(canvas, options))
export type { Eyes, Mood }

/** One after the other, so that the first screen moves first and a small computer isn't asked for everything at once. One player never sees the lobby. */
export async function prepareAll(alone: boolean): Promise<void> {
  for (const each of alone ? [title, arena, hand, spirit, finale] : [title, lobby, arena, hand, spirit, finale]) await each.prepare()
}
