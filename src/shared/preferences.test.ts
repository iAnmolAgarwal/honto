import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

it('remembers each setting independently on the next visit', async () => {
  const stored = new Map()
  vi.stubGlobal('localStorage', { getItem: stored.get.bind(stored), setItem: stored.set.bind(stored) })
  const { rememberPreference } = await import('./preferences')
  rememberPreference('music', false)
  rememberPreference('voices', true)
  rememberPreference('calm', true)
  vi.resetModules()
  const { preference } = await import('./preferences')
  expect([preference('music'), preference('voices'), preference('calm')]).toEqual([false, true, true])
})

it('still works for this visit when storage is blocked', async () => {
  const deny = () => { throw Error('blocked') }
  vi.stubGlobal('localStorage', { getItem: deny, setItem: deny })
  const { preference, rememberPreference } = await import('./preferences')
  expect(preference('voices')).toBe(true)
  rememberPreference('voices', false)
  expect(preference('voices')).toBe(false)
})
