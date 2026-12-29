/** Plays one plan at a time on the audio clock. Starting a plan ends whatever the plan doesn't let ring on, so nothing can overlap or get stuck. */
import { CLIPS, LEVELS, type Clip, type Moment, type Music, type Plan } from './plans'
import { SONG, Song } from './song'

/** Told to anybody who listens, so a test can write down what was heard. */
export type Heard = { readonly what: Clip | `music ${Music}`; readonly how: 'starts' | 'is cut' }

interface Live { readonly clip: Clip; readonly src: AudioBufferSourceNode; readonly gain: GainNode; readonly from: number; readonly to: number; heard: boolean }

const AHEAD = 0.08
export const TICK_MS = 50
/** Just enough that nothing clicks. */
const CUT = 0.04
/** Timers are always a little late. A sound that should have started this recently still starts. */
const LATE_MS = 120
/** The last part of a voice file is only its echo, so the song may rise again. */
const ECHO = 0.45
const amp = (db: number): number => 10 ** (db / 20)

export class Player {
  private readonly ctx: BaseAudioContext
  private readonly clips: ReadonlyMap<Clip, AudioBuffer>
  private readonly tell: (heard: Heard) => void
  private readonly out: AudioNode
  private readonly voices: GainNode
  private readonly musicLevel: GainNode
  private readonly duck: GainNode
  private readonly hole: BiquadFilterNode
  private song: Song | null = null
  private live: Live[] = []
  private steps: { readonly at: number; readonly music: Music }[] = []
  private moment: Moment | null = null
  private music: Music | null = null
  private talking = false

  constructor(ctx: BaseAudioContext, out: AudioNode, clips: ReadonlyMap<Clip, AudioBuffer>, tell: (heard: Heard) => void = () => {}) {
    this.ctx = ctx
    this.out = out
    this.clips = clips
    this.tell = tell
    this.duck = ctx.createGain()
    this.hole = ctx.createBiquadFilter()
    this.hole.type = 'peaking'
    this.hole.frequency.value = 1800
    this.hole.Q.value = 0.6
    this.hole.gain.value = 0
    this.voices = ctx.createGain()
    this.voices.connect(out)
    this.musicLevel = ctx.createGain()
    this.duck.connect(this.hole).connect(this.musicLevel).connect(out)
  }

  mix(music: boolean, voices: boolean): void {
    this.musicLevel.gain.value = music ? 1 : 0
    this.voices.gain.value = voices ? 1 : 0
  }

  /** The song may arrive late. It then joins in as the moment wants it. */
  addSong(buffer: AudioBuffer): void {
    this.song = new Song(this.ctx, buffer, this.duck)
    const wanted = this.music
    this.music = null
    if (wanted) this.setMusic(wanted, this.ctx.currentTime + 0.012)
  }

  /** `at`: how many milliseconds of the moment have already gone by, after a pause or when sound is turned on late. A voice that was speaking goes on from the same word; other sounds that should have started by then are left out. */
  start(moment: Moment, plan: Plan, at = 0): void {
    const now = this.ctx.currentTime + 0.012
    if (!this.moment || !plan.after?.includes(this.moment)) this.cut(now)
    this.moment = moment
    const zero = now - at / 1000
    for (const [after, clip] of plan.clips) {
      const missed = (at - after) / 1000
      if (after > at - LATE_MS) this.clip(clip, Math.max(now, zero + after / 1000))
      else if (CLIPS[clip].voice && missed < (this.clips.get(clip)?.duration ?? 0) - ECHO) this.clip(clip, now, missed)
    }
    if (plan.quietBy !== undefined) this.fadeOutBy(zero + plan.quietBy / 1000, now)
    this.steps = plan.music.filter(([after], i) => after > at || i === plan.music.findLastIndex(([each]) => each <= at)).map(([after, music]) => ({ at: Math.max(now, zero + after / 1000), music }))
    this.tick()
  }

