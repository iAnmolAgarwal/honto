/**
 * Things that go wrong at a real booth, tried on the real server: too many screens, a laptop that sleeps,
 * a save from before an update, and a second screen opened in the middle of the big moment.
 * Run with `npm run trouble`. Takes under a minute. Nothing else may use port 8788.
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { globSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import type { Envelope, HostView, PhoneView, ScreenView } from '../src/game/contract.ts'

const PORT = 8788
/** Written out here on purpose, so this test doesn't believe the program's own table: round 1 is told in full, round 2 is short. */
const LEAP_MS = 8700
const SHORT_LEAP_MS = 5475
const root = fileURLToPath(new URL('..', import.meta.url))
const saved = mkdtempSync(join(tmpdir(), 'honto-trouble-'))
const key = randomBytes(16).toString('hex')

let server: ChildProcess | null = null
async function startServer(): Promise<void> {
  server = spawn(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--ip', '127.0.0.1', '--port', String(PORT), '--persist-to', saved, '--var', `HOST_KEY:${key}`, '--log-level', 'error', '--show-interactive-dev-session=false'], {
    cwd: root, stdio: ['ignore', 'inherit', 'inherit'], detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
  })
  await until('the server', () => fetch(`http://127.0.0.1:${PORT}/phone`).then((answer) => answer.ok, () => false))
}
const signal = (name: 'SIGKILL' | 'SIGSTOP' | 'SIGCONT') => { try { process.kill(-server!.pid!, name) } catch { /* already gone */ } }

class Device<View> {
  view: View | null = null
  elapsed = 0
  version = 0
  closed: number | null = null
  readonly lengths: number[] = []
  private readonly socket: WebSocket
  private readonly beat: ReturnType<typeof setInterval>
  constructor(path: string) {
    this.socket = new WebSocket(`ws://127.0.0.1:${PORT}/ws/trouble/${path}`)
    this.beat = setInterval(() => { if (this.socket.readyState === WebSocket.OPEN) this.socket.send('ping') }, 1000)
    this.socket.onmessage = ({ data }) => {
      if (data === 'pong') return
      const envelope = JSON.parse(data as string) as Envelope<View>
      this.lengths.push((data as string).length)
      this.view = envelope.view
      this.elapsed = envelope.elapsed
      this.version = envelope.version
    }
    this.socket.onerror = () => {}
    this.socket.onclose = ({ code }) => { this.closed = code; clearInterval(this.beat) }
  }
  send(message: unknown): void { this.socket.send(JSON.stringify({ version: this.version, message })) }
  close(): void { clearInterval(this.beat); this.socket.close() }
}
const token = () => randomBytes(16).toString('hex')

async function until<T>(what: string, find: () => T | Promise<T>, ms = 20_000): Promise<Exclude<T, null | undefined | false>> {
  for (const end = performance.now() + ms; performance.now() < end; await sleep(20)) {
    const found = await find()
    if (found) return found as Exclude<T, null | undefined | false>
  }
  throw new Error(`waited too long for ${what}`)
}

let host: Device<HostView>
const press = async () => { await sleep(600); const { command } = (await until('a button', () => host.view?.button.command && host.view)).button; host.send({ kind: command }) }

