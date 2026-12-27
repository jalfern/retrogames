// #11742 — the fire lock: the launcher's own PID record, the liveness layer
// a pattern match cannot miss. Offline (verdicts + CLI against real local
// processes) and source-level wiring pins (claimcheck/lanelivecheck style).
//
//   npm run firelockcheck
//
// The bug (2026-12-27, QA-mini): fire A was alive — 24 min in, checkpointed
// 2 min ago — when the warden kicked fire B at 03:44:48Z. The pgrep pattern,
// the port witness, slotlive and the comment record ALL read dark at that
// tick, the kick log captured none of them, and the duplicate ran merge
// machinery inside the first fire's live worktree (#7487's collision shape).
// The fix: forge-qa.sh / forge.sh write `<pid> <epoch>` at fire time and
// every warden spawn site reads it first — a layer that names the session
// the launcher started, so no pattern-match window can miss it.
//
// Layer A drives the pure verdict (fireLockBusy) against the failure shapes:
// dead pid, REUSED pid (marker mismatch), stale lock, clock skew, malformed
// file. Layer B drives the CLI against REAL processes (a live marker-carrying
// process reads BUSY; the same pid after death reads FREE; a recycled pid
// belonging to something else reads FREE). Layer C pins the wiring: the lib
// is materialised from origin/main, every spawn site consults the lock
// (QA loop, kick_lane, never-dry, the three flagship chains), the launchers
// write it at BOTH launch points, and the kick decision now logs WHICH layer
// answered (the pgrep skip names itself; the kick line carries the trace).
// Layer D pins the CI registration.
// Mutant proof: drop the marker check in fireLockBusy -> A3/B4 red; drop the
// QA-loop lock call site -> C3 red; drop a launcher write -> C12/C14 red;
// silence the pgrep skip again -> C4 red; drop the trace off the kick line
// -> C5 red.

import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fireLockBusy, DEFAULT_FIRELOCK_CAP_SEC } from './lib/firelock.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');
const warden = read('warden.sh');
const foresh = read('forge.sh');
// forge-qa.sh is read through a repo-root-relative 'scripts/...' literal (the
// neverbudrycheck shape): that literal is what derivePins (#1387) scans, and
// forge-qa.sh carried NO pin before — a docs-only PR editing it ran no checks
// at all (#1299's hole). This check now pins it to its own scope. npm run
// always executes from the package root, so the literal resolves; a wrong CWD
// crashes the check red, never silently passes.
const forgeqa = readFileSync('scripts/forge-qa.sh', 'utf8');
const lockPath = join(here, 'lib', 'firelock.mjs');

