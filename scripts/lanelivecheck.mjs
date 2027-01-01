// #1782 — the warden double-launch guard: lane liveness from the GitHub
// comment record. Offline, no network, no gh — verdicts against fixture
// comment streams, wiring pinned at the source level (claimcheck's pattern).
//
//   npm run lanelivecheck
//
// The #1782 bug (consolidated double-launch class, folded duplicates #1955,
// #2045, #2758, #3110): every warden liveness witness is process-local —
// pgrep names the `opencode run` launch form, lanebusy descends from a live
// opencode process, slotlive reads warden-launch artifacts. A session started
// by another harness leaves none of them. 2026-12-11 every witness sat dark
// while the real slot-a session worked #6338 posting fresh `FORGE (a):`
// checkpoints, and the warden kicked a second driver onto the very issue its
// own lane held — because kick_lane's holder check only skipped when ANOTHER
// lane held the target, and no path consulted the one record that survives
// every launcher: the lane's own comments.
//
// The fix: lanelive.mjs applies the factory's OWN liveness rule (forge-claim
// holder(): any (QA|FORGE) <lane>: comment except the three releases, 90-min
// window) at lane level, and warden.sh consults it before every kick path,
// with the provable-death override (a log ending `session exit=N` at ANY age
// outranks the record — a finished lane is kickable immediately, never taxed;
// #7575 dropped the 45-min cap that let leftover-job comments lock an exited
// lane for hours).
//
// Layer A drives the pure verdict (laneLive) against the 2026-12-11 replay
// and the #1234/#3072 edge shapes. Layer B drives the CLI contract. Layer C
// pins the warden wiring: materialisation, the windowed fetch, fail-closed
// shapes, the exit override's token agreement with slotlive.mjs and its
// cap-free exit law (#7575), every kick path's call site IN SECTION ORDER,
// and the release-regex/window
// agreement across forge-claim.sh, qa-claim.sh and the lib (#3836's lesson:
// the readers must not drift — and the engine here is node's own regex, run
// for real in layer A, never a pinned string alone). Layer D pins the CI
// registration.
// Mutant proof: drop any gh_lane_live call site -> C5/C6 red; widen
// WINDOW_MIN -> A2/A3 red; drop the release lookahead in the lib -> A4 red;
// drop slot_exited from gh_lane_live -> C4 red; drop session_store_live or
// session_done from gh_lane_live -> C4b red here + E2/E3 red in
// sessionlivecheck + F8/F9 red here (#13036 — the tail is the CLIENT's death,
// the kick path must ask the session); re-add a 45-min age cap to
// slot_exited -> C4e + E2 + F8 red (#7575 — the cap that locked an exited
// lane behind leftover-job comments); gh_lane_live's dead-record `return 2`
// back to `return 0` -> C3a + F1 red (#7499 — the mislabel that turned a
// dead resolver into hours of "live" lanes).

import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { laneLive, WINDOW_MIN, PAGE_FULL } from './lib/lanelive.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const lib = join(here, 'lib', 'lanelive.mjs');
const read = (p) => readFileSync(join(here, p), 'utf8');
const warden = read('warden.sh');
const slotlive = read('lib/slotlive.mjs');

let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`);

// zsh-only `${f:A}` -> portable realpath, for the bash harness arms (the CI
// ubuntu runners have no zsh). Shared by sections E and F; the fail-on-miss
// guard keeps the shim honest if warden.sh moves the line.
const shimA = (body, tag) => {
    const out = body.replace(
        'r="${f:A}"',
        `r="$(python3 -c 'import os,sys;print(os.path.realpath(sys.argv[1]))' "$f")"`,
    );
    if (out.includes('${f:A}')) fails.push(`${tag} bash fallback found no \${f:A} line to shim — warden.sh moved; update the shim`);
    return out;
};
// touch -t stamp (YYYYMMDDhhmm.ss) from a ms timestamp — BSD and GNU agree
const stamp = (ms) => {
    const d = new Date(ms); const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}.${p(d.getSeconds())}`;
};

