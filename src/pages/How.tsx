import { useDraws } from '../components/Proof.tsx'
import { SPEC_URL, VERIFIER_URL } from '../config.ts'

export default function HowPage() {
  const draws = useDraws()
  return (
    <article className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-4xl">How the record works</h1>
        <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">Devote runs the app, so you shouldn’t have to take our word for the results. This record lets anyone check them, and its design stops us seeing whose vote is whose.</p>
      </div>
      <Section title="1. One public log that can only grow">
        Every vote’s rules, a fingerprint of everything received for it, and its result are entries in one append-only log. Its state is summed up in a signed checkpoint, and checkpoints are fixed in Bitcoin every hour and Ethereum every day. Changing or removing anything afterwards would break those fingerprints for everyone to see. The service that keeps voting accounts has its own private log, and its fingerprint goes in here too, so that log can’t be quietly rewritten either.
      </Section>
      <Section title="2. Two programs that watch it">
        They are called witnesses, and they countersign each checkpoint. Each keeps its own memory of what it last signed, and refuses to sign a record that doesn’t contain all of it. They run at two different companies, with separate keys, so taking over one isn’t enough to rewrite the record unnoticed. Devote runs both, so they guard against a break-in, not against Devote itself. For that, there are the fingerprints in Bitcoin and Ethereum. A full copy of the record is also kept at the second company, which only takes entries that check out and never replaces one. This site compares the two each time you open it.
      </Section>
      <Section title="3. Private ballots, one per person">
        Your phone signs each ballot with a voting key that belongs to one verified person but carries no name. Only that key’s last ballot counts, so nobody can vote twice. Ballots travel through a relay, so the counting service can’t tell where they came from.
      </Section>
      <Section title="4. Sealed until the vote closes">
        Each ballot is split into two halves, sealed for two separate programs. Neither can read a vote on its own, and together they produce only totals and breakdowns of large, mixed groups. No single ballot is ever published, and nobody (you included) can open your own record for 90 days, so a vote can’t be sold or checked under pressure.
      </Section>
      <Section title="5. Check your own ballot">
        After the close, your phone checks that every ballot it sent is in the published fingerprint, and that the one that counted is the last you cast in time. Anyone can check, here or with the open-source verifier, that a result follows the rules fixed when its vote opened.
      </Section>
      <section className="card p-6">
        <h2 className="text-xl">What this doesn’t prove, yet</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700 dark:text-slate-300">
          {draws && draws.stages.length > 0
            ? <li>That every count was run correctly. Public randomness picks some results each month to be proven mathematically, and each vote’s page says where it stands. The others rest on two separate programs in attested hardware.</li>
            : <li>That the count was run correctly. For now that rests on two separate programs in attested hardware. A mathematical proof anyone can check is planned.</li>}
          <li>Who may vote. Devote decides that after identity verification, and the record doesn’t show it.</li>
          <li>Devote’s votes are advisory, not official elections, and people who vote on Devote are not a representative sample of the public.</li>
        </ul>
      </section>
      <section>
        <h2 className="text-2xl">Check it without this site</h2>
        <pre className="card mt-3 overflow-x-auto p-4 font-mono text-xs">npx record-verify log --base &lt;record URL&gt; --key &lt;record key&gt;{'\n'}npx record-verify received --base &lt;record URL&gt; --key &lt;record key&gt; --manifest &lt;entry number&gt;</pre>
        <p className="mt-3 text-sm">Read the <a href={SPEC_URL}>specification</a> and the <a href={VERIFIER_URL}>verifier’s source</a>, or write your own.</p>
      </section>
    </article>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 text-slate-700 dark:text-slate-300">{children}</p>
    </section>
  )
}
