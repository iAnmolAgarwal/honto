/**
 * The only place that turns the booth's state into what a device may see.
 * `safe` leaves here in two cases only: to the person holding the secret, and to everyone once the host has pressed REVEAL.
 */
import { ROUNDS, type Badge, type DayEntry, type HostView, type LeaderboardView, type Outcome, type PhoneView, type ResultRole, type Run, type ScreenView, type Speaker } from './contract'
import { byRank, canGuess, canPause, helpActions, isAwake, mayGuess, spiritCount, startPool } from './machine'
import { SPIRITS } from './names'
import { endingOf, goalOf, habitOf, isSafe, marksOf, placeOf, revealOf, standings, survivedIn } from './scoring'
import { type DayRun, type Person, type PersonId, type Result, type RunStage, type RunState, type State, type Voice } from './state'

const spiritBadge = (index: number): Badge => SPIRITS[index]!

function speakerOf(voice: Voice): Speaker {
  switch (voice.kind) {
    case 'person': return { kind: 'person', badge: voice.badge }
    case 'spirit': return { kind: 'spirit', badge: spiritBadge(voice.index), eyes: voice.eyes }
  }
}

const outcomeOf = (result: Result): Outcome => ({
  speaker: speakerOf(result.voice),
  says: result.says,
  choice: result.choice,
  safe: result.safe,
  truthful: result.says === result.safe,
  mark: isSafe(result) ? 'safe' : 'fell',
})

const roundIsOver = (stage: RunStage): boolean => ['leap', 'fall', 'board', 'ending', 'handover'].includes(stage.kind)
const roundOf = (stage: RunStage): number => Math.max(1, stage.run.played.length + (roundIsOver(stage) ? 0 : 1))

function runView(stage: RunStage): Run {
  const falling = stage.kind === 'leap' || stage.kind === 'fall'
  const played = falling ? stage.run.played.slice(0, -1) : stage.run.played
  return { runner: stage.run.badge, marks: marksOf(played), round: roundOf(stage), goal: goalOf(played) }
}

const joined = (state: State): number => Object.values(state.people).filter((person) => !person.away?.gone).length
const awake = (state: State): number => Object.keys(state.people).filter((id) => isAwake(state, id)).length
/** One of the ten places is the runner's. */
const spirits = (state: State): number => spiritCount(Math.max(1, awake(state)) - 1)

const dayEntries = (today: readonly DayRun[], most: number): readonly DayEntry[] =>
  byRank(today).slice(0, most).map(({ badge, survived }, index) => ({ badge, survived, rank: index + 1 }))

function rankOf(today: readonly DayRun[], run: RunState): number {
  const survived = survivedIn(run.played)
  const at = run.played.at(-1)?.at ?? 0
  return 1 + today.filter((entry) => entry.survived > survived || (entry.survived === survived && entry.at < at)).length
}

// ---------------------------------------------------------------- big screen and leaderboard

export function screenView(state: State, joinUrl: string): ScreenView {
  const { stage } = state
  if (state.paused) return { kind: 'paused' }
  if (stage.kind === 'lobby') {
    const people = joined(state)
    if (people === 0) return { kind: 'title', joinUrl }
    const colours = Object.values(state.people).filter((person) => !person.away?.gone).map((person) => person.badge.colour)
    return { kind: 'lobby', people, spirits: spirits(state), colours, joinUrl }
  }
  const run = runView(stage)
  switch (stage.kind) {
    case 'opening':
    case 'rule':
    case 'comeback':
    case 'new-round':
    case 'searching': return { kind: stage.kind, run }
    case 'spinning': return { kind: 'picking', run, picked: stage.pick.kind === 'spirit' ? spiritBadge(stage.pick.index) : badgeOf(state, stage.pick.id), spin: stage.spin }
    case 'called':
    case 'secret': return { kind: stage.kind, run, picked: badgeOf(state, stage.who), limit: stage.deadline - stage.at }
    case 'spirit': return { kind: 'secret', run, picked: spiritBadge(stage.index), limit: null }
    case 'faceoff': return { kind: 'faceoff', run, speaker: speakerOf(stage.speech.voice), says: stage.speech.says, chosen: stage.choice !== null }
    case 'leap':
    case 'fall': return { kind: 'reveal', run, outcome: outcomeOf(stage.result) }
    case 'board': {
      const crowd = standings(state, stage.run.runner)
      const leaders = crowd.slice(0, 3).map(([, { badge, points }]) => ({ badge, points, place: placeOf(crowd, points) }))
      return { kind: 'board', run, outcome: outcomeOf(stage.result), correct: stage.result.correct, wrong: stage.result.wrong, leaders, joinUrl }
    }
    case 'ending': return { kind: 'ending', run, ending: endingOf(stage.run.played), survived: survivedIn(stage.run.played), rank: rankOf(state.today, stage.run), today: dayEntries(state.today, 10) }
    case 'handover': return { kind: 'handover', next: badgeOf(state, stage.who), points: state.people[stage.who]?.points ?? 0, drawn: stage.drawn }
  }
}

