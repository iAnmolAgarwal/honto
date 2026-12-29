import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connect, serverAt, type Refusal, type Status } from './connect'
import { BOOTH_OVER, FULL, NO_BOOTH, OPENED_ELSEWHERE, TOO_FAST, WENT_SILENT, WRONG_KEY } from './wire'

test('a booth talks to the computer its page came from', () => {
  expect(serverAt('', { protocol: 'http:', host: '192.168.1.20:8787' })).toBe('ws://192.168.1.20:8787')
  expect(serverAt('', { protocol: 'https:', host: 'booth.example' })).toBe('wss://booth.example')
})

test('the public site talks to the server named when it was built', () => {
  expect(serverAt('wss://honto.example', { protocol: 'https:', host: 'pages.example' })).toBe('wss://honto.example')
})

/** A line that opens, speaks and closes when the test says so. */
class Line {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static all: Line[] = []
  readyState = 0
  onopen: () => void = () => {}
  onmessage: (event: { data: string }) => void = () => {}
  onclose: (event: { code: number }) => void = () => {}
  constructor(readonly url: string) { Line.all.push(this) }
  send(): void {}
  close(): void { this.readyState = 3 }
  arrives(): void { this.readyState = 1; this.onopen(); this.onmessage({ data: 'pong' }) }
  ends(code: number): void { this.readyState = 3; this.onclose({ code }) }
}

const page = { hidden: false, look: () => {} }
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
let said: (Status | Refusal)[] = []
const phone = () => connect({ role: 'phone', booth: 'main', onView: () => {}, onStatus: (status) => said.push(status) })

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(page, { hidden: false })
  Line.all = []
  said = []
  vi.stubGlobal('WebSocket', Line)
  vi.stubGlobal('location', { protocol: 'http:', host: 'booth' })
  vi.stubGlobal('document', { get hidden() { return page.hidden }, addEventListener: (_kind: string, look: () => void) => { page.look = look }, removeEventListener: () => {} })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('a phone that is looked at while it connects doesn’t open a second line beside the first', async () => {
  const { close } = phone()
  page.look()
  expect(Line.all).toHaveLength(1)
  await wait(20_000)
  // The first one never answered, so there is a new one, and the old one was let go.
  expect(Line.all.length).toBeGreaterThan(1)
  expect(Line.all.filter((line) => line.readyState === Line.CONNECTING)).toHaveLength(1)
  close()
})

test('every line of one page has the same page name, so the server knows it isn’t a second tab', async () => {
  const { close } = phone()
  Line.all[0]!.arrives()
  Line.all[0]!.ends(WENT_SILENT)
  await wait(1000)
  const names = Line.all.map(({ url }) => new URL(url).searchParams.get('page'))
  expect(names).toHaveLength(2)
  expect(names[0]).toMatch(/^[0-9a-f]{16}$/)
  expect(names[1]).toBe(names[0])
  close()
})

test.each([[OPENED_ELSEWHERE, 'opened-elsewhere'], [NO_BOOTH, 'no-booth'], [WRONG_KEY, 'wrong-key'], [BOOTH_OVER, 'over'], [TOO_FAST, 'too-fast']] as const)('after code %i the page says "%s" and stops trying', async (code, status) => {
  phone()
  Line.all[0]!.ends(code)
  await wait(60_000)
  expect(said).toEqual([status])
  expect(Line.all).toHaveLength(1)
})

test('a full booth is tried again, but slowly', async () => {
  const { close } = phone()
  Line.all[0]!.ends(FULL)
  await wait(14_000)
  expect(said).toEqual(['full'])
  expect(Line.all).toHaveLength(1)
  await wait(2000)
  expect(Line.all).toHaveLength(2)
  close()
})

test('a page that nobody answers asks every two seconds at first, and after five minutes every ten', async () => {
  const { close } = phone()
  const tries = async (ms: number) => { const before = Line.all.length; for (let gone = 0; gone < ms; gone += 100) { const line = Line.all.at(-1)!; if (line.readyState === 0) line.ends(1006); await wait(100) } return Line.all.length - before }
  await tries(10_000)
  expect(await tries(60_000)).toBeGreaterThan(25)
  await tries(300_000)
  expect(await tries(60_000)).toBeLessThan(8)
  close()
})
