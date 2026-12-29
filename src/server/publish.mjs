// Puts the game on the internet: the server at Cloudflare, the pages at Vercel. Both are free. It asks nothing and prints the links.
//   HONTO_SITE=https://truth-or-lie.vercel.app HONTO_SERVER=wss://honto.<account>.workers.dev npm run publish
// Sign in once with `npx wrangler login` and `npx vercel login`. The host's key is made once and stays in .dev.vars.public, which git ignores.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const { HONTO_SITE: site, HONTO_SERVER: server } = process.env
if (!site?.startsWith('https://') || !server?.startsWith('wss://')) throw new Error('Set HONTO_SITE (https://...) and HONTO_SERVER (wss://...)')

const keys = `${root}.dev.vars.public`
if (!existsSync(keys)) writeFileSync(keys, `HOST_KEY=${randomBytes(16).toString('hex')}\n`, { mode: 0o600 })
const key = /^HOST_KEY=(.+)$/m.exec(readFileSync(keys, 'utf8'))?.[1]
if (!key) throw new Error('.dev.vars.public has no HOST_KEY line')

const run = (command, args, options = {}) => {
  const { status } = spawnSync(command, args, { cwd: root, stdio: ['inherit', 'inherit', 'inherit'], ...options })
  if (status !== 0) process.exit(status ?? 1)
}
const wrangler = `${root}node_modules/wrangler/bin/wrangler.js`
// Vercel names a project after its folder. This is not dist/, which belongs to the booth on this computer.
const pages = `${root}dist-public/${new URL(site).hostname.split('.')[0]}`
run(process.execPath, [`${root}node_modules/vite/bin/vite.js`, 'build', '--logLevel', 'warn', '--outDir', pages, '--emptyOutDir'])
const online = ['--config', `${root}wrangler.public.jsonc`]
run(process.execPath, [wrangler, 'deploy', ...online, '--var', `JOIN_ORIGIN:${site}`])
run(process.execPath, [wrangler, 'secret', 'put', 'HOST_KEY', ...online], { input: key, stdio: ['pipe', 'inherit', 'inherit'] })
writeFileSync(`${pages}/vercel.json`, readFileSync(`${root}src/server/pages.json`))
run('vercel', ['deploy', pages, '--prod', '--yes'])
console.log(`\nPlay alone   ${site}\nBig screen   ${site}/screen\nPhones       ${site}/phone\nLeaderboard  ${site}/leaderboard\nHost         ${site}/host#key=... (the key is in .dev.vars.public)\n`)
