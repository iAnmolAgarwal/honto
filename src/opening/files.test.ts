import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { BEGINNING, drawingUrl, FLIGHTS, LANDING, LAST, RELIEFS, reliefUrl } from './files'

const DRAWINGS = [...BEGINNING, ...LANDING, ...FLIGHTS, ...LAST]

it('the opening loads every drawing it uses, because a missing one is drawn as nothing and nobody hears of it', () => {
  const sources = ['engine', 'film', 'towers'].map((name) => readFileSync(`src/opening/${name}.js`, 'utf8')).join('\n')
  const used = new Set([...sources.matchAll(/\btex\.(\w+)|\bcard\('(\w+)'/g)].map(([, direct, card]) => direct ?? card))
  expect([...used].sort()).toEqual([...DRAWINGS].sort())
})

it('has each of them in both sizes, and no file that nothing loads', () => {
  for (const [folder, small] of [['public/opening', false], ['public/opening/small', true]] as const) {
    expect(readdirSync(folder).filter((file) => file.endsWith('.webp')).map((file) => `/${folder.slice(7)}/${file}`).sort()).toEqual(DRAWINGS.map((name) => drawingUrl(name, small)).sort())
  }
  for (const name of RELIEFS) expect(existsSync(`public${reliefUrl(name)}`)).toBe(true)
})