export function leaderboardView(state: State, joinUrl: string): LeaderboardView {
  const { stage } = state
  const over = stage.kind === 'ending' || stage.kind === 'handover' || (stage.kind === 'board' && stage.run.played.length === ROUNDS)
  const live = 'run' in stage && !over ? runView(stage) : null
  return { kind: 'leaderboard', today: dayEntries(state.today, 50), runs: state.today.length, live, joinUrl }
}

/** Whether there is anybody besides the runner. */
const hasCrowd = (state: State, run: RunState): boolean => standings(state, run.runner).length > 0
const badgeOf = (state: State, id: PersonId): Badge => state.people[id]!.badge

// ---------------------------------------------------------------- phones

export function phoneView(state: State, id: PersonId): PhoneView | null {
  const person = state.people[id]
  if (!person) return null
  const you = person.badge
  const { stage } = state
  if (state.paused) return { kind: 'paused', you }
  if (person.admittedAt === null) return { kind: 'wait-for-round', you }
  if (stage.kind === 'lobby') return { kind: 'lobby', you, runner: stage.next === null ? 'open' : stage.next === id ? 'you' : 'someone-else', volunteered: person.volunteered }

  const { run } = stage
  const role = run.runner === id ? 'runner' : 'crowd'
  const replaced = id in run.replaced
  const round = roundOf(stage)
  const { points } = person
  const newcomer = roundIsOver(stage) && role === 'crowd' && person.admittedAt >= (run.played.at(-1)?.at ?? Infinity)

  switch (stage.kind) {
    case 'opening':
    case 'rule': return { kind: 'rule', you, role }
    case 'comeback': return { kind: 'new-goal', you, role, runner: run.badge.name, goal: goalOf(run.played), round }
    case 'new-round':
    case 'searching':
    case 'spinning':
      if (replaced) return { kind: 'replaced', you }
      return round === 1 ? { kind: 'rule', you, role } : { kind: 'next-round', you, role, round, goal: goalOf(run.played) }
    case 'called':
      if (stage.who === id) return { kind: 'picked', you, deadline: stage.deadline }
      return replaced ? { kind: 'replaced', you } : { kind: 'watch', you, role, picked: badgeOf(state, stage.who) }
    case 'secret':
      if (stage.who === id) return { kind: 'secret', you, safe: stage.safe, habit: habitOf(run.played), deadline: stage.deadline }
      return replaced ? { kind: 'replaced', you } : { kind: 'watch', you, role, picked: badgeOf(state, stage.who) }
    case 'spirit': return replaced ? { kind: 'replaced', you } : { kind: 'watch', you, role, picked: spiritBadge(stage.index) }
    case 'faceoff': {
      const { voice, says } = stage.speech
      if (role === 'runner') return { kind: 'choose', you, speaker: speakerOf(voice), says, yours: stage.choice?.side ?? null }
      if (mayGuess(state, id)) return { kind: 'guess', you, speaker: speakerOf(voice), says, yours: stage.guesses[id] ?? null }
      return spokenFor(voice, id, says, you) ?? { kind: 'replaced', you }
    }
    case 'leap': {
      const { voice, says, choice, guesses } = stage.result
      if (role === 'runner') return { kind: 'choose', you, speaker: speakerOf(voice), says, yours: choice }
      return spokenFor(voice, id, says, you) ?? { kind: 'guesses-closed', you, yours: guesses[id] ?? null }
    }
    case 'fall': return { kind: 'round-result', you, role: resultRole(stage.result, id, role), outcome: outcomeOf(stage.result) }
    case 'board': {
      if (role === 'runner') return { kind: 'round-result', you, role: { kind: 'runner' }, outcome: outcomeOf(stage.result) }
      if (newcomer) return { kind: 'rule', you, role }
      const crowd = standings(state, run.runner)
      const place = crowd.some(([other]) => other === id) ? placeOf(crowd, points) : 0
      return { kind: 'rank', you, place, points, outOf: round, last: resultRole(stage.result, id, role) }
    }
    case 'handover':
      if (stage.who === id) return { kind: 'offer', you, points, drawn: stage.drawn }
      return newcomer ? { kind: 'rule', you, role } : runOver(run, person, role)
    case 'ending': return newcomer ? { kind: 'rule', you, role } : runOver(run, person, role)
  }
}

