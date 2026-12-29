import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ScreenView, Side } from '../game/contract'

/** The page itself, with its keys and its clock. Only the drawing, the sound and the browser are made up. */
const page = vi.hoisted(() => ({ skips: 0, late: '', opens: () => {}, ready: true, back: () => {}, audio: [] as string[], views: [] as ScreenView[], marked: null as Side | null, buttons: {} as Record<string, () => void>, hint: { hidden: false }, press: (_key: string) => {} }))

vi.mock('../screen/stage', () => ({
  Stage: class {
    element = { addEventListener: () => {} }
    controls = { append: () => {} }
    show(view: ScreenView) { page.views.push(view) }
    choose(side: Side | null) { page.marked = side }
    touch() {}
    busyFor() { return 0 }
    opens() { return new Promise<void>((resolve) => { page.opens = resolve; if (page.ready) resolve() }) }
    ready(step: string) { return page.ready && page.late !== step }
    skips() { page.skips++ }
    async hurry(step: string) { while (!this.ready(step)) await new Promise((resolve) => { setTimeout(resolve, 100) }) }
  },
}))
vi.mock('../shared/dom', async (original) => ({
  ...await original<typeof import('../shared/dom')>(),
  button: (_look: string, onPress: () => void, label: string) => { page.buttons[label] = onPress; return { hidden: false, disabled: false, textContent: label, blur() {} } },
  el: (_tag: string, look: string) => (look === 'keys' ? page.hint : {
    prepend() {}, append() {}, replaceChildren() {}, addEventListener() {}, showModal() {}, close() {}, querySelector() { return null },
  }),
}))
vi.mock('../friends/door', () => ({ friendsLink: () => null }))
vi.mock('../shared/awake', () => ({ keepAwake: () => {} }))
vi.mock('../shared/sound', () => ({ extraSound: () => {}, pauseSound: () => page.audio.push('pause'), resumeSound: () => page.audio.push('resume'), loadSounds: () => Promise.resolve(), muteButton: () => ({}) }))
vi.mock('../shared/calm', () => ({ calm: () => false, calmStyles: () => {}, requiredCalm: () => false }))
vi.mock('../shared/world', () => ({ dress: () => {}, WORLD: 'ink', WORLDS: { ink: { films: null } } }))

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const now = (): ScreenView => page.views.at(-1)!

