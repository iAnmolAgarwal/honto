import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Outcome, Run, ScreenView, Side } from '../game/contract'
import { BOOTH_PACE } from '../game/state'
import { OPENING } from '../opening/cues'
import { tellingOf, timetable } from '../shared/reveal'
import type { Beat } from './beats'
import { framesOf } from './films'
import { FILMS_WAIT_MS, Story, type Now } from './story'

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
/** Whether the page has all six films. */
let films: boolean

beforeEach(() => {
  vi.useFakeTimers()
  zero = Date.now()
  drawn = []
  films = true
  story = new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => false, films: () => films, filmed: true, draw: (beat, now) => drawn.push({ at: Date.now() - zero, beat, now }) })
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
      expect(beat).toMatchObject({ scene: 'leap', flip: result.choice === 'left' })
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
  new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => false, films: () => films, filmed: true, draw: (beat, now) => late.push({ at: 0, beat, now }) }).show({ kind: 'opening', run }, 40_000)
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
  story.show({ kind: 'faceoff', run, speaker: { kind: 'person', badge }, says: 'left', chosen: false }, 14_000)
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

/** What the films show at each change, as the scene works it out. */
const frames = () => drawn.map(({ beat, now }) => (beat.leap?.film ? framesOf(beat.leap, now) : null))

it.each(rounds)('a safe round and a fall show the same scene, words and place in the film up to the hit (%s)', (_length, told) => {
  const seen = [lie, outcome('left', 'right', 'left')].map((result) => {
    zero = Date.now()
    drawn = []
    story.show(reveal(result, told))
    vi.advanceTimersByTime(timesOf(told, result).parts[2]![1] - 1)
    const until = drawn.map(({ at, beat, now }) => ({ at, now: { ...now, telling: null }, beat: { ...beat, leap: beat.leap && { ...beat.leap, how: null } } }))
    const places = frames().map((each) => each?.map(({ at }) => at))
    story.show(newRound)
    return { until, places }
  })
  expect(seen[0]).toEqual(seen[1])
  expect(seen[0]!.places).toHaveLength(2)
})

it.each(rounds)('a page that joins in the middle of an ending is as far into it as the others, over the last picture of the leap (%s)', (_length, told) => {
  const times = timesOf(told, lie)
  for (const late of [0, 400, 1200, 5000]) {
    story.show(newRound)
    drawn = []
    story.show(reveal(lie, told), times.endingAt + late)
    const [leap, ending] = frames()[0]!
    expect(leap).toMatchObject({ film: 'safe' })
    expect(leap!.at).toBeGreaterThan(4458)
    expect(ending!.film).toBe('lie-caught')
    if (late < 1300) expect(ending!.at).toBe(late)
    else expect(ending!.at).toBeGreaterThan(1291)
  }
})

it('a pause in the middle of an ending goes on from the same picture', () => {
  story.show(reveal(lie))
  vi.advanceTimersByTime(SHORT.endingAt + 500)
  story.show(paused)
  vi.advanceTimersByTime(30_000)
  story.show(reveal(lie))
  expect(frames().at(-1)![1]).toEqual({ film: 'lie-caught', at: 500 })
})

it('a board whose leap this page never saw stands on the last picture', () => {
  story.show(board(outcome('left', 'left', 'right')))
  const [leap, ending] = frames()[0]!
  expect([leap!.film, ending!.film]).toEqual(['fell', 'lie-believed'])
  expect(ending!.at).toBeGreaterThan(1291)
})

it('with a film missing the drawings tell the whole round, and films that arrive meanwhile wait for the next one', () => {
  films = false
  story.show(newRound)
  story.show(reveal(lie))
  vi.advanceTimersByTime(1000)
  films = true
  vi.advanceTimersByTime(20_000)
  story.show(board(lie))
  expect(frames().every((each) => each === null)).toBe(true)
  expect(drawn.at(-1)!.beat.scene).toBe('lie-caught')
  story.show(newRound)
  story.show(reveal(lie))
  vi.advanceTimersByTime(20_000)
  expect(frames().at(-1)).not.toBeNull()
})

it('when a film won’t play the drawings take over at once, and nothing is told twice', () => {
  story.show(reveal(lie))
  vi.advanceTimersByTime(300)
  story.withoutFilms()
  expect(drawn.at(-1)).toMatchObject({ at: 300, beat: { moment: 'leap', leap: { film: false } } })
  vi.advanceTimersByTime(20_000)
  expect(drawn.at(-1)!.beat.scene).toBe('lie-caught')
  expect(moments().filter(([, moment]) => moment === 'verdict-lie')).toHaveLength(1)
  story.show(newRound)
  const before = drawn.length
  story.withoutFilms()
  expect(drawn).toHaveLength(before)
})

it.each([300, FILMS_WAIT_MS - 50])('a page reloaded in the middle of the big moment waits for its films, and joins in where the others are (%i ms)', (arrive) => {
  films = false
  story.show(reveal(lie), SHORT.endingAt - 1000)
  vi.advanceTimersByTime(arrive)
  expect(drawn).toEqual([])
  films = true
  vi.advanceTimersByTime(50)
  expect(drawn[0]!.now.at).toBe(SHORT.endingAt - 1000 + drawn[0]!.at)
  vi.advanceTimersByTime(20_000)
  expect(moments().at(-1)).toEqual([SHORT.told - SHORT.endingAt + 1000, 'lie-caught'])
  expect(frames().at(-1)![1]!.film).toBe('lie-caught')
})

