// #3419 — quiet ≠ dead: a live session mid-silence must not be re-kicked.
//
// The idle detector has two witnesses: pgrep (blind to serve-hosted sessions,
// #2121) and the pinned DEV port (blind once the dev server outlives its age
// cap or a run stops it). On 2026-11-25 slot b sat ~3 h on one issue and its
// `skywardcheck --mutate` leg ran 30+ min in silence — both witnesses went
// dark at once and the warden spawned a SECOND slot-b session onto the same
// issue/worktree/port. The newcomer's devstop killed the live session's dev
// server; its own --mutate collided with the first session's merge mid-plant
// (mutateguard's #2049 abort is the only reason the sweep stayed honest).
//
// Three more witnesses before any spawn, each self-terminating:
//   pid   — the slot's own pgrep pattern (the planner counted minutes ago;
//           a session started since then closes the race);
//   sweep — a `.mutant-running` stamp (#2049) on the worktree the slot's
//           session log last named: the tree is frozen for a 30–60 min sweep.
//           Past the stamp cap it is SIGKILL residue (mutateguard removes it
//           on every caught signal) and must not wedge the lane;
//   stream — the slot's session log written within the stream cap: a live
//           session keeps streaming output; a crashed one stops. The cap
//           bounds recovery — same philosophy as the 90-min dead-holder path
//           (#1234): silence expires, the factory moves. A log whose tail
//           carries the launcher's `session exit=` line is a session that is
//           DONE, not one mid-silence — a finished lane is kickable immediately
//           (this witness must never tax normal turnaround).
//
// #7903 (2026-12-16) added the fourth — the lane's work can OUTLIVE its
// launcher session:
//   tap    — the slot's TAP stream log (stream-builder<slot>.log: the
//           KeepAlive launchd tap mirrors every model token the slot's
//           provider serves). Slot d's session exited `session exit=0` at
//           00:16:13Z; a background worker mid-`grindbaselinecheck --full`
//           kept running, posted a `FORGE (d):` checkpoint at 00:22:50Z and
//           committed at 00:36Z. At the 00:23:07Z kick every process witness
//           was legitimately dark (pgrep blind to the worker, no dev server,
//           the launcher log's exit tail) and the #7575 exit-tail override
//           short-circuited the comment record before the 17-second-old
//           checkpoint could be read — a second driver spawned onto one
//           claim, one worktree, one branch. The discriminator: if the tap
//           was written AFTER the launcher's exit line (+ margin), the
//           lane's model is still generating — the work outlived the
//           launcher, do not kick. A leftover comment-poster with no model
//           (#7575's shape) leaves the tap dark, so the record-only hold
//           stays kickable; a cleanly finished session's tap last gasp
//           predates its exit line, so normal turnaround pays no tax
//           (#3419's law); a dead worker's tap freezes and the cap expires
//           the hold — silence expires, the factory moves.
//
// #8724 (2026-12-18) bounded the tap hold from the EXIT LINE. The cap was
// measured from the last tap WRITE, and post-exit writes never stop: the
// session's own wrap mirrors through the tap after the exit line, the
// provider keeps alive, a long-tail worker keeps generating tokens — each
// write refreshed the 20-min hold. Slot a sat pinned ~5 h on 2026-12-18
// (04:23→09:07 PST, skip-kick after skip-kick) with every session long
// dead, while the warden's OWN orphan path in the same pass declared the
// lane's dev server an orphan and stopped it. G0 always documented "a
// post-exit tap hold expires in ≤20 min" — the rolling window was the
// violation; the exit-line bound restores the documented law. #7903's
// witness case (checkpoint 6.6 min after the exit line) sits well inside
// the bound; a worker still generating past exit+20 min is a claim the
// #1782 comment record and the kick-time holder check (#2797) own.
// And the verdict now carries its evidence: the collector prints
// `LIVE <why> <ages>` so the warden's skip-kick log says what it saw.
//
// Pure decision (slotVerdict): pinned by lanecheck section G. The collector
// (slotLive) only translates pgrep/stat into that shape and prints
// `LIVE <why>` / `QUIET`. A broken collector answers QUIET — this witness
// holds back duplicates, never the factory (E7's fail-open, reversed).

