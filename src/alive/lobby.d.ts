import type { Living, LivingOptions } from './alive'
/** The crowd inside the giant. Every person is a light. */
export interface Lobby extends Living {
  /** One colour for each person, oldest first. Whoever is new flies in. */
  people(colours: readonly string[]): void
}
export function create(canvas: HTMLCanvasElement, options: LivingOptions): Lobby
export interface Light { readonly css: string; readonly id: number }
export function staying<L extends Pick<Light, 'css'>>(entries: readonly L[], colours: readonly string[]): L[]
export function freeSeat(entries: readonly Pick<Light, 'id'>[]): number