it('a reloaded page whose films don’t come tells it with the drawings after a moment, and anything else is shown at once', () => {
  films = false
  story.show(reveal(lie), 1000)
  vi.advanceTimersByTime(20_000)
  expect(drawn[0]!.at).toBeGreaterThanOrEqual(FILMS_WAIT_MS)
  expect(drawn[0]!.at).toBeLessThanOrEqual(FILMS_WAIT_MS + 50)
  expect(frames().every((each) => each === null)).toBe(true)
  drawn = []
  zero = Date.now()
  story = new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => false, films: () => films, filmed: true, draw: (beat, now) => drawn.push({ at: Date.now() - zero, beat, now }) })
  story.show(reveal(lie), 1000)
  vi.advanceTimersByTime(200)
  story.show(newRound)
  vi.advanceTimersByTime(20_000)
  expect(moments()).toEqual([[200, 'new-round']])
})

/** A world whose drawings tell every round. */
const drawnWorld = (calm: boolean) => new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => calm, films: () => false, filmed: false, draw: (beat, now) => drawn.push({ at: Date.now() - zero, beat, now }) })

it.each([['with movement', false], ['with less motion', true]] as const)('a world without films tells every round with the drawings, in the same words and at the same times (%s)', (_name, calm) => {
  for (const result of [lie, outcome('left', 'left', 'left'), outcome('left', 'left', 'right'), outcome('left', 'right', 'left')]) for (const [, told] of rounds) {
    const seen = [new Story({ alone: false, pace: BOOTH_PACE, language: 'A', calm: () => calm, films: () => true, filmed: true, draw: (beat, now) => drawn.push({ at: Date.now() - zero, beat, now }) }), drawnWorld(calm)].map((each) => {
      zero = Date.now()
      drawn = []
      each.show(reveal(result, told))
      vi.advanceTimersByTime(20_000)
      return { all: drawn, words: drawn.map(({ at, beat }) => [at, beat.moment, beat.words.map((word) => word.lines.join(' ')), beat.strip, beat.speech]) }
    })
    expect(seen[1]!.words).toEqual(seen[0]!.words)
    expect(seen[1]!.all.every(({ beat }) => beat.leap?.film !== true)).toBe(true)
    // The true face comes with the words, and not a moment before.
    expect(seen[1]!.all.slice(0, -1).every(({ beat }) => beat.scene === 'leap' && beat.leap?.ending == null)).toBe(true)
  }
})

it('a page reloaded in the middle of a reveal joins in at once in a world without films', () => {
  for (const late of [300, 3000, SHORT.endingAt + 100, SHORT.told + 100]) {
    zero = Date.now()
    drawn = []
    drawnWorld(false).show(reveal(lie), late)
    expect(drawn).toHaveLength(1)
    expect(drawn[0]!.now.at).toBe(late)
    vi.advanceTimersByTime(20_000)
    expect(drawn.at(-1)!.beat.scene).toBe('lie-caught')
  }
})

const wordsNow = (): string => drawn.at(-1)!.beat.words.flatMap(({ lines }) => lines).join(' ')
it('calls the picked person by name after five seconds without an answer, and counts the last twenty', () => {
  story.show({ kind: 'picking', run, picked: badge, spin: ['Red Crow', 'Blue Hare'] })
  vi.advanceTimersByTime(3000)
  zero = Date.now()
  drawn = []
  story.show({ kind: 'called', run, picked: badge, limit: 60_000 })
  // The name already stands there, so nothing spins, moves or sounds again.
  expect(moments()).toEqual([[0, 'name-stops']])
  vi.advanceTimersByTime(4900)
  expect(wordsNow()).toBe('Copper Fox')
  vi.advanceTimersByTime(100)
  expect(wordsNow()).toBe('Copper Fox, Look at your phone')
  vi.advanceTimersByTime(34_900)
  expect(wordsNow()).not.toContain('left')
  vi.advanceTimersByTime(100)
  expect(wordsNow()).toBe('Copper Fox, Look at your phone 20 seconds left')
  // They tap at last. The minute goes on, and the server says how much of it is left.
  story.show({ kind: 'secret', run, picked: badge, limit: 15_000 })
  expect(wordsNow()).toBe('Copper Fox knows which tower will fall 15 seconds left')
  vi.advanceTimersByTime(14_000)
  expect(wordsNow()).toContain('1 second left')
})

it('stops the picked person’s clock during a pause, and starts it in the middle for a page that has just opened', () => {
  const called: ScreenView = { kind: 'called', run, picked: badge, limit: 60_000 }
  story.show(called, 3000)
  vi.advanceTimersByTime(1000)
  story.show(paused)
  vi.advanceTimersByTime(100_000)
  story.show(called, 4000)
  expect(wordsNow()).toBe('Copper Fox')
  vi.advanceTimersByTime(1000)
  expect(wordsNow()).toContain('Look at your phone')
})
