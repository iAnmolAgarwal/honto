import { describe, expect, it } from 'vitest'
import type { ScreenView } from '../src/game/contract'
import { elapsed } from '../src/game/views'
import { beatOf } from '../src/screen/beats'
import { FULL, timetable } from '../src/shared/reveal'
import { Booth, names } from './booth'

const crowd = names(12)
const others = (booth: Booth, ...not: string[]) => booth.ids.filter((id) => !not.includes(id))

describe('starting', () => {
  it('draws the first runner from the people who asked to run', () => {
    for (let seed = 0; seed < 20; seed++) {
      const booth = new Booth(crowd, seed)
      booth.tap('p3', { kind: 'volunteer', want: true })
      booth.tap('p7', { kind: 'volunteer', want: true })
      expect(booth.host.note).toContain('2 people want to play first')
      booth.press()
      expect(['p3', 'p7']).toContain(booth.ids.find((id) => { const view = booth.phone(id); return view.kind === 'rule' && view.role === 'runner' }))
    }
  })
  it('tells the host when nobody asked, and still starts', () => {
    const booth = new Booth(crowd)
    expect(booth.host.note).toContain('Nobody asked to play first')
    booth.press()
    expect(booth.screen.kind).toBe('opening')
  })
  it('makes someone who scans during a round wait, and lets them in with zero points when it ends', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.untilFaceoff()
    booth.send({ kind: 'connect', id: 'late' })
    booth.guess('late', 'truth')
    expect(booth.phone('late').kind).toBe('wait-for-round')
    booth.finishRound('left')
    expect(booth.phone('late').kind).toBe('rule')
    booth.press()
    booth.untilFaceoff()
    expect(booth.phone('late')).toMatchObject({ kind: expect.stringMatching(/guess|said/) })
  })
  it('fills the empty places with spirits below ten people', () => {
    expect(new Booth(names(6)).screen).toMatchObject({ people: 6, spirits: 4 })
    expect(new Booth(names(12)).screen).toMatchObject({ people: 12, spirits: 0 })
  })
})

describe('the picked person', () => {
  it('has 60 seconds from being picked, including finding the button, and then the giant picks a spirit', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.wait(3000)
    const picked = booth.who('picked')!
    const pickedAt = booth.now
    expect(booth.phone(picked)).toMatchObject({ deadline: pickedAt + 60_000 })
    booth.wait(40_000)
    booth.tap(picked, { kind: 'accept-pick' })
    expect(booth.phone(picked)).toMatchObject({ kind: 'secret', deadline: pickedAt + 60_000 })
    booth.wait(19_999)
    expect(booth.screen.kind).toBe('secret')
    booth.wait(1)
    expect(booth.screen.kind).toBe('searching')
    expect(booth.phone(picked).kind).toBe('replaced')
    booth.untilFaceoff()
    expect(booth.screen).toMatchObject({ kind: 'faceoff', speaker: { kind: 'spirit' } })
    booth.finishRound('left')
    expect(booth.phone(picked)).toMatchObject({ kind: 'rank', points: 0 })
  })

  const leave: Record<string, (booth: Booth, id: string) => void> = {
    'drops out': (booth, id) => { booth.send({ kind: 'lost', id, since: booth.now }); booth.wait(8000) },
    'locks the phone': (booth, id) => { booth.tap(id, { kind: 'hidden' }); booth.wait(8000) },
    passes: (booth, id) => booth.tap(id, { kind: 'pass-pick' }),
    'is replaced by the host': (booth) => booth.help('pick-again'),
    'runs out of time': (booth) => booth.wait(60_000),
  }
  for (const [what, act] of Object.entries(leave)) {
    it(`leaves a worthless secret behind when they have seen it and then someone ${what}`, () => {
      let same = 0
      const games = 400
      for (let seed = 0; seed < games; seed++) {
        const booth = new Booth(crowd, seed)
        booth.start('p0')
        const first = booth.untilSecret()
        act(booth, first.id)
        booth.untilFaceoff()
        booth.finishRound('left')
        const { screen } = booth
        if (screen.kind !== 'board') throw new Error(screen.kind)
        if (screen.outcome.speaker.kind === 'person') expect(screen.outcome.speaker.badge).not.toEqual(booth.phone(first.id).you)
        if (screen.outcome.safe === first.safe) same++
      }
      expect(same / games).toBeGreaterThan(0.4)
      expect(same / games).toBeLessThan(0.6)
    })
  }

  it('leaves somebody alone whose phone is put away, and picks them first when they look again', () => {
    for (let seed = 0; seed < 50; seed++) {
      const booth = new Booth(names(11), seed)
      booth.tap('p0', { kind: 'hidden' })
      booth.start('p1')
      for (let round = 1; round <= 9; round++) {
        booth.untilFaceoff()
        expect(booth.screen).not.toMatchObject({ speaker: { badge: booth.phone('p0').you } })
        booth.finishRound('left')
        if (round === 9) booth.tap('p0', { kind: 'here' })
        booth.press()
      }
      expect(booth.untilSecret().id).toBe('p0')
    }
  })

  it('has the same minute on the big screen as on their own phone, and a spirit has none', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.wait(3000)
    const picked = booth.who('picked')!
    expect(booth.screen).toMatchObject({ kind: 'called', picked: booth.phone(picked).you, limit: 60_000 })
    booth.wait(45_000)
    booth.tap(picked, { kind: 'accept-pick' })
    expect(booth.screen).toMatchObject({ kind: 'secret', limit: 15_000 })
    const alone = new Booth(['p0'])
    alone.start('p0')
    alone.wait(3000)
    expect(alone.screen).toMatchObject({ kind: 'secret', limit: null })
  })

  it('can come back within 8 seconds and carry on with the same secret', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const { id, safe } = booth.untilSecret()
    booth.send({ kind: 'lost', id, since: booth.now })
    booth.wait(7900)
    booth.send({ kind: 'connect', id })
    booth.wait(5000)
    expect(booth.phone(id)).toMatchObject({ kind: 'secret', safe })
  })
  it('sees that someone else was picked when they come back too late, and can then guess again', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const { id } = booth.untilSecret()
    booth.send({ kind: 'lost', id, since: booth.now })
    booth.wait(9000)
    booth.untilFaceoff()
    booth.send({ kind: 'connect', id })
    booth.tap(id, { kind: 'say', side: 'left' })
    expect(booth.phone(id).kind).toBe('replaced')
    booth.wait(4000)
    expect(booth.phone(id).kind).toBe('guess')
  })
  it('is never the runner, and never holds up the queue even if everybody passes', () => {
    const booth = new Booth(names(40))
    booth.start('p0')
    for (let i = 0; i < 100 && booth.screen.kind !== 'faceoff'; i++) {
      booth.wait(1000)
      const id = booth.who('picked')
      expect(id).not.toBe('p0')
      if (id) booth.tap(id, { kind: 'pass-pick' })
    }
    expect(booth.screen).toMatchObject({ kind: 'faceoff', speaker: { kind: 'spirit' } })
  })
  it('sees the runner’s habit from round 3 on', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const seen = [1, 2, 3].map(() => {
      const { id } = booth.untilSecret()
      const view = booth.phone(id)
      booth.playRound('safe')
      return view.kind === 'secret' ? view.habit?.of ?? null : 'wrong view'
    })
    expect(seen).toEqual([null, null, 2])
  })
})

