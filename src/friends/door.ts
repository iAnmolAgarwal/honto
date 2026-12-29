/** The second choice on the front page. Only the public site has it, because only there everybody can open a booth. */
import './door.css'
import { publicServer } from '../shared/connect'
import { el } from '../shared/dom'

if (publicServer()) {
  const door = el('a', 'friends', 'Play with friends')
  door.href = '/friends'
  // Everywhere else on the front page a click or a key starts the game.
  for (const event of ['click', 'keydown'] as const) door.addEventListener(event, (heard) => heard.stopPropagation())
  document.querySelector('.controls')?.append(door)
}
