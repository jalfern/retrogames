# ONLINE 2P RELAY (#531)

Pads in, pads out — nothing else. Two browsers play a deterministic game
(GB: GAUNTLET) co-op over the internet; the relay pairs them by a 4-letter
room code and forwards JSON messages. The relay NEVER runs the game.

## Pieces
- `core.js` — pure room/registry logic (codes, seats, rate window, caps).
- `worker.js` — Cloudflare Worker + hibernating SQLite Durable Objects:
  `Room` (one per code) + `Registry` (singleton, room cap). Production.
- `wrangler.toml` — Worker `retrogames` → https://retrogames.jalfern.workers.dev
- `server.mjs` — plain Node/ws twin speaking the identical protocol on
  `core.js`; used by `npm run netcheck` (protocol tier) and
  `npm run netdrill` (two-Chrome browser tier).

## Protocol (JSON text frames)
- client → `wss://…/room/<CODE>` (CODE: 4 chars from A-Z minus I,O, digits
  2-9)
- relay → `{t:'welcome',you:0|1}` on join; `{t:'peer',n:2}` to both when
  paired; `{t:'gone'}` when the peer leaves; `{t:'err',e:'full'|…}`.
- forwarded types (sender → peer, relay never interprets):
  `{t:'pad',k,p}`, `{t:'hs',k,h}`, `{t:'start',seed,hero,peerHero}` —
  the lockstep wire of `src/utils/lockstep.js`.

## Free-tier guards
512 B per message (oversize → close), 240 msgs/s per room window
(flood → close both), rooms idle 90 s are destroyed (Durable Object alarm +
registry lease), at most 120 live rooms globally (crash-leaked leases expire
after 1 h).

## Deploy
`.github/workflows/deploy-relay.yml` — main only, GitHub environment
`cloudflare` (`CLOUDFLARE_API_TOKEN` secret, Workers-deploy-only, expires
2027-01-17; `CLOUDFLARE_ACCOUNT_ID` variable). `npx wrangler@4 deploy`.

## HTTP endpoints (#737/#886)
- `GET /status` → `{ok, feedback, jonKey, writeKey, sessions}` — the button
  self-hide probe (`feedback:true` only once GH secrets are deployed; `sessions`
  is documented under Session store below). `jonKey` is a presence-only
  boolean: one curl proves whether the `JON_KEY` secret is deployed without
  leaking it. **#7491: `/status` never touches a Durable Object and carries no
  `rooms` field** — the probe path must be DO-free (test browsers hit it on
  every page load and were burning the free-tier Durable Object ceiling). The
  room count lives at `GET /rooms` → `{ok, rooms}`, the ONE route that wakes
  the Registry DO (a dead registry reports `rooms:-1`, never sinks it).
