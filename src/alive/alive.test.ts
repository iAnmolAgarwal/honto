import { expect, it } from 'vitest'
import { levelFor, urlOf } from './alive'

it('never draws fewer pixels than the screen shows, and not many more on a phone', () => {
  expect(levelFor(3840)).toBe(0)
  expect(levelFor(1440 * 2)).toBe(0)
  expect(levelFor(390 * 3)).toBe(2)
  expect(levelFor(375 * 2)).toBe(3)
})

it('takes the drawings from the game and the parts behind them from their own folder', () => {
  expect(urlOf('alone.webp')).toBe('/pictures/alone.webp')
  expect(urlOf('wraith.webp')).toBe('/alive/wraith.webp')
})
