export interface OpeningFilm {
  /** Draws the moment `seconds` after the start. Past the end it keeps breathing on the last picture. `calm` is the version for people who asked for less motion. */
  readonly renderAt: (seconds: number, calm: boolean) => void
}
export interface FilmSize { readonly width: number; readonly height: number; readonly shrink: boolean }
export function openFilm(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, size: FilmSize): Promise<OpeningFilm>
