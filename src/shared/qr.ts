import { create } from 'qrcode'
import { el } from './dom'

/** The QR code with its line below. Drawn as one shape, so it stays sharp at any size. */
export function qrCode(url: string): HTMLElement {
  const { modules } = create(url, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`
  const box = el('div', 'qr')
  box.innerHTML = `<svg viewBox="0 0 ${modules.size} ${modules.size}" role="img" aria-label="QR code" shape-rendering="crispEdges"><path d="${path}" fill="#0d0d0e"/></svg>`
  box.append(el('b', '', 'Scan to join'))
  return box
}
