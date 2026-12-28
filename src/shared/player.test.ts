import { beforeEach, expect, it } from 'vitest'
import { CLIPS, planOf, type Clip, type Listener, type Moment } from './plans'
import { FULL } from './reveal'
import { Player, TICK_MS, type Heard } from './player'
import { SONG } from './song'

/** Just enough of the browser's audio to follow what plays when, and how loud. */
class Param {
  value = 1
  private events: { at: number; kind: 'set' | 'ramp' | 'target'; value: number }[] = []
  setValueAtTime(value: number, at: number): this { this.events.push({ at, kind: 'set', value }); return this }
  linearRampToValueAtTime(value: number, at: number): this { this.events.push({ at, kind: 'ramp', value }); return this }
  setTargetAtTime(value: number, at: number): this { this.events.push({ at, kind: 'target', value }); return this }
  cancelScheduledValues(at: number): this { this.events = this.events.filter((event) => event.at < at); return this }
  /** Where it has been told to go by then. */
  goal(at: number): number { return this.events.filter((event) => event.at <= at).at(-1)?.value ?? this.value }
}
class Node { gain = new Param(); frequency = new Param(); Q = new Param(); type = ''; to: Node | null = null; connect(node: Node): Node { this.to = node; return node } disconnect(): void { this.to = null } }
class Source extends Node { buffer!: { duration: number; name: string }; from = Infinity; until = Infinity; start(at: number, offset = 0): void { this.from = at; this.until = at + this.buffer.duration - offset } stop(at: number): void { this.until = at } }
class Clock {
  currentTime = 0
  sources: Source[] = []
  createGain(): Node { return new Node() }
  createBiquadFilter(): Node { return new Node() }
  createBufferSource(): Source { const source = new Source(); this.sources.push(source); return source }
  playing(at = this.currentTime): string[] { return this.sources.filter((s) => s.to && s.from <= at && s.until > at).map((s) => s.buffer.name) }
}

const LONG = 3
const buffer = (name: string, duration: number): AudioBuffer => ({ name, duration }) as unknown as AudioBuffer
const listener: Listener = { alone: false, round: 1, language: 'A', telling: FULL }
let clock: Clock
let player: Player
let heard: string[]

const wait = (ms: number): void => { for (let t = 0; t < ms; t += TICK_MS) { clock.currentTime += Math.min(TICK_MS, ms - t) / 1000; player.tick() } }
const start = (moment: Moment, at = 0): void => player.start(moment, planOf(moment, listener), at)

beforeEach(() => {
  clock = new Clock()
  heard = []
  const clips = new Map((Object.keys(CLIPS) as Clip[]).map((clip) => [clip, buffer(clip, LONG)]))
  player = new Player(clock as unknown as BaseAudioContext, new Node() as unknown as AudioNode, clips, ({ what, how }: Heard) => heard.push(`${what} ${how}`))
  player.addSong(buffer('song', SONG.bars * 4 * 60 / SONG.bpm))
})

/** The moments of a safe round, as the big screen fires them. */
const ROUND: readonly (readonly [Moment, number])[] = [['leap', 2500], ['tower-holds', 1375], ['lands', 1125], ['quiet', 2400], ['verdict-lie', 1300], ['lie-caught', 2600]]

it('goes completely silent after the landing, song included, until the giant asks', () => {
  start('says-left'); wait(3000)
  expect(clock.playing()).toContain('song')
  for (const [moment, ms] of ROUND.slice(0, 3)) { start(moment); wait(ms) }
  start('quiet')
  wait(100)
  for (let t = 100; t < 780; t += 20) { wait(20); expect(clock.playing()).toEqual([]) }
  wait(100)
  expect(clock.playing()).toEqual(['giant-honto'])
})

it('can be interrupted anywhere: only the new moment is heard, and never two copies of the song', () => {
  const length = ROUND.reduce((sum, [, ms]) => sum + ms, 0)
  for (let stop = 0; stop <= length; stop += 137) {
    start('says-left'); wait(2000)
    let left = stop
    for (const [moment, ms] of ROUND) { if (left <= 0) break; start(moment); wait(Math.min(ms, left)); left -= ms }
    start('paused')
    wait(800)
    expect(clock.playing().toSorted(), `stopped after ${stop} ms`).toEqual(['giant-pause', 'song'])
    clock.sources = clock.sources.filter((source) => source.buffer.name === 'song')
  }
})

it('a voice that a pause cut off goes on from the same word', () => {
  start('quiet'); wait(1800)
  expect(clock.playing()).toEqual(['giant-honto'])
  start('paused'); wait(5000)
  start('quiet', 1800); wait(100)
  expect(clock.playing()).toEqual(['giant-honto'])
  // The question starts at 0.8 s, so one second of it was said before the pause and two are left.
  wait(1700)
  expect(clock.playing()).toEqual(['giant-honto'])
  wait(400)
  expect(clock.playing()).toEqual([])
})

it('still plays the first sound of a moment when the page was a little late', () => {
  start('lands', 7); wait(100)
  expect(clock.playing()).toEqual(expect.arrayContaining(['land', 'burst']))
})

it('goes on after a pause without saying anything twice', () => {
  start('paused'); wait(1000)
  start('quiet', 1000)
  wait(200)
  expect(clock.sources.filter((source) => source.to && source.buffer.name === 'giant-honto')).toHaveLength(1)
  start('verdict-truth'); wait(100)
  expect(clock.playing()).toContain('giant-truth')
})

it('lets the giant finish on a second fall, although the screen has moved on', () => {
  start('comeback'); wait(2900)
  start('new-round'); wait(50)
  expect(clock.playing()).toContain('giant-comeback')
  wait(3000)
  expect(heard).toContain('runner-notyet starts')
  start('giant-picks'); wait(100)
  expect(clock.playing()).not.toContain('runner-notyet')
})

it('says which music plays: loud while waiting, quiet in play, none after the landing', () => {
  for (const moment of ['lobby', 'giant-picks', 'says-left', 'leap', 'lands', 'quiet', 'verdict-lie', 'lie-caught', 'crowd-result', 'win'] as const) { start(moment); wait(200) }
  expect(heard.filter((what) => what.startsWith('music'))).toEqual(['music loud starts', 'music quiet starts', 'music silent starts', 'music quiet starts', 'music loud starts', 'music peak starts'])
})
