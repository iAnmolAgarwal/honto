/** Draws one beat at a time: the scene at the back, the words and the score in front. The big screen and the solo page both use it. */
import { ROUNDS, type Badge, type ScreenView, type Side } from '../game/contract'
import type { Pace } from '../game/state'
import { Bubble, type Point } from '../shared/bubble'
import { el, twoLines } from '../shared/dom'
import { picture } from '../shared/pictures'
import { qrCode } from '../shared/qr'
import { sound } from '../shared/sound'
import { beatOf, spinning, type Beat, type Word } from './beats'
import { Changes } from './changes'
import { SCENES, type Scene, type SceneName } from './scenes'

export interface StageOptions {
  readonly alone: boolean
  readonly pace: Pace
  /** When given, the two towers become buttons. */
  readonly onChoose?: (side: Side) => void
}

const SPIN_EVERY_MS = 110

export class Stage {
  readonly element = el('div', 'stage')
  /** Where a page can add its own buttons. */
  readonly controls = el('div', 'controls')
  private readonly views = el('div', 'views')
  private readonly changes = new Changes(this.views)
  /** The two halves of the view that is up: the scene, and the words over it. */
  private back = el('div', 'back')
  private front = el('div', 'front')
  private readonly scenes = new Map<SceneName, Scene>()
  private readonly options: StageOptions
  private timer: ReturnType<typeof setTimeout> | undefined
  private last = ''
  /** The view being told, since when, and when a pause stopped it. */
  private story: { readonly key: string; readonly at: number; stoppedAt: number | null } = { key: '', at: 0, stoppedAt: null }
  private beat: Beat | null = null
  private bubble: Bubble | null = null
  private aimed = ''
  private frame = 0

  constructor(options: StageOptions) {
    this.options = options
    // Every scene is made now, so every picture is fetched now. Nothing that loads later can give an answer away.
    for (const name of Object.keys(SCENES) as SceneName[]) this.scenes.set(name, SCENES[name]())
    this.element.append(this.views, this.controls)
    this.element.classList.toggle('alone', options.alone)
    new ResizeObserver(() => this.fit()).observe(this.element)
    void document.fonts.ready.then(() => this.fit())
  }

  show(view: ScreenView): void {
    const key = JSON.stringify(view)
    if (key === this.last) return
    this.last = key
    clearTimeout(this.timer)
    const { alone, pace } = this.options
    const now = Date.now()
    if (view.kind === 'paused') this.story.stoppedAt ??= now
    else if (this.story.key !== key) this.story = { key, at: now, stoppedAt: null }
    else if (this.story.stoppedAt !== null) this.story = { key, at: this.story.at + now - this.story.stoppedAt, stoppedAt: null }

    // These two are told in parts. After a pause the story goes on where it stopped, and doesn't start over.
    const beat = beatOf(view, { alone, part: 'leap' })
    if (view.kind === 'picking' && view.spin.length > 0 && !calm()) this.spin(beat, view.spin, this.story.at + pace.spinning - 700)
    else if (view.kind === 'reveal') {
      const fall = () => this.draw(beatOf(view, { alone, part: 'fall' }))
      const left = this.story.at + pace.leap - now
      if (left <= 0) fall()
      else { this.draw(beat); this.timer = setTimeout(fall, left) }
    } else this.draw(beat)
  }

  /** Marks the tower the player took. The other one stays as bright as before. */
  choose(side: Side | null): void {
    for (const tower of this.front.querySelectorAll<HTMLElement>('.tower')) {
      tower.classList.toggle('chosen', tower.dataset['side'] === side)
      if (tower instanceof HTMLButtonElement) tower.disabled = side !== null
    }
  }

  private spin(beat: Beat, names: readonly string[], until: number, turn = 0): void {
    const left = until - Date.now()
    if (left <= 0) { this.draw(beat); return }
    this.draw(spinning(beat, names[turn % names.length]!), turn === 0)
    this.timer = setTimeout(() => this.spin(beat, names, until, turn + 1), Math.min(left, SPIN_EVERY_MS))
  }

