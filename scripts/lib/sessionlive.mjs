// #12105 — the SESSION witness: a dead CLI pid does not mean a dead session.
//
// 2026-12-27 slot e (#12105, recurrence of #9642): fire #2's `opencode run`
// client exited STATUS=0 at 00:29:51Z while its background forge-merge.sh was
// still waiting on CI (~30 min). Every pid-shaped witness went dark with the
// client — the fire lock's pid record (#11742), the warden's pgrep, slotlive's
// stream/tap caps — and the never-dry kick re-fired the slot at 00:57:57Z onto
// a session that was quiet but ALIVE: the server-side session resumed on the
// background result and ran overnight beside the duplicate (#12015 overlap).
//
// The opencode store (~/.local/share/opencode/opencode.db) is the one true
// source of session liveness (the issue's own words). Three shapes say a
// session is alive past its client's exit:
//   mid-turn      — session_v2.time_idle IS NULL (the turn never ended);
//   pending-job   — a `job` row with status 'running' for this session
//                   (the #12105 shape: the turn ended, a background shell
//                   has not);
//   recent-activity — session_v2.time_updated within the patience window
//                   (the session resumed and is working, job slots empty).
// A session archived, older than the cap, or idle past its patience is dead
// for firing purposes. Dormant-resumable inside those bounds is NOT dead.
//
// FINISHED is not recent activity (2026-12-31). Ending a turn stamps
// time_updated together with time_idle, so every session that had just
// finished cleanly read `recent-activity` for 20 min and its lane's next fire
// was refused: 133+ of 213 refusals in the first four days, merges down from
// ~210 a day to ~135. A resume clears time_idle (mid-turn) and a waiting
// background shell has its job row (pending-job), so an ended turn with no
// job and nothing written since is done after FINISHED_GRACE_MIN. The
// patience window still covers a row written AFTER its turn ended.
//
// Session identity WITHOUT a session-id capture (the CLI prints no ses_ id —
// verified against the fire logs): the lane's PROMPT MARKER (the same marker
// the fire lock's pid check uses, #11742 C7) inside the session's first user
// message, plus the lock's epoch as a creation-time window. The marker is
// slot-unique ("THE FORGE on slot e." / "QA MASTER on node gpu3090."), so the
// newest session in [epoch − early, epoch + cap] whose first user message
// carries the marker IS this lock's fire.
//
// Pure decision (sessionVerdict) + thin collector (sessionLive, query
// injectable for the check — depth.mjs's read-only sqlite3 pattern, its
// no-store fail-open). The CLI prints `LIVE <why> <detail>` / `QUIET <why>`.
// Like slotlive and the fire lock: this witness holds back duplicates, never
// the factory — a broken or missing store answers QUIET, exactly the
// pre-#12105 behavior.

export const DEFAULT_ACTIVITY_CAP_MIN = 20   // slotlive's stream patience (#7903/#8724)
export const DEFAULT_SESSION_CAP_MIN = 240  // 4 h — the fire lock's own cap (#11742)
export const FINISHED_GRACE_MIN = 1         // under quiesce's 90 s hold: a clean finish never costs a fire
const SAME_WRITE_MIN = 5 / 60               // time_updated this close to time_idle is the turn's own ending
export const DEFAULT_EARLY_SEC = 300        // a session may precede the lock write by seconds

// sig: { found: bool, markerMatch: bool, archived: bool, busy: bool,
//        pendingJobs: number, activityAgeMin: number|null, ageMin: number|null,
//        idleAgeMin?: number|null }   (minutes since the turn ended)
// busy = time_idle IS NULL (mid-turn). activityAgeMin null = the store could
// not be read for that row — no trustworthy witness, answers not-live (the
// gate then behaves exactly as before #12105: fail-open).
export function sessionVerdict(sig, caps = {}) {
    const actCap = caps.activityCapMin ?? DEFAULT_ACTIVITY_CAP_MIN
    const capMin = caps.capMin ?? DEFAULT_SESSION_CAP_MIN
    if (!sig || !sig.found || !sig.markerMatch) return { live: false, why: 'no-session' }
    if (sig.archived) return { live: false, why: 'archived' }
    const age = sig.ageMin
    if (age != null && age > capMin) return { live: false, why: 'stale' }
    if (sig.busy) return { live: true, why: 'mid-turn' }
    if ((sig.pendingJobs ?? 0) > 0) return { live: true, why: 'pending-job' }
    const a = sig.activityAgeMin
    if (a == null) return { live: false, why: 'unreadable' }
    const idle = sig.idleAgeMin
    if (a <= actCap && idle != null && idle - a <= SAME_WRITE_MIN) {
        return idle >= 0 && idle <= FINISHED_GRACE_MIN
            ? { live: true, why: 'just-ended' }
            : { live: false, why: 'finished' }
    }
    if (a >= 0 && a <= actCap) return { live: true, why: 'recent-activity' }
    return { live: false, why: 'idle' }
}

