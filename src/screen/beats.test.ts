import { expect, it } from 'vitest'
import type { Outcome, Run, ScreenView, Side, Speaker } from '../game/contract'
import { FULL, timetable, type Part } from '../shared/reveal'
import { beatOf, type Beat } from './beats'

const badge = { name: 'Copper Fox', colour: '#4cc9f0' }
const run: Run = { runner: { name: 'Night Wolf', colour: '#ff7a1a' }, marks: ['safe', 'fell'], round: 3, goal: { kind: 'win' } }
const person: Speaker = { kind: 'person', badge }
const outcome = (says: Side, choice: Side, safe: Side): Outcome => ({ speaker: person, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' })
const reveal = (says: Side, choice: Side, safe: Side, part: Part, films = true): Beat => beatOf({ kind: 'reveal', run, outcome: outcome(says, choice, safe) }, { alone: false, part, films })

const PARTS = timetable(FULL, 'safe', false).parts.map(([part]) => part)
const other = (side: Side): Side => (side === 'left' ? 'right' : 'left')

it.each([true, false])('up to the hit nothing but the name of the film differs, and no word tells the result before the giant has (films: %s)', (films) => {
  for (const says of ['left', 'right'] as const) for (const choice of ['left', 'right'] as const) for (const part of PARTS) {
    if (part === 'told') continue
    const [safe, fell] = [reveal(says, choice, choice, part, films), reveal(says, choice, other(choice), part, films)]
    if (part === 'ready') expect(safe).toEqual(fell)
    else if (part === 'leap') expect({ ...safe, leap: { ...safe.leap, how: 'fell' } }).toEqual(fell)
    else expect({ ...safe, leap: null, moment: '' }).toEqual({ ...fell, leap: null, moment: '' })
    expect(JSON.stringify([safe.words, fell.words])).not.toMatch(/lied|truth"|Safe|fell/)
  }
})

it.each([
  ['left', 'right', 'right', 'lie-caught'], ['right', 'left', 'left', 'lie-caught'], ['left', 'left', 'left', 'truth-believed'], ['right', 'right', 'right', 'truth-believed'],
  ['left', 'left', 'right', 'lie-believed'], ['right', 'right', 'left', 'lie-believed'], ['left', 'right', 'left', 'truth-doubted'], ['right', 'left', 'right', 'truth-doubted'],
] as const)('says %s, chose %s, safe %s: the ending is %s from the verdict to the board, mirrored for the left', (says, choice, safe, ending) => {
  const film = { scene: 'leap', flip: choice === 'left', leap: { how: choice === safe ? 'safe' : 'fell', film: true, ending } }
  const board: ScreenView = { kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome(says, choice, safe), correct: 0, wrong: 0, leaders: [], joinUrl: 'x' }
  expect(reveal(says, choice, safe, 'quiet').leap?.ending).toBeNull()
  for (const beat of [reveal(says, choice, safe, 'verdict'), reveal(says, choice, safe, 'told'), beatOf(board, { alone: false, part: 'ready', films: true })]) expect(beat).toMatchObject(film)
  expect(reveal(says, choice, safe, 'told').moment).toBe(ending)
  // Without the films each ending has a drawing. The falls were drawn on the left.
  expect(reveal(says, choice, safe, 'told', false)).toMatchObject({ scene: ending, flip: choice === (choice === safe ? 'left' : 'right'), leap: null })
})

it('the score takes the new mark only when the tower has fallen', () => {
  expect(reveal('left', 'left', 'right', 'leap').strip?.marks).toEqual(['safe', 'fell'])
  expect(reveal('left', 'left', 'right', 'told').strip).toMatchObject({ marks: ['safe', 'fell', 'fell'] })
})

it('a spirit points where it says and looks where its eyes go', () => {
  const beat = (says: Side, eyes: Side) => beatOf({ kind: 'faceoff', run, says, chosen: false, speaker: { kind: 'spirit', badge, eyes } }, { alone: true, part: 'leap', films: false })
  expect(beat('right', 'left')).toMatchObject({ scene: 'spirit-looks-away', flip: false })
  expect(beat('left', 'right')).toMatchObject({ scene: 'spirit-looks-away', flip: true })
  expect(beat('left', 'left')).toMatchObject({ scene: 'spirit-looks-along', flip: true })
})

it('the board on the solo page stays on the fall, because there is no crowd to show', () => {
  const view: ScreenView = { kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome('left', 'right', 'right'), correct: 0, wrong: 0, leaders: [], joinUrl: '' }
  const fall = beatOf({ kind: 'reveal', run, outcome: outcome('left', 'right', 'right') }, { alone: true, part: 'told', films: false })
  expect(beatOf(view, { alone: true, part: 'leap', films: false })).toEqual(fall)
  expect(JSON.stringify(fall.words)).toContain('It said LEFT.')
  expect(fall.crowd).toBeNull()
})

it('the crowd’s board still tells who said what, and whether it was a lie', () => {
  const board = (says: Side, choice: Side, safe: Side) => JSON.stringify(beatOf({ kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome(says, choice, safe), correct: 2, wrong: 1, leaders: [], joinUrl: 'x' }, { alone: false, part: 'ready', films: false }).words)
  expect(board('left', 'right', 'right')).toContain('"Copper Fox said LEFT.","It was a lie."')
  expect(board('left', 'right', 'left')).toContain('"Copper Fox said LEFT.","It was the truth."')
})

it('only the runner’s name joins the opening film, and only when the last picture stands', () => {
  const opening = (part: Part) => beatOf({ kind: 'opening', run }, { alone: false, part, films: true })
  expect(opening('ready').strip).toBeNull()
  expect(opening('told').strip?.name).toBe('Night Wolf')
})

it('shows no animal names on the solo page, where nobody was ever given one', () => {
  const entry = (name: string, survived: number, rank: number) => ({ badge: { ...badge, name }, survived, rank })
  const table = (rank: number, today: ReturnType<typeof entry>[], alone = true) =>
    beatOf({ kind: 'ending', run, ending: 'ended', survived: 5, rank, today }, { alone, part: 'leap', films: false })
  // A first game has nothing to be compared with.
  expect(table(1, [entry('Night Wolf', 5, 1)]).table).toBeNull()
  const second = table(2, [entry('Copper Fox', 7, 1), entry('Night Wolf', 5, 2)])
  expect(second.strip?.name).toBe('You')
  expect(second.table?.entries.map((one) => [one.rank, one.badge.name])).toEqual([[1, 'Earlier game'], [2, 'This game']])
  const fifth = table(5, [entry('Copper Fox', 8, 1), entry('Velvet Owl', 7, 2), entry('Rusty Koi', 7, 3), entry('Jade Kite', 6, 4), entry('Night Wolf', 5, 5)])
  expect(fifth.table?.entries.map((one) => [one.rank, one.badge.name])).toEqual([[1, 'Earlier game'], [2, 'Earlier game'], [5, 'This game']])
  // At the booth everybody has a name.
  expect(table(2, [entry('Copper Fox', 7, 1), entry('Night Wolf', 5, 2)], false).table?.entries.map((one) => one.badge.name)).toEqual(['Copper Fox', 'Night Wolf'])
})

it('says when the new goal is lost, and when it is reached', () => {
  const words = (view: ScreenView) => beatOf(view, { alone: true, part: 'ready', films: true }).words.flatMap(({ lines }) => lines)
  const round = (goal: Run['goal']) => words({ kind: 'new-round', run: { ...run, round: 8, goal } })
  expect(round({ kind: 'play-on', left: 2, justNow: false })).toEqual(['Round 8'])
  expect(round({ kind: 'play-on', left: 3, justNow: true })).toEqual(['Round 8', 'Too many falls.', 'Play for a high score.'])
  expect(round({ kind: 'comeback', needed: 3, left: 3 })).toEqual(['Round 8'])
  expect(round({ kind: 'win' })).toEqual(['Round 8'])
  expect(words({ kind: 'ending', run, ending: 'came-back', survived: 8, rank: 1, today: [] })).toContain('You reached the new goal.')
})

it('asks for the last rounds in plain words, also when only one is left', () => {
  const goal = (goal: Run['goal'], round: number) => beatOf({ kind: 'comeback', run: { ...run, round, goal } }, { alone: false, part: 'ready', films: true }).words[1]?.lines
  expect(goal({ kind: 'comeback', needed: 4, left: 5 }, 6)).toEqual(['Survive 4 of the last 5 rounds.'])
  // The second fall came early, and the next rounds don't count for the new goal.
  expect(goal({ kind: 'comeback', needed: 4, left: 5 }, 4)).toEqual(['Survive 4 of rounds 6 to 10.'])
  expect(goal({ kind: 'comeback', needed: 3, left: 3 }, 8)).toEqual(['Survive the last 3 rounds.'])
  expect(goal({ kind: 'comeback', needed: 1, left: 1 }, 10)).toEqual(['Survive the last round.'])
  expect(goal({ kind: 'no-more-falls', left: 2 }, 9)).toEqual(['Survive the last 2 rounds.'])
  expect(goal({ kind: 'no-more-falls', left: 1 }, 10)).toEqual(['Survive the last round.'])
})

it('does not tell a solo winner with one fall that they saw through everybody', () => {
  const words = (alone: boolean) => beatOf({ kind: 'ending', run, ending: 'win', survived: 9, rank: 1, today: [] }, { alone, part: 'ready', films: true }).words.map(({ lines }) => lines.join(' '))
  expect(words(true)).toEqual(['9/10', 'You beat the spirits'])
  expect(words(false)).toEqual(['9/10', 'You beat the crowd'])
})

it('says that the runner is choosing and has chosen, and changes nothing else', () => {
  const beat = (chosen: boolean, alone = false) => beatOf({ kind: 'faceoff', run, says: 'left', chosen, speaker: person }, { alone, part: 'ready', films: true })
  expect(beat(false).strip).toMatchObject({ name: 'Night Wolf', does: 'is choosing' })
  expect(beat(true)).toEqual({ ...beat(false), strip: { ...beat(false).strip, does: 'has chosen' } })
  // Alone nobody waits for anybody else.
  expect(beat(true, true)).toEqual(beat(false, true))
  expect(beat(true, true).strip).not.toHaveProperty('does')
})

it('shows a leaderboard and a best guesser only when somebody can guess', () => {
  const board = (leaders: Extract<ScreenView, { kind: 'board' }>['leaders'], films: boolean) => beatOf({ kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome('left', 'right', 'right'), correct: 0, wrong: 0, leaders, joinUrl: 'x' }, { alone: false, part: 'ready', films })
  for (const films of [true, false]) {
    const alone = board([], films)
    expect(alone.crowd).toBeNull()
    expect(JSON.stringify(alone.words)).not.toContain('guesser')
    // More people can still join, and the round is still told.
    expect(alone.qr).toBe('x')
    expect(JSON.stringify(alone.words)).toContain('It was a lie.')
    const crowd = board([{ badge, points: 0, place: 1 }], films)
    expect(crowd.crowd?.leaders).toHaveLength(1)
    expect(JSON.stringify(crowd.words)).toContain('Best guesser plays next')
  }
})

it('keeps the new goal in sight until the leap, and never lets it tell how a round went', () => {
  const strip = (view: ScreenView) => beatOf(view, { alone: true, part: 'ready', films: true }).strip
  const goal = (goal: Run['goal'], round: number) => strip({ kind: 'new-round', run: { ...run, round, goal } })?.goal
  expect(goal({ kind: 'win' }, 3)).toBeUndefined()
  expect(goal({ kind: 'comeback', needed: 4, left: 5 }, 4)).toBe('Comeback: rounds 6 to 10')
  expect(goal({ kind: 'comeback', needed: 3, left: 4 }, 7)).toBe('Comeback: survive 3 of 4')
  expect(goal({ kind: 'comeback', needed: 0, left: 1 }, 10)).toBe('Comeback done')
  expect(goal({ kind: 'no-more-falls', left: 2 }, 9)).toBe('No more falls')
  expect(goal({ kind: 'play-on', left: 2, justNow: false }, 9)).toBeUndefined()
  const later = { ...run, round: 7, goal: { kind: 'comeback', needed: 3, left: 4 } } as const
  for (const alone of [true, false]) for (const part of PARTS) expect(beatOf({ kind: 'reveal', run: later, outcome: outcome('left', 'left', 'right') }, { alone, part, films: true }).strip).not.toHaveProperty('goal')
})
