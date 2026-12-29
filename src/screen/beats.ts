/** Turns what the server says into what the big screen shows: one scene, a few words, the score. No drawing happens here. */
import { ROUNDS, type Badge, type DayEntry, type Mark, type Outcome, type Run, type ScreenView, type Side, type Speaker, type Standing } from '../game/contract'
import { plural, sentence, twoLines } from '../shared/dom'
import type { Moment } from '../shared/plans'
import type { Part } from '../shared/reveal'
import { goalInWords, timeLeft } from '../shared/words'
import type { Ending } from './films'
import type { SceneName } from './scenes'

export interface Word {
  readonly lines: readonly string[]
  readonly big: boolean
  /** Where it hangs. On a flipped scene left and right change places, so words stay off the giant's face. */
  readonly side: Side | 'middle'
  /** Distances and sizes are in hundredths of the screen's width. */
  readonly in: number
  readonly top?: number
  readonly bottom?: number
  readonly size: number
  /** The widest it may be. Longer words are made smaller to fit. */
  readonly width: number
  readonly look?: 'ink' | 'paper'
  /** One word under the other, for a narrow corner. Held upright there is room beside each other. */
  readonly stacked?: true
  readonly colour?: string
}

/** What a character says. It hangs in a speech bubble whose tail points at the speaker. */
export interface Speech {
  readonly says: Side
  /** A person isn't in the picture, so the bubble points at their card. The giant and the spirits have a mouth. */
  readonly card: Badge | null
}

/** The runner on the left and their ten rounds on the right. */
export interface Strip {
  readonly name: string
  readonly marks: readonly Mark[]
  /** What the runner is doing, right after the name. Only while everybody waits for them. */
  readonly does?: 'is choosing' | 'has chosen'
  /** After the second fall the new goal stands between them, because the boxes don't tell it. */
  readonly goal?: string
}

export interface Beat {
  readonly scene: SceneName
  readonly flip: boolean
  readonly colour: string | null
  readonly moment: Moment
  /** The round being played, or 0 outside a run. */
  readonly round: number
  /** Set from the moment the picture shows how the leap goes. */
  readonly leap: Leap | null
  readonly words: readonly Word[]
  readonly speech: Speech | null
  readonly towers: boolean
  readonly eyes: Side | null
  readonly qr: string | null
  readonly people: readonly string[]
  readonly crowd: { readonly leaders: readonly Standing[]; readonly side: Side; readonly look: CrowdLook } | null
  readonly table: { readonly title: string | null; readonly entries: readonly DayEntry[]; readonly yours: number } | null
  readonly strip: Strip | null
}

/** `low` hangs from the bottom edge. */
export type CrowdLook = 'wide' | 'narrow' | 'narrow low'

export interface Leap {
  readonly how: Mark
  /** Told by the films, all the way to the crowd's board. Otherwise by the drawings. */
  readonly film: boolean
  /** The giant's true face, from the first sound of the verdict. */
  readonly ending: Ending | null
  /** Without a film: the drawing has moved on from the jump to where it ended. */
  readonly over: boolean
  /** Nothing moves but dust. */
  readonly still: boolean
}

export interface Told {
  /** `true` on the page where one person plays against spirits. */
  readonly alone: boolean
  /** How far a reveal has been told. */
  readonly part: Part
  /** Whether the films tell this round. It is settled before the leap, and never depends on how the leap goes. */
  readonly films: boolean
  /** How many milliseconds everybody has waited for the picked person. */
  readonly waited?: number
}

/** After this long the big screen asks the picked person to look at their phone. */
export const NO_ANSWER_MS = 5000
/** The last seconds have a colour of their own, so they don't read as the end of the sentence above them. */
const HURRY = 'var(--warn)'

const big = (lines: string | readonly string[], word: Omit<Word, 'lines' | 'big'>): Word => ({ lines: typeof lines === 'string' ? [lines] : lines, big: true, ...word })
const small = (lines: string | readonly string[], word: Omit<Word, 'lines' | 'big'>): Word => ({ lines: typeof lines === 'string' ? [lines] : lines, big: false, ...word })
const headline = (title: string, text?: string, colour?: string): readonly Word[] => [
  big(title, { side: 'middle', in: 0, top: 6, size: 7.4, width: 88, ...(colour && { colour }) }),
  ...(text ? [small(text, { side: 'middle', in: 0, top: 16, size: 3.4, width: 88 })] : []),
]