const NOW = Date.parse('2026-12-11T11:30:49Z'); // the tick that double-launched
const minAgo = (m) => new Date(NOW - m * 60000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const cmt = (body, min) => ({ body, created_at: minAgo(min) });

// ---- A. verdicts (pure, offline) -------------------------------------------
section('A. laneLive verdicts');

// A1 — the 2026-12-11 replay: the real slot-a session's checkpoints, the
// witness every process probe missed at tick 11:30:49.
const replay = [
    cmt('WARDEN: builder a idle, kicked a session', 1),
    cmt('FORGE (a): 0b7378b — checkpoint, PR #6341 in the merge loop', 15),
    cmt('FORGE (a): claimed 2026-12-11T10:05Z — plan: fix the lint gate', 60),
];
{
    const r = laneLive(replay, 'a', NOW);
    ok(r.verdict === 'LIVE' && r.min === 15, `A1 the 2026-12-11 replay is LIVE 15 (got ${r.verdict} ${r.min ?? ''})`);
}

// A2 — the #1234 window: a self-comment past 90 min expires, the kick resumes.
{
    const r = laneLive([cmt('FORGE (a): checkpoint', 95)], 'a', NOW);
    ok(r.verdict === 'STALE' && r.min === 95, `A2 a 95-min-old comment is STALE (got ${r.verdict})`);
}

// A3 — the boundary itself: <90 LIVE, >=90 STALE.
{
    ok(laneLive([cmt('FORGE (b): x', 89)], 'b', NOW).verdict === 'LIVE', 'A3a 89 min is LIVE');
    ok(laneLive([cmt('FORGE (b): x', 90)], 'b', NOW).verdict === 'STALE', 'A3b 90 min is STALE');
}

// A4 — bookkeeping that frees never extends (#1234, at lane level): all
// three releases are invisible to the witness.
{
    const rel = [
        cmt('FORGE (a): yielding to b', 5),
        cmt('FORGE (a): claim dead', 10),
        cmt('FORGE (a): waiting on Jon — taste call', 15),
    ];
    ok(laneLive(rel, 'a', NOW).verdict === 'NONE', 'A4 releases alone are NONE — bookkeeping never extends');
}

// A5 — lane separation: one lane's fresh comment says nothing about another.
{
    const mixed = [cmt('QA (studio): checkpoint — pass 3', 5), cmt('FORGE (a): checkpoint', 30)];
    ok(laneLive(mixed, 'a', NOW).verdict === 'LIVE', 'A5a lane a sees its own 30-min comment');
    ok(laneLive(mixed, 'studio', NOW).verdict === 'LIVE', 'A5b lane studio sees its own');
    ok(laneLive(mixed, 'mini', NOW).verdict === 'NONE', 'A5c lane mini sees neither');
}

// A6 — truncation fails CLOSED (#3836): a full page may hide the lane's
// comment behind the cut; INCONCLUSIVE reads as alive.
{
    const full = Array.from({ length: PAGE_FULL }, (_, i) => cmt(`WARDEN: pulse line ${i}`, i % 89));
    ok(laneLive(full, 'a', NOW).verdict === 'INCONCLUSIVE', 'A6 a full page without the lane is INCONCLUSIVE');
}

// A7 — an empty windowed page is conclusive NONE (nothing updated in 90 min).
ok(laneLive([], 'a', NOW).verdict === 'NONE', 'A7 an empty page is NONE');

// A8 — malformed input fails CLOSED, never open.
{
    ok(laneLive('not-an-array', 'a', NOW).verdict === 'FAIL', 'A8a a non-array is FAIL');
    ok(laneLive([], '', NOW).verdict === 'FAIL', 'A8b an empty lane id is FAIL');
    ok(laneLive([], '../etc/passwd', NOW).verdict === 'FAIL', 'A8c a hostile lane id is FAIL');
    ok(laneLive([{ body: 'FORGE (a): x', created_at: 'garbage' }], 'a', NOW).verdict === 'FAIL', 'A8d an unparseable created_at is FAIL');
}

// A9 — newest-first contract: the FIRST (newest) namespace comment decides.
{
    const two = [cmt('FORGE (b): ec760a3 — sim core live', 5), cmt('FORGE (b): earlier checkpoint', 50)];
    const r = laneLive(two, 'b', NOW);
    ok(r.verdict === 'LIVE' && r.min === 5, `A9 newest-first: LIVE 5 (got ${r.verdict} ${r.min ?? ''})`);
}

// A10 — near-miss prefixes never match: WARDEN bookkeeping, the pulse's own
// voice, and case variants stay invisible to the witness.
{
    const noise = [
        cmt('WARDEN: builder a idle, kicked a session', 2),
        cmt('FORGE PULSE: builders=2/4 queue=3', 4),
        cmt('forge (a): lowercase lane tag', 6),
        cmt('FORGE (ab): a different lane', 7),
    ];
    ok(laneLive(noise, 'a', NOW).verdict === 'NONE', 'A10 WARDEN/pulse/lowercase/neighbor lanes are NONE');
}

// ---- B. CLI contract --------------------------------------------------------
section('B. CLI contract');
{
    const run = (args, input) => execFileSync(process.execPath, [lib, ...args], { input, encoding: 'utf8' }).trim();
    const page = JSON.stringify(replay);
    ok(run(['--lane', 'a', '--now', String(NOW)], page) === 'LIVE 15', 'B1 --lane/--now print one line "LIVE 15"');
    ok(run(['--lane', 'zz', '--now', String(NOW)], page) === 'NONE', 'B2 a quiet lane prints NONE');
    ok(run(['--lane', 'a', '--now', String(NOW)], '').startsWith('FAIL'), 'B3 empty stdin is FAIL, not a crash');
    ok(run(['--lane', 'a', '--now', String(NOW)], 'garbage').startsWith('FAIL'), 'B4 unparseable stdin is FAIL');
}

// ---- C. warden wiring (source pins, claimcheck layer-B style) ---------------
section('C. warden wiring');
{
    ok(warden.includes('origin/main:scripts/lib/lanelive.mjs'), 'C1 the lib is materialised from origin/main (keysync pattern)');
    ok(warden.includes('issues/comments?per_page=100&sort=created&direction=desc&since='), 'C2 the fetch is the WINDOWED comment page (since=now-90m)');
    ok(warden.includes('[[ -n "$GH_COMMENTS" ]] || return 2'), 'C3a a failed fetch fails CLOSED — with its own verdict code, not a dead ringer for a live lane (#7499)');
    ok(/LIVE\*\|INCONCLUSIVE\*\|FAIL\*\)\s*\n\s*GH_WHO=[^\n]*\n\s*return 0/.test(warden), 'C3b LIVE/INCONCLUSIVE/FAIL all read as alive — and the record arm names itself in GH_WHO (#13036)');
    ok((warden.match(/lane record UNREADABLE/g) || []).length === 3, 'C3c all three #1782 log sites separate "record UNREADABLE" from "posted a fresh comment" — on 2026-12-14 a dead resolver masqueraded as hours of live lanes (#7499)');
    ok(warden.includes('local GHLRC=$?') && warden.includes('local NDRC=$?') && warden.includes('local QARC=$?'), 'C3d the three call sites read the verdict code, not just its truth (#7499)');
    ok(/gh_comments\(\) \{[\s\S]*?for try in 1 2[\s\S]*?\n {4}\}/.test(warden), 'C3e the windowed fetch retries once per tick before fail-closing (#7499)');
    ok(warden.includes('slot_exited() {'), 'C4a the provable-death override exists');
    ok(warden.includes('if slot_exited "${2:-}"; then') && warden.includes('session_store_live "$1"; then') && warden.includes('session_done "$1" "${2:-}" && return 1'),
        'C4b gh_lane_live honours the tail through the SESSION witnesses before consulting the record (#13036: store first, then the end-stamp)');
    ok(warden.includes('session exit=[0-9]'), 'C4c the override matches the launcher token');
    ok(slotlive.includes('session exit=') && slotlive.includes('DEFAULT_LOG_CAP_MIN = 45'), 'C4d slotlive keeps the same token and ITS OWN 45-min cap (its verdict, not the warden\'s)');
    ok(!warden.includes('age <= 2700'), 'C4e the override carries NO age cap — an exit tail at any age is DONE (#7575: the 45-min cap let leftover-job comments lock an exited lane for 2h20m)');
    ok(warden.includes('gh_lane_live "$node" "$qa_log"'), 'C4f the QA loop passes its session log — provable death honoured there too');
    ok(warden.includes('gh_lane_live "$nd_slot" "$LOG_DIR/$(lane_get "$nd_slot" LOG)"'), 'C4g the never-dry call site passes its symlinked lane log too');
    ok(warden.includes('r="${f:A}"') && !warden.includes('stat -f %m'), "C4h the override reads the RESOLVED target, not the link — and stats nothing (#7273's stat-on-link trap is gone with the cap)");
}
{
    // C5 — every kick path consults the witness. The record subsumes the
    // old same-slot self-held skip: a fresh namespace comment from THIS lane
    // is alive ANYWHERE (the #2797 holder check only fires when ANOTHER lane
    // holds the target — the HOLDER != "$s" hole the 2026-12-11 recurrence
    // fell through). Under #5094 step 2 every builder lane rides kick_lane,
    // so its call site covers a–d at once.
    for (const [needle, why] of [
        ['gh_lane_live "$s" "$slog"', 'C5a kick_lane — the one builder-lane path (#5094 step 2)'],
        ['gh_lane_live "$nd_slot"', 'C5b never-dry'],
        ['gh_lane_live "$node"', 'C5c the QA loop'],
        ['gh_lane_live studio "$LOG_DIR/last-qa-studio.log"', 'C5d the #878 flagship fallback'],
        ['gh_lane_live mini "$LOG_DIR/last-qa.log"', 'C5e the #1372 flagship fallback'],
        ['gh_lane_live mini2 "$LOG_DIR/last-qa-mini2.log"', 'C5f the mini2 flagship fallback'],
    ]) ok(warden.includes(needle), `${why} is wired`);
}
{
    // C6 — the witness runs BEFORE the kicks it guards (section order; the
    // markers are the body's section banners — the file header's step list
    // also contains "4b. IDLE"/"qa-kicked" strings, so pin the banners).
    const i = (s) => warden.indexOf(s);
    ok(i('gh_lane_live() {') < i('gh_lane_live "$s" "$slog"'), 'C6a the helper is defined before its first call');
    ok(i('# ---- 1g. LANE-LIVENESS WITNESS') < i('# ---- 4. BUILDER LANES'), 'C6b the witness block is defined before the builder section');
    ok(i('gh_lane_live "$s" "$slog"') < i('(( KICKS >= 3 ))'), 'C6c kick_lane: witness inside the guard chain, before the stalled counter');
    ok(i('# ---- 4b. IDLE') < i('gh_lane_live "$nd_slot"') && i('gh_lane_live "$nd_slot"') < i('# ---- 4c.'), 'C6d never-dry: witness inside section 4b, before its kickstart');
    ok(i('gh_lane_live "$node"') < i('ACTIONS+=("qa-kicked'), 'C6e the QA loop witness precedes qa-kicked');
}
{
    // C7 — cross-reader consistency (#3836's lesson): the release triple and
    // the 90-min window are forge-claim.sh holder()'s, verbatim, in all
    // readers. The lib's regex is exercised for real in layer A — these pins
    // catch DRIFT, not engine lies.
    const rel = '(?!yielding|claim dead|waiting on Jon)';
    ok(read('forge-claim.sh').includes(rel), 'C7a forge-claim.sh carries the release lookahead');
    ok(read('qa-claim.sh').includes(rel), 'C7b qa-claim.sh carries the release lookahead');
    ok(read('lib/lanelive.mjs').includes('yielding|claim dead|waiting on Jon'), 'C7c the lib carries the same triple');
    ok(WINDOW_MIN === 90 && warden.includes('"$HAGE" -lt 90'), 'C7d the window is 90 min in both the lib and the holder query');
}

