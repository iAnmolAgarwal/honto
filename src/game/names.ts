import type { Badge } from './contract'

const FIRST = [
  'Copper', 'Night', 'Paper', 'Lucky', 'Rusty', 'Velvet', 'Golden', 'Silver', 'Quiet', 'Brave', 'Clever', 'Misty', 'Amber', 'Crimson', 'Jade', 'Ivory',
  'Cobalt', 'Scarlet', 'Winter', 'Summer', 'Autumn', 'Thunder', 'Shadow', 'Lunar', 'Solar', 'Frosty', 'Ember', 'Marble', 'Neon', 'Royal', 'Stormy', 'Gentle',
]
const SECOND = [
  'Fox', 'Wolf', 'Owl', 'Koi', 'Moth', 'Blade', 'Echo', 'Crane', 'Tiger', 'Heron', 'Lynx', 'Otter', 'Raven', 'Panda', 'Falcon', 'Turtle',
  'Comet', 'Lantern', 'Badger', 'Sparrow', 'Dragon', 'Whale', 'Rabbit', 'Hawk', 'Gecko', 'Puffin', 'Bison', 'Cricket', 'Dolphin', 'Marmot', 'Kite', 'Drum',
]
const COLOURS = [
  '#ff7a1a', '#ffd21f', '#4cc9f0', '#f72585', '#80ed99', '#b388ff', '#ff5d5d', '#2ec4b6', '#ff9ecd', '#a7c957', '#5e8bff', '#ffb703',
  '#00d9a3', '#e07aff', '#ff8fa3', '#7bdff2', '#d4e157', '#ff6f3c', '#64dfdf', '#c77dff', '#f4a261', '#90e0ef', '#ef476f', '#9ef01a',
]

const at = <T>(list: readonly T[], random: () => number): T => list[Math.floor(random() * list.length)] as T

/** A name nobody in `taken` has. It never fails: once the plain names run out it adds a number. */
export function newBadge(taken: ReadonlySet<string>, random: () => number): Badge {
  const colour = at(COLOURS, random)
  const plain = `${at(FIRST, random)} ${at(SECOND, random)}`
  if (!taken.has(plain)) return { name: plain, colour }
  const free = FIRST.flatMap((a) => SECOND.map((b) => `${a} ${b}`)).filter((name) => !taken.has(name))
  if (free.length > 0) return { name: at(free, random), colour }
  let number = 2
  while (taken.has(`${plain} ${number}`)) number++
  return { name: `${plain} ${number}`, colour }
}

export const SPIRITS: readonly Badge[] = ['Pale Bell', 'Hollow Reed', 'Drifting Ash', 'Old Well', 'Lost Thread', 'White Smoke', 'Still Water', 'Bent Nail', 'Last Candle']
  .map((name) => ({ name, colour: '#c9b8ff' }))
