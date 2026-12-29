import { existsSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { LEAPS_WEIGH, turns } from '../screen/turns'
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

it('knows what the leaps weigh, because a first round waits for them', () => {
  for (const small of [false, true]) {
    const files = turns({ small, smallOpening: small, calm: false, language: 'A' }, false).flat().filter((file) => /\/(safe\.mp4|fall\.part)$/.test(file))
    expect(files).toHaveLength(4)
    const real = files.reduce((sum, file) => sum + statSync(`public${file}`).size, 0)
    expect(Math.abs(LEAPS_WEIGH[small ? 'small' : 'large'] / real - 1)).toBeLessThan(0.03)
  }
})
