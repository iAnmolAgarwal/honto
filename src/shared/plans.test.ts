import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Outcome, Run, Side } from '../game/contract'
import { beatOf } from '../screen/beats'
import { CLIPS, planOf, type Listener, type Moment } from './plans'
import { FILM, FILM_AT, partsIn, type Language } from './reveal'

const languages: readonly Language[] = ['A', 'B', 'C']
const listener = (more: Partial<Listener> = {}): Listener => ({ alone: false, round: 1, language: 'A', ...more })
const run: Run = { runner: { name: 'Night Wolf', colour: '#fff' }, marks: [], round: 1, goal: { kind: 'win' } }
const badge = { name: 'Copper Fox', colour: '#fff' }

/** Everything heard in a reveal, on one clock. */
function heard(says: Side, choice: Side, safe: Side, language: Language = 'A') {
  const outcome: Outcome = { speaker: { kind: 'person', badge }, says, choice, safe, truthful: says === safe, mark: choice === safe ? 'safe' : 'fell' }
  const seen = new Set<Moment>()
  return partsIn(language).flatMap(([part, from]) => {
    const { moment } = beatOf({ kind: 'reveal', run, outcome }, { alone: false, part })
    if (seen.has(moment)) return []
    seen.add(moment)
    const plan = planOf(moment, listener({ language }))
    return [...plan.music.map(([at, music]) => [from + at, `music ${music}`] as const), ...plan.clips.map(([at, clip]) => [from + at, clip as string] as const)]
  }).sort((a, b) => a[0] - b[0])
}

it('sounds the same for every result until the tower has been hit', () => {
  const until = FILM_AT + FILM.hit
  const opening = heard('left', 'left', 'left').filter(([at]) => at < until)
  expect(opening.map(([, what]) => what)).toEqual(['music quiet', 'reveal', 'runner-effort', 'cloth', 'fist'])
  for (const says of ['left', 'right'] as const) for (const choice of ['left', 'right'] as const) for (const safe of ['left', 'right'] as const) {
    expect(heard(says, choice, safe).filter(([at]) => at < until)).toEqual(opening)
  }
})

it.each(languages)('language %s: landing, 0.8 seconds of nothing, the question, the verdict, and only then the fate', (language) => {
  const all = heard('left', 'right', 'right', language)
  const at = (what: RegExp) => all.find(([, name]) => what.test(name))![0]
  const quiet = partsIn(language).find(([part]) => part === 'quiet')![1]
  expect(at(/^land$/)).toBe(FILM_AT + FILM.landed)
  expect(at(/music silent/)).toBe(at(/^land$/))
  expect(all.filter(([when, what]) => when >= quiet && when < quiet + 800 && what !== 'music silent')).toEqual([])
  expect(at(/honto$|really/)).toBe(quiet + 800)
  expect(at(/giant-lie|usoda/)).toBeGreaterThan(at(/honto$|really/))
  expect(at(/giant-live/)).toBe(partsIn(language).at(-1)![1])
  // From the landing on, the song comes back only after the verdict.
  expect(all.filter(([, what]) => /music (quiet|loud|peak)/.test(what)).map(([when]) => when)).toEqual([0, FILM_AT + FILM.hit, at(/giant-live/)])
})

it('a face-off sounds the same wherever a spirit looks', () => {
  for (const says of ['left', 'right'] as const) {
    const moments = (['left', 'right'] as const).map((eyes) => beatOf({ kind: 'faceoff', run, says, speaker: { kind: 'spirit', badge, eyes } }, { alone: true, part: 'ready' }).moment)
    expect(moments[0]).toBe(moments[1])
  }
  for (const alone of [true, false]) for (const round of [1, 2, 3, 10]) expect(planOf('says-left', listener({ alone, round }))).toEqual(planOf('says-right', listener({ alone, round })))
})

it('has a file for every sound, and the song stays out of the repository', () => {
  for (const clip of Object.keys(CLIPS)) expect(existsSync(`public/sounds/${clip}.mp3`), clip).toBe(true)
  expect(readFileSync('.gitignore', 'utf8').split('\n')).toContain('private/')
})
