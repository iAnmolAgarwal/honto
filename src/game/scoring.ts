import { ROUNDS, WIN_AT, type Ending, type Goal, type Habit } from './contract'
import type { Person, PersonId, Played, State } from './state'

const COMEBACK_FROM = 6
const COMEBACK_NEEDS = 4

export const isSafe = (round: Played): boolean => round.choice === round.safe
export const survivedIn = (played: readonly Played[]): number => played.filter(isSafe).length

function lateRounds(played: readonly Played[]) {
  const late = played.slice(COMEBACK_FROM - 1)
  const safe = survivedIn(late)
  return { safe, falls: late.length - safe, left: ROUNDS - Math.max(played.length, COMEBACK_FROM - 1) }
}

export function goalOf(played: readonly Played[]): Goal {
  const falls = played.length - survivedIn(played)
  if (falls < 2) return { kind: 'win' }
  const late = lateRounds(played)
  if (late.falls < 2) return { kind: 'comeback', needed: Math.max(0, COMEBACK_NEEDS - late.safe), left: late.left }
  return { kind: falls === 2 ? 'no-more-falls' : 'play-on', left: ROUNDS - played.length }
}

export function endingOf(played: readonly Played[]): Ending {
  const survived = survivedIn(played)
  if (survived === ROUNDS) return 'legend'
  if (survived >= WIN_AT) return 'win'
  return lateRounds(played).safe >= COMEBACK_NEEDS ? 'came-back' : 'ended'
}

export function habitOf(played: readonly Played[]): Habit | null {
  if (played.length < 2) return null
  const last = played.slice(-5)
  return { ignored: last.filter((round) => round.says !== round.choice).length, of: last.length }
}

/** The crowd from best guesser to worst. The runner and people who left long ago are not in it. */
export function standings(state: State, runner: PersonId): readonly (readonly [PersonId, Person])[] {
  return Object.entries(state.people)
    .filter(([id, person]) => id !== runner && person.admittedAt !== null && !person.away?.gone)
    .sort(([, a], [, b]) => b.points - a.points || a.lot - b.lot)
}
