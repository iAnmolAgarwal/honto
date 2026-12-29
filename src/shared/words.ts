/** Sentences that phones and the big screen both show. */
import { ROUNDS, type Goal } from '../game/contract'
import { plural } from './dom'

export const LAST_SECONDS = 20
/** The end of the picked person's minute. Nothing before, so nobody hurries them. */
export function timeLeft(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return seconds > LAST_SECONDS ? '' : `${plural(seconds, 'second')} left`
}

/** After two early falls the comeback begins in round 6. Until then a round is only for the crowd's points and for the high score. */
export const countsFor = (goal: Goal, round: number): boolean => goal.kind !== 'comeback' || ROUNDS - round < goal.left

/** What the runner has to do after the second fall, for a sentence. `round` is the next one. */
export function goalInWords(goal: Goal, round: number): string {
  const left = ROUNDS - round + 1
  const which = left === 1 ? 'the last round' : `the last ${left} rounds`
  if (goal.kind !== 'comeback') return `survive ${which}`
  // It names the rounds that count if others come before them.
  const some = countsFor(goal, round) ? which : `rounds ${ROUNDS - goal.left + 1} to ${ROUNDS}`
  return goal.needed < goal.left ? `survive ${goal.needed} of ${some}` : `survive ${which}`
}