const strip = (run: Run, marks = run.marks): Strip => ({ name: run.runner.name, marks })
/** Only for scenes before a leap: `run.goal` already knows how a round went while the picture still keeps it to itself. */
const aiming = (run: Run): Strip => ({ ...strip(run), ...(newGoal(run) && { goal: newGoal(run) }) })
function newGoal({ goal, round }: Run): string {
  if (goal.kind === 'no-more-falls') return 'No more falls'
  if (goal.kind !== 'comeback') return ''
  if (goal.needed === 0) return 'Comeback done'
  const early = ROUNDS - round + 1 > goal.left
  return early ? `Comeback: rounds ${ROUNDS - goal.left + 1} to ${ROUNDS}` : `Comeback: survive ${goal.needed} of ${goal.left}`
}

const EMPTY = { round: 0, flip: false, colour: null, leap: null, words: [], speech: null, towers: false, eyes: null, qr: null, people: [], crowd: null, table: null, strip: null } as const

export function beatOf(view: ScreenView, options: Told): Beat {
  // Alone, the player never got a name, so the score just says "You".
  if (!('run' in view)) return tell(view, options)
  const run = options.alone ? { ...view.run, runner: { ...view.run.runner, name: 'You' } } : view.run
  return { ...tell({ ...view, run }, options), round: run.round }
}

function tell(view: ScreenView, { alone, part, films, waited = 0 }: Told): Beat {
  switch (view.kind) {
    case 'title': return { ...EMPTY, scene: 'waiting', moment: 'waiting', qr: view.joinUrl || null }
    case 'lobby': {
      const { people } = view
      const lines = [`${plural(people, 'person', 'people')} ${people === 1 ? 'is' : 'are'}`, 'inside the giant']
      return { ...EMPTY, scene: 'lobby', moment: 'lobby', qr: view.joinUrl, people: view.colours, words: [big(lines, { side: 'left', in: 4, bottom: 4, size: 6.6, width: 68 })] }
    }
    case 'opening': return { ...EMPTY, scene: 'opening', moment: 'opening', strip: alone || part !== 'told' ? null : strip(view.run) }
    case 'rule':
      return alone
        ? { ...EMPTY, scene: 'rule', moment: 'rule', towers: true, words: [...headline('One tower will fall', 'A spirit knows which. Half the time, it lies.'), small('Survive 9 of 10 rounds to win.', { side: 'middle', in: 0, top: 21, size: 3.4, width: 88 })] }
        : { ...EMPTY, scene: 'rule', moment: 'rule', towers: true, strip: strip(view.run), words: [...headline('One tower will fall', 'One stranger knows which. They may lie to the runner.'), small('Everyone else: guess TRUTH or LIE.', { side: 'middle', in: 0, top: 21, size: 3.4, width: 88 })] }
    case 'searching': return { ...EMPTY, scene: 'searching', moment: 'giant-searches', words: headline('The giant picks again'), strip: aiming(view.run) }
    case 'picking':
      return { ...EMPTY, scene: 'picking', moment: 'name-stops', colour: view.picked.colour, words: [pickedName(view.picked.name, view.picked.colour)], strip: aiming(view.run) }
    case 'called': {
      const { name, colour } = view.picked
      const silent = waited >= NO_ANSWER_MS
      const left = timeLeft(view.limit - waited)
      return {
        ...EMPTY, scene: 'picking', moment: 'name-stops', colour, strip: aiming(view.run),
        words: [pickedName(silent ? `${name},` : name, colour), ...(silent ? [big('Look at your phone', { side: 'left', in: 4, top: 38.6, size: 4, width: 38 })] : []), ...(left ? [small(left, { side: 'left', in: 4, top: 44.4, size: 3, width: 38, colour: HURRY })] : [])],
      }
    }
    case 'secret': {
      const left = view.limit === null ? '' : timeLeft(view.limit - waited)
      return {
        ...EMPTY, scene: 'secret', moment: 'stranger-knows', strip: aiming(view.run),
        words: [...headline(`${view.picked.name} knows`, 'which tower will fall', view.picked.colour), ...(left ? [small(left, { side: 'middle', in: 0, top: 21, size: 3.4, width: 88, colour: HURRY })] : [])],
      }
    }
    case 'faceoff': return faceoff(view.run, view.speaker, view.says, alone ? {} : { does: view.chosen ? 'has chosen' : 'is choosing' })
    case 'reveal': return part === 'told' ? told(view.run, view.outcome, alone, films) : leap(view.run, view.outcome, part, alone, films)
    case 'board': {
      if (alone) return told(beforeResult(view.run), view.outcome, alone, films)
      const { leaders } = view
      const places = placesOf(view.outcome, films)
      // With one phone nobody can guess, so there is no list and no best guesser.
      const guessers = leaders.length > 0
      return {
        ...EMPTY, ...landing(view.outcome, films), moment: 'crowd-result', qr: view.joinUrl, crowd: guessers ? { leaders, ...places.crowd } : null, strip: strip(view.run),
        words: [small(whatHappened(view.outcome), places.happened), ...(guessers ? [big('Best guesser plays next', places.next)] : [])],
      }
    }
    case 'comeback': {
      const { goal } = view.run
      const comeback = goal.kind === 'comeback'
      const text = sentence(goalInWords(goal, view.run.round))
      return {
        ...EMPTY, scene: 'comeback', moment: comeback ? 'comeback' : 'no-more-falls', strip: strip(view.run),
        words: [big(comeback ? 'Comeback' : ['No more', 'falls'], { side: 'left', in: 4, top: 10, size: 7, width: 38 }), small(text, { side: 'left', in: 4, top: comeback ? 19 : 27, size: 3, width: 31 })],
      }
    }
    case 'new-round': {
      const lost = view.run.goal.kind === 'play-on' && view.run.goal.justNow
      return {
        ...EMPTY, scene: 'new-round', moment: 'new-round', strip: aiming(view.run),
        words: [big(`Round ${view.run.round}`, { side: 'left', in: 4, top: 3.5, size: 7, width: 33 }), ...(lost ? [small(['Too many falls.', 'Play for a high score.'], { side: 'left', in: 4, top: 13, size: 2.8, width: 31, look: 'ink' })] : [])],
      }
    }
    case 'ending': return ending(view, alone)
    case 'handover':
      return {
        ...EMPTY, scene: 'next-player', moment: 'next-player', colour: view.next.colour,
        words: [
          big(twoLines(view.next.name), { side: 'left', in: 4, top: 7, size: 10.5, width: 34, colour: view.next.colour }),
          ...(view.drawn ? [small(['Equal points.', 'Picked at random.'], { side: 'left', in: 4, bottom: 12.4, size: 2.8, width: 34 })] : []),
          big('You play next', { side: 'left', in: 4, bottom: 5, size: 4.4, width: 38, look: 'paper' }),
        ],
      }
    case 'paused': return { ...EMPTY, scene: 'paused', moment: 'paused', words: headline('Paused') }
  }
}

