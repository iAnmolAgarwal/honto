import { expect, it } from 'vitest'
import type { DayEntry, LeaderboardView } from '../game/contract'
import { newRun, ROWS, rowsOf } from './rows'

const entry = (name: string, survived: number, rank: number): DayEntry => ({ badge: { name, colour: '#fff' }, survived, rank })
const view = (today: readonly DayEntry[]): LeaderboardView => ({ kind: 'leaderboard', today, runs: today.length, live: null, joinUrl: '' })
const day = Array.from({ length: 10 }, (_, i) => entry(`Runner ${i}`, 9 - Math.floor(i / 2), i + 1))

it('finds the run that just ended, also when it moved others down', () => {
  const after = [day[0]!, entry('Night Wolf', 9, 2), ...day.slice(1).map((old) => ({ ...old, rank: old.rank + 1 }))]
  expect(newRun(view(day), view(after))?.badge.name).toBe('Night Wolf')
  expect(newRun(null, view(day))).toBeNull()
  expect(newRun(view(after), view(after))).toBeNull()
})

it('forgets the newest run when the day has been cleared', () => {
  const last = entry('Night Wolf', 1, 11)
  expect(rowsOf([], last)).toEqual([])
  expect(rowsOf([entry('Copper Fox', 3, 1)], last)).toEqual([entry('Copper Fox', 3, 1)])
})

it('always shows the newest run, even at the very bottom', () => {
  const last = entry('Night Wolf', 1, 11)
  const rows = rowsOf([...day, last], last)
  expect(rows).toHaveLength(ROWS)
  expect(rows.at(-1)).toBe(last)
})
