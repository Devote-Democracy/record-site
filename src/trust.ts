const SPLIT = 'Results: each ballot is split in two, and two separate programs add up their halves. Neither can read a vote on its own.'

/** Plain-English labels for the schemes a stage's manifest names (SPEC.md section 5). */
export const TRUST: Record<string, Record<string, string>> = {
  admission: {
    'devote-issued-v1': 'Who can vote: admitted by Devote after identity verification, checked against independent counts (see audits). An independent issuer will replace this.',
  },
  membership: { 'semaphore-v4': 'One vote per person: anonymous membership proofs with a one-time code per bill.' },
  encryption: { 'hpke-xwing-v1': 'During the vote: rows encrypted (post-quantum hybrid) so only the attested counting program can read them.' },
  record: {
    'bound-record-v1': 'Your own record: each phone can check, against one published fingerprint, that every ballot it sent was received. Nothing is published per ballot.',
    'bound-record-v2': 'Your own record: each phone can check, against one published fingerprint, that every ballot and every follow instruction it sent was received. Nothing is published per ballot.',
  },
  transport: { 'ohttp-v1': 'Sending: ballots travel through a relay, so the counting service never sees where they came from.' },
  tally: {
    'reveal-and-count-v1': 'Results: every counted row is published at close and anyone can recount.',
    'prio3-bound-v1': SPLIT,
    'prio3-bound-v2': SPLIT,
    'prio3-bound-sha256-v1': SPLIT,
    'prio3-bound-sha256-v2': SPLIT,
  },
  cutoff: { 'hidden-cutoff-v1': 'Closing time: the exact cutoff falls in the last hours before the published close and is drawn from public randomness afterwards, so nobody can time a last-minute change.' },
  release: { 'release-v1': 'Sealed records: for 90 days nobody, the voter included, can open a voter’s own record, so a vote can’t be sold or checked under pressure.' },
  builds: { 'app-builds-v1': 'App versions: this vote takes ballots only from released versions of the app listed in this record. A changed app could still claim to be one of them, so this keeps old versions out, not determined cheats.' },
  proof: { 'proof-draw-v1': 'Proof of the count: results come out at once, and public randomness picks each month which ones must be proven. This vote is proven if it’s picked.' },
  delegation: { 'standing-v1': 'Following: a voter can let a collective’s public choice count where they don’t vote themselves.' },
  stance: { 'stance-v1': 'Collectives’ choices: public, signed, and fixed before voters’ last chance to override them.' },
  disclosure: { 'sdc-kl-v1': 'Privacy: published groups are large and mixed enough that no one can be singled out.' },
  slice: { 'confidential-space-dp-v1': 'Live and detailed statistics: computed inside attested hardware, with small groups hidden and noise added.' },
}

const ALWAYS = 'Proof of the count: the result comes out at once, and this vote was promised a proof before it opened, whatever the monthly draw picks.'

/** `proof`: the vote's own rule for its proof, if it has one. */
export function trustLines(schemes: Record<string, string | string[]> | undefined, proof?: { when: string }): string[] {
  if (!schemes) return []
  const out: string[] = []
  for (const [port, id] of Object.entries(schemes)) {
    if (Array.isArray(id)) continue
    if (id === 'proof-draw-v1' && proof?.when === 'always') { out.push(ALWAYS); continue }
    out.push(TRUST[port]?.[id] ?? `${port}: ${id}`)
  }
  return out
}

/** Why a vote closed with no result (record_verifier SPEC.md 15.7). `flood`: the account registry was down for longer than the rules make up for. */
export const noResult = (reason?: string): string => reason === 'below-k' ? 'This vote closed with no result: too few people voted to publish one without giving somebody away.'
  : reason === 'flood' ? 'This vote closed with no result: Devote’s voter registry was down for too long while it was open, so changes voters made in time might not have counted.'
  : 'This vote closed with no result.'

/**
 * A group's name in words. The record holds an area's official code (areas.json: the Office for National Statistics' names for the UK's constituencies
 * of 2024, its regions and nations, under the Open Government Licence v3.0); a code this page has no name for is shown as it is.
 */
export const groupLabel = (field: string, value: unknown, areas: Record<string, string>): string => {
  const v = String(value)
  if (field === 'area') return areas[v] ? `${areas[v]} (${v})` : v
  if (/^[0-9]/.test(v)) return v
  const words = v.replaceAll('-', ' ')
  return (words.charAt(0).toUpperCase() + words.slice(1)).replace(/\b(african|arab|asian|bangladeshi|black|british|caribbean|chinese|indian|irish|pakistani|roma|white)\b/g, (w) => w.charAt(0).toUpperCase() + w.slice(1))
}

const FIELD_LABELS: Record<string, string> = { area: 'Area', age: 'Age', ageBand: 'Age', ethnicity: 'Ethnicity', religion: 'Religion', sex: 'Sex', disability: 'Disability' }
const LEVEL_LABELS: Record<string, string> = { constituency: 'constituency', region: 'region', nation: 'nation', '5y': '5-year bands', '10y': '10-year bands', '20y': '20-year bands', detailed: 'detailed', broad: 'broad groups' }
export const tableTitle = (t: { rowType?: string; dimension?: string; field: string; level: string }) => `${FIELD_LABELS[t.dimension ?? t.field] ?? t.dimension ?? t.field}${t.level === 'value' ? '' : ` (${LEVEL_LABELS[t.level] ?? t.level})`}`