/** While the names spin the hand holds nobody yet, and its light has no colour. */
export const NOBODY = '#ffffff'
/** Nine names a second in full white would flash (WCAG 2.3.1), so they stay in the dark until the giant stops on one. */
const PASSING = 'color-mix(in srgb, var(--paper) 40%, var(--ink))'
export function spinning(beat: Beat, name: string): Beat {
  return { ...beat, moment: 'giant-picks', colour: NOBODY, words: [pickedName(name, PASSING)] }
}

const pickedName = (name: string, colour: string): Word => big(twoLines(name), { side: 'left', in: 4, top: 14, size: 10.5, width: 41, colour })

function faceoff(run: Run, speaker: Speaker, says: Side, runner: Pick<Strip, 'does'>): Beat {
  const base = { ...EMPTY, moment: `says-${says}`, towers: true, strip: { ...aiming(run), ...runner } } as const
  if (speaker.kind === 'spirit') {
    // The drawing points right. The bubble hangs on the side it names, and the eyes on the free side.
    return {
      ...base, scene: speaker.eyes === says ? 'spirit-looks-along' : 'spirit-looks-away', flip: says === 'left', eyes: speaker.eyes, speech: { says, card: null },
      words: [small(['Its eyes sometimes', 'show the safe tower.'], { side: 'left', in: 4, top: 4, size: 2.7, width: 30 })],
    }
  }
  return { ...base, scene: 'faceoff', speech: { says, card: speaker.badge } }
}

/** What is heard in each part. Until the hit it is the same for every result, and the giant's words wait for the verdict. */
function heard(part: Exclude<Part, 'told'>, { mark, truthful }: Outcome): Moment {
  switch (part) {
    case 'ready':
    case 'leap': return 'leap'
    case 'hit': return mark === 'safe' ? 'tower-holds' : 'tower-goes'
    case 'landed': return mark === 'safe' ? 'lands' : 'drops'
    case 'quiet': return 'quiet'
    case 'verdict': return truthful ? 'verdict-truth' : 'verdict-lie'
  }
}

