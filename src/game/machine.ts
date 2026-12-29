/**
 * The rules. `step` takes the booth as it is, one command, the time and a random source, and gives back the booth as it becomes.
 * It gives back the very same object when the command changes nothing.
 */
import { ROUNDS, type Guess, type HelpAction, type HostMessage, type PhoneMessage, type Side, type Tap } from './contract'
import { newBadge, SPIRITS } from './names'
import { goalOf, isSafe, revealOf, standings, survivedIn } from './scoring'
import {
  ANSWER_MS, BOOTH_PACE, CROWD_SEATS, GOAL_LOST_MS, REPLACE_AFTER_MS, SETTLE_MS,
  type Command, type DayRun, type Pace, type Person, type PersonId, type Pick, type Random, type Result, type RunStage, type RunState, type Speech, type StageBody, type State, type Voice,
} from './state'

const SPIRIT_LIES = 0.5
const SPIRIT_EYES_ON_SAFE = 0.6
/** After this many people pass or drop out in one round the giant picks a spirit, so a shy crowd can't hold up the queue. */
const MOST_REPLACED = 5
const REPLACED_NOTICE_MS = 4000
const GONE_AFTER_MS = 180_000
const DROP_WINDOW_MS = 10_000
const PAUSE_AFTER_DROP_MS = 5000
/** After a restart every phone has to find the server again, so nobody counts as missing at first. */
const RESTART_GRACE_MS = 10_000
const RESTART_ANSWER_MS = 20_000
/** Far more runs than a day holds. Past it the lowest result is dropped, so the saved list can't grow for ever. */
const MOST_RUNS_KEPT = 500
/** Below the number of names, so a newcomer always gets one of their own. Nobody is refused: the longest gone is forgotten. */
const MOST_REMEMBERED = 900

export function newBooth(now: number, pace: Pace = BOOTH_PACE): State {
  return { version: 1, pace, people: {}, recent: [], today: [], stage: { kind: 'lobby', next: null, at: now, from: 1 }, paused: null, grace: now }
}

export function step(state: State, command: Command, now: number, random: Random): State {
  // After a sleep every deadline looks long past, so the pause has to come before the timers.
  const onTime = command.kind === 'slept' ? state : runTimers(state, now, random)
  const after = runTimers(obey(onTime, command, now, random), now, random)
  return after === state ? state : { ...after, version: state.version + 1 }
}

function obey(state: State, command: Command, now: number, random: Random): State {
  switch (command.kind) {
    case 'connect': return state.people[command.id] ? seen(state, command.id, now) : join(state, command.id, now, random)
    case 'seen': return seen(state, command.id, now)
    case 'lost': return lost(state, command.id, command.since, true)
    case 'phone': return state.people[command.id] ? phone(state, command.id, command.tap, now, random) : state
    case 'host': return host(state, command.tap, now, random)
    case 'restarted': return restarted(state, command.connected, now)
    case 'slept': return slept(state, command.since, now)
    case 'tick': return state
  }
}

// ---------------------------------------------------------------- small helpers

const toss = (random: Random): Side => (random() < 0.5 ? 'left' : 'right')
export const other = (side: Side): Side => (side === 'left' ? 'right' : 'left')
const anyOf = <T>(list: readonly T[], random: Random): T | undefined => list[Math.floor(random() * list.length)]

const enter = (state: State, stage: StageBody, now: number): State => ({ ...state, stage: { ...stage, at: now, from: state.version + 1 } })

const update = (state: State, id: PersonId, change: Partial<Person>): State => {
  const person = state.people[id]
  return person ? { ...state, people: { ...state.people, [id]: { ...person, ...change } } } : state
}

const updateAll = (state: State, change: (person: Person, id: PersonId) => Person): State =>
  ({ ...state, people: Object.fromEntries(Object.entries(state.people).map(([id, person]) => [id, change(person, id)])) })

export const isAwake = (state: State, id: PersonId): boolean => {
  const person = state.people[id]
  return person !== undefined && person.away === null && person.admittedAt !== null
}

