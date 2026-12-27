// Placeholder: shows the raw view, to prove the connection. The real page replaces this file.
import { connect } from '../shared/connect'

const out = document.querySelector('#view')!
connect({
  role: 'host',
  booth: new URLSearchParams(location.search).get('booth') ?? 'main',
  key: new URLSearchParams(location.hash.slice(1)).get('key') ?? '',
  onView: (view) => { out.textContent = JSON.stringify(view, null, 2) },
  onStatus: (status) => { document.title = status },
})
