import { expect, it } from 'vitest'
import { browserScores } from '../src/shared/scores'
import { hostTap, parseMessage, phoneTap } from '../src/shared/wire'

it('lets in only messages a real page could send', () => {
  const read = (message: unknown) => parseMessage(phoneTap, JSON.stringify(message))
  expect(read({ version: 3, message: { kind: 'say', side: 'left' } })).toEqual({ version: 3, message: { kind: 'say', side: 'left' } })
  for (const bad of [
    { version: 3, message: { kind: 'say', side: 'up' } },
    { version: 3, message: { kind: 'say' } },
    { version: -1, message: { kind: 'here' } },
    { version: 3, message: { kind: 'next' } },
    { version: 3, message: { kind: 'here', extra: 1 } },
    { message: { kind: 'here' } },
    null,
  ]) expect(read(bad)).toBeNull()
  expect(parseMessage(phoneTap, '{broken')).toBeNull()
  expect(parseMessage(phoneTap, new ArrayBuffer(4))).toBeNull()
  expect(parseMessage(phoneTap, ' '.repeat(10_000))).toBeNull()
  expect(parseMessage(hostTap, JSON.stringify({ version: 1, message: { kind: 'help', action: 'show-secret' } }))).toBeNull()
})

it('keeps solo scores in the browser, and starts afresh when the storage is damaged or blocked', () => {
  const kept = new Map<string, string>()
  const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }
  const runs = [{ badge: { name: 'Night Wolf', colour: '#fff' }, survived: 6, at: 1 }]
  browserScores(storage).save(runs)
  expect(browserScores(storage).load()).toEqual(runs)
  kept.set([...kept.keys()][0]!, '{"half')
  expect(browserScores(storage).load()).toEqual([])
  const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('full') } }
  browserScores(blocked).save(runs)
  expect(browserScores(blocked).load()).toEqual([])
})
