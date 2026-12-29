import type { Guess, HelpAction, HostView, PhoneMessage, PhoneView, ScreenView, Side } from '../src/game/contract'
import { newBooth, nextTimer, step } from '../src/game/machine'
import { FULL, timetable } from '../src/shared/reveal'
import { type Command, type State } from '../src/game/state'
import { hostView, leaderboardView, phoneView, screenView } from '../src/game/views'

/** The same seed always plays the same game, so a failure can be replayed. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A booth with people in it, driven only by what devices send and read only through what they see. */
export class Booth {
  now = 1_000_000
  state: State
  readonly random: () => number

  constructor(people: readonly string[], seed = 1) {
    this.random = seeded(seed)
    this.state = newBooth(this.now)
    for (const id of people) this.send({ kind: 'connect', id })
    this.wait(1000)
  }

  send(command: Command): void { this.state = step(this.state, command, this.now, this.random) }

  /** Lets time pass, waking at every deadline like the server's alarm does. */
  wait(ms: number): void {
    const end = this.now + ms
    for (;;) {
      const next = nextTimer(this.state)
      if (next === null || next > end) break
      this.now = Math.max(this.now, next)
      this.send({ kind: 'tick' })
    }
    this.now = end
  }

  tap(id: string, message: PhoneMessage, version = this.state.version): void { this.send({ kind: 'phone', id, tap: { version, message } }) }
  press(kind: 'next' | 'pause' | 'resume' = 'next', version = this.state.version): void { this.send({ kind: 'host', tap: { version, message: { kind } } }) }
  help(action: HelpAction, version = this.state.version): void { this.send({ kind: 'host', tap: { version, message: { kind: 'help', action } } }) }

  phone(id: string): PhoneView { return phoneView(this.state, id)! }
  get screen(): ScreenView { return screenView(this.state, 'join') }
  get host(): HostView { return hostView(this.state, this.now) }
  get leaderboard() { return leaderboardView(this.state, 'join') }
  get ids(): string[] { return Object.keys(this.state.people) }
  who(kind: PhoneView['kind']): string | undefined { return this.ids.find((id) => this.phone(id).kind === kind) }

  /** From the lobby to the first pick, with this person running. */
  start(runner: string): void {
    this.tap(runner, { kind: 'volunteer', want: true })
    this.press()
    this.wait(1000)
    this.press()
    this.wait(1000)
    this.press()
  }

  /** Waits for a person to be picked and shown the secret. */
  untilSecret(): { id: string; safe: Side } {
    for (let i = 0; i < 100; i++) {
      this.wait(1000)
      const called = this.who('picked')
      if (called) this.tap(called, { kind: 'accept-pick' })
      const id = this.who('secret')
      const view = id && this.phone(id)
      if (view && view.kind === 'secret') { this.wait(1000); return { id: id!, safe: view.safe } }
      if (this.screen.kind === 'faceoff') this.finishRound('left')
    }
    throw new Error('nobody was shown the secret')
  }

  untilFaceoff(): void {
    for (let i = 0; i < 100 && this.screen.kind !== 'faceoff'; i++) {
      this.wait(1000)
      const called = this.who('picked')
      if (called) this.tap(called, { kind: 'accept-pick' })
      const reader = this.who('secret')
      if (reader) { this.wait(1000); this.tap(reader, { kind: 'say', side: 'left' }) }
    }
    if (this.screen.kind !== 'faceoff') throw new Error(`stuck at ${this.screen.kind}`)
    this.wait(1000)
  }

  finishRound(side: Side): void {
    this.wait(1000)
    this.tap(this.who('choose')!, { kind: 'choose', side })
    this.press()
    this.wait(timetable(FULL, 'fell', false).over + 1000)
  }

  /** Plays the rest of the current round so that it ends the way the test wants, then presses NEXT. */
  playRound(end: 'safe' | 'fell'): void {
    this.untilFaceoff()
    const { stage } = this.state
    if (stage.kind !== 'faceoff') throw new Error('not in a face-off')
    const { safe } = stage.speech
    this.finishRound(end === 'safe' ? safe : safe === 'left' ? 'right' : 'left')
    this.press()
  }

  guess(id: string, guess: Guess): void { this.tap(id, { kind: 'guess', guess }) }
}

export const names = (n: number): string[] => Array.from({ length: n }, (_, i) => `p${i}`)