describe('taps', () => {
  it('ignores the second half of a double tap, even when a new button is under the finger', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.wait(4000)
    const picked = booth.who('picked')!
    booth.tap(picked, { kind: 'accept-pick' })
    booth.now += 200
    booth.tap(picked, { kind: 'say', side: 'left' })
    expect(booth.phone(picked).kind).toBe('secret')
  })
  it('ignores a tap made in an older round', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.untilFaceoff()
    const old = booth.state.version
    booth.finishRound('left')
    booth.press()
    booth.untilFaceoff()
    booth.tap('p0', { kind: 'choose', side: 'left' }, old)
    expect(booth.phone('p0')).toMatchObject({ kind: 'choose', yours: null })
    booth.tap('p0', { kind: 'choose', side: 'left' })
    booth.tap('p0', { kind: 'choose', side: 'right' })
    expect(booth.phone('p0')).toMatchObject({ kind: 'choose', yours: 'left' })
  })
  it('moves one stage when the host presses NEXT twice', () => {
    const booth = new Booth(crowd)
    booth.press()
    const seen = booth.state.version
    booth.press()
    booth.wait(1000)
    booth.press('next', seen - 1)
    expect(booth.screen.kind).toBe('opening')
  })
})

describe('guessing and points', () => {
  it('takes guesses until REVEAL, even after the runner has locked, and none after it', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.untilFaceoff()
    const [early, late, tooLate] = booth.ids.filter((id) => booth.phone(id).kind === 'guess') as [string, string, string]
    booth.guess(early, 'truth')
    booth.tap('p0', { kind: 'choose', side: 'left' })
    booth.guess(late, 'truth')
    booth.press()
    booth.now += 600
    booth.guess(tooLate, 'truth')
    booth.wait(timetable(FULL, 'safe', false).told + 500)
    expect(booth.phone(early)).toMatchObject({ role: { guess: 'truth' } })
    expect(booth.phone(late)).toMatchObject({ role: { guess: 'truth' } })
    expect(booth.phone(tooLate)).toMatchObject({ role: { guess: null, correct: false } })
  })
  it('the big screen says that the runner has chosen when the host’s phone does, and looks the same for both towers', () => {
    const screens = (['left', 'right'] as const).map((side) => {
      const booth = new Booth(crowd)
      booth.start('p0')
      booth.untilFaceoff()
      expect(booth.screen).toMatchObject({ kind: 'faceoff', chosen: false })
      expect(booth.host.now).toContain('is choosing')
      booth.tap('p0', { kind: 'choose', side })
      expect(booth.screen).toMatchObject({ chosen: true })
      expect(booth.host.now).toContain('has chosen')
      return booth.screen
    })
    expect(screens[0]).toEqual(screens[1])
  })
  it('gives one point for a correct guess, and one to the picked person if the runner falls', () => {
    for (const end of ['safe', 'fell'] as const) {
      const booth = new Booth(crowd)
      booth.start('p0')
      const { id, safe } = booth.untilSecret()
      booth.tap(id, { kind: 'say', side: safe })
      booth.wait(1000)
      const [a, b] = others(booth, 'p0', id) as [string, string]
      booth.guess(a, 'truth')
      booth.guess(b, 'lie')
      booth.finishRound(end === 'safe' ? safe : safe === 'left' ? 'right' : 'left')
      expect(booth.phone(a)).toMatchObject({ kind: 'rank', points: 1, place: expect.any(Number) })
      expect(booth.phone(b)).toMatchObject({ points: 0 })
      expect(booth.phone(id)).toMatchObject({ points: end === 'fell' ? 1 : 0 })
      expect(booth.screen).toMatchObject({ correct: 1, wrong: 1, outcome: { mark: end, truthful: true } })
    }
  })
  it('counts people only, so the spirits that fill empty seats never show up in the totals', () => {
    const booth = new Booth(['p0', 'p1', 'p2'])
    booth.start('p0')
    booth.untilFaceoff()
    const guessers = booth.ids.filter((id) => booth.phone(id).kind === 'guess')
    for (const id of guessers) booth.guess(id, 'lie')
    booth.finishRound('left')
    const { screen } = booth
    if (screen.kind !== 'board') throw new Error('no board')
    expect(screen.correct + screen.wrong).toBe(guessers.length)
  })
  it('shows everybody their own guess beside their point while the board is up', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const { id, safe } = booth.untilSecret()
    booth.tap(id, { kind: 'say', side: safe })
    booth.wait(1000)
    const [a, b] = others(booth, 'p0', id) as [string, string]
    booth.guess(a, 'truth')
    booth.finishRound(safe)
    expect(booth.phone(a)).toMatchObject({ kind: 'rank', last: { kind: 'crowd', guess: 'truth', correct: true } })
    expect(booth.phone(b)).toMatchObject({ kind: 'rank', last: { kind: 'crowd', guess: null, correct: false } })
    expect(booth.phone(id)).toMatchObject({ kind: 'rank', last: { kind: 'picked', point: false } })
  })
  /** Everybody in `right` guesses what is true, `rounds` times, and nobody else guesses at all. */
  const guessing = (people: string[], rounds: number, right: readonly string[]) => {
    const booth = new Booth(people)
    booth.start('p0')
    for (let i = 0; i < rounds; i++) {
      if (i > 0) booth.press()
      booth.untilFaceoff()
      const { stage } = booth.state
      if (stage.kind !== 'faceoff') throw new Error(stage.kind)
      for (const id of right) booth.guess(id, stage.speech.says === stage.speech.safe ? 'truth' : 'lie')
      // The picked person gets nothing, because the runner is always safe.
      booth.finishRound(stage.speech.safe)
    }
    return booth
  }
  it('gives equal points the same place, on the phones and on the big screen', () => {
    const booth = guessing(['p0', 'p1', 'p2', 'p3'], 1, [])
    expect(['p1', 'p2', 'p3'].map((id) => { const view = booth.phone(id); return view.kind === 'rank' ? view.place : view.kind })).toEqual([1, 1, 1])
    for (let seed = 1; seed <= 10; seed++) {
      const tied = new Booth(crowd, seed)
      tied.start('p0')
      tied.untilFaceoff()
      const { stage } = tied.state
      if (stage.kind !== 'faceoff') throw new Error(stage.kind)
      const able = tied.ids.filter((id) => tied.phone(id).kind === 'guess')
      for (const id of able.slice(0, 2)) tied.guess(id, stage.speech.says === stage.speech.safe ? 'truth' : 'lie')
      tied.finishRound(stage.speech.safe)
      expect(able.slice(0, 3).map((id) => { const view = tied.phone(id); return view.kind === 'rank' ? view.place : view.kind })).toEqual([1, 1, 3])
      expect(tied.screen).toMatchObject({ leaders: [{ points: 1, place: 1 }, { points: 1, place: 1 }, { points: 0, place: 3 }] })
    }
  })
  it('counts only the rounds in which somebody could win a point', () => {
    const booth = guessing(crowd, 3, [])
    booth.press()
    booth.send({ kind: 'connect', id: 'late' })
    booth.tap('p5', { kind: 'hidden' })
    booth.untilFaceoff()
    booth.finishRound('left')
    booth.tap('p5', { kind: 'here' })
    const chances = (id: string) => booth.state.people[id]!.chances
    expect([chances('p0'), chances('late'), chances('p5'), chances('p4')]).toEqual([0, 0, 3, 4])
    for (let i = 4; i < 10; i++) { booth.press(); booth.untilFaceoff(); booth.finishRound('left') }
    booth.press()
    expect(booth.phone('late')).toMatchObject({ kind: 'run-over', chances: 6, outOf: 10 })
    expect(booth.phone('p4')).toMatchObject({ kind: 'run-over', chances: 10, outOf: 10 })
    for (const id of booth.ids) expect(booth.state.people[id]!.points).toBeLessThanOrEqual(chances(id))
  })
  it('tells whoever is asked next if the lot decided between equal points', () => {
    const asked = (right: readonly string[]) => {
      const booth = guessing(crowd, 1, right)
      booth.help('hand-over')
      const id = booth.who('offer')!
      return { booth, id, phone: booth.phone(id), screen: booth.screen }
    }
    // Nobody has a point: everybody is equal.
    expect(asked([])).toMatchObject({ phone: { drawn: true }, screen: { kind: 'handover', drawn: true } })
    // The same seed picks the same person, so these can guess in every one of these games.
    const same = new Booth(crowd)
    same.start('p0')
    same.untilFaceoff()
    const [best, second] = same.ids.filter((id) => same.phone(id).kind === 'guess') as [string, string]
    expect(asked([best])).toMatchObject({ id: best, phone: { drawn: false }, screen: { drawn: false } })
    // The two best: the first to be asked was drawn. After a no, nobody else is left with as many points.
    const two = asked([best, second])
    expect([best, second]).toContain(two.id)
    expect(two.phone).toMatchObject({ drawn: true })
    two.booth.wait(1000)
    two.booth.tap(two.id, { kind: 'pass-run' })
    expect(two.booth.phone(two.booth.who('offer')!)).toMatchObject({ kind: 'offer', drawn: false })
  })
  it('keeps points through a reload', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const { id, safe } = booth.untilSecret()
    booth.tap(id, { kind: 'say', side: safe })
    booth.wait(1000)
    booth.finishRound(safe === 'left' ? 'right' : 'left')
    const before = booth.phone(id)
    booth.send({ kind: 'lost', id, since: booth.now })
    booth.wait(2000)
    booth.send({ kind: 'connect', id })
    expect(booth.phone(id)).toEqual(before)
  })
})

