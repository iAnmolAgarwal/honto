import { expect, it } from 'vitest'
import { BOOTH_PACE, SOLO_PACE, type DayRun, type State } from '../src/game/state'
import { newSolo, soloChoice, soloChoose, soloPlayAgain, soloTick, soloView, soloWake, type ScoreStore } from '../src/game/solo'
import { planOf } from '../src/shared/plans'
import { FULL } from '../src/shared/reveal'
import { seeded } from './booth'

const memory = (): ScoreStore & { runs: readonly DayRun[] } => ({ runs: [], load() { return this.runs }, save(runs) { this.runs = runs } })

/** Plays to the score screen, taking `thinking` milliseconds for each choice. */
function play(game: State, scores: ScoreStore, now: number, random: () => number, choose: (view: Extract<ReturnType<typeof soloView>, { kind: 'faceoff' }>) => 'left' | 'right', thinking = 4000) {
  const screens = new Set<string>()
  for (let i = 0; i < 1000; i++) {
    const view = soloView(game)
    screens.add(view.kind)
    if (view.kind === 'ending') return { game, now, view, screens }
    if (view.kind === 'faceoff' && soloChoice(game) === null) {
      now += thinking
      game = soloChoose(game, choose(view), now, random)
    } else {
      now = Math.max(now, soloWake(game)!)
      game = soloTick(game, scores, now, random)
    }
  }
  throw new Error(`stuck at ${soloView(game).kind}`)
}

it('plays alone from start to score screen, keeps the score, and starts the next game cleanly', () => {
  const scores = memory()
  const random = seeded(5)
  const first = play(newSolo(scores, 0, random), scores, 0, random, () => 'left')
  expect([...first.screens]).toEqual(expect.arrayContaining(['opening', 'rule', 'new-round', 'picking', 'faceoff', 'reveal', 'board', 'ending']))
  expect(first.view.run.marks).toHaveLength(10)
  expect(scores.runs).toHaveLength(1)

  const again = soloPlayAgain(first.game, first.now, random)
  expect(soloView(again)).toMatchObject({ kind: 'new-round', run: { marks: [], round: 1, goal: { kind: 'win' } } })
  const second = play(again, scores, first.now, random, () => 'right')
  // They saw the opening and the rule in their first game.
  expect([...second.screens]).not.toEqual(expect.arrayContaining(['opening']))
  expect([...second.screens]).not.toEqual(expect.arrayContaining(['rule']))
  expect(second.view.run.marks).toHaveLength(10)
  expect(scores.runs).toHaveLength(2)
  expect(second.view.today).toHaveLength(2)

  const reopened = newSolo(scores, second.now + 86_400_000, random)
  expect(reopened.today).toHaveLength(2)
})

it('puts a new spirit in front of the player within two seconds of PLAY AGAIN', () => {
  const scores = memory()
  const random = seeded(5)
  const first = play(newSolo(scores, 0, random), scores, 0, random, () => 'left')
  let { now, game } = first
  game = soloPlayAgain(game, now, random)
  while (soloView(game).kind !== 'faceoff') game = soloTick(game, scores, (now = soloWake(game)!), random)
  expect(now - first.now).toBeLessThan(2000)
})

it('lets the runner finish the answer to a second fall before the giant picks again', () => {
  // Measured in the file: after 1.2 seconds the voice has ended, and the rest is silence.
  const SPOKEN_MS = 1200
  for (const pace of [SOLO_PACE, BOOTH_PACE]) for (const moment of ['comeback', 'no-more-falls'] as const) {
    const [from] = planOf(moment, { alone: pace.alone, round: 7, language: 'A', telling: FULL }).clips.find(([, clip]) => clip === 'runner-notyet')!
    expect(pace.comeback + pace.newRound).toBeGreaterThanOrEqual(from + SPOKEN_MS)
  }
})

it('says once that the goal after two falls is lost, for long enough to read it', () => {
  // Two early falls give the comeback; falls in rounds 6 and 7 lose it, and later ones change nothing.
  const falls = [1, 3, 6, 7, 9]
  const random = seeded(3)
  let now = 0
  let game = newSolo(memory(), now, random)
  const told: [number, number][] = []
  for (let view = soloView(game); view.kind !== 'ending'; view = soloView(game)) {
    if (game.stage.kind === 'faceoff' && soloChoice(game) === null) {
      const { safe } = game.stage.speech
      const fell = falls.includes(game.stage.run.played.length + 1)
      game = soloChoose(game, fell ? (safe === 'left' ? 'right' : 'left') : safe, now += 1000, random)
      continue
    }
    const wake = Math.max(now, soloWake(game)!)
    if (view.kind === 'new-round' && view.run.goal.kind === 'play-on' && view.run.goal.justNow) told.push([view.run.round, wake - now])
    game = soloTick(game, memory(), now = wake, random)
  }
  expect(told).toEqual([[8, 2400]])
})

it('takes less than three minutes with four seconds for every choice, however it goes', () => {
  const scores: ScoreStore = { load: () => [], save: () => {} }
  const lengths = Array.from({ length: 1500 }, (_, seed) => {
    const random = seeded(seed)
    return play(newSolo(scores, 0, random), scores, 0, random, () => (random() < 0.5 ? 'left' : 'right')).now / 1000
  }).sort((a, b) => a - b)
  console.log(`1500 solo games, 4 s a choice: ${lengths[0]!.toFixed(1)} to ${lengths.at(-1)!.toFixed(1)} s, middle ${lengths[750]!.toFixed(1)} s`)
  expect(lengths.at(-1)).toBeLessThan(180)
})

it('gives a player who only follows the eyes a 4.6% chance, and a careless one 1.07%', () => {
  const games = 8000
  const random = seeded(77)
  const rate = (choose: Parameters<typeof play>[4]) => {
    const scores: ScoreStore = { load: () => [], save: () => {} }
    let game = newSolo(scores, 0, random)
    let now = 0
    let wins = 0
    for (let i = 0; i < games; i++) {
      const end = play(game, scores, now, random, choose)
      if (end.view.survived >= 9) wins++
      now = end.now
      game = { ...soloPlayAgain(end.game, now, random), today: [] }
    }
    return wins / games
  }
  const within = (value: number, exact: number) => expect(Math.abs(value - exact)).toBeLessThan(4 * Math.sqrt((exact * (1 - exact)) / games))
  const eyes = rate((view) => (view.speaker.kind === 'spirit' ? view.speaker.eyes : 'left'))
  const careless = rate(() => (random() < 0.5 ? 'left' : 'right'))
  console.log(`${games} solo games each: follows the eyes ${(eyes * 100).toFixed(2)}% (exact 4.64%), random ${(careless * 100).toFixed(2)}% (exact 1.07%)`)
  within(eyes, 0.6 ** 10 + 10 * 0.6 ** 9 * 0.4)
  within(careless, 11 / 1024)
}, 60_000)