beforeEach(async () => {
  vi.useFakeTimers({ now: 1_000_000 })
  vi.resetModules()
  Object.assign(page, { ready: true, skips: 0, late: '', audio: [], views: [], marked: null, buttons: {}, hint: { hidden: false } })
  vi.stubGlobal('ResizeObserver', class { observe() {} })
  vi.stubGlobal('history', { pushState: vi.fn(), back: vi.fn() })
  vi.stubGlobal('addEventListener', (event: string, fn: () => void) => { if (event === 'popstate') page.back = fn })
  vi.stubGlobal('document', {
    body: { append: () => {} },
    addEventListener: (_kind: string, heard: (event: object) => void) => { if (_kind === 'keydown') page.press = (key) => heard({ key, target: null, preventDefault() {} }) },
  })
  vi.stubGlobal('HTMLButtonElement', class {})
  vi.stubGlobal('Element', class {})
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  await import('./main')
  await wait(1000)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

/** From the title to a face-off that has just come up. */
async function toFaceoff(): Promise<void> {
  if (now().kind === 'title') { page.buttons['Play alone']!(); await wait(0) }
  for (let i = 0; i < 10_000 && now().kind !== 'faceoff'; i++) await wait(10)
  expect(now().kind).toBe('faceoff')
}

it.each([['ArrowLeft', 'ArrowRight', 'right'], ['ArrowRight', 'ArrowLeft', 'left']] as const)('a quick change from %s to %s goes where the screen shows it', async (first, second, side) => {
  await toFaceoff()
  await wait(360)
  page.press(first)
  await wait(50)
  page.press(second)
  expect(page.marked).toBe(side)
  await wait(1000)
  const view = now()
  if (view.kind !== 'reveal') throw new Error(view.kind)
  expect(view.outcome.choice).toBe(side)
})

it('a choice that has been taken stays, however many keys follow', async () => {
  await toFaceoff()
  await wait(2000)
  page.press('ArrowLeft')
  page.press('ArrowRight')
  await wait(1000)
  expect(now()).toMatchObject({ kind: 'reveal', outcome: { choice: 'left' } })
})

it('explains the keys only where they do something: in the first face-off', async () => {
  expect(page.hint.hidden).toBe(true)
  await toFaceoff()
  expect(page.views.some(({ kind }) => kind === 'rule')).toBe(true)
  expect(page.hint.hidden).toBe(false)
  await wait(1000)
  page.press('ArrowLeft')
  await wait(500)
  expect(now().kind).toBe('reveal')
  expect(page.hint.hidden).toBe(true)
  await toFaceoff()
  expect(page.hint.hidden).toBe(true)
})

it('freezes a pending choice and resumes with only the remaining delay', async () => {
  await toFaceoff()
  await wait(370)
  page.press('ArrowLeft')
  page.press('Escape')
  page.press('ArrowRight')
  await wait(60_000)
  expect(now().kind).toBe('paused')
  expect(page.audio).toEqual(['pause'])
  page.buttons['Go on']!()
  await wait(350)
  expect(now().kind).toBe('faceoff')
  await wait(100)
  expect(now()).toMatchObject({ kind: 'reveal', outcome: { choice: 'left' } })
  expect(page.audio).toEqual(['pause', 'resume'])
})

it('Back offers a way to stay and leaving cancels the run', async () => {
  await toFaceoff()
  page.back()
  expect(now().kind).toBe('paused')
  page.buttons['Keep playing']!()
  expect(now().kind).toBe('faceoff')
  await wait(700)
  page.press('ArrowRight')
  page.buttons['Pause']!()
  page.buttons['Leave game']!()
  expect(now().kind).toBe('paused')
  page.buttons['Leave for title']!()
  await wait(60_000)
  expect(now().kind).toBe('title')
  page.buttons['Play alone']!()
  await wait(0)
  expect(now().kind).toBe('opening')
})

it('PLAY waits for the opening, so nobody misses its beginning, but never longer than ten seconds', async () => {
  page.ready = false
  page.buttons['Play alone']!()
  await wait(3000)
  expect(now().kind).toBe('title')
  page.opens()
  await wait(0)
  expect(now().kind).toBe('opening')

  page.buttons['Pause']!()
  page.buttons['Leave game']!()
  page.buttons['Leave for title']!()
  await wait(1000)
  page.buttons['Play alone']!()
  await wait(9900)
  expect(now().kind).toBe('title')
  await wait(200)
  expect(now().kind).toBe('opening')
})

it('round one waits until it can be told, whoever skips or not, and the rule stays up until then', async () => {
  page.buttons['Play alone']!()
  await wait(600)
  page.ready = false
  page.buttons['Skip']!()
  expect(now().kind).toBe('rule')
  await wait(600)
  page.buttons['Skip']!()
  await wait(30_000)
  expect(now().kind).toBe('rule')
  page.ready = true
  await wait(100)
  expect(now().kind).toBe('picking')
})

it('somebody who leaves while round one is still on its way can start again', async () => {
  page.buttons['Play alone']!()
  await wait(600)
  page.ready = false
  page.buttons['Skip']!()
  await wait(600)
  page.buttons['Skip']!()
  page.buttons['Pause']!()
  page.buttons['Leave game']!()
  page.buttons['Leave for title']!()
  page.ready = true
  await wait(1000)
  expect(now().kind).toBe('title')
  page.buttons['Play alone']!()
  await wait(0)
  expect(now().kind).toBe('opening')
  await wait(16_000)
  expect(now().kind).toBe('rule')
  await wait(5000)
  expect(page.views.some(({ kind }) => kind === 'picking')).toBe(true)
})

it('the browser\'s Back closes How to play and Settings on the title, and Back in the sheet leaves no extra step', () => {
  const steps: object[] = [{}]
  vi.stubGlobal('history', { get state() { return steps.at(-1) }, pushState: (state: object) => { steps.push(state) }, back: () => { steps.pop(); page.back() } })
  for (const sheet of ['How to play', 'Settings']) {
    page.buttons[sheet]!()
    expect(steps).toHaveLength(2)
    history.back()
    expect(steps).toHaveLength(1)
    page.buttons[sheet]!()
    page.buttons['Back']!()
    expect(steps).toHaveLength(1)
  }
  expect(now().kind).toBe('title')
})

it('a skip changes what comes first, but the second half of a double tap skips nothing', async () => {
  page.buttons['Play alone']!()
  await wait(400)
  page.buttons['Skip']!()
  expect([now().kind, page.skips]).toEqual(['opening', 0])
  await wait(200)
  page.buttons['Skip']!()
  expect([now().kind, page.skips]).toEqual(['rule', 1])
})

it('the towers open and the leap begins only when nothing can be missing any more', async () => {
  page.buttons['Play alone']!()
  await wait(600)
  page.buttons['Skip']!()
  await wait(600)
  page.late = 'picking'
  page.buttons['Skip']!()
  await wait(5000)
  expect(now().kind).toBe('picking')
  page.late = 'faceoff'
  await wait(200)
  expect(now().kind).toBe('faceoff')
  await wait(600)
  page.press('ArrowLeft')
  await wait(5000)
  expect(now().kind).toBe('faceoff')
  page.late = ''
  await wait(200)
  expect(now().kind).toBe('reveal')
})