let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`);

const cli = (file, marker, capSec) => {
    const args = [lockPath, '--file', file, '--marker', marker];
    if (capSec != null) args.push('--cap-sec', String(capSec));
    try { return execFileSync('node', args, { encoding: 'utf8', timeout: 10000 }).trim(); }
    catch (e) { return `CLI-DIED ${e.message.slice(0, 80)}`; }
};

// ---- A. verdicts (pure, offline) -------------------------------------------
section('A. fireLockBusy verdicts');
{
    const fresh = { pidAlive: true, markerMatch: true, ageSec: 120 };
    ok(fireLockBusy(fresh).busy === true, 'A1 a live, matching, fresh pid is BUSY — the double-fire this layer exists for');
    ok(fireLockBusy({ pidAlive: false, markerMatch: true, ageSec: 10 }).busy === false
        && fireLockBusy({ pidAlive: false, markerMatch: true, ageSec: 10 }).why === 'pid-dead',
        'A2 a dead pid is FREE — the lock never outlives its session (no reaper needed)');
    const mm = fireLockBusy({ pidAlive: true, markerMatch: false, ageSec: 10 });
    ok(mm.busy === false && mm.why === 'marker-mismatch',
        'A3 a REUSED pid is FREE — the recorded pid now belongs to another process (the marker check is what separates them)');
    const st = fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: DEFAULT_FIRELOCK_CAP_SEC + 1 });
    ok(st.busy === false && st.why === 'stale', 'A4 a lock older than the cap is FREE — the longest legitimate lane (mini/mini2, 120 min watchdog) never reaches it');
    ok(fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: DEFAULT_FIRELOCK_CAP_SEC }).busy === true, 'A4b the cap boundary is inclusive');
    ok(fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: -30 }).busy === true, 'A5a sub-minute negative age is clamped, not nonsense (the APFS skew slotlive clamps)');
    const skew = fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: -120 });
    ok(skew.busy === false && skew.why === 'clock-skew', 'A5b skew beyond a minute fails open');
    const un = fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: null });
    ok(un.busy === false && un.why === 'unreadable', 'A6 an unreadable epoch is FREE');
    ok(fireLockBusy(null).busy === false, 'A7 no signal at all is FREE — fail-open, slotlive\'s philosophy');
    ok(fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: 5 }, { capSec: 10 }).busy === true
        && fireLockBusy({ pidAlive: true, markerMatch: true, ageSec: 15 }, { capSec: 10 }).busy === false,
        'A8 a custom cap is honoured (the CLI --cap-sec rides the same verdict)');
}

// ---- B. the CLI against real processes --------------------------------------
section('B. CLI end-to-end');
const dir = mkdtempSync(join(tmpdir(), 'firelockcheck-'));
const spawned = [];
const cleanup = () => {
    for (const p of spawned) { try { process.kill(p, -1); } catch { /* gone */ } }
    rmSync(dir, { recursive: true, force: true });
};
process.on('exit', cleanup);
// A process whose command line carries the marker — the shape a real session
// has. /bin/sh exists on every CI runner and on macOS. The `sleep 0.1;`
// prefix is load-bearing: a single-command `sh -c` is exec-optimized into the
// command itself (argv becomes [sleep, 30] and the marker dies with the
// comment); a compound script keeps sh as the parent, so `ps -o command=`
// shows the full -c string — the marker included.
const spawnMarker = (marker) => {
    const child = spawn('/bin/sh', ['-c', `sleep 0.1; sleep 30 # ${marker}`], { detached: true, stdio: 'ignore' });
    child.unref();
    spawned.push(child.pid);
    return child.pid;
};
const writeLock = (file, pid, epochSec) => writeFileSync(file, `${pid} ${epochSec}\n`);
{
    const f = join(dir, 'fire-qa-mini.pid');
    const marker = 'QA MASTER on node mini.';
    // B1 — the live fire: BUSY, with the evidence riding the verdict (#8724).
    const pid = spawnMarker(marker);
    writeLock(f, pid, Math.floor(Date.now() / 1000));
    const busy = cli(f, marker);
    ok(busy.startsWith('BUSY') && busy.includes(`pid=${pid}`), `B1 a live marker-carrying pid reads BUSY (got "${busy}")`);
    // B2 — the same fire after death: FREE. The lock file stays; the reader
    // self-validates, so no reaper can fail to run.
    try { process.kill(pid); } catch { /* already gone */ }
    let dead = '';
    for (let i = 0; i < 40 && !dead.startsWith('FREE'); i++) {
        execFileSync('/bin/sh', ['-c', 'sleep 0.1']);
        dead = cli(f, marker);
    }
    ok(dead.startsWith('FREE'), `B2 the same lock after the session dies reads FREE (got "${dead}")`);
    // B3 — a recycled pid: alive, but NOT this lane's process -> FREE.
    const other = spawn('/bin/sh', ['-c', 'sleep 30 # an unrelated process'], { detached: true, stdio: 'ignore' });
    other.unref();
    spawned.push(other.pid);
    writeLock(f, other.pid, Math.floor(Date.now() / 1000));
    const reused = cli(f, marker);
    ok(reused.startsWith('FREE') && reused.includes('marker-mismatch'), `B3 a pid reused by another process reads FREE marker-mismatch (got "${reused}")`);
    try { process.kill(other.pid); } catch { /* gone */ }
    // B4 — stale: live matching pid, epoch beyond the cap.
    const old = spawnMarker(marker);
    writeLock(f, old, Math.floor(Date.now() / 1000) - (DEFAULT_FIRELOCK_CAP_SEC + 600));
    const stale = cli(f, marker);
    ok(stale.startsWith('FREE') && stale.includes('stale'), `B4 a lock past the cap reads FREE stale even with a live pid (got "${stale}")`);
    try { process.kill(old); } catch { /* gone */ }
    // B5 — malformed and missing: no witness, never a block.
    writeFileSync(f, 'not a lock file\n');
    ok(cli(f, marker).includes('malformed'), 'B5 a malformed lock reads FREE malformed');
    ok(cli(join(dir, 'no-such.pid'), marker).includes('no-lock'), 'B6 a missing lock reads FREE no-lock');
    // B7 — the custom cap reaches the verdict through the CLI.
    const fresh = spawnMarker(marker);
    writeLock(f, fresh, Math.floor(Date.now() / 1000) - 100);
    ok(cli(f, marker, 50).includes('stale'), 'B7 --cap-sec 50 turns a 100s-old live lock stale');
    try { process.kill(fresh); } catch { /* gone */ }
}

