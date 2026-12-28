import { afterEach, expect, it, vi } from 'vitest'

async function page(search: string, device: boolean) {
  vi.resetModules()
  const toggle = vi.fn()
  vi.stubGlobal('location', { search })
  vi.stubGlobal('matchMedia', () => ({ matches: device }))
  vi.stubGlobal('document', { documentElement: { classList: { toggle } } })
  const { calm, calmStyles } = await import('./calm')
  calmStyles()
  return { calm: calm(), styles: toggle.mock.calls[0] }
}
afterEach(() => { vi.unstubAllGlobals() })

it.each([
  ['', false, false], ['?booth=a&world=storm', false, false], ['?calm', false, true], ['?booth=a&calm', false, true], ['', true, true],
])('address "%s", device asks for less motion: %s, calm pictures: %s', async (search, device, wanted) => {
  expect(await page(search, device)).toEqual({ calm: wanted, styles: ['calm-pictures', search.includes('calm')] })
})
