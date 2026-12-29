/** Calm pictures: no fast cuts, no films and nothing that shakes, in the same game with the same words, sounds and times. */
import { preference } from './preferences'

const BOOTH = new URLSearchParams(globalThis.location?.search ?? '').has('calm')

/** For a person whose device asks for less motion, and for a booth that puts `?calm` in the address of its big screen. */
export const requiredCalm = (): boolean => BOOTH || matchMedia('(prefers-reduced-motion: reduce)').matches

export const calm = (): boolean => requiredCalm() || preference('calm')

const listeners: (() => void)[] = []
/** Hears when somebody switches "Less motion" on or off. */
export const whenCalmChanges = (tell: () => void): void => { listeners.push(tell) }

/** Tells the style sheets about `?calm`, and everybody who listens. The style sheets know by themselves what a device asks for. */
export function calmStyles(): void {
  document.documentElement.classList.toggle('calm-pictures', BOOTH || preference('calm'))
  for (const tell of listeners) tell()
}
