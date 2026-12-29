/** The page's side of the sound: loads everything, waits for the first click, and mutes. What is heard when is in plans.ts. */
import { preference } from './preferences'
import { bytes } from './door'
import { el } from './dom'
import { CLIPS, EXTRAS, planOf, SONG_URL, soundUrl, type Clip, type Extra, type Listener, type Moment } from './plans'
import { Player, safety, TICK_MS } from './player'
import { VERDICT_LANGUAGE, type Language } from './reveal'

export type { Extra, Moment } from './plans'

declare const __HAS_SONG__: boolean
const KEY = 'honto-muted'

let frozenAt: number | null = null
let continuing = false
let muted = readMuted()
let hidden = false
let ctx: AudioContext | null = null
let master: GainNode | null = null
let player: Player | null = null
let song: AudioBuffer | null = null
let changed: () => void = () => {}
const clips = new Map<Clip, AudioBuffer>()
/** The moment that is on, and when it began, so sound that is turned on late joins in at the right place. */
let current: { readonly moment: Moment; readonly listener: Listener; readonly since: number } | null = null

/** For trying the other two out: add ?verdict=B or ?verdict=C to the address. */
export function language(): Language {
  const asked = new URLSearchParams(location.search).get('verdict')
  return asked === 'A' || asked === 'B' || asked === 'C' ? asked : VERDICT_LANGUAGE
}

/** Asks for every sound at the start, so which file is fetched when can't tell anybody anything. On the page for one player they come in turns, and those that are never heard there don't come. */
export async function loadSounds(options: { readonly onChange?: () => void; readonly quietWhenHidden?: boolean } = {}): Promise<void> {
  changed = options.onChange ?? changed
  for (const event of ['pointerup', 'click', 'keydown'] as const) addEventListener(event, unlock, { capture: true })
  if (options.quietWhenHidden) document.addEventListener('visibilitychange', () => { hidden = document.hidden; setVolume() })
  // Decoding needs no click. An AudioContext made before the first click would only be refused.
  const decoder = new OfflineAudioContext(2, 1, 48_000)
  const get = async (url: string): Promise<AudioBuffer | null> => {
    try {
      return await decoder.decodeAudioData(await (await bytes(url)).arrayBuffer())
    } catch { return null }
  }
  await Promise.all([
    ...(Object.keys(CLIPS) as Clip[]).map(async (clip) => { const buffer = await get(soundUrl(clip)); if (buffer) clips.set(clip, buffer) }),
    ...(__HAS_SONG__ ? [get(SONG_URL).then((buffer) => { song = buffer; if (buffer) player?.addSong(buffer) })] : []),
  ])
}

export const soundOn = (): boolean => ctx?.state === 'running'

/** Everything that belongs to a moment of the game. `at` is how much of it has already gone by, in milliseconds. */
export function sound(moment: Moment, who: Omit<Listener, 'language'>, at = 0): void {
  // Solo draws a neutral pause scene, then draws the same beat again. Neither starts a new plan.
  if (frozenAt !== null && (moment === 'paused' || moment === current?.moment)) return
  dispatchEvent(new CustomEvent<Moment>('honto-moment', { detail: moment }))
  current = { moment, listener: { ...who, language: language() }, since: (frozenAt ?? Date.now()) - at }
  if (frozenAt === null) play()
  else {
    // Leaving or restarting replaces the suspended plan before the speakers open.
    player?.start(moment, planOf(moment, current.listener), at)
    continuing = true
  }
}

export function mixSound(): void {
  player?.mix(preference('music'), preference('voices'))
}

export function pauseSound(): void {
  if (frozenAt !== null) return
  frozenAt = Date.now()
  continuing = soundOn()
  setVolume()
  void ctx?.suspend().catch(() => {})
}

export function resumeSound(): void {
  if (frozenAt === null) return
  if (current) current = { ...current, since: current.since + Date.now() - frozenAt }
  frozenAt = null
  setVolume()
  if (ctx) void ctx.resume().catch(() => {})
}

export function extraSound(extra: Extra): void {
  dispatchEvent(new CustomEvent<Extra>('honto-moment', { detail: extra }))
  if (frozenAt === null && soundOn()) player?.clip(EXTRAS[extra])
}

function play(): void {
  if (current && soundOn()) player?.start(current.moment, planOf(current.moment, current.listener), Date.now() - current.since)
}

/** Browsers allow sound only after a click or a key. Phones can also take it away again, so this keeps listening. */
function unlock(): void {
  if (frozenAt !== null || soundOn()) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    setVolume()
    player = new Player(ctx, safety(ctx, master), clips, (heard) => dispatchEvent(new CustomEvent('honto-sound', { detail: heard })))
    mixSound()
    if (song) player.addSong(song)
    ctx.addEventListener('statechange', () => {
      if (frozenAt === null && soundOn()) {
        if (!continuing) play()
        continuing = false
      }
      changed()
    })
    setInterval(() => { if (frozenAt === null && soundOn()) player?.tick() }, TICK_MS)
  }
  void ctx.resume().catch(() => { /* not a real click. The next one tries again, and the game goes on without sound */ })
}

function setVolume(): void { if (master) master.gain.value = muted || hidden || frozenAt !== null ? 0 : 1 }

export function muteButton(): HTMLButtonElement {
  const node = el('button', 'mute')
  node.type = 'button'
  node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path class="waves" d="M16 9q2 3 0 6M19 6q4 6 0 12"/><path class="cross" d="M16 9l6 6M22 9l-6 6"/></svg>'
  const show = () => { node.ariaPressed = String(muted); node.ariaLabel = 'Mute' }
  const flip = () => {
    muted = !muted
    setVolume()
    try { localStorage.setItem(KEY, String(muted)) } catch { /* it still works until the page closes */ }
    show()
  }
  node.addEventListener('click', (event) => { event.stopPropagation(); flip() })
  addEventListener('keydown', (event) => { if (event.key.toLowerCase() === 'm' && !event.repeat) flip() })
  show()
  return node
}

function readMuted(): boolean {
  try { return localStorage.getItem(KEY) === 'true' } catch { return false }
}
