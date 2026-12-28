import { DurableObject } from 'cloudflare:workers'
import type { Envelope } from '../game/contract'
import { newBooth, nextTimer, step } from '../game/machine'
import type { Command, State } from '../game/state'
import { elapsed, hostView, leaderboardView, nextWarning, phoneView, screenView } from '../game/views'
import { hostTap, OPENED_ELSEWHERE, parseMessage, phoneTap, PING, PONG, WENT_SILENT, type Role } from '../shared/wire'
import { Store } from './store'
import type { Env } from './worker'

/** Kept with the socket, so it survives hibernation. */
interface Caller {
  readonly role: Role
  /** The phone's token. Empty for every other device. */
  readonly id: string
  readonly joinUrl: string
}

interface Line extends Caller {
  /** When this device last sent anything other than a PING. */
  heard: number
  sent: { readonly view: string; readonly version: number } | null
}

const RECONNECTING_MS = 3000
const DEAD_LINE_MS = 60_000
/** An alarm this late means the computer was asleep, not just busy. */
const OVERSLEPT_MS = 8000
/** On a busy computer the runtime's alarm now and then came seconds late. After this long the booth's own timer steps in. */
const ALARM_SLACK_MS = 300
/** Worth a line in the server's log. */
const LATE_MS = 1500
/** More than any booth needs. It stops one visitor from opening lines without end, and a full hall can never shut out the host or the big screen. */
const MOST_LINES: Readonly<Record<Role, number>> = { phone: 900, screen: 20, leaderboard: 20, host: 5 }
/** Phone messages are filled up to a multiple of this, so their length says nothing about a secret. */
const EVEN_LENGTH = 512

const random = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32

