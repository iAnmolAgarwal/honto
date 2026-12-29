/**
 * What every device may see and say. The server owns the game and sends each device its own view.
 * A view never carries something its owner may not know: who will fall, how others guessed, what the runner locked.
 */

export type Side = 'left' | 'right'
export type Guess = 'truth' | 'lie'
export type Mark = 'safe' | 'fell'

export const ROUNDS = 10
export const WIN_AT = 9

/** How a person appears to others. Names are given by the game, so nobody can type a rude one. */
export interface Badge {
  readonly name: string
  readonly colour: string
}

export type Goal =
  | { readonly kind: 'win' }
  | { readonly kind: 'comeback'; readonly needed: number; readonly left: number }
  | { readonly kind: 'no-more-falls'; readonly left: number }
  /** Neither the win nor the goal after the second fall can be reached any more. `justNow`: since the last round. */
  | { readonly kind: 'play-on'; readonly left: number; readonly justNow: boolean }

/** The strip at the bottom of the big screen. During `reveal` it still shows the score from before, so it can't spoil the fall. */
export interface Run {
  readonly runner: Badge
  readonly marks: readonly Mark[]
  /** 1 to 10. The round being played, or the last one played once the run is over. */
  readonly round: number
  readonly goal: Goal
}

/** Who is talking to the runner. Only a spirit has eyes that can give it away. */
export type Speaker =
  | { readonly kind: 'person'; readonly badge: Badge }
  | { readonly kind: 'spirit'; readonly badge: Badge; readonly eyes: Side }

/** Public only from REVEAL onwards. */
export interface Outcome {
  readonly speaker: Speaker
  readonly says: Side
  readonly choice: Side
  readonly safe: Side
  readonly truthful: boolean
  readonly mark: Mark
}

export interface Standing {
  readonly badge: Badge
  readonly points: number
  /** 1 is best. Equal points share a place. */
  readonly place: number
}

export interface DayEntry {
  readonly badge: Badge
  readonly survived: number
  readonly rank: number
}

export type Ending = 'legend' | 'win' | 'came-back' | 'ended'

// ---------------------------------------------------------------- the big screen

export type ScreenView =
  | { readonly kind: 'title'; readonly joinUrl: string }
  | { readonly kind: 'lobby'; readonly people: number; readonly spirits: number; readonly colours: readonly string[]; readonly joinUrl: string }
  | { readonly kind: 'opening'; readonly run: Run }
  | { readonly kind: 'rule'; readonly run: Run }
  | { readonly kind: 'picking'; readonly run: Run; readonly picked: Badge; readonly spin: readonly string[] }
  | { readonly kind: 'searching'; readonly run: Run }
  /** Somebody in the crowd was picked and hasn't tapped I'M HERE. `limit` is how many milliseconds they have from the start of this view. */
  | { readonly kind: 'called'; readonly run: Run; readonly picked: Badge; readonly limit: number }
  /** A spirit has no `limit`, because it always answers. */
  | { readonly kind: 'secret'; readonly run: Run; readonly picked: Badge; readonly limit: number | null }
  /** `chosen` says that the runner has locked a tower, never which one. The host's phone says it at the same moment. */
  | { readonly kind: 'faceoff'; readonly run: Run; readonly speaker: Speaker; readonly says: Side; readonly chosen: boolean }
  | { readonly kind: 'reveal'; readonly run: Run; readonly outcome: Outcome }
  | { readonly kind: 'board'; readonly run: Run; readonly outcome: Outcome; readonly correct: number; readonly wrong: number; /* people only */ readonly leaders: readonly Standing[]; readonly joinUrl: string }
  | { readonly kind: 'comeback'; readonly run: Run }
  | { readonly kind: 'new-round'; readonly run: Run }
  | { readonly kind: 'ending'; readonly run: Run; readonly ending: Ending; readonly survived: number; readonly rank: number; readonly today: readonly DayEntry[] }
  | { readonly kind: 'handover'; readonly next: Badge; readonly points: number; /* others had as many, so it was drawn by lot */ readonly drawn: boolean }
  | { readonly kind: 'paused' }

// ---------------------------------------------------------------- the leaderboard on its own monitor

export interface LeaderboardView {
  readonly kind: 'leaderboard'
  /** Today's best runners in order, at most 50. */
  readonly today: readonly DayEntry[]
  /** How many runs were finished today. */
  readonly runs: number
  readonly live: Run | null
  readonly joinUrl: string
}

// ---------------------------------------------------------------- phones

