/**
 * Keeps the screen from locking.
 * On https the browser has a proper way. On plain http, which is what a booth's own router serves, it refuses, and only a playing video helps.
 *
 * What each browser asks of that video, from its source code:
 * - Safari and every other iPhone browser (WebKit, HTMLMediaElement::shouldDisableSleep): it has a sound track, isn't muted and doesn't loop. So it needs one tap first.
 * - Chrome on Android (Chromium, VideoWakeLock::ShouldBeActive): it fills at least a fifth of the page. Muted is fine, so no tap is needed.
 */
import clip from './awake.mp4?inline'

const APPLE = navigator.vendor.startsWith('Apple')
/** The clip lasts 30 seconds. Going back before the end keeps it from ever stopping. */
const GO_BACK_AT = 25

export interface Awake {
  /** True while the phone could lock itself and one tap would stop that. */
  readonly needsTap: () => boolean
}

export function keepAwake(onChange: () => void = () => {}): Awake {
  return 'wakeLock' in navigator ? properLock() : videoLock(onChange)
}

function properLock(): Awake {
  let lock: WakeLockSentinel | null = null
  const ask = async () => {
    if (document.hidden || (lock && !lock.released)) return
    lock = await navigator.wakeLock.request('screen').catch(() => null)
  }
  // The browser lets go whenever the page is hidden, and may refuse when the battery is low.
  document.addEventListener('visibilitychange', () => void ask())
  document.addEventListener('pointerup', () => void ask())
  void ask()
  return { needsTap: () => false }
}

function videoLock(onChange: () => void): Awake {
  const video = document.createElement('video')
  video.playsInline = true
  video.muted = !APPLE
  video.src = clip
  video.tabIndex = -1
  video.ariaHidden = 'true'
  video.disableRemotePlayback = true
  video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:fill;z-index:-1;pointer-events:none'
  video.addEventListener('timeupdate', () => { if (video.currentTime > GO_BACK_AT) video.currentTime = 0 })
  document.body.prepend(video)

  let playing = false
  /** They have tapped, and the browser may still say no, for example when the battery is low. Asking again wouldn't change that, and the question lies over the game. */
  let tapped = false
  const say = (next: boolean) => { if (next !== playing) { playing = next; if (next) tapped = false; onChange() } }
  const play = () => { if (!document.hidden && video.paused) video.play().then(() => say(true), () => say(false)) }
  video.addEventListener('pause', () => { if (!document.hidden) say(false) })
  document.addEventListener('visibilitychange', play)
  document.addEventListener('click', () => {
    if (!playing && !tapped) { tapped = true; onChange() }
    play()
  })
  if (!APPLE) play()
  return { needsTap: () => !playing && !tapped }
}