async function main(): Promise<void> {
  await startServer()

  const screens = Array.from({ length: 30 }, () => new Device<ScreenView>('screen'))
  await until('ten screens to be refused', () => screens.filter((screen) => screen.closed !== null).length === 10)
  host = new Device<HostView>(`host?key=${key}`)
  await until('the host', () => host.view)
  console.log('Thirty screens: ten are refused, and the host still gets in')
  for (const screen of screens) screen.close()

  const screen = new Device<ScreenView>('screen')
  const phones = Array.from({ length: 12 }, () => new Device<PhoneView>(`phone?token=${token()}`))
  await until('everyone', () => phones.every((phone) => phone.view))
  await press(); await until('the opening', () => screen.view?.kind === 'opening')
  await press(); await until('the rule', () => screen.view?.kind === 'rule')
  await press()
  const picked = await until('someone to be picked', () => phones.find((phone) => phone.view?.kind === 'picked'))
  await sleep(600)
  picked.send({ kind: 'accept-pick' })
  const secret = await until('the secret', () => picked.view?.kind === 'secret' && picked.view)

  signal('SIGSTOP'); await sleep(14_000); signal('SIGCONT')
  await until('the pause after the sleep', () => screen.view?.kind === 'paused')
  await until('the host to be told why', () => /asleep/.test(host.view!.now))
  await press()
  await until('the same secret again', () => picked.view?.kind === 'secret' && picked.view.safe === secret.safe)
  console.log('Fourteen seconds of sleep: the game pauses, and the picked person keeps the secret and the time')

  for (const device of [screen, host, ...phones]) device.close()
  signal('SIGKILL'); await sleep(500)
  let old = 0
  for (const file of globSync(`${saved}/**/*.sqlite`)) old += Number(spawnSync('sqlite3', [file, `UPDATE part SET value = json_set(value, '$.pace.leap', 2000, '$.pace.fall', 3500) WHERE name = 'rest'; SELECT changes();`], { encoding: 'utf8' }).stdout.trim() || 0)
  assert.equal(old, 1, 'one save was made old')
  await startServer()
  const again = new Device<ScreenView>('screen')
  host = new Device<HostView>(`host?key=${key}`)
  const crowd = Array.from({ length: 12 }, () => new Device<PhoneView>(`phone?token=${token()}`))
  await until('the host again', () => host.view)
  await sleep(600)
  host.send({ kind: 'help', action: 'reset-booth' })
  await until('a clean lobby', () => again.view?.kind === 'lobby')
  await press(); await until('the opening', () => again.view?.kind === 'opening')
  await press(); await until('the rule', () => again.view?.kind === 'rule')
  await press()
  const next = await until('someone to be picked', () => crowd.find((phone) => phone.view?.kind === 'picked'))
  await sleep(600); next.send({ kind: 'accept-pick' })
  await until('the secret', () => next.view?.kind === 'secret')
  await sleep(600); next.send({ kind: 'say', side: 'left' })
  const runner = await until('the runner', () => crowd.find((phone) => phone.view?.kind === 'choose'))
  await sleep(600); runner.send({ kind: 'choose', side: 'left' })
  await press(); await until('the reveal', () => again.view?.kind === 'reveal')
  const began = performance.now()
  await sleep(4000)
  const late = new Device<ScreenView>('screen')
  await until('the late screen', () => late.view)
  assert.equal(late.view!.kind, 'reveal')
  assert.ok(Math.abs(late.elapsed - (performance.now() - began)) < 400, `a late screen is told ${late.elapsed} ms`)
  const joined = late.elapsed
  await until('the phones to be told', () => crowd.some((phone) => phone.view?.kind === 'round-result'))
  const told = performance.now() - began
  assert.ok(Math.abs(told - LEAP_MS) < 700, `phones were told after ${Math.round(told)} ms`)
  console.log(`A screen opened late joins at ${joined} ms. After an old save, phones are still told only after ${Math.round(told)} ms`)

  await until('NEXT ROUND', () => host.view!.button.label === 'NEXT ROUND')
  await press(); await until('round 2', () => again.view?.kind === 'new-round')
  const second = await until('someone to be picked', () => crowd.find((phone) => phone.view?.kind === 'picked'))
  await sleep(600); second.send({ kind: 'accept-pick' })
  await until('the secret', () => second.view?.kind === 'secret')
  await sleep(600); second.send({ kind: 'say', side: 'left' })
  await until('the runner again', () => runner.view?.kind === 'choose')
  await sleep(600); runner.send({ kind: 'choose', side: 'right' })
  await press(); await until('the reveal', () => again.view?.kind === 'reveal')
  const short = performance.now()
  await sleep(2000)
  host.send({ kind: 'pause' })
  await until('the pause', () => again.view?.kind === 'paused')
  await press()
  await until('the reveal to go on', () => again.view?.kind === 'reveal')
  const stood = performance.now() - short - again.elapsed
  const reloaded = new Device<ScreenView>('screen')
  await until('the reloaded screen', () => reloaded.view)
  assert.ok(Math.abs(reloaded.elapsed - (performance.now() - short - stood)) < 400)
  await until('the phones to be told', () => { assert.equal(host.view!.button.command, null); return crowd.some((phone) => phone.view?.kind === 'round-result') })
  const shortTold = performance.now() - short - stood
  // The fall in round 2 can't be a second one unless round 1 was a fall. Then the giant asks first, and that takes 2125 ms more.
  const secondFall = again.view?.kind === 'reveal' && again.view.outcome.mark === 'fell' && again.view.run.marks[0] === 'fell'
  assert.ok(Math.abs(shortTold - SHORT_LEAP_MS - (secondFall ? 2125 : 0)) < 700, `in round 2 phones were told after ${Math.round(shortTold)} ms`)
  await until('NEXT ROUND', () => host.view!.button.label === 'NEXT ROUND')
  assert.equal(again.view!.kind, 'board')
  console.log(`Round 2 is short: phones are told after ${Math.round(shortTold)} ms, with a pause and a reload in the middle, and NEXT ROUND comes after that`)
  assert.ok([...phones, ...crowd].flatMap((phone) => phone.lengths).every((length) => length % 512 === 0))
  console.log('Every message to a phone has an even length')
}

const code = await main().then(() => 0, (error: unknown) => { console.error(error); return 1 })
signal('SIGKILL')
rmSync(saved, { recursive: true, force: true })
process.exit(code)
