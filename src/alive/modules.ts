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

/** One after the other, so that the first screen moves first and a small computer isn't asked for everything at once. */
export async function prepareAll(): Promise<void> {
  for (const each of [title, lobby, arena, hand, spirit, finale]) await each.prepare()
}

/** Somebody has skipped, so the hand and the spirit are on the screen in a moment. */
export async function prepareQuickly(): Promise<void> {
  for (const each of [hand, spirit, arena, finale]) await each.prepare()
}

/** For one player, who never sees the lobby. The code comes first, so that nothing has to be asked for later on. Then each scene gets ready as soon as its pictures are here, while the opening plays. */
export async function prepareRound(): Promise<void> {
  void Promise.allSettled([import('./arena.js'), import('./hand.js'), import('./spirit.js'), import('./finale.js')])
  for (const each of [arena, hand, spirit, finale]) await each.prepare()
}