const runOver = (run: RunState, { badge, points, chances }: Person, role: 'crowd' | 'runner'): PhoneView =>
  ({ kind: 'run-over', you: badge, role, ending: endingOf(run.played), survived: survivedIn(run.played), points, outOf: run.played.length, chances })

/** What the picked person sees after answering. */
const spokenFor = (voice: Voice, id: PersonId, says: Outcome['says'], you: Badge): PhoneView | null => (voice.kind === 'person' && voice.id === id ? { kind: 'said', you, says } : null)

function resultRole(result: Result, id: PersonId, role: 'crowd' | 'runner'): ResultRole {
  if (role === 'runner') return { kind: 'runner' }
  if (result.voice.kind === 'person' && result.voice.id === id) return { kind: 'picked', point: !isSafe(result) }
  const guess = result.guesses[id] ?? null
  return { kind: 'crowd', guess, correct: guess === (result.says === result.safe ? 'truth' : 'lie') }
}

// ---------------------------------------------------------------- the host's tablet

interface Warning { readonly at: number; readonly text: string }

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** What the host is told in private if a stage drags on. */
function warnings(state: State): readonly Warning[] {
  const { stage } = state
  if (state.paused) return []
  const after = (ms: number, text: string): Warning => ({ at: stage.at + ms, text })
  switch (stage.kind) {
    case 'lobby': return startPool(state).ids.length > 0 ? [after(45_000, 'Enough people? Start, or wait for more.')] : []
    case 'opening': return [after(18_000, 'The opening is over. Press NEXT.')]
    case 'rule': return [after(15_000, 'Everyone has seen it. Press NEXT.')]
    case 'called': return [after(12_000, `Ask: who is ${badgeOf(state, stage.who).name}? Not here? HELP picks someone else.`)]
    case 'secret': return [{ at: stage.deadline - 30_000, text: 'Less than 30 seconds left. Do they need help?' }, { at: stage.deadline - 10_000, text: 'Less than 10 seconds left.' }]
    case 'faceoff':
      return stage.choice
        ? [{ at: stage.choice.at + 8000, text: 'Everyone is waiting. Press REVEAL.' }]
        : [after(25_000, `Ask ${stage.run.badge.name}: left or right?`)]
    case 'board': return [after(12_000, stage.run.played.length === ROUNDS ? 'Show the final score. Press NEXT.' : 'Ready for the next round?')]
    case 'ending': return [after(12_000, 'Ready for the next player? Press NEXT.')]
    case 'handover': return [after(20_000, `Ask: who is ${badgeOf(state, stage.who).name}? No answer? HELP asks the next guesser.`)]
    default: return []
  }
}

/** When the host's tablet next changes by itself. */
export function nextWarning(state: State, now: number): number | null {
  const later = warnings(state).map((warning) => warning.at).filter((at) => at > now)
  return later.length > 0 ? Math.min(...later) : null
}

export function hostView(state: State, now: number): HostView {
  const warning = warnings(state).filter((item) => item.at <= now).at(-1)?.text ?? null
  return { ...hostStage(state), warning, explained: explained(state), canPause: canPause(state), help: helpActions(state) }
}