const awakeIds = (state: State): PersonId[] => Object.keys(state.people).filter((id) => isAwake(state, id))

export const spiritCount = (awakeCrowd: number): number => Math.max(0, CROWD_SEATS - awakeCrowd)

/** The QR code is open between rounds and between games. */
const doorsOpen = (stage: StageBody): boolean => ['lobby', 'board', 'ending', 'handover'].includes(stage.kind)

const letEveryoneIn = (state: State, now: number): State =>
  Object.values(state.people).some((person) => person.admittedAt === null)
    ? updateAll(state, (person) => (person.admittedAt === null ? { ...person, admittedAt: now } : person))
    : state

// ---------------------------------------------------------------- coming and going

function join(state: State, id: PersonId, now: number, random: Random): State {
  const room = makeRoom(state)
  const badge = newBadge(new Set(Object.values(room.people).map((person) => person.badge.name)), random)
  const person: Person = { badge, admittedAt: doorsOpen(room.stage) ? now : null, away: null, volunteered: false, points: 0, chances: 0, lot: random(), timesPicked: 0 }
  return { ...room, people: { ...room.people, [id]: person } }
}

function makeRoom(state: State): State {
  const entries = Object.entries(state.people)
  if (entries.length < MOST_REMEMBERED) return state
  const { stage } = state
  const busy = new Set<PersonId | null>([
    'run' in stage ? stage.run.runner : null,
    'who' in stage ? stage.who : null,
    stage.kind === 'spinning' && stage.pick.kind === 'person' ? stage.pick.id : null,
    stage.kind === 'faceoff' ? voiceId(stage.speech.voice) : null,
    stage.kind === 'lobby' ? stage.next : null,
  ])
  const [longestGone] = entries.filter(([id, person]) => person.away && !busy.has(id)).sort(([, a], [, b]) => a.away!.since - b.away!.since)
  if (!longestGone) return state
  const { [longestGone[0]]: _forgotten, ...people } = state.people
  return { ...state, people }
}

function seen(state: State, id: PersonId, now: number): State {
  if (!state.people[id]?.away) return state
  const back = update(state, id, { away: null })
  const { stage } = back
  if (!('run' in stage) || stage.run.replaced[id] !== null) return back
  return { ...back, stage: { ...stage, run: { ...stage.run, replaced: { ...stage.run.replaced, [id]: now } } } }
}

const lost = (state: State, id: PersonId, since: number, silent: boolean): State =>
  state.people[id]?.away === null ? update(state, id, { away: { since, silent, gone: false } }) : state

function restarted(state: State, connected: readonly PersonId[], now: number): State {
  const here = new Set(connected)
  const missing = Object.keys(state.people).filter((id) => state.people[id]?.away === null && !here.has(id))
  if (missing.length === 0) return state
  const marked = missing.reduce((next, id) => lost(next, id, now, true), { ...state, grace: now + RESTART_GRACE_MS })
  const { stage } = marked
  return 'deadline' in stage ? { ...marked, stage: { ...stage, deadline: Math.max(stage.deadline, now + RESTART_ANSWER_MS) } } : marked
}

/** Pauses from the moment the computer fell asleep, so RESUME gives everybody the time they had left. */
function slept(state: State, since: number, now: number): State {
  if (state.paused) return state
  if (!isLive(state)) return { ...state, grace: now + RESTART_GRACE_MS }
  return pause(state, 'slept', now, Math.max(since, state.stage.at))
}

// ---------------------------------------------------------------- what phones may do

