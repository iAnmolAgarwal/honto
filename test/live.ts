/**
 * A full ten-round game against the real server: one screen, one leaderboard, one host, 70 phones, over real WebSockets.
 * On a Mac the server runs with every way out to the internet blocked. It is killed twice in the middle of a round.
 * Run with `npm run live`. Nothing else may use port 8787.
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import type { Envelope, HostView, LeaderboardView, PhoneView, ScreenView } from '../src/game/contract.ts'

const PHONES = Number(process.env.PHONES ?? 70)
const root = fileURLToPath(new URL('..', import.meta.url))
const saved = mkdtempSync(join(tmpdir(), 'honto-live-'))
const key = randomBytes(16).toString('hex')
const address = Object.values(networkInterfaces()).flat().find((net) => net?.family === 'IPv4' && !net.internal)?.address ?? '127.0.0.1'
const NO_INTERNET = '(version 1)(allow default)(deny network-outbound (remote ip "*:*"))(allow network-outbound (remote ip "localhost:*"))'
const offline = process.platform === 'darwin'
const wrap = (command: string, args: string[]): [string, string[]] => (offline ? ['sandbox-exec', ['-p', NO_INTERNET, command, ...args]] : [command, args])

let server: ChildProcess | null = null
async function startServer(): Promise<number> {
  const started = performance.now()
  const [command, args] = wrap(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', '--ip', '0.0.0.0', '--port', '8787', '--persist-to', saved, '--var', `HOST_KEY:${key}`, '--log-level', 'error', '--show-interactive-dev-session=false'])
  server = spawn(command, args, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'], detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } })
  for (let i = 0; i < 300; i++) {
    if (await fetch(`http://${address}:8787/phone`).then((r) => r.ok, () => false)) return performance.now() - started
    await sleep(100)
  }
  throw new Error('the server did not start')
}
function killServer(): void {
  if (server?.pid) try { process.kill(-server.pid, 'SIGKILL') } catch { /* already gone */ }
  server = null
}

let leaks = 0
let received = 0
class Device<View extends object> {
  view: View | null = null
  version = 0
  log: { at: number; view: View }[] = []
  socket: WebSocket | null = null
  private beat: ReturnType<typeof setInterval> | undefined
  private wanted = true
  private tries = 0
  readonly path: string
  constructor(path: string) { this.path = path; this.open() }

  open(): void {
    this.wanted = true
    const socket = new WebSocket(`ws://${address}:8787/ws/live/${this.path}`)
    this.socket = socket
    this.version = 0
    clearInterval(this.beat)
    this.beat = setInterval(() => { if (socket.readyState === WebSocket.OPEN) socket.send('ping') }, 2000)
    socket.onmessage = ({ data }) => {
      this.tries = 0
      if (data === 'pong') return
      received++
      const envelope = JSON.parse(data as string) as Envelope<View>
      assert.ok(envelope.version >= this.version, 'versions never go back on one connection')
      this.version = envelope.version
      this.view = envelope.view
      this.log.push({ at: performance.now(), view: envelope.view })
      const kind = 'kind' in envelope.view ? String(envelope.view.kind) : ''
      if (!['reveal', 'board', 'round-result', 'secret'].includes(kind) && /"(safe|outcome|truthful|choice)":/.test(data as string)) leaks++
      if (kind === 'secret' && !this.path.startsWith('phone') && 'safe' in envelope.view) leaks++
    }
    socket.onerror = () => {}
    socket.onclose = () => { if (this.wanted && this.socket === socket) setTimeout(() => { if (this.wanted) this.open() }, [200, 500, 1000][Math.min(this.tries++, 2)]) }
  }
  drop(): void { this.wanted = false; clearInterval(this.beat); this.socket?.close(); this.socket = null }
  send(message: unknown): void { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ version: this.version, message })) }
  /** Sends a tap and times how long until this device sees what it asked for. */
  async timed(message: unknown, done: (view: View) => boolean): Promise<number> {
    const from = this.log.length
    const sent = performance.now()
    this.send(message)
    for (;;) {
      const answer = this.log.slice(from).find((entry) => done(entry.view))
      if (answer) return answer.at - sent
      if (performance.now() - sent > 5000) throw new Error(`no answer to ${JSON.stringify(message)}`)
      await sleep(1)
    }
  }
}