- `POST /feedback` → files a GitHub issue via the server-side token; the
  payload gate is `validateFeedback` in `core.js`. A quarantined report's body
  says WHY (key rejected → check the JON_KEY secret; no key → device never
  opened the one-time link), and a failed screenshot upload names its HTTP
  status **and GitHub's own reason** (the error body, #1295: a bare 403 hid a
  token scope gap for three nights) — no more silent quarantine ("what
  happened to my test?").
  Screenshots attach through the persistent `feedback-assets` release (#1222):
  uploads.github.com issue-assets is dead for server-side uploads (raw → 400
  "Multipart form data required", multipart → 422 "Bad Size" at any size),
  while release assets still take raw binary and a published release's
  download URL renders in issue markdown. The token therefore needs repo
  write (classic `repo` / fine-grained Contents:write) — with less it files
  the report and leaves the honest upload-failed line.
- CORS (#886): both endpoints (plus `OPTIONS` preflight) send
  `Access-Control-Allow-Origin` for the arcade origins only
  (`jalfern.com`, `www.jalfern.com`, the workers.dev host, localhost:*).
  Unknown origins get no ACAO — the browser blocks them, which is the point:
  the allowlist is this endpoint's front door. Jon's reports skip the
  needs-approval quarantine when the body carries his private `key`
  (`src/utils/feedback.js` stores it from a one-time `?jonkey=…` link).

## Session store (#1711, PLAICRAFT S1)
- `GET /status` also answers `sessions:true|false` — the R2 capability flag;
  clients hide every upload affordance until it is true (and until the bucket
  binds, `POST /sessions` / `GET /sessions` answer an honest 503).
- `POST /sessions` — one consent envelope `{recording, player, consent}`;
  `validateSessionEnvelope` (core.js) refuses anything without `motion:true`
  and any voice section without `voice:true`. The bucket is never public.
- **READ LOCKDOWN (#1711 S8, Jon 2026-11-11):** `GET /sessions` and
  `GET /sessions/<key>` answer ONLY to callers presenting the `JON_KEY`
  secret in the `x-session-key` header (constant-time compare in core.js,
  fail-closed: no JON_KEY deployed = nobody reads, `err:'read lock not
  configured'`; wrong key = 401 `err:'unauthorized'`). Uploads are unchanged
  — phones never need the key. `/status jonKey:true` = the lockdown is armed.
  Every admin read tool sends it from the environment:
  `JON_KEY=<secret> npm run sessions`, `JON_KEY=… npm run plaicraft:evidence`,
  `JON_KEY=… npm run plaicraft:clap -- --key=<sessionKey>`.
- **KEY IN A LOCAL FILE (#2157):** the read tools (plus `plaicraft:grade`)
  resolve `JON_KEY` env-first, else `.env.local` at the worktree root or the
  shared repo root (`~/Dev/retrogames/.env.local` serves every lane worktree).
  One-time setup for Jon (also filed as the jonq ask):
  `umask 077 && printf 'JON_KEY=<secret>\n' >> ~/Dev/retrogames/.env.local`.
  The file is gitignored; nothing prints the value. **`SESSION_WRITE_KEY` is
  deliberately EXCLUDED from file resolution** (#1711 audit item 2): that file
  is lane-readable, and the write key never lives where lanes can read — inline
  prefix only. With the read key in place the lanes
  grade new takes WITHOUT Jon running anything: `npm run plaicraft:grade`
  posts a `PLAIGRADE <key>` verdict (replay / voice / clap / seats) on #1711
  for every take not yet marked there.
- **KEY ON THE NIGHTLY (#1711, take-grading loop off the lanes):**
  `plaicraft-grade-nightly.yml` runs `plaicraft:grade --nightly` every night,
  so a take is graded the night it lands, no lane session needed. It needs
  the read key as a GitHub Actions secret — one-time, from a shell that can
  read the local file (nothing prints the value):
  `umask 077; sed -n 's/^JON_KEY=//p' ~/Dev/retrogames/.env.local | gh secret set JON_KEY --repo jalfern/retrogames`.
  Until that runs the job is DORMANT (prints why, exits 0); a store or
  Chromium hiccup stays advisory (own workflow, continue-on-error — #1358).
- **WRITE-KEY SEPARATION (#2142 audit finding 1b; NO-FALLBACK #1711 audit
  item 1):** `PATCH /sessions/<key>` authenticates ONLY against the separate
  secret `SESSION_WRITE_KEY` (`wrangler secret put SESSION_WRITE_KEY`), so the
  read key handed to lanes (#2157) can never open the store's only write. The
  old JON_KEY fallback is REMOVED: while `/status` says `writeKey:false` the
  store takes no edits at all — PATCH answers 401 `err:'write lock not
  configured'` to every caller, JON_KEY included (wrong key against an ARMED
  door answers `err:'unauthorized'`). Deploying the secret is therefore the
  gate for the #2093 relabel one-off: until `wrangler secret put
  SESSION_WRITE_KEY` has run, nothing can relabel; once it has, Jon runs
  the repair himself with the key inline (the lanes never hold it):
  `SESSION_WRITE_KEY=<secret> npm run sessions -- relabel …`.
- **RELABEL WRITE (#2093 item 1, audited by #2142):** `PATCH /sessions/<key>`
  performs the store's ONE permitted write-after-upload — repairing seat
  provenance `model`→`human` (auto-record only captures human starts, so the
  three 2026-11-11 iPhone takes that store seat 0 as `model` are honest human
  evidence). The operation is FIXED (`applySessionRelabel`, core.js): body is
  exactly `{seat}`; the reverse is refused; every byte outside the seat stays
  byte-identical. **model→human is the laundering direction, so the edit
  leaves a trace IN THE FILE:** the seat becomes
  `{kind:'human', relabeledFrom:'model', modelId, relabeledAt}` (the old
  `modelId` is KEPT — evidence of what drove it). Grading (`auditTakeSources`,
  used by `plaicraft:evidence`) never counts a stamped seat as human evidence:
  relabeled takes verify and replay but do NOT count toward "Jon plays 3
  sessions". The tool: `SESSION_WRITE_KEY=<secret> npm run sessions -- relabel
  <key> [<key>…] [--seat N]` — the #2093 one-off:
  `SESSION_WRITE_KEY=<secret> npm run sessions -- relabel gauntlet/2026-11-11-seed15-8fdbfeef08.json gauntlet/2026-11-11-seed59-182a1f4459.json gauntlet/2026-11-11-seed59-5a9737e569.json`
- **Jon's clap session:** play GAUNTLET on the phone with both consent
  switches ON, and three times during the run CLAP sharply and tap RIGHT at
  the same instant (clap + tap together, ~1 s apart, the way the harness
  does it); finish the run so it uploads (the pill confirms). Find its key
  with `JON_KEY=… npm run sessions`, then grade it on the studio:
  `JON_KEY=<secret> npm run plaicraft:clap -- --store=https://retrogames.jalfern.workers.dev --key=<key>`
  — same ±50 ms verdict as the synth test, on your real mic bytes.
- **This file is what phones talk to** — so `npm run relaycheck` RUNS it in
  Node (`scripts/lib/relaysim.mjs`: `cloudflare:workers` shim + faithful
  in-memory R2) and grades the routes: door, CORS, key regex, metadata
  round-trip, caps, honest 503s — and the read lockdown (`--mutate` strips
  the consent door → 5 gates red; `--mutate-readlock` strips the read doors
  → the 4 no-key read refusals + the no-key relabel write refusals red;
  one-line SOURCE mutants, deployed file only).
  `plaicraft:evidence --self-test` and `plaicraft:clap` run their pipelines
  on the same sim.

## Client
`src/utils/lockstep.js` (pure) + the Gauntlet pilot
(`src/games/Gauntlet/index.jsx`): `?net=host`, `?net=join&room=CODE`,
`?relay=ws(s)://…` override for testing against the Node twin. See
`src/games/Gauntlet/README.md`.
