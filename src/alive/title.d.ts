export interface LivingTitle {
  readonly ready: Promise<void>
  start(): void
  stop(): void
  seek(seconds: number): Promise<void>
  /** Somebody joined: a light of this colour climbs through the bodies, and the giant notices. */
  join(colour: string): void
  dispose(): void
}
export function create(canvas: HTMLCanvasElement, options?: { readonly calm?: boolean; readonly webgl?: boolean; readonly url?: (file: string) => string; readonly fallback?: () => void }): LivingTitle
