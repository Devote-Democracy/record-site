# record.devotedemocracy.com

The Devote Public Record: every vote on Devote, checkable by anyone. A static site. Every check runs in
the visitor's browser against the public log, using the open-source
[record-verifier](https://github.com/Devote-Democracy/record-verifier). The site holds no data of its own.

## Pages

- **Record** (`/`): verifies the signed checkpoint and every entry, and lists the votes.
- **A vote** (`/stage/:entry`): result, breakdowns, "Recount it yourself" in the browser, and how the
  vote is protected.
- **All entries** (`/entries`): the log, filterable by type; each entry with its leaf hash and JSON.
- **How it works** (`/how-it-works`): the guarantees in plain English, what isn't proven yet, and the
  command-line verifier.

## Develop

```bash
npm install
# the open votes' closes, rehearsed: vote_enclave's tools/rehearse_close.ts writes its log to demo-public in place of the demo's
npm run demo        # writes a synthetic DEMO log to demo-public/demo/ and starts the site against it (never in production builds)
npm run build       # typecheck + bundle to dist/
```

Against the real log, set `VITE_LOG_BASE_URL` (where the tiles are served) and `VITE_LOG_KEY` (the log's
verifier key). See `.env.example`.

## Deploy

Cloudflare Workers static assets (`wrangler.jsonc`), on `record.devotedemocracy.com`. One small piece of code runs
there (`worker/index.ts`): it passes the log's entry files on, compressed (240 votes: 12 MB plain, about 24 KB). The browser checks
those bytes like any others, and goes to the log's own server when they're missing or wrong. The production
build reads the record's public address and log key from `.env.production` (public values).

```bash
npm run release                # from a clean checkout of main
npm run release -- --dry-run   # everything but the deploys
```

Not `wrangler deploy` on its own: a new page can arrive about a minute before its script, and visitors see "Loading the record"
until it does. The release puts the new files out first, beside the old page, and changes the page once they are served.

The record's keys, for anyone checking it independently:
- Log: `record.devotedemocracy.com/log/v1+0834d4ff+AbbsGtORKmrJITKGOAfNsKXnaJT7g/2jm4C6NiqvDM3w`
- Witness: `witness.devotedemocracy.com/w1+07c1b251+BEUi+0pgTE0UdcXBlE8Lz43kG8PzVeG0oLp3d8GRbwFj`
- Second witness, on another provider (from 28 Dec 2026): `witness2.devotedemocracy.com/w2+55df0d97+BDVFxRg8kxTjD33g3RC6XnrN7i9KfUf7Xa/P5xDyJ/c9`
- Tiles: `https://storage.googleapis.com/devote-public-record/log/v1/`

## Licence

Apache-2.0.
