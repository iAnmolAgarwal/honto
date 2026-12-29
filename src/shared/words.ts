/** Sentences that phones and the big screen both show. */
import { plural } from './dom'

export const LAST_SECONDS = 20
/** The end of the picked person's minute. Nothing before, so nobody hurries them. */
export function timeLeft(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return seconds > LAST_SECONDS ? '' : `${plural(seconds, 'second')} left`
}
