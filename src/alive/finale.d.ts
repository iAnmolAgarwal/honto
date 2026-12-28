import type { Living, LivingOptions } from './alive'
import type { Ending } from '../screen/films'

export type FinaleAct = Ending | 'comeback' | 'lastFall' | 'cameBack' | 'win' | 'legend' | 'end'
export interface Finale extends Living {
  prepare(act: FinaleAct, mirrored?: boolean): Promise<void>
  after(ending: Ending, mirrored?: boolean): void
  comeback(): void
  lastFall(): void
  cameBack(): void
  win(): void
  legend(): void
  end(): void
  seek(seconds: number): Promise<void>
  dispose(): void
}
export function create(canvas: HTMLCanvasElement, options: LivingOptions): Finale
