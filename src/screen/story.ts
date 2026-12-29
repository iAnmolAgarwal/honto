/** Tells each view in time: some views have several parts, a pause stops the clock, and a newer view always wins. It draws nothing itself. */
import type { ScreenView } from '../game/contract'
import type { Pace } from '../game/state'
import { OPENING } from '../opening/cues'
import { FULL, tellingOf, timetable, type Language, type Telling, type Timetable } from '../shared/reveal'
import { LAST_SECONDS } from '../shared/words'
import { beatOf, beforeResult, NO_ANSWER_MS, spinning, type Beat } from './beats'

type Reveal = Extract<ScreenView, { kind: 'reveal' }>
type Waiting = Extract<ScreenView, { kind: 'called' | 'secret' }>

/** `at` is how long this view has been told, and `heardFor` how much of the beat's sound has already gone by. In milliseconds. `telling`, `filmAt` and `endingAt` are how a reveal is told. */
export interface Now { readonly at: number; readonly heardFor: number; readonly telling: Telling; readonly filmAt: number; readonly endingAt: number }

export interface StoryOptions {
  readonly alone: boolean
  readonly pace: Pace
  readonly language: Language
  /** Whether this person asked for less motion. */
  readonly calm: () => boolean
  /** Whether all the films are here. Asked once a round, before the leap, so nobody can tell from the answer how it goes. */
  readonly films: () => boolean
  /** Whether this world has films at all. Nobody waits for films that will never come. */
  readonly filmed: boolean
  readonly draw: (beat: Beat, now: Now) => void
}

const SPIN_EVERY_MS = 110
/** How long a page that opens in the middle of the big moment waits for its films. After a reload they come from this computer's own cache. */
export const FILMS_WAIT_MS = 1500
const LOOK_AGAIN_MS = 50

export class Story {
  private readonly options: StoryOptions
  private timer: ReturnType<typeof setTimeout> | undefined
  private last = ''
  private key = ''
  private began = 0
  private stoppedAt: number | null = null
  private telling: Telling = FULL
  private times: Timetable | null = null
  private films = false
  /** What a page that has just opened is told, once its films are here. */
  private held: { readonly view: ScreenView; readonly began: number } | null = null
  private patience = 0
  /** Tells the reveal that is up once more, from where it is. */
  private again: (() => void) | null = null

  constructor(options: StoryOptions) { this.options = options }

  /** `elapsed` is how long the server has been telling it. It counts for a page that has just opened, for the big moment, which every screen tells at the same time, and for the picked person's minute. */
  show(view: ScreenView, elapsed = 0): void {
    const big = view.kind === 'reveal' || view.kind === 'board'
    if (this.last === '' && big && this.options.filmed && !this.options.films()) {
      if (!this.held) { this.patience = Date.now() + FILMS_WAIT_MS; this.timer = setTimeout(() => this.look(), LOOK_AGAIN_MS) }
      this.held = { view, began: Date.now() - elapsed }
      return
    }
    this.held = null
    this.tell(view, elapsed)
  }

  private look(): void {
    if (!this.held) return
    if (!this.options.films() && Date.now() < this.patience) { this.timer = setTimeout(() => this.look(), LOOK_AGAIN_MS); return }
    const { view, began } = this.held
    this.held = null
    this.tell(view, Date.now() - began)
  }

  private tell(view: ScreenView, elapsed: number): void {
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
    if (key !== this.key) { this.key = key; this.began = now - (story || opened || 'limit' in view ? elapsed : 0); this.films = this.options.films() }
    else if (this.stoppedAt !== null) this.began += now - this.stoppedAt
    this.stoppedAt = null

    this.times = null
    this.again = null
    if (story) {
      const { mark } = story.outcome
      this.telling = tellingOf(story.run.marks, mark)
      this.times = timetable(this.telling, mark, this.options.alone, this.options.language)
      const { times } = this
      this.again = () => this.reveal(story, view, times)
      this.again()
    } else if (view.kind === 'picking' && view.spin.length > 0 && !this.options.calm()) this.spin(this.beat(view), view.spin)
    else if (view.kind === 'opening') this.open(view)
    else if (view.kind === 'called' || view.kind === 'secret') this.wait(view)
    else this.draw(this.beat(view), this.at(), this.at())
  }

  /** A film wouldn't play. The drawings tell the rest of this round. */
  withoutFilms(): void {
    if (!this.films || !this.again || this.stoppedAt !== null) return
    this.films = false
    clearTimeout(this.timer)
    this.again()
  }

  /** How many milliseconds are left of the reveal that is being told. */
  left(): number { return this.times ? Math.max(0, this.times.over - this.at()) : 0 }

  private at(): number { return Date.now() - this.began }
  private beat(view: ScreenView): Beat { return beatOf(view, { alone: this.options.alone, part: 'ready', films: this.films }) }

  /** A board whose leap this page never saw has films that ended long ago. */
  private draw(beat: Beat, at: number, heardFor: number): void {
    this.options.draw(beat, { at, heardFor, telling: this.telling, filmAt: this.times?.filmAt ?? -Infinity, endingAt: this.times?.endingAt ?? -Infinity })
  }

  /** Nothing lies over the film. The runner's name comes when the last picture stands. */
  private open(view: ScreenView): void {
    const at = this.at()
    const film = at < OPENING.ends
    this.draw(beatOf(view, { alone: this.options.alone, part: film ? 'ready' : 'told', films: false }), at, at)
    if (film) this.timer = setTimeout(() => this.open(view), OPENING.ends - at)
  }

  /** Everybody waits for the picked person, so the words change with the time. A spirit has no limit. */
  private wait(view: Waiting): void {
    const at = this.at()
    this.draw(beatOf(view, { alone: this.options.alone, part: 'ready', films: this.films, waited: at }), at, at)
    if (view.limit === null || at >= view.limit) return
    const left = view.limit - at
    const counting = left - LAST_SECONDS * 1000
    const next = [NO_ANSWER_MS - at, counting > 0 ? counting : left % 1000 || 1000].filter((ms) => ms > 0)
    this.timer = setTimeout(() => this.wait(view), Math.min(...next))
  }

  private reveal(story: Reveal, view: ScreenView, { parts, over }: Timetable): void {
    const at = this.at()
    const { alone } = this.options
    if (view.kind === 'board' && at >= over) { this.draw(this.beat(view), at, at - over); return }
    const i = parts.findLastIndex(([, from]) => from <= at)
    const [part, from] = parts[Math.max(0, i)]!
    // The leap's sounds start with `ready`.
    this.draw(beatOf(story, { alone, part, films: this.films }), at, part === 'leap' ? at : at - from)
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
