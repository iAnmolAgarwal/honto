import { boothName, FULL, NO_BOOTH, phoneToken, ROLES, WRONG_KEY, type Role } from '../shared/wire'
import type { Booth } from './booth'
import { hostKeyOf, isOpenBooth, openBooth, sameSecret, visitorOf } from './visitors'

export { Booth } from './booth'

export interface Env {
  readonly BOOTH: DurableObjectNamespace<Booth>
  readonly HOST_KEY?: string
  /** Where the phones find their page, if it isn't where the big screen's page came from. */
  readonly JOIN_ORIGIN?: string
  /** The laptop's own address, for a big screen that was opened as "localhost". */
  readonly LAN_ORIGIN?: string
  /** Only the public server has this. Everybody can then open a booth of their own, which ends after this many minutes without use, and no other booth exists. */
  readonly OPEN_BOOTH_MINUTES?: string
  readonly OPENINGS?: RateLimit
  readonly CONNECTIONS?: RateLimit
}

const refuse = (status: number, why: string, headers: Record<string, string> = {}) => new Response(why, { status, headers })

/** Checks who is calling, then hands the connection to the booth. The booth itself trusts what gets this far. */
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const visitors = env.OPEN_BOOTH_MINUTES !== undefined
    if (visitors && url.pathname === '/open') return open(request, env)
    const [, ws, name, role, ...rest] = url.pathname.split('/')
    if (ws !== 'ws' || rest.length > 0) return refuse(404, 'Not found')
    if (request.headers.get('Upgrade') !== 'websocket') return refuse(426, 'Expected a WebSocket')
    if (!env.HOST_KEY && (visitors || role === 'host')) return refuse(503, 'HOST_KEY is not set')
    const booth = boothName.safeParse(name)
    if (!booth.success || !ROLES.includes(role as Role)) return turnAway(NO_BOOTH)
    if (visitors) {
      if (!(await isOpenBooth(env.HOST_KEY!, booth.data))) return turnAway(NO_BOOTH)
      if (!(await within(env.CONNECTIONS, request))) return turnAway(FULL)
    }
    if (role === 'phone' && !phoneToken.safeParse(url.searchParams.get('token')).success) return refuse(400, 'Bad token')
    if (role === 'host') {
      const key = visitors ? await hostKeyOf(env.HOST_KEY!, booth.data) : env.HOST_KEY!
      if (!(await sameSecret(url.searchParams.get('key') ?? '', key))) return turnAway(WRONG_KEY)
    }
    const answer = await env.BOOTH.getByName(booth.data).fetch(request)
    return answer.status === 503 ? turnAway(FULL) : answer
  },
} satisfies ExportedHandler<Env>

/** Hands out a new booth: its name, and the key that makes somebody its host. Nothing is stored before a device connects to it. */
async function open(request: Request, env: Env): Promise<Response> {
  const headers = { 'Access-Control-Allow-Origin': env.JOIN_ORIGIN ?? '*', 'Cache-Control': 'no-store' }
  if (request.method !== 'POST') return refuse(405, 'Expected POST', headers)
  if (!env.HOST_KEY) return refuse(503, 'HOST_KEY is not set', headers)
  if (!(await within(env.OPENINGS, request))) return refuse(429, 'Too many booths at once', headers)
  return Response.json(await openBooth(env.HOST_KEY), { headers })
}

const within = async (limit: RateLimit | undefined, request: Request): Promise<boolean> =>
  limit === undefined || (await limit.limit({ key: visitorOf(request.headers.get('CF-Connecting-IP')) })).success

/** A page is never told why a connection was refused, only that it was. So this lets it in and closes the door at once, with the reason. */
function turnAway(code: number): Response {
  const { 0: client, 1: server } = new WebSocketPair()
  server.accept()
  server.close(code)
  return new Response(null, { status: 101, webSocket: client })
}
