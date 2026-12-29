import { publicServer } from '../shared/connect'
import { el } from '../shared/dom'
import './door.css'

export function friendsLink(ending = false): HTMLAnchorElement | null {
  if (!publicServer()) return null
  const link = el('a', ending ? 'friends' : 'friends big', 'Play with friends')
  link.href = '/friends'
  if (!ending) link.append(el('span', '', 'Show a QR code on a laptop'))
  return link
}
