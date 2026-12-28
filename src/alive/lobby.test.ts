import { expect, it } from 'vitest'
import { freeSeat, staying } from './lobby.js'

const lights = (colours: string) => [...colours].map((css, id) => ({ css, id }))
const seats = (entries: readonly { id: number }[]) => entries.map(({ id }) => id)

it('leaves every other light where it is when somebody goes', () => {
  expect(seats(staying(lights('abcde'), [...'abde']))).toEqual([0, 1, 3, 4])
  expect(seats(staying(lights('abcde'), [...'bcdef']))).toEqual([1, 2, 3, 4])
  expect(seats(staying(lights('aabba'), [...'aba']))).toEqual([0, 2, 4])
  expect(staying(lights('abc'), [])).toEqual([])
})

it('gives a new light the first free seat, and the oldest one when all 150 are taken', () => {
  expect(freeSeat([])).toBe(0)
  expect(freeSeat(staying(lights('abcde'), [...'abde']))).toBe(2)
  const full = Array.from({ length: 150 }, (_, id) => ({ id }))
  expect(freeSeat(full)).toBe(0)
  expect(freeSeat([...full, { id: 0 }])).toBe(1)
})
