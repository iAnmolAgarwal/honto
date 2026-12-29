import { DurableObject } from 'cloudflare:workers'
import type { Envelope } from '../game/contract'
import { newBooth, nextTimer, step } from '../game/machine'
import type { Command, State } from '../game/state'
import { elapsed, hostView, leaderboardView, phoneView, screenView } from '../game/views'
import { BOOTH_OVER, HOST_HERE, hostTap, NO_HOST, OPENED_ELSEWHERE, parseMessage, phoneTap, PING, PONG, TOO_FAST, WENT_SILENT, type Role } from '../shared/wire'
import { DEAD_LINE_MS, isOver, LAPTOP, nextRing, online, withoutYesterday, type Clock } from './clock'
import { Store } from './store'
import type { Env } from './worker'

/** Kept with the socket, so it survives hibernation. */
interface Caller {
  readonly role: Role
  /** The phone's token. Empty for every other device. */
  readonly id: string
  /** Made anew each time a page is loaded, so a page that lost its line isn't taken for a second tab. Empty if the device didn't say. */
  readonly page: string
  readonly joinUrl: string
  readonly since: number
}

interface Line extends Caller {
  /** When this device last sent anything other than a PING. */
  heard: number
  /** How many messages it may still send right now. */
  budget: number
  sent: { readonly view: string; readonly version: number } | null
  /** What a big screen was last told about the host. */
  toldHost?: string
}

const RECONNECTING_MS = 3000
/** An alarm this late means the computer was asleep, not just busy. */
const OVERSLEPT_MS = 8000
/** On a busy computer the runtime's alarm now and then came seconds late. After this long the booth's own timer steps in. */
const ALARM_SLACK_MS = 300
/** Worth a line in the server's log. */
const LATE_MS = 1500
/** Online the booth's own timer only helps with what the game does by itself within seconds. A longer one would keep the booth in memory, and that is what the free plan counts. */
const SOON_MS = 10_000
/** More than any booth needs. It stops one visitor from opening lines without end, and a full hall can never shut out the host or the big screen. */
const MOST_LINES: Readonly<Record<Role, number>> = { phone: 900, screen: 20, leaderboard: 20, host: 5 }
/** No finger is this fast. What comes on top is ignored, and a line that keeps going is closed. */
const MOST_AT_ONCE = 30
const MOST_PER_SECOND = 10
const MOST_IGNORED = 100
/** Phone messages are filled up to a multiple of this, so their length says nothing about a secret. */
const EVEN_LENGTH = 512

const random = (): number => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32