export const DEFAULT_STAMP_CAP_MIN = 120 // a 30–60 min sweep + slack; KILL-residue expires
export const DEFAULT_LOG_CAP_MIN = 45    // the documented ≈30-min silent sweep + slack
export const DEFAULT_STREAM_CAP_MIN = 20 // #7903: the documented ≈9-min silent check + slack
export const DEFAULT_STREAM_MARGIN_MS = 90_000 // #7903: tap growth must postdate the exit line

// sig: { pidAlive: bool, stampAgeMin: number|null, logAgeMin: number|null,
//        logExited: bool, exitAgeMin: number|null, streamAgeMin: number|null,
//        streamPastExit: bool }
// null age = that signal is absent (no log file, no worktree named, no stamp,
// no tap log). streamPastExit is the collector's pairing: the launcher said
// done AND the tap grew after its exit line (#7903) — the verdict reads the
// pair, never re-derives it. exitAgeMin (#8724) is the exit line's own age:
// the tap hold's outer bound, null when the collector could not read it.
export function slotVerdict(sig, caps = {}) {
    const stampCap = caps.stampCapMin ?? DEFAULT_STAMP_CAP_MIN
    const logCap = caps.logCapMin ?? DEFAULT_LOG_CAP_MIN
    const streamCap = caps.streamCapMin ?? DEFAULT_STREAM_CAP_MIN
    if (sig && sig.pidAlive) return { busy: true, why: 'pid' }
    const s = sig && sig.stampAgeMin
    if (s != null && s >= 0 && s <= stampCap) return { busy: true, why: 'mutant-sweep' }
    // #7903: fires ONLY on the post-exit shape — the exit tail alone must
    // never tax a finished lane (G5/G14), and a frozen tap expires (G15).
    // #8724: the hold is ALSO bounded from the exit line — continuous
    // post-exit tap writes (wrap mirrors, keepalives, a long-tail worker)
    // must not pin a finished lane past the cap. A null exit age fails open
    // to the old rolling window (the collector only omits it when the log's
    // mtime is unreadable — the shape streamPastExit already rules out).
    const st = sig && sig.streamAgeMin
    const ex = sig && sig.exitAgeMin
    if (st != null && st >= 0 && st <= streamCap && sig && sig.streamPastExit
        && (ex == null || ex <= streamCap)) return { busy: true, why: 'tap-stream' }
    const l = sig && sig.logAgeMin
    if (l != null && l >= 0 && l <= logCap && !(sig && sig.logExited)) return { busy: true, why: 'stream' }
    return { busy: false, why: '' }
}

// --- collector (thin, OS-shaped; the logic above is what gets pinned) ------
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'

