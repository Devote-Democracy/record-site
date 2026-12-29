/** Where the log lives and which key signs it. Demo mode serves a synthetic log from /demo/. */
export const DEMO = import.meta.env.VITE_DEMO === '1'
export const LOG_BASE_URL: string = DEMO ? `${location.origin}/demo/` : (import.meta.env.VITE_LOG_BASE_URL ?? '')
/** Where this site passes the log's entry files on, compressed (worker/index.ts). Only a quicker way to the same bytes: they're checked the same. */
export const FAST_BASE_URL: string = DEMO ? '' : (import.meta.env.VITE_FAST_BASE_URL ?? '')
/** A copy of the log with another company: read when the log's own server fails, and compared with it when it doesn't. */
export const COPY_BASE_URL: string = DEMO ? `${location.origin}/demo-copy/` : (import.meta.env.VITE_COPY_BASE_URL ?? '')
export const ARWEAVE_GATEWAY: string = import.meta.env.VITE_ARWEAVE_GATEWAY ?? 'https://arweave.net'
export const SPEC_URL = 'https://github.com/Devote-Democracy/record-verifier/blob/main/SPEC.md'
export const VERIFIER_URL = 'https://github.com/Devote-Democracy/record-verifier'
export const SITE_SOURCE_URL = 'https://github.com/Devote-Democracy/record-site'

/** The verifier keys of the witnesses that countersign the record's checkpoints. */
export async function witnessKeys(): Promise<string[]> {
  const keys = DEMO ? await (await fetch('/demo/witnesses.txt')).text() : (import.meta.env.VITE_WITNESS_KEYS ?? '')
  return keys.split(/[;\n]/).map((k: string) => k.trim()).filter(Boolean)
}

export async function logKey(): Promise<string> {
  if (DEMO) return (await (await fetch('/demo/key.txt')).text()).trim()
  return import.meta.env.VITE_LOG_KEY ?? ''
}
