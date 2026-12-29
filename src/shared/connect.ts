/** The browser's side of the line: stays connected, comes back as the same person, and passes on every new view. */
import type { Envelope, HostMessage, HostView, LeaderboardView, PhoneMessage, PhoneView, ScreenView } from '../game/contract'
import { OPENED_ELSEWHERE, PING, PING_EVERY_MS, PONG, phoneToken, type Role } from './wire'

interface Devices {
  screen: { view: ScreenView; message: never }
  leaderboard: { view: LeaderboardView; message: never }
  host: { view: HostView; message: HostMessage }
  phone: { view: PhoneView; message: PhoneMessage }
}

export type Status = 'live' | 'reconnecting' | 'opened-elsewhere'

export interface Options<R extends Role> {
  readonly role: R
  readonly booth: string
  /** The host's secret, from the link. */
  readonly key?: string
  /** `clock` is how far the server's clock is ahead of this device's. Server time is `Date.now() + clock`. `elapsed` is how long this has been on the big screen. */
  readonly onView: (view: Devices[R]['view'], clock: number, elapsed: number) => void
  readonly onStatus?: (status: Status) => void
}

declare const __SERVER__: string

/** The booth's server. A booth serves its own pages, so it is where the page came from. The public site keeps its pages somewhere else and says at build time where the server is. */
export const serverAt = (named: string, page: { readonly protocol: string; readonly host: string }): string =>
  named || `${page.protocol === 'https:' ? 'wss' : 'ws'}://${page.host}`

const RETRY_MS = [200, 500, 1000, 2000]
const SILENT_MS = 3000
const DEAD_MS = 7000

export function connect<R extends Role>(options: Options<R>): { send(message: Devices[R]['message']): void; close(): void } {
  const { role, booth, onView, onStatus } = options
  const query = role === 'phone' ? `?token=${myToken()}` : role === 'host' ? `?key=${encodeURIComponent(options.key ?? '')}` : ''
  const address = `${serverAt(__SERVER__, location)}/ws/${booth}/${role}${query}`
  let socket: WebSocket | null = null
  let version = 0
  let heard = 0
  let tries = 0
  let stopped = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let status: Status | null = null

  const say = (next: Status) => { if (next !== status) onStatus?.((status = next)) }
  const transmit = (message: unknown) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ version, message })) }

  function open() {
    clearTimeout(retry)
    const mine = new WebSocket(address)
    socket = mine
    version = 0
    heard = Date.now()
    mine.onopen = () => { heard = Date.now(); if (role === 'phone' && document.hidden) transmit({ kind: 'hidden' }) }
    mine.onmessage = ({ data }: MessageEvent<string>) => {
      if (socket !== mine) return
      heard = Date.now()
      tries = 0
      say('live')
      if (data === PONG) return
      const envelope = JSON.parse(data) as Envelope<Devices[R]['view']>
      if (envelope.version < version) return
      version = envelope.version
      onView(envelope.view, envelope.serverNow - Date.now(), envelope.elapsed)
    }
    mine.onclose = ({ code }) => {
      if (socket !== mine || stopped) return
      if (code === OPENED_ELSEWHERE) { stop(); say('opened-elsewhere'); return }
      again()
    }
  }

  function again() {
    socket = null
    say('reconnecting')
    clearTimeout(retry)
    retry = setTimeout(open, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)])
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
  const make = () => [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  try {
    const kept = phoneToken.safeParse(localStorage.getItem(KEY))
    if (kept.success) return kept.data
    const token = make()
    localStorage.setItem(KEY, token)
    return token
  } catch {
    return (forgetful ??= make())
  }
}