  private draw(beat: Beat, loud = true): void {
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
      this.changes.show(el('div', 'view', this.back, this.front), beat.scene, () => old?.stop())
    }
    scene.play({ flip: beat.flip, colour: beat.colour })
    this.element.dataset['scene'] = beat.scene
    if (loud && before?.moment !== beat.moment) sound(beat.moment)
    if (beat.moment === 'lobby' && before?.moment === 'lobby' && beat.people.length > before.people.length) sound('someone-joined')
    this.fit()
  }

  private parts(beat: Beat, before: Beat | null): Node[] {
    const parts: Node[] = []
    if (beat.scene === 'waiting') parts.push(title())
    if (beat.people.length > 0) parts.push(people(beat.people, before?.people.length ?? 0))
    const words = el('div', 'words', ...beat.words.map((word) => wordElement(word, beat.flip)))
    this.bubble = beat.speech && new Bubble(beat.speech.says)
    if (beat.speech && this.bubble) parts.push(speech(this.bubble, beat.speech.card, beat.flip))
    if (beat.words.length > 0) parts.push(words)
    if (beat.eyes) parts.push(eyes(beat))
    if (beat.crowd) {
      const { correct, wrong, leaders, side } = beat.crowd
      const list = leaders.map(({ badge, points }) => { const name = el('span', '', badge.name); name.style.color = badge.colour; return el('li', '', name, el('b', '', String(points))) })
      parts.push(el('div', `crowd ${flipped(side, beat.flip)}`, el('p', 'big', `${correct} correct`), el('p', 'big', `${wrong} wrong`), el('ol', '', ...list)))
    }
    if (beat.table) {
      parts.push(el('ol', 'table', ...beat.table.entries.map(({ badge, survived, rank }) => el('li', rank === beat.table!.yours ? 'yours' : '', `${rank}. ${badge.name} ${survived}`))))
    }
    if (beat.towers) parts.push(this.towers())
    if (beat.qr) { const code = qrCode(beat.qr); code.classList.toggle('large', beat.scene === 'waiting'); if (beat.crowd) code.classList.add(flipped('right', beat.flip)); parts.push(code) }
    if (beat.strip) {
      const { name, marks, note } = beat.strip
      const boxes = Array.from({ length: ROUNDS }, (_, i) => el('i', marks[i] ?? ''))
      const row = el('div', 'marks', ...boxes)
      row.role = 'img'
      row.ariaLabel = `${marks.filter((mark) => mark === 'safe').length} safe, ${marks.filter((mark) => mark === 'fell').length} fallen`
      parts.push(el('div', 'strip', el('b', '', name), row, el('span', '', note)))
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
    if (card) return { x: this.beat?.flip ? card.left : card.right, y: card.top + card.height / 2 }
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

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
const flipped = (side: Side, flip: boolean): Side => (flip ? (side === 'left' ? 'right' : 'left') : side)

function wordElement(word: Word, flip: boolean): HTMLElement {
  const side = word.side === 'middle' ? 'middle' : flipped(word.side, flip)
  const node = el('div', `word ${word.big ? 'big' : ''} ${side} ${word.look ?? ''}`, ...word.lines.map((line) => el('span', '', line)))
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

function speech(bubble: Bubble, card: Badge | null, flip: boolean): HTMLElement {
  const name = card && el('div', 'card-name big', ...twoLines(card.name).map((line) => el('span', '', line)))
  if (card && name) {
    name.style.setProperty('--colour', card.colour)
    // A long name gets smaller letters, so the bubble keeps its place.
    name.style.setProperty('--letters', String(Math.max(...twoLines(card.name).map((line) => line.length))))
  }
  return el('div', `speech ${flipped('left', flip)} ${card ? 'with-card' : ''}`, name, bubble.element)
}

/** The spirit's eyes again, close up, because they are small in the drawing and they are the only clue. */
function eyes(beat: Beat): HTMLElement {
  const close = picture(beat.scene === 'spirit-looks-along' ? 'alone-same' : 'alone')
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
