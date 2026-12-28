/** One of each, for the whole page. */
import type { Eyes, Mood } from './arena.js'
import { Alive } from './alive'

export const title = new Alive(async (canvas, options) => (await import('./title.js')).create(canvas, options))
export const arena = new Alive(async (canvas, options) => (await import('./arena.js')).create(canvas, options))
export const spirit = new Alive(async (canvas, options) => (await import('./spirit.js')).create(canvas, options))
export type { Eyes, Mood }

/** One after the other, so that the first screen moves first and a small computer isn't asked for everything at once. */
export const prepareAll = async (): Promise<void> => { await title.prepare(); await arena.prepare(); await spirit.prepare() }
