import { button } from './dom'

export function fullScreen(): HTMLButtonElement | null {
  if (!document.fullscreenEnabled) return null
  const node = button('full', () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    void change.catch(() => { node.textContent = 'Full screen unavailable' })
  })
  const label = () => { node.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen' }
  document.addEventListener('fullscreenchange', label)
  label()
  return node
}
