import { beforeEach, expect, it, vi } from 'vitest'
import { WORLDS } from '../shared/world'
import { framesOf, joined, Reel, type Film, type FilmName, type Frame } from './films'

/** Just enough of a video: it plays, stops and jumps, and writes down every jump. */
class Fake implements Film {
  src = ''
  seeking = false
  paused = true
  ended = false
  jumps: number[] = []
  refuse: Error | null = null
  touched = false
  private at = 0
  private listeners: [string, () => void][] = []
  get currentTime(): number { return this.at }
  set currentTime(to: number) { this.at = to; this.ended = false; this.jumps.push(to) }
  play(): Promise<void> { if (this.refuse) return Promise.reject(this.refuse); this.paused = false; return Promise.resolve() }
  pause(): void { this.paused = true }
  load(): void { this.touched = true }
  addEventListener(what: string, tell: unknown): void { this.listeners.push([what, tell as () => void]) }
  removeEventListener(what: string, tell: unknown): void { this.listeners = this.listeners.filter((each) => each[0] !== what || each[1] !== tell) }
  tell(what: string): void { for (const [each, tell] of [...this.listeners]) if (each === what) tell() }
  finish(at: number): void { this.at = at; this.paused = true; this.ended = true; this.tell('ended') }
}

let reel: Reel<Fake>
const failed = vi.fn()
const playing = (): FilmName[] => (Object.keys(reel.films) as FilmName[]).filter((name) => !reel.films[name].paused)
const SAFE: Frame = { film: 'safe', at: 0 }
const END: Frame = { film: 'safe', at: 4479 }
const LIE: Frame = { film: 'lie-caught', at: 0 }

beforeEach(() => { reel = new Reel(WORLDS.ink.films!, () => new Fake(), (url) => Promise.resolve(`blob:${url}`)); failed.mockClear() })

const arrives = (name: FilmName) => reel.films[name].tell('loadeddata')
const allArrive = () => { for (const name of Object.keys(reel.films) as FilmName[]) arrives(name) }

it.each(['safe', 'fell', 'lie-caught', 'truth-believed', 'lie-believed', 'truth-doubted'] as const)('is not ready while only %s is missing, so a missing film can’t give a result away', (missing) => {
  for (const name of Object.keys(reel.films) as FilmName[]) if (name !== missing) arrives(name)
  expect(reel.ready).toBe(false)
  arrives(missing)
  expect(reel.ready).toBe(true)
  reel.films[missing].tell('error')
  expect(reel.ready).toBe(false)
})

