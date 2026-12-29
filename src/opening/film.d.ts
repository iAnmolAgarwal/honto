export interface OpeningFilm {
  /** Draws the moment `seconds` after the start. Past the end it keeps breathing on the last picture. `calm` is the version for people who asked for less motion. */
  readonly renderAt: (seconds: number, calm: boolean) => void
  /** Draws smaller or larger from now on. */
  readonly resize?: (width: number, height: number) => void
  /** Whether the drawings of this moment have all arrived. */
  readonly has?: (seconds: number) => boolean
  /** Settles when the platform and the flights over the towers can be drawn, the first shots that may come late. */
  readonly flights?: Promise<unknown>
  /** Lets go of the drawings it has unpacked. The graphics memory goes with the canvas. */
  readonly dispose?: () => void
}
export interface FilmSize { readonly width: number; readonly height: number; readonly shrink: boolean; /** Somebody is waiting for it: load without pauses. */ readonly hurry?: () => boolean; /** It may begin before the drawings of its later shots are here. */ readonly early?: boolean }
export function openFilm(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, size: FilmSize): Promise<OpeningFilm>
