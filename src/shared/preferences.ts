type Preference = 'music' | 'voices' | 'calm'

// Private browsing can deny both reads and writes. Keep the choice for this page anyway.
const choices = new Map<Preference, boolean>()
export function preference(key: Preference): boolean {
  if (!choices.has(key)) {
    let value = key !== 'calm'
    try {
      const saved = localStorage.getItem('honto-' + key)
      if (saved === 'true' || saved === 'false') value = saved === 'true'
    } catch { /* use the default */ }
    choices.set(key, value)
  }
  return choices.get(key)!
}

export function rememberPreference(key: Preference, value: boolean): void {
  choices.set(key, value)
  try { localStorage.setItem('honto-' + key, String(value)) } catch { /* this visit only */ }
}
