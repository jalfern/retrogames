// #12105 — the session witness: a dead CLI pid does not mean a dead session.
// Offline (pure verdicts + collector against injected row fixtures) and
// source-level wiring pins (firelockcheck style).
//
//   npm run sessionlivecheck
//
// The bug (2026-12-27, slot e): fire #2's `opencode run` client exited
// STATUS=0 at 00:29:51Z while its background forge-merge.sh was still waiting
// on CI (~30 min). Every pid-shaped witness went dark with the client — the
// fire lock's pid (#11742), the warden's pgrep, slotlive's stream caps — and
// the never-dry kick re-fired the slot at 00:57:57Z onto a session that was
// quiet but ALIVE (it resumed on the background result and ran overnight
// beside the duplicate, #12015 overlap). The opencode store is the one true
// liveness source; the launchers now consult it (marker + lock epoch) after
// the fire-lock gate.
//
// Layer A drives the pure verdict (sessionVerdict): mid-turn, pending-job
// (the #12105 shape), recent-activity, archived, stale, idle, no-session,
// unreadable, cap boundaries. Layer B drives the collector (sessionLive)
// against injected row fixtures: the exact incident shape, marker mismatch,
// window bounds, newest-match-wins, no-store fail-open. Layer C pins the
// wiring: both launchers install the lib from origin/main and gate on it
// after the fire lock, with their own marker and the lock's epoch. Layer D
// pins CI registration. Layer E (#13036) pins the KICK path: the warden
// materialises both session witnesses and gh_lane_live consults them behind
// the exit tail (the tail is the CLIENT's death — `opencode run` exits 0
// when the turn ends with a background command pending while the daemon
// session lives on; slot c triple-fired on 2026-12-31), the launchers
// delete the done-marker at fire time, every wrap/cap path stamps it, and
// the sessionDone verdict itself is driven pure.
// Mutant proof: drop the pending-job branch -> B1 red; drop the marker match
// -> B2 red; drop a launcher gate -> C1/C2 red; drop the epoch argument ->
// C3 red; drop session_store_live or session_done from gh_lane_live -> E2/E3
// red (+ lanelivecheck C4b/F8/F9 red); drop a launcher's rm-at-fire -> E7
// red; un-register the check -> D red.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sessionVerdict, sessionLive, DEFAULT_ACTIVITY_CAP_MIN, DEFAULT_SESSION_CAP_MIN } from './lib/sessionlive.mjs';
import { sessionDone } from './lib/sessiondone.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');
const foresh = read('forge.sh');
// repo-root-relative literal (the firelockcheck C6 shape): derivePins (#1387)
// scans it, so a PR editing forge-qa.sh faces this check.
const forgeqa = readFileSync('scripts/forge-qa.sh', 'utf8');

