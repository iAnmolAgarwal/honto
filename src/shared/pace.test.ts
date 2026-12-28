import { beforeEach, expect, it } from 'vitest'
import { forgetTheScreen, Pace } from './pace'

const SIZE = [1, .69, .44, .25]
/** A screen with `hertz` pictures a second and a computer that needs `ms` for a full-size one. A late picture waits for the next beat. */
function play(pace: Pace, { hertz, ms, seconds, start = 0 }: { hertz: number; ms: number; seconds: number; start?: number }) {
  const beat = 1000 / hertz
  let now = start, stills = 0, skipped = 0, resized = 0
  while (now < start + seconds * 1000) {
    const step = pace.step(now)
    if (step === 'still') { stills++; break }
    if (step === 'skip') skipped++
    if (step === 'resize') resized++
    const work = step === 'skip' ? 0 : ms * (SIZE[pace.level] ?? 1)
    now += Math.max(1, Math.ceil(work / beat - 1e-6)) * beat
  }
  return { now, stills, skipped, resized, level: pace.level }
}
beforeEach(forgetTheScreen)

it.each([24, 25, 30, 48, 50, 60, 75, 120, 144])('stays sharp on a screen with %i pictures a second when the computer is fast', (hertz) => {
  expect(play(new Pace(), { hertz, ms: 5, seconds: 60 })).toMatchObject({ level: 0, stills: 0, resized: 0 })
})
it('looks twice whether the screen is slow, for all scenes together, and never again', () => {
  expect(play(new Pace(), { hertz: 30, ms: 5, seconds: 60 }).skipped).toBe(14)
  expect(play(new Pace(), { hertz: 30, ms: 5, seconds: 60, start: 60_000 }).skipped).toBe(0)
})
it.each([[20, 1], [30, 2], [50, 3], [60, 3]])('a computer that needs %i ms gets size %i, and then it is smooth', (ms, level) => {
  const pace = new Pace()
  const first = play(pace, { hertz: 60, ms, seconds: 3 })
  expect(first).toMatchObject({ level, stills: 0 })
  expect(play(pace, { hertz: 60, ms, seconds: 20, start: first.now })).toMatchObject({ resized: 0, skipped: 0 })
})
it('also gets smaller on a slow screen when the computer is too slow for that one', () => {
  expect(play(new Pace(), { hertz: 30, ms: 45, seconds: 30 })).toMatchObject({ level: 1, stills: 0 })
})
it('shows the still when even the smallest size is hopeless', () => {
  expect(play(new Pace(), { hertz: 60, ms: 400, seconds: 30 }).stills).toBe(1)
})
it('comes back to the full size after a hiccup, one step with every new scene', () => {
  const pace = new Pace()
  let { now } = play(pace, { hertz: 60, ms: 40, seconds: 2 })
  expect(pace.level).toBeGreaterThan(0)
  for (let scene = 0; scene < 3; scene++) { now = play(pace, { hertz: 60, ms: 5, seconds: 3, start: now }).now; pace.begin(now) }
  expect(pace.level).toBe(0)
})
it('does not go up and down forever on a slow computer', () => {
  const pace = new Pace()
  let now = 0, resized = 0
  for (let scene = 0; scene < 60; scene++) { if (pace.begin(now)) resized++; const played = play(pace, { hertz: 60, ms: 20, seconds: 5, start: now }); now = played.now; resized += played.resized }
  expect(resized).toBeLessThan(10)
})
it('a computer that struggles even at the smallest size is not asked for more', () => {
  const pace = new Pace()
  let now = 0
  for (let scene = 0; scene < 20; scene++) { now = play(pace, { hertz: 60, ms: 130, seconds: 4, start: now }).now; pace.begin(now); expect(pace.level === 3 || scene === 0).toBe(true) }
})
it('one long hiccup on a slow screen does not make the picture smaller', () => {
  const pace = new Pace()
  let now = 0
  for (const beats of [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]) { now += beats * 33.4; expect(pace.step(now)).not.toBe('resize') }
})
it('a wrong first answer is put right when the computer was only busy', () => {
  const pace = new Pace()
  // Busy without a break, so that the pause looks like a screen with 30 pictures a second. Later the same computer is only too slow for the full size.
  let { now } = play(pace, { hertz: 30, ms: 5, seconds: 1 })
  now = play(pace, { hertz: 60, ms: 30, seconds: 60, start: now }).now
  expect(pace.level).toBe(2)
})
it('one busy moment does not make the picture smaller', () => {
  const pace = new Pace()
  let { now } = play(pace, { hertz: 60, ms: 5, seconds: 1 })
  now = play(pace, { hertz: 60, ms: 40, seconds: 0.25, start: now }).now
  expect(play(pace, { hertz: 60, ms: 5, seconds: 10, start: now })).toMatchObject({ level: 0, resized: 0 })
})
it('a page that was hidden for a while does not count as late', () => {
  const pace = new Pace()
  let now = 0
  for (let i = 0; i < 20; i++) { now += i % 5 ? 16.7 : 4000; expect(pace.step(now)).toBe('draw') }
})
it('notices that it has moved to a faster screen', () => {
  const pace = new Pace()
  const slow = play(pace, { hertz: 30, ms: 5, seconds: 5 })
  const fast = play(pace, { hertz: 60, ms: 5, seconds: 2, start: slow.now })
  expect(play(pace, { hertz: 60, ms: 30, seconds: 5, start: fast.now }).level).toBe(2)
})
