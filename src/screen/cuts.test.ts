import { afterEach, expect, it, vi } from 'vitest'
import { cutFor, dissolve } from './cuts'
import type { SceneName } from './scenes'

afterEach(() => vi.unstubAllGlobals())

it('uses the same timing for both looks and every ending of the leap', () => {
  for (const speaker of ['faceoff', 'spirit-looks-away', 'spirit-looks-along'] as const) {
    expect(cutFor('secret', speaker)?.ms).toBe(330)
    expect(cutFor(speaker, 'leap')).toBeUndefined()
  }
  for (const end of ['leap', 'lie-caught', 'lie-believed', 'truth-doubted', 'truth-believed'] as const) {
    expect(cutFor('leap', end)).toBeUndefined()
    expect(cutFor(end, 'new-round')?.ms).toBe(330)
    expect(cutFor(end, 'comeback')?.ms).toBe(750)
    expect(cutFor(end, 'comeback', true)?.ms).toBe(350)
    expect(cutFor(end, 'came-back')?.ms).toBe(540)
    expect(cutFor(end, 'win')?.ms).toBe(500)
    expect(cutFor(end, 'ended')?.ms).toBe(630)
  }
})

it('keeps the opening, repicks, pauses and handoff separate', () => {
  const pairs: [SceneName, SceneName, number?][] = [
    ['waiting','lobby',630], ['lobby','opening',500], ['opening','rule',630],
    ['rule','searching',380], ['rule','picking',380], ['picking','secret'],
    ['new-round','picking'], ['secret','picking'], ['paused','comeback'],
    ['win','paused'], ['paused','ended'], ['ended','next-player',630],
  ]
  for (const [a,b,ms] of pairs) expect(cutFor(a,b)?.ms).toBe(ms)
  expect(cutFor('rule','picking',true)?.ms).toBe(350)
})

it('keeps only a dissolve for reduced motion and leaves uncut pairs alone', () => {
  vi.stubGlobal('matchMedia', () => ({matches:true}))
  expect(cutFor('opening','rule')).toBe(dissolve)
  expect(cutFor('picking','secret')).toBeUndefined()
})
