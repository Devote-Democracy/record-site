import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brotliDecompressSync } from 'node:zlib'
import { entryBundlePath } from '@devotedemocracy/record-verifier'
import { handle } from '../worker/index.ts'

const FILE = new TextEncoder().encode('{"roles":"'.concat('k'.repeat(5000), '"}').repeat(50))
const setup = (answer: () => Response = () => new Response(FILE)) => {
  const asked: string[] = [], held = new Map<string, Response>(), waits: Promise<unknown>[] = []
  const kept = { match: async (k: string) => held.get(k)?.clone(), put: async (k: string, r: Response) => void held.set(k, r) }
  const go = (path: string, encoding = 'gzip, deflate, br, zstd', init: RequestInit = {}) =>
    handle(new Request('https://record.devotedemocracy.com' + path, { ...init, headers: { 'accept-encoding': encoding } }), { waitUntil: (p) => void waits.push(p) }, kept,
      async (u) => { asked.push(u); return answer() })
  return { go, asked, waits }
}
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer())

test('every path the verifier asks for is passed on, compressed, and is the same file', async () => {
  for (const [tile, width] of [[0, 89], [0, 256], [7, 1], [999, 256], [1000, 3], [1_234_567, 255]] as const) {
    const t = setup(), path = entryBundlePath(tile, width)
    const r = await t.go('/log/v1/' + path)
    assert.equal(r.status, 200, path)
    assert.equal(r.headers.get('content-encoding'), 'br')
    const body = await bytes(r)
    assert.ok(body.length * 100 < FILE.length)
    assert.deepEqual(new Uint8Array(brotliDecompressSync(body)), FILE)
    assert.deepEqual(t.asked, ['https://storage.googleapis.com/devote-public-record/log/v1/' + path])
  }
})

test('a browser that does not take Brotli gets it plain, also from what was kept', async () => {
  const t = setup()
  await t.go('/log/v1/tile/entries/000')
  await Promise.all(t.waits)
  for (const e of ['gzip', '', 'gzip, br;q=0', 'gzip, br;q=0.0', 'brx']) {
    const r = await t.go('/log/v1/tile/entries/000', e)
    assert.equal(r.headers.get('content-encoding'), null, e)
    assert.deepEqual(await bytes(r), FILE, e)
  }
  assert.equal((await t.go('/log/v1/tile/entries/000', 'br;q=0.5')).headers.get('content-encoding'), 'br')
})

test('a kept file is not asked for again', async () => {
  const t = setup()
  await t.go('/log/v1/tile/entries/000')
  await Promise.all(t.waits)
  const r = await t.go('/log/v1/tile/entries/000')
  assert.deepEqual(new Uint8Array(brotliDecompressSync(await bytes(r))), FILE)
  assert.equal(t.asked.length, 1)
})

test('nothing but entry files, and nothing written', async () => {
  const t = setup()
  for (const p of ['/log/v1/checkpoint', '/log/v1/tile/0/000', '/log/v1/', '/log/v1/tile/entries/000/../../../secret', '/log/v1/tile/entries/https://x.test', '/log/v1/tile/entries/000.p/1/2', '/log/v2/tile/entries/000', '/log/v1/tile/entries/%2e%2e/000'])
    assert.equal((await t.go(p)).status, 404, p)
  assert.equal((await t.go('/log/v1/tile/entries/000', 'br', { method: 'POST' })).status, 405)
  assert.deepEqual(t.asked, [])
})

test('a file the log does not give is never kept as if it had', async () => {
  for (const [status, want] of [[404, 404], [500, 502], [403, 502]] as const) {
    const t = setup(() => new Response('no', { status }))
    const r = await t.go('/log/v1/tile/entries/000')
    assert.equal(r.status, want)
    assert.equal(r.headers.get('cache-control'), 'no-store')
    assert.equal(t.waits.length, 0)
  }
})
