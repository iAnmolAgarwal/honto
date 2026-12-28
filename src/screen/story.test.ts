import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Outcome, Run, ScreenView, Side } from '../game/contract'
import { BOOTH_PACE } from '../game/state'
import { OPENING } from '../opening/cues'
import { tellingOf, timetable } from '../shared/reveal'
import type { Beat } from './beats'
import { Story, type Now } from './story'

const badge = { name: 'Copper Fox', colour: '#4cc9f0' }
const run: Run = { runner: { name: 'Night Wolf', colour: '#ff7a1a' }, marks: ['safe'], round: 2, goal: { kind: 'win' } }
const outcome = (says: Side, choice: Side, safe: Side): Outcome => ({ speaker: { kind: 'person', badge }, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' })
const reveal = (result: Outcome, told = run): ScreenView => ({ kind: 'reveal', run: told, outcome: result })
const board = (result: Outcome, told = run): ScreenView => ({ kind: 'board', run: { ...told, marks: [...told.marks, result.mark] }, outcome: result, correct: 3, wrong: 1, leaders: [], joinUrl: 'http://x' })
const newRound: ScreenView = { kind: 'new-round', run: { ...run, round: 3 } }
const paused: ScreenView = { kind: 'paused' }

const lie = outcome('left', 'right', 'right')
/** Round 2 is an ordinary round, told short. Round 1 is told in full. */
const rounds = [['short', run], ['full', { ...run, marks: [], round: 1 } as Run]] as const
const timesOf = (told: Run, { mark }: Outcome) => timetable(tellingOf(told.marks, mark), mark, false)
const SHORT = timesOf(run, lie)
const LENGTH = SHORT.over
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
  for (const [length, told] of rounds) {
    zero = Date.now()
    drawn = []
    const { parts } = timesOf(told, result)
    story.show(reveal(result, told))
    vi.advanceTimersByTime(20_000)
    expect(moments(), length).toEqual(parts.map(([, at], i) => [at, i < 2 ? 'leap' : rest[i - 2]]))
    for (const { beat } of drawn.slice(0, -1)) {
      expect(beat.scene).toBe(`leap-${result.choice}`)
      expect(beat.strip?.marks).toEqual(told.marks)
    }
    for (const { beat } of drawn.slice(2, -1)) expect(beat.words).toEqual([])
    expect(drawn.at(-1)!.beat.words).toHaveLength(2)
  }
})

it('a board that the server sends early waits until the giant has finished', () => {
  story.show(reveal(lie))
  vi.advanceTimersByTime(3000)
  story.show(board(lie))
  vi.advanceTimersByTime(20_000)
  expect(moments().at(-2)).toEqual([SHORT.told, 'lie-caught'])
  expect(moments().at(-1)).toEqual([LENGTH, 'crowd-result'])
  const seen = moments().map(([, moment]) => moment)
  expect(seen.filter((moment, i) => moment !== seen[i - 1])).toEqual(['leap', 'tower-holds', 'lands', 'quiet', 'verdict-lie', 'lie-caught', 'crowd-result'])
})

it('nothing lies over the opening film, and the runner is named when it stands still', () => {
  story.show({ kind: 'opening', run })
  vi.advanceTimersByTime(60_000)
  expect(drawn.map(({ at, beat }) => [at, beat.strip?.name])).toEqual([[0, undefined], [OPENING.ends, 'Night Wolf']])
})

it('a page that opens in the middle of the opening joins in there, and a late one gets the last picture', () => {
  story.show({ kind: 'opening', run }, 6000)
  vi.advanceTimersByTime(60_000)
  expect(drawn.map(({ at, now }) => [at, now.at])).toEqual([[0, 6000], [OPENING.ends - 6000, OPENING.ends]])
  const late: typeof drawn = []
  new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => false, draw: (beat, now) => late.push({ at: 0, beat, now }) }).show({ kind: 'opening', run }, 40_000)
  expect(late).toHaveLength(1)
  expect(late[0]!.now.at).toBe(40_000)
  expect(late[0]!.beat.strip?.name).toBe('Night Wolf')
})

it('a page that opens on the board shows the board', () => {
  story.show(board(lie))
  expect(moments()).toEqual([[0, 'crowd-result']])
})

it('a page that opens in the middle of the big moment joins in there, and ends with the others', () => {
  for (const [, told] of rounds) for (let elapsed = 0; elapsed < timesOf(told, lie).told; elapsed += 173) {
    story.show(newRound)
    zero = Date.now()
    drawn = []
    story.show(reveal(lie, told), elapsed)
    expect(drawn[0]!.now.at).toBe(elapsed)
    vi.advanceTimersByTime(20_000)
    expect(moments().at(-1)).toEqual([timesOf(told, lie).told - elapsed, 'lie-caught'])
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
    if (stop > 3000) story.show(board(lie))
    drawn = []
    story.show(newRound)
    vi.advanceTimersByTime(20_000)
    expect(drawn.map(({ beat }) => beat.moment), `stopped after ${stop} ms`).toEqual(['new-round'])
  }
})

it('a pause at any point goes on where it stopped, and tells nothing twice', () => {
  for (const [, told] of rounds) for (let stop = 40; stop < timesOf(told, lie).over; stop += 211) {
    zero = Date.now()
    drawn = []
    story.show(reveal(lie, told))
    vi.advanceTimersByTime(stop)
    story.show(paused)
    vi.advanceTimersByTime(60_000)
    const before = drawn.length
    story.show(reveal(lie, told))
    expect(drawn[before]!.now.at).toBe(stop)
    vi.advanceTimersByTime(20_000)
    const seen = drawn.filter(({ beat }) => beat.moment !== 'paused').map(({ beat }) => beat.moment)
    expect(seen.filter((moment, i) => moment !== seen[i - 1])).toEqual(['leap', 'tower-holds', 'lands', 'quiet', 'verdict-lie', 'lie-caught'])
    expect(drawn.at(-1)!.at).toBe(Math.max(timesOf(told, lie).told + 60_000, stop + 60_000))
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