describe('short and full reveals', () => {
  /** Plays these rounds, then presses REVEAL in the next one. */
  const revealAfter = (marks: string, end: 'safe' | 'fell') => {
    const booth = new Booth(crowd)
    booth.start('p0')
    for (const mark of marks) booth.playRound(mark === 's' ? 'safe' : 'fell')
    booth.untilFaceoff()
    const { stage } = booth.state
    if (stage.kind !== 'faceoff') throw new Error('not in a face-off')
    const { safe } = stage.speech
    booth.tap('p0', { kind: 'choose', side: end === 'safe' ? safe : safe === 'left' ? 'right' : 'left' })
    booth.wait(1000)
    booth.press()
    return booth
  }
  const SHORT = { windUp: 'short', ending: 'short' } as const
  const cases = [
    ['', 'safe', FULL], ['s', 'safe', SHORT], ['s', 'fell', SHORT], ['sf', 'safe', SHORT], ['sf', 'fell', { windUp: 'short', ending: 'full' }],
    ['ssssssss', 'fell', FULL], ['fffffffff', 'safe', FULL],
  ] as const
  const tells = (booth: Booth) => booth.ids.some((id) => ['round-result', 'rank'].includes(booth.phone(id).kind))

  it.each(cases)('after "%s", ending %s: phones and the host wait for the verdict', (marks, end, telling) => {
    const { told, over } = timetable(telling, end, false)
    const booth = revealAfter(marks, end)
    booth.wait(told - 1)
    expect(tells(booth)).toBe(false)
    expect(booth.host.button.command).toBeNull()
    booth.wait(1)
    expect(booth.phone('p0').kind).toBe('round-result')
    booth.wait(over - told - 1)
    expect(booth.host.button.command).toBeNull()
    booth.wait(1)
    expect(booth.host.button.command).toBe('next')
  })
  it('a pause in the middle neither shortens nor lengthens it', () => {
    for (const [marks, end, telling] of cases) for (const at of [300, 2500, 5000]) {
      const { told } = timetable(telling, end, false)
      const booth = revealAfter(marks, end)
      booth.wait(at)
      booth.press('pause')
      booth.wait(60_000)
      expect(tells(booth)).toBe(false)
      booth.press('resume')
      booth.wait(told - at - 1)
      expect(tells(booth)).toBe(false)
      booth.wait(1)
      expect(tells(booth)).toBe(true)
    }
  })
  it('a page that reloads is told how far the reveal is, right through to the board', () => {
    for (const [marks, end, telling] of cases) {
      const { over } = timetable(telling, end, false)
      const booth = revealAfter(marks, end)
      for (let at = 0; at < over + 1500; at += 250) {
        expect(elapsed(booth.state, booth.now)).toBe(at)
        booth.wait(250)
      }
    }
  })
})

