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
  expect(reveal('left', 'left', 'right', 'told').strip).toMatchObject({ marks: ['safe', 'fell', 'fell'], note: '1 safe, 2 falls' })
})

it('a spirit points where it says and looks where its eyes go', () => {
  const beat = (says: Side, eyes: Side) => beatOf({ kind: 'faceoff', run, says, speaker: { kind: 'spirit', badge, eyes } }, { alone: true, part: 'leap', films: false })
  expect(beat('right', 'left')).toMatchObject({ scene: 'spirit-looks-away', flip: false })
  expect(beat('left', 'right')).toMatchObject({ scene: 'spirit-looks-away', flip: true })
  expect(beat('left', 'left')).toMatchObject({ scene: 'spirit-looks-along', flip: true })
})

it('the board on the solo page stays on the fall, because there is no crowd to show', () => {
  const view: ScreenView = { kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome('left', 'right', 'right'), correct: 0, wrong: 0, leaders: [], joinUrl: '' }
  const fall = beatOf({ kind: 'reveal', run, outcome: outcome('left', 'right', 'right') }, { alone: true, part: 'told', films: false })
  expect(beatOf(view, { alone: true, part: 'leap', films: false })).toEqual(fall)
  expect(JSON.stringify(fall.words)).toContain('It said LEFT. You chose RIGHT.')
  expect(fall.crowd).toBeNull()
})

it('the crowd’s board still tells who said what, what the runner chose, and whether it was a lie', () => {
  const board = (says: Side, choice: Side, safe: Side) => JSON.stringify(beatOf({ kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome(says, choice, safe), correct: 2, wrong: 1, leaders: [], joinUrl: 'x' }, { alone: false, part: 'ready', films: false }).words)
  expect(board('left', 'right', 'right')).toContain('"Copper Fox said LEFT.","Night Wolf chose RIGHT.","Copper Fox lied."')
  expect(board('left', 'right', 'left')).toContain('Copper Fox told the truth.')
})

it('only the runner’s name joins the opening film, and only when the last picture stands', () => {
  const opening = (part: Part) => beatOf({ kind: 'opening', run }, { alone: false, part, films: true })
  expect(opening('ready').strip).toBeNull()
  expect(opening('told').strip?.name).toBe('Night Wolf')
})

it('calls the player "You" on the solo page, in the score and in the table', () => {
  const entry = (name: string, survived: number, rank: number) => ({ badge: { ...badge, name }, survived, rank })
  const beat = beatOf({ kind: 'ending', run, ending: 'ended', survived: 6, rank: 2, today: [entry('Old Run', 8, 1), entry('Night Wolf', 6, 2)] }, { alone: true, part: 'leap', films: false })
  expect(beat.strip?.name).toBe('You')
  expect(beat.table?.entries.map((one) => one.badge.name)).toEqual(['Old Run', 'You'])
})
