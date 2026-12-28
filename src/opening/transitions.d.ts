import type { Texture, WebGLRenderer, WebGLRenderTarget } from 'three'
export type Cut = 'T1' | 'T2' | 'T3' | 'T4' | 'T5'
export interface CutOptions { readonly dir?: readonly [number, number]; readonly focus?: readonly [number, number]; readonly seed?: number; readonly calm?: boolean; /** The colour of the torn cloth in T3. Paper white, if left out. */ readonly cloth?: readonly [number, number, number]; /** From 0 to 1: the streaks of T1 and the speed lines of T5 are paler and hold still, in less light, for bright pictures full of small lights, which would flicker behind them. */ readonly soft?: number; readonly target?: WebGLRenderTarget | null }
export function seconds(cut: Cut, calm?: boolean): number
export function makeTransitions(renderer: WebGLRenderer): { draw(cut: Cut, from: Texture, to: Texture, at: number, options?: CutOptions): void; readonly ids: readonly string[]; warm(only?: string): void }
