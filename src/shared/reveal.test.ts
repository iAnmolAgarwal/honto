import { expect, it } from 'vitest'
import type { Mark } from '../game/contract'
import { FULL, SHORT_REVEALS, tellingOf, timetable, type Telling } from './reveal'

const marks = (text: string): Mark[] => [...text].map((letter) => (letter === 's' ? 'safe' : 'fell'))
const SHORT: Telling = { windUp: 'short', ending: 'short' }
const LATE: Telling = { windUp: 'short', ending: 'full' }

it.each([
  ['round 1', '', FULL, FULL],
  ['an ordinary round', 'ss', SHORT, SHORT],
  ['a round after one fall', 'sf', SHORT, LATE],
  ['a round after two falls', 'ffs', SHORT, SHORT],
  ['a round that can bring the ninth win', 'ssssssss', FULL, FULL],
  ['round 10, with everything lost', 'fffffffff', FULL, FULL],
] as const)('%s', (_name, before, safe, fell) => {
  expect(tellingOf(marks(before), 'safe', true)).toEqual(safe)
  expect(tellingOf(marks(before), 'fell', true)).toEqual(fell)
})

it('one switch makes every round full again', () => {
  for (const before of ['', 's', 'sf', 'ffs', 'ssssssss']) for (const mark of ['safe', 'fell'] as const) expect(tellingOf(marks(before), mark, false)).toEqual(FULL)
  expect(typeof SHORT_REVEALS).toBe('boolean')
})

it('never gives the result away by how long the wind-up is', () => {
  for (let round = 1; round <= 10; round++) for (let bits = 0; bits < 2 ** (round - 1); bits++) {
    const before = Array.from({ length: round - 1 }, (_, i): Mark => ((bits >> i) & 1 ? 'fell' : 'safe'))
    const [safe, fell] = (['safe', 'fell'] as const).map((mark) => timetable(tellingOf(before, mark, true), mark, false))
    expect(safe!.parts.slice(0, 4)).toEqual(fell!.parts.slice(0, 4))
    expect(safe!.filmAt).toBe(fell!.filmAt)
  }
})

it('a short reveal takes 5 to 6 seconds up to the end of the verdict, a full one 8.7, and both keep every part and the silence', () => {
  const [short, full] = [timetable(SHORT, 'safe', false), timetable(FULL, 'safe', false)]
  expect(short.told).toBeGreaterThanOrEqual(5000)
  expect(short.told).toBeLessThanOrEqual(6000)
  expect(full.told).toBe(8700)
  for (const { parts, told, over } of [short, full, timetable(LATE, 'fell', false), timetable(SHORT, 'fell', true)]) {
    expect(parts.map(([part]) => part)).toEqual(['ready', 'leap', 'hit', 'landed', 'quiet', 'verdict', 'told'])
    expect(parts.every(([, at], i) => i === 0 || at > parts[i - 1]![1])).toBe(true)
    const at = (wanted: string) => parts.find(([part]) => part === wanted)![1]
    expect(at('verdict') - at('quiet')).toBeGreaterThanOrEqual(800)
    expect(over).toBeGreaterThan(told)
  }
})
