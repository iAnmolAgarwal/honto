import { afterEach, expect, it, vi } from 'vitest'
import type { PhoneView } from '../game/contract'

/** The phone's page on a small screen. Every line is 100 high at full size, and `--all` makes the whole card smaller. */
const phone = vi.hoisted(() => ({ show: (_view: PhoneView, _clock: number) => {}, card: null as unknown as Fake }))
interface Fake { textContent: string; children: Fake[]; scrollHeight: number; clientHeight: number; style: { all: number } }

vi.mock('../shared/dom', async (original) => {
  const el = (_tag: string, look = '', ...children: readonly unknown[]) => {
    const style = { all: 1, setProperty(name: string, value: string) { if (name === '--all') style.all = Number(value) } }
    const node = {
      style, dataset: {}, className: look, textContent: children.map((child) => (typeof child === 'string' ? child : (child as Fake).textContent)).join(' '), children: [] as Fake[], clientWidth: 300, clientHeight: 500, offsetWidth: 100, scrollWidth: 100,
      classList: { contains: () => false, add: () => {}, remove: () => {}, toggle: () => {} }, append() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
      replaceChildren(...nodes: Fake[]) { node.children = nodes },
      get scrollHeight() { return node.children.filter((child) => child.textContent !== '').length * 100 * style.all },
    }
    if (look === 'card') phone.card = node
    return node
  }
  return { ...await original<typeof import('../shared/dom')>(), booth: () => 'main', el, button: (look: string, _press: () => void, ...children: readonly unknown[]) => el('button', look, ...children) }
})
vi.mock('../shared/connect', async (original) => ({
  ...await original<typeof import('../shared/connect')>(),
  connect: ({ onView, onStatus }: { onView: (view: PhoneView, clock: number) => void; onStatus: (status: string) => void }) => { phone.show = (view, clock) => { onStatus('live'); onView(view, clock) }; return { send() {}, close() {} } },
}))
vi.mock('../shared/awake', () => ({ keepAwake: () => ({ needsTap: () => false }) }))
vi.mock('./chime', () => ({ loadChime: () => () => {} }))

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('makes the whole card fit again when the last twenty seconds appear, and counts down to one second', async () => {
  vi.useFakeTimers({ now: 1_000_000 })
  vi.stubGlobal('document', { body: { append() {} }, documentElement: { dataset: {}, style: { setProperty() {} } }, fonts: { ready: Promise.resolve() }, addEventListener() {} })
  vi.stubGlobal('location', { protocol: 'http:', search: '' })
  vi.stubGlobal('getComputedStyle', () => ({ paddingLeft: '0', paddingRight: '0' }))
  vi.stubGlobal('ResizeObserver', class { observe() {} })
  await import('./main')
  const { card } = phone
  // Five parts are just as high as this phone: the hint, the tower, the text, the buttons and the habit. The time is the sixth.
  phone.show({ kind: 'secret', you: { name: 'Copper Fox', colour: '#fff' }, safe: 'left', habit: { ignored: 1, of: 2 }, deadline: 1_030_000 }, 0)
  const words = () => card.children.map(({ textContent }) => textContent)
  expect(card.scrollHeight).toBeLessThanOrEqual(501)
  expect(words()).not.toContain('20 seconds left')
  await vi.advanceTimersByTimeAsync(10_250)
  expect(words()).toContain('20 seconds left')
  expect(card.scrollHeight).toBeLessThanOrEqual(501)
  await vi.advanceTimersByTimeAsync(19_000)
  expect(words()).toContain('1 second left')
})
