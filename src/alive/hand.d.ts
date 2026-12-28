import type { Living, LivingOptions } from './alive'
export interface Hand extends Living {
  /** Feels through the crowd while the names spin. */
  search(speed: number): void
  /** Snaps shut around somebody of this colour, and opens. */
  take(colour: string, speed: number): void
  /** Lifts the next runner towards us. */
  raise(colour: string): void
}
export function create(canvas: HTMLCanvasElement, options: LivingOptions): Hand
