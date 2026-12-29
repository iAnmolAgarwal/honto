import { afterEach, expect, it, vi } from 'vitest'
import { FULL } from './reveal'

const audio = vi.hoisted(() => ({ start: vi.fn(), tick: vi.fn() }))
vi.mock('./player', () => ({
  TICK_MS: 50, safety: vi.fn(),
  Player: class { start = audio.start; tick = audio.tick; mix() {}; addSong() {} },
}))

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('suspends the audio clock through clicks, then continues without replaying a voice', async () => {
  vi.useFakeTimers()
  const events = new EventTarget()
  vi.stubGlobal('addEventListener', events.addEventListener.bind(events))
  vi.stubGlobal('dispatchEvent', events.dispatchEvent.bind(events))
  vi.stubGlobal('location', { search: '' })
  vi.stubGlobal('fetch', async () => ({ ok: false }))
  vi.stubGlobal('OfflineAudioContext', class {})
  const gain = { value: 1 }
  class Clock extends EventTarget {
    state = 'suspended'
    createGain() { return { gain, connect() {} } }
    async suspend() { this.state = 'suspended'; this.dispatchEvent(new Event('statechange')) }
    async resume() { this.state = 'running'; this.dispatchEvent(new Event('statechange')) }
  }
  vi.stubGlobal('AudioContext', Clock)
  const { loadSounds, sound, pauseSound, resumeSound, soundOn } = await import('./sound')
  await loadSounds()
  const listener = { alone: true, round: 1, telling: FULL }
  events.dispatchEvent(new Event('click'))
  sound('rule', listener)
  pauseSound()
  sound('paused', listener)
  events.dispatchEvent(new Event('click'))
  await vi.advanceTimersByTimeAsync(6000)
  expect(soundOn()).toBe(false)
  expect(gain.value).toBe(0)
  expect(audio.tick).not.toHaveBeenCalled()
  sound('rule', listener)
  resumeSound()
  await vi.advanceTimersByTimeAsync(100)
  expect(soundOn()).toBe(true)
  expect(gain.value).toBe(1)
  expect(audio.tick).toHaveBeenCalled()
  expect(audio.start).toHaveBeenCalledTimes(1)
})