// The lane worktrees a session named in its own log (`git worktree add` echoes
// the path): forge and qa slugs only — never the main checkout. Capture the
// WHOLE absolute path — starting the match at /Dev/ would hand back a rooted
// `/Dev/…` and the stamp stat could never resolve.
// #7088: new lane worktrees live under ~/Dev/forge-worktrees/; this regex
// matches any parent, so it keeps working at both locations as long as the
// leaf names (retrogames-forge-* / retrogames-qa-*) are unchanged. If leaf
// names ever change, update this AND the warden's lane_last_wt ERE twin
// (#12794) AND the lanecheck.mjs G12/G23 fixtures together — three sites.
const WT_RE = /(\/[^\s"'`)]*retrogames-(?:forge|qa)-[A-Za-z0-9][A-Za-z0-9_-]*)/g

export function slotLive({ pat, log, stream, stampCapMin, logCapMin, streamCapMin }) {
    const now = Date.now()
    // APFS mtimes carry sub-ms precision and can stamp slightly AHEAD of
    // Date.now() — a file written this instant can age negative, which the
    // verdict (rightly) rejects as nonsense. Without the clamp the freshest
    // signals die in exactly the race this witness exists for (observed:
    // G12 flaked on ±0.00001 min). Skew beyond a minute stays nonsense.
    const clampNeg = (ageMin) => (ageMin < 0 && ageMin >= -1 ? 0 : ageMin)
    let pidAlive = false
    if (pat) {
        // pgrep -f also sees THIS process: the pattern travels in our own argv.
        // pgrep excludes itself but not us — drop self + parent by pid.
        try {
            const out = execFileSync('pgrep', ['-f', pat], { encoding: 'utf8', timeout: 5000 })
            pidAlive = out.split('\n').map((s) => Number(s.trim()))
                .some((pid) => Number.isFinite(pid) && pid > 1 && pid !== process.pid && pid !== process.ppid)
        } catch { /* exit 1 = no match; missing pgrep must never claim a driver */ }
    }
    let logAgeMin = null
    let logExited = false
    let logMtimeMs = null
    let exitAgeMin = null
    let stampAgeMin = null
    let text = ''
    try { text = readFileSync(log, 'utf8') } catch { /* no log = no witness */ }
    if (text) {
        try { logMtimeMs = statSync(log).mtimeMs; logAgeMin = clampNeg((now - logMtimeMs) / 60000) } catch { /* ignore */ }
        // The launcher's final line (`… session exit=0`). Only the tail of the
        // log counts — a session that *read* forge.sh has the source, with the
        // unevaluated `$STATUS`, somewhere in the middle.
        logExited = /session exit=\d/.test(text.slice(-200))
        // #8724: the exit line's age bounds the tap hold. logMtimeMs IS the
        // exit line's timestamp — the launcher appends it last, nothing
        // writes the log after the exit.
        if (logExited && logMtimeMs != null) exitAgeMin = clampNeg((now - logMtimeMs) / 60000)
        // tail only — the LAST worktree the session named is the one it is in.
        const hits = text.slice(-65536).match(WT_RE)
        const wt = hits && hits[hits.length - 1]
        if (wt) {
            try { stampAgeMin = clampNeg((now - statSync(`${wt}/.mutant-running`).mtimeMs) / 60000) }
            catch { /* no stamp = the tree is not frozen */ }
        }
    }
    // #7903 tap witness: the tap's mtime vs the launcher log's. streamPastExit
    // pairs ONLY with the exit tail — a session that never exited keeps its own
    // witnesses (pid, stream); the tap answers the one shape those cannot: the
    // launcher said done, yet tokens kept flowing after it.
    let streamAgeMin = null
    let streamPastExit = false
    if (stream) {
        try {
            const streamMtimeMs = statSync(stream).mtimeMs
            streamAgeMin = clampNeg((now - streamMtimeMs) / 60000)
            streamPastExit = logExited && logMtimeMs != null
                && streamMtimeMs > logMtimeMs + DEFAULT_STREAM_MARGIN_MS
        } catch { /* no tap file = no witness (fail-open) */ }
    }
    const v = slotVerdict(
        { pidAlive, stampAgeMin, logAgeMin, logExited, exitAgeMin, streamAgeMin, streamPastExit },
        { stampCapMin, logCapMin, streamCapMin },
    )
    // #8724: the evidence rides with the verdict — the warden's skip-kick log
    // says what the witness saw ("saw LIVE tap-stream tap 3m/20 exit 12m")
    // instead of discarding it. Ages rounded to whole minutes.
    if (v.busy) {
        const m = (x, cap) => (x == null ? `?/${cap}` : `${Math.round(x)}m/${cap}`)
        v.detail = v.why === 'tap-stream'
            ? `tap ${m(streamAgeMin, streamCapMin ?? DEFAULT_STREAM_CAP_MIN)} exit ${m(exitAgeMin, streamCapMin ?? DEFAULT_STREAM_CAP_MIN)}`
            : v.why === 'mutant-sweep'
                ? `stamp ${m(stampAgeMin, stampCapMin ?? DEFAULT_STAMP_CAP_MIN)}`
                : v.why === 'stream'
                    ? `log ${m(logAgeMin, logCapMin ?? DEFAULT_LOG_CAP_MIN)}`
                    : '' // pid — the process IS the evidence
    }
    return v
}

if (process.argv[1] && process.argv[1].endsWith('slotlive.mjs')) {
    const a = process.argv.slice(2)
    const arg = (k) => a[a.indexOf(k) + 1]
    const v = slotLive({
        pat: arg('--pat') || '',
        log: arg('--log') || '',
        stream: arg('--stream') || '',
        stampCapMin: Number(arg('--stamp-cap')) || DEFAULT_STAMP_CAP_MIN,
        logCapMin: Number(arg('--log-cap')) || DEFAULT_LOG_CAP_MIN,
        streamCapMin: Number(arg('--stream-cap')) || DEFAULT_STREAM_CAP_MIN,
    })
    console.log(v.busy ? `LIVE ${v.why}${v.detail ? ` ${v.detail}` : ''}` : 'QUIET')
}
