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

/** What all scenes have learned about this screen: its beat if that is slower than usual, and when somebody last looked. */
const screen = { beat: 0, asked: -Infinity, quick: 0 }
export const forgetTheScreen = (): void => { screen.beat = 0; screen.asked = -Infinity; screen.quick = 0 }

/** `skip`: draw nothing this time. `resize`: the size has changed, then draw. `still`: it is hopeless, show the still. */
export type Step = 'draw' | 'skip' | 'resize' | 'still'

export class Pace {
  private last = 0
  private late = 0
  private interval = 0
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
    if (this.pause) return this.look(time, passed)
    // The page has moved to a faster screen.
    screen.quick = screen.beat && passed && passed < screen.beat * .8 ? screen.quick + 1 : 0
    if (screen.quick > 10) screen.beat = 0
    const isLate = passed > (this.level === SMALLEST ? Math.max(BROKEN, screen.beat * SLACK) : Math.max(LATE, screen.beat * SLACK))
    this.late = Math.max(0, this.late + (isLate ? 2 : -1))
    this.smooth = isLate ? 0 : this.smooth + passed
    if (isLate) this.interval = passed
    if (this.level === SMALLEST) return this.late >= 24 ? 'still' : 'draw'
    if (this.late < 8) return 'draw'
    if (time - screen.asked < ASK_AGAIN) return this.smaller(time)
    screen.asked = time
    this.pause = []
    return 'skip'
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

  private look(time: number, passed: number): Step {
    this.pause!.push(passed)
    if (this.pause!.length < PAUSE) return 'skip'
    const beat = Math.min(...this.pause!.slice(BUSY))
    this.pause = null
    this.late = 0
    screen.beat = beat > LATE ? beat : 0
    return screen.beat * SLACK >= this.interval ? 'draw' : this.smaller(time)
  }

  private smaller(time: number): Step {
    if (time - this.rose < 10) this.failures++
    this.level++
    this.late = 0
    this.smooth = 0
    return 'resize'
  }
}
