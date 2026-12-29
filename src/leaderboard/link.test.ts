import { afterEach, expect, it, vi } from 'vitest'
import { asOwn } from '../friends/own'
import { leaderboardAddress, leaderboardLink } from './link'

const own = asOwn({ booth: 'abc234', key: 'k3yk3yk3yk3y' })!
afterEach(() => vi.unstubAllGlobals())

it('names the booth and never the host’s key, also when this page has the key in its address', () => {
  const clicks: ((event: { preventDefault(): void }) => void)[] = []
  const opened: unknown[][] = []
  vi.stubGlobal('location', { origin: 'https://honto.example', href: `https://honto.example/host?booth=${own.booth}#key=${own.key}`, hash: `#key=${own.key}` })
  vi.stubGlobal('document', { createElement: () => ({ append() {}, addEventListener: (_name: string, act: typeof clicks[number]) => clicks.push(act) }) })
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  vi.stubGlobal('window', { open: (...asked: unknown[]) => opened.push(asked) })
  const link = leaderboardLink(own.booth, 'board', 'Leaderboard')
  clicks[0]!({ preventDefault() {} })
  expect(link.href).toBe('https://honto.example/leaderboard?booth=abc234')
  expect(JSON.stringify([link, opened])).not.toContain(own.key)
  // Without this the new window would get a copy of the key.
  expect(link.rel).toBe('noopener')
  expect(opened).toEqual([[link.href, '_blank', expect.stringContaining('noopener')]])
})

it('needs no name at a booth with its own server', () => {
  expect(leaderboardAddress('http://192.168.1.20:8787', 'main')).toBe('http://192.168.1.20:8787/leaderboard')
})
