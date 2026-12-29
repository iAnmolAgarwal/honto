import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** An iPhone on a booth's own Wi-Fi: no https, so only a playing video keeps it awake. */
const video = Object.assign(new EventTarget(), { style: {}, paused: true, currentTime: 0, refuses: false, play: () => Promise.resolve(), src: '' })
let page: EventTarget & { hidden: boolean }

beforeEach(() => {
  vi.resetModules()
  page = Object.assign(new EventTarget(), { hidden: false, createElement: () => video, body: { prepend: () => {} } })
  Object.assign(video, { paused: true, refuses: false, play: () => (video.refuses ? Promise.reject(new Error('no')) : ((video.paused = false), Promise.resolve())) })
  vi.stubGlobal('navigator', { vendor: 'Apple Computer, Inc.' })
  vi.stubGlobal('document', page)
})
afterEach(() => vi.unstubAllGlobals())

const tap = async () => { page.dispatchEvent(new Event('click')); await new Promise((resolve) => { setTimeout(resolve) }) }

it('asks for one tap, and again when the phone was locked in between', async () => {
  const changed = vi.fn()
  const awake = (await import('./awake')).keepAwake(changed)
  expect(awake.needsTap()).toBe(true)
  await tap()
  expect(awake.needsTap()).toBe(false)
  Object.assign(video, { paused: true, refuses: true })
  page.dispatchEvent(new Event('visibilitychange'))
  await new Promise((resolve) => { setTimeout(resolve) })
  expect(awake.needsTap()).toBe(true)
})

it('goes away after the tap even if the phone refuses, so nobody is stuck behind the question', async () => {
  video.refuses = true
  const changed = vi.fn()
  const awake = (await import('./awake')).keepAwake(changed)
  await tap()
  expect(awake.needsTap()).toBe(false)
  expect(changed).toHaveBeenCalled()
})
