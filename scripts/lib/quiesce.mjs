#!/usr/bin/env node
// #9642: hold the `session exit=` line until the slot's tap stream goes quiet.
//
// `opencode run` hands the session to a server-side loop: the client can exit
// cleanly (STATUS=0) while the session keeps generating — witnessed 2026-12-21,
// slot e (issue #9642): the wrapper logged `session exit=0` the moment the
// client died, the session merged a PR 12 min later, and the warden kicked the
// slot 18 min after that because every completion signal read "done". capwatch,
// the slot lock and slotlive all trust that line; this hold makes it truthful.
//
// The tap (scripts/tap.mjs) writes the stream ONLY when the model generates
// tokens, so a stream quiet for `--grace` seconds means the session stopped
// generating — the same witness slotlive.mjs already uses, with its own caps:
//   grace  default 90s  = STREAM_MARGIN_MS
//   cap    default 1800s = STREAM_CAP_MIN (20 min), hard-capped at 1800 here so
//          this hold can never outlive #8724's "must expire in ≤20 min" law.
//
// Fail-open everywhere — a missing lib or stream must never block a session:
//   exit 0  stream quiet for `grace` seconds (session finished or truly idle)
//   exit 1  cap reached while the stream was still moving — the caller writes
//           the exit line anyway; the warden's kick-time holder check (#2797)
//           is the backstop for sessions longer than the cap
//   exit 2  no stream given / stream missing / stat error — caller proceeds
//           exactly as before this lib existed
//
// Usage: node quiesce.mjs --stream <path> [--grace <sec>] [--cap <sec>]
// Proven by `npm run lanecheck` (wiring pins) — the hold is a wrapper-level
// concern; the lib itself is 40 lines of stat().

import { statSync } from 'node:fs'

const argv = process.argv.slice(2)
const num = (name, dflt) => {
    const i = argv.indexOf(name)
    return i >= 0 && argv[i + 1] !== undefined ? Number(argv[i + 1]) : dflt
}
const stream = argv[argv.indexOf('--stream') + 1]
const graceMs = Math.max(num('--grace', 90), 0) * 1000
// #8724 law: the post-exit hold must expire in ≤20 min, whatever a caller asks.
const capMs = Math.min(Math.max(num('--cap', 1800), 0), 1800) * 1000

if (!stream) process.exit(2)
try { statSync(stream) } catch { process.exit(2) }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const deadline = Date.now() + capMs
for (;;) {
    let st
    try { st = statSync(stream) } catch { process.exit(0) } // stream vanished: quiet
    const quietFor = Date.now() - st.mtimeMs
    if (quietFor >= graceMs) process.exit(0)
    const left = deadline - Date.now()
    if (left <= 0) process.exit(1)
    await sleep(Math.min(graceMs - quietFor, left, 5000))
}