/**
 * The next scenes get ready while the opening plays. When one of them is drawn for the first time, the graphics chip is busy for up to 50 ms, and three pictures of the opening come late.
 * Nobody sees that while hardly anything moves: before the eye opens, in the hush before the giant rises, and while the title is painted on black. From the last picture on it doesn't matter.
 */
const STILL = [[0.25, 1.45], [8.95, 9.6], [12, 13.6], [14.4, Infinity]] as const
const LOOK_MS = 30

/** How many seconds of the opening have been shown, or `null` while it isn't on. */
let shown: () => number | null = () => null
export const follow = (clock: () => number | null): void => { shown = clock }

/** Settles in the next moment in which nobody would notice. */
export async function quiet(): Promise<void> {
  for (;;) {
    const at = shown()
    if (at === null || STILL.some(([from, to]) => at >= from && at <= to)) return
    await new Promise((resolve) => { setTimeout(resolve, LOOK_MS) })
  }
}