let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`);

const MIN = 60000;
const now = Date.now();
// A row fixture shaped like the collector's SQL output.
const row = (over = {}) => ({
    id: 'ses_test0000000000000000000000',
    time_created: now - 30 * MIN,
    time_archived: null,
    time_idle: now - 10 * MIN,   // turn ended 10 min ago by default
    time_updated: now - 10 * MIN,
    pending: 0,
    first_user: JSON.stringify({ prompt: 'You are THE FORGE on slot e. Read STATE.md first.' }),
    ...over,
});
const collector = (rows) => () => rows;

// ---- A. verdicts (pure, offline) -------------------------------------------
section('A. sessionVerdict verdicts');
{
    ok(sessionVerdict({ found: true, markerMatch: true, archived: false, busy: true, pendingJobs: 0, activityAgeMin: 90, ageMin: 30 }).live === true,
        'A1 mid-turn (time_idle NULL) is LIVE — the turn never ended');
    const pj = sessionVerdict({ found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 1, activityAgeMin: 90, ageMin: 30 });
    ok(pj.live === true && pj.why === 'pending-job',
        'A2 a pending background job is LIVE pending-job — the #12105 shape: turn ended, the job did not');
    ok(sessionVerdict({ found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 0, activityAgeMin: 5, ageMin: 30 }).live === true,
        'A3 recent activity (inside the stream patience) is LIVE — the session resumed and is working, job slots empty');
    ok(sessionVerdict({ found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 0, activityAgeMin: 5, ageMin: 30 }, { activityCapMin: 4 }).live === false,
        'A3b activity past the patience window is not live');
    const arch = sessionVerdict({ found: true, markerMatch: true, archived: true, busy: false, pendingJobs: 1, activityAgeMin: 0, ageMin: 30 });
    ok(arch.live === false && arch.why === 'archived',
        'A4 an archived session is QUIET even with a pending job — archived is the store\'s own end-of-life');
    const stale = sessionVerdict({ found: true, markerMatch: true, archived: false, busy: true, pendingJobs: 0, activityAgeMin: 0, ageMin: DEFAULT_SESSION_CAP_MIN + 1 });
    ok(stale.live === false && stale.why === 'stale', 'A5 a session older than the cap is QUIET — the lock\'s 4 h cap semantics carry over (#11742)');
    ok(sessionVerdict({ found: true, markerMatch: true, archived: false, busy: true, pendingJobs: 0, activityAgeMin: 0, ageMin: DEFAULT_SESSION_CAP_MIN }).live === true,
        'A5b the cap boundary is inclusive');
    const idle = sessionVerdict({ found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 0, activityAgeMin: 90, ageMin: 30 });
    ok(idle.live === false && idle.why === 'idle', 'A6 idle past patience, no jobs is QUIET — the session is done');
    ok(sessionVerdict({ found: false, markerMatch: false, archived: false, busy: true, pendingJobs: 0, activityAgeMin: 0, ageMin: 0 }).live === false
        && sessionVerdict(null).live === false,
        'A7 no session / no signal is QUIET — fail-open, the pre-#12105 behavior');
    ok(sessionVerdict({ found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 0, activityAgeMin: null, ageMin: 30 }).live === false
        && sessionVerdict({ found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 0, activityAgeMin: null, ageMin: 30 }).why === 'unreadable',
        'A8 an unreadable activity timestamp is QUIET — no trustworthy witness, no block');
    // A9 — a clean finish: time_updated IS the turn's ending, no job waiting.
    const done = { found: true, markerMatch: true, archived: false, busy: false, pendingJobs: 0, ageMin: 30 };
    const fin = sessionVerdict({ ...done, idleAgeMin: 3, activityAgeMin: 3 });
    ok(fin.live === false && fin.why === 'finished', `A9 a finished session does not hold its lane for the patience window (got "${fin.why}")`);
    ok(sessionVerdict({ ...done, idleAgeMin: 0.5, activityAgeMin: 0.5 }).why === 'just-ended', 'A9b the first minute after a turn ends still holds (a job result may be resuming it)');
    ok(sessionVerdict({ ...done, idleAgeMin: 3, activityAgeMin: 3, pendingJobs: 1 }).why === 'pending-job', 'A9c a waiting background job outranks the finish — #12105 stays closed');
    ok(sessionVerdict({ ...done, busy: true, idleAgeMin: null, activityAgeMin: 3 }).why === 'mid-turn', 'A9d a resumed session (time_idle cleared) is LIVE');
    ok(sessionVerdict({ ...done, idleAgeMin: 10, activityAgeMin: 2 }).why === 'recent-activity', 'A9e a row written after its turn ended keeps the patience window');
}

// ---- B. the collector against injected rows ---------------------------------
section('B. sessionLive end-to-end (injected store rows)');
{
    const marker = 'THE FORGE on slot e.';
    // The lock is written ~30 s after its fire's session starts (the session
    // may precede the lock by up to DEFAULT_EARLY_SEC = 300 s). Tie the epoch
    // to the default row's creation so the window [epoch − 5 m, epoch + 4 h]
    // contains the row — exactly the real relationship.
    const epoch = Math.floor((now - 30 * MIN) / 1000) + 30;
    // B1 — the exact #12105 shape: client dead (nothing pid-shaped left), turn
    // ended, background job still running, session not archived.
    const inc = row({ time_idle: now - 28 * MIN, pending: 1, time_updated: now - 28 * MIN });
    const v1 = sessionLive({ marker, epochSec: epoch, query: collector([inc]) });
    ok(v1.live === true && v1.why === 'pending-job', `B1 the incident shape reads LIVE pending-job (got "${v1.why}")`);
    ok(v1.detail && v1.detail.includes('pending=1'), 'B1b the verdict carries the evidence (pending count) like #8724');
    // B2 — marker mismatch: another slot's session in the window is not this lock's fire.
    const other = row({ first_user: JSON.stringify({ prompt: 'You are THE FORGE on slot a.' }) });
    const v2 = sessionLive({ marker, epochSec: epoch, query: collector([other]) });
    ok(v2.live === false && v2.why === 'no-session', `B2 another slot's session reads QUIET no-session (got "${v2.why}")`);
    // B3 — window bounds: a session created before [epoch - early, epoch + cap] is out.
    const ancient = row({ time_created: now - 5 * 3600000 });
    ok(sessionLive({ marker, epochSec: epoch, query: collector([ancient]) }).why === 'no-session',
        'B3 a session outside the epoch window is never this lock\'s fire');
    // B4 — newest marker match decides and ENDS the search: the lock's fire is
    // the newest marker session in the window; an older one (however alive) is
    // not it. Both rows sit inside the window (created within ~4 min of each
    // other, epoch tied to the newer's creation); the newer is past patience
    // (QUIET idle), the older is mid-turn (would read LIVE if consulted).
    const older = row({ time_created: now - 34 * MIN, time_idle: null });
    const newerDead = row({ time_created: now - 30 * MIN, time_idle: now - 25 * MIN, time_updated: now - 25 * MIN, pending: 0 });
    const v4 = sessionLive({ marker, epochSec: epoch, query: collector([newerDead, older]) });
    ok(v4.live === false && v4.why === 'idle', `B4 the newest marker match decides — an older live session cannot keep the slot held past the newest fire's end (got "${v4.why}")`);
    // B5 — mid-turn and recent-activity reach LIVE through the collector too.
    ok(sessionLive({ marker, epochSec: epoch, query: collector([row({ time_idle: null })]) }).why === 'mid-turn', 'B5a a mid-turn session reads LIVE mid-turn');
    ok(sessionLive({ marker, epochSec: epoch, query: collector([row({ time_updated: now - 2 * MIN })]) }).why === 'recent-activity', 'B5b a just-active session reads LIVE recent-activity');
    // B6 — archived and idle rows read QUIET through the collector.
    ok(sessionLive({ marker, epochSec: epoch, query: collector([row({ time_archived: now })]) }).why === 'archived', 'B6a an archived session reads QUIET archived');
    ok(sessionLive({ marker, epochSec: epoch, query: collector([row({ time_idle: now - 25 * MIN, time_updated: now - 25 * MIN })]) }).why === 'idle',
        'B6b an idle, jobless session (past patience) reads QUIET idle');
    const v6c = sessionLive({ marker, epochSec: epoch, query: collector([row({ time_idle: now - 3 * MIN, time_updated: now - 3 * MIN })]) });
    ok(v6c.live === false && v6c.why === 'finished', `B6c a session that finished 3 min ago frees its lane (got "${v6c.why}")`);
    // B7 — fail-open: a throwing query (no store) reads QUIET, never blocks.
    const v7 = sessionLive({ marker, epochSec: epoch, query: () => { throw new Error('no sqlite3'); } });
    ok(v7.live === false && v7.why === 'no-store', `B7 a broken store reads QUIET no-store (got "${v7.why}")`);
    ok(sessionLive({ marker: '', epochSec: epoch }).live === false, 'B7b no marker is no witness');
    ok(sessionLive({ marker, epochSec: NaN }).live === false, 'B7c a non-numeric epoch is no witness');
    // B8 — the default patience/cap constants match the layers they mirror.
    ok(DEFAULT_ACTIVITY_CAP_MIN === 20 && DEFAULT_SESSION_CAP_MIN === 240,
        'B8 the defaults mirror slotlive\'s patience (#7903/#8724) and the lock cap (#11742)');
}

