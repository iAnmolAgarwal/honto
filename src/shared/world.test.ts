import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { picturesOf, pictureUrl } from './pictures'
import { worldIn, WORLDS, type WorldName } from './world'

const NAMES = Object.keys(WORLDS) as WorldName[]

it('the address picks the world, and a missing or wrong name is black ink', () => {
  expect(['?world=lantern', '?booth=a&world=storm', '', '?world=', '?world=Lantern', '?world=nowhere', '?world=constructor'].map(worldIn)).toEqual(['lantern', 'storm', 'ink', 'ink', 'ink', 'ink', 'ink'])
})

it.each(NAMES)('every picture and film of %s is there', (world) => {
  const files = [...picturesOf(world).map((name) => pictureUrl(name, world)), ...Object.values(WORLDS[world].films ?? {})]
  expect(files.filter((file) => !existsSync(`public${file}`))).toEqual([])
})
