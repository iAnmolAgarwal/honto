/** Which files an offline copy holds, besides the page itself. Only the build reads this, and writes them all into offline.js. */
import { turns } from '../screen/turns'
import { CLIPS, SONG_URL, soundUrl, type Clip } from '../shared/plans'
import { AT_ONCE, picturesOf, pictureUrl } from '../shared/pictures'
import { copyFor } from './keep'

const FONTS = ['reggae-one', 'encode-sans-condensed-600', 'encode-sans-condensed-800'].map((font) => `/fonts/${font}.woff2`)

/** In black ink a device holds what it fetches in its turns, and the first screen: its own size of the films and of the opening, or still pictures if it asks for less motion. */
const inks = [false, true].flatMap((calm) => [{ small: false, smallOpening: false }, { small: false, smallOpening: true }, { small: true, smallOpening: true }].map((sizes) => {
  const kind = { ...sizes, calm }
  return [copyFor('ink', kind), [...AT_ONCE.map((name) => pictureUrl(name, 'ink')), ...turns({ ...kind, language: 'A' }, false).flat()]] as const
}))
/** The other worlds take the title in strokes and the stones from the film. */
const others = (['lantern', 'storm'] as const).map((world) => [world, [
  ...picturesOf(world).map((name) => pictureUrl(name, world)), ...['title', 'rocks'].flatMap((name) => [`/opening/${name}.webp`, `/opening/small/${name}.webp`]),
  ...(Object.keys(CLIPS) as Clip[]).map(soundUrl), SONG_URL,
]] as const)

export const COPIES: Readonly<Record<string, readonly string[]>> = Object.fromEntries([...inks, ...others].map(([name, files]) => [name, [...new Set([...files, ...FONTS])]]))
