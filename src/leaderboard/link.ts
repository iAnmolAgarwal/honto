import { el } from '../shared/dom'

/** Anybody may see the leaderboard, so its address names the booth and nothing else. */
export const leaderboardAddress = (origin: string, booth: string): string => `${origin}/leaderboard${booth === 'main' ? '' : `?${new URLSearchParams({ booth })}`}`

/** With a mouse it opens in a window of its own, ready to be moved to the second monitor. A new tab would hide the big screen. `noopener`: that window gets no copy of what this one remembers, and that is the host's key. */
export function leaderboardLink(booth: string, look: string, ...words: readonly (Node | string)[]): HTMLAnchorElement {
  const link = el('a', look, ...words)
  link.href = leaderboardAddress(location.origin, booth)
  link.target = '_blank'
  link.rel = 'noopener'
  link.addEventListener('click', (event) => {
    if (!matchMedia('(pointer: fine)').matches) return
    event.preventDefault()
    window.open(link.href, '_blank', 'popup,noopener,width=960,height=540')
  })
  return link
}
