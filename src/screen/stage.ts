/** Draws one beat at a time: the scene at the back, the words and the score in front. The big screen and the solo page both use it. */
import { ROUNDS, type ScreenView, type Side } from '../game/contract'
import type { Pace } from '../game/state'
import { claim, type Bubble, type Point } from '../shared/bubble'
import { calm, whenCalmChanges } from '../shared/calm'
import { prepareAll, prepareQuickly, prepareRound, title as livingTitle } from '../alive/modules'
import { el, twoLines } from '../shared/dom'
import { picture } from '../shared/pictures'
import { qrCode } from '../shared/qr'
import { extraSound, language, sound, type Moment } from '../shared/sound'
import { WORLD, WORLDS } from '../shared/world'
import type { Beat, Word } from './beats'
import { Changes } from './changes'
import { cutFor } from './cuts'
import { SCENES, type Scene, type SceneName } from './scenes'
import { Story, type Now } from './story'
import { Supply, type Step } from './turns'

export interface StageOptions {
  readonly alone: boolean
  readonly pace: Pace
  /** When given, the two towers become buttons. */
  readonly onChoose?: (side: Side) => void
}

/** While one of these is up, nobody is running. */
const BETWEEN_GAMES: ReadonlySet<SceneName> = new Set<SceneName>(['waiting', 'lobby', 'came-back', 'win', 'ended', 'next-player'])

/** Somebody may have chosen, and the tower hasn't been hit yet. */
const SECRET: ReadonlySet<Moment> = new Set<Moment>(['says-left', 'says-right', 'leap', 'paused'])

export class Stage {
  readonly element = el('div', 'stage')
  /** Where a page can add its own buttons. */
  readonly controls = el('div', 'controls')
  private readonly views = el('div', 'views')
  private readonly changes = new Changes(this.views, (from, to) => cutFor(from, to, this.options.alone))
  /** The two halves of the view that is up: the scene, and the words over it. */
  private back = el('div', 'back')
  private front = el('div', 'front')
  private readonly scenes = new Map<SceneName, Scene>()
  private readonly options: StageOptions
  private readonly story: Story
  /** One player in black ink gets everything in turns, so that the title stands at once. */
  private readonly supply: Supply | null
  /** The spirit's eyes, close up, both ways. */
  private readonly eyes: Readonly<Record<'away' | 'along', HTMLImageElement>>
  private beat: Beat | null = null
  private bubble: Bubble | null = null
  private aimed = ''
  private frame = 0

  constructor(options: StageOptions) {
    this.options = options
    // First of all, so that no picture below is fetched before its turn.
    this.supply = options.alone && WORLD === 'ink' ? new Supply(language(), () => this.films()) : null
    this.eyes = { away: picture('alone'), along: picture('alone-same') }
    this.story = new Story({ alone: options.alone, pace: options.pace, language: language(), calm, films: () => this.films() === 'here', filmed: WORLDS[WORLD].films !== null, draw: (beat, now) => this.draw(beat, now) })
    // Every scene is made now, so every picture is asked for now. Nothing that loads later can give an answer away.
    for (const name of Object.keys(SCENES) as SceneName[]) this.scenes.set(name, SCENES[name](options.alone))
    if (!this.supply) {
      void this.scenes.get('opening')!.prepare?.()
      if (WORLD === 'ink') void prepareAll()
    }
    this.element.append(this.views, this.controls)
    this.element.classList.toggle('alone', options.alone)
    new ResizeObserver(() => this.fit()).observe(this.element)
    void document.fonts.ready.then(() => this.fit())
  }

  /** `elapsed`: how long this has been told already, for a page that opens in the middle. */
  show(view: ScreenView, elapsed = 0): void { this.story.show(view, elapsed) }

  /** Settles when the opening can begin without missing anything. */
  async opens(): Promise<void> {
    this.supply?.watches()
    await this.scenes.get('opening')!.opens?.()
  }