// --- collector (thin; the verdict above is what gets pinned) ----------------
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const clampNeg = (min) => (min < 0 && min >= -1 ? 0 : min) // APFS skew, the slotlive shape

// The default store reader: depth.mjs's pattern — read-only URI first (the
// service holds the db open), plain path as fallback. Any failure (no sqlite3
// CLI, no db, malformed rows) yields no rows: the verdict then answers QUIET.
function storeQuery(db, loMs, hiMs) {
    if (!existsSync(db)) return []
    const sql = `SELECT s.id, s.time_created, s.time_archived, s.time_idle, s.time_updated,
        (SELECT count(*) FROM job j WHERE j.session_id = s.id AND j.status = 'running') AS pending,
        (SELECT m.data FROM session_message m WHERE m.session_id = s.id AND m.type = 'user'
            ORDER BY m.seq ASC LIMIT 1) AS first_user
      FROM session_v2 s
      WHERE s.time_created >= ${Math.trunc(loMs)} AND s.time_created <= ${Math.trunc(hiMs)}
      ORDER BY s.time_created DESC LIMIT 10`
    for (const target of [`file:${db}?mode=ro`, db]) {
        try {
            const out = execFileSync('sqlite3', ['-json', target, sql], { encoding: 'utf8', timeout: 10000 })
            const rows = JSON.parse(out || '[]')
            return Array.isArray(rows) ? rows : []
        } catch { /* next spelling / no store: no witness */ }
    }
    return []
}

// epochSec: the fire lock's epoch (seconds). capSec bounds both the session
// age and the window's far side. query: injectable row source (the check's
// fixtures); default = the store reader above.
export function sessionLive({ marker, epochSec, capSec, activityCapMin, db, query }) {
    if (!marker || !Number.isFinite(epochSec)) return { live: false, why: 'no-input' }
    const capMin = (Number.isFinite(capSec) ? capSec : DEFAULT_SESSION_CAP_MIN * 60) / 60
    const dbPath = db || join(homedir(), '.local/share/opencode/opencode.db')
    const loMs = (epochSec - DEFAULT_EARLY_SEC) * 1000
    const hiMs = (epochSec + capMin * 60) * 1000
    let rows
    try {
        rows = query ? query({ loMs, hiMs }) : storeQuery(dbPath, loMs, hiMs)
    } catch { return { live: false, why: 'no-store' } }
    const now = Date.now()
    for (const r of rows) {
        // Window membership is enforced HERE, not only in SQL: a row outside
        // [epoch − early, epoch + cap] is not this lock's fire, whatever the
        // query returned (the check injects its own query; defense in depth).
        if (!Number.isFinite(r.time_created) || r.time_created < loMs || r.time_created > hiMs) continue
        // The marker lives in the first user message's JSON; substring match in
        // JS keeps SQL free of user strings (depth.mjs's no-argv-binding note).
        if (typeof r.first_user !== 'string' || !r.first_user.includes(marker)) continue
        const ageMin = Number.isFinite(r.time_created) ? clampNeg((now - r.time_created) / 60000) : null
        const v = sessionVerdict({
            found: true,
            markerMatch: true,
            archived: r.time_archived != null,
            busy: r.time_idle == null,
            pendingJobs: Number(r.pending) || 0,
            activityAgeMin: Number.isFinite(r.time_updated) ? clampNeg((now - r.time_updated) / 60000) : null,
            idleAgeMin: Number.isFinite(r.time_idle) ? clampNeg((now - r.time_idle) / 60000) : null,
            ageMin,
        }, { activityCapMin, capMin })
        if (v.live) {
            v.detail = `ses=${String(r.id).slice(0, 12)} age=${ageMin == null ? '?' : Math.round(ageMin)}m pending=${Number(r.pending) || 0}`
            return v
        }
        // A dead match ends the search: the newest marker session IS this
        // lock's fire — an older one cannot be it.
        return v
    }
    return { live: false, why: 'no-session' }
}

if (process.argv[1] && process.argv[1].endsWith('sessionlive.mjs')) {
    const a = process.argv.slice(2)
    // Absent flag -> undefined. NOT a[i + 1]: indexOf miss gives a[0], a
    // truthy string that silently became db='--marker' (no rows -> no-session).
    const arg = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined }
    const v = sessionLive({
        marker: arg('--marker') || '',
        epochSec: Number(arg('--epoch')),
        capSec: Number(arg('--cap-sec')) || undefined,
        activityCapMin: Number(arg('--activity-cap')) || undefined,
        db: arg('--db') || undefined,
    })
    console.log(v.live ? `LIVE ${v.why}${v.detail ? ` ${v.detail}` : ''}` : `QUIET ${v.why}`)
}
