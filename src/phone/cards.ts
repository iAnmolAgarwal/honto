/** What each phone shows, as data: one short card for every view the server can send. No drawing happens here. */
import type { Guess, PhoneMessage, PhoneView, ResultRole, Side, Speaker } from '../game/contract'
import { ordinal, plural, sentence } from '../shared/dom'
import { countsFor, goalInWords } from '../shared/words'
import type { Status } from '../shared/connect'

/** The background. `own` is the person's own colour, so their phone is the one that glows. */
export type Tone = 'own' | 'ink' | 'paper' | 'burn'

export interface Choice {
  readonly label: string
  /** What the server is told. The two others never leave the phone. */
  readonly send: PhoneMessage | 'stay-awake' | 'use-this-one'
  readonly picked?: boolean
}

export type Buttons =
  /** Two answers. They always look exactly the same, because a brighter one would be tapped more often. */
  | { readonly kind: 'pair'; readonly choices: readonly [Choice, Choice]; /** Side by side, where the places mean left and right. */ readonly across?: boolean }
  /** Yes and a quieter no. */
  | { readonly kind: 'offer'; readonly yes: Choice; readonly no: Choice }
  | { readonly kind: 'one'; readonly choice: Choice }

export interface Card {
  readonly tone: Tone
  readonly colour: string
  readonly title?: string
  readonly text?: string
  /** One line above the title or the buttons. */
  readonly hint?: string
  /** One line at the bottom, for the picked person. */
  readonly habit?: string
  /** Somebody's words, in a bubble that points at their name. */
  readonly speech?: { readonly says: Side; readonly name: string; readonly colour: string }
  readonly buttons?: Buttons
  /** The whole phone pulses, to be held up and seen from far away. */
  readonly glow?: boolean
  /** Server time when the turn is over. Shown only near the end. */
  readonly deadline?: number
  /** Buzz, on phones that can. */
  readonly buzz?: boolean
}

const PAPER = '#f7f1e9'
/** Keeps these words on one line. */
const together = (words: string): string => words.replaceAll(' ', '\u00a0')
const loudly = (guess: Guess): string => (guess === 'truth' ? 'TRUTH' : 'LIE')
/** What the runner can go by. Only a person has a face to look at. */
const lookFor = ({ kind, badge }: Speaker): string => (kind === 'person' ? `Find ${together(badge.name.toUpperCase())}. ${together('Look them')} in the eye.` : 'Look at the big screen. Its eyes sometimes show the safe tower.')
const speechOf = ({ badge }: Speaker, says: Side) => ({ says, name: badge.name, colour: badge.colour })

