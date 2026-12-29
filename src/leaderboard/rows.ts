import type { DayEntry, LeaderboardView } from '../game/contract'

export const ROWS = 8

const same = (a: DayEntry, b: DayEntry): boolean => a.badge.name === b.badge.name && a.survived === b.survived

/** The run that ended between two views: the one entry that is there now and wasn't before. */
export function newRun(before: LeaderboardView | null, after: LeaderboardView): DayEntry | null {
  if (!before || after.runs <= before.runs) return null
  const known = [...before.today]
  for (const entry of after.today) {
    const at = known.findIndex((old) => same(old, entry))
    if (at < 0) return entry
    known.splice(at, 1)
  }
  return null
}

/** The best runs, with the newest one always among them: if it isn't good enough it takes the last row. Once the day has been cleared it isn't there any more. */
export function rowsOf(today: readonly DayEntry[], fresh: DayEntry | null): readonly DayEntry[] {
  const newest = fresh && today.find((entry) => entry.rank === fresh.rank && same(entry, fresh))
  return newest && newest.rank > ROWS ? [...today.slice(0, ROWS - 1), newest] : today.slice(0, ROWS)
}