function leap(run: Run, outcome: Outcome, part: Exclude<Part, 'told'>, alone: boolean, films: boolean): Beat {
  const { choice, mark } = outcome
  const flying = part === 'ready' || part === 'leap'
  const still = part === 'quiet' || part === 'verdict'
  return {
    ...EMPTY, scene: 'leap', flip: choice === 'left', moment: heard(part, outcome), strip: strip(run),
    leap: part === 'ready' ? null : { how: mark, film: films, ending: films && part === 'verdict' ? endingOf(outcome) : null, over: still || part === 'landed' || (part === 'hit' && mark === 'fell'), still },
    // The label of the tower they chose stays where it hung in the face-off. Gone at the hit: from there the picture is alone until the giant has spoken.
    words: flying ? [big(choice, { side: 'right', in: 6, bottom: 4.3, ...(alone ? { size: 5.4, width: 24 } : { size: 4.5, width: 19 }), look: 'paper' })] : [],
  }
}

/** The round in two lines. It stays up with the leaderboard, so nobody has to remember who said what. Where the runner went is in the picture. */
function whatHappened({ speaker, says, truthful }: Outcome): readonly string[] {
  return [`${speaker.badge.name} said ${says.toUpperCase()}.`, `It was ${truthful ? 'the truth' : 'a lie'}.`]
}

/** A board already counts the round. This is the score from just before. */
export const beforeResult = (run: Run): Run => ({ ...run, marks: run.marks.slice(0, -1) })

type Place = Omit<Word, 'lines' | 'big'>
/** Where everything hangs once the giant has spoken. The face, the runner and the QR code stay free. */
interface Places {
  /** Who it was and whether they lied. A lie is one short word, so it may be larger. */
  readonly lied: Place
  readonly truth: Place
  /** Alone there is no board after this, so the round is summed up here. */
  readonly alone: Place
  readonly result: Place
  readonly happened: Place
  readonly next: Place
  readonly crowd: { readonly side: Side; readonly look: CrowdLook }
}

/** For the last pictures of the films, as they are for a leap to the right. */
const ON_FILM: Readonly<Record<Mark, Places>> = {
  // The face is in the middle and the runner to the left below it, which leaves two narrow corners at the top.
  safe: {
    lied: { side: 'left', in: 2.5, top: 2.8, size: 5.4, width: 26, look: 'ink', stacked: true },
    truth: { side: 'left', in: 2.5, top: 2.8, size: 4.6, width: 26, look: 'ink', stacked: true },
    alone: { side: 'left', in: 2.5, top: 26.5, size: 2.6, width: 24, look: 'ink', stacked: true },
    result: { side: 'right', in: 3, bottom: 5.5, size: 9, width: 40, look: 'ink' },
    happened: { side: 'left', in: 2.5, top: 2.8, size: 2.9, width: 26, look: 'ink' },
    next: { side: 'left', in: 2.5, bottom: 2.9, size: 3.3, width: 66, look: 'ink' },
    crowd: { side: 'right', look: 'narrow' },
  },
  // The face is at the top left, the runner in the middle and the hand on the right.
  fell: {
    lied: { side: 'right', in: 3, top: 2.8, size: 5.8, width: 50, look: 'ink' },
    truth: { side: 'right', in: 3, top: 2.8, size: 4.6, width: 50, look: 'ink' },
    alone: { side: 'right', in: 3, top: 18, size: 2.6, width: 50, look: 'ink' },
    result: { side: 'left', in: 3, bottom: 5.5, size: 8, width: 40, look: 'ink' },
    happened: { side: 'right', in: 3, top: 2.8, size: 2.9, width: 40, look: 'ink' },
    next: { side: 'right', in: 3, top: 15.4, size: 3.4, width: 50, look: 'ink' },
    crowd: { side: 'left', look: 'narrow low' },
  },
}

/** For the drawings: safe on the right tower, and fooled by the left one. */
const ON_DRAWINGS: Readonly<Record<Mark, Places>> = {
  safe: {
    lied: { side: 'left', in: 3, top: 2.8, size: 5.8, width: 34, look: 'ink' },
    truth: { side: 'left', in: 3, top: 2.8, size: 4.6, width: 34, look: 'ink' },
    alone: { side: 'left', in: 3, top: 17.5, size: 2.6, width: 36, look: 'ink' },
    result: { side: 'left', in: 36, bottom: 5.5, size: 10, width: 34 },
    happened: { side: 'left', in: 3, top: 2.8, size: 2.9, width: 36, look: 'ink' },
    next: { side: 'left', in: 3, bottom: 6, size: 4, width: 66, look: 'ink' },
    crowd: { side: 'right', look: 'wide' },
  },
  fell: {
    lied: { side: 'left', in: 3, top: 2.8, size: 5.8, width: 48, look: 'ink' },
    truth: { side: 'left', in: 3, top: 2.8, size: 4.6, width: 48, look: 'ink' },
    alone: { side: 'left', in: 3, top: 17.5, size: 2.6, width: 36, look: 'ink' },
    result: { side: 'right', in: 3, bottom: 6, size: 8.4, width: 46 },
    // The giant's face is on the far side after a fall, so the crowd's list hangs over the hand, and these lines under it.
    happened: { side: 'left', in: 3, top: 27, size: 2.9, width: 36, look: 'ink' },
    next: { side: 'left', in: 3, bottom: 6, size: 4, width: 66, look: 'ink' },
    crowd: { side: 'left', look: 'wide' },
  },
}