describe('the runner’s goal', () => {
  const play = (marks: string) => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const goals: unknown[] = []
    for (const mark of marks) {
      booth.playRound(mark === 's' ? 'safe' : 'fell')
      const { screen } = booth
      goals.push('run' in screen ? screen.run.goal : null)
      if (screen.kind === 'comeback') goals.push('shown')
    }
    return { booth, goals, screen: booth.screen }
  }
  it('becomes a comeback right after the second fall', () => {
    expect(play('sfssf').goals.slice(-2)).toEqual([{ kind: 'comeback', needed: 4, left: 5 }, 'shown'])
    expect(play('ff').goals.slice(-2)).toEqual([{ kind: 'comeback', needed: 4, left: 5 }, 'shown'])
    expect(play('fsssssf').goals.slice(-2)).toEqual([{ kind: 'comeback', needed: 3, left: 3 }, 'shown'])
  })
  it('is on every phone once, at the same moment as on the big screen', () => {
    const { booth } = play('ff')
    expect(booth.screen.kind).toBe('comeback')
    for (const id of booth.ids) expect(booth.phone(id)).toMatchObject({ kind: 'new-goal', role: id === 'p0' ? 'runner' : 'crowd', runner: booth.phone('p0').you.name, goal: { kind: 'comeback', needed: 4, left: 5 }, round: 3 })
    booth.wait(4000)
    expect(booth.screen.kind).toBe('new-round')
    for (const id of booth.ids) expect(booth.phone(id)).toMatchObject({ kind: 'next-round', round: 3, goal: { kind: 'comeback' } })
  })
  it('becomes no more falls when both falls came in rounds 6 to 10', () => {
    expect(play('sssssff').goals.slice(-2)).toEqual([{ kind: 'no-more-falls', left: 3 }, 'shown'])
  })
  it('always plays all ten rounds and names the ending', () => {
    expect(play('ssssssssss').screen).toMatchObject({ kind: 'ending', ending: 'legend', survived: 10, rank: 1 })
    expect(play('fsssssssss').screen).toMatchObject({ ending: 'win', survived: 9 })
    expect(play('fffffsfsss').screen).toMatchObject({ ending: 'came-back', survived: 4 })
    expect(play('sssssssffs').screen).toMatchObject({ ending: 'came-back', survived: 8 })
    expect(play('ffffffffff').screen).toMatchObject({ ending: 'ended', survived: 0 })
  })
  it('gives no good ending to somebody who loses the win in round 10, because they never had another goal', () => {
    expect(play('fssssssssf').screen).toMatchObject({ ending: 'ended', survived: 8 })
    expect(play('sssssssssf').screen).toMatchObject({ ending: 'win', survived: 9 })
  })

  /** What the big screen asks for after the second fall, read from its words. */
  const asked = (screen: ScreenView): { needed: number; of: number } => {
    const words = beatOf(screen, { alone: false, part: 'ready', films: true }).words.flatMap(({ lines }) => lines).join(' ')
    const named = /Survive (\d+) of rounds 6 to 10\./.exec(words)
    if (named) return { needed: Number(named[1]), of: 5 }
    const [, needed, of = '1'] = /Survive (?:(\d+) of )?the last (?:(\d+) )?rounds?\./.exec(words)!
    return { needed: Number(needed ?? of), of: Number(of) }
  }
  it('ends well for everybody who does what the screen asked and for nobody else, in all 1024 orders of falls', () => {
    const endings = { 'legend': 0, 'win': 0, 'came-back': 0, 'ended': 0 }
    for (let order = 0; order < 1024; order++) {
      const marks = Array.from({ length: 10 }, (_, i) => ((order >> i) & 1 ? 'safe' : 'fell'))
      const safeIn = (rounds: readonly string[]) => rounds.filter((mark) => mark === 'safe').length
      const booth = new Booth(['p0'], order)
      booth.start('p0')
      let goal: ReturnType<typeof asked> | null = null
      for (const mark of marks) {
        booth.playRound(mark)
        if (booth.screen.kind === 'comeback') goal = asked(booth.screen)
      }
      const kept = goal !== null && safeIn(marks.slice(-goal.of)) >= goal.needed
      const ending = safeIn(marks) === 10 ? 'legend' : safeIn(marks) === 9 ? 'win' : kept ? 'came-back' : 'ended'
      expect(booth.screen, marks.join(' ')).toMatchObject({ kind: 'ending', ending, survived: safeIn(marks) })
      endings[ending]++
    }
    expect(endings).toEqual({ 'legend': 1, 'win': 10, 'came-back': 182, 'ended': 831 })
  })
})

