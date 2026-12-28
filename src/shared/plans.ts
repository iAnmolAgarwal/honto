/**
 * What is heard at every moment of the game. To change a sound, change its line here.
 * Nothing in this file may depend on which tower falls before the moment that shows it, and it never sees where a spirit looks.
 */
import { OPENING } from '../opening/cues'
import { FILM, SILENCE_MS, timetable, type Language, type Telling } from './reveal'

export type Moment =
  | 'waiting' | 'lobby' | 'opening' | 'rule'
  | 'giant-searches' | 'giant-picks' | 'name-stops' | 'stranger-knows'
  | 'says-left' | 'says-right' | 'giant-says-left' | 'giant-says-right'
  | 'leap' | 'tower-holds' | 'tower-goes' | 'lands' | 'drops' | 'quiet' | 'verdict-lie' | 'verdict-truth'
  | 'lie-caught' | 'truth-believed' | 'lie-believed' | 'truth-doubted'
  | 'crowd-result' | 'new-round' | 'comeback' | 'no-more-falls'
  | 'win' | 'legend' | 'came-back' | 'run-ended' | 'next-player' | 'paused'

/** Short sounds on top of whatever is playing. */
export type Extra = 'someone-joined' | 'choice-locked'

/** How the song plays. `loud` is for waiting screens, `quiet` for play, and `peak` starts it at its strongest bar. */
export type Music = 'loud' | 'quiet' | 'peak' | 'silent'

/** The song alone was measured at -12.3 LUFS. The founder approved these three numbers, in dB. */
export const LEVELS = { loud: -16, quiet: -28, underVoice: 8 } as const

/** [gain, voice]. Voices were all made equally loud, so they are never changed here. */
const effect = (gain: number) => ({ gain, voice: false })
const voice = { gain: 1, voice: true }
export const CLIPS = {
  'giant-tower': voice, 'giant-stranger': voice, 'giant-want': voice, 'giant-another': voice, 'giant-you': voice, 'giant-believe': voice,
  'giant-isayleft': voice, 'giant-isayright': voice,
  'giant-honto': voice, 'giant-really': voice, 'giant-lie': voice, 'giant-truth': voice, 'giant-usoda': voice, 'giant-hontoda': voice,
  'giant-live': voice, 'giant-fall': voice, 'giant-comeback': voice, 'giant-nomore': voice,
  'giant-cameback': voice, 'giant-win': voice, 'giant-legend': voice, 'giant-loss': voice, 'giant-next': voice, 'giant-pause': voice,
  'runner-lying': voice, 'runner-liar': voice, 'runner-wastrue': voice, 'runner-notyet': voice, 'runner-madeit': voice, 'runner-onemore': voice,
  'runner-breath': effect(0.6), 'runner-effort': effect(0.7), 'runner-land': effect(0.35), 'runner-relief': effect(0.7), 'runner-hurt': effect(0.8),
  'reveal': effect(0.7), 'cloth': effect(1), 'fist': effect(0.75), 'collapse': effect(0.7), 'land': effect(1), 'burst': effect(0.7), 'verdict-blow': effect(1),
  'crack': effect(0.5), 'giant-move': effect(0.5), 'giant-breath': effect(0.5), 'step-1': effect(0.6), 'step-2': effect(0.6), 'step-3': effect(0.6), 'tap': effect(0.3),
} as const satisfies Record<string, { readonly gain: number; readonly voice: boolean }>
export type Clip = keyof typeof CLIPS

export interface Plan {
  /** Milliseconds from the start of the moment. */
  readonly music: readonly (readonly [at: number, music: Music])[]
  readonly clips: readonly (readonly [at: number, clip: Clip])[]
  /** Sounds of these earlier moments ring on. Anything else that is still playing stops. */
  readonly after?: readonly Moment[]
  /** Everything has faded to nothing by then. */
  readonly quietBy?: number
}

export interface Listener {
  /** `true` on the page where one person plays against spirits. */
  readonly alone: boolean
  readonly round: number
  readonly language: Language
  /** How the reveal is told. Every other moment ignores it. */
  readonly telling: Telling
}

export const EXTRAS: Readonly<Record<Extra, Clip>> = { 'someone-joined': 'tap', 'choice-locked': 'tap' }

const VERDICTS: Readonly<Record<Language, { readonly ask: Clip; readonly lie: Clip; readonly truth: Clip }>> = {
  A: { ask: 'giant-honto', lie: 'giant-lie', truth: 'giant-truth' },
  B: { ask: 'giant-honto', lie: 'giant-usoda', truth: 'giant-hontoda' },
  C: { ask: 'giant-really', lie: 'giant-lie', truth: 'giant-truth' },
}
/** The blow in `fist` comes this long after the file starts. */
const FIST_LEAD = 486

const loud = (...clips: Plan['clips']): Plan => ({ music: [[0, 'loud']], clips })
const quiet = (...clips: Plan['clips']): Plan => ({ music: [[0, 'quiet']], clips })
const result = (...clips: Plan['clips']): Plan => ({ ...quiet(...clips), after: ['verdict-lie', 'verdict-truth'] })

