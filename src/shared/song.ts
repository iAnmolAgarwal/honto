/** The song: one finished recording that loops on its own bar lines, stops dead for a silence, and picks up again where it paused. */

export interface SongFacts { readonly bpm: number; readonly bars: number; readonly first: number; readonly lufs: number; readonly peakBar: number }
/** Measured on the recording: the first beat is 18 ms in, it repeats after 25 bars, and it is strongest from bar 14. */
export const SONG: SongFacts = { bpm: 112, bars: 25, first: 0.018, lufs: -12.26, peakBar: 14 }

interface Copy { readonly src: AudioBufferSourceNode; readonly end: number }
interface Leaving { readonly gate: AudioParam; readonly copies: readonly Copy[]; from: number; end: number }

export class Song {
  /** Its loudness. Set from outside. */
  readonly level: GainNode
  on = false
  private readonly ctx: BaseAudioContext
  private readonly buffer: AudioBuffer
  private readonly facts: SongFacts
  private readonly beat: number
  private readonly bar: number
  private readonly length: number
  private pos = 0
  private zero = 0
  private nextStart = 0
  private copies: Copy[] = []
  private leaving: Leaving[] = []
  private env: GainNode
  private gate: GainNode

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, to: AudioNode, facts = SONG) {
    this.ctx = ctx
    this.buffer = buffer
    this.facts = facts
    this.beat = 60 / facts.bpm
    this.bar = 4 * this.beat
    this.length = facts.bars * this.bar
    this.level = ctx.createGain()
    this.level.connect(to)
    this.env = ctx.createGain()
    this.gate = ctx.createGain()
  }

  nextBeat(now: number): number {
    const start = this.zero + this.facts.first
    return start + Math.ceil((now - start) / this.beat - 1e-6) * this.beat
  }

  /** Starts, or picks up again from the bar where it paused. */
  play(at: number, fade: number, fromPeak = false): void {
    if (this.on) return
    this.endPause(at)
    this.env = this.ctx.createGain()
    this.gate = this.ctx.createGain()
    this.env.connect(this.gate).connect(this.level)
    this.env.gain.setValueAtTime(0, at)
    this.env.gain.linearRampToValueAtTime(1, at + fade)
    const { first, peakBar } = this.facts
    const from = fromPeak ? first + peakBar * this.bar : Math.max(0, Math.floor((this.pos - first) / this.bar) * this.bar + first)
    this.zero = at - from
    this.add(at, from)
    this.nextStart = this.zero + this.length
    this.on = true
    this.tick()
  }

  pause(at: number, fade = 0.015): void {
    this.endPause(at)
    if (!this.on) return
    const end = at + fade + 0.01
    this.gate.gain.setValueAtTime(1, at)
    this.gate.gain.linearRampToValueAtTime(0, at + fade)
    for (const { src } of this.copies) src.stop(end)
    this.leaving.push({ gate: this.gate.gain, copies: this.copies, from: at, end })
    this.copies = []
    this.pos = (((at - this.zero) % this.length) + this.length) % this.length
    this.on = false
  }

  /** Call often. The next copy starts on the bar line while the old one rings out under it. */
  tick(): void {
    if (!this.on) return
    const now = this.ctx.currentTime
    this.copies = this.copies.filter((copy) => copy.end > now)
    while (this.nextStart < now + 0.5) {
      this.add(this.nextStart, 0)
      this.nextStart += this.length
    }
  }

  private add(at: number, from: number): void {
    const src = this.ctx.createBufferSource()
    src.buffer = this.buffer
    src.connect(this.env)
    src.start(at, from)
    this.copies.push({ src, end: at + this.buffer.duration - from })
  }

  /** A pause that is planned for later, or still fading, ends now. */
  private endPause(at: number): void {
    this.leaving = this.leaving.filter((old) => old.end > this.ctx.currentTime)
    for (const old of this.leaving) {
      if (old.end <= at + 0.02) continue
      if (old.from > at) {
        old.gate.cancelScheduledValues(at)
        old.gate.setValueAtTime(1, at)
        old.gate.linearRampToValueAtTime(0, at + 0.015)
        old.from = at
      }
      for (const { src } of old.copies) src.stop(at + 0.02)
      old.end = at + 0.02
    }
  }
}
