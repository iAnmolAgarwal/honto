import { friendsLink } from '../friends/door'
import { calm, calmStyles, requiredCalm } from '../shared/calm'
import { button, el } from '../shared/dom'
import { fullScreen } from '../shared/fullscreen'
import { preference, rememberPreference } from '../shared/preferences'
import { mixSound } from '../shared/sound'

type Panel = 'Paused' | 'Settings' | 'How to play' | 'Start again?' | 'Leave game?'

export function menu(actions: { pause(): void; resume(): void; restart(): void; title(): void }) {
  const sheet = el('dialog', 'sheet')
  const full = fullScreen()
  let panel: Panel | null = null
  let paused = false
  const settings = () => show('Settings')
  const home = el('nav', 'home', friendsLink(), el('div', 'minor',
    button('', () => show('How to play'), 'How to play'), button('', settings, 'Settings')))
  const end = el('nav', 'finish', button('', actions.title, 'Title'), friendsLink(true))
  const pause = button('pause', () => stop(false), 'Pause')
  pause.title = 'Pause (Esc)'
  document.body.append(sheet)

  function stop(leaving: boolean): void {
    if (!paused) { paused = true; actions.pause() }
    show(leaving ? 'Leave game?' : 'Paused')
  }

  function close(): void {
    // The title's sheets are a step in the browser's history, so that its Back button closes them.
    if (!paused && history.state?.sheet) history.back()
    shut()
  }

  function shut(): void {
    panel = null
    paused = false
    sheet.close()
  }

  function back(): void {
    if (paused && panel !== 'Paused') { show('Paused'); return }
    const resume = paused
    close()
    if (!resume) return
    actions.resume()
    // The browser gives the focus back to Pause. Its frame would stay in the picture for the rest of the game.
    pause.blur()
  }

  function toggle(key: 'music' | 'voices' | 'calm', label: string): HTMLButtonElement {
    const locked = key === 'calm' && requiredCalm()
    const state = el('b')
    const node = button('option', () => {
      rememberPreference(key, !preference(key))
      if (key === 'calm') calmStyles()
      else mixSound()
      refresh()
    }, label, state)
    function refresh(): void {
      const on = key === 'calm' ? calm() : preference(key)
      node.ariaPressed = String(on)
      state.textContent = locked ? 'On (required)' : on ? 'On' : 'Off'
    }
    refresh()
    node.disabled = locked
    return node
  }

  function show(which: Panel): void {
    if (!paused && !history.state?.sheet) history.pushState({ sheet: true }, '')
    panel = which
    sheet.ariaLabel = which
    sheet.replaceChildren(el('h2', 'big', which))
    const done = button('primary', back, 'Back')
    switch (which) {
      case 'Paused':
        sheet.append(button('primary big', back, 'Go on'), button('', settings, 'Settings'),
          button('', () => show('Start again?'), 'Start again'), button('', () => show('Leave game?'), 'Leave game'))
        break
      case 'Settings':
        sheet.append(toggle('music', 'Music'), toggle('voices', 'Voices'), toggle('calm', 'Less motion'))
        if (full) sheet.append(full)
        sheet.append(done)
        break
      case 'How to play':
        sheet.append(el('p', 'rule big', 'One tower will fall. One stranger knows which. They may lie.'),
          el('p', '', 'Choose LEFT or RIGHT. Survive 9 of 10 rounds to win.'),
          el('p', '', 'Alone, a spirit speaks. Its eyes sometimes show the safe tower.'),
          el('p', '', 'With friends, scan the big screen. Guess truth or lie on your phone. The best guesser plays next.'), done)
        break
      default: {
        const restart = which === 'Start again?'
        sheet.append(el('p', '', 'You’ll lose this run.'), button('primary', () => { close(); actions.resume() }, 'Keep playing'),
          button('confirm', () => { close(); if (restart) actions.restart(); else actions.title() }, restart ? 'Start again' : 'Leave for title'))
      }
    }
    if (!sheet.open) sheet.showModal()
    sheet.querySelector('button')?.focus({ preventScroll: true })
    sheet.scrollTop = 0
  }

  sheet.addEventListener('cancel', (event) => { event.preventDefault(); back() })
  return {
    home, end, pause, stop, back, shut,
    get open() { return panel !== null },
    show(title: boolean, ending: boolean) {
      // The stage clips its children. Keep the top row outside it, even in browsers
      // where a size container also contains fixed-position children.
      if (pause.parentElement !== document.body) document.body.append(pause, end)
      home.hidden = !title
      end.hidden = !ending
      pause.hidden = title || ending
    },
  }
}
