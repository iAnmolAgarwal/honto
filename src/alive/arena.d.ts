import type { Living, LivingOptions } from './alive'
/** What the giant and the runner do. Every mood is the same scene, and `set` goes from one to the next without a cut. */
export type Mood = 'rule' | 'secret' | 'searching' | 'faceoff' | 'newRound' | 'paused'
export type Eyes = 'away' | 'along'
export interface Arena extends Living {
  set(mood: Mood, how: { cut: boolean; at: number; speed: number }): void
  settle(how: { late: boolean; mirrored: boolean; ms: number }): void
}
export function create(canvas: HTMLCanvasElement, options: LivingOptions): Arena