  /** `missed`: how many seconds of it to leave out at the front. */
  clip(clip: Clip, at = this.ctx.currentTime + 0.012, missed = 0): void {
    const buffer = this.clips.get(clip)
    if (!buffer) return
    const src = this.ctx.createBufferSource()
    const gain = this.ctx.createGain()
    src.buffer = buffer
    gain.gain.setValueAtTime(missed > 0 ? 0 : CLIPS[clip].gain, at)
    if (missed > 0) gain.gain.linearRampToValueAtTime(CLIPS[clip].gain, at + CUT)
    src.connect(gain).connect(CLIPS[clip].voice ? this.voices : this.out)
    src.start(at, missed)
    this.live.push({ clip, src, gain, from: at, to: at + buffer.duration - missed, heard: false })
  }

  /** Call every TICK_MS. */
  tick(): void {
    const now = this.ctx.currentTime
    for (const step of this.steps) if (step.at < now + AHEAD) this.setMusic(step.music, Math.max(step.at, now + 0.012))
    this.steps = this.steps.filter((step) => step.at >= now + AHEAD)
    for (const each of this.live) if (!each.heard && each.from <= now + 0.02) { each.heard = true; this.tell({ what: each.clip, how: 'starts' }) }
    this.live = this.live.filter((each) => each.to > now)
    this.speak(this.voices.gain.value > 0 && this.live.some((each) => CLIPS[each.clip].voice && each.from < now + AHEAD && each.to - ECHO > now))
    this.song?.tick()
  }

  private cut(now: number): void {
    for (const { clip, src, gain, from, to, heard } of this.live) {
      if (from > now) { src.stop(0); src.disconnect(); continue }
      gain.gain.cancelScheduledValues(now)
      gain.gain.setTargetAtTime(0, now, CUT / 4)
      src.stop(now + CUT)
      if (heard && to > now) this.tell({ what: clip, how: 'is cut' })
    }
    this.live = []
  }

  private fadeOutBy(end: number, now: number): void {
    const start = Math.max(now, end - 0.45)
    for (const each of this.live) {
      if (each.to <= start) continue
      const { gain } = CLIPS[each.clip]
      each.gain.gain.setValueAtTime(gain, start)
      each.gain.gain.linearRampToValueAtTime(0, Math.max(end, start + CUT))
      each.src.stop(Math.max(end, start + CUT) + 0.01)
    }
  }

  private setMusic(music: Music, at: number): void {
    const before = this.music
    if (before === music) return
    this.music = music
    this.tell({ what: `music ${music}`, how: 'starts' })
    const { song } = this
    if (!song) return
    if (music === 'silent') { song.pause(at); return }
    const peak = music === 'peak'
    let start = at
    if (peak && song.on) { start = song.nextBeat(at); song.pause(start, 0.05) }
    const fresh = !song.on
    const level = song.level.gain
    const wanted = amp((music === 'quiet' ? LEVELS.quiet : LEVELS.loud) - SONG.lufs)
    level.cancelScheduledValues(at)
    if (fresh) level.setValueAtTime(wanted, at)
    else level.setTargetAtTime(wanted, at, music === 'quiet' ? 0.4 : 0.6)
    // After the silence it waits a moment longer, so the verdict stands alone.
    if (fresh) song.play(start + (before === 'silent' && !peak ? 0.5 : 0), peak ? 0.02 : 1.4, peak)
  }

  private speak(on: boolean): void {
    if (on === this.talking) return
    this.talking = on
    const now = this.ctx.currentTime
    const pace = on ? 0.06 : 0.5
    for (const [param, value] of [[this.duck.gain, on ? amp(-LEVELS.underVoice) : 1], [this.hole.gain, on ? -6 : 0]] as const) {
      param.cancelScheduledValues(now)
      param.setTargetAtTime(value, now, pace)
    }
  }
}

/** Rounds off rare peaks so nothing can crackle: untouched up to -3 dB, never above -0.2 dB. Returns where to connect. */
export function safety(ctx: BaseAudioContext, to: AudioNode): AudioNode {
  const size = 8193
  const knee = 0.71
  const top = 0.975
  const curve = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const x = ((i / (size - 1)) * 2 - 1) * 4
    const a = Math.abs(x)
    curve[i] = Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee)))
  }
  const before = ctx.createGain()
  before.gain.value = 0.25
  const shaper = ctx.createWaveShaper()
  shaper.curve = curve
  before.connect(shaper).connect(to)
  return before
}
