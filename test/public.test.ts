import { expect, it } from 'vitest'
import { newBooth } from '../src/game/machine'
import type { State } from '../src/game/state'
import { isOver, LAPTOP, lastStep, nextRing, online, withoutYesterday, type Around, type Clock } from '../src/server/clock'
import { hostKeyOf, isOpenBooth, openBooth, sameSecret, visitorOf } from '../src/server/visitors'
import { boothName } from '../src/shared/wire'
import { Booth, names } from './booth'

const SECRET = 'a secret that only this test knows'
const HOUR = 3_600_000
const ONLINE = online(180)

/** Lets a booth that nobody touches ring until it stops by itself, and counts. */
function alone(clock: Clock, state: State, around: Omit<Around, 'now' | 'tapped'>, from: number, until: number): { rings: number; over: number | null } {
  let now = from
  for (let rings = 0; ; rings++) {
    const next = nextRing(clock, state, { ...around, now, tapped: 0 })
    if (next === null || next > until) return { rings, over: null }
    now = Math.max(next, now + 1)
    if (isOver(clock, state, { now, tapped: 0 })) return { rings: rings + 1, over: now }
  }
}

it('gives everybody a booth of their own that proves itself', async () => {
  const [one, two] = [await openBooth(SECRET), await openBooth(SECRET)]
  expect(one.booth).not.toBe(two.booth)
  expect(boothName.safeParse(one.booth).success).toBe(true)
  expect(await isOpenBooth(SECRET, one.booth)).toBe(true)
  expect(one.key).toBe(await hostKeyOf(SECRET, one.booth))
  expect(one.key).not.toBe(two.key)
  expect(one.booth).not.toContain(one.key)
})

it('refuses every other name, also one that is a single letter off', async () => {
  const { booth } = await openBooth(SECRET)
  const wrong = booth.slice(0, -1) + (booth.endsWith('a') ? 'b' : 'a')
  for (const name of ['main', '', 'a', wrong, `x${booth.slice(1)}` === booth ? `y${booth.slice(1)}` : `x${booth.slice(1)}`, `${booth}a`, booth.slice(0, 8)]) expect(await isOpenBooth(SECRET, name)).toBe(false)
  expect(await isOpenBooth('another secret', booth)).toBe(false)
  expect(await sameSecret('one', 'two')).toBe(false)
})

it('counts everybody behind one IPv6 connection as one visitor', () => {
  expect(visitorOf('203.0.113.7')).toBe('203.0.113.7')
  expect(visitorOf('2001:db8:1:2:aaaa::1')).toBe(visitorOf('2001:db8:1:2:bbbb:cccc:dddd:eeee'))
  expect(visitorOf('2001:db8:1:2::1')).not.toBe(visitorOf('2001:db8:1:3::1'))
  expect(visitorOf(null)).toBe('')
})

it('a forgotten booth online looks up a few times, then once more to end, and never again', () => {
  const state = newBooth(0)
  const { rings, over } = alone(ONLINE, state, { phones: 2, lines: 4 }, 0, 48 * HOUR)
  expect(over).toBe(3 * HOUR)
  expect(rings).toBeLessThan(15)
})

it('a game that everybody walked away from stops as well', () => {
  const booth = new Booth(names(3))
  booth.start('p0')
  booth.untilFaceoff()
  const from = booth.now
  const { rings, over } = alone(ONLINE, booth.state, { phones: 3, lines: 5 }, from, from + 48 * HOUR)
  expect(over).toBe(lastStep(booth.state) + 3 * HOUR)
  // Ten minutes of a look every five seconds.
  expect(rings).toBeLessThan(130)
})

it('a tap keeps a booth awake', () => {
  const state = newBooth(0)
  expect(isOver(ONLINE, state, { now: 4 * HOUR, tapped: 2 * HOUR })).toBe(false)
  expect(nextRing(ONLINE, state, { now: 4 * HOUR, tapped: 4 * HOUR, phones: 1, lines: 1 })).toBe(4 * HOUR + 60_000)
})

it('a booth on a laptop never ends, and looks as often as it always did', () => {
  const state = newBooth(0)
  expect(isOver(LAPTOP, state, { now: 1000 * HOUR, tapped: 0 })).toBe(false)
  expect(nextRing(LAPTOP, state, { now: 100 * HOUR, tapped: 0, phones: 1, lines: 1 })).toBe(100 * HOUR + 5000)
  expect(nextRing(LAPTOP, state, { now: 100 * HOUR, tapped: 0, phones: 0, lines: 0 })).toBeNull()
})

it('a leaderboard that is left on overnight is empty in the morning, and the booth rings to say so', () => {
  const badge = { name: 'Copper Fox', colour: '#fff' }
  const state: State = { ...newBooth(0), today: [{ badge, survived: 7, at: HOUR }] }
  expect(withoutYesterday(state, 8 * HOUR).today).toHaveLength(1)
  expect(withoutYesterday(state, 9 * HOUR + 1).today).toEqual([])
  expect(nextRing(LAPTOP, state, { now: 9 * HOUR - 1000, tapped: 0, phones: 0, lines: 1 })).toBe(9 * HOUR + 1)
})