/** One booth. It decides everything: a change is saved first, then each device is sent what it may see. */
export class Booth extends DurableObject<Env> {
  private readonly clock: Clock
  private readonly lines = new Map<WebSocket, Line>()
  private store: Store
  private state: State
  private alarmAt: number | null = null
  private spare: number | null = null
  private tapped = 0
  private lookedAt = 0

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
    this.clock = env.OPEN_BOOTH_MINUTES ? online(Number(env.OPEN_BOOTH_MINUTES)) : LAPTOP
    this.store = new Store(ctx.storage)
    this.state = this.store.load() ?? this.begin()
    // What was heard before the booth slept is forgotten, so a line counts from its last PING, or from its beginning. Counting from now would bring vanished phones back.
    for (const socket of ctx.getWebSockets()) { const caller = socket.deserializeAttachment() as Caller; this.lines.set(socket, { ...caller, heard: caller.since, budget: MOST_AT_ONCE, sent: null }) }
    // Waking from hibernation keeps the sockets, so nobody is missing. After a real restart everybody is, and gets time to come back.
    // No alarm is set here: whatever woke the booth does that, and an alarm from before is still there.
    this.apply({ kind: 'restarted', connected: this.linesOf('phone').map(([, line]) => line.id) })
  }

  private begin(): State {
    const state = newBooth(Date.now())
    this.store.save(null, state)
    return state
  }

  override async fetch(request: Request): Promise<Response> {
    const now = Date.now()
    const url = new URL(request.url)
    const [, , booth, role] = url.pathname.split('/')
    const caller: Caller = { role: role as Role, id: url.searchParams.get('token') ?? '', page: url.searchParams.get('page')?.slice(0, 40) ?? '', joinUrl: `${this.joinOrigin(url)}/phone?booth=${booth}`, since: now }
    this.wakeUp()
    // An old link still works. It opens an empty booth.
    if (isOver(this.clock, this.state, { now, tapped: this.tapped })) {
      await this.end()
      this.store = new Store(this.ctx.storage)
      this.state = this.begin()
    }
    this.dropDeadLines()
    // Whoever is in the booth already comes back to their own place, so this goes before the count.
    const samePage = (line: Line): boolean => line.page !== '' && line.page === caller.page
    const mine = (line: Line): boolean => (caller.role === 'phone' ? line.id === caller.id : samePage(line))
    const before = this.linesOf(caller.role).filter(([, line]) => mine(line))
    const others = this.linesOf(caller.role).filter(([, line]) => !mine(line))
    if (others.length >= MOST_LINES[caller.role]) {
      // The host has shown the key, so the newest tablet wins.
      if (caller.role === 'host') this.hangUp(others[0]![0], OPENED_ELSEWHERE)
      else if (!this.state.people[caller.id]) return new Response('This booth is full', { status: 503 })
    }

    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment(caller)
    for (const [socket, line] of before) {
      this.lines.delete(socket)
      // On a bad network a page's first try can arrive after its second. Told that it is a second tab, the page would stop for good.
      if (samePage(line)) socket.close(WENT_SILENT, 'The same page has a new line')
      else socket.close(OPENED_ELSEWHERE, 'Opened somewhere else')
    }
    this.lines.set(server, { ...caller, heard: now, budget: MOST_AT_ONCE, sent: null })
    if (caller.role === 'phone') this.apply({ kind: 'connect', id: caller.id })
    this.announce()
    return new Response(null, { status: 101, webSocket: client })
  }

  /** Where the phones find their page. A big screen that was opened on the laptop itself says "localhost", which means nothing to a phone. */
  private joinOrigin({ hostname, origin }: URL): string {
    const { JOIN_ORIGIN, LAN_ORIGIN } = this.env
    return JOIN_ORIGIN ?? (['localhost', '127.0.0.1', '[::1]'].includes(hostname) ? LAN_ORIGIN : undefined) ?? origin
  }

  override async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const line = this.lines.get(socket)
    if (!line) return
    const now = Date.now()
    line.budget = Math.min(MOST_AT_ONCE, line.budget + ((now - line.heard) / 1000) * MOST_PER_SECOND) - 1
    this.wakeUp()
    line.heard = now
    if (line.budget < -MOST_IGNORED) { this.hangUp(socket, TOO_FAST); return }
    if (line.budget < 0) return
    const command = readCommand(line, raw)
    if (!command) return
    const before = this.state
    // Between two looks a phone may have vanished, and START must not pick it.
    if (now - this.lookedAt > this.clock.inGame) this.checkPhones()
    // A refused tap gets the current view again, so a page that fell behind catches up.
    if (!this.apply(command)) line.sent = null
    if (command.kind === 'host' || (command.kind === 'phone' && !['here', 'hidden'].includes(command.tap.message.kind))) this.tapped = now
    if (this.state === before) { this.tell(socket, line); this.schedule() } else this.announce()
  }

  override async webSocketClose(socket: WebSocket): Promise<void> { this.wakeUp(); this.hangUp(socket) }
  override async webSocketError(socket: WebSocket): Promise<void> { this.wakeUp(); this.hangUp(socket) }

  override async alarm(): Promise<void> { await this.ring('alarm') }

  private async ring(by: 'alarm' | 'spare timer'): Promise<void> {
    const late = this.alarmAt === null ? 0 : Date.now() - this.alarmAt
    if (late > LATE_MS) console.warn(`The clock is late by ${late} ms, rung by the ${by}, in ${this.state.stage.kind}`)
    this.wakeUp()
    this.alarmAt = null
    if (isOver(this.clock, this.state, { now: Date.now(), tapped: this.tapped })) { await this.end(); return }
    this.dropDeadLines()
    this.checkPhones()
    this.apply({ kind: 'tick' })
    this.announce()
  }

  /** Nobody has used this booth for hours. Everything saved goes, the alarm with it, and whoever still has it open is told. */
  private async end(): Promise<void> {
    const { storage } = this.ctx
    for (const socket of this.lines.keys()) socket.close(BOOTH_OVER, 'Nobody used this booth')
    this.lines.clear()
    clearTimeout(this.spare)
    this.alarmAt = null
    await storage.deleteAll()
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
    if (!this.clock.onLaptop || alarmAt === null || now - alarmAt < OVERSLEPT_MS) return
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
    this.lookedAt = now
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

  private announce(): void {
    for (const [socket, line] of this.lines) this.tell(socket, line)
    this.schedule()
  }

  /** Sends a device its view, if it is new to that device or belongs to a new stage. */
  private tell(socket: WebSocket, line: Line): void {
    const { state } = this
    const now = Date.now()
    if (line.role === 'screen' && !this.clock.onLaptop) {
      const host = this.linesOf('host').length > 0 ? HOST_HERE : NO_HOST
      if (host !== line.toldHost) { line.toldHost = host; this.send(socket, host) }
    }
    const view = JSON.stringify(viewFor(state, line, now))
    if (line.sent && line.sent.view === view && line.sent.version >= (state.paused ?? state.stage).from) return
    line.sent = { view, version: state.version }
    const envelope: Omit<Envelope<never>, 'view'> = { version: state.version, serverNow: now, elapsed: elapsed(state, now) }
    const message = `${JSON.stringify(envelope).slice(0, -1)},"view":${view}}`
    this.send(socket, line.role === 'phone' ? message.padEnd(Math.ceil(message.length / EVEN_LENGTH) * EVEN_LENGTH) : message)
  }

  private send(socket: WebSocket, message: string): void {
    try { socket.send(message) } catch { /* The line is already dead. Its close event does the rest. */ }
  }

  private schedule(): void {
    const now = Date.now()
    const at = nextRing(this.clock, this.state, { now, tapped: this.tapped, phones: this.linesOf('phone').length, lines: this.lines.size })
    if (at === null || (this.alarmAt !== null && this.alarmAt <= at)) return
    this.alarmAt = at
    void this.ctx.storage.setAlarm(at)
    clearTimeout(this.spare)
    if (this.clock.onLaptop || (at - now < SOON_MS && at === nextTimer(this.state))) this.spare = setTimeout(() => void this.ring('spare timer'), at - now + ALARM_SLACK_MS)
  }
}

function viewFor(state: State, line: Line, now: number): unknown {
  switch (line.role) {
    case 'screen': return screenView(state, line.joinUrl)
    case 'leaderboard': return leaderboardView(withoutYesterday(state, now), line.joinUrl)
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