function phone(before: State, id: PersonId, tap: Tap<PhoneMessage>, now: number, random: Random): State {
  const { message } = tap
  if (message.kind === 'hidden') return lost(before, id, now, false)
  const state = seen(before, id, now)
  const { stage } = state
  if (message.kind === 'here' || state.paused || !isFresh(tap.version, state, stage, now)) return state

  switch (message.kind) {
    case 'volunteer':
      return stage.kind === 'lobby' && stage.next === null && state.people[id]?.volunteered !== message.want ? update(state, id, { volunteered: message.want }) : state
    case 'accept-pick':
      return stage.kind === 'called' && stage.who === id
        ? enter(state, { kind: 'secret', run: stage.run, who: id, safe: toss(random), deadline: stage.deadline }, now)
        : state
    case 'pass-pick':
      return (stage.kind === 'called' || stage.kind === 'secret') && stage.who === id ? replace(state, stage.run, id, now) : state
    case 'say': {
      if (stage.kind !== 'secret' || stage.who !== id) return state
      return faceOff(state, stage.run, { voice: { kind: 'person', id, badge: state.people[id]!.badge }, says: message.side, safe: stage.safe }, now)
    }
    case 'guess':
      return stage.kind === 'faceoff' && mayGuess(state, id) && stage.guesses[id] !== message.guess
        ? { ...state, stage: { ...stage, guesses: { ...stage.guesses, [id]: message.guess } } }
        : state
    case 'choose':
      return stage.kind === 'faceoff' && stage.run.runner === id && stage.choice === null ? { ...state, stage: { ...stage, choice: { side: message.side, at: now } } } : state
    case 'accept-run':
      return stage.kind === 'handover' && stage.who === id ? enter(state, { kind: 'lobby', next: id, asked: { run: stage.run, declined: stage.declined } }, now) : state
    case 'pass-run':
      return stage.kind === 'handover' && stage.who === id ? offerNext(state, stage.run, [...stage.declined, id], now) : state
  }
}

const isFresh = (version: number, state: State, since: { readonly from: number; readonly at: number }, now: number): boolean =>
  version >= since.from && version <= state.version && now - since.at >= SETTLE_MS

const voiceId = (voice: Voice): PersonId | null => (voice.kind === 'person' ? voice.id : null)

export function mayGuess(state: State, id: PersonId): boolean {
  const { stage } = state
  if (stage.kind !== 'faceoff' || state.people[id]?.admittedAt === null) return false
  return id !== stage.run.runner && id !== voiceId(stage.speech.voice) && !(id in stage.run.replaced)
}

/** Whether a guess from them can still come. A phone that is locked can't send one, but one that was sent before counts. */
export const canGuess = (state: State, id: PersonId): boolean =>
  mayGuess(state, id) && (isAwake(state, id) || (state.stage.kind === 'faceoff' && id in state.stage.guesses))

// ---------------------------------------------------------------- what the host may do

function host(state: State, tap: Tap<HostMessage>, now: number, random: Random): State {
  const { stage } = state
  const { message } = tap
  const fresh = isFresh(tap.version, state, state.paused ?? stage, now)
  if (message.kind === 'pause') return canPause(state) ? pause(state, 'host', now) : state
  if (message.kind === 'help') {
    // HELP is held for a second or more, so it is never half of a double tap. But if somebody else has just been asked, the host doesn't mean them.
    const meant = fresh || message.action !== 'ask-next-guesser'
    return meant && helpActions(state).includes(message.action) ? help(state, message.action, now) : state
  }
  if (!fresh) return state
  if (message.kind === 'resume') return state.paused ? resume(state, now) : state
  if (state.paused) return state

  switch (stage.kind) {
    case 'lobby': return start(state, now, random)
    case 'opening': return enter(state, { kind: 'rule', run: stage.run }, now)
    case 'rule': return pickSomeone(state, stage.run, now, random)
    case 'faceoff': return stage.choice ? reveal(state, stage, stage.choice.side, now) : state
    case 'board': return stage.run.played.length === ROUNDS ? enter(state, { kind: 'ending', run: stage.run }, now) : nextRound(state, stage.run, now)
    case 'ending': return offerNext(state, stage.run, [], now)
    default: return state
  }
}

const isLive = (state: State): boolean => 'run' in state.stage && state.stage.kind !== 'ending' && state.stage.kind !== 'handover'
export const canPause = (state: State): boolean => isLive(state) && state.paused === null