// ---- D. registration ---------------------------------------------------------
section('D. registration');
{
    const pkg = JSON.parse(read('../package.json'));
    ok(pkg.scripts.lanelivecheck === 'node scripts/lanelivecheck.mjs', 'D1 package.json carries the alias');
    ok(read('checks.mjs').includes("'lanelivecheck'"), 'D2 checks.mjs CORE runs it (static + nightly)');
}

// ---- E. slot_exited follows the log symlink (functional, #7273/#7575) ---------
section('E. slot_exited follows the log symlink');
{
    // The warden is pointed at SYMLINKS: forge.sh ln -sf's last[-forge-<slot>].log
    // and forge-qa.sh last-qa[-tag].log at session START. Two lessons ride the
    // same link: #7273 — BSD stat does not follow links, so the old cap had to
    // resolve ${f:A} first or a >45-min session's provable death stayed
    // invisible (4 lanes × 3 passes on 2026-12-13, the largest idle leak
    // measured); #7575 — with the cap gone the link's RE-POINTING is the
    // proof: a newer session moves the link, so an exit tail on the resolved
    // target means "no newer launcher session" at ANY age. This gate runs the
    // REAL function out of warden.sh — the one code path all three
    // gh_lane_live call sites ride (C5a/b/c, C4f/g). The warden is
    // macOS-only (launchd); CI runs Linux. The shim translates zsh-only
    // `${f:A}` to a portable realpath for the bash arm — the path under test
    // (resolve, then read the target) is warden.sh's own.
    const m = warden.match(/slot_exited\(\) \{[\s\S]*?\n {4}\}/);
    ok(m !== null, 'E0 the function extracts from warden.sh verbatim');
    if (m) {
        const dir = mkdtempSync(join(tmpdir(), 'lanelivecheck-slotexit-'));
        // Interpreter: same fallback as section F — the CI ubuntu runners have NO
        // zsh, and spawnSync('zsh') answered ENOENT there for all four E-run tests
        // (nightly 49438084324, 2026-12-15). slot_exited's `${f:A}` is zsh-only,
        // so the bash harness rewrites that ONE line via the shared shimA
        // (python3 ships on both platforms); the behaviour contract under test —
        // resolve the link, read the TARGET (#7273) — is identical on both arms.
        // LANELIVE_FORCE_SHELL is a test hook to exercise the bash arm anywhere.
        let eshell = process.env.LANELIVE_FORCE_SHELL || '';
        if (!eshell) {
            eshell = 'zsh';
            try { execFileSync('zsh', ['-c', 'true'], { stdio: 'ignore' }); } catch { eshell = 'bash'; }
        }
        let body = m[0];
        if (eshell === 'bash') body = shimA(body, 'E-run');
        const harness = join(dir, `probe.${eshell}`);
        writeFileSync(harness, [
            `#!/bin/${eshell}`,
            body,
            'slot_exited "$1"',
            '',
        ].join('\n'));
        const run = (p) => {
            const r = spawnSync(eshell, [harness, p], { encoding: 'utf8' });
            if (r.error) { fails.push(`E-run ${eshell} unavailable: ${r.error.message}`); return -1; }
            return r.status;
        };
        const now = Date.now();
        const target = join(dir, 'target.log');
        const link = join(dir, 'last-forge-zz.log');
        writeFileSync(target, '... checkpoint, PR in the merge loop\nsession exit=0\n');
        symlinkSync(target, link);
        // E1 — the launcher's shape: an exit line on the target, the link's OWN
        // mtime aged to session start (2 h ago). Kickable — the read resolves
        // the link and tails the target, never the link's own metadata.
        execFileSync('touch', ['-h', '-t', stamp(now - 2 * 3600e3), link]);
        ok(run(link) === 0, "E1 a fresh exit under an old link is kickable (0) — the read rides the TARGET");
        // E2 — the cap's absence, proven: a 46-min-old exit is DONE at any age
        // (#7575). This test's job is to red when a cap comes back — the
        // source-level twin is C4e, the end-to-end twin is F8.
        writeFileSync(target, 'session exit=0\n');
        execFileSync('touch', ['-t', stamp(now - 46 * 60e3), target]);
        ok(run(link) === 0, 'E2 a 46-min-old exit line is DONE at any age (0) — no cap (#7575)');
        // E3 — no exit token is no provable death, however fresh.
        writeFileSync(target, 'FORGE (zz): checkpoint\n');
        ok(run(link) === 1, 'E3 a log without the exit token is not provable death (1)');
        // E4 — the direct-path case (slotlive reads real paths): a plain file
        // with an exit still fires; :A is the identity on it.
        writeFileSync(target, 'session exit=0\n');
        ok(run(target) === 0, 'E4 a plain (non-symlink) path with an exit fires (0) — :A is the identity on it');
    }
}