export type PhoneView =
  | { readonly kind: 'lobby'; readonly you: Badge; readonly runner: 'open' | 'you' | 'someone-else'; readonly volunteered: boolean }
  | { readonly kind: 'rule'; readonly you: Badge; readonly role: 'crowd' | 'runner' }
  | { readonly kind: 'wait-for-round'; readonly you: Badge }
  | { readonly kind: 'watch'; readonly you: Badge; readonly role: 'crowd' | 'runner'; readonly picked: Badge }
  | { readonly kind: 'picked'; readonly you: Badge; readonly deadline: number }
  | { readonly kind: 'secret'; readonly you: Badge; readonly safe: Side; readonly habit: Habit | null; readonly deadline: number }
  | { readonly kind: 'said'; readonly you: Badge; readonly says: Side }
  | { readonly kind: 'replaced'; readonly you: Badge }
  | { readonly kind: 'guess'; readonly you: Badge; readonly speaker: Speaker; readonly says: Side; readonly yours: Guess | null }
  | { readonly kind: 'guesses-closed'; readonly you: Badge; readonly yours: Guess | null }
  | { readonly kind: 'choose'; readonly you: Badge; readonly speaker: Speaker; readonly says: Side; readonly yours: Side | null }
  | { readonly kind: 'round-result'; readonly you: Badge; readonly role: ResultRole; readonly outcome: Outcome }
  | { readonly kind: 'rank'; readonly you: Badge; readonly place: number; readonly points: number; readonly outOf: number; readonly last: ResultRole }
  /** The second fall has just given the runner another goal. `round` is the next one. */
  | { readonly kind: 'new-goal'; readonly you: Badge; readonly role: 'crowd' | 'runner'; readonly runner: string; readonly goal: Goal; readonly round: number }
  | { readonly kind: 'next-round'; readonly you: Badge; readonly role: 'crowd' | 'runner'; readonly round: number; readonly goal: Goal }
  | { readonly kind: 'run-over'; readonly you: Badge; readonly role: 'crowd' | 'runner'; readonly ending: Ending; readonly survived: number; readonly points: number; /* rounds played */ readonly outOf: number; /* rounds in which this person could win a point */ readonly chances: number }
  | { readonly kind: 'offer'; readonly you: Badge; readonly points: number; readonly drawn: boolean }
  | { readonly kind: 'paused'; readonly you: Badge }

/** Shown to the picked person from round 3, so they can bluff against the runner's habit. */
export interface Habit {
  readonly ignored: number
  readonly of: number
}

export type ResultRole =
  | { readonly kind: 'runner' }
  | { readonly kind: 'picked'; readonly point: boolean }
  | { readonly kind: 'crowd'; readonly guess: Guess | null; readonly correct: boolean }

// ---------------------------------------------------------------- the host's tablet

/** One big button. A `null` command means the game is waiting for a person, not for the host. */
export interface HostView {
  readonly now: string
  readonly button: { readonly label: 'START' | 'NEXT' | 'REVEAL' | 'NEXT ROUND' | 'RESUME' | 'WAIT'; readonly command: 'next' | 'resume' | null }
  readonly note: string
  readonly warning: string | null
  /** For somebody who hosts for the first time and pressed HELP: what is happening, and what they can do. Two or three short sentences. */
  readonly explained: readonly string[]
  readonly canPause: boolean
  readonly help: readonly HelpAction[]
}

export type HelpAction = 'pick-again' | 'hand-over' | 'ask-next-guesser' | 'reset-booth'

// ---------------------------------------------------------------- what devices send

/** `here` and `hidden` say whether the page is on screen. `accept-pick` is the I'M HERE button. */
export type PhoneMessage =
  | { readonly kind: 'here' }
  | { readonly kind: 'hidden' }
  | { readonly kind: 'volunteer'; readonly want: boolean }
  | { readonly kind: 'accept-pick' }
  | { readonly kind: 'pass-pick' }
  | { readonly kind: 'say'; readonly side: Side }
  | { readonly kind: 'guess'; readonly guess: Guess }
  | { readonly kind: 'choose'; readonly side: Side }
  | { readonly kind: 'accept-run' }
  | { readonly kind: 'pass-run' }

export type HostMessage =
  | { readonly kind: 'next' }
  | { readonly kind: 'pause' }
  | { readonly kind: 'resume' }
  | { readonly kind: 'help'; readonly action: HelpAction }

export interface Envelope<View> {
  /** Goes up with every change. On one connection a device ignores anything older than what it shows. Start again from zero on a new one. */
  readonly version: number
  /** The server's clock, so a phone with a wrong clock still counts down correctly. */
  readonly serverNow: number
  /** How long ago the story on the big screen began, in milliseconds. A page that opens in the middle joins in there. */
  readonly elapsed: number
  readonly view: View
}

/** Sent back with every tap, so a double tap or a late one can't act on the wrong round. */
export interface Tap<Message> {
  readonly version: number
  readonly message: Message
}
