/** Tells each view in time: some views have several parts, a pause stops the clock, and a newer view always wins. It draws nothing itself. */
import type { ScreenView } from '../game/contract'
import type { Pace } from '../game/state'
import { OPENING } from '../opening/cues'
import { FULL, tellingOf, timetable, type Language, type Telling, type Timetable } from '../shared/reveal'
import { beatOf, beforeResult, spinning, type Beat } from './beats'

type Reveal = Extract<ScreenView, { kind: 'reveal' }>

/** `at` is how long this view has been told, and `heardFor` how much of the beat's sound has already gone by. In milliseconds. `telling` and `filmAt` are how a reveal is told. */
export interface Now { readonly at: number; readonly heardFor: number; readonly telling: Telling; readonly filmAt: number }

export interface StoryOptions {
  readonly alone: boolean
  readonly pace: Pace
  readonly language: Language
  /** Whether this person asked for less motion. */
  readonly calm: () => boolean
  readonly draw: (beat: Beat, now: Now) => void
}

const SPIN_EVERY_MS = 110

export class Story {
  private readonly options: StoryOptions
  private timer: ReturnType<typeof setTimeout> | undefined
  private last = ''
  private key = ''
  private began = 0
  private stoppedAt: number | null = null
  private telling: Telling = FULL
  private times: Timetable | null = null

  constructor(options: StoryOptions) { this.options = options }

  /** `elapsed` is how long the server has been telling it. It counts for a page that has just opened, and for the big moment, which every screen tells at the same time. */
  show(view: ScreenView, elapsed = 0): void {
    const last = JSON.stringify(view)
    if (last === this.last) return
    const opened = this.last === ''
    this.last = last
    clearTimeout(this.timer)
    const now = Date.now()
    if (view.kind === 'paused') {
      this.stoppedAt ??= now
      this.draw(this.beat(view), 0, 0)
      return
    }

    // The server puts the board up by itself, before the giant has finished. So it waits, unless this page never saw the leap.
    const reveal = view.kind === 'reveal' ? view : view.kind === 'board' ? { kind: 'reveal', run: beforeResult(view.run), outcome: view.outcome } as const : null
    const revealKey = reveal && keyOf(reveal)
    const story = view.kind === 'reveal' || (reveal && revealKey === this.key) ? reveal : null
    const key = story ? keyOf(story) : last
    if (key !== this.key) { this.key = key; this.began = now - (story || opened ? elapsed : 0) }
    else if (this.stoppedAt !== null) this.began += now - this.stoppedAt
    this.stoppedAt = null

    this.times = null
    if (story) {
      const { mark } = story.outcome
      this.telling = tellingOf(story.run.marks, mark)
      this.times = timetable(this.telling, mark, this.options.alone, this.options.language)
      this.reveal(story, view, this.times)
    } else if (view.kind === 'picking' && view.spin.length > 0 && !this.options.calm()) this.spin(this.beat(view), view.spin)
    else if (view.kind === 'opening') this.open(view)
    else this.draw(this.beat(view), this.at(), this.at())
  }

  /** How many milliseconds are left of the reveal that is being told. */
  left(): number { return this.times ? Math.max(0, this.times.over - this.at()) : 0 }

  private at(): number { return Date.now() - this.began }
  private beat(view: ScreenView): Beat { return beatOf(view, { alone: this.options.alone, part: 'ready' }) }

  private draw(beat: Beat, at: number, heardFor: number): void {
    this.options.draw(beat, { at, heardFor, telling: this.telling, filmAt: this.times?.filmAt ?? 0 })
  }

  /** Nothing lies over the film. The runner's name comes when the last picture stands. */
  private open(view: ScreenView): void {
    const at = this.at()
    const film = at < OPENING.ends
    this.draw(beatOf(view, { alone: this.options.alone, part: film ? 'ready' : 'told' }), at, at)
    if (film) this.timer = setTimeout(() => this.open(view), OPENING.ends - at)
  }

  private reveal(story: Reveal, view: ScreenView, { parts, over }: Timetable): void {
    const at = this.at()
    const { alone } = this.options
    if (view.kind === 'board' && at >= over) { this.draw(this.beat(view), at, at - over); return }
    const i = parts.findLastIndex(([, from]) => from <= at)
    const [part, from] = parts[Math.max(0, i)]!
    // The leap's sounds start with `ready`.
    this.draw(beatOf(story, { alone, part }), at, part === 'leap' ? at : at - from)
    const next = parts[i + 1]?.[1] ?? (view.kind === 'board' ? over : null)
    if (next !== null) this.timer = setTimeout(() => { if (this.times) this.reveal(story, view, this.times) }, next - at)
  }

  private spin(beat: Beat, names: readonly string[]): void {
    const at = this.at()
    const stops = this.options.pace.spinning - 700
    if (at >= stops) { this.draw(beat, at, at - stops); return }
    this.draw(spinning(beat, names[Math.floor(at / SPIN_EVERY_MS) % names.length]!), at, at)
    this.timer = setTimeout(() => this.spin(beat, names), Math.min(stops - at, SPIN_EVERY_MS))
  }
}

/** The same leap, whether it comes with the reveal or with the board after it. */
const keyOf = ({ run, outcome }: Reveal): string => JSON.stringify([run.runner.name, run.round, outcome])
