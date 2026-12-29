import { existsSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { quickly, QUICKLY_WEIGHS, ROUND_ONE_WEIGHS, roundOne } from '../screen/turns'
import { COPIES } from './copies'

it('every file of every offline copy exists', () => {
  for (const [name, files] of Object.entries(COPIES)) for (const file of files) if (file !== '/song.mp3') expect(existsSync(`public${file}`), `${name}: ${file}`).toBe(true)
})

it('a device keeps only its own size, and no films if it asks for less motion', () => {
  const films = (name: string) => COPIES[name]!.filter((file) => file.startsWith('/films/'))
  expect(films('large')).toHaveLength(12)
  expect(films('large').some((file) => file.includes('/small/'))).toBe(false)
  expect(films('phone').every((file) => file.includes('/small/'))).toBe(true)
  expect(COPIES['phone']!.filter((file) => /^\/opening\/.*\.webp$/.test(file)).every((file) => file.includes('/small/'))).toBe(true)
  expect(films('large-calm')).toEqual([])
})

const weigh = (files: readonly string[]) => files.reduce((sum, file) => sum + statSync(`public${file}`).size, 0)
it('knows what somebody who skips has to wait for', () => {
  const { opens, results } = quickly('A')
  expect(Math.abs(QUICKLY_WEIGHS.opens / weigh(opens) - 1)).toBeLessThan(0.02)
  expect(Math.abs(QUICKLY_WEIGHS.results / weigh(results) - 1)).toBeLessThan(0.02)
})

it('knows what round one weighs, because whether its films come in time depends on it', () => {
  for (const small of [false, true]) {
    const real = weigh(roundOne({ small, smallOpening: small, language: 'A' }))
    expect(Math.abs(ROUND_ONE_WEIGHS[small ? 'small' : 'large'] / real - 1)).toBeLessThan(0.02)
  }
})
