/** The copy for playing offline. It is made when a game is over, so it never takes the line or the computer away from one. */
import { smallOpening } from '../opening/files'
import { calm } from '../shared/calm'
import { WORLD, type WorldName } from '../shared/world'
import type { Device } from '../screen/turns'

/** The name of the copy that holds what this device uses. */
export const copyFor = (world: WorldName, { small, smallOpening, calm }: Omit<Device, 'language'>): string =>
  world !== 'ink' ? world : [small ? 'phone' : smallOpening ? 'small' : 'large', ...(calm ? ['calm'] : [])].join('-')

export function keepOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const copy = copyFor(WORLD, { small: matchMedia('(pointer: coarse)').matches, smallOpening: smallOpening(), calm: calm() })
  void navigator.serviceWorker.register(`/offline.js?for=${copy}`).catch(() => { /* it still plays while online */ })
}
