import { expect, it } from 'vitest'
import type { HelpAction, PhoneMessage, Side } from '../src/game/contract'
import type { State } from '../src/game/state'
import { hostView, leaderboardView, phoneView, screenView } from '../src/game/views'
import { Booth, names } from './booth'

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left')

/** The same moment with everything hidden turned round: the safe tower, the runner's choice and every guess. */
function mirrored(state: State): State | null {
  const { stage } = state
  if (stage.kind === 'secret') return { ...state, stage: { ...stage, safe: other(stage.safe) } }
  if (stage.kind !== 'faceoff') return null
  return {
    ...state,
    stage: {
      ...stage,
      speech: { ...stage.speech, safe: other(stage.speech.safe) },
      choice: stage.choice && { ...stage.choice, side: other(stage.choice.side) },
      guesses: Object.fromEntries(Object.entries(stage.guesses).map(([id, guess]) => [id, guess === 'truth' ? 'lie' : 'truth'])),
    },
  }
}

let viewsChecked = 0
/** If a view would look different with the hidden things turned round, it gives something away. Its owner's own taps are left out. */
function expectNoLeak(state: State, now: number): void {
  const twin = mirrored(state)
  if (!twin) return
  const same = (what: string, a: unknown, b: unknown) => {
    viewsChecked++
    if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what} gives the secret away: ${JSON.stringify(a)}`)
  }
  same('the big screen', screenView(state, ''), screenView(twin, ''))
  same('the leaderboard', leaderboardView(state, ''), leaderboardView(twin, ''))
  same('the host', hostView(state, now), hostView(twin, now))
  for (const id of Object.keys(state.people)) {
    if (state.stage.kind === 'secret' && state.stage.who === id) continue
    const strip = (s: State) => { const view = phoneView(s, id); return view && 'yours' in view ? { ...view, yours: view.yours !== null } : view }
    same(`a phone (${phoneView(state, id)?.kind})`, strip(state), strip(twin))
  }
}

const TAPS: readonly PhoneMessage[] = [
  { kind: 'accept-pick' }, { kind: 'pass-pick' }, { kind: 'say', side: 'left' }, { kind: 'say', side: 'right' }, { kind: 'guess', guess: 'lie' },
  { kind: 'accept-run' }, { kind: 'pass-run' }, { kind: 'volunteer', want: true }, { kind: 'here' },
]

interface Tally { finished: number; wins: number; events: number; drops: number; reloads: number; passes: number; timeouts: number; pauses: number; cutShort: number }
const nothing = (): Tally => ({ finished: 0, wins: 0, events: 0, drops: 0, reloads: 0, passes: 0, timeouts: 0, pauses: 0, cutShort: 0 })

/** Random people and a careless host, until `games` runs have been finished. `mess` is how often things go wrong. With `afterGame` it measures instead: a fixed crowd and no leak checks. */
function chaos(booth: Booth, games: number, mess: number, tally: Tally, afterGame?: () => void): void {
  const check = () => { if (!afterGame) expectNoLeak(booth.state, booth.now) }
  const { random } = booth
  const chance = (p: number) => random() < p
  const side = (): Side => (chance(0.5) ? 'left' : 'right')
  let quiet = 0
  let runs = booth.leaderboard.runs
  const target = tally.finished + games
  let newcomer = 0

  while (tally.finished < target) {
    if (++quiet > 20_000) throw new Error(`stuck: ${JSON.stringify(booth.host)} ${JSON.stringify(booth.state.stage)}`)
    tally.events++
    const before = booth.state.stage.kind
    booth.wait(random() * (chance(0.02) ? 70_000 : 2500))
    // Nobody tapped anything while waiting, so a secret that is over ran out, or its person went away.
    if (before === 'secret' && booth.state.stage.kind !== 'secret') tally.timeouts++
    check()

    for (const id of booth.ids) {
      const away = booth.state.people[id]!.away
      if (away) {
        if (chance(0.25)) { booth.send({ kind: 'connect', id }); tally.reloads++ }
        continue
      }
      if (chance(mess * 0.03)) { booth.send({ kind: 'lost', id, since: booth.now }); tally.drops++; continue }
      if (chance(mess * 0.02)) { booth.tap(id, { kind: 'hidden' }); tally.drops++; continue }
      if (chance(mess * 0.05)) booth.tap(id, TAPS[Math.floor(random() * TAPS.length)]!, booth.state.version - Math.floor(random() * 6))
      const view = booth.phone(id)
      switch (view.kind) {
        case 'lobby': if (chance(0.1)) booth.tap(id, { kind: 'volunteer', want: chance(0.7) }); break
        case 'picked':
          if (chance(mess * 0.1)) { booth.tap(id, { kind: 'pass-pick' }); tally.passes++ } else if (chance(0.6)) booth.tap(id, { kind: 'accept-pick' })
          break
        case 'secret':
          if (chance(mess * 0.05)) { booth.tap(id, { kind: 'pass-pick' }); tally.passes++ } else if (chance(0.5)) booth.tap(id, { kind: 'say', side: side() })
          break
        case 'guess': if (chance(0.4)) { booth.tap(id, { kind: 'guess', guess: chance(0.5) ? 'truth' : 'lie' }); check() } break
        case 'choose': if (view.yours === null && chance(0.5)) { booth.tap(id, { kind: 'choose', side: side() }); check() } break
        case 'offer': if (chance(0.5)) booth.tap(id, { kind: chance(0.7) ? 'accept-run' : 'pass-run' }); break
      }
    }

    const { button, help } = booth.host
    if (button.command && chance(0.6)) booth.press(button.command)
    if (chance(mess * 0.03)) booth.press()
    if (chance(mess * 0.01)) { booth.press('pause'); tally.pauses++ }
    if (chance(mess * 0.004)) { const action = help[Math.floor(random() * help.length)] as HelpAction; if (action !== 'reset-booth') { if (action === 'hand-over') tally.cutShort++; booth.help(action) } }
    if (help.includes('ask-next-guesser') && chance(0.05)) booth.help('ask-next-guesser')
    if (!afterGame && chance(mess * 0.01) && booth.ids.length < 60) booth.send({ kind: 'connect', id: `new${newcomer++}` })
    check()

    const board = booth.leaderboard
    if (board.runs > runs) {
      if (board.runs !== runs + 1) throw new Error('one run was counted twice')
      if (board.live) throw new Error('the leaderboard still shows a finished run as live')
      tally.finished++
      if (booth.state.today.at(-1)!.survived >= 9) tally.wins++
      quiet = 0
      afterGame?.()
    }
    runs = board.runs
  }
}

it('plays 2,100 messy games without getting stuck, giving a secret away or favouring a careless runner', () => {
  const tally = nothing()
  for (let booth = 0; booth < 350; booth++) chaos(new Booth(names(1 + (booth * 7) % 24), booth), 6, booth % 5 === 0 ? 1 : 0.3, tally)
  const rate = tally.wins / tally.finished
  const exact = 11 / 1024
  const spread = Math.sqrt((exact * (1 - exact)) / tally.finished)
  console.log(JSON.stringify(tally), `views checked: ${viewsChecked}`, `careless runner won ${(rate * 100).toFixed(2)}% (exact ${(exact * 100).toFixed(2)}%, one standard error ${(spread * 100).toFixed(2)})`)
  expect(tally.finished).toBeGreaterThanOrEqual(2000)
  expect(Math.abs(rate - exact)).toBeLessThan(4 * spread)
}, 180_000)

it('stays small and quick through 250 games in one booth without a restart', () => {
  const booth = new Booth(names(60), 9)
  const kb: number[] = []
  const micros: number[] = []
  let started = performance.now()
  let events = 0
  const tally = nothing()
  chaos(booth, 250, 0.5, tally, () => {
    kb.push(JSON.stringify(booth.state).length / 1024)
    micros.push(((performance.now() - started) * 1000) / (tally.events - events))
    events = tally.events
    started = performance.now()
  })
  const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!
  const report = (list: number[]) => `${middle(list.slice(0, 50)).toFixed(1)} -> ${middle(list.slice(-50)).toFixed(1)}`
  const withoutToday = JSON.stringify({ ...booth.state, today: [] }).length / 1024
  console.log(`250 games in one booth, first 50 -> last 50: saved state ${report(kb)} KB (${withoutToday.toFixed(1)} KB of it is not today's list), one simulated moment ${report(micros)} microseconds, ${booth.ids.length} people`)
  expect(booth.leaderboard.runs).toBe(250)
  expect(middle(kb.slice(-50)) - withoutToday).toBeLessThan(30)
}, 180_000)

it('finishes a game even if nobody but the runner and the host ever touches anything', () => {
  const booth = new Booth(names(30))
  booth.start('p0')
  for (let i = 0; i < 5000 && booth.screen.kind !== 'ending'; i++) {
    booth.wait(1000)
    if (booth.phone('p0').kind === 'choose') booth.tap('p0', { kind: 'choose', side: 'left' })
    if (booth.host.button.command) booth.press(booth.host.button.command)
  }
  expect(booth.screen).toMatchObject({ kind: 'ending' })
})