export function helpActions(state: State): readonly HelpAction[] {
  const { stage } = state
  const actions: HelpAction[] = []
  if (!state.paused && (stage.kind === 'called' || stage.kind === 'secret')) actions.push('pick-again')
  if (isLive(state)) actions.push('hand-over')
  if (stage.kind === 'handover' || nextIsAway(state)) actions.push('ask-next-guesser')
  return [...actions, 'reset-booth']
}

function help(state: State, action: HelpAction, now: number): State {
  const { stage } = state
  switch (action) {
    case 'pick-again': return stage.kind === 'called' || stage.kind === 'secret' ? replace(state, stage.run, stage.who, now) : state
    case 'hand-over': return 'run' in stage ? offerNext(letEveryoneIn(record({ ...state, paused: null }, stage.run), now), stage.run, [], now) : state
    case 'ask-next-guesser':
      if (stage.kind === 'handover') return offerNext(state, stage.run, [...stage.declined, stage.who], now)
      return stage.kind === 'lobby' && stage.next !== null && stage.asked ? offerNext(state, stage.asked.run, [...stage.asked.declined, stage.next], now) : state
    case 'reset-booth': {
      const cleared = updateAll({ ...state, paused: null, recent: [], today: [] }, (person) => ({ ...person, admittedAt: person.admittedAt ?? now, points: 0, volunteered: false }))
      return enter(cleared, { kind: 'lobby', next: null }, now)
    }
  }
}

const pause = (state: State, why: NonNullable<State['paused']>['why'], now: number, at = now): State => ({ ...state, paused: { why, at, from: state.version + 1 } })

/** The clocks stood still during the pause, so every deadline moves by as long as it lasted. */
function resume(state: State, now: number): State {
  const { stage, paused } = state
  if (!paused) return state
  const by = now - paused.at
  const shifted = {
    ...stage,
    ...('until' in stage ? { until: stage.until + by } : {}),
    ...('deadline' in stage ? { deadline: stage.deadline + by } : {}),
    at: stage.at + by,
    from: state.version + 1,
  }
  return { ...state, paused: null, grace: now, stage: shifted }
}

// ---------------------------------------------------------------- one game

/** The next runner said yes, and now their phone is locked or lost. Most likely they are walking to the big screen. */
const nextIsAway = ({ stage, people }: State): boolean => stage.kind === 'lobby' && stage.next !== null && people[stage.next]?.away !== null

/** Who START would draw from, best group first. Nobody takes the place of a next runner whose phone is locked. */
export function startPool(state: State): { readonly from: 'next' | 'volunteers' | 'everyone' | 'nobody'; readonly ids: readonly PersonId[] } {
  const { stage } = state
  if (stage.kind === 'lobby' && stage.next !== null) return { from: 'next', ids: isAwake(state, stage.next) ? [stage.next] : [] }
  const awake = awakeIds(state)
  const rested = (ids: PersonId[]) => { const fresh = ids.filter((id) => !state.recent.includes(id)); return fresh.length > 0 ? fresh : ids }
  const volunteers = awake.filter((id) => state.people[id]?.volunteered)
  if (volunteers.length > 0) return { from: 'volunteers', ids: rested(volunteers) }
  return awake.length > 0 ? { from: 'everyone', ids: rested(awake) } : { from: 'nobody', ids: [] }
}

function start(state: State, now: number, random: Random): State {
  const runner = anyOf(startPool(state).ids, random)
  if (runner === undefined) return state
  const lastRun = state.today.at(-1)
  const reset = updateAll(state, (person) => ({ ...person, points: 0, chances: 0, lot: random(), timesPicked: 0, volunteered: false }))
  const run: RunState = { runner, badge: state.people[runner]!.badge, played: [], replaced: {}, spiritPicks: Array<number>(CROWD_SEATS).fill(0) }
  return enter({
    ...reset,
    recent: [runner, ...state.recent].slice(0, 2),
    today: lastRun && now - lastRun.at > state.pace.newDayAfter ? [] : state.today,
  }, { kind: 'opening', run }, now)
}

