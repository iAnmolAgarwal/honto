/** The browser's side of the line: stays connected, comes back as the same person, and passes on every new view. */
import type { Envelope, HostMessage, HostView, LeaderboardView, PhoneMessage, PhoneView, ScreenView } from '../game/contract'
import { BOOTH_OVER, FULL, HOST_HERE, NO_BOOTH, NO_HOST, OPENED_ELSEWHERE, PING, PING_EVERY_MS, PONG, phoneToken, TOO_FAST, WRONG_KEY, type Role } from './wire'

interface Devices {
  screen: { view: ScreenView; message: never }
  leaderboard: { view: LeaderboardView; message: never }
  host: { view: HostView; message: HostMessage }
  phone: { view: PhoneView; message: PhoneMessage }
}

export type Status = 'live' | 'reconnecting' | 'opened-elsewhere'
/** The server said no. Only `full` is tried again, because a place may become free. After the others this page has stopped. */
export type Refusal = 'no-booth' | 'wrong-key' | 'over' | 'too-fast' | 'full'

const FINAL: Readonly<Record<number, Status | Refusal>> = {
  [OPENED_ELSEWHERE]: 'opened-elsewhere', [NO_BOOTH]: 'no-booth', [WRONG_KEY]: 'wrong-key', [BOOTH_OVER]: 'over', [TOO_FAST]: 'too-fast',
}

export interface Options<R extends Role> {
  readonly role: R
  readonly booth: string
  /** The host's secret, from the link. */
  readonly key?: string
  /** `clock` is how far the server's clock is ahead of this device's. Server time is `Date.now() + clock`. `elapsed` is how long this has been on the big screen. */
  readonly onView: (view: Devices[R]['view'], clock: number, elapsed: number) => void
  readonly onStatus?: (status: Status | Refusal) => void
  /** Whether a host is connected. Only the public server says so, and only to a big screen. */
  readonly onHost?: (here: boolean) => void
}

declare const __SERVER__: string

/** The booth's server. A booth serves its own pages, so it is where the page came from. The public site keeps its pages somewhere else and says at build time where the server is. */
export const serverAt = (named: string, page: { readonly protocol: string; readonly host: string }): string =>
  named || `${page.protocol === 'https:' ? 'wss' : 'ws'}://${page.host}`

/** The public site: everybody opens a booth of their own there, and phones come over the internet instead of a booth's Wi-Fi. Null at a booth. */
export const publicServer = (): string | null => __SERVER__ || null

const RETRY_MS = [200, 500, 1000, 2000]
/** After five minutes without an answer a forgotten page asks less often. */
const MANY_TRIES = 150
const RETRY_LATER_MS = 10_000
const RETRY_FULL_MS = 15_000
const SILENT_MS = 3000
const DEAD_MS = 7000

const hex = (bytes: number): string => [...crypto.getRandomValues(new Uint8Array(bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('')

export function connect<R extends Role>(options: Options<R>): { send(message: Devices[R]['message']): void; close(): void } {
  const { role, booth, onView, onStatus } = options
  const query = new URLSearchParams({ page: hex(8), ...(role === 'phone' && { token: myToken() }), ...(role === 'host' && { key: options.key ?? '' }) })
  const address = `${serverAt(__SERVER__, location)}/ws/${encodeURIComponent(booth)}/${role}?${query}`
  let socket: WebSocket | null = null
  let version = 0
  let heard = 0
  let tries = 0
  let stopped = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let status: Status | Refusal | null = null

  const say = (next: Status | Refusal) => { if (next !== status) onStatus?.((status = next)) }
  const transmit = (message: unknown) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ version, message })) }

  function open() {
    clearTimeout(retry)
    const before = socket
    const mine = new WebSocket(address)
    socket = mine
    before?.close()
    version = 0
    heard = Date.now()
    mine.onopen = () => {
      heard = Date.now()
      // At once, because Cloudflare's runtime doesn't finish closing a line on which it has never heard anything.
      mine.send(PING)
      if (role === 'phone' && document.hidden) transmit({ kind: 'hidden' })
    }
    mine.onmessage = ({ data }: MessageEvent<string>) => {
      if (socket !== mine) return
      heard = Date.now()
      tries = 0
      say('live')
      if (data === PONG) return
      if (data === HOST_HERE || data === NO_HOST) { options.onHost?.(data === HOST_HERE); return }
      const envelope = JSON.parse(data) as Envelope<Devices[R]['view']>
      if (envelope.version < version) return
      version = envelope.version
      onView(envelope.view, envelope.serverNow - Date.now(), envelope.elapsed)
    }
    mine.onclose = ({ code }) => {
      if (socket !== mine || stopped) return
      const final = FINAL[code]
      if (final) { stop(); say(final); return }
      again(code === FULL)
    }
  }

  function again(full = false) {
    socket = null
    say(full ? 'full' : 'reconnecting')
    clearTimeout(retry)
    retry = setTimeout(open, full ? RETRY_FULL_MS : tries < MANY_TRIES ? RETRY_MS[Math.min(tries, RETRY_MS.length - 1)] : RETRY_LATER_MS)
    tries++
  }

  const beat = setInterval(() => {
    if (!socket) return
    const silence = Date.now() - heard
    if (silence > DEAD_MS) { const dead = socket; again(); dead.close(); return }
    if (silence > SILENT_MS) say('reconnecting')
    if (socket.readyState === WebSocket.OPEN) socket.send(PING)
  }, PING_EVERY_MS)

  const looked = () => {
    if (document.hidden) { transmit({ kind: 'hidden' }); return }
    if (socket?.readyState === WebSocket.OPEN) transmit({ kind: 'here' })
    // It is on its way already. A second one beside it could arrive first, and then the server would take this page for two.
    else if (socket?.readyState === WebSocket.CONNECTING && Date.now() - heard < DEAD_MS) return
    else { tries = 0; open() }
  }
  if (role === 'phone') document.addEventListener('visibilitychange', looked)

  function stop() {
    stopped = true
    clearInterval(beat)
    clearTimeout(retry)
    document.removeEventListener('visibilitychange', looked)
    socket?.close()
  }

  open()
  return { send: transmit, close: stop }
}

let forgetful: string | null = null

/** This phone's identity. `crypto.randomUUID` is missing on a plain http page, which is what a booth without internet serves. */
function myToken(): string {
  const KEY = 'honto-me'
  try {
    const kept = phoneToken.safeParse(localStorage.getItem(KEY))
    if (kept.success) return kept.data
    const token = hex(16)
    localStorage.setItem(KEY, token)
    return token
  } catch {
    return (forgetful ??= hex(16))
  }
}
