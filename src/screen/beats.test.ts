import { expect, it } from 'vitest'
import type { Outcome, Run, ScreenView, Side, Speaker } from '../game/contract'
import { partsIn, type Part } from '../shared/reveal'
import { beatOf, type Beat } from './beats'

const badge = { name: 'Copper Fox', colour: '#4cc9f0' }
const run: Run = { runner: { name: 'Night Wolf', colour: '#ff7a1a' }, marks: ['safe', 'fell'], round: 3, goal: { kind: 'win' } }
const person: Speaker = { kind: 'person', badge }
const outcome = (says: Side, choice: Side, safe: Side): Outcome => ({ speaker: person, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' })
const reveal = (says: Side, choice: Side, safe: Side, part: Part): Beat => beatOf({ kind: 'reveal', run, outcome: outcome(says, choice, safe) }, { alone: false, part })

it('the first picture of the leap is the same whichever tower falls, and so is every word until the giant has spoken', () => {
  for (const choice of ['left', 'right'] as const) {
    expect(reveal('left', choice, 'left', 'ready')).toEqual(reveal('left', choice, 'right', 'ready'))
    for (const [part] of partsIn('A')) {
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
})

it('calls the player "You" on the solo page, in the score and in the table', () => {
  const entry = (name: string, survived: number, rank: number) => ({ badge: { ...badge, name }, survived, rank })
  const beat = beatOf({ kind: 'ending', run, ending: 'ended', survived: 6, rank: 2, today: [entry('Old Run', 8, 1), entry('Night Wolf', 6, 2)] }, { alone: true, part: 'leap' })
  expect(beat.strip?.name).toBe('You')
  expect(beat.table?.entries.map((one) => one.badge.name)).toEqual(['Old Run', 'You'])
})
