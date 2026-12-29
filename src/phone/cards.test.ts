import { expect, it } from 'vitest'
import type { Goal, Outcome, PhoneView, Side } from '../game/contract'
import { timeLeft } from '../shared/words'
import { awakeCard, cardOf, statusCard, type Card } from './cards'

const you = { name: 'Copper Fox', colour: '#4cc9f0' }
const wolf = { name: 'Night Wolf', colour: '#ff7a1a' }
const person = { kind: 'person', badge: wolf } as const
const sides: readonly Side[] = ['left', 'right']
const outcomes: readonly Outcome[] = sides.flatMap((says) => sides.flatMap((choice) => sides.map((safe) => (
  { speaker: person, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' } as const))))

const goals: readonly (readonly [Goal, number])[] = [[{ kind: 'win' }, 6], [{ kind: 'comeback', needed: 4, left: 5 }, 4], [{ kind: 'comeback', needed: 4, left: 5 }, 6], [{ kind: 'no-more-falls', left: 2 }, 9]]

const everyView: readonly PhoneView[] = [
  ...(['open', 'you', 'someone-else'] as const).flatMap((runner) => [true, false].map((volunteered) => ({ kind: 'lobby', you, runner, volunteered }) as const)),
  ...(['crowd', 'runner'] as const).flatMap((role): PhoneView[] => [
    { kind: 'rule', you, role }, { kind: 'watch', you, role, picked: wolf }, ...goals.flatMap(([goal, round]): PhoneView[] => [{ kind: 'next-round', you, role, round, goal }, { kind: 'new-goal', you, role, runner: 'Night Wolf', goal, round }]),
    ...(['legend', 'win', 'came-back', 'ended'] as const).map((ending) => ({ kind: 'run-over', you, role, ending, survived: 7, points: 5, outOf: 10, chances: 10 }) as const),
  ]),
  ...sides.flatMap((side): PhoneView[] => [
    { kind: 'secret', you, safe: side, habit: { ignored: 3, of: 4 }, deadline: 1 }, { kind: 'said', you, says: side },
    { kind: 'guess', you, speaker: person, says: side, yours: null }, { kind: 'choose', you, speaker: person, says: side, yours: null }, { kind: 'choose', you, speaker: person, says: 'left', yours: side },
  ]),
  ...outcomes.flatMap((outcome): PhoneView[] => [
    { kind: 'round-result', you, outcome, role: { kind: 'runner' } }, { kind: 'round-result', you, outcome, role: { kind: 'picked', point: outcome.mark === 'fell' } },
    ...(['truth', 'lie', null] as const).map((guess) => ({ kind: 'round-result', you, outcome, role: { kind: 'crowd', guess, correct: guess === (outcome.truthful ? 'truth' : 'lie') } }) as const),
  ]),
  { kind: 'wait-for-round', you }, { kind: 'picked', you, deadline: 1 }, { kind: 'replaced', you }, { kind: 'guesses-closed', you, yours: null }, { kind: 'guesses-closed', you, yours: 'lie' },
  ...([{ kind: 'runner' }, { kind: 'picked', point: true }, { kind: 'crowd', guess: 'lie', correct: true }, { kind: 'crowd', guess: null, correct: false }] as const).map((last) => ({ kind: 'rank', you, place: 3, points: 4, outOf: 5, last }) as const), { kind: 'offer', you, points: 9, drawn: false }, { kind: 'offer', you, points: 9, drawn: true }, { kind: 'paused', you },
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
  const words = (says: Side, choice: Side, role: Extract<PhoneView, { kind: 'round-result' }>['role']) => {
    const { title, text } = cardOf({ kind: 'round-result', you, role, outcome: outcomes.find((one) => one.says === says && one.choice === choice && one.safe === 'right')! })
    return [title, plain(text)]
  }
  expect(words('left', 'right', { kind: 'picked', point: false })).toEqual(['Caught lying', 'They didn’t believe you. No point.'])
  expect(words('right', 'right', { kind: 'picked', point: false })).toEqual(['They believed you', 'The runner is safe. No point.'])
  expect(words('left', 'left', { kind: 'picked', point: true })).toEqual(['You made them fall', '+1 point'])
  expect(words('right', 'left', { kind: 'picked', point: true })).toEqual(['You made them fall', 'They didn’t believe you. +1 point.'])
  expect(words('left', 'left', { kind: 'crowd', guess: 'truth', correct: false })).toEqual(['You believed the lie too', 'You guessed TRUTH. No point.'])
  expect(words('right', 'left', { kind: 'crowd', guess: 'lie', correct: false })).toEqual(['It was the truth', 'You guessed LIE. No point.'])
})

it('directs the speaker back to the big screen, and shows the same card for a lie and for the truth', () => {
  const [left, right] = sides.map((says) => cardOf({ kind: 'said', you, says }))
  expect(left!.text).toBe('Hold this up for the runner. When they choose, watch the big screen.')
  expect({ ...left, speech: null }).toEqual({ ...right, speech: null })
})

it('uses only words that somebody who is learning English knows', () => {
  const hard = /never mind|\bspot\b|nearly in|’re in$|’m in$|hold on|doubted|fell for|\btips?\b|ignored/i
  const cards = [...everyView.map(cardOf), ...everyView.flatMap((view) => awakeCard(view) ?? []), ...(['connecting', 'reconnecting', 'opened-elsewhere'] as const).flatMap((status) => [true, false].map((long) => statusCard(status, null, long)!))]
  for (const card of cards) {
    const { buttons } = card
    const labels = !buttons ? [] : buttons.kind === 'pair' ? buttons.choices : buttons.kind === 'offer' ? [buttons.yes, buttons.no] : [buttons.choice]
    for (const words of [card.title, card.text, card.hint, card.habit, ...labels.map(({ label }) => label)]) expect(words ?? '').not.toMatch(hard)
  }
})

it('tells the picked person how often the runner believed the others', () => {
  const habit = (ignored: number, of: number) => cardOf({ kind: 'secret', you, safe: 'left', habit: { ignored, of }, deadline: 1 }).habit
  expect(habit(3, 5)).toBe('The runner believed 2 of the last 5 people.')
  expect(habit(2, 2)).toBe('The runner believed 0 of the last 2 people.')
})

it('counts down in good English, and only near the end', () => {
  expect([21_000, 20_000, 19_001, 1500, 1000, 1, 0, -500].map(timeLeft)).toEqual(['', '20 seconds left', '20 seconds left', '2 seconds left', '1 second left', '1 second left', '0 seconds left', '0 seconds left'])
})

it('never hides from the runner that they were chosen', () => {
  expect(cardOf({ kind: 'rule', you, role: 'runner' }).title).toBe('You’re the runner')
  expect(awakeCard({ kind: 'rule', you, role: 'runner' })).toBeNull()
  expect(awakeCard({ kind: 'rule', you, role: 'crowd' })).not.toBeNull()
})

it('keeps the next runner visible and sends even non-voters to the reveal', () => {
  expect(awakeCard({kind: 'lobby', you, volunteered: false, runner: 'you'})).toBeNull()
  for (const yours of ['truth','lie',null] as const)
    expect(cardOf({kind:'guesses-closed', you, yours}).text).toBe('Look at the big screen.')
})

it('names the new goal to the runner and to the crowd, in the words of the big screen', () => {
  const words = (role: 'runner' | 'crowd', goal: Goal, round: number) => { const { title, text } = cardOf({ kind: 'new-goal', you, role, runner: 'Night Wolf', goal, round }); return [title, text] }
  expect(words('runner', { kind: 'comeback', needed: 4, left: 5 }, 4)).toEqual(['Comeback', 'Survive 4 of rounds 6 to 10.'])
  expect(words('crowd', { kind: 'comeback', needed: 4, left: 5 }, 4)).toEqual(['Comeback', 'Night Wolf has to survive 4 of rounds 6 to 10.'])
  expect(words('crowd', { kind: 'no-more-falls', left: 2 }, 9)).toEqual(['No more falls', 'Night Wolf has to survive the last 2 rounds.'])
})

it('says what a round before the comeback is for', () => {
  const text = (role: 'runner' | 'crowd', round: number) => cardOf({ kind: 'next-round', you, role, round, goal: { kind: 'comeback', needed: 4, left: 5 } }).text
  expect([5, 6].map((round) => text('runner', round))).toEqual(['This round is for your high score.', 'Two new towers. One will fall.'])
  expect([5, 6].map((round) => text('crowd', round))).toEqual(['This round is for points. The giant could pick you.', 'The giant could pick you.'])
})

it('tells somebody who came later how many rounds were theirs, and doesn’t compare them with the runner', () => {
  const over = (points: number, chances: number, ending: 'ended' | 'win' = 'ended') => { const { title, text } = cardOf({ kind: 'run-over', you, role: 'crowd', ending, survived: 5, points, outOf: 10, chances }); return [title, text] }
  expect(over(4, 6)).toEqual(['You got 4 of 6', 'The runner got 5 of 10.'])
  expect(over(6, 10)).toEqual(['You got 6 of 10', 'Better than the runner.'])
  expect(over(0, 0)).toEqual(['Game over', 'The runner got 5 of 10.'])
  expect(over(4, 6, 'win')).toEqual(['They beat the crowd', 'You got 4 of 6.'])
})

it('tells the next player that it was drawn, and calls nobody the first who has no point', () => {
  expect(cardOf({ kind: 'offer', you, points: 4, drawn: true }).text).toBe('Equal points. You were picked at random. Do you want to play?')
  expect(cardOf({ kind: 'offer', you, points: 4, drawn: false }).text).toBe('Do you want to play?')
  const rank = (place: number, points: number) => cardOf({ kind: 'rank', you, place, points, outOf: 1, last: { kind: 'crowd', guess: 'lie', correct: false } }).title
  expect([rank(1, 0), rank(1, 2), rank(2, 1)]).toEqual(['No points yet', '1st in the crowd', '2nd in the crowd'])
})