function hostStage(state: State): Pick<HostView, 'now' | 'button' | 'note'> {
  const { stage } = state
  const press = (label: HostView['button']['label'], now: string, note: string) => ({ now, note, button: { label, command: label === 'RESUME' ? 'resume' : label === 'WAIT' ? null : 'next' } }) as const
  const reconnecting = (id: PersonId): boolean => !!state.people[id]?.away

  if (state.paused) {
    const runner = 'run' in stage ? stage.run : null
    if (runner && reconnecting(runner.runner)) return press('RESUME', `${runner.badge.name} lost the connection`, 'Nothing is lost. Did they leave? HELP ends this game.')
    if (state.paused.why === 'runner') return press('RESUME', `${runner?.badge.name} is back`, 'Nothing is lost')
    if (state.paused.why === 'slept') return press('RESUME', 'This computer was asleep', `Nothing is lost. ${awake(state)} awake now.`)
    if (state.paused.why === 'network') return press('RESUME', 'Many phones lost the connection', `${awake(state)} awake now. Check the network, then go on.`)
    return press('RESUME', 'Paused', 'Nothing is lost')
  }

  switch (stage.kind) {
    case 'lobby': {
      const pool = startPool(state)
      const now = `${joined(state)} joined, ${awake(state)} awake`
      const extra = spirits(state) > 0 ? ` ${count(spirits(state), 'spirit fills', 'spirits fill')} the empty places.` : ''
      switch (pool.from) {
        case 'nobody': return press('WAIT', now, joined(state) > 0 ? 'Every phone is asleep. Ask someone to unlock theirs.' : 'Someone has to scan the QR code first')
        case 'next': {
          const { name } = badgeOf(state, stage.next!)
          return pool.ids.length > 0 ? press('START', now, `${name} plays next.${extra}`) : press('WAIT', `Waiting for ${name}`, 'Their phone is locked. Ask them to unlock it. Not here? HELP asks the next guesser.')
        }
        case 'volunteers': {
          const volunteers = Object.keys(state.people).filter((id) => isAwake(state, id) && state.people[id]!.volunteered).length
          return press('START', now, `${count(volunteers, 'person wants', 'people want')} to play first. START picks one.${extra}`)
        }
        case 'everyone': return press('START', now, `Nobody asked to play first. START picks anyone who is awake.${extra}`)
      }
    }
    case 'opening': return press('NEXT', 'Opening', 'You can skip it at any time')
    case 'rule': return press('NEXT', 'Everyone has read it?', 'The giant picks someone')
    case 'comeback': return press('WAIT', 'Second fall: a new goal', 'The next round starts by itself')
    case 'new-round': return press('WAIT', `Round ${roundOf(stage)}`, 'The giant picks someone by itself')
    case 'searching': return press('WAIT', 'Finding another stranger', 'The giant is picking again by itself')
    case 'spinning': return press('WAIT', 'The giant is picking', 'It stops by itself')
    case 'called': {
      const { name } = badgeOf(state, stage.who)
      return reconnecting(stage.who)
        ? press('WAIT', `${name} is reconnecting`, 'Someone else is picked if they stay away')
        : press('WAIT', `Find ${name}`, 'They have to tap I’M HERE')
    }
    case 'secret': {
      const { name } = badgeOf(state, stage.who)
      return reconnecting(stage.who) ? press('WAIT', `${name} is reconnecting`, 'Someone else is picked if they stay away') : press('WAIT', `${name} is reading`, 'You can’t see the secret')
    }
    case 'spirit': return press('WAIT', `${spiritBadge(stage.index).name} is thinking`, 'A spirit answers by itself')
    case 'faceoff': {
      const able = Object.keys(state.people).filter((id) => canGuess(state, id)).length
      const guessed = `${Object.keys(stage.guesses).length} of ${able} have guessed`
      if (stage.choice) return press('REVEAL', `${stage.run.badge.name} has chosen`, `REVEAL closes the guesses. ${guessed}.`)
      const { voice } = stage.speech
      return press('WAIT', `${stage.run.badge.name} is choosing`, voice.kind === 'person' ? `Bring ${voice.badge.name} to the runner. They must look each other in the eye. ${guessed}.` : `${guessed}.`)
    }
    case 'leap':
    case 'fall': return press('WAIT', 'Watch the towers', 'The crowd’s result comes by itself')
    case 'board': {
      const fresh = Object.values(state.people).filter((person) => person.admittedAt !== null && person.admittedAt >= stage.at).length
      const now = fresh > 0 ? `${count(fresh, 'new person', 'new people')} joined` : 'New people can join now'
      return stage.run.played.length === ROUNDS ? press('NEXT', now, 'Shows the final score') : press('NEXT ROUND', now, 'Closes the QR code')
    }
    case 'ending': return press('NEXT', `${stage.run.badge.name} survived ${survivedIn(stage.run.played)} of ${ROUNDS}`, hasCrowd(state, stage.run) ? 'Offers the next game to the best guesser' : 'Offers another game')
    case 'handover': return press('WAIT', `Waiting for ${badgeOf(state, stage.who).name}`, 'They haven’t answered yet')
  }
}

