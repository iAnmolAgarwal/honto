import { BOOTH_PACE, type Person, type State } from '../game/state'

/** Goes up when the saved shape changes. An older save is dropped instead of being misread. */
const SHAPE = 2

/** Saves only what a change touched: one guess is one row, not the whole crowd. INSERT OR REPLACE would write two rows for each, and the free plan counts them. */
export class Store {
  constructor(private readonly storage: DurableObjectStorage) {
    storage.sql.exec('CREATE TABLE IF NOT EXISTS part (name TEXT PRIMARY KEY, value TEXT NOT NULL)')
    storage.sql.exec('CREATE TABLE IF NOT EXISTS person (id TEXT PRIMARY KEY, value TEXT NOT NULL)')
  }

  load(): State | null {
    const { sql } = this.storage
    const parts = Object.fromEntries(sql.exec<{ name: string; value: string }>('SELECT name, value FROM part').toArray().map(({ name, value }) => [name, JSON.parse(value)]))
    if (parts['shape'] !== SHAPE) return null
    const people = Object.fromEntries(sql.exec<{ id: string; value: string }>('SELECT id, value FROM person').toArray().map(({ id, value }) => [id, { chances: 0, ...JSON.parse(value) } as Person]))
    // The timing belongs to the program, not to the day: a save from before an update would bring the old one back.
    return { ...parts['rest'], today: parts['today'], people, pace: BOOTH_PACE } as State
  }

  save(before: State | null, after: State): void {
    const { sql } = this.storage
    const part = (name: string, value: unknown) => sql.exec('INSERT INTO part VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = excluded.value', name, JSON.stringify(value))
    this.storage.transactionSync(() => {
      const { people, today, ...rest } = after
      part('rest', rest)
      if (before?.today !== today) part('today', today)
      if (!before) { part('shape', SHAPE); sql.exec('DELETE FROM person') }
      if (before?.people === people) return
      for (const [id, person] of Object.entries(people)) {
        if (before?.people[id] !== person) sql.exec('INSERT INTO person VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET value = excluded.value', id, JSON.stringify(person))
      }
      for (const id of Object.keys(before?.people ?? {})) if (!(id in people)) sql.exec('DELETE FROM person WHERE id = ?', id)
    })
  }
}
