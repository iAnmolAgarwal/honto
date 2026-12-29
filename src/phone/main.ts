import '../shared/theme.css'
import './phone.css'
import type { PhoneView } from '../game/contract'
import { keepAwake } from '../shared/awake'
import { claim, type Bubble } from '../shared/bubble'
import { connect, publicServer, type Refusal, type Status } from '../shared/connect'
import { booth, button, el, twoLines } from '../shared/dom'
import { timeLeft } from '../shared/words'
import { awakeCard, cardOf, statusCard, type Card, type Choice } from './cards'
import { loadChime } from './chime'

/** The server ignores taps this soon after a change, because they were aimed at what was there before. So do the buttons. */
const SETTLE_MS = 550
const LONG_AWAY_MS = 15_000

/** On https a phone stays awake without being asked. But one that was never tapped can't buzz or chime, and then the first person the giant picks may never notice. */
const NEEDS_A_TAP = location.protocol === 'https:'

let view: PhoneView | null = null
let clock = 0
let status: Status | Refusal | 'connecting' = 'connecting'
let tapped = false
let longAway = false
let away: ReturnType<typeof setTimeout> | undefined = setTimeout(stillAway, LONG_AWAY_MS)
let shown = ''
let bubble: Bubble | null = null
const time = el('p', 'time')
const page = el('main', 'card')
page.ariaLive = 'polite'
document.body.append(page)

const awake = keepAwake(show)
if (NEEDS_A_TAP) document.addEventListener('click', () => { if (!tapped) { tapped = true; show() } })
const chime = loadChime()
const line = connect({
  role: 'phone',
  booth: booth(),
  onView: (next, offset) => { clock = offset; view = next; show() },
  onStatus: (next) => {
    // Nothing has arrived yet, so this is still the first connection.
    status = next === 'reconnecting' && !view ? 'connecting' : next
    clearTimeout(away)
    longAway = false
    if (next === 'reconnecting') away = setTimeout(stillAway, LONG_AWAY_MS)
    show()
  },
})

show()

function stillAway(): void { longAway = true; show() }

function press({ send }: Choice): void {
  if (send === 'use-this-one') location.reload()
  // The tap itself is what was needed: see shared/awake.ts and NEEDS_A_TAP.
  else if (send !== 'stay-awake') line.send(send)
}

function tapCard(view: PhoneView): Card | null {
  if (awake.needsTap()) return awakeCard(view)
  const card = NEEDS_A_TAP && !tapped ? awakeCard(view) : null
  return card && { ...card, text: 'Tap once, so this phone can call you.' }
}

/** What the phone says while there is no game to show. */
function problemCard(): Card | null {
  const plain = { tone: 'ink', colour: '#f7f1e9' } as const
  switch (status) {
    case 'no-booth':
    case 'wrong-key': return { ...plain, title: 'No game here', text: 'Scan the code on the big screen again.' }
    case 'over': return { ...plain, title: 'Game closed', text: 'Nobody played for a long time. The big screen can open a new game.' }
    case 'full': return { ...plain, title: 'It’s full', text: 'Keep this page open. You join when there is room.' }
    case 'too-fast': return { ...plain, title: 'Too many taps', text: 'Wait a moment, then go on.', buttons: { kind: 'one', choice: { label: 'Go on', send: 'use-this-one' } } }
    default: {
      const card = statusCard(status, view?.you.colour ?? null, longAway)
      return card && longAway && publicServer() ? { ...card, text: 'Still connecting. Is your internet on?' } : card
    }
  }
}

function show(): void {
  const card = problemCard() ?? (view && (tapCard(view) ?? cardOf(view)))
  if (!card) return
  const key = JSON.stringify(card)
  if (key === shown) return
  // The same card with another answer marked: nothing moves and nothing waits.
  const same = shown !== '' && page.dataset['title'] === (card.title ?? card.speech?.name ?? '') && page.dataset['asks'] === asks(card)
  shown = key
  draw(card, same)
  // Phones only buzz for a page that has been tapped, which almost everyone has done by now.
  if (card.buzz && !same && navigator.userActivation?.hasBeenActive) navigator.vibrate?.([200, 100, 200, 100, 400])
  if (view?.kind === 'picked' && !same) chime()
}

/** The words on the buttons. Other words mean another question, and the second half of a double tap must not answer it. */
function asks({ buttons }: Card): string {
  if (!buttons) return ''
  const choices = buttons.kind === 'pair' ? buttons.choices : buttons.kind === 'offer' ? [buttons.yes, buttons.no] : [buttons.choice]
  return choices.map((choice) => choice.label).join()
}