function explained(state: State): readonly string[] {
  const { stage } = state
  if (state.paused) {
    return 'run' in stage && state.people[stage.run.runner]?.away
      ? [`${stage.run.badge.name}’s phone lost the connection.`, 'Ask them to open the page again. Then press RESUME.', 'Did they leave? Hold “End this game”.']
      : ['The game stands still on every screen.', 'Press RESUME to go on.']
  }
  switch (stage.kind) {
    case 'lobby': {
      const pool = startPool(state)
      if (pool.from === 'nobody') return joined(state) > 0 ? ['Every phone is asleep.', 'Ask the players to unlock theirs. Then press START.'] : ['Nobody has joined yet.', 'Players scan the code on the big screen with their phone.', 'Then press START.']
      if (pool.from !== 'next') return ['More players can still scan the code on the big screen.', 'Press START when you have enough. One of them becomes the runner.']
      const { name } = badgeOf(state, stage.next!)
      return pool.ids.length > 0 ? [`${name} plays next.`, 'Ask them to stand at the big screen. Then press START.'] : [`${name} plays next, but their phone is locked.`, 'Ask them to unlock it.', 'Not here? Hold “Ask the next guesser”.']
    }
    case 'opening': return ['A short film opens the game.', 'Press NEXT when it is over, or to skip it.']
    case 'rule': return ['The big screen shows the rules.', 'Let everybody read them. Then press NEXT.']
    case 'comeback': return ['The runner fell twice and gets a new goal.', 'The next round starts by itself.']
    case 'new-round':
    case 'searching':
    case 'spinning': return ['The giant is picking somebody from the crowd.', 'That person learns which tower is safe, and may lie about it.', 'You don’t have to press anything.']
    case 'called': return [`The giant picked ${badgeOf(state, stage.who).name}.`, 'Call them. They have to tap I’M HERE on their phone.', 'Not here? Hold “Pick someone else”.']
    case 'secret': return [`${badgeOf(state, stage.who).name} knows which tower is safe.`, 'They tap what they want to tell the runner.', 'No answer? Hold “Pick someone else”.']
    case 'spirit': return [`${spiritBadge(stage.index).name} is a spirit. The game plays it.`, 'You don’t have to press anything.']
    case 'faceoff': {
      const { name } = stage.run.badge
      if (stage.choice) return [`${name} has chosen a tower.`, 'Wait until everybody has guessed TRUTH or LIE.', 'Then press REVEAL.']
      const { voice } = stage.speech
      return [`${name} has to tap LEFT or RIGHT on their phone.`, voice.kind === 'person' ? `${voice.badge.name} may be lying. Let them look each other in the eye.` : 'The spirit may be lying. Its eyes are on the big screen.', 'Everybody else taps TRUTH or LIE.']
    }
    case 'leap':
    case 'fall': return ['One of the towers falls now.', 'The result comes by itself.']
    case 'board': return stage.run.played.length === ROUNDS ? ['That was the last round.', 'Press NEXT to show the final score.'] : ['The round is over. New players can scan the code now.', 'Press NEXT ROUND to go on.']
    case 'ending': return ['The game is over.', hasCrowd(state, stage.run) ? 'Press NEXT. The best guesser is asked to play.' : 'Press NEXT to play again.']
    case 'handover': return [`${badgeOf(state, stage.who).name} was asked to play next.`, 'They tap PLAY or PASS on their phone.', 'No answer? Hold “Ask the next guesser”.']
  }
}

/** How long the big screen has been telling what it shows. The leap, the fall and the board are one story, and it begins at REVEAL. */
export function elapsed({ stage, paused, pace }: State, now: number): number {
  const times = stage.kind === 'fall' || stage.kind === 'board' ? revealOf(stage.run.played, pace.alone) : null
  const before = !times ? 0 : stage.kind === 'fall' ? times.told : times.over
  return before + Math.max(0, (paused?.at ?? now) - stage.at)
}