// ---- C. wiring pins (source-level, lanelivecheck C-style) -------------------
section('C. wiring');
{
    ok(warden.includes('origin/main:scripts/lib/firelock.mjs'), 'C1 the warden materialises the lib from origin/main (keysync pattern)');
    ok(warden.includes('fire_lock_busy() {'), 'C2 the helper exists');
    const i = (s, src) => src.indexOf(s);
    ok(i('fire_lock_busy() {', warden) < i('fire_lock_busy "$LOG_DIR/fire-qa-$node.pid"', warden), 'C2b the helper is defined before its first call site');
    // C3 — the QA loop (the reported double-fire site) consults the lock
    // BEFORE the pgrep pattern and the kick.
    ok(warden.includes('fire_lock_busy "$LOG_DIR/fire-qa-$node.pid" "QA MASTER on node $node."'), 'C3a the QA loop reads the lock with this node\'s marker');
    ok(i('fire_lock_busy "$LOG_DIR/fire-qa-$node.pid"', warden) < i('ACTIONS+=("qa-kicked', warden), 'C3b the QA-loop lock check precedes the kick');
    // C4 — the kick decision names the layer that answered: the silent pgrep
    // skip (the 2026-12-27 blind spot) logs, and the kick carries the trace.
    ok(warden.includes('pgrep names a live session'), 'C4a the pgrep skip logs itself — a silent continue was indistinguishable from a dead model server');
    ok(warden.includes('all layers dark:$QTRACE'), 'C4b the QA kick line carries every layer\'s answer');
    for (const t of ['lock=free', 'pgrep=miss', 'port=', 'slot=QUIET', 'gh=quiet']) {
        ok(warden.includes(t), `C4c the trace accumulates "${t}"`);
    }
    ok(warden.includes('session live beyond pgrep/port (#3419) — saw ${SLOT_LIVE_SEES'), 'C4d the QA slot_live skip carries its evidence like the forge path (#8724)');
    // C5 — every other spawn site reads the lock too.
    ok(warden.includes('fire_lock_busy "$LOG_DIR/fire-$s.pid" "THE FORGE on slot $s."'), 'C5a kick_lane (the one builder path, #5094 step 2) reads the lock');
    ok(warden.includes('fire_lock_busy "$LOG_DIR/fire-$nd_slot.pid" "THE FORGE on slot $nd_slot."'), 'C5b never-dry reads the lock');
    for (const node of ['studio', 'mini', 'mini2']) {
        ok(warden.includes(`fire_lock_busy "$LOG_DIR/fire-qa-${node}.pid" "QA MASTER on node ${node}."`), `C5c the ${node} flagship chain reads the lock`);
    }
}
{
    // C6 — the launchers write the lock at BOTH launch points and gate on it
    // (the gate that missed at 03:44:50Z is forge-qa.sh's own).
    ok(forgeqa.includes('fire-qa-$NODE.pid') && forgeqa.includes('QA MASTER on node $NODE.'), 'C6a forge-qa.sh gates on the lock with this node\'s marker');
    ok((forgeqa.match(/fire lock <- pid/g) || []).length === 2, 'C6b forge-qa.sh writes the lock at both launch points (FG + BG)');
    ok(forgeqa.includes('printf \'%s %s\\n\' "$OC"') && forgeqa.includes('printf \'%s %s\\n\' "$BG"'), 'C6c the writes name the session pid (OC foreground / BG backgrounded)');
    ok(foresh.includes('fire-$SLOT.pid') && foresh.includes('THE FORGE on slot $SLOT.'), 'C6d forge.sh gates on the lock with this slot\'s marker');
    ok((foresh.match(/fire lock <- pid/g) || []).length === 2, 'C6e forge.sh writes the lock at both launch points (FG + BG)');
    // C7 — the marker IS a substring of every session this lane starts: the
    // prompt template and the critic-seat variant both open with it, so a
    // live fire always matches its own lock.
    ok(forgeqa.includes('PROMPT="You are THE QA MASTER on node $NODE.'), 'C7a the QA prompt carries the lock marker');
    ok(foresh.includes('PROMPT="You are THE FORGE on slot $SLOT.'), 'C7b the forge prompt carries the lock marker');
    ok(foresh.includes('PROMPT="$PROMPT Slot notes') || foresh.includes('You are THE FORGE on slot $SLOT. Wearing the CRITIC SEAT'), 'C7c the critic-seat fire opens with the same marker (it locks too)');
}

// ---- D. registration ---------------------------------------------------------
section('D. registration');
{
    const pkg = JSON.parse(read('../package.json'));
    ok(pkg.scripts.firelockcheck === 'node scripts/firelockcheck.mjs', 'D1 package.json carries the alias');
    ok(read('checks.mjs').includes("'firelockcheck'"), 'D2 checks.mjs CORE runs it (static + nightly)');
}

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) { for (const f of fails) console.log(`FAIL ${f}`); process.exit(1); }