describe('who plays next', () => {
  const finished = (mark: 'safe' | 'fell', people = crowd) => {
    const booth = new Booth(people)
    booth.start('p0')
    for (let i = 0; i < 10; i++) booth.playRound(mark)
    booth.wait(1000)
    return booth
  }
  it('offers the next game to someone after a perfect run (old bug)', () => {
    const booth = finished('safe')
    booth.press()
    const offered = booth.who('offer')!
    expect(offered).not.toBe('p0')
    expect(booth.screen).toMatchObject({ kind: 'handover', next: booth.phone(offered).you })
    booth.wait(1000)
    booth.tap(offered, { kind: 'accept-run' })
    expect(booth.phone(offered)).toMatchObject({ kind: 'lobby', runner: 'you' })
    booth.wait(1000)
    booth.press()
    expect(booth.phone(offered)).toMatchObject({ kind: 'rule', role: 'runner' })
  })
  it('asks the best guesser first, and the next best when they pass, leave, or the host moves on', () => {
    const booth = finished('fell')
    const ranking = booth.ids.filter((id) => id !== 'p0').sort((a, b) => points(booth, b) - points(booth, a))
    booth.press()
    const first = booth.who('offer')!
    expect(points(booth, first)).toBe(points(booth, ranking[0]!))
    booth.wait(1000)
    booth.tap(first, { kind: 'pass-run' })
    const second = booth.who('offer')!
    booth.send({ kind: 'lost', id: second, since: booth.now })
    booth.wait(8000)
    const third = booth.who('offer')!
    booth.wait(1000)
    booth.help('ask-next-guesser')
    const fourth = booth.who('offer')!
    expect(new Set([first, second, third, fourth, 'p0']).size).toBe(5)
  })
  it('waits for a next runner whose phone locks on the way to the stage, and never starts with somebody else', () => {
    const booth = finished('fell')
    booth.press()
    const next = booth.who('offer')!
    const { name } = booth.phone(next).you
    booth.wait(1000)
    booth.tap(next, { kind: 'accept-run' })
    booth.tap(next, { kind: 'hidden' })
    booth.wait(30_000)
    expect(booth.host).toMatchObject({ now: `Waiting for ${name}`, button: { label: 'WAIT', command: null } })
    booth.wait(60_000)
    expect(booth.host.warning).toBeNull()
    booth.press()
    expect(booth.screen.kind).toBe('lobby')
    booth.tap(next, { kind: 'here' })
    expect(booth.host.button).toEqual({ label: 'START', command: 'next' })
    booth.press()
    expect(booth.phone(next)).toMatchObject({ kind: 'rule', role: 'runner' })
  })
  it('lets the host ask the next guesser when the one who said yes doesn’t come', () => {
    const booth = finished('fell')
    booth.press()
    const first = booth.who('offer')!
    booth.wait(1000)
    booth.tap(first, { kind: 'pass-run' })
    const second = booth.who('offer')!
    booth.wait(1000)
    booth.tap(second, { kind: 'accept-run' })
    expect(booth.host.help).not.toContain('ask-next-guesser')
    booth.send({ kind: 'lost', id: second, since: booth.now })
    booth.wait(1000)
    booth.help('ask-next-guesser')
    const third = booth.who('offer')!
    expect(new Set([first, second, third, 'p0']).size).toBe(4)
    expect(points(booth, third)).toBeLessThanOrEqual(points(booth, second))
    booth.wait(1000)
    booth.tap(third, { kind: 'accept-run' })
    booth.wait(1000)
    booth.press()
    expect(booth.phone(third)).toMatchObject({ kind: 'rule', role: 'runner' })
  })
  it('speaks of no best guesser when there is only one phone', () => {
    const booth = new Booth(['p0'])
    booth.start('p0')
    booth.untilFaceoff()
    booth.finishRound('left')
    expect(booth.screen).toMatchObject({ kind: 'board', leaders: [] })
    booth.press()
    for (let i = 1; i < 10; i++) booth.playRound('safe')
    expect(booth.screen.kind).toBe('ending')
    expect(JSON.stringify(booth.host)).not.toContain('guesser')
  })
  it('goes back to an open lobby when everyone passes', () => {
    const booth = finished('fell', names(3))
    booth.press()
    for (let i = 0; i < 3; i++) { booth.wait(1000); booth.tap(booth.who('offer')!, { kind: 'pass-run' }) }
    expect(booth.phone('p1')).toMatchObject({ kind: 'lobby', runner: 'open' })
  })
  it('skips people who ran in the last two games, and starts everyone at zero', () => {
    const booth = finished('fell')
    const ran = ['p0']
    for (let game = 0; game < 5; game++) {
      booth.press()
      const next = booth.who('offer')!
      expect(ran.slice(-2)).not.toContain(next)
      ran.push(next)
      booth.wait(1000)
      booth.tap(next, { kind: 'accept-run' })
      booth.wait(1000)
      booth.press()
      expect(booth.ids.every((id) => points(booth, id) === 0)).toBe(true)
      booth.wait(1000); booth.press(); booth.wait(1000); booth.press()
      for (let i = 0; i < 10; i++) booth.playRound('fell')
      booth.wait(1000)
    }
  })
})
const points = (booth: Booth, id: string) => booth.state.people[id]!.points