/** Goes straight into this person's game, for solo play where there is nobody to offer it to. Somebody who plays `again` has just seen the opening and the rule, so round one comes at once. */
export function playAlone(state: State, id: PersonId, now: number, random: Random, again = false): State {
  const started = start(enter(state, { kind: 'lobby', next: id }, now), now, random)
  const { stage } = started
  const begun = again && stage.kind === 'opening' ? enter(started, { kind: 'new-round', run: stage.run, until: now + state.pace.newRound }, now) : started
  return { ...begun, version: state.version + 1 }
}

interface Seat { readonly pick: Pick; readonly name: string; readonly times: number }

function pickSomeone(state: State, run: RunState, now: number, random: Random): State {
  const crowd = awakeIds(state).filter((id) => id !== run.runner)
  const seats: Seat[] = []
  for (const id of crowd) if (!(id in run.replaced)) seats.push({ pick: { kind: 'person', id }, name: state.people[id]!.badge.name, times: state.people[id]!.timesPicked })
  seats.push(...spiritSeats(run).slice(0, spiritCount(crowd.length)))
  return seats.length === 0 || Object.keys(run.replaced).length >= MOST_REPLACED ? pickSpirit(state, run, now, random) : pickFrom(seats, state, run, now, random)
}

const spiritSeats = (run: RunState): readonly Seat[] => SPIRITS.slice(0, CROWD_SEATS).map(({ name }, index) => ({ pick: { kind: 'spirit', index }, name, times: run.spiritPicks[index] ?? 0 }))

/** Nobody in the crowd will answer. Spirits always do, however many people are playing. */
const pickSpirit = (state: State, run: RunState, now: number, random: Random): State => pickFrom(spiritSeats(run), state, run, now, random)

/** The names spin, and stop on somebody who was picked least often. */
function pickFrom(seats: readonly Seat[], state: State, run: RunState, now: number, random: Random): State {
  const fewest = Math.min(...seats.map((seat) => seat.times))
  const { pick, times } = anyOf(seats.filter((seat) => seat.times === fewest), random)!
  const counted = pick.kind === 'person' ? update(state, pick.id, { timesPicked: times + 1 }) : state
  const nextRun = pick.kind === 'spirit' ? { ...run, spiritPicks: run.spiritPicks.map((before, index) => (index === pick.index ? before + 1 : before)) } : run
  const spin = Array.from({ length: Math.min(12, seats.length) }, () => anyOf(seats, random)!.name)
  return enter(counted, { kind: 'spinning', run: nextRun, pick, spin, until: now + state.pace.spinning }, now)
}

/** Any secret they saw dies with the old stage. The next speaker gets a fresh toss. After somebody's whole minute has gone, that is a `spirit`: nobody waits twice. */
function replace(state: State, run: RunState, id: PersonId, now: number, spirit = false): State {
  const told = state.people[id]?.away ? null : now
  return enter(state, { kind: 'searching', run: { ...run, replaced: { ...run.replaced, [id]: told } }, until: now + state.pace.searching, spirit }, now)
}

const faceOff = (state: State, run: RunState, speech: Speech, now: number): State => enter(state, { kind: 'faceoff', run, speech, guesses: {}, choice: null }, now)

function spiritAnswers(state: State, run: RunState, index: number, now: number, random: Random): State {
  const safe = toss(random)
  const says = random() < SPIRIT_LIES ? other(safe) : safe
  const eyes = random() < SPIRIT_EYES_ON_SAFE ? safe : other(safe)
  return faceOff(state, run, { voice: { kind: 'spirit', index, eyes }, says, safe }, now)
}

function reveal(state: State, stage: Extract<StageBody, { kind: 'faceoff' }>, choice: Side, now: number): State {
  const { run, speech, guesses } = stage
  const answer: Guess = speech.says === speech.safe ? 'truth' : 'lie'
  const played = { says: speech.says, safe: speech.safe, choice, at: now }
  const fell = !isSafe(played)
  const scored = updateAll(state, (person, id) => {
    const spoke = voiceId(speech.voice) === id
    if (!spoke && !canGuess(state, id)) return person
    const point = guesses[id] === answer || (fell && spoke)
    return { ...person, chances: person.chances + 1, points: person.points + (point ? 1 : 0) }
  })
  const all = Object.values(guesses)
  const correct = all.filter((guess) => guess === answer).length
  const result: Result = { ...played, voice: speech.voice, guesses, correct, wrong: all.length - correct }
  const after = [...run.played, played]
  return enter(scored, { kind: 'leap', run: { ...run, played: after }, result, until: now + revealOf(after, state.pace.alone).told }, now)
}

