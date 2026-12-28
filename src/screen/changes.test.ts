import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Changes, type Transition } from './changes'

/** Just enough of a page to hang views in. */
class Box {
  children: Box[] = []
  parent: Box | null = null
  inert = false
  className = ''
  append(...nodes: Box[]): void { for (const node of nodes) { node.remove(); node.parent = this; this.children.push(node) } }
  remove(): void { if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this); this.parent = null }
  removeAttribute(): void {}
}

const view = (): HTMLElement => new Box() as unknown as HTMLElement
const wipe = (draw: Transition['draw'] = () => {}): Transition => ({ ms: 400, draw })
let place: Box
const start = (transition: Transition) => new Changes(place as unknown as HTMLElement, (_from, to) => to === 'faceoff' || to === 'leap' ? transition : undefined)

beforeEach(() => {
  place = new Box()
  vi.useFakeTimers()
  vi.stubGlobal('document', { createElement: () => new Box() })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 16))
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id))
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

it('plays from the old view to the new one, then leaves only the new one', () => {
  const seen: number[] = []
  const changes = start(wipe((at) => seen.push(at)))
  const [a, b] = [view(), view()]
  const gone = vi.fn()
  changes.show(a, 'waiting')
  changes.show(b, 'faceoff', gone)
  expect(place.children).toHaveLength(3)
  vi.advanceTimersByTime(1000)
  expect(place.children).toEqual([b])
  expect(gone).toHaveBeenCalledOnce()
  expect(seen[0]).toBe(0)
  expect(seen.at(-1)).toBe(1)
})

it('lets the newest view win while a change is still playing', () => {
  const changes = start(wipe())
  const [a, b, c] = [view(), view(), view()]
  changes.show(a, 'waiting')
  changes.show(b, 'faceoff')
  vi.advanceTimersByTime(100)
  changes.show(c, 'leap')
  expect(place.children.slice(0, 2)).toEqual([b, c])
  vi.advanceTimersByTime(1000)
  expect(place.children).toEqual([c])
})

it('never gets stuck: not when a transition breaks, and not when the browser stops drawing', () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  const broken = start(wipe(() => { throw new Error('broken') }))
  const [a, b, c] = [view(), view(), view()]
  broken.show(a, 'waiting')
  broken.show(b, 'faceoff')
  expect(place.children).toEqual([b])
  quiet.mockRestore()

  vi.stubGlobal('requestAnimationFrame', () => 0)
  const hidden = start(wipe())
  place.children = []
  hidden.show(b, 'waiting')
  hidden.show(c, 'faceoff')
  vi.advanceTimersByTime(600)
  expect(place.children).toEqual([c])
})
