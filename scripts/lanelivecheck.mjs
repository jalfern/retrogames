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
// with slotlive's provable-death override (a log ending `session exit=N`,
// written within the 45-min log cap, outranks the record — a finished lane is
// kickable immediately, never taxed).
//
// Layer A drives the pure verdict (laneLive) against the 2026-12-11 replay
// and the #1234/#3072 edge shapes. Layer B drives the CLI contract. Layer C
// pins the warden wiring: materialisation, the windowed fetch, fail-closed
// shapes, the exit override's token/cap agreement with slotlive.mjs, every
// kick path's call site IN SECTION ORDER, and the release-regex/window
// agreement across forge-claim.sh, qa-claim.sh and the lib (#3836's lesson:
// the readers must not drift — and the engine here is node's own regex, run
// for real in layer A, never a pinned string alone). Layer D pins the CI
// registration.
// Mutant proof: drop any gh_lane_live call site -> C5/C6 red; widen
// WINDOW_MIN -> A2/A3 red; drop the release lookahead in the lib -> A4 red;
// drop slot_exited from gh_lane_live -> C4 red; revert slot_exited's :A
// resolution -> E1 red (the link's own old mtime reads as an old log, #7273).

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
    ok(warden.includes('[[ -n "$GH_COMMENTS" ]] || return 0'), 'C3a a failed fetch fails CLOSED');
    ok(warden.includes('LIVE*|INCONCLUSIVE*|FAIL*) return 0'), 'C3b LIVE/INCONCLUSIVE/FAIL all read as alive');
    ok(warden.includes('slot_exited() {'), 'C4a the provable-death override exists');
    ok(warden.includes('slot_exited "${2:-}" && return 1'), 'C4b gh_lane_live honours it before consulting the record');
    ok(warden.includes('session exit=[0-9]'), 'C4c the override matches the launcher token');
    ok(slotlive.includes('session exit=') && slotlive.includes('DEFAULT_LOG_CAP_MIN = 45'), 'C4d slotlive owns the same token and a 45-min cap');
    ok(warden.includes('age <= 2700'), 'C4e the override\'s freshness cap is slotlive\'s 45 min (2700 s) — an old exit line is history');
    ok(warden.includes('gh_lane_live "$node" "$qa_log"'), 'C4f the QA loop passes its session log — provable death honoured there too');
    ok(warden.includes('gh_lane_live "$nd_slot" "$LOG_DIR/$(lane_get "$nd_slot" LOG)"'), 'C4g the never-dry call site passes its symlinked lane log too');
    ok(warden.includes('r="${f:A}"') && warden.includes('stat -f %m "$r"'), "C4h the override stats the RESOLVED target — the link's own mtime is the session start, not the last write (#7273)");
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

// ---- E. slot_exited follows the log symlink (functional, #7273) ---------------
section('E. slot_exited follows the log symlink');
{
    // The warden is pointed at SYMLINKS: forge.sh ln -sf's last[-forge-<slot>].log
    // and forge-qa.sh last-qa[-tag].log at session START, so the link's mtime is
    // the start, not the last write. BSD stat does not follow links: statting the
    // link path measures the SESSION's age, the 45-min cap never fires for a
    // >45-min session, its `session exit=N` death stays invisible, and #1782's
    // record holds the finished lane the full 90-min window (#7273 — 4 lanes × 3
    // passes on 2026-12-13, the largest idle leak measured). The fix resolves
    // ${f:A} before stat. This gate runs the REAL function out of warden.sh —
    // the one code path all three gh_lane_live call sites ride (C5a/b/c, C4f/g).
    // The warden is macOS-only (launchd, BSD stat); CI runs Linux. The shim
    // translates the ONE stat invocation to its GNU spelling — the path under
    // test (:A resolution + stat of the resolved target) is warden.sh's own.
    const m = warden.match(/slot_exited\(\) \{[\s\S]*?\n {4}\}/);
    ok(m !== null, 'E0 the function extracts from warden.sh verbatim');
    if (m) {
        const dir = mkdtempSync(join(tmpdir(), 'lanelivecheck-slotexit-'));
        const harness = join(dir, 'probe.zsh');
        writeFileSync(harness, [
            '#!/bin/zsh',
            'if [[ "$OSTYPE" == linux* ]]; then',
            '    stat() { if [[ "$1" == "-f" && "$2" == "%m" ]]; then command stat -c %Y "${@:3}"; else command stat "$@"; fi; }',
            'fi',
            m[0],
            'slot_exited "$1"',
            '',
        ].join('\n'));
        const run = (p) => {
            const r = spawnSync('zsh', [harness, p], { encoding: 'utf8' });
            if (r.error) { fails.push(`E-run zsh unavailable: ${r.error.message}`); return -1; }
            return r.status;
        };
        const stamp = (ms) => {
            const d = new Date(ms); const p = (n) => String(n).padStart(2, '0');
            return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}.${p(d.getSeconds())}`;
        };
        const now = Date.now();
        const target = join(dir, 'target.log');
        const link = join(dir, 'last-forge-zz.log');
        writeFileSync(target, '... checkpoint, PR in the merge loop\nsession exit=0\n');
        symlinkSync(target, link);
        // E1 — the launcher's shape: a fresh exit line on the target, the link's
        // OWN mtime aged to session start (2 h ago). Kickable. The buggy stat
        // reads the link, sees 2 h, and calls the death history.
        execFileSync('touch', ['-h', '-t', stamp(now - 2 * 3600e3), link]);
        ok(run(link) === 0, "E1 a fresh exit under an old link is kickable (0) — the cap reads the TARGET's mtime");
        // E2 — the cap still bites: an old target is history even under a fresh
        // link. Passes on the buggy code too; its job is to red when the cap
        // itself is dropped.
        writeFileSync(target, 'session exit=0\n');
        execFileSync('touch', ['-t', stamp(now - 46 * 60e3), target]);
        ok(run(link) === 1, 'E2 a 46-min-old exit line is history (1) — the cap survives the fix');
        // E3 — no exit token is no provable death, however fresh.
        writeFileSync(target, 'FORGE (zz): checkpoint\n');
        ok(run(link) === 1, 'E3 a log without the exit token is not provable death (1)');
        // E4 — the direct-path case (slotlive reads real paths): a plain file
        // with a fresh exit still fires; :A is the identity on it.
        writeFileSync(target, 'session exit=0\n');
        ok(run(target) === 0, 'E4 a plain (non-symlink) path with a fresh exit fires (0)');
    }
}

// ---- verdict ------------------------------------------------------------------
console.log(`\n${pass} passed, ${fails.length} failed`);
for (const f of fails) console.log(`  FAIL ${f}`);
process.exit(fails.length ? 1 : 0);