describe('what the host is told', () => {
  it('never says that more time is left than there is, however late the picked person tapped', () => {
    for (const tapsAfter of [5000, 45_000, 52_000]) {
      const booth = new Booth(crowd)
      booth.start('p0')
      booth.wait(3000)
      const picked = booth.who('picked')!
      const over = booth.now + 60_000
      booth.wait(tapsAfter)
      booth.tap(picked, { kind: 'accept-pick' })
      for (booth.wait(250); booth.screen.kind === 'secret'; booth.wait(250)) {
        const left = (over - booth.now) / 1000
        const words = booth.host.warning
        if (left > 30) expect(words).toBeNull()
        else expect(words).toBe(left > 10 ? 'Less than 30 seconds left. Do they need help?' : 'Less than 10 seconds left.')
      }
    }
  })
  it('reads under HELP what is happening and which button is next, in every stage of a game', () => {
    const titles = { 'pick-again': 'Pick someone else', 'ask-next-guesser': 'Ask the next guesser', 'hand-over': 'End this game', 'reset-booth': 'Clear the whole day' }
    const read = new Map<string, readonly string[]>()
    const look = (booth: Booth) => {
      const { explained, button, help } = booth.host
      const words = explained.join(' ')
      const stage = booth.state.paused ? 'paused' : booth.state.stage.kind
      read.set(stage, explained)
      expect(explained.length, stage).toBeGreaterThanOrEqual(2)
      expect(explained.length, stage).toBeLessThanOrEqual(3)
      for (const line of explained) expect(line.length, line).toBeLessThanOrEqual(75)
      // It never sends anybody to a button that isn't there.
      if (button.command) expect(words, stage).toContain(`ress ${button.label}`)
      else if (stage !== 'lobby') expect(words, stage).not.toMatch(/ress [A-Z]{3}/)
      for (const [, title] of words.matchAll(/Hold “(.+?)”/g)) expect(help.map((action) => titles[action]), stage).toContain(title)
      expect(words).not.toMatch(/jump|\bright\b/)
    }
    look(new Booth([]))
    for (const people of [names(3), crowd]) {
      const booth = new Booth(people)
      booth.tap('p0', { kind: 'volunteer', want: true })
      for (let i = 0; i < 4000 && !(booth.state.stage.kind === 'lobby' && i > 100); i++) {
        look(booth)
        if (i === 50) { booth.press('pause'); look(booth); booth.wait(1000); booth.press('resume') }
        booth.wait(250)
        const [picked, secret, runner, offered] = (['picked', 'secret', 'choose', 'offer'] as const).map((kind) => booth.who(kind))
        if (picked) booth.tap(picked, { kind: 'accept-pick' })
        if (secret) booth.tap(secret, { kind: 'say', side: 'left' })
        if (runner) booth.tap(runner, { kind: 'choose', side: 'left' })
        if (offered) booth.tap(offered, { kind: 'accept-run' })
        look(booth)
        if (booth.host.button.command) booth.press()
      }
      booth.send({ kind: 'lost', id: booth.ids.find((id) => { const view = booth.phone(id); return view.kind === 'lobby' && view.runner === 'you' })!, since: booth.now })
      look(booth)
    }
    expect([...read.keys()].sort()).toEqual(['board', 'called', 'comeback', 'ending', 'faceoff', 'fall', 'handover', 'leap', 'lobby', 'new-round', 'opening', 'paused', 'rule', 'secret', 'spinning', 'spirit'])
  })
  it('gets the name to call out as a question that anybody can shout', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.wait(3000)
    const { name } = booth.phone(booth.who('picked')!).you
    booth.wait(12_000)
    expect(booth.host.warning).toBe(`Ask: who is ${name}? Not here? HELP picks someone else.`)
  })
})

