import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PhoneView } from '../game/contract'
import { Hold } from './hold'

const you = { name: 'Copper Fox', colour: '#4cc9f0' }
const closed: PhoneView = { kind: 'guesses-closed', you, yours: 'lie' }
const result: PhoneView = { kind: 'round-result', you, role: { kind: 'crowd', guess: 'lie', correct: true }, outcome: { speaker: { kind: 'giant' }, says: 'left', choice: 'right', safe: 'right', truthful: false, mark: 'safe' } }
const rank: PhoneView = { kind: 'rank', you, place: 1, points: 2, outOf: 3 }
const next: PhoneView = { kind: 'next-round', you, role: 'crowd', round: 4 }
const paused: PhoneView = { kind: 'paused', you }
/** A server that sends the result this long before the giant has told it. */
const EARLY = 6700
let seen: string[]
let hold: Hold

beforeEach(() => { vi.useFakeTimers(); seen = []; hold = new Hold((view) => seen.push(view.kind), EARLY) })
afterEach(() => vi.useRealTimers())

function leap(): void { hold.take(closed); vi.advanceTimersByTime(2000); hold.take(result) }

it('a phone shows the result when the giant has given the verdict, not before', () => {
  leap()
  vi.advanceTimersByTime(3500)
  hold.take(rank)
  vi.advanceTimersByTime(EARLY - 3500 - 1)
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
  vi.advanceTimersByTime(EARLY - 1001)
  expect(seen).toEqual(['guesses-closed', 'paused'])
  vi.advanceTimersByTime(1)
  expect(seen).toEqual(['guesses-closed', 'paused', 'round-result'])
})

it('shows a result at once on a phone that opens late', () => {
  hold.take(result)
  expect(seen).toEqual(['round-result'])
})
