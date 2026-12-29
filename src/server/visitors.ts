/**
 * On the public server everybody can open a booth of their own. No list is kept of them: a booth's name carries its own proof,
 * so a made-up name is refused before anything is stored. The host's key for that booth is made from the name in the same way.
 */

/** Small letters and digits that can't be mistaken for each other. There are 32, so each stands for five random bits. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789'
const OWN = 8
const PROOF = 10
const KEY = 20

export interface OpenBooth {
  readonly booth: string
  readonly key: string
}

const spell = (bytes: Uint8Array): string => [...bytes].map((byte) => LETTERS[byte & 31]).join('')

async function signed(secret: string, what: 'booth' | 'host', name: string, length: number): Promise<string> {
  const text = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return spell(new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(`${what}:${name}`))).slice(0, length))
}

export async function openBooth(secret: string): Promise<OpenBooth> {
  const own = spell(crypto.getRandomValues(new Uint8Array(OWN)))
  const booth = own + await signed(secret, 'booth', own, PROOF)
  return { booth, key: await hostKeyOf(secret, booth) }
}

export async function isOpenBooth(secret: string, name: string): Promise<boolean> {
  return name.length === OWN + PROOF && await sameSecret(name.slice(OWN), await signed(secret, 'booth', name.slice(0, OWN), PROOF))
}

export const hostKeyOf = (secret: string, booth: string): Promise<string> => signed(secret, 'host', booth, KEY)

/** Compares hashes, so the time it takes says nothing about how much of a guess was correct. */
export async function sameSecret(given: string, expected: string): Promise<boolean> {
  const hash = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  const [a, b] = await Promise.all([hash(given), hash(expected)])
  return a.reduce((different, byte, i) => different | (byte ^ b[i]!), 0) === 0
}

/** Who is calling, for the limits. One home or phone has a whole block of IPv6 addresses, and the first four groups name it. */
export function visitorOf(address: string | null): string {
  if (!address?.includes(':')) return address ?? ''
  return address.split('::')[0]!.split(':').slice(0, 4).join(':')
}