/** Every device's line, with the time each took to come back after the server answered again. */
const backAfter = (from: number) => {
  const times = [screen, board, host, ...phones].map((device) => device.log.find((entry) => entry.at > from)?.at).filter((at) => at !== undefined).map((at) => at - from)
  return `${times.length} devices back, the last after ${Math.round(Math.max(...times))} ms`
}

async function until<T>(what: string, find: () => T | undefined | null | false, ms = 30_000): Promise<T> {
  const end = performance.now() + ms
  while (performance.now() < end) {
    const found = find()
    if (found) return found
    await sleep(20)
  }
  throw new Error(`waited too long for ${what}. Host sees ${JSON.stringify(host.view)}`)
}
const spread = (list: number[]) => {
  const sorted = [...list].sort((a, b) => a - b)
  const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]!.toFixed(1)
  return `median ${at(0.5)} ms, 95% under ${at(0.95)} ms, worst ${at(1)} ms (${sorted.length} taps)`
}

let screen: Device<ScreenView>, board: Device<LeaderboardView>, host: Device<HostView>
const phones: Device<PhoneView>[] = []
const press = async () => { await sleep(600); const { command } = host.view!.button; assert.ok(command, `host has nothing to press: ${JSON.stringify(host.view)}`); host.send({ kind: command }) }
const showing = (kind: ScreenView['kind']) => until(`the screen to show ${kind}`, () => screen.view?.kind === kind && screen.view)
const holder = (kind: PhoneView['kind']) => phones.find((phone) => phone.socket && phone.view?.kind === kind)

async function reachSecret(): Promise<Device<PhoneView>> {
  const picked = await until('someone to be picked', () => holder('picked'))
  await sleep(600)
  picked.send({ kind: 'accept-pick' })
  await until('the secret', () => picked.view?.kind === 'secret')
  return picked
}