it('stays ready while the films jump back for the next round', () => {
  allArrive()
  reel.play([END, LIE], failed)
  reel.cue(700)
  expect(reel.ready).toBe(true)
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
  allArrive()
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

it('on an iPhone the first tap opens every film, also one that arrives after it, and leaves them at the beginning', async () => {
  let arrive = (_address: string): void => {}
  reel = new Reel(WORLDS.ink.films!, () => new Fake(), (url) => (url.includes('fall-lie') ? new Promise((resolve) => { arrive = resolve }) : Promise.resolve(url)))
  const late = reel.films['lie-believed']
  const played = vi.spyOn(Fake.prototype, 'play')
  await vi.waitFor(() => expect(reel.films.safe.src).not.toBe(''))
  expect(played).not.toHaveBeenCalled()
  reel.touch()
  expect(played).toHaveBeenCalledTimes(5)
  arrive('late')
  await vi.waitFor(() => expect(played).toHaveBeenCalledTimes(6))
  await vi.waitFor(() => expect(playing()).toEqual([]))
  expect(late.jumps).toEqual([0])
  played.mockRestore()
})

it('has lost its hope when one film can’t be fetched, so the drawings tell the rounds', async () => {
  expect(reel.hopeless).toBe(false)
  reel = new Reel(WORLDS.ink.films!, () => new Fake(), (url) => (url.includes('fall-truth') ? Promise.reject(new Error('404')) : Promise.resolve(url)))
  await vi.waitFor(() => expect(reel.hopeless).toBe(true))
  allArrive()
  expect(reel.ready).toBe(false)
})

it('and when an iPhone that saves its battery refuses to open them', async () => {
  await vi.waitFor(() => expect(reel.films.safe.src).not.toBe(''))
  for (const film of Object.values(reel.films)) film.refuse = new DOMException('not now', 'NotAllowedError')
  reel.touch()
  await vi.waitFor(() => expect(reel.hopeless).toBe(true))
  expect(reel.ready).toBe(false)
})

it('the first tap reaches the films that are still on their way, or an iPhone would never open them', () => {
  reel = new Reel(WORLDS.ink.films!, () => new Fake(), () => new Promise(() => {}))
  reel.touch()
  expect(Object.values(reel.films).every(({ touched }) => touched)).toBe(true)
})

it('for one player a round may begin while the endings are still coming, but never while a leap is', () => {
  reel = new Reel(WORLDS.ink.films!, () => new Fake(), (url) => Promise.resolve(url), true)
  arrives('safe')
  arrives('truth-doubted')
  expect(reel.ready).toBe(false)
  arrives('fell')
  expect(reel.ready).toBe(true)
  reel.films['lie-caught'].tell('error')
  expect(reel.ready).toBe(false)
})

it('an ending that comes late is shown whole, after the leap has stood on its last picture', async () => {
  reel = new Reel(WORLDS.ink.films!, () => new Fake(), (url) => Promise.resolve(url), true)
  arrives('safe')
  arrives('fell')
  reel.play([SAFE], failed)
  reel.films.safe.finish(4.5)
  reel.play([END, { ...LIE, at: 400 }], failed)
  expect(playing()).toEqual([])
  arrives('lie-caught')
  await vi.waitFor(() => expect(playing()).toEqual(['lie-caught']))
  expect(reel.films['lie-caught'].currentTime).toBe(0)
  expect(failed).not.toHaveBeenCalled()
})

it('the fall is put together from its part and the half it shares with the safe leap', async () => {
  const safe = new Blob(['HEADsharedREST'])
  const part = new Blob([new Uint32Array([safe.size, 5, 4, 6]), 'head+', '-fallen'])
  expect(await (await joined(safe, part)).text()).toBe('head+shared-fallen')
  await expect(joined(new Blob(['another film']), part)).rejects.toThrow()
})

it('never shows a picture from before the beginning or after the end', () => {
  const leap = { how: 'fell', film: true, ending: 'truth-doubted', over: true, still: true } as const
  expect(framesOf(leap, { at: 0, filmAt: 500, endingAt: 9000 }).map(({ at }) => at)).toEqual([0, 0])
  const [end, ending] = framesOf(leap, { at: 99_999, filmAt: 500, endingAt: 7400 })
  expect(end!.at / (1000 / 24)).toBeCloseTo(107.5)
  expect(ending!.at / (1000 / 24)).toBeCloseTo(31.5)
})

it('says when an ending stands on its last picture, also for a page that joins after it', () => {
  const stands = vi.fn()
  reel.play([END, LIE], failed)
  reel.atEnd('lie-caught', stands)
  expect(stands).not.toHaveBeenCalled()
  reel.films['lie-caught'].finish(1.33)
  expect(stands).toHaveBeenCalledTimes(1)

  reel.cue(0)
  reel.play(framesOf({ how: 'fell', film: true, ending: 'truth-doubted', over: true, still: true }, { at: 60_000, filmAt: 0, endingAt: 7000 }), failed)
  reel.atEnd('truth-doubted', stands)
  expect(stands).toHaveBeenCalledTimes(2)
})

it('says nothing about an ending that was left before it was over', () => {
  const stands = vi.fn()
  reel.play([END, LIE], failed)
  reel.atEnd('lie-caught', stands)
  reel.stop()
  reel.films['lie-caught'].finish(1.33)
  expect(stands).not.toHaveBeenCalled()
})
