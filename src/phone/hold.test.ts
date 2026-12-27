import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PhoneView } from '../game/contract'
import { BOOTH_PACE } from '../game/state'
import { toldAt, VERDICT_LANGUAGE } from '../shared/reveal'
import { Hold } from './hold'

const you = { name: 'Copper Fox', colour: '#4cc9f0' }
const closed: PhoneView = { kind: 'guesses-closed', you, yours: 'lie' }
const result: PhoneView = { kind: 'round-result', you, role: { kind: 'crowd', guess: 'lie', correct: true }, outcome: { speaker: { kind: 'giant' }, says: 'left', choice: 'right', safe: 'right', truthful: false, mark: 'safe' } }
const rank: PhoneView = { kind: 'rank', you, place: 1, points: 2, outOf: 3 }
const next: PhoneView = { kind: 'next-round', you, role: 'crowd', round: 4 }
const paused: PhoneView = { kind: 'paused', you }
let seen: string[]
let hold: Hold

beforeEach(() => { vi.useFakeTimers(); seen = []; hold = new Hold((view) => seen.push(view.kind)) })
afterEach(() => vi.useRealTimers())

/** The server's own timing, seen from a phone. */
function leap(): void { hold.take(closed); vi.advanceTimersByTime(BOOTH_PACE.leap); hold.take(result) }

it('a phone shows the result when the giant has given the verdict, not before', () => {
  leap()
  vi.advanceTimersByTime(BOOTH_PACE.fall)
  hold.take(rank)
  vi.advanceTimersByTime(toldAt(VERDICT_LANGUAGE) - BOOTH_PACE.leap - BOOTH_PACE.fall - 1)
  expect(seen).toEqual(['guesses-closed'])
  vi.advanceTimersByTime(1)
  expect(seen).toEqual(['guesses-closed', 'rank'])
})

it('drops the result when the host moves on', () => {
  leap()
  hold.take(next)
  vi.advanceTimersByTime(60_000)
  expect(seen).toEqual(['guesses-closed', 'next-round'])
})

it('waits as long as the big screen when the game is paused', () => {
  leap()
  vi.advanceTimersByTime(1000)
  hold.take(paused)
  vi.advanceTimersByTime(60_000)
  hold.take(result)
  vi.advanceTimersByTime(toldAt(VERDICT_LANGUAGE) - BOOTH_PACE.leap - 1001)
  expect(seen).toEqual(['guesses-closed', 'paused'])
  vi.advanceTimersByTime(1)
  expect(seen).toEqual(['guesses-closed', 'paused', 'round-result'])
})

it('shows a result at once on a phone that opens late', () => {
  hold.take(result)
  expect(seen).toEqual(['round-result'])
})
