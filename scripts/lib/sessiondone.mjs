#!/usr/bin/env node
// #13036 — the fire lock names the `opencode run` CLIENT; the session lives on.
//
// `opencode run` exits 0 when the agent ends a turn with a background command
// pending: the client dies, the daemon-hosted session keeps waiting, and the
// background notification resumes it later (witnessed 2026-12-31, slot c:
// three fires in one day, at least two LIVE SIMULTANEOUSLY in one worktree —
// issue #13036). Every completion signal read the launcher's `session exit=N`
// tail as provable death: the warden's gh_lane_live override (#3419's law),
// lanebusy's zombie verdict (#6163), slotlive's log-witness suppression. Each
// was right about the CLIENT and wrong about the SESSION.
//
// The store witness (sessionlive.mjs, #12105) covers the shapes the opencode
// store can see — mid-turn, pending-job, recent-activity. It cannot see the
// shape #13036 actually wore: the turn ended, the job row was not 'running' at
// query time (completed, notification not yet delivered), and the FINISHED
// verdict (#12895, 2026-12-31 — correctly, for a cleanly finished session)
// read the waiting session as done. The row cannot tell "will be resumed by a
// pending notification" from "finished" — only the SESSION's own end can.
//
// So the session stamps its own end. The done-marker:
//   stamp — the wrap tools (depth --record / statepark / statewrap), the cap
//           paths (capwatch, forge-qa's watchdog) — and forge.sh / forge-qa.sh
//           DELETE it at fire time, so a marker that exists was written by the
//           session the fire lock names. QA's one-line wrap stamps per
//           LANES.md step 7.
//   read  — `session exit=N` tail + (N != 0 OR marker) = DONE: a crashed or
//           capped lane is kickable immediately (#3419's law survives — a
//           clean wrap stamps, a forced kill exits nonzero, a finished lane
//           is never taxed). exit=0 with NO marker = DETACHED: the client died
//           but the session never proved its end — consult the #1782 comment
//           record (90-min window) before kicking. Fire #2/#3 of 2026-12-31
//           both had fresh checkpoints to read.
//
// The residual (a detached session resuming >90 min later, after the record
// window expired, and working without posting) stays with the witnesses #8724
// already named for it: the #1782 comment record and the kick-time holder
// check (#2797). Fail-open everywhere: a missing lib/marker/log never blocks a
// kick that was already going to happen (E7) — it only refuses the FALSE
// death claim.
//
// Usage:
//   node sessiondone.mjs done --log <session log> --marker <marker path>
//     -> DONE wrapped | DONE crash rc=N | DETACHED | NO EXIT LINE
//   node sessiondone.mjs stamp --lane <id> [--dir <log dir>]
//     -> writes <dir>/sessiondone-<lane> = "<epoch> <lane>"; fail-open
//
// Pure decision (sessionDone): pinned by `npm run firelockcheck` (layer E).

import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const MARKER_PREFIX = 'sessiondone-'

// sig: { exitStatus: number|null, marker: boolean }
// exitStatus null = no `session exit=N` tail in the log (the session never
// ended, or the launcher line is missing). marker = the done-marker exists.
export function sessionDone(sig) {
    const rc = sig && sig.exitStatus
    if (rc == null) return { done: false, why: 'no exit line' }
    // A forced kill (cap, halt, crash) exits nonzero: the refire is recovery,
    // never taxed — #3419's law, unchanged for every ending but the clean one.
    if (rc !== 0) return { done: true, why: `crash rc=${rc}` }
    // exit=0 + the session's own stamp: it wrapped. Done, kickable now.
    if (sig && sig.marker) return { done: true, why: 'wrapped' }
    // #13036: exit=0 with no stamp — the client detached while the session
    // may live on (waiting for a background notification). Not provably dead.
    return { done: false, why: 'detached' }
}

// The collector's tail rule is slotlive's/lanebusy's: only the LAST 200 chars
// carry the launcher's final line — a session that *read* the script has the
// unevaluated `$STATUS` somewhere in the middle.
export function exitStatusOf(log) {
    let text = ''
    try { text = readFileSync(log, 'utf8') } catch { return null }
    const m = text.slice(-200).match(/session exit=(\d+)/)
    return m ? Number(m[1]) : null
}

export function markerExists(path) {
    try { statSync(path); return true } catch { return false }
}

// The stamp: fail-open — the marker must never break the wrap that wrote it.
export function stampDone(lane, dir) {
    try {
        writeFileSync(join(dir || '/tmp/forge', MARKER_PREFIX + lane),
            `${Math.floor(Date.now() / 1000)} ${lane}\n`)
        return true
    } catch { return false }
}

if (process.argv[1] && /\/sessiondone\.mjs$/.test(process.argv[1])) {
    const a = process.argv.slice(2)
    // Absent flag -> undefined. NOT a[i + 1]: indexOf miss gives a[0] (the
    // sessionlive CLI's own note — the truthy-string bug it fixed here too).
    const arg = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined }
    const cmd = a[0]
    if (cmd === 'done') {
        const log = arg('--log') || ''
        const marker = arg('--marker') || ''
        const r = sessionDone({
            exitStatus: log ? exitStatusOf(log) : null,
            marker: marker ? markerExists(marker) : false,
        })
        console.log(r.done ? `DONE ${r.why}` : r.why === 'detached' ? 'DETACHED' : 'NO EXIT LINE')
    } else if (cmd === 'stamp') {
        const lane = arg('--lane') || ''
        if (!lane) { console.log('usage: sessiondone.mjs stamp --lane <id> [--dir <dir>]'); process.exit(2) }
        const dir = arg('--dir') || process.env.FORGE_LOG_DIR || '/tmp/forge'
        console.log(stampDone(lane, dir) ? `stamped ${join(dir, MARKER_PREFIX + lane)}` : 'stamp failed (fail-open)')
    } else {
        console.log('usage: sessiondone.mjs done --log <log> --marker <path> | stamp --lane <id> [--dir <dir>]')
        process.exit(2)
    }
}