async function main(): Promise<void> {
  const blocked = offline && spawnSync('sandbox-exec', ['-p', NO_INTERNET, '/usr/bin/curl', '-sm', '4', 'https://1.1.1.1']).status !== 0
  const reachable = spawnSync('/usr/bin/curl', ['-sm', '4', '-o', '/dev/null', 'https://1.1.1.1']).status === 0
  console.log(`Internet blocked for the server: ${blocked}. This Mac itself is online: ${reachable}.`)
  console.log(`Server up in ${Math.round(await startServer())} ms at ${address}`)
  screen = new Device('screen')
  board = new Device('leaderboard')
  host = new Device(`host?key=${key}`)
  for (let i = 0; i < PHONES; i++) phones.push(new Device(`phone?token=${randomBytes(16).toString('hex')}`))
  await until('everyone to join', () => screen.view?.kind === 'lobby' && screen.view.people === PHONES && phones.every((phone) => phone.view))
  assert.equal(new Set(phones.map((phone) => phone.view!.kind === 'lobby' && phone.view!.you.name)).size, PHONES)

  const runner = phones[0]!
  await sleep(600)
  runner.send({ kind: 'volunteer', want: true })
  await until('the volunteer', () => host.view!.note.includes('1 person wants'))
  await press(); await showing('opening')
  await press(); await showing('rule')
  await press()

  const single: number[] = [], burst: number[] = [], everyone: number[] = []
  let returns = 0
  const began = performance.now()
  for (let round = 1; round <= 10; round++) {
    let speaker = await reachSecret()

    if (round === 3) {
      speaker.drop()
      const next = await until('another person', () => { const phone = holder('picked'); return phone !== speaker && phone }, 15_000)
      speaker.open()
      await until('the late one to hear about it', () => speaker.view?.kind === 'replaced')
      await sleep(600)
      next.send({ kind: 'accept-pick' })
      await until('the new secret', () => next.view?.kind === 'secret')
      speaker = next
      console.log(`Round ${round}: the picked phone vanished, someone else was picked, and the late one was told`)
    }
    if (round === 7) {
      const before = speaker.view
      killServer()
      await sleep(1000)
      const killed = performance.now()
      const ms = await startServer()
      await until('the reader to be back', () => speaker.socket?.readyState === WebSocket.OPEN && speaker.version > 0)
      await sleep(1500)
      console.log(`Round ${round}: server up ${Math.round(ms)} ms after the kill. ${backAfter(killed)}, counted from the kill`)
      const after = speaker.view
      assert.ok(before?.kind === 'secret')
      assert.ok(after?.kind === 'secret', `the reader now sees ${JSON.stringify(after)}, the host ${JSON.stringify(host.view)}`)
      assert.equal(after.safe, before.safe)
      console.log(`Round ${round}: server killed while the secret was being read. Back in ${Math.round(ms)} ms with the same person and the same secret`)
    }

    await sleep(600)
    speaker.send({ kind: 'say', side: Math.random() < 0.5 ? 'left' : 'right' })
    await showing('faceoff')
    await sleep(600)

    // Some phones drop out and come back as the same person with the same points.
    const leavers = phones.filter((phone) => phone !== runner && phone !== speaker).sort(() => Math.random() - 0.5).slice(0, 8)
    const names = leavers.map((phone) => phone.view && 'you' in phone.view && phone.view.you.name)
    for (const phone of leavers) phone.drop()
    const here = phones.filter((phone) => phone.socket && phone.view?.kind === 'guess')
    for (const phone of here.slice(0, 15)) single.push(await phone.timed({ kind: 'guess', guess: Math.random() < 0.5 ? 'truth' : 'lie' }, (view) => view.kind === 'guess' && view.yours !== null))
    burst.push(...await Promise.all(here.slice(15).map((phone) => phone.timed({ kind: 'guess', guess: 'lie' }, (view) => view.kind === 'guess' && view.yours === 'lie'))))
    for (const phone of leavers) phone.open()
    await until('the leavers to come back', () => leavers.every((phone) => phone.socket?.readyState === WebSocket.OPEN && phone.version > 0))
    leavers.forEach((phone, i) => assert.equal(phone.view && 'you' in phone.view && phone.view.you.name, names[i]))
    returns += leavers.length

    if (round === 5) {
      const before = screen.view
      const guessed = here[20]!
      killServer()
      await sleep(1500)
      const ms = await startServer()
      await until('everyone to reconnect', () => [screen, board, host, ...phones].every((device) => device.socket?.readyState === WebSocket.OPEN && device.version > 0))
      assert.deepEqual(screen.view, before)
      assert.ok(guessed.view?.kind === 'guess' && guessed.view.yours === 'lie')
      console.log(`Round ${round}: server killed during the face-off. Back in ${Math.round(ms)} ms with the same round, tip and guesses`)
    }

    await runner.timed({ kind: 'choose', side: Math.random() < 0.5 ? 'left' : 'right' }, (view) => view.kind === 'choose' && view.yours !== null)
    await until('REVEAL', () => host.view!.button.label === 'REVEAL')
    await sleep(600)
    const crowd = phones.filter((phone) => phone.view?.kind === 'guess')
    const marks = crowd.map((phone) => phone.log.length)
    const sent = performance.now()
    host.send({ kind: 'next' })
    await until('every phone to hear REVEAL', () => crowd.every((phone, i) => phone.log.length > marks[i]!))
    everyone.push(Math.max(...crowd.map((phone, i) => phone.log[marks[i]!]!.at - sent)))
    const shown = await showing('board')
    assert.ok(shown.kind === 'board')
    assert.equal(shown.run.marks.length, round)
    if (round === 10) assert.ok(board.view!.runs === 1 && board.view!.live === null)
    await press()
  }

  const end = await showing('ending')
  assert.ok(end.kind === 'ending')
  console.log(`Ten rounds in ${Math.round((performance.now() - began) / 1000)} s. ${end.run.runner.name} survived ${end.survived}, ending "${end.ending}", rank ${end.rank}`)
  await press()
  const offered = await until('an offer', () => holder('offer'))
  assert.notEqual(offered, runner)
  await sleep(600)
  offered.send({ kind: 'accept-run' })
  await until('START', () => host.view!.button.label === 'START')

  killServer()
  await startServer()
  await until('the leaderboard to come back', () => board.version > 0 && board.socket?.readyState === WebSocket.OPEN && board.view?.runs === 1)
  console.log('Today’s leaderboard survived one more restart')

  console.log(`One guess at a time:        ${spread(single)}`)
  console.log(`All guessing at once:       ${spread(burst)}`)
  console.log(`REVEAL to the last phone:   ${spread(everyone)}`)
  console.log(`${returns} phones dropped out and came back as themselves. ${received} views received, ${leaks} leaks.`)
  assert.equal(leaks, 0)
}

process.on('SIGINT', () => { killServer(); process.exit(1) })
try { await main(); console.log('LIVE TEST PASSED') } catch (error) { console.error(error); process.exitCode = 1 } finally {
  for (const device of [screen!, board!, host!, ...phones]) device?.drop()
  killServer()
  rmSync(saved, { recursive: true, force: true })
}
process.exit()
