import type { Living, LivingOptions } from './alive'
import type { Eyes } from './arena.js'
/** The spirit rises, points to the right and speaks. Only its eyes differ. */
export interface Spirit extends Living { look(eyes: Eyes): void; appear(at: number, flip: boolean): void }
export function create(canvas: HTMLCanvasElement, options: LivingOptions): Spirit