export function cardOf(view: PhoneView): Card {
  const own = { tone: 'own', colour: view.you.colour } as const
  const ink = { tone: 'ink', colour: view.you.colour } as const
  const paper = { tone: 'paper', colour: view.you.colour } as const
  const burn = { tone: 'burn', colour: view.you.colour } as const
  const { name } = view.you

  switch (view.kind) {
    case 'lobby': {
      if (view.runner === 'you') return { ...own, title: 'You play next', text: 'Go to the big screen. The host starts the game.', glow: true }
      if (view.runner === 'someone-else') return { ...own, title: `You are ${name}`, text: 'The game starts soon.' }
      return view.volunteered
        ? { ...own, title: `You are ${name}`, text: 'You asked to play first. The game picks one person.', buttons: { kind: 'one', choice: { label: 'Cancel', send: { kind: 'volunteer', want: false } } } }
        : { ...own, title: `You are ${name}`, text: 'You’re part of the giant now.', buttons: { kind: 'one', choice: { label: 'I want to play first', send: { kind: 'volunteer', want: true } } } }
    }
    case 'rule':
      return view.role === 'runner'
        ? { ...paper, title: 'You’re the runner', text: 'Go left or right. Survive 9 of 10 rounds to win.', buzz: true }
        : { ...ink, title: 'Find the lie', text: 'Guess every round. The best guesser plays next.' }
    case 'wait-for-round': return { ...own, title: 'Please wait', text: `You are ${name}. You join when this round ends.` }
    case 'watch':
      return view.role === 'runner'
        ? { ...paper, title: `Watch ${view.picked.name}`, text: 'They know which tower is safe. They want you to fall.' }
        : { ...ink, title: `Watch ${view.picked.name}`, text: 'Will they lie? You guess next.' }
    case 'picked':
      return {
        ...own, title: 'It’s you', text: 'The giant picked you. Ready for a secret?', glow: true, buzz: true, deadline: view.deadline,
        buttons: { kind: 'offer', yes: { label: 'I’m here', send: { kind: 'accept-pick' } }, no: { label: 'Pass', send: { kind: 'pass-pick' } } },
      }
    case 'secret':
      return {
        ...paper, hint: 'The safe tower is', title: view.safe, text: 'Lie or tell the truth. If the runner falls, you get a point.', deadline: view.deadline,
        buttons: { kind: 'pair', choices: [{ label: 'Say left', send: { kind: 'say', side: 'left' } }, { label: 'Say right', send: { kind: 'say', side: 'right' } }] },
        ...(view.habit && { habit: `The runner believed ${view.habit.of - view.habit.ignored} of the last ${view.habit.of} people.` }),
      }
    // The same words for a lie and for the truth, because other people can see this phone.
    case 'said': return { ...own, speech: { says: view.says, name, colour: view.you.colour }, text: 'Hold this up for the runner. When they choose, watch the big screen.', glow: true }
    case 'replaced': return { ...ink, title: 'Someone else was picked', text: 'You’re back in the crowd.' }
    case 'guess': {
      const guess = (label: Guess): Choice => ({ label, send: { kind: 'guess', guess: label }, picked: view.yours === label })
      return { ...ink, speech: speechOf(view.speaker, view.says), hint: view.yours ? 'You can still change it.' : `Is ${view.speaker.badge.name} lying?`, buttons: { kind: 'pair', choices: [guess('truth'), guess('lie')] } }
    }
    case 'guesses-closed': return { ...ink, title: 'Guesses closed', text: 'Look at the big screen.' }
    case 'choose':
      // The runner's choice is a secret until REVEAL, and other people can see this phone.
      if (view.yours) return { ...paper, title: 'Locked in', text: 'Tell nobody. Look at the big screen.' }
      return {
        ...paper, speech: speechOf(view.speaker, view.says), hint: lookFor(view.speaker),
        buttons: { kind: 'pair', across: true, choices: [{ label: 'left', send: { kind: 'choose', side: 'left' } }, { label: 'right', send: { kind: 'choose', side: 'right' } }] },
      }
    case 'round-result': return resultCard(view)
    case 'rank': {
      if (view.place < 1) return { ...ink, title: 'You joined', text: 'Guess every round. The best guesser plays next.' }
      const { last } = view
      // Equal points share a place, and before the first point that would make everybody the first.
      return { ...ink, hint: last.kind === 'crowd' ? guessed(last) : last.kind === 'picked' ? (last.point ? 'They fell: +1 point.' : 'They survived. No point.') : '', title: view.points === 0 ? 'No points yet' : `${ordinal(view.place)} in the crowd`, text: `${view.points === 0 ? '' : `${plural(view.points, 'point')}. `}The best guesser plays next.` }
    }
    case 'new-goal': {
      const title = view.goal.kind === 'comeback' ? 'Comeback' : 'No more falls'
      const goal = goalInWords(view.goal, view.round)
      return view.role === 'runner' ? { ...paper, title, text: sentence(goal) } : { ...ink, title, text: `${view.runner} has to ${goal}.` }
    }
    case 'next-round': {
      const title = `Round ${view.round}`
      if (view.role === 'runner') return { ...paper, title, text: countsFor(view.goal, view.round) ? 'Two new towers. One will fall.' : 'This round is for your high score.' }
      return { ...ink, title, text: countsFor(view.goal, view.round) ? 'The giant could pick you.' : 'This round is for points. The giant could pick you.' }
    }
    case 'run-over': return runOverCard(view)
    case 'offer':
      return {
        ...own, title: 'You’re next', text: view.drawn ? 'Equal points. You were picked at random. Do you want to play?' : 'Do you want to play?', glow: true, buzz: true,
        buttons: { kind: 'offer', yes: { label: 'Play', send: { kind: 'accept-run' } }, no: { label: 'Pass', send: { kind: 'pass-run' } } },
      }
    case 'paused': return { ...ink, title: 'Paused', text: 'Keep this page open.' }
  }

  function resultCard({ role, outcome }: Extract<PhoneView, { kind: 'round-result' }>): Card {
    const { mark, truthful } = outcome
    const fell = mark === 'fell'
    const who = outcome.speaker.badge.name
    if (role.kind === 'runner') {
      if (fell) return { ...burn, title: 'You fell', text: truthful ? `${who} told the truth. You didn’t believe them.` : `${who} lied. You believed them.` }
      return { ...paper, title: 'Safe', text: truthful ? `${who} told the truth. You believed them.` : `${who} lied. You didn’t believe them.` }
    }
    if (role.kind === 'picked') {
      if (fell) return { ...burn, title: 'You made them fall', text: truthful ? `They didn’t believe you. ${together('+1 point.')}` : '+1 point' }
      return truthful ? { ...paper, title: 'They believed you', text: 'The runner is safe. No point.' } : { ...paper, title: 'Caught lying', text: 'They didn’t believe you. No point.' }
    }
    if (role.correct) return { ...ink, title: 'You knew', text: guessed(role) }
    return { ...ink, title: truthful ? 'It was the truth' : fell && role.guess ? 'You believed the lie too' : 'It was a lie', text: guessed(role) }
  }

  function runOverCard({ role, ending, survived, points, outOf, chances }: Extract<PhoneView, { kind: 'run-over' }>): Card {
    if (role === 'runner') {
      const text = { 'legend': 'Nobody fooled you. You’re a legend.', 'win': 'You beat the crowd.', 'came-back': 'You came back and reached the new goal.', 'ended': survived >= 6 ? 'So close. Come and try again.' : 'The crowd got you. Come and try again.' }[ending]
      return { ...paper, title: `${survived} of ${outOf}`, text: outOf < 10 ? 'This game ended early.' : text }
    }
    const got = `You got ${points} of ${chances}`
    if (outOf < 10) return { ...ink, title: 'Game over', text: 'It ended early. The best guesser plays next.' }
    if (ending === 'legend') return { ...paper, title: 'Nobody fooled them', text: 'You were beaten by a legend.' }
    if (ending === 'win') return { ...paper, title: 'They beat the crowd', text: chances === 0 ? `The runner got ${survived} of ${outOf}.` : `${got}.` }
    const runner = `The runner got ${survived}`
    // Somebody who came later had fewer rounds than the runner, so the two numbers say nothing about who was better.
    if (chances === 0) return { ...ink, title: 'Game over', text: `${runner} of ${outOf}.` }
    if (chances < outOf) return { ...ink, title: got, text: `${runner} of ${outOf}.` }
    return { ...ink, title: got, text: points > survived ? 'Better than the runner.' : points === survived ? 'As good as the runner.' : `${runner}.` }
  }
}

