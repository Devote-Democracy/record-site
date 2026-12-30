import assert from 'node:assert/strict'
import { test } from 'node:test'
import { live, named, served } from '../scripts/release.ts'

const PAGE = '<script src="/assets/index-AAAAAAAA.js"></script><link href="/assets/index-BBBBBBBB.css">'
const SITE: Record<string, [string, string]> = {
  '/': ['text/html', PAGE],
  '/assets/index-AAAAAAAA.js': ['text/javascript', 'import("./semaphore-CCCC_CC-.js");"assets/index-BBBBBBBB.css"'],
  '/assets/index-BBBBBBBB.css': ['text/css', 'a{}'],
  '/assets/semaphore-CCCC_CC-.js': ['text/javascript', 'from"./index-AAAAAAAA.js"'],
}
// as Cloudflare does: a file it hasn't got is the page, with a 200
const from = (site: Record<string, [string, string]>) => async (path: string) => { const [type, body] = site[path] ?? site['/']!; return new Response(body, { headers: { 'content-type': type } }) }

test('the live page is kept with every file it needs, the ones its script loads later included', async () => {
  const r = await live(from(SITE))
  assert.equal(r.page, PAGE)
  assert.deepEqual([...r.files.keys()].sort(), ['index-AAAAAAAA.js', 'index-BBBBBBBB.css', 'semaphore-CCCC_CC-.js'])
  assert.deepEqual(named('no files here'), [])
})

test('a file answered with the page is missing, not kept', async () => {
  const { '/assets/semaphore-CCCC_CC-.js': _, ...less } = SITE
  await assert.rejects(live(from(less)), /doesn't have semaphore-CCCC_CC-\.js/)
})

test('the new page waits until its files have answered as themselves ten times running', async () => {
  let asked = 0
  // the third answer is still the page: the count starts again
  const get = async () => { asked++; return new Response('x', { headers: { 'content-type': asked <= 1 || asked === 4 ? 'text/html' : 'text/javascript' } }) }
  await served(['a-AAAAAAAA.js'], get, { sleep: async () => {} })
  assert.equal(asked, 14)
  await assert.rejects(served(['a-AAAAAAAA.js'], from(SITE), { sleep: async () => {}, tries: 12 }), /not being served/)
})