export function planOf(moment: Moment, { alone, round, language, telling }: Listener): Plan {
  // Neither of these two depends on the mark, so any will do.
  const { filmAt, rings } = timetable(telling, 'safe', alone, language)
  const brief = telling.ending === 'short'
  // Alone, the next round begins before the runner could answer.
  const hurried = brief && alone
  switch (moment) {
    case 'waiting':
    case 'lobby':
    case 'crowd-result': return loud()
    case 'opening': return {
      music: [[0, 'quiet'], [OPENING.whipDown, 'loud'], [OPENING.hush, 'silent'], [OPENING.hit, 'peak']],
      clips: [
        [200, 'runner-breath'], [OPENING.eyeOpens, 'tap'], [OPENING.whipDown - 150, 'cloth'], [OPENING.stoneCracks, 'crack'], [OPENING.clothPasses - 250, 'cloth'], [OPENING.whipAcross - 150, 'cloth'],
        [OPENING.giantRises, 'giant-move'], [OPENING.hit - FIST_LEAD, 'fist'], [OPENING.hit, 'collapse'], [OPENING.hit + 400, 'giant-breath'], [OPENING.brushWipes, 'cloth'], [OPENING.paperTears, 'crack'],
      ],
    }
    // A spirit isn't a stranger, so alone the giant only says the first line.
    case 'rule': return alone ? quiet([400, 'giant-tower']) : quiet([400, 'giant-tower'], [3400, 'giant-stranger'], [6600, 'giant-want'])
    case 'giant-searches': return quiet([0, 'giant-move'], [300, 'giant-another'])
    case 'giant-picks': return quiet([0, 'giant-move'])
    case 'name-stops': return quiet([100, 'giant-you'])
    case 'stranger-knows': return { ...quiet([1500, 'giant-breath']), after: ['name-stops'] }
    case 'says-left':
    case 'says-right': return faceoff(alone, round)
    case 'giant-says-left': return quiet([300, 'giant-isayleft'], [6000, 'runner-breath'])
    case 'giant-says-right': return quiet([300, 'giant-isayright'], [6000, 'runner-breath'])
    case 'leap': return quiet([0, 'reveal'], [filmAt + FILM.takeOff - 60, 'runner-effort'], [filmAt + FILM.takeOff, 'cloth'], [filmAt + FILM.hit - FIST_LEAD, 'fist'], [filmAt + FILM.hit, 'collapse'])
    case 'tower-holds': return { ...quiet(), after: ['leap'] }
    case 'tower-goes': return { ...quiet([150, 'runner-hurt']), after: ['leap'] }
    case 'lands': return { music: [[0, 'silent']], clips: [[0, 'land'], [50, 'runner-land'], [0, 'burst']], after: ['leap', 'tower-holds'], quietBy: rings }
    case 'drops': return { music: [[0, 'silent']], clips: [], after: ['leap', 'tower-goes'], quietBy: rings }
    case 'quiet': return { music: [[0, 'silent']], clips: brief ? [] : [[SILENCE_MS, VERDICTS[language].ask]] }
    case 'verdict-lie': return { music: [[0, 'silent']], clips: [[0, VERDICTS[language].lie], [0, 'verdict-blow']], after: ['quiet'] }
    case 'verdict-truth': return { music: [[0, 'silent']], clips: [[0, VERDICTS[language].truth], [0, 'verdict-blow']], after: ['quiet'] }
    case 'lie-caught':
    case 'truth-believed': return hurried ? result([0, 'giant-live']) : result([0, 'giant-live'], [1500, 'runner-relief'])
    case 'lie-believed': return hurried ? result([0, 'giant-fall']) : result([0, 'giant-fall'], [2250, 'runner-liar'])
    case 'truth-doubted': return hurried ? result([0, 'giant-fall']) : result([0, 'giant-fall'], [2250, 'runner-wastrue'])
    // The giant's sentence is longer than its screen, so it may run on into the new round.
    case 'comeback': return quiet([0, 'giant-comeback'], [5650, 'runner-notyet'])
    case 'no-more-falls': return quiet([200, 'giant-nomore'], [3800, 'runner-notyet'])
    case 'new-round': return { ...quiet([300, 'step-1'], [800, 'step-2'], [1300, 'step-3']), after: ['comeback', 'no-more-falls'] }
    // Alone there is no crowd to speak of.
    case 'win': return { music: [[0, 'peak']], clips: alone ? [[1200, 'runner-madeit']] : [[1200, 'giant-win'], [3800, 'runner-madeit']] }
    case 'legend': return { music: [[0, 'silent'], [5000, 'peak']], clips: [[2500, 'giant-legend']] }
    case 'came-back': return loud([800, 'giant-cameback'])
    case 'run-ended': return alone ? loud([1000, 'runner-onemore']) : loud([800, 'giant-loss'], [4300, 'runner-onemore'])
    case 'next-player': return loud([900, 'giant-next'])
    case 'paused': return quiet([200, 'giant-pause'])
  }
}

/** Ten times the same question would wear out, so the giant asks every round only at the booth. */
function faceoff(alone: boolean, round: number): Plan {
  const turn = round % 3
  if (alone) return quiet(turn === 1 ? [900, 'giant-believe'] : turn === 2 ? [900, 'runner-lying'] : [900, 'runner-breath'])
  return quiet([900, 'giant-believe'], turn === 1 ? [6000, 'runner-lying'] : [6000, 'runner-breath'])
}
