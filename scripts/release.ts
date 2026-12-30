// Releases the site without a gap. A new page can reach a browser about a minute before its script does, and an unknown file is answered with
// the page itself, so a plain `wrangler deploy` leaves visitors with "Loading the record" until both have spread. So it goes out in two steps:
//   1. the page visitors have now, with its own files AND the new ones, until the new files are being served;
//   2. the new page, still with the old files, for browsers that hold the old page.
//   npm run release                test, build and release
//   npm run release -- --dry-run   everything but the two deploys and the waits
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const SITE = 'https://record.devotedemocracy.com'
const TYPES: Record<string, string> = { js: 'text/javascript', css: 'text/css' }
const NAME = /[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|css)/g

type Get = (path: string) => Promise<Response>

/** The files a page or script names. */
export const named = (text: string): string[] => [...new Set(text.match(NAME) ?? [])]
const rightType = (name: string, type: string | null) => (type ?? '').startsWith(TYPES[name.split('.').pop()!] ?? '?')

/** The live page and every file it needs, scripts it loads later included. Throws when any is missing: then the live site is already broken. */
export async function live(get: Get): Promise<{ page: string; files: Map<string, string> }> {
  const page = await (await get('/')).text(), files = new Map<string, string>(), want = [...page.matchAll(/\/assets\/([^"]+)/g)].map((m) => m[1]!)
  if (!want.length) throw new Error('the live page names no files')
  while (want.length) {
    const name = want.pop()!
    if (files.has(name)) continue
    const r = await get(`/assets/${name}`)
    if (!r.ok || !rightType(name, r.headers.get('content-type'))) throw new Error(`the live site doesn't have ${name}, which its page needs`)
    const body = await r.text()
    files.set(name, body)
    if (name.endsWith('.js')) want.push(...named(body).filter((n) => n !== name))
  }
  return { page, files }
}

/** Waits until every file answers as itself `times` times running, not as the page. */
export async function served(names: string[], get: Get, { times = 10, every = 3000, tries = 100, sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms)) } = {}): Promise<void> {
  for (let good = 0, n = 0; n < tries; n++) {
    const ok = await Promise.all(names.map(async (name) => { try { const r = await get(`/assets/${name}`); await r.arrayBuffer(); return r.ok && rightType(name, r.headers.get('content-type')) } catch { return false } }))
    good = ok.every(Boolean) ? good + 1 : 0
    if (good >= times) return
    await sleep(every)
  }
  throw new Error('the new files are not being served')
}

async function main(): Promise<void> {
  const dry = process.argv.includes('--dry-run')
  const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, VITE_DEMO: '' } })
  const get: Get = (path) => fetch(SITE + path, { signal: AbortSignal.timeout(20_000), headers: { 'cache-control': 'no-cache' } })
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  if (!dry) {
    execFileSync('git', ['fetch', '-q'])
    if (git('status', '--porcelain') || git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) throw new Error('release only what is pushed to main')
  }
  run('npm', 'test')
  run('npm', 'run', 'build')
  if (existsSync('dist/demo')) throw new Error('the build holds the demo log')
  const page = readFileSync('dist/index.html', 'utf8'), fresh = readdirSync('dist/assets')
  const old = await live(get)
  for (const [name, body] of old.files) if (!fresh.includes(name)) writeFileSync(`dist/assets/${name}`, body)
  const added = fresh.filter((n) => !old.files.has(n))
  console.log(`live now: ${[...old.files.keys()].join(', ')}\nnew: ${added.join(', ') || 'no new files'}`)
  const deploy = (html: string) => { writeFileSync('dist/index.html', html); run('npx', 'wrangler', 'deploy', ...(dry ? ['--dry-run'] : [])) }
  if (added.length) {
    deploy(old.page)
    if (!dry) await served(added, get)
  }
  deploy(page)
  if (dry) return
  await served(fresh, get)
  if ((await live(get)).page !== page) console.log('the old page is still being served in places; it keeps working until the new one arrives')
  console.log('released')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
