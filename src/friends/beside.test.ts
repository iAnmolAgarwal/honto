import { expect, it } from 'vitest'
import { placeFor, roomBeside, type Box } from './beside'

const box = (x: number, y: number, width: number, height: number): Box => ({ x, y, width, height })
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const inside = (a: Box, b: Box): boolean => a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height
const wide = ({ width, height }: Box): number => Math.min(width, (height * 16) / 9)
/** The browser's own bars, on the page's window and on the host's. */
const BARS = 90
const page = ({ x, y, width, height }: Box): Box => box(x, y + BARS, width, height - BARS)
const withBar = (host: Box): Box => ({ ...host, height: host.height + 60 })

const SCREENS = [[1280, 720], [1366, 768], [1440, 900], [1512, 982], [1920, 1080]] as const

it.each(SCREENS)('at %d x %d the host’s window lies on no part of the big screen, wherever the browser is', (width, height) => {
  const screen = box(0, 25, width, height - 25)
  const browsers = {
    'fills the screen': screen,
    'in the middle': box(100, 60, width - 200, height - 120),
    'on the left': box(0, 25, Math.round(width * 0.6), height - 25),
    'on the right': box(Math.round(width * 0.4), 25, Math.round(width * 0.6), height - 25),
  }
  for (const [where, browser] of Object.entries(browsers)) {
    const host = withBar(placeFor(screen, browser))
    expect(inside(host, screen), where).toBe(true)
    const room = roomBeside(page(browser), host)
    expect(meet(room, host), where).toBe(false)
    expect(inside(room, page(browser)), where).toBe(true)
    // The game stays large enough to be read by a few people around a laptop.
    expect(wide(room), where).toBeGreaterThan(width * 0.42)
  }
  expect(wide(roomBeside(page(screen), withBar(placeFor(screen, screen))))).toBeGreaterThan(width * 0.7)
})

it('gives way wherever the browser or the host puts that window', () => {
  const whole = box(0, 0, 1440, 800)
  for (const host of [box(0, 100, 420, 700), box(1000, 0, 420, 700), box(500, 0, 420, 300), box(200, 500, 900, 300), box(600, 200, 360, 500)]) {
    const room = roomBeside(whole, host)
    expect(meet(room, host)).toBe(false)
    expect(inside(room, whole)).toBe(true)
  }
})

it('takes the whole page when that window is on another monitor, or is only a tab in front of it', () => {
  const whole = box(0, 0, 1440, 800)
  expect(roomBeside(whole, box(1440, 0, 360, 700))).toEqual(whole)
  expect(roomBeside(whole, box(-1200, 200, 360, 700))).toEqual(whole)
  expect(roomBeside(whole, box(0, -90, 1440, 890))).toEqual(whole)
})

it('opens on the monitor the browser is on', () => {
  const second = box(1440, 0, 1920, 1080)
  expect(inside(withBar(placeFor(second, second)), second)).toBe(true)
})
