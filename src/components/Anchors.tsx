import { anchorChecker, publicChains, type AnchorBody, type AnchorCheck } from '@devotedemocracy/record-verifier'
import { Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDate, useRecord } from '../record.tsx'
import { Check } from './Status.tsx'

const CHAINS = { 'ots-bitcoin-v1': 'Bitcoin', 'ethereum-l1-v1': 'Ethereum' } as const
type Chain = keyof typeof CHAINS
type Found = { scheme: Chain } & (AnchorCheck | { unread: true })

/**
 * The newest anchor in each chain, checked against the chain itself. One covers every entry before it, so the newest is enough. It asks
 * other companies' servers, which then see the visitor's address: only when they press the button.
 */
export function Anchors() {
  const state = useRecord()
  const [found, setFound] = useState<Found[] | 'checking' | null>(null)
  const log = state.status === 'ok' ? state.log : null
  const newest = useMemo(() => {
    const by = new Map<Chain, { index: number; size: number }>()
    for (const { index, envelope } of log?.entries ?? []) {
      if (envelope.type !== 'anchor') continue
      const { scheme, checkpoint } = envelope.body as AnchorBody
      if (scheme in CHAINS && checkpoint.size >= (by.get(scheme)?.size ?? 0)) by.set(scheme, { index, size: checkpoint.size })
    }
    return by
  }, [log])
  if (!log) return null
  if (newest.size === 0) return <Check ok={null}>Anchors in Bitcoin and Ethereum will appear here once published.</Check>

  const check = async () => {
    setFound('checking')
    const checker = anchorChecker({ origin: log.checkpoint.origin, entries: log.entries, leafHashes: log.leafHashes }, publicChains())
    setFound(await Promise.all([...newest].map(async ([scheme, { index }]): Promise<Found> => checker.check(index).then((c) => ({ ...c, scheme }), () => ({ scheme, unread: true })))))
  }
  if (Array.isArray(found)) {
    return (
      <>
        {found.map((f) => (
          <Check key={f.scheme} ok={'unread' in f ? null : f.at ? true : false}>
            {'unread' in f ? <>{CHAINS[f.scheme]} couldn’t be read just now, so its fingerprint wasn’t checked. <button type="button" className="font-semibold underline" onClick={check}>Try again</button></>
              : f.at ? `${CHAINS[f.scheme]} has held a fingerprint of the first ${f.size.toLocaleString()} of these ${log.checkpoint.size.toLocaleString()} entries since ${formatDate(f.at)}.`
                : `The record’s newest fingerprint in ${CHAINS[f.scheme]} doesn’t check: ${f.problem}. Please tell us.`}
          </Check>
        ))}
      </>
    )
  }
  return (
    <Check ok={null}>
      The record says fingerprints of it are in {[...newest.keys()].map((s) => CHAINS[s]).sort().join(' and ')}. This page hasn’t checked that: it means asking other companies’ servers, which would see your internet address.{' '}
      <button type="button" className="inline-flex items-center gap-1 font-semibold underline disabled:opacity-60" disabled={found === 'checking'} onClick={check}>{found === 'checking' ? <><Loader2 className="size-3 animate-spin" /> Checking…</> : 'Check now'}</button>
    </Check>
  )
}