// ---- F. the record-unreadable contract (#7499) -------------------------------
section('F. gh_lane_live: dead record is rc 2, closed but named');
{
    // The 2026-12-14 outage: sfm5studio's system resolver died, every gh
    // fetch answered nothing, and gh_lane_live fail-closed with the SAME
    // verdict as a live lane — the warden log then claimed "posted a fresh
    // namespace comment" for hours about lanes that were merely unreadable.
    // The fix gives the dead record its own code (2 — still truthy at every
    // call site, so nothing but the three log lines changed behaviour). This
    // runs the REAL functions out of warden.sh with a stubbed fetch, the E
    // section's pattern: verdict engine is lanelive.mjs's own, for real.
    // Interpreter: zsh where it exists (the warden's production shell); the
    // CI ubuntu runners have NO zsh (lanecheck F11's first red run proved
    // it, 2026-12-14), so the harnesses fall back to bash — all four extracted
    // functions parse and behave identically there, with TWO shims: bash
    // has no `print`, so a last-argument printf stands in for the
    // `print -r -- "$GH_COMMENTS"` pipe inside gh_lane_live; and F8–F11's
    // real log paths reach slot_exited's `${f:A}`, so the shared shimA
    // resolves it (the F1–F7 cases ride a missing log path and return before
    // that line).
    const mLive = warden.match(/gh_lane_live\(\) \{[\s\S]*?\n {4}\}/);
    const mExit = warden.match(/slot_exited\(\) \{[\s\S]*?\n {4}\}/);
    const mStore = warden.match(/session_store_live\(\) \{[\s\S]*?\n {4}\}/);
    const mDone = warden.match(/session_done\(\) \{[\s\S]*?\n {4}\}/);
    ok(mLive !== null && mExit !== null, 'F0 both functions extract from warden.sh verbatim');
    ok(mStore !== null && mDone !== null, 'F0b the #13036 session witnesses extract from warden.sh verbatim');
    if (mLive && mExit && mStore && mDone) {
        // Same hook as section E — LANELIVE_FORCE_SHELL=bash exercises F8's
        // shimA path on a zsh host too (CI ubuntu has no zsh and lands here
        // naturally).
        let fshell = process.env.LANELIVE_FORCE_SHELL || '';
        if (!fshell) {
            fshell = 'zsh';
            try { execFileSync('zsh', ['-c', 'true'], { stdio: 'ignore' }); } catch { fshell = 'bash'; }
        }
        const dir = mkdtempSync(join(tmpdir(), 'lanelivecheck-rc-'));
        const harness = join(dir, `probe.${fshell}`);
        const exitBody = fshell === 'bash' ? shimA(mExit[0], 'F-run') : mExit[0];
        writeFileSync(harness, [
            `#!/bin/${fshell}`,
            `LANEL="${lib}"`,
            // #13036 environment for the two session witnesses: the store lib
            // is OFF in this layer (SLKW empty -> session_store_live returns 1,
            // no store opinion — sessionlivecheck's E section pins the real
            // wiring), the done-marker verdict runs the REAL lib against the
            // test dir's markers.
            `LOG_DIR="${dir}"`,
            'SLKW=""',
            `SDN="${join(here, 'lib', 'sessiondone.mjs')}"`,
            'GH_COMMENTS="$CASE"',
            'gh_comments() { :; }', // the fetch result rides in $CASE
            ...(fshell === 'bash' ? ['print() { printf "%s\\n" "${@: -1}"; }'] : []),
            exitBody,
            mStore[0],
            mDone[0],
            mLive[0],
            'gh_lane_live "$1" "$2"',
            'echo "rc=$?"',
            '',
        ].join('\n'));
        // F1–F5 ride a missing log path on purpose: slot_exited returns 1
        // (no provable death) and the record decides alone. F8–F11 pass REAL
        // logs — the #7575/#13036 shapes (their paths reach ${f:A}, resolved
        // by shimA on the bash fallback).
        const missing = join(dir, 'no-such-session.log');
        const run = (lane, cmt, log = missing) => {
            const r = spawnSync(fshell, [harness, lane, log],
                { encoding: 'utf8', env: { ...process.env, CASE: cmt } });
            return `${(r.stdout || '').trim()}${r.status === 0 ? '' : ` (${fshell} ${r.status}: ${(r.stderr || '').slice(0, 80)}`}`;
        };
        const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const freshA = JSON.stringify([{ body: 'FORGE (a): checkpoint abc123 — PR in the merge loop', created_at: iso(5 * 60000) }]);
        ok(run('a', '') === 'rc=2', 'F1 a dead fetch (empty record) is rc 2 — closed, and distinguishable from a live lane');
        ok(run('a', freshA) === 'rc=0', 'F2 a fresh FORGE (a) comment is rc 0 (LIVE — do not kick)');
        ok(run('a', '[]') === 'rc=1', 'F3 a conclusive empty window is rc 1 (quiet — kickable)');
        ok(run('a', 'garbage') === 'rc=0', 'F4 an unparseable record fails CLOSED (FAIL reads as alive, rc 0)');
        ok(run('b', freshA) === 'rc=1', 'F5 lane separation still holds under the new code (b sees no a-comment)');

        // F8 — the #7575 shape end-to-end, #13036-style: a WRAPPED lane whose
        // leftover background waiter kept posting. The log's tail carries
        // `session exit=0` written 60 min ago AND the session stamped its own
        // end (the wrap tools stamp it — LANES.md); a FRESH `FORGE (d):`
        // comment rides the record. The provable finish wins — rc 1, kickable,
        // the record never even consulted (#3419's law survives for every
        // ending but the detached one). Under the old 45-min cap this read
        // rc 0 and slot d sat locked for 2h20m on 2026-12-14.
        const dlog = join(dir, 'last-forge-d.log');
        writeFileSync(dlog, 'FORGE (d): working #7417\nsession exit=0\n');
        execFileSync('touch', ['-t', stamp(Date.now() - 60 * 60e3), dlog]);
        writeFileSync(join(dir, 'sessiondone-d'), `${Math.floor(Date.now() / 1000)} d\n`);
        const freshD = JSON.stringify([{ body: 'FORGE (d): leftover waiter posting', created_at: iso(10 * 60000) }]);
        ok(run('d', freshD, dlog) === 'rc=1', 'F8 a WRAPPED exited lane (exit tail + done-marker) is kickable (rc 1) — the provable finish outranks the record at any age (#7575/#3419)');

        // F9 — the #13036 shape: the client detached (exit=0) with NO stamp —
        // the session may live on waiting for a background notification. The
        // record decides: a fresh comment holds the lane (rc 0). This is the
        // 2026-12-31 triple-fire: every witness read the exit tail as
        // provable death and the slot re-fired onto a LIVE session.
        const clog = join(dir, 'last-forge-c.log');
        writeFileSync(clog, 'FORGE (c): checkpoint abc123\nsession exit=0\n');
        const freshC = JSON.stringify([{ body: 'FORGE (c): checkpoint def456 — working the ladder', created_at: iso(10 * 60000) }]);
        ok(run('c', freshC, clog) === 'rc=0', 'F9 a DETACHED lane (exit=0, no stamp) with a fresh comment is HELD (rc 0) — the tail is the client\'s death, not the session\'s (#13036)');
        // F10 — detached, nothing to read: the empty record fails CLOSED (rc
        // 2) — a phantom kick burns a lane (#3836's law), so hold.
        ok(run('c', '', clog) === 'rc=2', 'F10 a detached lane with no record fails closed (rc 2) — hold rather than phantom-kick (#13036)');
        // F11 — a forced kill exits nonzero: recovery, never taxed (#3419's
        // law, unchanged for every ending but the clean one).
        const klog = join(dir, 'last-forge-k.log');
        writeFileSync(klog, 'FORGE (k): working\nsession exit=137\n');
        ok(run('k', freshD, klog) === 'rc=1', 'F11 a crashed lane (exit=137) is kickable (rc 1) even over a fresh comment — #3419\'s law');

        // F6-F8 — the REAL gh_comments out of warden.sh, driven with a stubbed
        // gh and a stubbed sleep (the retry backoff is instant under test): the
        // fetch that died silently for hours on 2026-12-14 now retries once,
        // a flap recovers, and an always-dead fetch stays empty (fail-closed)
        // after exactly ONE retry. The stub counts its calls to a file — the
        // command substitution runs gh in a subshell, so only the fs sees it.
        const mFetch = warden.match(/gh_comments\(\) \{[\s\S]*?\n {4}\}/);
        ok(mFetch !== null, 'F6 gh_comments extracts from warden.sh verbatim');
        if (mFetch) {
            const cf = join(dir, 'calls');
            const runFetch = (behavior) => {
                const h = join(dir, `fetch.${fshell}`);
                writeFileSync(h, [
                    `#!/bin/${fshell}`,
                    'GH="test/repo"',
                    `CF="${cf}"`,
                    'rm -f "$CF"',
                    'sleep() { :; }', // the retry backoff is instant under test
                    `gh() { c=$(cat "$CF" 2>/dev/null || echo 0); c=$((c+1)); echo $c > "$CF"; ${behavior}; }`,
                    mFetch[0],
                    'GH_COMMENTS=""; GH_COMMENTS_TRIED=0',
                    'gh_comments',
                    'if [[ -n "$GH_COMMENTS" ]]; then echo "got:$GH_COMMENTS calls:$(cat $CF)"; else echo "empty:tried=$GH_COMMENTS_TRIED calls:$(cat $CF)"; fi',
                    '',
                ].join('\n'));
                const r = spawnSync(fshell, [h], { encoding: 'utf8', timeout: 30000 });
                return (r.stdout || '').trim();
            };
            ok(runFetch('echo "[]"; return 0') === 'got:[] calls:1', 'F7a a conclusive empty window (`[]`) is kept on the first call — never retried');
            ok(runFetch('if (( c == 1 )); then echo "gh: flap" >&2; return 1; fi; echo "[]"; return 0') === 'got:[] calls:2', 'F7b a first-attempt failure recovers on the one retry');
            ok(runFetch('echo "gh: could not resolve host" >&2; return 1') === 'empty:tried=1 calls:2', 'F7c an always-dead fetch stays empty (fail-closed) after exactly one retry — no hang, no phantom page');
        }
    }
}

// ---- verdict ------------------------------------------------------------------
console.log(`\n${pass} passed, ${fails.length} failed`);
for (const f of fails) console.log(`  FAIL ${f}`);
process.exit(fails.length ? 1 : 0);