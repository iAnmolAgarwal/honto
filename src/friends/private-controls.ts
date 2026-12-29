import { button, el } from '../shared/dom'
import { fullScreen } from '../shared/fullscreen'

/** Only a private display has a way back. The host and the server keep playing. */
export function privateControls(mute: HTMLButtonElement, beside: boolean): void {
  const leave = button('', () => {
    if (history.state?.fromSetup) history.back()
    else location.replace('/friends')
  }, 'Back to setup')
  const bar = el('nav', 'screen-tools', leave, !beside && fullScreen(), mute)
  document.body.append(bar)
  let timer: ReturnType<typeof setTimeout>
  function show(): void {
    bar.classList.remove('idle')
    clearTimeout(timer)
    timer = setTimeout(() => bar.classList.add('idle'), 3500)
  }
  for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin']) document.addEventListener(event, show)
  show()
}
