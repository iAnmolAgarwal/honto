/**
 * Things that go wrong, tried on the real server. At a booth: too many screens, a phone that sends without end, a laptop that sleeps,
 * a save from before an update, and a second screen opened in the middle of the big moment.
 * On the internet, with the settings of the public server: made-up booths, somebody else's key, a phone that vanishes while the booth sleeps, and a booth that nobody uses.
 * Run with `npm run trouble`. Takes three minutes. Nothing else may use port 8788.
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
import { BOOTH_OVER, FULL, HOST_HERE, NO_BOOTH, NO_HOST, OPENED_ELSEWHERE, TOO_FAST, WENT_SILENT, WRONG_KEY } from '../src/shared/wire.ts'

const PORT = 8788
/** Written out here on purpose, so this test doesn't believe the program's own table: round 1 is told in full, round 2 is short. */
const LEAP_MS = 8700
const SHORT_LEAP_MS = 5475
const root = fileURLToPath(new URL('..', import.meta.url))
let saved = mkdtempSync(join(tmpdir(), 'honto-trouble-'))
const key = randomBytes(16).toString('hex')
const LAN = 'http://192.168.1.20:8787'
const SITE = 'https://pages.example'

let server: ChildProcess | null = null
/** `minutes` starts the public server, where a booth ends after that long without use. */
async function startServer(minutes?: number): Promise<void> {
  const settings = minutes === undefined ? ['--var', `LAN_ORIGIN:${LAN}`] : ['--config', join(root, 'wrangler.public.jsonc'), '--var', `OPEN_BOOTH_MINUTES:${minutes}`, '--var', `JOIN_ORIGIN:${SITE}`]
  server = spawn(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'), 'dev', ...settings, '--ip', '127.0.0.1', '--port', String(PORT), '--persist-to', saved, '--var', `HOST_KEY:${key}`, '--log-level', 'error', '--show-interactive-dev-session=false'], {
    cwd: root, stdio: ['ignore', 'inherit', 'inherit'], detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
  })
  await until('the server', () => fetch(`http://127.0.0.1:${PORT}/phone`).then((answer) => answer.ok || minutes !== undefined, () => false))
}
const signal = (name: 'SIGKILL' | 'SIGSTOP' | 'SIGCONT') => { try { process.kill(-server!.pid!, name) } catch { /* already gone */ } }

