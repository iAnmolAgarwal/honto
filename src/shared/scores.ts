import { z } from 'zod'
import type { ScoreStore } from '../game/solo'

const KEY = 'honto-best'
const saved = z.array(z.object({ badge: z.object({ name: z.string(), colour: z.string() }), survived: z.int().min(0).max(10), at: z.number() }))

/** Keeps solo scores in the browser. A full, blocked or damaged storage costs the old scores, never the game. */
export function browserScores(storage: Pick<Storage, 'getItem' | 'setItem'>): ScoreStore {
  return {
    load() {
      try { return saved.safeParse(JSON.parse(storage.getItem(KEY) ?? '[]')).data ?? [] } catch { return [] }
    },
    save(runs) {
      try { storage.setItem(KEY, JSON.stringify(runs)) } catch { /* nothing to be done, and the game goes on */ }
    },
  }
}
