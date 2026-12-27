/** What travels between a device and the server, and the check on everything that arrives. */
import { z } from 'zod'
import type { HostMessage, PhoneMessage, Tap } from '../game/contract'

/** Every device sends PING on this beat. The server answers without waking up, and knows from it which phones are there. */
export const PING = 'ping'
export const PONG = 'pong'
export const PING_EVERY_MS = 2000
export const MAX_MESSAGE_LENGTH = 500

/** Close codes. After OPENED_ELSEWHERE the page must not reconnect, or two tabs would keep throwing each other out. */
export const OPENED_ELSEWHERE = 4001
export const WENT_SILENT = 4002

export const ROLES = ['screen', 'leaderboard', 'host', 'phone'] as const
export type Role = (typeof ROLES)[number]

export const boothName = z.string().regex(/^[a-z0-9-]{1,32}$/)
/** A phone makes this once and keeps it. Whoever has it is that person, so it never goes to any other device. */
export const phoneToken = z.string().regex(/^[0-9a-f]{32}$/)

const side = z.enum(['left', 'right'])
const tap = <Message extends z.ZodType>(message: Message) => z.strictObject({ version: z.int().nonnegative(), message })

export const phoneTap = tap(z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(['here', 'hidden', 'accept-pick', 'pass-pick', 'accept-run', 'pass-run']) }),
  z.strictObject({ kind: z.literal('volunteer'), want: z.boolean() }),
  z.strictObject({ kind: z.literal('say'), side }),
  z.strictObject({ kind: z.literal('guess'), guess: z.enum(['truth', 'lie']) }),
  z.strictObject({ kind: z.literal('choose'), side }),
])) satisfies z.ZodType<Tap<PhoneMessage>>

export const hostTap = tap(z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.enum(['next', 'pause', 'resume']) }),
  z.strictObject({ kind: z.literal('help'), action: z.enum(['pick-again', 'hand-over', 'ask-next-guesser', 'reset-booth']) }),
])) satisfies z.ZodType<Tap<HostMessage>>

/** Reads one message, or gives `null` for anything that isn't exactly what the schema allows. */
export function parseMessage<T>(schema: z.ZodType<T>, raw: string | ArrayBuffer): T | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_LENGTH) return null
  try {
    return schema.safeParse(JSON.parse(raw)).data ?? null
  } catch {
    return null
  }
}
