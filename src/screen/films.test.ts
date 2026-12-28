import { beforeEach, expect, it, vi } from 'vitest'
import { framesOf, Reel, type Film, type FilmName, type Frame } from './films'

/** Just enough of a video: it plays, stops and jumps, and writes down every jump. */
class Fake implements Film {
  src = ''
  readyState = 4
  paused = true
  ended = false
  jumps: number[] = []
  refuse: Error | null = null
  private at = 0
  private listeners: (() => void)[] = []
  get currentTime(): number { return this.at }
  set currentTime(to: number) { this.at = to; this.ended = false; this.jumps.push(to) }
  play(): Promise<void> { if (this.refuse) return Promise.reject(this.refuse); this.paused = false; return Promise.resolve() }
  pause(): void { this.paused = true }
  addEventListener(_what: string, tell: unknown): void { this.listeners.push(tell as () => void) }
  removeEventListener(_what: string, tell: unknown): void { this.listeners = this.listeners.filter((each) => each !== tell) }
  finish(at: number): void { this.at = at; this.paused = true; this.ended = true; for (const tell of [...this.listeners]) tell() }
}

let reel: Reel<Fake>
const failed = vi.fn()
const playing = (): FilmName[] => (Object.keys(reel.films) as FilmName[]).filter((name) => !reel.films[name].paused)
const SAFE: Frame = { film: 'safe', at: 0 }
const END: Frame = { film: 'safe', at: 4479 }
const LIE: Frame = { film: 'lie-caught', at: 0 }

beforeEach(() => { reel = new Reel(() => new Fake(), (url) => Promise.resolve(`blob:${url}`)); failed.mockClear() })

it('is ready only when all six films are here, so a missing one can’t give a result away', async () => {
  await vi.waitFor(() => expect(new Set(Object.values(reel.films).map((film) => film.src)).size).toBe(6))
  expect(reel.ready).toBe(true)
  for (const film of Object.values(reel.films)) { film.readyState = 1; expect(reel.ready).toBe(false); film.readyState = 4 }
})

it('puts both leaps at the same place before anybody knows how it goes', () => {
  reel.cue(700)
  expect([reel.films.safe.currentTime, reel.films.fell.currentTime]).toEqual([0.7, 0.7])
  expect(playing()).toEqual([])
})

it('plays the leap, then the ending from its first picture, without moving either', () => {
  reel.play([SAFE], failed)
  expect(playing()).toEqual(['safe'])
  reel.films.safe.finish(4.5)
  reel.play([END, LIE], failed)
  reel.play([END, { ...LIE, at: 1300 }], failed)
  expect(playing()).toEqual(['lie-caught'])
  reel.films['lie-caught'].finish(1.333)
  reel.play([END, { ...LIE, at: 1312 }], failed)
  expect(playing()).toEqual([])
  expect([...reel.films.safe.jumps, ...reel.films['lie-caught'].jumps]).toEqual([])
})

it('lets a leap that runs late finish before the ending starts', () => {
  reel.play([SAFE], failed)
  reel.play([END, LIE], failed)
  expect(playing()).toEqual(['safe'])
  reel.films.safe.finish(4.5)
  expect(playing()).toEqual(['lie-caught'])
})

it('goes on after a pause where it stood, and never starts a finished film again', () => {
  reel.play([SAFE], failed)
  reel.films.safe.finish(4.5)
  reel.play([END, LIE], failed)
  reel.stop()
  expect(playing()).toEqual([])
  reel.play([END, { ...LIE, at: 60 }], failed)
  expect(playing()).toEqual(['lie-caught'])
  expect(reel.films['lie-caught'].jumps).toEqual([])
})

it('starts over when a new leap comes while an old ending is still up', () => {
  reel.play([END, LIE], failed)
  reel.play([{ film: 'safe', at: 1000 }], failed)
  expect(reel.films.safe.currentTime).toBe(1)
  expect(playing()).toEqual(['safe'])
})

it('says so when a film won’t play, and isn’t used again, but a pause is no failure', async () => {
  reel.films.safe.refuse = new DOMException('stopped', 'AbortError')
  reel.play([SAFE], failed)
  await Promise.resolve()
  expect(failed).not.toHaveBeenCalled()
  reel.stop()
  reel.films.safe.refuse = new DOMException('not allowed', 'NotAllowedError')
  reel.play([SAFE], failed)
  await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce())
  expect(reel.ready).toBe(false)
})

it('never shows a picture from before the beginning or after the end', () => {
  const leap = { how: 'fell', film: true, ending: 'truth-doubted', over: true, still: true } as const
  expect(framesOf(leap, { at: 0, filmAt: 500, endingAt: 9000 }).map(({ at }) => at)).toEqual([0, 0])
  const [end, ending] = framesOf(leap, { at: 99_999, filmAt: 500, endingAt: 7400 })
  expect(end!.at / (1000 / 24)).toBeCloseTo(107.5)
  expect(ending!.at / (1000 / 24)).toBeCloseTo(31.5)
})
