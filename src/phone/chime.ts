/** The one sound a phone ever makes: quietly, for the person the giant picked. Every phone gets the file at the start, so fetching it says nothing. */
export function loadChime(): () => void {
  const file = fetch('/sounds/phone.mp3').then((answer) => (answer.ok ? answer.arrayBuffer() : null)).catch(() => null)
  let ctx: AudioContext | null = null
  let sound: AudioBuffer | null = null
  addEventListener('pointerup', () => {
    if (ctx) { void ctx.resume().catch(() => {}); return }
    const mine = new AudioContext()
    ctx = mine
    void mine.resume().catch(() => {})
    void file.then(async (bytes) => { if (bytes) sound = await mine.decodeAudioData(bytes) }).catch(() => { /* this phone stays silent */ })
  }, { capture: true })
  // A phone that was locked takes the sound away. Without this it would stay silent until the next tap.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void ctx?.resume().catch(() => {}) })
  return () => {
    if (!ctx || !sound || ctx.state !== 'running') return
    const src = ctx.createBufferSource()
    src.buffer = sound
    src.connect(ctx.destination)
    src.start()
  }
}
