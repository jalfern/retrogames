// #1782 — lane liveness from the GitHub comment record: the factory's OWN
// liveness rule (forge-claim.sh / qa-claim.sh holder(): ANY comment in the
// (QA|FORGE) <lane>: namespace except the three named releases, 90-minute
// window) read at LANE level, so a session no process witness can see —
// harness-hosted, launched by any other harness — still has one witness that
// survives every launcher: the checkpoints it posts. 2026-12-11, every
// warden witness (pgrep / port / pid / session log) sat dark while the real
// slot-a session worked #6338 posting fresh `FORGE (a):` checkpoints, and the
// warden kicked a second driver onto the very issue its own lane held.
//
//   gh api "repos/OWNER/REPO/issues/comments?per_page=100&sort=created&direction=desc&since=<now-90m>" \
//     | node scripts/lib/lanelive.mjs --lane a [--now <ms>]
//
// stdin contract: the WINDOW-FILTERED page (the caller's `since` is now-90m,
// newest first). Every comment on it is inside the liveness window by
// construction, so a lane with NO comment on the page is provably quiet for
// the whole window — NONE, conclusive. The one escape is truncation: a FULL
// page (>=100 comments updated in the window) may hide the lane's comment
// behind the cut, and then the verdict is INCONCLUSIVE — fail CLOSED (#3836:
// a skipped kick retries next tick, a phantom kick burns a lane).
//
// stdout: ONE line —
//   LIVE <min>        newest namespace comment from the lane is <90 min old
//   STALE <min>       ... is >=90 min old (only reachable when `since` lets a
//                     recently-EDITED old comment through; the record's own
//                     window has expired)
//   NONE              no namespace comment from the lane inside the window
//   INCONCLUSIVE      full page, lane not visible — treat as alive (closed)
//   FAIL <why>        malformed input — also treat as alive (closed)
//
// The release lookahead and the 90-min window are forge-claim.sh holder()'s
// VERBATIM: the warden's kick decision and the claim layer's "already yours:
// resume it" must not disagree, or the warden spawns a session its own claim
// script tells to resume — two drivers by design (#3110's shape). Bookkeeping
// that frees (yielding / claim dead / waiting on Jon) never extends (#1234).
//
// Pure decision (laneLive): pinned by scripts/lanelivecheck.mjs. The warden
// materialises this lib from origin/main (keysync/sleepwatch pattern) and
// wraps it with the provable-death override (a session log ending the
// launcher's `session exit=N` line outranks the record — #3419's law: a
// finished lane is kickable immediately, never taxed).

import { readFileSync } from 'node:fs';

export const WINDOW_MIN = 90   // #1234/#3072: the factory's liveness window, verbatim
export const PAGE_FULL = 100   // gh api per_page ceiling — a full page may be truncated

// The shared scan: on a newest-first page, the FIRST namespace comment decides
// the verdict; a full page that hides it is INCONCLUSIVE (fail CLOSED for a
// kick, #3836), an empty-but-partial page is NONE (conclusive: the lane was
// quiet for the whole window).
function scan(comments, ns, nowMs) {
    for (const c of comments) {
        if (!c || typeof c.body !== 'string' || !ns.test(c.body)) continue
        const t = Date.parse(c.created_at)
        if (Number.isNaN(t)) return { verdict: 'FAIL', why: 'a namespace comment has an unparseable created_at' }
        const min = Math.floor((nowMs - t) / 60000)
        return min < WINDOW_MIN ? { verdict: 'LIVE', min } : { verdict: 'STALE', min }
    }
    if (comments.length >= PAGE_FULL) return { verdict: 'INCONCLUSIVE' }
    return { verdict: 'NONE' }
}

// comments: array of {body, created_at}, newest first (the endpoint's order).
// lane: the lane id (a|b|c|d|studio|mini|mini2|gpu3090|builder — [a-z0-9-]+).
export function laneLive(comments, lane, nowMs = Date.now()) {
    if (!Array.isArray(comments)) return { verdict: 'FAIL', why: 'stdin is not a JSON array' }
    if (!/^[a-z0-9-]+$/.test(lane)) return { verdict: 'FAIL', why: `bad lane id "${lane}"` }
    return scan(comments, new RegExp(`^(QA|FORGE) \\(${lane}\\): (?!yielding|claim dead|waiting on Jon)`), nowMs)
}

// #12639: the ANY-lane variant — the same namespace, window and three
// releases, but ANY lane's comment counts, not one named lane's. The claim
// scripts' lock is the comment record, not the derived `building` label
// (forge-claim.sh:120's POST can silently fail), so the claim gate asks
// "is this slice held by SOMEONE's live claim" — one rule, one answer, so
// the gate and the warden's kick decision can never disagree.
export function anyLaneLive(comments, nowMs = Date.now()) {
    if (!Array.isArray(comments)) return { verdict: 'FAIL', why: 'comments is not a JSON array' }
    return scan(comments, /^(QA|FORGE) \([a-z0-9-]+\): (?!yielding|claim dead|waiting on Jon)/, nowMs)
}

// --- CLI (the warden pipes the windowed gh page in) -------------------------
if (process.argv[1] && /\/lanelive\.mjs$/.test(process.argv[1])) {
    const argv = process.argv.slice(2)
    let lane = ''
    let now = Date.now()
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--lane') lane = argv[++i] ?? ''
        else if (argv[i] === '--now') now = Number(argv[++i]) || now
    }
    let comments = null
    try { comments = JSON.parse(readFileSync(0, 'utf8')) } catch { comments = null }
    const r = laneLive(comments, lane, now)
    if (r.verdict === 'FAIL') console.log(`FAIL ${r.why}`)
    else if (r.min != null) console.log(`${r.verdict} ${r.min}`)
    else console.log(r.verdict)
}