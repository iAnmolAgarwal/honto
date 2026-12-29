/**
 * The booth that this window has opened, with the host's key. It is kept as long as the window is, and a second window that this one opens gets a copy.
 * So the key never has to stand in the address of a window that an audience can see.
 */
import { boothName } from '../shared/wire'

export interface Own {
  readonly booth: string
  readonly key: string
}

const KEPT = 'honto-booth'

/** Reads a booth from the server or from this window, or gives null for anything else. */
export function asOwn(value: unknown): Own | null {
  if (typeof value !== 'object' || value === null || !('booth' in value) || !('key' in value)) return null
  const { booth, key } = value
  return boothName.safeParse(booth).success && typeof key === 'string' && /^[a-z0-9]{8,64}$/.test(key) ? { booth: booth as string, key } : null
}

export function recall(): Own | null {
  try { return asOwn(JSON.parse(sessionStorage.getItem(KEPT) ?? 'null')) } catch { return null }
}

/** Some browsers throw when storage is blocked. Then a reload opens another booth, and nothing else is lost. */
export function remember(own: Own): void {
  try { sessionStorage.setItem(KEPT, JSON.stringify(own)) } catch { /* it still works until this page closes */ }
}

/** The server doesn't know this booth any more, so the next visit has to open another one. */
export function forget(): void {
  try { sessionStorage.removeItem(KEPT) } catch { /* then nothing was kept either */ }
}
