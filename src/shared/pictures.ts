export const PICTURES = [
  'alone', 'alone-same', 'comeback', 'end', 'fallen', 'fallen-truth', 'giant', 'leap', 'leap-left',
  'lobby', 'next', 'pick', 'platform', 'ready', 'ready-late', 'reset', 'safe', 'safe-truth', 'title', 'win',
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
