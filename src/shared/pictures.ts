import { WORLD, WORLDS, type WorldName } from './world.ts'

/** The last picture of every film of the big moment, for people who asked for less motion. */
export const LAST_PICTURES = {
  'safe': 'last-safe', 'fell': 'last-fall', 'lie-caught': 'last-safe-lie', 'truth-believed': 'last-safe-truth', 'lie-believed': 'last-fall-lie', 'truth-doubted': 'last-fall-truth',
} as const

const EVERYWHERE = [
  'alone', 'alone-same', 'comeback', 'end', 'fallen', 'fallen-truth', 'giant', 'leap', 'leap-left',
  'lobby', 'next', 'pick', 'platform', 'ready', 'ready-late', 'reset', 'safe', 'safe-truth', 'title', 'win',
] as const
export type Picture = (typeof EVERYWHERE)[number] | (typeof LAST_PICTURES)[keyof typeof LAST_PICTURES] | 'hood' | 'buried'

/** Every picture that a world has: the last pictures if it has films, and the hood if its opening is told in shots. */
export const picturesOf = (world: WorldName): readonly Picture[] => [
  ...EVERYWHERE, ...(WORLDS[world].films ? Object.values(LAST_PICTURES) : []), ...(WORLDS[world].opening === 'shots' ? ['hood' as const] : []),
  // What lies behind the living giant of the first screen.
  ...(world === 'ink' ? ['buried' as const] : []),
]

/** The world is passed in, because the build asks as well, and it has no address. */
export function pictureUrl(name: Picture, world: WorldName): string {
  // The painted title is the same everywhere. The two `ready` pictures are the first pictures of the films, so without films they are the platform.
  if (name === 'title') return '/pictures/title.webp'
  const file = !WORLDS[world].films && (name === 'ready' || name === 'ready-late') ? 'platform' : name
  return `${WORLDS[world].pictures}/${file}.webp`
}

export function picture(name: Picture): HTMLImageElement {
  const image = new Image()
  image.decoding = 'sync'
  image.alt = ''
  image.draggable = false
  image.src = pictureUrl(name, WORLD)
  return image
}