  /** Somebody has skipped the opening or the rule. */
  skips(): void {
    this.supply?.skips()
    if (WORLD === 'ink') void prepareQuickly()
  }

  /** Whether the game may go on from here without anything missing later. If not, `hurry` settles when it may. */
  ready(step: Step): boolean { return this.supply?.ready(step) ?? true }
  async hurry(step: Step): Promise<void> { await this.supply?.hurry(step) }

  /** Call it while the player's first tap is being handled. */
  touch(): void { for (const scene of this.scenes.values()) scene.touch?.() }

  private films(): 'here' | 'coming' | 'never' { return this.scenes.get('leap')?.films?.() ?? 'never' }

  /** The first screen has been drawn. Now the line belongs to what comes after it. */
  private async begin(supply: Supply): Promise<void> {
    const drawings = [...this.element.querySelectorAll('img')].filter((image) => image.src)
    await Promise.allSettled([...drawings.map((image) => image.decode()), document.fonts.ready])
    await new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); setTimeout(done, 150) /* a hidden page draws nothing */ })
    supply.start()
    const awake = async () => { void livingTitle.prepare(); await this.scenes.get('opening')!.prepare?.(); await prepareRound() }
    whenCalmChanges(() => { supply.order(); void awake() })
    await awake()
  }

  /** How many milliseconds the picture still needs for the reveal that it is telling. */
  busyFor(): number { return this.story.left() }

  /** Marks the tower the player took. The other one can no longer be pressed, and looks it. */
  choose(side: Side | null): void {
    if (side !== null) this.supply?.hold(true)
    for (const tower of this.front.querySelectorAll<HTMLElement>('.tower')) {
      tower.classList.toggle('chosen', tower.dataset['side'] === side)
      if (tower instanceof HTMLButtonElement) tower.disabled = side !== null
    }
  }

  private draw(beat: Beat, { at, heardFor, telling, filmAt, endingAt }: Now): void {
    const before = this.beat
    if (before && JSON.stringify(before) === JSON.stringify(beat)) return
    this.beat = beat
    const scene = this.scenes.get(beat.scene)!
    const sameScene = before?.scene === beat.scene
    if (sameScene) this.front.replaceChildren(...this.parts(beat, before))
    else {
      const old = before && this.scenes.get(before.scene)!
      // Ends a change that is still playing, so the scene it was leaving is free to be used again.
      this.changes.finish()
      this.back = el('div', 'back', scene.element)
      this.front = el('div', 'front', ...this.parts(beat, before))
      this.changes.show(el('div', 'view', this.back, this.front), beat.scene, () => old?.stop(beat.scene === 'paused'))
    }
    scene.play({ moment: beat.moment, flip: beat.flip, colour: beat.colour, leap: beat.leap, people: beat.people, alone: this.options.alone, at, filmAt, endingAt, fromLeap: before?.leap?.still === true && !before.leap.film && beat.leap === null, failed: () => this.story.withoutFilms() })
    this.element.dataset['scene'] = beat.scene
    if (!SECRET.has(beat.moment)) this.supply?.hold(false)
    if (beat.scene === 'opening') this.supply?.opens()
    if (this.supply && !before) void this.begin(this.supply)
    if (BETWEEN_GAMES.has(beat.scene)) for (const each of this.scenes.values()) each.soon?.()
    if (before?.moment !== beat.moment) sound(beat.moment, { alone: this.options.alone, round: beat.round, telling }, heardFor)
    if (beat.moment === 'lobby' && before?.moment === 'lobby' && beat.people.length > before.people.length) extraSound('someone-joined')
    this.fit()
  }

  private parts(beat: Beat, before: Beat | null): Node[] {
    const parts: Node[] = []
    if (beat.scene === 'waiting') parts.push(title())
    if (beat.people.length > 0) parts.push(people(beat.people, before?.people.length ?? 0))
    const words = el('div', 'words', ...beat.words.map((word) => wordElement(word, beat.flip)))
    if (WORLD === 'ink' && beat.moment === 'legend') words.classList.add('legend')
    if (WORLD === 'ink' && ['rule', 'searching', 'secret', 'paused'].includes(beat.scene)) words.classList.add('below-face')
    this.bubble = beat.speech && claim(beat.speech.says)
    if (beat.speech && this.bubble) {
      // Let the short ink wipe clear both speakers before the balloon opens.
      if (WORLD === 'ink' && before?.scene === 'secret') this.bubble.element.style.setProperty('--speech-delay', '270ms')
      const hangs = speech(this.bubble, beat.speech)
      // Something else has changed. The bubble is up already, so it doesn't open again.
      hangs.classList.toggle('said', before?.scene === beat.scene)
      parts.push(hangs)
    }
    if (beat.words.length > 0) parts.push(words)
    if (beat.eyes) parts.push(eyes(beat, this.eyes[beat.scene === 'spirit-looks-along' ? 'along' : 'away']))
    if (beat.crowd) {
      const { leaders, side, look } = beat.crowd
      const list = leaders.map(({ badge, points, place }) => { const name = el('span', '', badge.name); name.style.color = badge.colour; return el('li', '', `${place}.`, name, el('b', '', String(points))) })
      parts.push(el('div', `crowd ${flipped(side, beat.flip)} ${look}`, el('p', 'big', 'Leaderboard'), el('ol', '', ...list)))
    }
    if (beat.table) {
      const { title, entries, yours } = beat.table
      parts.push(el('div', 'table', ...(title ? [el('p', '', title)] : []), el('ol', '', ...entries.map(({ badge, survived, rank }) => el('li', rank === yours ? 'yours' : '', `${rank}. ${badge.name} ${survived}`)))))
    }
    if (beat.towers) parts.push(this.towers())
    if (beat.qr) { const code = qrCode(beat.qr); code.classList.toggle('large', beat.scene === 'waiting'); code.classList.add(flipped('right', beat.flip)); parts.push(code) }
    if (beat.strip) {
      const { name, marks, does, goal } = beat.strip
      const boxes = Array.from({ length: ROUNDS }, (_, i) => el('i', marks[i] ?? ''))
      const row = el('div', 'marks', ...boxes)
      row.role = 'img'
      row.ariaLabel = `${marks.filter((mark) => mark === 'safe').length} safe, ${marks.filter((mark) => mark === 'fell').length} fallen`
      parts.push(el('div', 'strip', el('b', '', name), ...(does ? [el('span', `does ${does === 'has chosen' ? 'chosen' : ''}`, does)] : []), ...(goal ? [el('span', 'goal', goal)] : []), row))
    }
    return parts
  }

  private towers(): HTMLElement {
    const { onChoose } = this.options
    const canChoose = onChoose && this.beat?.scene !== 'rule'
    const tower = (side: Side) => {
      const node = canChoose ? el('button', 'tower big', side) : el('div', 'tower big', side)
      node.dataset['side'] = side
      if (canChoose) node.addEventListener('click', () => onChoose(side))
      return node
    }
    return el('div', `towers ${canChoose ? 'open' : ''}`, tower('left'), tower('right'))
  }

  /** Makes every word as large as its place allows. */
  private fit(): void {
    for (const word of this.front.querySelectorAll<HTMLElement>('.word')) {
      word.style.setProperty('--fit', '1')
      const room = word.clientWidth
      const wide = Math.max(...[...word.children].map((line) => line.getBoundingClientRect().width))
      if (wide > room) word.style.setProperty('--fit', String(Math.floor((room / wide) * 1000) / 1000))
    }
    this.aimed = ''
    this.aim()
  }

  /** Keeps the tail on the speaker while the bubble is up, wherever the scene moves them. */
  private readonly aim = (): void => {
    cancelAnimationFrame(this.frame)
    if (!this.bubble || !this.beat) return
    const at = this.speakerAt()
    const key = at ? `${at.x.toFixed(1)} ${at.y.toFixed(1)}` : ''
    if (at && key !== this.aimed) {
      this.aimed = key
      const { width, height } = this.element.getBoundingClientRect()
      const card = this.beat.speech?.card
      this.bubble.pointAt(at, height > width ? { reach: width * 0.09 } : { gap: card ? 0 : width * 0.085, reach: width * 0.12 })
    }
    this.frame = requestAnimationFrame(this.aim)
  }

  private speakerAt(): Point | null {
    const card = this.front.querySelector('.card-name')?.getBoundingClientRect()
    if (card) return { x: this.beat?.speech?.says === 'right' ? card.left : card.right, y: card.top + card.height / 2 }
    const mouth = this.beat && this.scenes.get(this.beat.scene)?.mouth
    if (!mouth) return null
    // The picture covers its box, so part of it may hang over the sides.
    const box = this.back.getBoundingClientRect()
    const width = Math.max(box.width, (box.height * 16) / 9)
    const height = Math.max(box.height, (box.width * 9) / 16)
    const across = this.beat?.flip ? 1 - mouth.x : mouth.x
    return { x: box.x + box.width / 2 + (across - 0.5) * width, y: box.y + box.height / 2 + (mouth.y - 0.5) * height }
  }
}