function draw(card: Card, same: boolean): void {
  page.dataset['title'] = card.title ?? card.speech?.name ?? ''
  page.dataset['asks'] = asks(card)
  page.className = `card ${card.tone} ${card.buttons ? `has-${card.buttons.kind}` : ''}`
  document.documentElement.style.setProperty('--own', card.colour)
  document.documentElement.dataset['tone'] = card.tone
  document.documentElement.dataset['glow'] = String(card.glow === true)
  const parts: Node[] = []
  bubble = null
  if (card.speech) {
    bubble = claim(card.speech.says)
    const name = el('div', 'card-name big', ...twoLines(card.speech.name).map((word) => el('span', '', word)))
    name.style.setProperty('--colour', card.speech.colour)
    parts.push(el('div', `speech ${card.speech.says}`, bubble.element, name))
  }
  if (card.hint) parts.push(el('p', 'hint', card.hint))
  if (card.title) parts.push(el('h1', 'big', card.title))
  if (card.text) parts.push(el('p', 'text', card.text))
  if (card.buttons) parts.push(buttons(card.buttons, same))
  if (card.habit) parts.push(el('p', 'habit', card.habit))
  if (card.deadline) parts.push(time)
  page.replaceChildren(...parts)
  tellTime()
  fit()
}

function buttons(group: NonNullable<Card['buttons']>, same: boolean): HTMLElement {
  const make = (choice: Choice, look: string) => {
    const node = button(`btn big ${look} ${choice.picked ? 'picked' : ''}`, () => press(choice), el('span', '', choice.label))
    if (choice.picked !== undefined) node.ariaPressed = String(choice.picked)
    return node
  }
  const nodes = group.kind === 'pair' ? group.choices.map((choice) => make(choice, 'equal'))
    : group.kind === 'offer' ? [make(group.yes, 'equal'), make(group.no, 'quiet')]
    : [make(group.choice, 'equal')]
  if (!same) {
    for (const node of nodes) node.disabled = true
    setTimeout(() => { for (const node of nodes) node.disabled = false }, SETTLE_MS)
  }
  return el('div', `buttons ${group.kind} ${group.kind === 'pair' && group.across ? 'across' : ''}`, ...nodes)
}

function tellTime(): void {
  const deadline = view && 'deadline' in view && status === 'live' ? view.deadline : null
  const words = deadline === null ? '' : timeLeft(deadline - Date.now() - clock)
  if (time.textContent === words) return
  const appears = time.textContent === ''
  time.textContent = words
  // The line needs room of its own, or a small phone cuts it off.
  if (appears) fit()
}
setInterval(tellTime, 250)

/** Every size on the card hangs on --all. The title, the speech and the buttons also shrink on their own until their longest word fits. */
function fit(): void {
  const { style } = page
  for (const name of ['--all', '--title', '--label', '--speech']) style.setProperty(name, '1')
  const inner = getComputedStyle(page)
  const room = page.clientWidth - parseFloat(inner.paddingLeft) - parseFloat(inner.paddingRight)
  const title = page.querySelector<HTMLElement>('h1')
  if (title) {
    title.style.cssText = 'width:min-content;max-width:none'
    style.setProperty('--title', String(Math.min(1, room / title.offsetWidth)))
    title.style.cssText = ''
  }
  const speech = page.querySelector<HTMLElement>('.speech')
  if (speech) style.setProperty('--speech', String(Math.min(1, (room * 0.98) / speech.offsetWidth)))
  // Both labels get the same size: the one the longer label needs.
  const labels = [...page.querySelectorAll<HTMLElement>('.btn span')]
  const widest = Math.max(0, ...labels.map((label) => label.scrollWidth / (label.parentElement!.clientWidth * 0.9)))
  style.setProperty('--label', String(Math.min(1, 1 / widest)))
  for (let all = 1; page.scrollHeight > page.clientHeight + 1 && all > 0.45; all -= 0.03) style.setProperty('--all', String(all))
  const name = page.querySelector('.card-name')?.getBoundingClientRect()
  const beside = page.classList.contains('has-pair')
  if (bubble && name) bubble.pointAt(beside ? { x: page.querySelector('.speech.left') ? name.x : name.right, y: name.y + name.height / 2 } : { x: name.x + name.width / 2, y: name.y })
}

new ResizeObserver(fit).observe(page)
void document.fonts.ready.then(fit)