// ---- C. wiring pins (source-level) ------------------------------------------
section('C. wiring');
{
    for (const [name, src, lock, marker] of [
        ['forge.sh', foresh, 'fire-$SLOT.pid', 'THE FORGE on slot $SLOT.'],
        ['forge-qa.sh', forgeqa, 'fire-qa-$NODE.pid', 'QA MASTER on node $NODE.'],
    ]) {
        ok(src.includes('origin/main:scripts/lib/sessionlive.mjs'), `C1 ${name} materialises the lib from origin/main (keysync pattern)`);
        ok(src.includes('"$SLK" --marker') && src.includes('--epoch "$FPOCH"'), `C2 ${name} gates on the lib with the marker and the lock's epoch`);
        ok(src.includes(`awk '{print $2}' "$LOG_DIR/${lock}"`), `C3 ${name} reads the epoch from its own lock file (token 2)`);
        const iGate = src.indexOf('session lock —');
        const iLock = src.indexOf('fire lock —');
        // the actual fire invocation (the pgrep de-dup lines above the gates
        // also contain "opencode run"; only this shape is the fire itself)
        const iFire = src.indexOf('opencode run "${MODEL_ARGS');
        ok(iLock >= 0 && iLock < iGate && iGate < iFire, `C4 ${name} consults the session witness after the fire lock and before any fire`);
        ok(src.includes(marker) && src.includes(`--marker "${marker}"`), `C5 ${name} gates with this lane's own marker`);
        ok(src.includes('skipping (#12105)'), `C6 ${name} names the issue on the skip line`);
    }
    // C10 — a refused fire must not repoint the newest-log link: its stub would
    // hide the finished session's exit line from the warden (slot_exited).
    for (const [name, src] of [['forge.sh', foresh], ['forge-qa.sh', forgeqa]]) {
        const links = src.match(/^\s*ln -sf .*$/gm) || [];
        const iLink = src.indexOf('ln -sf "$LOG" "$LAST_LINK"');
        const lastSkip = src.lastIndexOf('    exit 0\n');
        ok(links.length === 1 && iLink > lastSkip && iLink < src.indexOf('opencode run "${MODEL_ARGS'),
            `C10 ${name} links the newest log once, after every skip gate and before the fire`);
    }
    // C7 — the lib is fail-open by construction: the gate only skips on LIVE*.
    ok(foresh.includes('== LIVE*') && forgeqa.includes('== LIVE*'), 'C7 both gates skip only on LIVE — any QUIET (broken lib, no store, dead session) proceeds exactly as before');
    // C8 — the fire-lock writes are untouched (the pid layer stays the first witness).
    ok((foresh.match(/fire lock <- pid/g) || []).length === 2 && (forgeqa.match(/fire lock <- pid/g) || []).length === 2,
        'C8 both launchers still write the pid lock at both launch points (#11742 unpinned)');
    // C9 — the CLI arg parser answers undefined for absent flags: a[i+1] on an
    // indexOf miss reads a[0] — a truthy string that silently became
    // db='--marker' (found live 2026-12-27: every fire read QUIET no-session).
    const lib = read('lib/sessionlive.mjs');
    ok(lib.includes('return i >= 0 ? a[i + 1] : undefined'),
        'C9 the CLI arg parser returns undefined for absent flags');
}

