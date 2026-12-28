import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Outcome, Run, ScreenView, Side } from '../game/contract'
import { BOOTH_PACE } from '../game/state'
import { AFTER_TOLD_MS, partsIn, toldAt } from '../shared/reveal'
import type { Beat } from './beats'
import { Story, type Now } from './story'

const badge = { name: 'Copper Fox', colour: '#4cc9f0' }
const run: Run = { runner: { name: 'Night Wolf', colour: '#ff7a1a' }, marks: ['safe'], round: 2, goal: { kind: 'win' } }
const outcome = (says: Side, choice: Side, safe: Side): Outcome => ({ speaker: { kind: 'person', badge }, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' })
const reveal = (result: Outcome): ScreenView => ({ kind: 'reveal', run, outcome: result })
const board = (result: Outcome): ScreenView => ({ kind: 'board', run: { ...run, marks: [...run.marks, result.mark] }, outcome: result, correct: 3, wrong: 1, leaders: [], joinUrl: 'http://x' })
const newRound: ScreenView = { kind: 'new-round', run: { ...run, round: 3 } }
const paused: ScreenView = { kind: 'paused' }

const lie = outcome('left', 'right', 'right')
const LENGTH = toldAt('A') + AFTER_TOLD_MS.safe
let drawn: { at: number; beat: Beat; now: Now }[]
let zero: number
let story: Story

beforeEach(() => {
  vi.useFakeTimers()
  zero = Date.now()
  drawn = []
  story = new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => false, draw: (beat, now) => drawn.push({ at: Date.now() - zero, beat, now }) })
})
afterEach(() => vi.useRealTimers())
const moments = (): (readonly [number, string])[] => drawn.map(({ at, beat }) => [at, beat.moment])

it.each([
  ['a lie, safe', lie, ['tower-holds', 'lands', 'quiet', 'verdict-lie', 'lie-caught']],
  ['the truth, safe', outcome('left', 'left', 'left'), ['tower-holds', 'lands', 'quiet', 'verdict-truth', 'truth-believed']],
  ['a lie, fell', outcome('left', 'left', 'right'), ['tower-goes', 'drops', 'quiet', 'verdict-lie', 'lie-believed']],
  ['the truth, fell', outcome('left', 'right', 'left'), ['tower-goes', 'drops', 'quiet', 'verdict-truth', 'truth-doubted']],
] as const)('tells %s in order: leap, hit, landing, silence, verdict, and the words and the true face last', (_name, result, rest) => {
  story.show(reveal(result))
  vi.advanceTimersByTime(20_000)
  expect(moments()).toEqual(partsIn('A').map(([, at], i) => [at, i < 2 ? 'leap' : rest[i - 2]]))
  for (const { beat } of drawn.slice(0, -1)) {
    expect(beat.scene).toBe(`leap-${result.choice}`)
    expect(beat.strip?.marks).toEqual(['safe'])
  }
  for (const { beat } of drawn.filter(({ at }) => at >= 2500 && at < toldAt('A'))) expect(beat.words).toEqual([])
  expect(drawn.at(-1)!.beat.words).toHaveLength(2)
})

it('a board that the server sends early waits until the giant has finished', () => {
  story.show(reveal(lie))
  vi.advanceTimersByTime(5500)
  story.show(board(lie))
  vi.advanceTimersByTime(20_000)
  expect(moments().at(-2)).toEqual([toldAt('A'), 'lie-caught'])
  expect(moments().at(-1)).toEqual([LENGTH, 'crowd-result'])
  const seen = moments().map(([, moment]) => moment)
  expect(seen.filter((moment, i) => moment !== seen[i - 1])).toEqual(['leap', 'tower-holds', 'lands', 'quiet', 'verdict-lie', 'lie-caught', 'crowd-result'])
})

it('the host can go on only after the giant has given the verdict', () => {
  expect(BOOTH_PACE.leap).toBeGreaterThanOrEqual(toldAt('A'))
  expect(BOOTH_PACE.fall).toBeGreaterThanOrEqual(Math.max(AFTER_TOLD_MS.safe, AFTER_TOLD_MS.fell))
})

it('a page that opens on the board shows the board', () => {
  story.show(board(lie))
  expect(moments()).toEqual([[0, 'crowd-result']])
})

it('a page that opens in the middle of the big moment joins in there, and ends with the others', () => {
  for (let elapsed = 0; elapsed < toldAt('A'); elapsed += 173) {
    story.show(newRound)
    zero = Date.now()
    drawn = []
    story.show(reveal(lie), elapsed)
    expect(drawn[0]!.now.at).toBe(elapsed)
    vi.advanceTimersByTime(20_000)
    expect(moments().at(-1)).toEqual([toldAt('A') - elapsed, 'lie-caught'])
  }
})

it('a page that opens late does not start sounds that are long over', () => {
  story.show({ kind: 'faceoff', run, speaker: { kind: 'person', badge }, says: 'left' }, 14_000)
  expect(drawn[0]!.now.heardFor).toBe(14_000)
})

it('the newest view wins at any point of the big moment, and nothing comes after it', () => {
  for (let stop = 0; stop <= LENGTH; stop += 97) {
    story.show(reveal(lie))
    vi.advanceTimersByTime(stop)
    if (stop > 5500) story.show(board(lie))
    drawn = []
    story.show(newRound)
    vi.advanceTimersByTime(20_000)
    expect(drawn.map(({ beat }) => beat.moment), `stopped after ${stop} ms`).toEqual(['new-round'])
  }
})

it('a pause at any point goes on where it stopped, and tells nothing twice', () => {
  for (let stop = 40; stop < LENGTH; stop += 211) {
    zero = Date.now()
    drawn = []
    story.show({ kind: 'reveal', run: { ...run, round: 4 }, outcome: lie })
    vi.advanceTimersByTime(stop)
    story.show(paused)
    vi.advanceTimersByTime(60_000)
    const before = drawn.length
    story.show({ kind: 'reveal', run: { ...run, round: 4 }, outcome: lie })
    expect(drawn[before]!.now.at).toBe(stop)
    vi.advanceTimersByTime(20_000)
    const seen = drawn.filter(({ beat }) => beat.moment !== 'paused').map(({ beat }) => beat.moment)
    expect(seen.filter((moment, i) => moment !== seen[i - 1])).toEqual(['leap', 'tower-holds', 'lands', 'quiet', 'verdict-lie', 'lie-caught'])
    expect(drawn.at(-1)!.at).toBe(Math.max(toldAt('A') + 60_000, stop + 60_000))
    story.show(newRound)
  }
})

it('names spin until the giant stops, and only then is somebody called', () => {
  story.show({ kind: 'picking', run, picked: badge, spin: ['Red Crow', 'Blue Hare'] })
  vi.advanceTimersByTime(10_000)
  const seen = moments()
  expect(seen.slice(0, -1).every(([, moment]) => moment === 'giant-picks')).toBe(true)
  expect(seen.at(-1)).toEqual([BOOTH_PACE.spinning - 700, 'name-stops'])
})

it('says how long the solo page has to wait for the giant', () => {
  story.show(reveal(lie))
  vi.advanceTimersByTime(1000)
  expect(story.left()).toBe(LENGTH - 1000)
  vi.advanceTimersByTime(20_000)
  expect(story.left()).toBe(0)
  story.show(newRound)
  expect(story.left()).toBe(0)
})