const placesOf = ({ mark }: Outcome, films: boolean): Places => (films ? ON_FILM : ON_DRAWINGS)[mark]

const endingOf = ({ mark, truthful }: Outcome): Ending => (mark === 'safe' ? (truthful ? 'truth-believed' : 'lie-caught') : truthful ? 'truth-doubted' : 'lie-believed')

/** What stands behind the result and the board. The films stay on their last picture, and without them it is a drawing of its own. */
function landing(outcome: Outcome, films: boolean): Pick<Beat, 'scene' | 'flip' | 'leap'> {
  const { mark, choice } = outcome
  const ending = endingOf(outcome)
  if (films) return { scene: 'leap', flip: choice === 'left', leap: { how: mark, film: true, ending, over: true, still: true } }
  return { scene: ending, flip: choice === (mark === 'safe' ? 'left' : 'right'), leap: null }
}

function told(run: Run, outcome: Outcome, alone: boolean, films: boolean): Beat {
  const places = placesOf(outcome, films)
  const marks = [...run.marks, outcome.mark]
  const { name } = outcome.speaker.badge
  const verdict = outcome.truthful ? 'told the truth' : 'lied'
  const place = outcome.truthful ? places.truth : places.lied
  return {
    ...EMPTY, ...landing(outcome, films), moment: endingOf(outcome), strip: strip(run, marks),
    words: [
      big(place.stacked ? [...twoLines(name), ...(outcome.truthful ? ['told the', 'truth'] : [verdict])] : [name, verdict], place),
      ...(alone ? [small(`It said ${outcome.says.toUpperCase()}.`, places.alone)] : []),
      big(outcome.mark === 'safe' ? 'Safe' : 'You fell', places.result),
    ],
  }
}

function ending(view: Extract<ScreenView, { kind: 'ending' }>, alone: boolean): Beat {
  const { run, survived, rank, today } = view
  const base = { ...EMPTY, strip: strip(run) }
  const score = `${survived}/${ROUNDS}`
  switch (view.ending) {
    case 'legend':
    case 'win': {
      const legend = view.ending === 'legend'
      return {
        ...base, scene: 'win', moment: view.ending,
        words: [big(score, { side: 'left', in: 3, top: 3, size: 9, width: 32, look: 'ink' }), big(legend ? 'Legend' : alone ? 'You beat the spirits' : 'You beat the crowd', { side: 'left', in: 3, bottom: 6, size: legend ? 9 : 5.4, width: 66, look: 'ink' })],
      }
    }
    case 'came-back': {
      return {
        ...base, scene: 'came-back', moment: 'came-back',
        words: [big(['You came', 'back'], { side: 'left', in: 4, top: 7, size: 7.6, width: 40 }), small(['You reached the new goal.', `You survived ${survived} of ${ROUNDS} rounds.`], { side: 'left', in: 4, top: 26, size: 2.8, width: 34 })],
      }
    }
    case 'ended': {
      const best = [...today.slice(0, rank <= 3 ? 3 : 2), ...(rank > 3 ? [{ badge: run.runner, survived, rank }] : [])]
      // Every line is a game of the same player, who never got a name.
      const entries = alone ? best.map((entry) => ({ ...entry, badge: { ...entry.badge, name: entry.rank === rank ? 'This game' : 'Earlier game' } })) : best
      return {
        ...base, scene: 'ended', moment: 'run-ended', table: alone && entries.length < 2 ? null : { title: alone ? null : 'Today’s best', entries, yours: rank },
        words: [big(score, { side: 'right', in: 5, top: 3.4, size: 11, width: 38 }), big(survived >= 6 ? 'So close' : alone ? 'They fooled you' : 'The crowd got you', { side: 'right', in: 5, top: 19, size: 4.4, width: 32, look: 'paper' })],
      }
    }
  }
}
