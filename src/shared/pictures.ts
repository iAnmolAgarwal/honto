/** The last picture of every film of the big moment, for people who asked for less motion. */
export const LAST_PICTURES = {
  'safe': 'last-safe', 'fell': 'last-fall', 'lie-caught': 'last-safe-lie', 'truth-believed': 'last-safe-truth', 'lie-believed': 'last-fall-lie', 'truth-doubted': 'last-fall-truth',
} as const

export const PICTURES = [
  'alone', 'alone-same', 'comeback', 'end', 'fallen', 'fallen-truth', 'giant', 'leap', 'leap-left',
  'lobby', 'next', 'pick', 'platform', 'ready', 'ready-late', 'reset', 'safe', 'safe-truth', 'title', 'win', ...Object.values(LAST_PICTURES),
] as const
export type Picture = (typeof PICTURES)[number]

export const pictureUrl = (name: Picture): string => `/pictures/${name}.webp`

export function picture(name: Picture): HTMLImageElement {
  const image = new Image()
  image.decoding = 'sync'
  image.alt = ''
  image.draggable = false
  image.src = pictureUrl(name)
  return image
}
