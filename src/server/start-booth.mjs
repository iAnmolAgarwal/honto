// Runs a whole booth on this computer: builds, starts Cloudflare's runtime here, and prints the links for phones on the same router.
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const vars = `${root}.dev.vars`
if (!existsSync(vars)) writeFileSync(vars, `HOST_KEY=${randomBytes(16).toString('hex')}\n`, { mode: 0o600 })
const key = /^HOST_KEY=(.+)$/m.exec(readFileSync(vars, 'utf8'))?.[1]
if (!key) throw new Error('.dev.vars has no HOST_KEY line')

const vite = `${root}node_modules/vite/bin/vite.js`
if (spawnSync(process.execPath, [vite, 'build', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' }).status !== 0) process.exit(1)

const address = Object.values(networkInterfaces()).flat().find((net) => net?.family === 'IPv4' && !net.internal)?.address ?? 'localhost'
const at = `http://${address}:8787`
console.log(`\nBig screen   ${at}/screen\nLeaderboard  ${at}/leaderboard\nHost tablet  ${at}/host#key=${key}   (private)\nPhones       ${at}/phone\nOther worlds: put ?world=lantern or ?world=storm behind the big screen's and the leaderboard's address.\n`)
const server = spawn(process.execPath, [`${root}node_modules/wrangler/bin/wrangler.js`, 'dev', '--ip', '0.0.0.0', '--port', '8787', '--var', `LAN_ORIGIN:${at}`, '--log-level', 'warn', '--show-interactive-dev-session=false'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
server.on('exit', (code) => process.exit(code ?? 0))
