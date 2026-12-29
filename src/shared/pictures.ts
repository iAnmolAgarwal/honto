import { bytes, takesTurns } from './door.ts'
import { WORLD, WORLDS, type WorldName } from './world.ts'

/** The last picture of every film of the big moment, for people who asked for less motion. */
export const LAST_PICTURES = {
  'safe': 'last-safe', 'fell': 'last-fall', 'lie-caught': 'last-safe-lie', 'truth-believed': 'last-safe-truth', 'lie-believed': 'last-fall-lie', 'truth-doubted': 'last-fall-truth',
} as const

const EVERYWHERE = [
  'alone', 'alone-same', 'comeback', 'end', 'fallen', 'fallen-truth', 'giant', 'leap', 'leap-left',
  'lobby', 'next', 'pick', 'platform', 'ready', 'ready-late', 'reset', 'safe', 'safe-truth', 'title', 'win',
] as const
const SIDED = ['safe', 'safe-truth', 'fallen', 'fallen-truth', 'alone', 'alone-same', 'ready', 'ready-late', ...Object.values(LAST_PICTURES)] as const
export type Sided = (typeof SIDED)[number]
export type Picture = `left/${Sided}` | (typeof EVERYWHERE)[number] | (typeof LAST_PICTURES)[keyof typeof LAST_PICTURES] | 'hood'

/** Every picture that a world has: the last pictures if it has films, and the hood if its opening is told in shots. */
export const picturesOf = (world: WorldName): readonly Picture[] => [
  ...(world === 'ink' ? SIDED.map((name) => `left/${name}` as const) : []),
  ...EVERYWHERE, ...(WORLDS[world].films ? Object.values(LAST_PICTURES) : []), ...(WORLDS[world].opening === 'shots' ? ['hood' as const] : []),
]

/** The world is passed in, because the build asks as well, and it has no address. */
export function pictureUrl(name: Picture, world: WorldName): string {
  // The painted title is the same everywhere. The two `ready` pictures are the first pictures of the films, so without films they are the platform.
  if (name === 'title') return '/pictures/title.webp'
  const file = !WORLDS[world].films && (name === 'ready' || name === 'ready-late') ? 'platform' : name
  return `${WORLDS[world].pictures}/${file}.webp`
}

/** The first screen. These two are asked for in the head of the page, before any code runs, so they don't go through the door. */
export const AT_ONCE: readonly Picture[] = ['title', 'giant']
const unpacked = new Map<string, string>()

/** On the page for one player it stays empty until its turn has come. */
export function picture(name: Picture): HTMLImageElement {
  const image = new Image()
  image.decoding = 'sync'
  image.alt = ''
  image.draggable = false
  const url = pictureUrl(name, WORLD)
  if (!takesTurns() || AT_ONCE.includes(name)) image.src = url
  else {
    void bytes(url).then((blob) => {
      if (!unpacked.has(url)) unpacked.set(url, URL.createObjectURL(blob))
      image.src = unpacked.get(url)!
    }, () => { /* it stays empty, like a picture that can't be loaded */ })
  }
  return image
}
