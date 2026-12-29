import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Outcome, Run, Side } from '../game/contract'
import { beatOf } from '../screen/beats'
import { CLIPS, planOf, type Listener, type Moment } from './plans'
import { OPENING } from '../opening/cues'
import { FILM, FULL, timetable, type Language, type Telling } from './reveal'

const languages: readonly Language[] = ['A', 'B', 'C']
const listener = (more: Partial<Listener> = {}): Listener => ({ alone: false, round: 1, language: 'A', telling: FULL, ...more })
const run: Run = { runner: { name: 'Night Wolf', colour: '#fff' }, marks: [], round: 1, goal: { kind: 'win' } }
const SHORT: Telling = { windUp: 'short', ending: 'short' }
const badge = { name: 'Copper Fox', colour: '#fff' }

/** Everything heard in a reveal, on one clock. */
function heard(says: Side, choice: Side, safe: Side, language: Language = 'A', telling = FULL) {
  const outcome: Outcome = { speaker: { kind: 'person', badge }, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' }
  const seen = new Set<Moment>()
  return timetable(telling, outcome.mark, false, language).parts.flatMap(([part, from]) => {
    const { moment } = beatOf({ kind: 'reveal', run, outcome }, { alone: false, part, films: true })
    if (seen.has(moment)) return []
    seen.add(moment)
    const plan = planOf(moment, listener({ language, telling }))
    return [...plan.music.map(([at, music]) => [from + at, `music ${music}`] as const), ...plan.clips.map(([at, clip]) => [from + at, clip as string] as const)]
  }).sort((a, b) => a[0] - b[0])
}

it('sounds the same for every result until the tower has been hit', () => {
  for (const telling of [FULL, SHORT]) {
    const until = timetable(telling, 'safe', false).filmAt + FILM.hit
    const opening = heard('left', 'left', 'left', 'A', telling).filter(([at]) => at < until)
    expect(opening.map(([, what]) => what)).toEqual(['music quiet', 'reveal', 'runner-effort', 'cloth', 'fist'])
    for (const says of ['left', 'right'] as const) for (const choice of ['left', 'right'] as const) for (const safe of ['left', 'right'] as const) {
      expect(heard(says, choice, safe, 'A', telling).filter(([at]) => at < until)).toEqual(opening)
    }
  }
})

it.each(languages)('language %s: landing, 0.8 seconds of nothing, the question, the verdict, and only then the fate', (language) => {
  const all = heard('left', 'right', 'right', language)
  const at = (what: RegExp) => all.find(([, name]) => what.test(name))![0]
  const { parts, filmAt } = timetable(FULL, 'safe', false, language)
  const quiet = parts.find(([part]) => part === 'quiet')![1]
  expect(at(/^land$/)).toBe(filmAt + FILM.landed)
  expect(at(/music silent/)).toBe(at(/^land$/))
  expect(all.filter(([when, what]) => when >= quiet && when < quiet + 800 && what !== 'music silent')).toEqual([])
  expect(at(/honto$|really/)).toBe(quiet + 800)
  expect(at(/giant-lie|usoda/)).toBeGreaterThan(at(/honto$|really/))
  expect(at(/giant-live/)).toBe(parts.at(-1)![1])
  // From the landing on, the song comes back only after the verdict.
  expect(all.filter(([, what]) => /music (quiet|loud|peak)/.test(what)).map(([when]) => when)).toEqual([0, filmAt + FILM.hit, at(/giant-live/)])
})

it('a short reveal leaves out the question and keeps the landing, 0.8 seconds of nothing, and the verdict', () => {
  const all = heard('left', 'right', 'right', 'A', SHORT)
  const at = (what: RegExp) => all.find(([, name]) => what.test(name))![0]
  const quiet = timetable(SHORT, 'safe', false).parts.find(([part]) => part === 'quiet')![1]
  expect(all.some(([, what]) => /honto|really/.test(what))).toBe(false)
  expect(all.filter(([when, what]) => when >= quiet && when < quiet + 800 && what !== 'music silent')).toEqual([])
  expect(at(/giant-lie/)).toBe(quiet + 800)
  expect(at(/^land$/)).toBeLessThan(quiet)
})

it('the opening goes silent before the giant rises, and hits with the song', () => {
  const { music, clips } = planOf('opening', listener())
  expect(music.filter(([at]) => at >= OPENING.hush)).toEqual([[OPENING.hush, 'silent'], [OPENING.hit, 'peak']])
  expect(clips.filter(([at]) => at >= OPENING.hush - 500 && at < OPENING.hit - 500)).toEqual([[OPENING.giantRises, 'giant-move']].filter(([at]) => Number(at) < OPENING.hit - 500))
  expect(clips.every(([at]) => at < OPENING.ends)).toBe(true)
})

it('a face-off sounds the same wherever a spirit looks', () => {
  for (const says of ['left', 'right'] as const) {
    const moments = (['left', 'right'] as const).map((eyes) => beatOf({ kind: 'faceoff', run, says, chosen: false, speaker: { kind: 'spirit', badge, eyes } }, { alone: true, part: 'ready', films: true }).moment)
    expect(moments[0]).toBe(moments[1])
  }
  for (const alone of [true, false]) for (const round of [1, 2, 3, 10]) expect(planOf('says-left', listener({ alone, round }))).toEqual(planOf('says-right', listener({ alone, round })))
})

it('has a file for every sound, and the song stays out of the repository', () => {
  for (const clip of Object.keys(CLIPS)) expect(existsSync(`public/sounds/${clip}.mp3`), clip).toBe(true)
  expect(readFileSync('.gitignore', 'utf8').split('\n')).toContain('private/')
})
