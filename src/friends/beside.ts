/**
 * "Host on this computer" puts a second window on the same screen, and a window covers what lies under it. So the big screen takes only the room which that window leaves.
 * The host's window says where it is, because a browser may put it somewhere else, and people move it. On another monitor it takes nothing away.
 */
export interface Box { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

/** The name of the host's window. A host on a phone or a tablet doesn't have it. */
export const HOST_WINDOW = 'honto-host'
const WIDTH = 360
const HEIGHT = 640
/** The browser puts its own bar on top of the new window. */
const BAR = 60
const GAP = 8
const LOOK_EVERY_MS = 500
/** A browser that opens a tab instead of a window says that it covers everything. Then nothing lies beside anything. */
const LEAST = 0.3

/** Where the new window should go: the edge of the screen with the most room beside the browser. All in the screen's own numbers. */
export function placeFor(screen: Box, browser: Box): Box {
  const height = Math.min(HEIGHT, screen.height - BAR)
  const left = browser.x - screen.x
  const right = screen.x + screen.width - browser.x - browser.width
  return { x: left > right ? screen.x : screen.x + screen.width - WIDTH, y: screen.y + screen.height - height - BAR, width: WIDTH, height }
}

/** The part of the page that stays free, and in which a 16:9 picture gets largest. `page` and `host` are in the same numbers. */
export function roomBeside(page: Box, host: Box): Box {
  const right = page.x + page.width
  const bottom = page.y + page.height
  const [x1, y1, x2, y2] = [host.x, host.y, host.x + host.width, host.y + host.height]
  if (x2 <= page.x || x1 >= right || y2 <= page.y || y1 >= bottom) return page
  const picture = ({ width, height }: Box): number => Math.min(width, (height * 16) / 9)
  const free = [
    { ...page, width: x1 - GAP - page.x }, { ...page, x: x2 + GAP, width: right - x2 - GAP },
    { ...page, height: y1 - GAP - page.y }, { ...page, y: y2 + GAP, height: bottom - y2 - GAP },
  ].reduce((best, each) => (picture(each) > picture(best) ? each : best))
  return picture(free) < picture(page) * LEAST ? page : free
}

const thisWindow = (): Box => ({ x: screenX, y: screenY, width: outerWidth, height: outerHeight })
/** Safari and Chrome say where the screen begins, which matters on a second monitor. The standard doesn't have it. */
const thisScreen = (): Box => {
  const { availLeft = 0, availTop = 0, availWidth, availHeight } = screen as Screen & { availLeft?: number; availTop?: number }
  return { x: availLeft, y: availTop, width: availWidth, height: availHeight }
}

/** The last place the host's window was known to be. */
let host: Box | null = null

/** Opens the host's window. Gives back whether the browser let it. */
export function openHost(address: string): boolean {
  const place = placeFor(thisScreen(), thisWindow())
  if (!window.open(address, HOST_WINDOW, `popup,width=${place.width},height=${place.height},left=${place.x},top=${place.y}`)) return false
  host = { ...place, height: place.height + BAR }
  return true
}

const channel = (booth: string): BroadcastChannel => new BroadcastChannel(`${HOST_WINDOW}-${booth}`)

/** Called by the host's page. It does nothing on any other device. */
export function tellPlace(booth: string): void {
  if (window.name !== HOST_WINDOW) return
  const line = channel(booth)
  const tell = (): void => line.postMessage(thisWindow())
  tell()
  setInterval(tell, LOOK_EVERY_MS)
  addEventListener('pagehide', () => line.postMessage(null))
}

/** Called by the big screen. From then on its picture stays out of the host's window. */
export function keepClear(booth: string): void {
  const { style } = document.documentElement
  const fit = (): void => {
    // How much the visitor has zoomed in. The browser's own bars are above the page.
    const zoom = outerWidth / innerWidth
    const page = { x: 0, y: 0, width: innerWidth, height: innerHeight }
    const inPage = host && { x: (host.x - screenX) / zoom, y: (host.y - screenY - outerHeight) / zoom + innerHeight, width: host.width / zoom, height: host.height / zoom }
    const room = inPage ? roomBeside(page, inPage) : page
    const sizes = { '--room-left': room.x, '--room-top': room.y, '--room-right': page.width - room.x - room.width, '--room-bottom': page.height - room.y - room.height }
    for (const [name, size] of Object.entries(sizes)) style.setProperty(name, `${Math.round(size)}px`)
  }
  channel(booth).onmessage = ({ data }: MessageEvent<Box | null>) => { host = data; fit() }
  addEventListener('resize', fit)
  // No browser says when its window was moved.
  setInterval(fit, LOOK_EVERY_MS)
  fit()
}