class Device<View> {
  view: View | null = null
  elapsed = 0
  version = 0
  closed: number | null = null
  /** False makes it a phone that is gone without having said goodbye. */
  answers = true
  host: string | null = null
  readonly lengths: number[] = []
  private readonly socket: WebSocket
  private readonly beat: ReturnType<typeof setInterval>
  constructor(path: string, booth = 'trouble') {
    this.socket = new WebSocket(`ws://127.0.0.1:${PORT}/ws/${booth}/${path}`)
    this.socket.onopen = () => this.socket.send('ping')
    this.beat = setInterval(() => { if (this.answers && this.socket.readyState === WebSocket.OPEN) this.socket.send('ping') }, 1000)
    this.socket.onmessage = ({ data }) => {
      if (data === 'pong') return
      if (data === HOST_HERE || data === NO_HOST) { this.host = data; return }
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
let stranger: Device<HostView> | undefined
const press = async () => { await sleep(600); const { command } = (await until('a button', () => host.view?.button.command && host.view)).button; host.send({ kind: command }) }

async function main(): Promise<void> {
  await startServer()

  const screens = Array.from({ length: 30 }, (_, i) => new Device<ScreenView>(`screen?page=${i}`))
  await until('ten screens to be refused', () => screens.filter((screen) => screen.closed === FULL).length === 10 && screens.filter((screen) => screen.view).length === 20)
  host = new Device<HostView>(`host?key=${key}`)
  await until('the host', () => host.view)
  const inside = screens.findIndex((screen) => screen.closed === null)
  const back = new Device<ScreenView>(`screen?page=${inside}`)
  await until('a screen of the twenty to come back', () => back.view && screens[inside]!.closed === WENT_SILENT)
  assert.ok(back.view!.kind === 'title' && back.view!.joinUrl === `${LAN}/phone?booth=trouble`)
  console.log('Thirty screens: ten are refused, the host still gets in, and so does one of the twenty that lost its line. Opened as "localhost", they show phones the laptop’s address')
  for (const screen of [...screens, back]) screen.close()
  await until('a wrong key to be told so', () => { stranger ??= new Device<HostView>('host?key=wrong'); return stranger.closed === WRONG_KEY })

  const me = token()
  const first = new Device<PhoneView>(`phone?token=${me}&page=a`)
  await until('the phone', () => first.view)
  const again1 = new Device<PhoneView>(`phone?token=${me}&page=a`)
  await until('the same page to be given up without a word', () => again1.view && first.closed === WENT_SILENT)
  const tab = new Device<PhoneView>(`phone?token=${me}&page=b`)
  await until('a second tab to be told', () => tab.view && again1.closed === OPENED_ELSEWHERE)
  console.log('A page that connects twice goes on. A second tab takes over, and the first one is told')
  const heard = tab.lengths.length
  for (let i = 0; i < 1000; i++) tab.send({ kind: 'volunteer', want: i % 2 === 0 })
  await until('the endless sender to be closed', () => tab.closed === TOO_FAST)
  assert.ok(tab.lengths.length - heard <= 40, `${tab.lengths.length - heard} answers`)
  console.log(`A thousand messages from one phone: ${tab.lengths.length - heard} are answered, then its line is closed`)
  host.send({ kind: 'help', action: 'reset-booth' })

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

const openOne = () => fetch(`http://127.0.0.1:${PORT}/open`, { method: 'POST' })
/** The files that booths have saved, with what is in each. */
const files = () => globSync(`${saved}/**/*Booth*/*.sqlite`).filter((file) => !/metadata/.test(file))
const rowsIn = (file: string, table: string) => Number(spawnSync('sqlite3', [file, `SELECT count(*) FROM ${table}`], { encoding: 'utf8' }).stdout.trim() || 0)

async function online(): Promise<void> {
  signal('SIGKILL'); await sleep(500)
  rmSync(saved, { recursive: true, force: true })
  saved = mkdtempSync(join(tmpdir(), 'honto-trouble-'))
  await startServer(180)

  const answers = await Promise.all(Array.from({ length: 8 }, openOne))
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 200, 200, 200, 200, 200, 429, 429])
  assert.equal(answers[0]!.headers.get('access-control-allow-origin'), SITE)
  const [mine, theirs] = await Promise.all(answers.filter((answer) => answer.ok).map((answer) => answer.json() as Promise<{ booth: string; key: string }>))
  const wrong = [...['main', 'made-up', `${mine!.booth.slice(0, -1)}${mine!.booth.endsWith('a') ? 'b' : 'a'}`].map((name) => new Device('screen', name)), new Device(`host?key=${key}`, 'main')]
  await until('made-up booths to be refused', () => wrong.every((device) => device.closed === NO_BOOTH))
  const thieves = [theirs!.key, key, ''].map((bad) => new Device(`host?key=${bad}`, mine!.booth))
  await until('other keys to be refused', () => thieves.every((device) => device.closed === WRONG_KEY))
  assert.equal(files().length, 0)
  console.log('Six booths a minute for one visitor. "main", made-up names, another booth’s key and the server’s own key are refused, and nothing is stored for them')

  const screen = new Device<ScreenView>('screen', mine!.booth)
  await until('the screen to be told that nobody leads', () => screen.host === NO_HOST && screen.view)
  assert.ok(screen.view!.kind === 'title' && screen.view!.joinUrl === `${SITE}/phone?booth=${mine!.booth}`)
  host = new Device<HostView>(`host?key=${mine!.key}`, mine!.booth)
  await until('the screen to hear of the host', () => screen.host === HOST_HERE && host.view)
  assert.equal(files().length, 1)
  const [gone, here] = [new Device<PhoneView>(`phone?token=${token()}`, mine!.booth), new Device<PhoneView>(`phone?token=${token()}`, mine!.booth)]
  await until('two phones', () => /2 awake/.test(host.view!.now) && here.view)
  gone.answers = false
  const seen = here.lengths.length
  // Between two games the booth looks only once a minute, and sleeps in between. It forgets everything then, and still has to know who is gone.
  await until('the booth to have slept, woken up and looked', () => here.lengths.length > seen, 75_000)
  await sleep(500)
  assert.match(host.view!.now, /1 awake/)
  await press()
  await until('the opening', () => screen.view?.kind === 'opening')
  assert.equal((here.view as PhoneView | null)?.kind === 'rule' && (here.view as Extract<PhoneView, { kind: 'rule' }>).role, 'runner')
  assert.ok(screen.closed === null && host.closed === null && here.closed === null)
  console.log('A phone vanished while the booth slept. It isn’t taken for awake, START picks the other one, and nobody else lost their line')

  for (const device of [screen, host, here, gone]) device.close()
  signal('SIGKILL'); await sleep(500)
  await startServer(0.25)
  const left = [new Device<ScreenView>('screen', theirs!.booth), new Device<HostView>(`host?key=${theirs!.key}`, theirs!.booth), new Device<PhoneView>(`phone?token=${token()}`, theirs!.booth)]
  await until('the second booth', () => left.every((device) => device.view))
  const file = files().find((each) => rowsIn(each, 'person') === 1)!
  await until('the unused booth to end', () => left.every((device) => device.closed === BOOTH_OVER), 25_000)
  await sleep(500)
  const kept = spawnSync('sqlite3', [file, `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('part', 'person')`], { encoding: 'utf8' }).stdout.trim()
  assert.equal(kept, '')
  assert.equal(rowsIn(file, '_cf_ALARM'), 0)
  const later = new Device<ScreenView>('screen', theirs!.booth)
  await until('the old link to open an empty booth', () => later.view?.kind === 'title')
  console.log('A booth that nobody used closes every line, wipes what it saved and leaves no alarm. Its link opens an empty one')
}

const code = await main().then(online).then(() => 0, (error: unknown) => { console.error(error); return 1 })
signal('SIGKILL')
rmSync(saved, { recursive: true, force: true })
process.exit(code)
