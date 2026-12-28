/** Tells each view in time: some views have several parts, a pause stops the clock, and a newer view always wins. It draws nothing itself. */
import type { ScreenView } from '../game/contract'
import type { Pace } from '../game/state'
import { AFTER_TOLD_MS, partsIn, toldAt, type Language } from '../shared/reveal'
import { beatOf, beforeResult, spinning, type Beat } from './beats'

type Reveal = Extract<ScreenView, { kind: 'reveal' }>

/** `at` is how long this view has been told, and `heardFor` how much of the beat's sound has already gone by. In milliseconds. */
export interface Now { readonly at: number; readonly heardFor: number }

export interface StoryOptions {
  readonly alone: boolean
  readonly pace: Pace
  readonly language: Language
  /** Whether this person asked for less motion. */
  readonly calm: () => boolean
  readonly draw: (beat: Beat, now: Now) => void
}

const SPIN_EVERY_MS = 110
/** The giant's words on a second fall are longer than the solo page's screen for it. */
const COMEBACK_MS = { 'comeback': 5600, 'no-more-falls': 3800 } as const

export class Story {
  private readonly options: StoryOptions
  private timer: ReturnType<typeof setTimeout> | undefined
  private last = ''
  private key = ''
  private began = 0
  private stoppedAt: number | null = null
  /** How long the current view needs to be told, or 0. */
  private length = 0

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
      this.options.draw(this.beat(view), { at: 0, heardFor: 0 })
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

    this.length = 0
    if (story) {
      this.length = toldAt(this.options.language) + AFTER_TOLD_MS[story.outcome.mark]
      this.reveal(story, view)
    } else if (view.kind === 'picking' && view.spin.length > 0 && !this.options.calm()) this.spin(this.beat(view), view.spin)
    else {
      const beat = this.beat(view)
      if (beat.moment === 'comeback' || beat.moment === 'no-more-falls') this.length = COMEBACK_MS[beat.moment]
      this.options.draw(beat, { at: this.at(), heardFor: this.at() })
    }
  }

  /** How many milliseconds are left of what is being told. */
  left(): number { return Math.max(0, this.length - this.at()) }

  private at(): number { return Date.now() - this.began }
  private beat(view: ScreenView): Beat { return beatOf(view, { alone: this.options.alone, part: 'ready' }) }

  private reveal(story: Reveal, view: ScreenView): void {
    const at = this.at()
    const { alone, language, draw } = this.options
    if (view.kind === 'board' && at >= this.length) { draw(this.beat(view), { at, heardFor: at - this.length }); return }
    const parts = partsIn(language)
    const i = parts.findLastIndex(([, from]) => from <= at)
    const [part, from] = parts[Math.max(0, i)]!
    // The leap's sounds start with `ready`.
    draw(beatOf(story, { alone, part }), { at, heardFor: part === 'leap' ? at : at - from })
    const next = parts[i + 1]?.[1] ?? (view.kind === 'board' ? this.length : null)
    if (next !== null) this.timer = setTimeout(() => this.reveal(story, view), next - at)
  }

  private spin(beat: Beat, names: readonly string[]): void {
    const at = this.at()
    const stops = this.options.pace.spinning - 700
    if (at >= stops) { this.options.draw(beat, { at, heardFor: at - stops }); return }
    this.options.draw(spinning(beat, names[Math.floor(at / SPIN_EVERY_MS) % names.length]!), { at, heardFor: at })
    this.timer = setTimeout(() => this.spin(beat, names), Math.min(stops - at, SPIN_EVERY_MS))
  }
}

/** The same leap, whether it comes with the reveal or with the board after it. */
const keyOf = ({ run, outcome }: Reveal): string => JSON.stringify([run.runner.name, run.round, outcome])
