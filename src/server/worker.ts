import { boothName, phoneToken, ROLES, type Role } from '../shared/wire'
import type { Booth } from './booth'

export { Booth } from './booth'

export interface Env {
  readonly BOOTH: DurableObjectNamespace<Booth>
  readonly HOST_KEY?: string
  readonly JOIN_ORIGIN?: string
}

const refuse = (status: number, why: string) => new Response(why, { status })

/** Checks who is calling, then hands the connection to the booth. The booth itself trusts what gets this far. */
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const [, ws, name, role, ...rest] = url.pathname.split('/')
    if (ws !== 'ws' || rest.length > 0) return refuse(404, 'Not found')
    if (request.headers.get('Upgrade') !== 'websocket') return refuse(426, 'Expected a WebSocket')
    const booth = boothName.safeParse(name)
    if (!booth.success || !ROLES.includes(role as Role)) return refuse(404, 'No such booth')
    if (role === 'phone' && !phoneToken.safeParse(url.searchParams.get('token')).success) return refuse(400, 'Bad token')
    if (role === 'host') {
      if (!env.HOST_KEY) return refuse(503, 'HOST_KEY is not set')
      if (!(await sameSecret(url.searchParams.get('key') ?? '', env.HOST_KEY))) return refuse(403, 'Wrong host link')
    }
    return env.BOOTH.getByName(booth.data).fetch(request)
  },
} satisfies ExportedHandler<Env>

/** Compares hashes, so the time it takes says nothing about how much of a guess was correct. */
async function sameSecret(given: string, expected: string): Promise<boolean> {
  const hash = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  const [a, b] = await Promise.all([hash(given), hash(expected)])
  return crypto.subtle.timingSafeEqual(a, b)
}
