import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Anchors } from '../components/Anchors.tsx'
import { ChoiceBar } from '../components/Bars.tsx'
import { ProofSummary } from '../components/Proof.tsx'
import { Check, Notice, WithRecord } from '../components/Status.tsx'
import { formatDate, isHeldBack, isOpen, isUpcoming, useRecord, type Copy, type Witnessed } from '../record.tsx'

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section className="max-w-3xl">
        <h1 className="text-4xl sm:text-5xl">Every vote on Devote, checkable by anyone.</h1>
        <Lede />
      </section>
      <WithRecord>
        <Verified />
        <ProofSummary />
        <Stages />
      </WithRecord>
    </div>
  )
}

function Lede() {
  const state = useRecord()
  const anchored = state.status === 'ok' && state.log.entries.some((e) => e.envelope.type === 'anchor')
  return (
    <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">
      Votes are anonymous. The record of them is public and permanent, {anchored ? 'and anchored in public blockchains (Bitcoin and Ethereum),' : 'and is being anchored in public blockchains (Bitcoin and Ethereum),'} so nobody (Devote included) can change it without being caught. This page has just checked it, in your browser.
    </p>
  )
}

function Verified() {
  const state = useRecord()
  if (state.status !== 'ok') return null
  const { log, witnesses, copy, verifiedAt } = state
  return (
    <section className="card p-6">
      <h2 className="text-xl">Checked in your browser</h2>
      {copy?.state === 'used' && <div className="mt-4"><Notice tone="bad">The record’s own server didn’t give a record that checks ({copy.why}). This page shows the copy kept by another company, which passes every check below. It may be a few minutes behind.</Notice></div>}
      {copy?.state === 'differs' && <div className="mt-4"><Notice tone="bad">The copy kept by another company holds a different record, signed with the same key. That should never happen: please tell us, and don’t rely on either until it’s explained.</Notice></div>}
      <ul className="mt-4 space-y-2">
        <Check ok>The latest checkpoint is signed by the record’s published key ({log.checkpoint.origin}).</Check>
        <Check ok>All {log.checkpoint.size.toLocaleString()} entries downloaded, each well formed and in canonical form.</Check>
        <Check ok>Together they hash to the signed root, so none was changed, removed or reordered.</Check>
        {witnesses.length > 0 && <Check ok={witnesses.every((w) => w.at) ? true : null}>{witnessLine(witnesses)}</Check>}
        {copy && copy.state !== 'used' && <Check ok={copy.state === 'same' ? true : copy.state === 'differs' ? false : null}>{copyLine(copy, log.checkpoint.size)}</Check>}
        <Anchors />
      </ul>
      <p className="mt-4 text-xs text-slate-500">Checked {verifiedAt.toLocaleString('en-GB')}. Want to check without this site? <Link to="/how-it-works">Use the open-source verifier</Link>.</p>
    </section>
  )
}

/** A missing signature is normal for a few minutes after an entry is added, so it is never shown as a failure, or hidden. */
function witnessLine(witnesses: Witnessed[]): string {
  const signed = witnesses.filter((w) => w.at)
  const all = witnesses.length === 1 ? 'the witness' : witnesses.length === 2 ? 'both witnesses' : `all ${witnesses.length} witnesses`
  if (signed.length === witnesses.length) return `Countersigned by ${all}, separate programs that refuse to sign a record that was changed.`
  const missing = witnesses.filter((w) => !w.at).map((w) => w.name).join(' and ')
  return `Not countersigned yet by ${missing}. This is normal for up to an hour after a new entry. If it lasts longer, ask us why.`
}

/** A copy a few minutes behind, or a checkpoint cached a moment longer than it, is normal. Neither is a failure, and neither is hidden. */
function copyLine(copy: Exclude<Copy, null | { state: 'used' }>, size: number): string {
  if (copy.state === 'same') {
    return copy.size === size
      ? 'A copy kept by another company holds exactly the same record.'
      : `A copy kept by another company holds the same record up to entry ${copy.size.toLocaleString()}. It catches up every few minutes.`
  }
  if (copy.state === 'differs') return 'The copy kept by another company holds a different record.'
  if (copy.state === 'ahead') return `The copy kept by another company already has ${copy.size.toLocaleString()} entries. Reload in a minute: if this page still shows fewer, please tell us.`
  return 'The copy kept by another company couldn’t be checked just now. Everything else here was.'
}

function Stages() {
  const state = useRecord()
  if (state.status !== 'ok') return null
  const manifests = state.log.entries.filter((e) => e.envelope.type === 'manifest').reverse()
  const tallies = new Map(state.log.entries.filter((e) => e.envelope.type === 'tally').map((e) => [e.envelope.body.manifest as number, e.envelope.body]))
  return (
    <section>
      <h2 className="text-2xl">Votes</h2>
      {manifests.length === 0 && <p className="mt-3 text-slate-500">No votes have opened yet.</p>}
      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {manifests.map((m) => {
          const b = m.envelope.body
          const tally = tallies.get(m.index)
          const open = isOpen(b), upcoming = isUpcoming(b), held = !tally && isHeldBack(m.envelope)
          return (
            <li key={m.index} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{b.stage.label}</div>
                  <h3 className="mt-1 text-lg">{b.legislation.title}</h3>
                </div>
                <span className={`pill ${open ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : tally || upcoming ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300'}`}>{open ? 'Open' : upcoming ? 'Not open yet' : tally ? 'Closed' : held ? 'Held back' : 'Counting'}</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">{formatDate(b.opensAt)} to {formatDate(b.closesAt)}</p>
              <div className="mt-4 flex-1">{tally?.totals ? <ChoiceBar counts={tally.totals} choices={b.choices} labels={b.choiceLabels} /> : <p className="text-sm text-slate-500">{open || upcoming ? 'Results are published when the vote closes.' : tally ? 'This vote has no result.' : held ? 'The count is held back: this vote’s rules publish it only with a proof, and there is none.' : 'Results are being published.'}</p>}</div>
              <Link to={`/stage/${m.index}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold">{m.envelope.schemes?.record ? 'Details and checks' : 'Details and recount'} <ArrowRight className="size-4" /></Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
