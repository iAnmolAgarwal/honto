/** Opens a booth of one's own on the public site, says who scans what, and then becomes its big screen. */
import '../shared/theme.css'
import './friends.css'
import { publicServer, serverAt } from '../shared/connect'
import { button, el } from '../shared/dom'
import { picture } from '../shared/pictures'
import { qrCode } from '../shared/qr'
import { loadSounds } from '../shared/sound'
import { asOwn, recall, remember, type Own } from './own'

const PATIENCE_MS = 8000
/** Smaller than any laptop or tablet. Such a screen is somebody's phone, and nobody could read the game from it. */
const PHONE_BELOW = 600

const page = el('main', 'setup')
document.body.append(page)
// The big screen's address comes and goes without loading a page, so going back has to load this one.
addEventListener('popstate', () => location.reload())

if (!publicServer()) location.replace('/screen')
else if (Math.min(screen.width, screen.height) < PHONE_BELOW) onPhone()
else void onLaptop()

function head(): HTMLElement {
  const painted = picture('title')
  painted.alt = '本当'
  const alone = el('a', 'alone', 'Back to title')
  alone.href = '/'
  return el('header', '', painted, el('h1', 'big', 'Play with friends'), alone)
}

/** One step, drawn as a panel of a manga page. */
function step(n: number, look: string, title: string, ...inside: readonly HTMLElement[]): HTMLElement {
  return el('section', `step ${look}`, el('div', 'inside', el('h2', 'big', el('i', '', String(n)), title), ...inside))
}

async function onLaptop(): Promise<void> {
  // Loaded here, so the click that shows the big screen turns its sound on as well.
  void loadSounds()
  const code = el('div', 'code', el('p', '', 'One moment'))
  const here = button('here', () => {}, el('b', '', 'Host on this computer'), el('span', '', 'Opens a second window'))
  const show = button('show big', () => {}, 'Show it')
  here.disabled = show.disabled = true
  page.replaceChildren(head(), el('div', 'steps',
    step(1, 'host', 'Host', el('p', '', 'One person leads the game. Only they scan this code.'), code, here),
    step(2, 'screen', 'Big screen', el('p', '', 'This window becomes the big screen. Everybody looks at it.'), show),
    step(3, 'players', 'Players', el('p', '', 'Everybody else scans the code on the big screen.'), el('p', '', 'One phone is enough. Spirits fill the empty places.')),
  ))
  const own = recall() ?? await open()
  if (!own) { nothingFree(); return }
  remember(own)
  const link = `/host?booth=${own.booth}`
  const drawn = qrCode(`${location.origin}${link}#key=${own.key}`)
  drawn.querySelector('b')?.remove()
  code.replaceChildren(drawn)
  here.disabled = show.disabled = false
  here.onclick = () => {
    const width = 420
    const height = Math.min(640, screen.availHeight - 80)
    // The new window gets a copy of what this one remembers. Only without that does the key have to be in its address.
    const opened = window.open(recall() ? link : `${link}#key=${own.key}`, 'honto-host', `popup,width=${width},height=${height},left=${screen.availWidth - width - 20},top=${screen.availHeight - height - 40}`)
    if (opened) void becomeScreen(own, true)
  }
  show.onclick = () => void becomeScreen(own, false)
}

/** The same window goes on as the big screen, inside the click: that is what browsers want before they allow full screen and sound. */
async function becomeScreen({ booth }: Own, hostBeside: boolean): Promise<void> {
  if (!hostBeside) void document.documentElement.requestFullscreen?.().catch(() => { /* it plays in a window as well */ })
  history.pushState({ fromSetup: true }, '', `/screen?booth=${booth}${hostBeside ? '&window' : ''}`)
  page.remove()
  try { await import('../screen/main') } catch { location.reload() }
}

async function open(): Promise<Own | null> {
  try {
    const answer = await fetch(`${serverAt(publicServer() ?? '', location).replace(/^ws/, 'http')}/open`, { method: 'POST', signal: AbortSignal.timeout(PATIENCE_MS) })
    return answer.ok ? asOwn(await answer.json()) : null
  } catch { return null }
}

function nothingFree(): void {
  page.replaceChildren(head(), message('Not right now', 'No game can be opened at the moment. Try again in a minute, or play alone.', button('show big', () => location.reload(), 'Try again')))
}

function onPhone(): void {
  const address = `${location.host}/friends`
  const send = button('show big', () => void pass(), 'share' in navigator ? 'Send the link' : 'Copy the link')
  const pass = async () => {
    const url = `${location.origin}/friends`
    try {
      if ('share' in navigator) await navigator.share({ title: '本当 Truth or lie?', url })
      else { await (navigator as Navigator).clipboard.writeText(url); send.textContent = 'Copied' }
    } catch { /* they changed their mind, or the browser won't. The address is on the page */ }
  }
  page.classList.add('phone')
  page.replaceChildren(head(), message('Open this on a laptop', 'Already at a big screen? Scan its QR code with your phone camera. To host a game, send this link to a laptop.', el('b', 'address', address), send))
}

function message(title: string, text: string, ...more: readonly HTMLElement[]): HTMLElement {
  return el('section', 'step message', el('div', 'inside', el('h2', 'big', title), el('p', '', text), ...more))
}
