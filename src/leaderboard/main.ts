// Placeholder: shows the raw view, to prove the connection. The real page replaces this file.
import { connect } from '../shared/connect'

const out = document.querySelector('#view')!
connect({
  role: 'leaderboard',
  booth: new URLSearchParams(location.search).get('booth') ?? 'main',
  onView: (view) => { out.textContent = JSON.stringify(view, null, 2) },
  onStatus: (status) => { document.title = status },
})
