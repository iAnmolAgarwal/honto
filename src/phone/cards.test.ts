import { expect, it } from 'vitest'
import type { Outcome, PhoneView, Side } from '../game/contract'
import { awakeCard, cardOf, type Card } from './cards'

const you = { name: 'Copper Fox', colour: '#4cc9f0' }
const wolf = { name: 'Night Wolf', colour: '#ff7a1a' }
const person = { kind: 'person', badge: wolf } as const
const sides: readonly Side[] = ['left', 'right']
const outcomes: readonly Outcome[] = sides.flatMap((says) => sides.flatMap((choice) => sides.map((safe) => (
  { speaker: person, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' } as const))))

const everyView: readonly PhoneView[] = [
  ...(['open', 'you', 'someone-else'] as const).flatMap((runner) => [true, false].map((volunteered) => ({ kind: 'lobby', you, runner, volunteered }) as const)),
  ...(['crowd', 'runner'] as const).flatMap((role): PhoneView[] => [
    { kind: 'rule', you, role }, { kind: 'watch', you, role, picked: wolf }, { kind: 'next-round', you, role, round: 6 },
    ...(['legend', 'win', 'came-back', 'ended'] as const).map((ending) => ({ kind: 'run-over', you, role, ending, survived: 7, points: 5, outOf: 10 }) as const),
  ]),
  ...sides.flatMap((side): PhoneView[] => [
    { kind: 'secret', you, safe: side, habit: { ignored: 3, of: 4 }, deadline: 1 }, { kind: 'said', you, says: side },
    { kind: 'guess', you, speaker: person, says: side, yours: null }, { kind: 'choose', you, speaker: person, says: side, yours: null }, { kind: 'choose', you, speaker: person, says: 'left', yours: side },
  ]),
  ...outcomes.flatMap((outcome): PhoneView[] => [
    { kind: 'round-result', you, outcome, role: { kind: 'runner' } }, { kind: 'round-result', you, outcome, role: { kind: 'picked', point: outcome.mark === 'fell' } },
    ...(['truth', 'lie', null] as const).map((guess) => ({ kind: 'round-result', you, outcome, role: { kind: 'crowd', guess, correct: guess === (outcome.truthful ? 'truth' : 'lie') } }) as const),
  ]),
  { kind: 'wait-for-round', you }, { kind: 'picked', you, deadline: 1 }, { kind: 'time-up', you }, { kind: 'replaced', you }, { kind: 'guesses-closed', you, yours: null }, { kind: 'guesses-closed', you, yours: 'lie' },
  ...([{ kind: 'runner' }, { kind: 'picked', point: true }, { kind: 'crowd', guess: 'lie', correct: true }, { kind: 'crowd', guess: null, correct: false }] as const).map((last) => ({ kind: 'rank', you, place: 3, points: 4, outOf: 5, last }) as const), { kind: 'offer', you, points: 9 }, { kind: 'paused', you },
]

const plain = (words = ''): string => words.replaceAll('\u00a0', ' ')
const wordsOf = ({ title, text, hint }: Card): string => [title, text, hint].filter(Boolean).join(' ')

it('never says "right" for "correct", and never tells anybody to jump', () => {
  for (const view of everyView) {
    const words = wordsOf(cardOf(view))
    expect(words).not.toMatch(/jump/i)
    if (view.kind !== 'secret') expect(words.replace('left or right', '')).not.toMatch(/\bright\b/i)
  }
})

it('shows two answers as an equal pair, so neither is pushed', () => {
  for (const view of everyView) {
    const { buttons } = cardOf(view)
    if (['secret', 'guess'].includes(view.kind) || (view.kind === 'choose' && !view.yours)) expect(buttons?.kind).toBe('pair')
  }
})

it('puts LEFT on the left for the runner, beside RIGHT, and names the person to look at', () => {
  for (const says of sides) {
    const card = cardOf({ kind: 'choose', you, speaker: person, says, yours: null })
    expect(plain(card.hint)).toBe('Find NIGHT WOLF. Look them in the eye.')
    expect(card.buttons).toMatchObject({ kind: 'pair', across: true, choices: [{ label: 'left' }, { label: 'right' }] })
  }
})

it('shows everybody their own guess next to what it was worth, on the result and on the ranking after it', () => {
  const lie = outcomes.find((one) => !one.truthful)!
  for (const [guess, correct, words] of [['lie', true, 'You guessed LIE: +1 point.'], ['truth', false, 'You guessed TRUTH. No point.'], [null, false, 'You didn’t guess. No point.']] as const) {
    const role = { kind: 'crowd', guess, correct } as const
    expect(plain(cardOf({ kind: 'round-result', you, role, outcome: lie }).text)).toBe(words)
    expect(plain(cardOf({ kind: 'rank', you, place: 2, points: 3, outOf: 4, last: role }).hint)).toBe(words)
  }
})

it('hides which tower the runner locked, because others can see the phone', () => {
  const [left, right] = sides.map((yours) => cardOf({ kind: 'choose', you, speaker: person, says: 'left', yours }))
  expect(left).toEqual(right)
})

it('tells the picked person and the crowd which of the four endings happened', () => {
  const title = (says: Side, choice: Side, role: Extract<PhoneView, { kind: 'round-result' }>['role']) =>
    cardOf({ kind: 'round-result', you, role, outcome: outcomes.find((one) => one.says === says && one.choice === choice && one.safe === 'right')! }).title
  expect(title('left', 'right', { kind: 'picked', point: false })).toBe('Caught lying')
  expect(title('right', 'right', { kind: 'picked', point: false })).toBe('They believed you')
  expect(title('left', 'left', { kind: 'picked', point: true })).toBe('You made them fall')
  expect(title('right', 'left', { kind: 'picked', point: true })).toBe('The truth fooled them')
})

it('never hides from the runner that they were chosen', () => {
  expect(cardOf({ kind: 'rule', you, role: 'runner' }).title).toBe('You’re the runner')
  expect(awakeCard({ kind: 'rule', you, role: 'runner' })).toBeNull()
  expect(awakeCard({ kind: 'rule', you, role: 'crowd' })).not.toBeNull()
})
