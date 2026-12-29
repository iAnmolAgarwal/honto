type Child = Node | string | null | false

/** Makes one element. `className` may be empty. */
export function el<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = '', ...children: readonly Child[]): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...children.filter((child) => child !== null && child !== false))
  return node
}

export function button(className: string, onPress: () => void, ...children: readonly Child[]): HTMLButtonElement {
  const node = el('button', className, ...children)
  node.type = 'button'
  node.addEventListener('click', onPress)
  return node
}

/** Splits a name over two lines: "COPPER" and "FOX". */
export const twoLines = (name: string): readonly string[] => {
  const [first = name, ...rest] = name.split(' ')
  return rest.length > 0 ? [first, rest.join(' ')] : [first]
}

/** Names are written in small letters, and somebody may have typed this one. */
export const booth = (): string => new URLSearchParams(location.search).get('booth')?.trim().toLowerCase() || 'main'

export function ordinal(n: number): string {
  const tens = n % 100
  const ending = tens > 10 && tens < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${ending}`
}

export const sentence = (words: string): string => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
