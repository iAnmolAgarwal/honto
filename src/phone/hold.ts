import type { PhoneView } from '../game/contract'
import { BOOTH_PACE } from '../game/state'
import { toldAt, VERDICT_LANGUAGE } from '../shared/reveal'

/** How long before the big screen has told it the server sends the result. A hall full of phones must not answer before the giant does. */
const EARLY_MS = Math.max(0, toldAt(VERDICT_LANGUAGE) - BOOTH_PACE.leap)

const tells = (view: PhoneView): boolean => view.kind === 'round-result' || view.kind === 'rank'

/** Passes every view on at once, except a result that would give the big screen's verdict away. */
export class Hold {
  private readonly show: (view: PhoneView) => void
  private readonly early: number
  private before: PhoneView | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  /** When the result may be shown, and how much was left when a pause came. */
  private until = 0
  private left = 0

  constructor(show: (view: PhoneView) => void, early = EARLY_MS) { this.show = show; this.early = early }

  take(view: PhoneView): void {
    clearTimeout(this.timer)
    const { before } = this
    const now = Date.now()
    this.before = view
    if (view.kind === 'paused') this.left = before?.kind === 'paused' ? this.left : Math.max(0, this.until - now)
    else if (!tells(view)) this.until = 0
    else if (before?.kind === 'paused') this.until = now + this.left
    // A phone that opens when the result is already out has no leap to wait for.
    else if (before && !tells(before)) this.until = now + this.early
    if (tells(view) && this.until > now) this.timer = setTimeout(() => this.show(view), this.until - now)
    else this.show(view)
  }
}
