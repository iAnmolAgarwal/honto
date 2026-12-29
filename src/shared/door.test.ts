import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/** A line on which a file arrives when the test says so. */
let asked: string[] = []
let coming = new Map<string, { arrive: () => void; breakOff: () => void; missing: () => void }>()
let door: typeof import('./door')

beforeEach(async () => {
  vi.useFakeTimers()
  vi.resetModules()
  asked = []
  coming = new Map()
  vi.stubGlobal('fetch', (url: string, { signal }: { signal: AbortSignal }) => new Promise<Response>((resolve, reject) => {
    asked.push(url)
    const gone = <Rest extends unknown[]>(then: (...rest: Rest) => void) => (...rest: Rest) => { coming.delete(url); then(...rest) }
    coming.set(url, { arrive: gone(() => resolve(new Response(url))), breakOff: gone(() => reject(new TypeError('no network'))), missing: gone(() => resolve(new Response('', { status: 404 }))) })
    signal.addEventListener('abort', gone(() => reject(signal.reason)))
  }))
  door = await import('./door')
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const quiet = () => vi.advanceTimersByTimeAsync(0)
const arrive = async (url: string) => { coming.get(url)!.arrive(); await quiet() }

it('without a list everybody gets a file at once, and only one request goes out for it', async () => {
  const both = Promise.all([door.bytes('/a.webp'), door.bytes('/a.webp')])
  expect(asked).toEqual(['/a.webp'])
  await arrive('/a.webp')
  expect(await Promise.all((await both).map((blob) => blob.text()))).toEqual(['/a.webp', '/a.webp'])
  await door.bytes('/a.webp')
  expect(asked).toHaveLength(1)
})

it('with a list a scene can’t cause a request, and what it asks for early comes in its turn', async () => {
  const list = Array.from({ length: 10 }, (_, i) => `/${i + 1}.webp`)
  door.inOrder([])
  const early = door.bytes('/10.webp')
  void door.bytes('/never.webp')
  expect(asked).toEqual([])
  door.inOrder([list])
  expect(asked).toEqual(list.slice(0, 8))
  await arrive('/2.webp')
  await arrive('/1.webp')
  expect(asked).toEqual(list)
  await arrive('/10.webp')
  expect(await (await early).text()).toBe('/10.webp')
  expect(door.here(['/1.webp', '/10.webp'])).toBe(true)
  expect(door.here(list)).toBe(false)
})

it('begins with a group when the one before it is here, or lost', async () => {
  door.inOrder([['/a.webp', '/b.webp'], ['/c.webp', '/a.webp'], ['/d.webp']])
  expect(asked).toEqual(['/a.webp', '/b.webp'])
  await arrive('/b.webp')
  expect(asked).toHaveLength(2)
  coming.get('/a.webp')!.missing()
  await quiet()
  expect(asked).toEqual(['/a.webp', '/b.webp', '/c.webp'])
  await arrive('/c.webp')
  expect(asked.at(-1)).toBe('/d.webp')
})

it('counts what has arrived of a file that is still coming, and forgets it when the line breaks', async () => {
  let send!: ReadableStreamDefaultController<Uint8Array>
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(new ReadableStream({ start(to) { send = to } }))))
  door.inOrder([['/a.mp4', '/b.mp4']])
  await quiet()
  const film = door.bytes('/b.mp4')
  send.enqueue(new Uint8Array(700))
  await vi.advanceTimersByTimeAsync(100)
  expect([door.arrived(['/a.mp4']), door.arrived(['/b.mp4']), door.arrived(['/a.mp4', '/b.mp4'])]).toEqual([0, 700, 700])
  expect(door.speed()).toBeGreaterThan(0)
  expect(door.here(['/b.mp4'])).toBe(false)
  send.enqueue(new Uint8Array(300))
  send.close()
  expect((await film).size).toBe(1000)
  expect(door.arrived(['/b.mp4'])).toBe(1000)

  door.inOrder([['/c.mp4']])
  await quiet()
  send.enqueue(new Uint8Array(500))
  await quiet()
  expect(door.arrived(['/c.mp4'])).toBe(500)
  send.error(new TypeError('no network'))
  await quiet()
  expect(door.arrived(['/c.mp4'])).toBe(0)
})

it('gives the line to two films or to many sounds', () => {
  door.inOrder([['/a.mp4', '/b.part', '/c.mp4', '/d.mp3']])
  expect(asked).toEqual(['/a.mp4', '/b.part'])
  const sounds = Array.from({ length: 14 }, (_, i) => `/${i}.mp3`)
  door.inOrder([sounds])
  expect(asked.slice(2)).toEqual(sounds.slice(0, 12))
})

it('asks for nothing new while it is held, and goes on where it was', async () => {
  door.inOrder([['/a.mp4', '/b.mp4', '/c.mp4']])
  door.hold(true)
  await arrive('/a.mp4')
  expect(asked).toEqual(['/a.mp4', '/b.mp4'])
  door.hold(false)
  expect(asked).toEqual(['/a.mp4', '/b.mp4', '/c.mp4'])
})

it('a new list calls off what comes much later now, and lets go on what comes next anyway', async () => {
  door.inOrder([['/a.mp4', '/1.webp', '/2.webp']])
  const film = door.bytes('/a.mp4')
  door.inOrder([['/0.webp'], ['/1.webp', '/3.webp'], ['/a.mp4', '/2.webp']])
  await quiet()
  expect([...coming.keys()].sort()).toEqual(['/0.webp', '/1.webp'])
  expect(door.asked(['/0.webp', '/1.webp'])).toBe(true)
  expect(door.asked(['/3.webp'])).toBe(false)
  for (const url of ['/0.webp', '/1.webp', '/3.webp']) await arrive(url)
  expect(asked.filter((url) => url === '/1.webp')).toHaveLength(1)
  expect(asked.filter((url) => url === '/a.mp4')).toHaveLength(2)
  await arrive('/a.mp4')
  expect(await (await film).text()).toBe('/a.mp4')
})

it('tries again when the line breaks, and gives up on a file that isn’t there', async () => {
  door.inOrder([['/a.webp', '/gone.webp']])
  const lost = expect(door.bytes('/gone.webp')).rejects.toThrow('404')
  coming.get('/gone.webp')!.missing()
  coming.get('/a.webp')!.breakOff()
  await quiet()
  await lost
  expect(door.over(['/gone.webp'])).toBe(true)
  expect(door.over(['/a.webp'])).toBe(false)
  await vi.advanceTimersByTimeAsync(700)
  expect(asked).toEqual(['/a.webp', '/gone.webp', '/a.webp'])
  await arrive('/a.webp')
  expect(door.here(['/a.webp'])).toBe(true)
})

it('knows how fast the line is, not counting the time in which nothing was on its way', async () => {
  expect(door.speed()).toBe(0)
  void door.bytes('/12345.webp')
  await vi.advanceTimersByTimeAsync(4)
  await arrive('/12345.webp')
  await vi.advanceTimersByTimeAsync(1000)
  expect(door.speed()).toBeCloseTo('/12345.webp'.length / 4)
})
