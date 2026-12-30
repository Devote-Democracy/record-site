import { approvedBuilds, checkBuilds, checkReceivedStage, checkTallyStage, isTallyScheme, recountStage, usesBuilds, usesProofDraw, type StageRecount } from '@devotedemocracy/record-verifier'
import { Play } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChoiceBar, choiceLabel } from '../components/Bars.tsx'
import { ProofCard } from '../components/Proof.tsx'
import { Check, Notice, WithRecord } from '../components/Status.tsx'
import { formatDate, isHeldBack, isOpen, isUpcoming, useRecord } from '../record.tsx'
import areas from '../areas.json'
import { groupLabel, noResult, tableTitle, trustLines } from '../trust.ts'

export default function StagePage() {
  return (
    <WithRecord>
      <Stage />
    </WithRecord>
  )
}

/** What a vote on an instrument or a treaty decides, which its name doesn't say, by its stage's id. */
const ABOUT: Record<string, string> = {
  'si-negative': 'This instrument is law, or becomes law, unless Parliament objects in time.',
  'si-affirmative': 'This instrument needs Parliament’s approval.',
  treaty: 'The government can ratify this treaty unless Parliament objects in time.',
}

function Stage() {
  const state = useRecord()
  const index = Number(useParams().index)
  if (state.status !== 'ok') return null
  const entry = state.log.entries[index]
  if (!entry || entry.envelope.type !== 'manifest') return <p>There’s no vote at entry {index}.</p>
  const m = entry.envelope
  const b = m.body
  const tally = state.log.entries.find((e) => e.envelope.type === 'tally' && e.envelope.body.manifest === index)?.envelope.body
  const bound = Boolean(m.schemes?.record)
  const ballots = state.log.entries.filter((e) => e.envelope.type === 'ballot' && e.envelope.body.manifest === index)
  return (
    <div className="space-y-8">
      <div>
        <Link to="/" className="text-sm">← All votes</Link>
        <div className="mt-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">{b.stage.label}</div>
        <h1 className="mt-1 text-3xl sm:text-4xl">{b.legislation.title}</h1>
        <p className="mt-2 text-slate-500">{formatDate(b.opensAt)} to {formatDate(b.closesAt)} · {isOpen(b) ? 'open now' : isUpcoming(b) ? 'not open yet' : 'closed'} · <Link to={`/entries/${index}`}>manifest #{index}</Link></p>
        <p className="mt-2 text-sm">{ABOUT[b.stage.id] && `${ABOUT[b.stage.id]} `}Voters can choose: {b.choices.map((c: string) => choiceLabel(c, b.choiceLabels)).join(', ')}.</p>
      </div>

      <section className="card p-6">
        <h2 className="text-xl">Result</h2>
        {tally?.totals ? (
          <>
            <div className="mt-4"><ChoiceBar counts={tally.totals} choices={b.choices} labels={b.choiceLabels} /></div>
            <p className="mt-3 text-sm text-slate-500">{(Object.values(tally.totals) as number[]).reduce((n, v) => n + v, 0).toLocaleString()} votes counted. {bound ? `${b.stanceLockAt ? 'They include people who didn’t vote themselves and let a collective’s choice count instead; how many isn’t published. ' : ''}No single ballot is published, only this result and one fingerprint of everything received.` : `The log holds ${ballots.length.toLocaleString()} ballot entries for this vote: votes, demographic rows, changed votes (only each voter’s last counts) and rows that stay private.`}</p>
          </>
        ) : (
          <p className="mt-3 text-slate-500">{isOpen(b) ? (bound ? 'The vote is open. Ballots go to the counting programs, sealed, and nothing about them is published until the vote closes.' : 'The vote is open. Ballots are logged as they arrive, encrypted; results and rows are published at close.') : isUpcoming(b) ? 'The vote hasn’t opened yet. Its rules and the keys ballots are sealed to are already fixed in this entry.' : tally ? noResult(tally.reason) : isHeldBack(m) ? 'The count is held back. This vote’s rules publish it only together with a mathematical proof that it was run correctly, and there is no proof.' : 'Results haven’t been published yet.'}</p>
        )}
      </section>

      {bound && <ProofCard index={index} />}

      {bound ? <BoundChecks index={index} open={isOpen(b) || isUpcoming(b)} /> : tally && <Recount index={index} />}

      {tally && (tally.tables?.length ?? 0) > 0 && (
        <section>
          <h2 className="text-2xl">Breakdowns</h2>
          <p className="mt-1 text-sm text-slate-500">{bound ? '' : 'Each table is recomputed by the check above. '}Groups smaller than {b.disclosure.k} people, or where everyone chose the same, are never published. Area names are the Office for National Statistics’, under the Open Government Licence v3.0.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {tally.tables.map((t: any) => (
              <div key={t.id ?? `${t.rowType}-${t.dimension ?? ''}-${t.field}-${t.level}`} className="card p-5">
                <h3 className="text-lg">{tableTitle(t)}</h3>
                {t.rows.length === 0 && <p className="mt-3 text-sm text-slate-500">Not shown: its groups were too small, or too alike in how they voted.</p>}
                <ul className="mt-3 space-y-4">
                  {[...t.rows].sort((a: any, z: any) => String(a.value).localeCompare(String(z.value))).map((r: any) => (
                    <li key={String(r.value)}>
                      <div className="mb-1 text-sm font-medium">{groupLabel(t.dimension ?? t.field, r.value, areas)}</div>
                      <ChoiceBar counts={r.counts} choices={b.choices} labels={b.choiceLabels} legend={false} />
                      <div className="mt-1 text-xs text-slate-500">{b.choices.map((c: string) => `${choiceLabel(c, b.choiceLabels)} ${r.counts[c] ?? 0}`).join(' · ')}</div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {usesBuilds(m) && <AppVersions index={index} />}

      <section className="card p-6">
        <h2 className="text-xl">How this vote is protected</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
          {trustLines(m.schemes, b.proof).map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="mt-3 text-xs text-slate-500">Disclosure rules: at least {b.disclosure.k} people and {b.disclosure.l} different choices in every published group.</p>
      </section>
    </div>
  )
}

const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android' }

/** The released app versions a vote takes ballots from, and every change to that list since it opened (SPEC.md section 20). */
function AppVersions({ index }: { index: number }) {
  const state = useRecord()
  if (state.status !== 'ok') return null
  const entries = state.log.entries
  const listed = [...(approvedBuilds(entries, index) ?? [])].sort((a, b) => a - b)
  const changes = entries.filter((e) => e.envelope.type === 'builds' && e.envelope.body.manifest === index)
  const mine = new Set([index, ...changes.map((e) => e.index)])
  const problems = checkBuilds(entries).filter((p) => mine.has(p.index))
  const name = (i: number) => {
    const b = entries[i]?.envelope.body
    return b ? `${PLATFORM[b.platform] ?? b.platform} ${b.version} (${b.build})` : `entry #${i}`
  }
  return (
    <section className="card p-6">
      <h2 className="text-xl">App versions this vote accepts</h2>
      <p className="mt-1 text-sm text-slate-500">Fixed when the vote opened. Any change since is listed here, with its reason.</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {listed.map((i) => <li key={i}><Link to={`/entries/${i}`} className="pill border border-slate-200 dark:border-slate-700">{name(i)}</Link></li>)}
        {listed.length === 0 && <li className="text-sm text-slate-500">None: every version has been withdrawn.</li>}
      </ul>
      {changes.length > 0 && (
        <ul className="mt-4 space-y-2 text-sm">
          {changes.map((e) => (
            <li key={e.index}>
              <Link to={`/entries/${e.index}`}>#{e.index}</Link>{' '}
              {[e.envelope.body.remove.length > 0 && `withdrew ${e.envelope.body.remove.map(name).join(', ')}`, e.envelope.body.add.length > 0 && `added ${e.envelope.body.add.map(name).join(', ')}`].filter(Boolean).join('; ')}: {e.envelope.body.reason}
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 && <div className="mt-4"><Notice tone="bad">{problems.length} problem{problems.length === 1 ? '' : 's'} found: {problems.slice(0, 5).map((p) => p.message).join(' · ')}</Notice></div>}
    </section>
  )
}

/** A bound-record stage publishes nothing per ballot: what this page can check, and what only a voter's phone can. */
function BoundChecks({ index, open }: { index: number; open: boolean }) {
  const state = useRecord()
  if (state.status !== 'ok') return null
  const entries = state.log.entries
  const received = checkReceivedStage(entries, index)
  const errors = received.issues.filter((i) => i.severity === 'error')
  const counted = entries.some((e) => e.envelope.type === 'tally' && e.envelope.body.manifest === index)
  const known = isTallyScheme(entries[index]?.envelope.schemes?.tally)
  if (counted && known) errors.push(...checkTallyStage(entries, index).issues.filter((i) => i.severity === 'error'))
  const settled = received.received !== null && counted
  return (
    <section className="card p-6">
      <h2 className="text-xl">What can be checked</h2>
      <ul className="mt-4 space-y-2">
        <Check ok>This vote’s rules were fixed in the record before it opened, and can’t have changed since.</Check>
        <Check ok={received.received ? true : null}>{received.received ? 'One fingerprint covers every ballot received. Each voter’s phone checks its own ballots against it.' : 'At close, one fingerprint of every ballot received appears here, and each voter’s phone checks its own ballots against it.'}</Check>
        <Check ok={settled && known ? errors.length === 0 : null}>{settled && !known ? 'This page is too old to check this vote’s result. Try again later, or use the open-source checker.' : settled ? 'The published result follows this vote’s rules: its totals and tables agree, and no small group is shown.' : 'The result will be checked against these rules once it’s published.'}</Check>
      </ul>
      {!open && errors.length > 0 && <div className="mt-4"><Notice tone="bad">{errors.length} problem{errors.length === 1 ? '' : 's'} found: {errors.slice(0, 5).map((e) => e.message).join(' · ')}</Notice></div>}
      <p className="mt-4 text-sm text-slate-500">Publishing ballots, even anonymous ones, would let someone prove how they voted to a person paying or pressing them. So nobody can recount these votes ballot by ballot. {usesProofDraw(entries[index]!.envelope) ? 'Unless there is a published proof, that the count itself was run correctly rests on two separate programs in attested hardware.' : 'That the count itself was run correctly rests, for now, on two separate programs in attested hardware.'}</p>
    </section>
  )
}

function Recount({ index }: { index: number }) {
  const state = useRecord()
  const [result, setResult] = useState<StageRecount | 'running' | null>(null)
  if (state.status !== 'ok') return null
  const run = async () => {
    setResult('running')
    // The Groth16 verifier is large, so it loads only when someone recounts.
    const { verifyBallotProof } = await import('@devotedemocracy/record-verifier/semaphore')
    setResult(await recountStage(state.log.entries, index, { verifyProof: verifyBallotProof }))
  }
  const errors = result && result !== 'running' ? result.issues.filter((i) => i.severity === 'error') : []
  const warnings = result && result !== 'running' ? result.issues.filter((i) => i.severity === 'warning') : []
  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl">Recount it yourself</h2>
          <p className="mt-1 text-sm text-slate-500">Runs in your browser on the entries already checked against the signed log.</p>
        </div>
        <button className="btn" onClick={run} disabled={result === 'running'}><Play className="size-4" /> {result === 'running' ? 'Checking every proof…' : result ? 'Recount again' : 'Recount'}</button>
      </div>
      {result && result !== 'running' && (
        <>
          <ul className="mt-5 space-y-2">
            <Check ok={!errors.some((e) => e.message.includes('commitment'))}>Every published value matches what was committed during the vote.</Check>
            <Check ok={!errors.some((e) => e.message.includes('final ballot') || e.message.includes('not revealed'))}>Exactly each voter’s last ballot was published; none was dropped or added.</Check>
            <Check ok={!errors.some((e) => e.message.startsWith('Invalid ballot'))}>Every ballot carries a valid anonymous proof that it comes from this vote’s frozen electorate, binds its contents, and is its voter’s only one per bill.</Check>
            <Check ok={result.disclosureViolations.length === 0}>No published group is small or uniform enough to single anyone out.</Check>
            <Check ok={result.tallyMatches}>The published result equals the recount: {Object.entries(result.totals).map(([c, n]) => `${choiceLabel(c, state.log.entries[index]?.envelope.body.choiceLabels)} ${n}`).join(', ')}.</Check>
          </ul>
          {errors.length > 0 && <div className="mt-4"><Notice tone="bad">{errors.length} problem{errors.length === 1 ? '' : 's'} found: {errors.slice(0, 5).map((e) => e.message).join(' · ')}</Notice></div>}
          {warnings.map((w) => <p key={w.message} className="mt-3 text-xs text-slate-500">Note: {w.message}</p>)}
        </>
      )}
    </section>
  )
}
