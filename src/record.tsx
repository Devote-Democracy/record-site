import { compareCopy, cosignatureTime, httpFetcher, LOG_ORIGIN, parseCosignatureKey, parseVerifierKey, readLogFrom, usesProofDraw, type CopyComparison, type Envelope, type Fetcher, type LogSnapshot } from '@devotedemocracy/record-verifier'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { COPY_BASE_URL, FAST_BASE_URL, LOG_BASE_URL, logKey, witnessKeys } from './config.ts'

/**
 * Loads the whole log once, in the browser: fetches the signed checkpoint and every entry,
 * checks the signature, that each entry is canonical and valid, and that they hash to the
 * signed root. Nothing on the page comes from anywhere else. If the log's own server fails any of
 * it, the copy is read instead, and the page says so.
 */
export type RecordState =
  | { status: 'loading' }
  | { status: 'unconfigured' }
  | { status: 'empty' }
  | { status: 'error'; error: string }
  | { status: 'ok'; log: LogSnapshot; witnesses: Witnessed[]; copy: Copy; verifiedAt: Date; keyString: string }

/** A witness, and when it countersigned this checkpoint (null: it hasn't, or its signature doesn't check out). */
export type Witnessed = { name: string; at: Date | null }

/**
 * The copy with another company. `used`: the record's own server failed, so this page shows the copy.
 * Otherwise how it compares; `unread`: it couldn't be read, or isn't signed as it should be. Null: this site has no copy to ask.
 */
export type Copy = { state: 'used'; why: string } | CopyComparison | { state: 'unread'; why: string } | null
const OWN = 'its own server'

/** The entry files the quick way, and anything else, or when that fails, from the log's own server. */
function quick(own: Fetcher): Fetcher {
  const fast = httpFetcher(FAST_BASE_URL)
  return (path) => (path.startsWith('tile/entries/') ? fast(path).catch(() => own(path)) : own(path))
}

const Ctx = createContext<RecordState>({ status: 'loading' })
export const useRecord = () => use(Ctx)

export function RecordProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RecordState>({ status: 'loading' })
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const keyString = await logKey()
      if (!LOG_BASE_URL || !keyString) return setState({ status: 'unconfigured' })
      try {
        const own = httpFetcher(LOG_BASE_URL), copy = COPY_BASE_URL ? httpFetcher(COPY_BASE_URL) : null
        // nothing published anywhere is an empty record, not a failed one
        const published = await Promise.any([own, copy].map(async (f) => { if (!f) throw new Error(); await f('checkpoint') })).then(() => true, () => false)
        if (!published) return setState({ status: 'empty' })
        const key = await parseVerifierKey(keyString)
        const { log, source, failed } = await readLogFrom([...(FAST_BASE_URL ? [{ name: OWN, fetcher: quick(own) }] : []), { name: OWN, fetcher: own }, ...(copy ? [{ name: 'its copy', fetcher: copy }] : [])], key, LOG_ORIGIN)
        const compared: Copy = source !== OWN ? { state: 'used', why: failed[0]!.error.message }
          : copy ? await compareCopy(copy, key, LOG_ORIGIN, log).catch((e: Error) => ({ state: 'unread' as const, why: e.message })) : null
        const witnesses = await Promise.all((await witnessKeys()).map(async (k): Promise<Witnessed> => {
          const key = await parseCosignatureKey(k)
          const time = await cosignatureTime(log.noteText, key)
          return { name: key.name, at: time === null ? null : new Date(time * 1000) }
        }))
        if (!cancelled) setState({ status: 'ok', log, witnesses, copy: compared, verifiedAt: new Date(), keyString })
      } catch (e) {
        if (!cancelled) setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      }
    })()
    return () => { cancelled = true }
  }, [])
  return <Ctx value={state}>{children}</Ctx>
}

/** A vote's entry is written before it opens, so it can still be to come. */
export const isUpcoming = (body: Record<string, any>, now = Date.now()) => now < Date.parse(body.opensAt)
export const isOpen = (body: Record<string, any>, now = Date.now()) => Date.parse(body.opensAt) <= now && now < Date.parse(body.closesAt)
/**
 * A closed vote whose rules publish the count only together with its proofs (SPEC.md 15.7): with no `tally` entry it isn't being counted, it is
 * held back. A `proof-draw-v1` vote's result comes out by itself, so without one it is still on its way.
 */
export const isHeldBack = (m: Pick<Envelope, 'schemes' | 'body'>, now = Date.now()) =>
  now >= Date.parse((m.body as Record<string, any>).closesAt) && Boolean(m.schemes?.record) && !usesProofDraw(m)
export const formatDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(iso))