/** A guess and what it was worth, always together. */
const guessed = ({ guess, correct }: Extract<ResultRole, { kind: 'crowd' }>): string => (guess ? `${together(`You guessed ${loudly(guess)}${correct ? ':' : '.'}`)} ${together(correct ? '+1 point.' : 'No point.')}` : `${together('You didn’t guess.')} ${together('No point.')}`)

/** Shown over the view while the line to the server isn't working. `null` when it is. */
export function statusCard(status: Status | 'connecting', colour: string | null, longAway: boolean): Card | null {
  const tone = colour ? { tone: 'own', colour } as const : { tone: 'ink', colour: PAPER } as const
  switch (status) {
    case 'live': return null
    case 'connecting': return longAway ? { ...tone, title: 'Please wait', text: 'Still connecting. Are you on the booth’s Wi-Fi?' } : { ...tone, title: 'Please wait', text: 'Connecting.' }
    case 'reconnecting': return { ...tone, title: 'Please wait', text: longAway ? 'Still reconnecting. Are you on the booth’s Wi-Fi?' : 'Reconnecting. Keep this page open.' }
    case 'opened-elsewhere':
      return { ...tone, title: 'Open in another tab', text: 'Your game goes on there.', buttons: { kind: 'one', choice: { label: 'Play here instead', send: 'use-this-one' } } }
  }
}

/** Views where nothing is being asked, so there is time to ask for the one tap that keeps the phone awake. */
const CALM: readonly PhoneView['kind'][] = ['lobby', 'rule', 'wait-for-round', 'watch', 'rank', 'next-round', 'paused', 'run-over']

export function awakeCard(view: PhoneView): Card | null {
  // The runner has just been chosen, and nothing may hide that. Their first choice of tower is a tap as well.
  if (!CALM.includes(view.kind) || (view.kind === 'lobby' && view.runner === 'you') || (view.kind === 'rule' && view.role === 'runner')) return null
  return { tone: 'own', colour: view.you.colour, title: `You are ${view.you.name}`, text: 'One tap keeps your phone awake.', buttons: { kind: 'one', choice: { label: 'OK', send: 'stay-awake' } } }
}
