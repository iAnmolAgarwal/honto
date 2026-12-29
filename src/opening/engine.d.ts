import type * as Three from 'three'
import type { Drawing } from './files'
type Uniform<Value> = { value: Value }

export function clamp(x: number, a?: number, b?: number): number
export function lerp(a: number, b: number, k: number): number
export function seg(t: number, a: number, b: number): number
export function smooth(x: number): number
export function outExpo(x: number): number
export function inCubic(x: number): number
export function on(t: number, n: number): number
export function hash(n: number): number
export function load(names: readonly Drawing[], small: boolean): { readonly drawn: ReadonlyMap<Drawing, Promise<void>>; readonly reliefs: Promise<unknown>; readonly whole: Promise<unknown> }

export interface Stone { readonly p: readonly [number, number, number]; readonly r: readonly [number, number, number]; readonly s: number }
export interface Stones extends Three.Mesh { readonly u: { readonly uExp: Uniform<number> }; place(where: (i: number, random: readonly number[]) => Stone | null): void }
export function stones(n: number, seed: number): Stones

export interface Post {
  readonly u: { readonly uRad: Uniform<Three.Vector3>; readonly uDir: Uniform<Three.Vector2>; readonly uLn: Uniform<Three.Vector4>; readonly uLnC: Uniform<number>; readonly uFade: Uniform<number>; readonly uVig: Uniform<number>; readonly uBot: Uniform<number>; readonly uTime: Uniform<number> }
  draw(scene: Three.Scene, camera: Three.Camera, target?: Three.WebGLRenderTarget | null, over?: Three.Scene | null): void
  reset(): void
  /** In the background. */
  compile(): Promise<unknown>
}
export function makePost(renderer: Three.WebGLRenderer, width: number, height: number): Post

export interface Title extends Three.Scene { readonly u: { readonly uT: Uniform<number>; readonly uS: Uniform<number>; readonly uK: Uniform<number>; readonly uTime: Uniform<number>; readonly uShake: Uniform<Three.Vector2> } }
export function makeTitle(words: HTMLCanvasElement): Title
