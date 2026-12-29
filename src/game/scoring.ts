import { tellingOf, timetable, type Timetable } from '../shared/reveal'
import { ROUNDS, WIN_AT, type Ending, type Goal, type Habit, type Mark } from './contract'
import type { Person, PersonId, Played, State } from './state'

const COMEBACK_FROM = 6
const COMEBACK_NEEDS = 4

export const isSafe = (round: Played): boolean => round.choice === round.safe
export const marksOf = (played: readonly Played[]): readonly Mark[] => played.map((round) => (isSafe(round) ? 'safe' : 'fell'))
export const survivedIn = (played: readonly Played[]): number => played.filter(isSafe).length

/** How the reveal of the last round played is told. */
export function revealOf(played: readonly Played[], alone: boolean): Timetable {
  const marks = marksOf(played)
  const mark = marks.at(-1)!
  return timetable(tellingOf(marks.slice(0, -1), mark), mark, alone)
}

function lateRounds(played: readonly Played[]) {
  const late = played.slice(COMEBACK_FROM - 1)
  const safe = survivedIn(late)
  return { safe, falls: late.length - safe, left: ROUNDS - Math.max(played.length, COMEBACK_FROM - 1) }
}

export function goalOf(played: readonly Played[]): Goal {
  const falls = played.length - survivedIn(played)
  if (falls < 2) return { kind: 'win' }
  const left = ROUNDS - played.length
  // The second fall gives a new goal, but in the last round there is nothing left to do for one. It only costs the win.
  if (falls === 2 && left === 0 && !isSafe(played.at(-1)!)) return { kind: 'play-on', left, justNow: true }
  const late = lateRounds(played)
  if (late.falls < 2) return { kind: 'comeback', needed: Math.max(0, COMEBACK_NEEDS - late.safe), left: late.left }
  if (falls === 2) return { kind: 'no-more-falls', left }
  return { kind: 'play-on', left, justNow: goalOf(played.slice(0, -1)).kind !== 'play-on' }
}

/** Whether they have done what the big screen asked for after the second fall. */
function reached(goal: Goal): boolean {
  switch (goal.kind) {
    case 'comeback': return goal.needed === 0
    case 'no-more-falls': return goal.left === 0
    default: return false
  }
}

export function endingOf(played: readonly Played[]): Ending {
  const survived = survivedIn(played)
  if (survived === ROUNDS) return 'legend'
  if (survived >= WIN_AT) return 'win'
  return reached(goalOf(played)) ? 'came-back' : 'ended'
}

export function habitOf(played: readonly Played[]): Habit | null {
  if (played.length < 2) return null
  const last = played.slice(-5)
  return { ignored: last.filter((round) => round.says !== round.choice).length, of: last.length }
}

/** The crowd from best guesser to worst, equal ones in the order of their lots. The runner and people who left long ago are not in it. */
export function standings(state: State, runner: PersonId): readonly (readonly [PersonId, Person])[] {
  return Object.entries(state.people)
    .filter(([id, person]) => id !== runner && person.admittedAt !== null && !person.away?.gone)
    .sort(([, a], [, b]) => b.points - a.points || a.lot - b.lot)
}

/** 1 for the best. Whoever has as many points has the same place. */
export const placeOf = (crowd: ReturnType<typeof standings>, points: number): number => 1 + crowd.filter(([, person]) => person.points > points).length
