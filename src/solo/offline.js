// Keeps the solo page on this device, so it opens and plays with no internet after a whole game.
// The build puts in a list of files for each world and kind of device, and a name that changes whenever any of them does. It keeps the one that was opened last.
const LISTS = __LISTS__
const { name: NAME, files: FILES } = LISTS[new URL(self.location.href).searchParams.get('for')] ?? LISTS.large

// 'no-cache' asks the server whether a file has changed, so what the page has just loaded isn't loaded a second time.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(NAME).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'no-cache' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith('honto-') && name !== NAME).map((name) => caches.delete(name)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin || !FILES.includes(url.pathname)) return
  event.respondWith(caches.open(NAME).then((cache) => cache.match(url.pathname)).then((kept) => kept ?? fetch(event.request)))
})
