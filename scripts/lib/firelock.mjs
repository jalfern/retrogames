// #11742 — the FIRE LOCK: the launcher's own PID record, the liveness layer
// a pattern match cannot miss.
//
// 2026-12-27 QA-mini double-fired: fire A (kicked 03:20:47Z) was alive and
// had checkpointed 2 minutes earlier when the warden kicked fire B at
// 03:44:48Z. Every warden witness at that decision read dark — the pgrep
// pattern, the port, slotlive, the comment record — and the kick log captured
// NONE of them, so the exact missed layer was never confirmed. The duplicate
// walked the ladder into the first fire's half-built item and ran
// forge-merge.sh inside the worktree a later fire was actively using: had it
// seen `static` green first, its mergeclean would have checked out
// origin/main inside the live session's tree (#7487's collision shape).
//
// The fix is a layer that cannot miss a live process the way a pattern can:
// forge-qa.sh / forge.sh write a lock file AT FIRE TIME — `<pid> <epoch>` of
// the opencode session they just launched — and every spawn site reads it
// before spawning. The verdict is pure (fireLockBusy, pinned by
// firelockcheck section A); the collector (fireLock) only translates the
// file and the OS into that shape. A dead pid, a REUSED pid (the marker
// check: the recorded pid's command line must still carry the lane's prompt
// marker — a recycled pid belonging to another process, or to another lane,
// reads FREE), a stale lock (age > cap; the longest legitimate lane is
// mini/mini2's 120-min watchdog) or a missing file all answer FREE: the lock
// holds back duplicates, never the factory (E7's fail-open, slotlive's
// philosophy). A lock needs no reaper — every reader self-validates, and the
// next fire overwrites it.
//
// Pure decision (fireLockBusy) + thin collector (fireLock). The CLI prints
// `BUSY pid=<n> age=<m>m` / `FREE <why>`; the warden's skip-kick log carries
// the verdict's evidence the way slotlive's does (#8724).
//
// Portability: `ps -p <pid> -o command=` is the macOS spelling; GNU procps
// (the CI ubuntu runners) answers `command=` with an error on older releases
// and carries `args=` instead — the collector tries command= first and falls
// back to args= so the marker check works on both (the warden itself is
// macOS-only; the check runs everywhere).

export const DEFAULT_FIRELOCK_CAP_SEC = 14400 // 4 h — the longest legitimate lane (mini/mini2 watchdog 120 min) + slack

// sig: { pidAlive: bool, markerMatch: bool, ageSec: number|null }
// ageSec null = the lock file's epoch was unreadable (malformed digits pass
// the parse but blow up here — nothing to bound against). ageSec < 0 = the
// lock was written "in the future": under a minute of skew is clamped to 0
// (the APFS/Date.now() shape slotlive clamps — a file written this instant
// can age negative), beyond it is nonsense and fails open.
export function fireLockBusy(sig, caps = {}) {
    const cap = caps.capSec ?? DEFAULT_FIRELOCK_CAP_SEC
    if (!sig || !sig.pidAlive) return { busy: false, why: 'pid-dead' }
    if (!sig.markerMatch) return { busy: false, why: 'marker-mismatch' } // the pid belongs to something else now
    const a = sig.ageSec
    if (a == null) return { busy: false, why: 'unreadable' }
    if (a < -60) return { busy: false, why: 'clock-skew' }
    const ageSec = Math.max(a, 0)
    if (ageSec > cap) return { busy: false, why: 'stale' }
    return { busy: true, why: 'pid-alive', ageSec }
}

// --- collector (thin, OS-shaped; the logic above is what gets pinned) ------
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// One lock file, two tokens: `<pid> <epoch-seconds>`, written atomically
// (tmp + mv) by the launchers. Anything else = no witness.
export function fireLock({ file, marker, capSec }) {
    let text = ''
    try { text = readFileSync(file, 'utf8') } catch { return { busy: false, why: 'no-lock' } }
    const m = text.trim().match(/^(\d+)\s+(\d+)$/)
    if (!m) return { busy: false, why: 'malformed' }
    const pid = Number(m[1])
    const epoch = Number(m[2])
    let pidAlive = false
    try { process.kill(pid, 0); pidAlive = true }
    catch (e) { pidAlive = Boolean(e) && e.code === 'EPERM' } // exists but not ours = alive
    let markerMatch = false
    if (pidAlive) {
        // ps died (or the pid vanished between kill and ps) = no witness -> FREE.
        for (const kw of ['command=', 'args=']) {
            try {
                const cmd = execFileSync('ps', ['-p', String(pid), '-o', kw], { encoding: 'utf8', timeout: 5000 })
                markerMatch = cmd.includes(marker)
                break
            } catch { /* next spelling */ }
        }
    }
    const ageSec = Math.round(Date.now() / 1000 - epoch)
    const v = fireLockBusy({ pidAlive, markerMatch, ageSec }, { capSec })
    if (v.busy) v.detail = `pid=${pid} age=${Math.round(v.ageSec / 60)}m`
    return v
}

if (process.argv[1] && process.argv[1].endsWith('firelock.mjs')) {
    const a = process.argv.slice(2)
    const arg = (k) => a[a.indexOf(k) + 1]
    const v = fireLock({
        file: arg('--file') || '',
        marker: arg('--marker') || '',
        capSec: Number(arg('--cap-sec')) || undefined,
    })
    console.log(v.busy ? `BUSY ${v.detail}` : `FREE ${v.why}`)
}
