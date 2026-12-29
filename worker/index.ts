// The site's only code outside the browser: passes the log's own entry files on, compressed. Each vote's entry repeats the same 38 KB of
// machine keys, so 240 votes are 12 MB plain and about 24 KB in Brotli, which the log's own server can't offer (a checking tool that doesn't
// know Brotli couldn't read it). The browser checks every byte against the log's signature whoever sends it, so nobody trusts this; it holds
// nothing, and when it fails the browser asks the log's own server.
import { brotliCompress, constants } from 'node:zlib'

const LOG = 'https://storage.googleapis.com/devote-public-record/log/v1/'
/** Entry files only, as record_verifier's entryBundlePath writes them. They never change once written. The checkpoint always comes straight from the log. */
const ENTRIES = /^\/log\/v1\/(tile\/entries\/(?:x\d{3}\/)*\d{3}(?:\.p\/\d{1,3})?)$/
const KEEP = 'public, max-age=31536000, immutable'

type Context = { waitUntil(p: Promise<unknown>): void }
type Kept = { match(key: string): Promise<Response | undefined>; put(key: string, r: Response): Promise<void> }

const brotli = (b: Uint8Array) => new Promise<Uint8Array>((ok, no) =>
  brotliCompress(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_LGWIN]: 22, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }, (e, out) => (e ? no(e) : ok(out))))

export async function handle(req: Request, ctx: Context, kept: Kept | null, get: (url: string) => Promise<Response>): Promise<Response> {
  const plain = (status: number, text: string) => new Response(text, { status, headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' } })
  if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, 'read only')
  const path = ENTRIES.exec(new URL(req.url).pathname)?.[1]
  if (!path) return plain(404, 'not here')
  // Cloudflare rewrites Accept-Encoding on its way in; what the browser really takes is in cf.clientAcceptEncoding
  const takes = (req as { cf?: { clientAcceptEncoding?: string } }).cf?.clientAcceptEncoding ?? req.headers.get('accept-encoding') ?? ''
  const br = takes.split(',').some((e) => /^\s*br\s*(?:;\s*q=(?!0(?:\.0*)?\s*$).*)?$/.test(e))
  const answer = (body: BodyInit | null) => new Response(req.method === 'HEAD' ? null : body, {
    headers: { 'content-type': 'application/octet-stream', 'cache-control': KEEP, vary: 'accept-encoding', 'x-content-type-options': 'nosniff', ...(br ? { 'content-encoding': 'br' } : {}) },
    ...(br ? { encodeBody: 'manual' } : {}), // the body is compressed already
  } as ResponseInit)
  // kept without its encoding, or the cache would undo or redo it
  const key = `https://record.devotedemocracy.com/kept/${br ? 'br' : 'plain'}/${path}`
  const had = await kept?.match(key)
  if (had) return answer(had.body)
  const res = await get(LOG + path)
  if (!res.ok) return plain(res.status === 404 ? 404 : 502, 'the log did not give this file')
  const raw = new Uint8Array(await res.arrayBuffer())
  const body = br ? await brotli(raw) : raw
  if (kept) ctx.waitUntil(kept.put(key, new Response(body as BodyInit, { headers: { 'content-type': 'application/octet-stream', 'cache-control': KEEP } })))
  return answer(body as BodyInit)
}

export default {
  fetch: (req: Request, _env: unknown, ctx: Context) => handle(req, ctx, (caches as unknown as { default: Kept }).default, (u) => fetch(u, { signal: AbortSignal.timeout(20_000) })),
}