describe('trouble at the booth', () => {
  it('pauses when the runner disappears, and the host can wait or hand over', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.untilFaceoff()
    booth.send({ kind: 'lost', id: 'p0', since: booth.now })
    booth.wait(8000)
    expect(booth.screen.kind).toBe('paused')
    expect(booth.host).toMatchObject({ now: `${booth.phone('p0').you.name} lost the connection`, note: 'Nothing is lost. Did they leave? HELP ends this game.' })
    booth.wait(60_000)
    booth.send({ kind: 'connect', id: 'p0' })
    booth.press('resume')
    expect(booth.phone('p0').kind).toBe('choose')
    booth.send({ kind: 'lost', id: 'p0', since: booth.now })
    booth.wait(9000)
    booth.help('hand-over')
    expect(booth.screen.kind).toBe('handover')
    expect(booth.leaderboard.today).toEqual([])
  })
  it('stops the picked person’s minute during a pause and keeps the secret', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const { id, safe } = booth.untilSecret()
    booth.press('pause')
    expect(booth.phone(id).kind).toBe('paused')
    booth.wait(300_000)
    booth.press('resume')
    booth.wait(30_000)
    expect(booth.phone(id)).toMatchObject({ kind: 'secret', safe })
  })
  it('pauses instead of picking again and again when many phones drop together', () => {
    const booth = new Booth(names(20))
    booth.start('p0')
    booth.untilSecret()
    for (const id of booth.ids.slice(3)) booth.send({ kind: 'lost', id, since: booth.now })
    booth.wait(9000)
    expect(booth.screen.kind).toBe('paused')
    expect(booth.host.now).toBe('Many phones lost the connection')
  })
  it('pauses when the network drops after the runner has locked, so nobody loses a guess', () => {
    const booth = new Booth(names(20))
    booth.start('p0')
    booth.untilFaceoff()
    booth.tap('p0', { kind: 'choose', side: 'left' })
    for (const id of booth.ids.slice(3)) booth.send({ kind: 'lost', id, since: booth.now })
    booth.wait(9000)
    expect(booth.screen.kind).toBe('paused')
    for (const id of booth.ids) booth.send({ kind: 'connect', id })
    booth.press('resume')
    booth.wait(1000)
    expect(booth.host.button.command).toBe('next')
  })
  it('stops every clock while the laptop sleeps, and keeps the secret', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    const { id, safe } = booth.untilSecret()
    booth.wait(20_000)
    const asleep = booth.now
    booth.now += 3_600_000
    booth.send({ kind: 'slept', since: asleep })
    expect(booth.screen.kind).toBe('paused')
    expect(booth.host.now).toContain('asleep')
    for (const each of booth.ids) booth.send({ kind: 'connect', id: each })
    booth.wait(1000)
    booth.press('resume')
    expect(booth.phone(id)).toMatchObject({ kind: 'secret', safe })
    booth.wait(30_000)
    expect(booth.phone(id)).toMatchObject({ kind: 'secret', safe })
    booth.wait(30_000)
    expect(booth.screen.kind).toBe('faceoff')
  })
  it('never forgets the person the names are spinning towards, however many newcomers arrive', () => {
    const booth = new Booth(names(880))
    booth.start('p0')
    const { stage } = booth.state
    if (stage.kind !== 'spinning' || stage.pick.kind !== 'person') throw new Error('nobody is being picked')
    const { id } = stage.pick
    booth.send({ kind: 'lost', id, since: booth.now - 1000 })
    for (let i = 0; i < 40; i++) booth.send({ kind: 'connect', id: `late${i}` })
    expect(booth.state.people[id]).toBeDefined()
    expect(booth.screen).toMatchObject({ kind: 'picking' })
  })
  it('carries on after the server restarts, even if phones need 12 seconds to find it again', () => {
    const booth = new Booth(names(20))
    booth.start('p0')
    const { id, safe } = booth.untilSecret()
    booth.wait(50_000)
    booth.send({ kind: 'restarted', connected: [] })
    booth.wait(12_000)
    for (const person of booth.ids) booth.send({ kind: 'connect', id: person })
    expect(booth.phone(id)).toMatchObject({ kind: 'secret', safe })
    booth.wait(3000)
    booth.tap(id, { kind: 'say', side: 'left' })
    expect(booth.screen.kind).toBe('faceoff')
  })
  it('never refuses a phone, however many came before (old bug), and never repeats a name', () => {
    const booth = new Booth([])
    for (let i = 0; i < 1500; i++) {
      booth.send({ kind: 'connect', id: `v${i}` })
      expect(booth.phone(`v${i}`).kind).toBe('lobby')
      if (i >= 300) booth.send({ kind: 'lost', id: `v${i - 300}`, since: booth.now })
      booth.now += 10
    }
    const present = booth.ids.filter((id) => !booth.state.people[id]!.away).map((id) => booth.phone(id).you.name)
    expect(present.length).toBe(300)
    expect(new Set(present).size).toBe(300)
    expect(booth.ids.length).toBeLessThanOrEqual(900)
  }, 30_000)
  it('does what the host held HELP for, even if the picked person taps at the last moment', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.wait(4000)
    const picked = booth.who('picked')!
    // The host's tablet hasn't heard of the tap yet.
    const seen = booth.state.version
    booth.tap(picked, { kind: 'accept-pick' })
    booth.now += 100
    booth.help('pick-again', seen)
    expect(booth.screen.kind).toBe('searching')
    booth.now += 100
    booth.help('hand-over')
    expect(booth.screen.kind).toBe('handover')
    booth.now += 100
    booth.help('reset-booth')
    expect(booth.screen.kind).toBe('lobby')
  })
  it('doesn’t skip the next guesser when the one before passes while the host holds HELP', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.help('hand-over')
    const first = booth.who('offer')!
    booth.wait(1000)
    booth.tap(first, { kind: 'pass-run' })
    const second = booth.who('offer')!
    booth.now += 100
    booth.help('ask-next-guesser')
    expect(booth.who('offer')).toBe(second)
  })
  it('can always be reset, and people keep their names', () => {
    const booth = new Booth(crowd)
    const before = booth.phone('p4').you
    booth.start('p0')
    booth.untilSecret()
    booth.help('reset-booth')
    expect(booth.phone('p4')).toEqual({ kind: 'lobby', you: before, runner: 'open', volunteered: false })
  })
  it('never shows the runner which tower falls before REVEAL (old bug)', () => {
    const booth = new Booth(crowd)
    booth.start('p0')
    booth.untilSecret()
    expect(JSON.stringify(booth.phone('p0'))).not.toMatch(/safe|left|right/)
    booth.untilFaceoff()
    expect(Object.keys(booth.phone('p0')).sort()).toEqual(['kind', 'says', 'speaker', 'you', 'yours'])
  })
})

describe('today’s leaderboard', () => {
  it('shows a run the moment its last round is over, best first and then whoever was first', () => {
    const booth = new Booth(crowd)
    const scores = [3, 7, 3]
    for (const score of scores) {
      const before = booth.leaderboard.runs
      const runner = booth.who('lobby')!
      const next = booth.ids.find((id) => { const view = booth.phone(id); return view.kind === 'lobby' && view.runner === 'you' }) ?? runner
      booth.start(next)
      for (let i = 0; i < 9; i++) booth.playRound(i < score ? 'safe' : 'fell')
      expect(booth.leaderboard).toMatchObject({ runs: before, live: { round: 10 } })
      booth.playRound('fell')
      expect(booth.leaderboard).toMatchObject({ runs: before + 1, live: null })
      booth.wait(1000)
      booth.press()
      booth.wait(1000)
      booth.tap(booth.who('offer')!, { kind: 'accept-run' })
      booth.wait(1000)
    }
    expect(booth.leaderboard.today.map(({ survived, rank }) => [survived, rank])).toEqual([[7, 1], [3, 2], [3, 3]])
  })
})
