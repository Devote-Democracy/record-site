import { checkDraws, type StageProof } from '@devotedemocracy/record-verifier'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formatDate, useRecord } from '../record.tsx'
import { Notice } from './Status.tsx'

type Draws = Awaited<ReturnType<typeof checkDraws>>
let last: { entries: unknown; found: Promise<Draws> } | null = null

/** Where every result stands with its proof (SPEC.md section 22), worked out here from the log alone. Null until it has been. */
export function useDraws(): Draws | null {
  const state = useRecord()
  const [draws, setDraws] = useState<Draws | null>(null)
  const entries = state.status === 'ok' ? state.log.entries : null
  useEffect(() => {
    if (!entries) return
    let cancelled = false
    if (last?.entries !== entries) last = { entries, found: checkDraws(entries) }
    void last.found.then((d) => { if (!cancelled) setDraws(d) })
    return () => { cancelled = true }
  }, [entries])
  return draws
}

const NEUTRAL = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
const PILL: Record<StageProof['state'], [string, string]> = {
  published: ['Proof published', 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'],
  due: ['Proof due', 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'],
  missed: ['Proof missed', 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-200'],
  'awaiting-draw': ['Not drawn yet', NEUTRAL],
  'passed-over': ['Not picked', NEUTRAL],
}

/** One result's proof, or why it has none. A stage from before proofs by draw has no such promise, and no card. */
export function ProofCard({ index }: { index: number }) {
  const draws = useDraws()
  const state = useRecord()
  const p = draws?.stages.find((s) => s.manifest === index)
  if (!p || state.status !== 'ok') return null
  const tally = state.log.entries.find((e) => e.envelope.type === 'tally' && e.envelope.body.manifest === index)!.envelope.body
  const rule = state.log.entries[index]!.envelope.body.proof
  const [label, style] = PILL[p.state]
  const draw = p.draw && <Link to={`/entries/${p.draw.index}`}>the draw of {formatDate(p.draw.at)}</Link>
  const trust = 'Without a proof, that it was counted correctly rests on two separate programs in attested hardware.'
  const drawn = `Each draw picks at least ${rule.count}${rule.percent ? `, or ${rule.percent}% if that’s more` : ''} result${rule.count === 1 && !rule.percent ? '' : 's'}.`
  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">Is the count proven?</h2>
        <span className={`pill ${style}`}>{label}</span>
      </div>
      {p.state === 'missed' ? (
        <div className="mt-4"><Notice tone="bad">A proof of this result was due by {formatDate(p.dueBy!)} and hasn’t been published. Treat the result as unproven, and ask us why.</Notice></div>
      ) : (
        <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
          {p.state === 'published' && <>A mathematical proof is published that this {tally.result === 'counted' ? 'vote’s totals follow' : 'vote rightly has no result, which follows'} from the ballots received and the rules fixed when it opened. This page doesn’t check the proof itself: the <Link to="/how-it-works">open-source verifier</Link> does.</>}
          {p.state === 'due' && <>{p.because === 'always' ? 'This vote is one of those always proven.' : <>Public randomness picked this result in {draw}.</>} A mathematical proof is due by {formatDate(p.dueBy!)}. {trust}</>}
          {p.state === 'awaiting-draw' && <>{p.draw ? <>This result is in {draw}, where public randomness picks which are proven.</> : 'Once a month, public randomness picks which results are proven. This one will be in the next draw.'} {drawn} {trust}</>}
          {p.state === 'passed-over' && <>This result was in {draw}, and public randomness didn’t pick it. That it was counted correctly rests on two separate programs in attested hardware. Nobody knew beforehand which results would be picked, so a wrong count anywhere risked being caught.</>}
        </p>
      )}
      {p.state === 'published' && (tally.tables?.length ?? 0) > 0 && <p className="mt-2 text-sm text-slate-500">The proof is of the totals. The breakdowns below aren’t proven.</p>}
    </section>
  )
}

/** The checker's words, as this site says them. */
const plain = (p: string) => p.replace(/stage (\d+)/g, 'vote #$1').replace(/\d{4}-\d\d-\d\dT[\d:]+Z/g, formatDate).replace(/'/g, '’')

/** Every result under the scheme at a glance, and anything wrong with the draws or the proofs. Nothing until a vote is under it. */
export function ProofSummary() {
  const draws = useDraws()
  if (!draws || (draws.stages.length === 0 && draws.problems.length === 0)) return null
  const n = (s: StageProof['state']) => draws.stages.filter((x) => x.state === s).length
  const counts = [[n('published'), 'with a proof'], [n('due'), 'due'], [n('passed-over'), 'not picked'], [n('awaiting-draw'), 'waiting for a draw'], [n('missed'), 'missed']] as const
  return (
    <section className="card p-6">
      <h2 className="text-xl">Which counts are proven</h2>
      <p className="mt-2 max-w-3xl text-sm text-slate-700 dark:text-slate-300">Proving a count takes a lot of computing, so not every result is proven. Each month, public randomness that nobody can predict or steer picks some. Some votes are always proven. A vote’s rule is fixed when it opens.</p>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
        {counts.filter(([c, l]) => c > 0 || l === 'with a proof').map(([c, l]) => <div key={l}><dd className="text-2xl font-semibold">{c}</dd><dt className="text-sm text-slate-500">{l}</dt></div>)}
      </dl>
      {draws.problems.length > 0 && <div className="mt-4"><Notice tone="bad">{draws.problems.length} problem{draws.problems.length === 1 ? '' : 's'} found: {draws.problems.slice(0, 5).map(plain).join(' · ')}</Notice></div>}
    </section>
  )
}