// ---- E. the kick path asks the session (#13036) ------------------------------
// The warden's kick path never consulted the store: gh_lane_live's exit-tail
// override (#3419's law) made `session exit=0` provable death outright. The
// tail is the CLIENT's death — `opencode run` exits 0 when the turn ends with
// a background command pending while the daemon session lives on (slot c ran
// three fires in one day, at least two LIVE SIMULTANEOUSLY, 2026-12-31).
// Behind the tail gh_lane_live now asks the session: the store witness
// (#12105) first, then the session's own end-stamp (sessiondone.mjs); only a
// store-quiet, unstamped exit=0 falls through to the #1782 comment record.
section('E. the kick path (#13036)');
{
    const warden = read('warden.sh');
    const lb = read('lib/lanebusy.mjs');
    // E1 — the warden materialises both session witnesses from origin/main
    // (keysync pattern — fresh even when a checkout lags).
    ok(warden.includes('SLKW="$LOG_DIR/sessionlive.mjs"') && warden.includes('SDN="$LOG_DIR/sessiondone.mjs"')
        && warden.includes('origin/main:scripts/lib/sessionlive.mjs') && warden.includes('origin/main:scripts/lib/sessiondone.mjs'),
        'E1 the warden materialises sessionlive.mjs + sessiondone.mjs from origin/main');
    // E2/E3 — gh_lane_live consults them behind the exit tail, in order.
    ok(warden.includes('if slot_exited "${2:-}"; then') && warden.includes('session_store_live "$1"; then'),
        'E2 gh_lane_live asks the store witness behind the exit tail — the tail is the CLIENT\'s death');
    ok(warden.includes('session_done "$1" "${2:-}" && return 1'),
        'E3 a provable finish (stamped, or nonzero exit) still outranks the record — kickable immediately (#3419)');
    // E4 — the store witness identity = the launcher's own: marker + lock epoch.
    ok(warden.includes('THE FORGE on slot $1.') && warden.includes('QA MASTER on node $1.')
        && warden.includes(`awk '{print $2}' "$LOG_DIR/fire-$1.pid"`) && warden.includes(`awk '{print $2}' "$LOG_DIR/fire-qa-$1.pid"`),
        'E4 the witness queries with each lane\'s own marker and the fire lock\'s epoch — the same identity the launchers gate on (#12105)');
    // E5 — the witness that answered rides in a global the skip logs interpolate.
    ok(warden.includes('GH_WHO=') && (warden.match(/\$\{GH_WHO:-/g) || []).length === 3,
        'E5 all three skip-kick log sites name the witness that answered (#8724\'s law — the log says what was seen)');
    // E6 — lanebusy carries the marker: a detached session's server is not an
    // orphan to stop (HOLD, not ZOMBIE).
    ok(warden.includes('--done-marker "$LOG_DIR/sessiondone-$4"') && lb.includes('death.done === false') && lb.includes('--done-marker'),
        'E6 lanebusy\'s zombie verdict takes the done-marker — a detached session\'s dev server is not an orphan (#13036)');
    // E7 — the launchers DELETE the marker at fire time, after the log link
    // and before any fire: a marker that exists belongs to the fire the lock
    // names, never to a later session.
    for (const [name, src, slot] of [['forge.sh', foresh, '$SLOT'], ['forge-qa.sh', forgeqa, '$NODE']]) {
        const iRm = src.indexOf(`rm -f "$LOG_DIR/sessiondone-${slot}"`);
        const iLink = src.indexOf('ln -sf "$LOG" "$LAST_LINK"');
        const iFire = src.indexOf('opencode run "${MODEL_ARGS');
        ok(iRm > iLink && iRm < iFire, `E7 ${name} deletes the done-marker after the log link and before any fire`);
    }
    // E8 — the stamp sites: every wrap tool stamps as it runs.
    ok(read('depth.mjs').includes('stampDone(lane)') && read('statepark.mjs').includes('stampDone(slot)')
        && (read('statewrap.mjs').match(/stampDone\(slot\)/g) || []).length === 2,
        'E8 the wrap tools stamp (depth once, statepark once, statewrap on both terminal paths)');
    // E9 — the cap paths stamp too: the decree is explicit, fail-open.
    ok(read('lib/capwatch.mjs').includes('sessiondone-${slot}') && forgeqa.includes('sessiondone-$NODE.tmp'),
        'E9 the cap paths stamp (capwatch + the QA watchdog) — fail-open, never blocking the cap');
    // E10 — the pure verdict: only the CLEAN, UNSTAMPED ending is held.
    ok(sessionDone({ exitStatus: 0, marker: true }).done && sessionDone({ exitStatus: 0, marker: true }).why === 'wrapped',
        'E10a exit=0 + stamp = DONE wrapped — a clean wrap is never taxed');
    ok(sessionDone({ exitStatus: 137, marker: false }).done && sessionDone({ exitStatus: 137 }).why === 'crash rc=137',
        'E10b a forced kill exits nonzero = DONE crash — recovery, never taxed (#3419)');
    ok(!sessionDone({ exitStatus: 0, marker: false }).done && sessionDone({ exitStatus: 0, marker: false }).why === 'detached',
        'E10c exit=0 with NO stamp = DETACHED — the #13036 shape: the client died, the session may live on');
    ok(!sessionDone({ exitStatus: null }).done && sessionDone({}).why === 'no exit line',
        'E10d no exit line is not provable death');
}

// ---- D. registration ----------------------------------------------------------
section('D. registration');
{
    const pkg = JSON.parse(read('../package.json'));
    ok(pkg.scripts.sessionlivecheck === 'node scripts/sessionlivecheck.mjs', 'D1 package.json carries the alias');
    ok(read('checks.mjs').includes("'sessionlivecheck'"), 'D2 checks.mjs CORE runs it (static + nightly)');
}

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) { for (const f of fails) console.log(`FAIL ${f}`); process.exit(1); }
