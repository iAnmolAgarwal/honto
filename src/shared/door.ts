/**
 * The one door through which everything large comes: drawings, films, textures, sounds. What has come stays in memory, packed, so nothing is asked for twice, not even when a scene is made again and the network is gone.
 * The booth's big screen gets everything at once. The page for one player lets the door go through a list, group by group and a few files at a time (`inOrder`), and whoever asks for a file early waits until its turn has come.
 * So a request never tells anything about the game: no scene, no choice and no result can cause one, or change which comes next.
 */
interface File {
  readonly blob: Promise<Blob>
  readonly take: (blob: Blob) => void
  readonly miss: (why: unknown) => void
  state: 'waiting' | 'coming' | 'here' | 'lost'
  tries: number
  /** How many bytes of it have arrived. */
  came: number
  stop: AbortController | null
}
const files = new Map<string, File>()
/** `null`: everybody gets what they ask for at once. */
let list: readonly (readonly string[])[] | null = null
let held = false

/** So many shares of the line are given out at a time: two films, eight drawings or a dozen sounds. */
const SHARES = 12
const sharesOf = (url: string): number => (/\.(mp4|part)$/.test(url) ? 6 : /\.webp$/.test(url) ? 1.5 : 1)
/** A line that breaks for a moment. After that a file counts as lost. */
const TRIES = 6
const AGAIN_MS = 700

/** How long anything was on its way, and how much of it has arrived. */
const line = { bytes: 0, busy: 0, since: 0, coming: 0 }
function counts(change: 1 | -1): void {
  const now = performance.now()
  if (line.coming > 0) line.busy += now - line.since
  line.since = now
  line.coming += change
}
/** How many bytes this line has brought in a millisecond, or 0 while nobody knows. */
export function speed(): number {
  const busy = line.busy + (line.coming > 0 ? performance.now() - line.since : 0)
  return busy > 0 ? line.bytes / busy : 0
}

function file(url: string): File {
  const known = files.get(url)
  if (known) return known
  let take!: File['take'], miss!: File['miss']
  const blob = new Promise<Blob>((resolve, reject) => { take = resolve; miss = reject })
  blob.catch(() => { /* whoever waits for it hears of it */ })
  const made: File = { blob, take, miss, state: 'waiting', tries: 0, came: 0, stop: null }
  files.set(url, made)
  return made
}

async function get(url: string, it: File): Promise<void> {
  const stop = it.stop = new AbortController()
  it.state = 'coming'
  it.tries++
  counts(1)
  try {
    const answer = await fetch(url, { signal: stop.signal })
    if (!answer.ok) { it.tries = TRIES; throw new Error(`${url}: ${answer.status}`) }
    const parts: BlobPart[] = []
    for (const reader = answer.body!.getReader(); ;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      it.came += value.length
      line.bytes += value.length
    }
    const blob = new Blob(parts, { type: answer.headers.get('content-type') ?? '' })
    it.state = 'here'
    it.take(blob)
  } catch (why) {
    it.came = 0
    // Called off, because something else comes first now. That was no try.
    if (stop.signal.aborted) { it.tries--; it.state = 'waiting' }
    else if (list && it.tries < TRIES) { it.state = 'waiting'; it.stop = null; counts(-1); setTimeout(pass, AGAIN_MS * it.tries); return }
    else {
      it.state = 'lost'
      it.miss(why)
      if (!list) files.delete(url)
    }
  }
  it.stop = null
  counts(-1)
  pass()
}

/** Lets the front of the list through, and calls off what is on its way too early, after the order has changed. What comes next anyway may go on. The next group waits until this one is here, because files that come together share the line, and each takes longer. */
function pass(): void {
  if (!list) return
  const front = new Set<string>()
  const at = list.findIndex((group) => !over(group))
  const soon = new Set(list.slice(at, at + 2).flat())
  let shares = SHARES
  for (const url of list[at] ?? []) {
    if (over([url])) continue
    if (shares <= 0) break
    shares -= sharesOf(url)
    front.add(url)
  }
  for (const [url, it] of files) if (it.state === 'coming' && !soon.has(url)) it.stop?.abort()
  if (!held) for (const url of front) { const it = file(url); if (it.state === 'waiting') void get(url, it) }
}

/** The file, packed. It may have to wait for its turn. */
export function bytes(url: string): Promise<Blob> {
  const it = file(url)
  if (!list && it.state === 'waiting') void get(url, it)
  return it.blob
}

/** From now on the door goes through this list, whatever anybody asks for. A new list takes the place of the old one. */
export function inOrder(groups: readonly (readonly string[])[]): void {
  list = groups
  pass()
}
export const takesTurns = (): boolean => list !== null

/** From the choice to the hit nothing new is asked for. What is on its way still arrives. */
export function hold(still: boolean): void {
  held = still
  pass()
}

/** How many bytes of these have arrived, half-loaded ones included. */
export const arrived = (urls: readonly string[]): number => urls.reduce((sum, url) => sum + (files.get(url)?.came ?? 0), 0)
/** They have come or are on their way, so nothing about them has to be asked for any more. */
export const asked = (urls: readonly string[]): boolean => urls.every((url) => (files.get(url)?.state ?? 'waiting') !== 'waiting')
export const here = (urls: readonly string[]): boolean => urls.every((url) => files.get(url)?.state === 'here')
/** They have come, or never will. */
export const over = (urls: readonly string[]): boolean => urls.every((url) => ['here', 'lost'].includes(files.get(url)?.state ?? ''))
export const settled = (urls: readonly string[]): Promise<unknown> => Promise.allSettled(urls.map((url) => file(url).blob))
