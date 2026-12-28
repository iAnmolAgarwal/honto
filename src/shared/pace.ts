/** Keeps a moving scene smooth on a slow computer, and leaves it sharp on a slow screen.
 *
 * Pictures that come late have two possible reasons. Either the computer can't draw them in time: then a smaller picture helps.
 * Or the screen itself shows only 30 or 25 a second, as many televisions do: then a smaller picture is only blurred.
 * To find out which, the scene draws nothing for a moment. If the pictures still come at the same beat, it is the screen. */

/** Four sizes: 1920, 1600, 1280 and 960 wide. */
export const SMALLEST = 3
/** Later than this is late, on a screen with 60 pictures a second. In seconds, like everything here. */
const LATE = .021
/** At the smallest size, fewer than 17 pictures a second look worse than a still. */
const BROKEN = 1 / 17
/** How much later than the screen's own beat counts as late. */
const SLACK = 1.26
/** So many beats without drawing, and the first ones don't count: the computer is still busy with what it had to do before. */
const PAUSE = 7, BUSY = 2
const ASK_AGAIN = 20, SMOOTH = 2, TRY_AGAIN = 60
/** A gap this long is a hidden page or a closed lid. It says nothing about speed. */
const AWAY = 1

/** What all scenes have learned about this screen: its beat if that is slower than usual, and when somebody last looked. */
const screen = { beat: 0, asked: -Infinity, quick: 0, answers: 0 }
export const forgetTheScreen = (): void => { Object.assign(screen, { beat: 0, asked: -Infinity, quick: 0, answers: 0 }) }

/** `skip`: draw nothing this time. `resize`: the size has changed, then draw. `still`: it is hopeless, show the still. */
export type Step = 'draw' | 'skip' | 'resize' | 'still'

export class Pace {
  private last = 0
  private late = 0
  private pause: number[] | null = null
  private smooth = 0
  private rose = -Infinity
  private failures = 0

  /** 0 is the full size, `SMALLEST` the smallest. */
  constructor(public level = 0) {}

  /** Once for every picture, with the time that `requestAnimationFrame` gives. */
  step(now: number): Step {
    const time = now / 1000
    const passed = this.last ? time - this.last : 0
    this.last = time
    if (passed > AWAY) return this.pause ? 'skip' : 'draw'
    if (this.pause) return this.look(passed)
    // The page has moved to a faster screen.
    screen.quick = screen.beat && passed && passed < screen.beat * .8 ? screen.quick + 1 : 0
    if (screen.quick > 10) screen.beat = screen.quick = screen.answers = 0
    const allowed = Math.max(LATE, screen.beat * SLACK)
    this.smooth = passed > allowed ? 0 : this.smooth + passed
    const isLate = passed > (this.level === SMALLEST ? Math.max(BROKEN, allowed) : allowed)
    this.late = Math.max(0, this.late + (isLate ? 2 : -1))
    if (this.level === SMALLEST) return this.late >= 24 ? 'still' : 'draw'
    // A busy moment can look like a slow screen. So the first answer is checked once more, in a quiet one.
    if (screen.answers === 1 && this.smooth > SMOOTH && time - screen.asked > ASK_AGAIN) return this.ask(time)
    if (this.late < 8) return 'draw'
    return time - screen.asked < ASK_AGAIN ? this.smaller(time) : this.ask(time)
  }

  /** The scene comes onto the screen. After a smooth while it tries the next larger size, where nobody sees the change. True if the size is new. */
  begin(now: number): boolean {
    this.last = this.late = 0
    this.pause = null
    const time = now / 1000
    const enough = this.smooth >= SMOOTH
    this.smooth = 0
    if (!this.level || !enough || time - this.rose < TRY_AGAIN * this.failures) return false
    this.level--
    this.rose = time
    return true
  }

  private ask(time: number): Step {
    screen.asked = time
    this.pause = []
    return 'skip'
  }

  /** Now it knows the screen's beat. If pictures still come later than that, the next few late ones make it draw smaller. One busy moment doesn't. */
  private look(passed: number): Step {
    this.pause!.push(passed)
    if (this.pause!.length < PAUSE) return 'skip'
    const beat = Math.min(...this.pause!.slice(BUSY))
    this.pause = null
    this.late = 0
    screen.beat = beat > LATE ? beat : 0
    screen.answers = screen.beat ? screen.answers + 1 : 0
    return 'draw'
  }

  private smaller(time: number): Step {
    // It has tried the larger size, and it was too much. Every time that happens, it waits longer before the next try.
    if (time - this.rose < 300) this.failures++
    this.level++
    this.late = 0
    this.smooth = 0
    return 'resize'
  }
}