/** One booth. It decides everything: a change is saved first, then each device is sent what it may see. */
export class Booth extends DurableObject<Env> {
  private readonly store: Store
  private readonly lines = new Map<WebSocket, Line>()
  private state: State
  private alarmAt: number | null = null
  private spare: number | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
    this.store = new Store(ctx.storage)
    const saved = this.store.load()
    this.state = saved ?? newBooth(Date.now())
    if (!saved) this.store.save(null, this.state)
    for (const socket of ctx.getWebSockets()) this.lines.set(socket, { ...(socket.deserializeAttachment() as Caller), heard: Date.now(), sent: null })
    // Waking from hibernation keeps the sockets, so nobody is missing. After a real restart everybody is, and gets time to come back.
    this.apply({ kind: 'restarted', connected: this.linesOf('phone').map(([, line]) => line.id) })
    this.schedule()
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const [, , booth, role] = url.pathname.split('/')
    const origin = this.env.JOIN_ORIGIN ?? url.origin
    const caller: Caller = { role: role as Role, id: url.searchParams.get('token') ?? '', joinUrl: `${origin}/phone?booth=${booth}` }
    this.wakeUp()
    this.dropDeadLines()
    const same = this.linesOf(caller.role)
    if (same.length >= MOST_LINES[caller.role]) {
      // The host has shown the key, so the newest tablet wins.
      if (caller.role !== 'host') return new Response('This booth is full', { status: 503 })
      this.hangUp(same[0]![0], OPENED_ELSEWHERE)
    }

    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(caller)
    if (caller.role === 'phone') {
      for (const [socket, line] of this.linesOf('phone')) {
        if (line.id === caller.id) { this.lines.delete(socket); socket.close(OPENED_ELSEWHERE, 'Opened somewhere else') }
      }
    }
    this.lines.set(server, { ...caller, heard: Date.now(), sent: null })
    if (caller.role === 'phone') this.apply({ kind: 'connect', id: caller.id })
    this.announce()
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const line = this.lines.get(socket)
    if (!line) return
    this.wakeUp()
    line.heard = Date.now()
    const command = readCommand(line, raw)
    if (!command) return
    // A refused tap gets the current view again, so a page that fell behind catches up.
    if (!this.apply(command)) line.sent = null
    this.announce()
  }

  override async webSocketClose(socket: WebSocket): Promise<void> { this.wakeUp(); this.hangUp(socket) }
  override async webSocketError(socket: WebSocket): Promise<void> { this.wakeUp(); this.hangUp(socket) }

  override async alarm(): Promise<void> { this.ring('alarm') }

  private ring(by: 'alarm' | 'spare timer'): void {
    const late = this.alarmAt === null ? 0 : Date.now() - this.alarmAt
    if (late > LATE_MS) console.warn(`The clock is late by ${late} ms, rung by the ${by}, in ${this.state.stage.kind}`)
    this.wakeUp()
    this.alarmAt = null
    this.dropDeadLines()
    this.checkPhones()
    this.apply({ kind: 'tick' })
    this.announce()
  }

  private linesOf(role: Role): [WebSocket, Line][] { return [...this.lines].filter(([, line]) => line.role === role) }

  /** When this line last gave a sign of life. The runtime answers PINGs by itself and remembers when. */
  private heardFrom(socket: WebSocket, line: Line): number {
    return Math.max(line.heard, this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0)
  }

  /** `code` is given when the booth ends the line, and left out when it has already ended. */
  private hangUp(socket: WebSocket, code?: number): void {
    const line = this.lines.get(socket)
    if (!line) return
    this.lines.delete(socket)
    if (code !== undefined) socket.close(code)
    if (line.role === 'phone') this.apply({ kind: 'lost', id: line.id, since: Date.now() })
    this.announce()
  }

  /** The laptop's lid was closed: the alarm is far too late. The time in between must not count for anybody. */
  private wakeUp(): void {
    const { alarmAt } = this
    const now = Date.now()
    if (alarmAt === null || now - alarmAt < OVERSLEPT_MS) return
    this.alarmAt = null
    for (const line of this.lines.values()) line.heard = now
    this.apply({ kind: 'slept', since: alarmAt })
  }

  /** A device can vanish without closing its line. What is left of it would fill the booth up. */
  private dropDeadLines(): void {
    const now = Date.now()
    for (const [socket, line] of [...this.lines]) if (now - this.heardFrom(socket, line) > DEAD_LINE_MS) this.hangUp(socket, WENT_SILENT)
  }

  /** A phone can vanish without closing its line, so the last PING decides. */
  private checkPhones(): void {
    const now = Date.now()
    for (const [socket, line] of this.linesOf('phone')) {
      const heard = this.heardFrom(socket, line)
      const away = this.state.people[line.id]?.away
      if (now - heard > RECONNECTING_MS) this.apply({ kind: 'lost', id: line.id, since: heard })
      else if (away?.silent) this.apply({ kind: 'seen', id: line.id })
    }
  }

  /** Runs the rules and saves the result. Gives back whether anything changed. */
  private apply(command: Command): boolean {
    const before = this.state
    const after = step(before, command, Date.now(), random)
    if (after === before) return false
    this.store.save(before, after)
    this.state = after
    return true
  }

  /** Sends every device its view, if it is new to that device or belongs to a new stage. */
  private announce(): void {
    const { state } = this
    const now = Date.now()
    const stageFrom = (state.paused ?? state.stage).from
    for (const [socket, line] of this.lines) {
      const view = JSON.stringify(viewFor(state, line, now))
      if (line.sent && line.sent.view === view && line.sent.version >= stageFrom) continue
      line.sent = { view, version: state.version }
      const envelope: Omit<Envelope<never>, 'view'> = { version: state.version, serverNow: now, elapsed: elapsed(state, now) }
      const message = `${JSON.stringify(envelope).slice(0, -1)},"view":${view}}`
      try {
        socket.send(line.role === 'phone' ? message.padEnd(Math.ceil(message.length / EVEN_LENGTH) * EVEN_LENGTH) : message)
      } catch {
        // The line is already dead. Its close event does the rest.
      }
    }
    this.schedule()
  }

  /** One alarm for everything that will happen by itself: deadlines, the host's warnings and the check for lost phones. */
  private schedule(): void {
    const now = Date.now()
    const { stage, paused } = this.state
    const relaxed = paused !== null || stage.kind === 'lobby' || stage.kind === 'ending'
    const check = this.linesOf('phone').length > 0 ? now + (relaxed ? 5000 : 1000) : this.lines.size > 0 ? now + DEAD_LINE_MS : null
    const times = [nextTimer(this.state), nextWarning(this.state, now), check].filter((at) => at !== null)
    if (times.length === 0) return
    const at = Math.min(...times)
    if (this.alarmAt !== null && this.alarmAt <= at) return
    this.alarmAt = at
    void this.ctx.storage.setAlarm(at)
    clearTimeout(this.spare)
    this.spare = setTimeout(() => this.ring('spare timer'), at - now + ALARM_SLACK_MS)
  }
}

function viewFor(state: State, line: Line, now: number): unknown {
  switch (line.role) {
    case 'screen': return screenView(state, line.joinUrl)
    case 'leaderboard': return leaderboardView(state, line.joinUrl)
    case 'host': return hostView(state, now)
    case 'phone': return phoneView(state, line.id)
  }
}

function readCommand(line: Line, raw: string | ArrayBuffer): Command | null {
  if (line.role === 'phone') {
    const tap = parseMessage(phoneTap, raw)
    return tap && { kind: 'phone', id: line.id, tap }
  }
  if (line.role === 'host') {
    const tap = parseMessage(hostTap, raw)
    return tap && { kind: 'host', tap }
  }
  return null
}