function nextRound(state: State, last: RunState, now: number): State {
  const run = { ...last, replaced: {} }
  const falls = run.played.length - survivedIn(run.played)
  const justFell = !isSafe(run.played.at(-1)!)
  const goal = goalOf(run.played)
  const stands = goal.kind === 'play-on' && goal.justNow ? Math.max(state.pace.newRound, GOAL_LOST_MS) : state.pace.newRound
  return falls === 2 && justFell && goal.kind !== 'win'
    ? enter(state, { kind: 'comeback', run, until: now + state.pace.comeback }, now)
    : enter(state, { kind: 'new-round', run, until: now + stands }, now)
}

export const byRank = (runs: readonly DayRun[]): readonly DayRun[] => [...runs].sort((a, b) => b.survived - a.survived || a.at - b.at)

/** Puts a finished run on today's board. A run that was cut short is left off, and doing it twice changes nothing. */
function record(state: State, run: RunState): State {
  const last = run.played.at(-1)
  if (!last || run.played.length < ROUNDS || state.today.some((entry) => entry.at === last.at)) return state
  const today = [...state.today, { badge: run.badge, survived: survivedIn(run.played), at: last.at }]
  const lowest = byRank(today).at(-1)
  return { ...state, today: today.length > MOST_RUNS_KEPT ? today.filter((entry) => entry !== lowest) : today }
}

/** Offers the next game to the best guesser. People who ran lately come last, and whoever just ran comes very last. */
function offerNext(state: State, run: RunState, declined: readonly PersonId[], now: number): State {
  const ranked = [...standings(state, run.runner).map(([id]) => id), run.runner].filter((id) => isAwake(state, id) && !declined.includes(id))
  const rested = ranked.filter((id) => !state.recent.includes(id))
  const asked = rested.length > 0 ? rested : ranked
  const [who] = asked
  if (who === undefined) return enter(state, { kind: 'lobby', next: null }, now)
  const drawn = who !== run.runner && asked.some((id) => id !== who && id !== run.runner && state.people[id]!.points === state.people[who]!.points)
  return enter(state, { kind: 'handover', run, who, declined, drawn }, now)
}

// ---------------------------------------------------------------- everything that happens by itself

interface Timer {
  readonly at: number
  readonly run: (state: State, now: number, random: Random) => State
}

const NEEDS_NOBODY = new Set<StageBody['kind']>(['lobby', 'leap', 'fall', 'board', 'ending', 'handover'])

