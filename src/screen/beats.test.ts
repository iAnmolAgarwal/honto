import { expect, it } from 'vitest'
import type { Outcome, Run, ScreenView, Side, Speaker } from '../game/contract'
import { FULL, timetable, type Part } from '../shared/reveal'
import { beatOf, type Beat } from './beats'

const badge = { name: 'Copper Fox', colour: '#4cc9f0' }
const run: Run = { runner: { name: 'Night Wolf', colour: '#ff7a1a' }, marks: ['safe', 'fell'], round: 3, goal: { kind: 'win' } }
const person: Speaker = { kind: 'person', badge }
const outcome = (says: Side, choice: Side, safe: Side): Outcome => ({ speaker: person, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' })
const reveal = (says: Side, choice: Side, safe: Side, part: Part): Beat => beatOf({ kind: 'reveal', run, outcome: outcome(says, choice, safe) }, { alone: false, part })

it('the first picture of the leap is the same whichever tower falls, and so is every word until the giant has spoken', () => {
  for (const choice of ['left', 'right'] as const) {
    expect(reveal('left', choice, 'left', 'ready')).toEqual(reveal('left', choice, 'right', 'ready'))
    for (const [part] of timetable(FULL, 'safe', false).parts) {
      if (part === 'told') continue
      const [safe, fell] = [reveal('left', choice, choice, part), reveal('left', choice, choice === 'left' ? 'right' : 'left', part)]
      expect({ ...safe, leap: null, moment: '' }).toEqual({ ...fell, leap: null, moment: '' })
      expect(JSON.stringify(safe.words)).not.toMatch(/lied|truth"|Safe/)
    }
  }
})

it('a lie shows the fury face and the truth the calm one, on the side the runner took', () => {
  expect(reveal('left', 'right', 'right', 'told')).toMatchObject({ scene: 'lie-caught', flip: false })
  expect(reveal('left', 'left', 'left', 'told')).toMatchObject({ scene: 'truth-believed', flip: true })
  expect(reveal('left', 'left', 'right', 'told')).toMatchObject({ scene: 'lie-believed', flip: false })
  expect(reveal('left', 'right', 'left', 'told')).toMatchObject({ scene: 'truth-doubted', flip: true })
})

it('the score takes the new mark only when the tower has fallen', () => {
  expect(reveal('left', 'left', 'right', 'leap').strip?.marks).toEqual(['safe', 'fell'])
  expect(reveal('left', 'left', 'right', 'told').strip).toMatchObject({ marks: ['safe', 'fell', 'fell'], note: '1 safe, 2 falls' })
})

it('a spirit points where it says and looks where its eyes go', () => {
  const beat = (says: Side, eyes: Side) => beatOf({ kind: 'faceoff', run, says, speaker: { kind: 'spirit', badge, eyes } }, { alone: true, part: 'leap' })
  expect(beat('right', 'left')).toMatchObject({ scene: 'spirit-looks-away', flip: false })
  expect(beat('left', 'right')).toMatchObject({ scene: 'spirit-looks-away', flip: true })
  expect(beat('left', 'left')).toMatchObject({ scene: 'spirit-looks-along', flip: true })
})

it('the board on the solo page stays on the fall, because there is no crowd to show', () => {
  const view: ScreenView = { kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome('left', 'right', 'right'), correct: 0, wrong: 0, leaders: [], joinUrl: '' }
  const fall = beatOf({ kind: 'reveal', run, outcome: outcome('left', 'right', 'right') }, { alone: true, part: 'told' })
  expect(beatOf(view, { alone: true, part: 'leap' })).toEqual(fall)
  expect(JSON.stringify(fall.words)).toContain('It said LEFT. You chose RIGHT.')
  expect(fall.crowd).toBeNull()
})

it('the crowd’s board still tells who said what, what the runner chose, and whether it was a lie', () => {
  const board = (says: Side, choice: Side, safe: Side) => JSON.stringify(beatOf({ kind: 'board', run: { ...run, marks: [...run.marks, 'safe'] }, outcome: outcome(says, choice, safe), correct: 2, wrong: 1, leaders: [], joinUrl: 'x' }, { alone: false, part: 'ready' }).words)
  expect(board('left', 'right', 'right')).toContain('"Copper Fox said LEFT.","Night Wolf chose RIGHT.","Copper Fox lied."')
  expect(board('left', 'right', 'left')).toContain('Copper Fox told the truth.')
})

it('only the runner’s name joins the opening film, and only when the last picture stands', () => {
  const opening = (part: Part) => beatOf({ kind: 'opening', run }, { alone: false, part })
  expect(opening('ready').strip).toBeNull()
  expect(opening('told').strip?.name).toBe('Night Wolf')
})

it('calls the player "You" on the solo page, in the score and in the table', () => {
  const entry = (name: string, survived: number, rank: number) => ({ badge: { ...badge, name }, survived, rank })
  const beat = beatOf({ kind: 'ending', run, ending: 'ended', survived: 6, rank: 2, today: [entry('Old Run', 8, 1), entry('Night Wolf', 6, 2)] }, { alone: true, part: 'leap' })
  expect(beat.strip?.name).toBe('You')
  expect(beat.table?.entries.map((one) => one.badge.name)).toEqual(['Old Run', 'You'])
})