const flipped = (side: Side, flip: boolean): Side => (flip ? (side === 'left' ? 'right' : 'left') : side)

function wordElement(word: Word, flip: boolean): HTMLElement {
  const side = word.side === 'middle' ? 'middle' : flipped(word.side, flip)
  const node = el('div', `word ${word.big ? 'big' : ''} ${side} ${word.look ?? ''} ${word.stacked ? 'stacked' : ''}`, ...word.lines.flatMap((line) => [el('span', '', line), ' ']))
  node.style.setProperty('--size', String(word.size))
  node.style.setProperty('--width', String(word.width))
  node.style.setProperty('--in', String(word.in))
  if (word.top !== undefined) node.style.top = `${word.top}cqw`
  if (word.bottom !== undefined) node.style.bottom = `${word.bottom}cqw`
  if (word.colour) node.style.setProperty('--colour', word.colour)
  return node
}

function title(): HTMLElement {
  const painted = picture('title')
  painted.alt = '本当'
  return el('h1', 'title', painted, el('span', 'big', 'Truth or lie?'))
}

/** It hangs on the side that it names: LEFT on the left, RIGHT on the right. */
function speech(bubble: Bubble, { says, card }: NonNullable<Beat['speech']>): HTMLElement {
  const name = card && el('div', 'card-name big', ...twoLines(card.name).map((line) => el('span', '', line)))
  if (card && name) {
    name.style.setProperty('--colour', card.colour)
    // A long name gets smaller letters, so the bubble keeps its place.
    name.style.setProperty('--letters', String(Math.max(...twoLines(card.name).map((line) => line.length))))
  }
  return el('div', `speech ${says} ${card ? 'with-card' : ''}`, name, bubble.element)
}

/** The spirit's eyes again, close up, because they are small in the drawing and they are the only clue. */
function eyes(beat: Beat, close: HTMLImageElement): HTMLElement {
  const node = el('div', `eyes ${flipped('left', beat.flip)}`, close)
  node.classList.toggle('flip', beat.flip)
  return node
}

const MOST_LIGHTS = 150

/** Every phone is a light in the giant's body. */
function people(colours: readonly string[], before: number): HTMLElement {
  const lights = colours.slice(-MOST_LIGHTS).map((colour, i) => {
    const light = el('i', colours.length > before && i === Math.min(colours.length, MOST_LIGHTS) - 1 ? 'new' : '')
    light.style.cssText = `left:${3 + ((i * 0.618034) % 1) * 70}%;top:${13 + ((i * 0.754878) % 1) * 38}%;--colour:${colour}`
    return light
  })
  return el('div', 'people', ...lights)
}