/** Every deadline in the game, with what it does. The server's alarm is set from the same list, so the two can't disagree. */
function timers(state: State): readonly Timer[] {
  if (state.paused) return []
  const { stage } = state
  const list: Timer[] = []
  const missingSince = (id: PersonId): number | null => {
    const away = state.people[id]?.away
    return away ? Math.max(away.since, state.grace) : null
  }

  for (const [id, person] of Object.entries(state.people)) {
    if (person.away && !person.away.gone) list.push({ at: person.away.since + GONE_AFTER_MS, run: (now) => update(now, id, { away: { ...person.away!, gone: true } }) })
  }

  if (stage.kind === 'handover') {
    const since = missingSince(stage.who)
    if (since !== null) list.push({ at: since + REPLACE_AFTER_MS, run: (s, now) => offerNext(s, stage.run, [...stage.declined, stage.who], now) })
    return list
  }
  if (!('run' in stage)) return list
  const live: RunStage = stage

  if (!NEEDS_NOBODY.has(live.kind)) {
    const decided = live.kind === 'faceoff' && live.choice !== null
    const runnerMissing = missingSince(live.run.runner)
    if (runnerMissing !== null && !decided) list.push({ at: runnerMissing + REPLACE_AFTER_MS, run: (s, now) => pause(s, 'runner', now) })
    const dropped = manyDropped(state)
    if (dropped !== null) list.push({ at: dropped + PAUSE_AFTER_DROP_MS, run: (s, now) => pause(s, 'network', now) })
  }

  switch (live.kind) {
    case 'comeback': list.push({ at: live.until, run: (s, now) => enter(s, { kind: 'new-round', run: live.run, until: now + s.pace.newRound }, now) }); break
    case 'new-round': list.push({ at: live.until, run: (s, now, random) => pickSomeone(s, live.run, now, random) }); break
    case 'searching': list.push({ at: live.until, run: (s, now, random) => (live.spirit ? pickSpirit : pickSomeone)(s, live.run, now, random) }); break
    case 'spinning': list.push({ at: live.until, run: (s, now) => spinStops(s, live, now) }); break
    case 'spirit': list.push({ at: live.until, run: (s, now, random) => spiritAnswers(s, live.run, live.index, now, random) }); break
    case 'called':
    case 'secret': {
      list.push({ at: live.deadline, run: (s, now) => replace(s, live.run, live.who, now, true) })
      const since = missingSince(live.who)
      if (since !== null) list.push({ at: since + REPLACE_AFTER_MS, run: (s, now) => replace(s, live.run, live.who, now) })
      break
    }
    case 'faceoff':
      for (const [id, told] of Object.entries(live.run.replaced)) {
        if (told !== null) list.push({ at: Math.max(told, live.at - REPLACED_NOTICE_MS) + REPLACED_NOTICE_MS, run: (s) => backToTheCrowd(s, id) })
      }
      break
    case 'leap': {
      const { told, over } = revealOf(live.run.played, state.pace.alone)
      list.push({ at: live.until, run: (s, now) => enter(s, { kind: 'fall', run: live.run, result: live.result, until: now + over - told }, now) })
      break
    }
    case 'fall': list.push({ at: live.until, run: (s, now) => letEveryoneIn(record(enter(s, { kind: 'board', run: live.run, result: live.result }, now), live.run), now) }); break
  }
  return list
}

/** The moment the last of many phones went silent together, or `null`. Locked phones don't count: that isn't a network problem. */
function manyDropped(state: State): number | null {
  const present = Object.values(state.people).filter((person) => person.admittedAt !== null && !person.away?.gone)
  const silent = present.flatMap((person) => (person.away?.silent && person.away.since >= state.grace ? [person.away.since] : []))
  const latest = Math.max(...silent)
  const together = silent.filter((since) => since > latest - DROP_WINDOW_MS).length
  return together >= Math.max(5, present.length / 2) ? latest : null
}

function spinStops(state: State, stage: Extract<StageBody, { kind: 'spinning' }>, now: number): State {
  const { run, pick, spin } = stage
  if (pick.kind === 'spirit') return enter(state, { kind: 'spirit', run, index: pick.index, until: now + state.pace.spirit }, now)
  if (!isAwake(state, pick.id)) return replace(state, run, pick.id, now)
  return enter(state, { kind: 'called', run, who: pick.id, spin, deadline: now + ANSWER_MS }, now)
}

function backToTheCrowd(state: State, id: PersonId): State {
  const { stage } = state
  if (!('run' in stage)) return state
  const { [id]: _told, ...replaced } = stage.run.replaced
  return { ...state, stage: { ...stage, run: { ...stage.run, replaced } } }
}

function runTimers(state: State, now: number, random: Random): State {
  let current = state
  for (;;) {
    const due = timers(current).filter((timer) => timer.at <= now)
    if (due.length === 0) return current
    current = due.reduce((first, timer) => (timer.at < first.at ? timer : first)).run(current, now, random)
  }
}

/** When something will next happen by itself. */
export function nextTimer(state: State): number | null {
  const times = timers(state).map((timer) => timer.at)
  return times.length > 0 ? Math.min(...times) : null
}
