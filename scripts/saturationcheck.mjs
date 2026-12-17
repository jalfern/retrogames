#!/usr/bin/env node
// #8337 — proof that a squad that has stopped moving says so. The done-whens
// from the issue, one by one, against the REAL lib and the REAL binaries:
//
//   1. a fixture scores.jsonl with three flat passes gets `saturated` —
//      three recorded director passes in a row with no `NAMED: … — BETTER`
//      verdict on a named quality IS the rule (lib/saturation.mjs);
//   2. one with a BETTER in the third pass does NOT — and the flat run breaks;
//   3. the window law: window N = (record(N-1), record(N)] over the
//      history/pass-N/squad.json snapshots — a stamp exactly at a record
//      lands in that window (upper bound inclusive, lower exclusive); a stamp
//      after the last record is in flight, never counted;
//   4. CAN'T TELL is not BETTER — cant/same/worse sides, cantToJon and a
//      missing verdict record all leave the pass flat (the conservative read:
//      the rule fires when the store cannot PROVE the squad moved);
//   5. a silent pass (no verdicts at all) is flat and tagged `silent`, so the
//      digest tells "nothing moved" from "nothing was judged";
//   6. fewer than three recorded passes → never saturated;
//   7. the word is lib/critic.mjs's own `namedVerdictWord` — the same word the
//      NAMED marker prints (#8294) — proven behaviorally on both legs (pair
//      and route-changed absolute);
//   8. the surfaces: `director saturate` prints the line (fail-open: no store,
//      no line), the warden's pulse carries the token, `status` prints the
//      line, the `context` digest carries the state + the two laws when
//      saturated; `forge status` carries the marker — the CLI + pins prove the
//      pieces (the status line itself needs the live main checkout + gh, which
//      a CI fixture cannot carry — the squadcheck section-10 idiom);
//   9. the wiring is pinned where it lives: package.json/ci.yml/checks.mjs
//      carry saturationcheck, director.mjs carries the command + the three
//      displays, forge carries the marker.
//
// Node-only, no gh, no browser — the whole store is a tmpdir fixture.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MIN_FLAT_PASSES, namedWordFor, parseStamp, saturationLine, saturationState } from './lib/saturation.mjs';
import { namedVerdictWord } from './lib/critic.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); };

// ---------- fixture store ----------
const dir = mkdtempSync(join(tmpdir(), 'saturationcheck-'));

const T = {
    1: '2026-12-01T01:00:00Z',
    2: '2026-12-02T01:00:00Z',
    3: '2026-12-03T01:00:00Z',
};
// The scores.jsonl stamp shape: the time's colons become dashes and the
// milliseconds ride as a fourth group, so the stamp is filename-safe.
const stampOf = (iso) => {
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{3}))?Z$/.exec(iso);
    if (!m) throw new Error(`fixture: bad iso ${iso}`);
    return `${m[1]}T${m[2]}-${m[3]}-${m[4]}-${m[5] || '000'}Z`;
};

const SQUAD = {
    game: 'test-game', label: 'TEST GAME', dir: 'TestGame', goalIssue: null,
    replanHours: 4, lanes: ['c', 'd'], criticIssue: null, formed: true, dryRun: false,
    lastPass: null, passCount: 0, directing: null, shelfDryAt: null, lastSheet: null,
};

// makeStore(name, { passes: [{n, iso}] — a pass with no iso writes a snapshot
// without a record time, scores: [{stamp, head, target, pairVerdicts,
// absScores, routeChanged, cantToJon, record? (null = write no record), raw?
// (a literal malformed line)} ])
function makeStore(name, { passes = [], scores = [] } = {}) {
    const root = join(dir, name);
    mkdirSync(root, { recursive: true });
    const last = passes.length ? passes[passes.length - 1].iso : null;
    writeFileSync(join(root, 'squad.json'), `${JSON.stringify({ ...SQUAD, lastPass: last, passCount: passes.filter((p) => p.iso).length }, null, 2)}\n`);
    writeFileSync(join(root, 'issues.json'), `${JSON.stringify({ next: 9001, issues: [] })}\n`);
    for (const p of passes) {
        mkdirSync(join(root, 'history', `pass-${p.n}`), { recursive: true });
        const snap = p.iso ? { ...SQUAD, lastPass: p.iso, passCount: p.n } : { ...SQUAD };
        writeFileSync(join(root, 'history', `pass-${p.n}`, 'squad.json'), `${JSON.stringify(snap, null, 2)}\n`);
    }
    const lines = [];
    for (const s of scores) {
        if (s.raw != null) { lines.push(s.raw); continue; }
        lines.push(JSON.stringify({
            stamp: s.stamp, pr: null, head: s.head ?? null, verdict: s.verdict ?? 'REJECT',
            target: s.target ?? 'park', strictness: s.strictness ?? 'medium', run: null,
            lowWhy: null, barReject: null, routeChanged: s.routeChanged ?? false,
            cantToJon: s.cantToJon ?? false, calls: 1, secs: 1,
            promptTokens: 1, completionTokens: 1, machine: 'fixture', model: 'fixture',
        }));
        if (s.record !== null) {
            mkdirSync(join(root, 'verdicts', s.head ?? 'no-head'), { recursive: true });
            writeFileSync(join(root, 'verdicts', s.head ?? 'no-head', `verdict-${s.stamp}.json`),
                JSON.stringify({
                    stamp: s.stamp, verdict: s.verdict ?? 'REJECT', target: s.target ?? 'park',
                    strictness: s.strictness ?? 'medium', routeChanged: s.routeChanged ?? false,
                    cantToJon: s.cantToJon ?? false,
                    pairVerdicts: s.pairVerdicts ?? { park: { side: 'cant' } },
                    absScores: s.absScores ?? null,
                }));
        }
    }
    writeFileSync(join(root, 'scores.jsonl'), lines.length ? `${lines.join('\n')}\n` : '');
    return root;
}

const threePasses = [{ n: 1, iso: T[1] }, { n: 2, iso: T[2] }, { n: 3, iso: T[3] }];
const cant = (side, extra = {}) => ({ pairVerdicts: { park: { side } }, target: 'park', ...extra });

// The two done-when stores' rows — shared by the lib proofs and the CLI proofs.
const flat3Scores = [
    { stamp: stampOf('2026-12-01T00:30:00Z'), head: 'h1', ...cant('cant') },        // window 1: CAN'T TELL
    { stamp: stampOf('2026-12-02T00:30:00Z'), head: 'h2', ...cant('same'), target: 'board', pairVerdicts: { board: { side: 'same' } } }, // window 2: SAME
    // window 3: nothing judged — silent
];
const better3Scores = [
    ...flat3Scores,
    { stamp: stampOf('2026-12-03T00:30:00Z'), head: 'h3', ...cant('after') },       // window 3: BETTER
];

// ---------- 1 + 2: the done-whens ----------
const storeA = makeStore('flat3', { passes: threePasses, scores: flat3Scores });
const sA = saturationState({ root: storeA });
ok(sA.saturated === true, 'done-when 1: three flat passes → saturated');
ok(sA.flatPasses === MIN_FLAT_PASSES && sA.passCount === 3, 'done-when 1: flatPasses 3/3 over 3 recorded passes');
ok(sA.windows[2].silent === true && sA.windows[2].flat === true, 'done-when 1: the silent pass is flat');
ok(sA.lastMoved === null, 'done-when 1: never moved');
ok(saturationLine(sA) === 'SATURATED flat 3/3 passes 3 — never moved', 'saturationLine shape (saturated)');

const storeB = makeStore('better3', { passes: threePasses, scores: better3Scores });
const sB = saturationState({ root: storeB });
ok(sB.saturated === false, 'done-when 2: a BETTER in the third pass is not saturated');
ok(sB.windows[2].better === 1 && sB.windows[2].flat === false, 'done-when 2: window 3 earned the BETTER');
ok(sB.flatPasses === 0, 'done-when 2: the flat run is broken');
ok(sB.lastMoved && sB.lastMoved.target === 'park' && sB.lastMoved.iso === '2026-12-03T00:30:00Z', 'done-when 2: lastMoved names the quality and the when');

// ---------- 3: the window law ----------
// window N = (record(N-1), record(N)]: a stamp exactly at a record lands in
// THAT window (upper bound inclusive), and the previous window's boundary stamp
// is NOT in it (lower bound exclusive).
const storeC = makeStore('bounds', {
    passes: threePasses,
    scores: [
        { stamp: stampOf(T[1]), head: 'x1', ...cant('cant') },                    // exactly record(1) → window 1
        { stamp: stampOf('2026-12-01T12:00:00Z'), head: 'x2', ...cant('cant') },  // window 2 interior
        { stamp: stampOf(T[2]), head: 'x3', ...cant('cant') },                    // exactly record(2) → window 2
        { stamp: stampOf('2026-12-02T12:00:00Z'), head: 'x4', ...cant('cant') },  // window 3 interior
        { stamp: stampOf('2026-12-03T02:00:00Z'), head: 'x5', ...cant('after') }, // after the last record → in flight
    ],
});
const sC = saturationState({ root: storeC });
ok(sC.windows[0].judged === 1 && sC.windows[0].fromISO === null, 'boundary: window 1 has no floor and takes the record(1) stamp');
ok(sC.windows[1].judged === 2, 'boundary: (record(1), record(2)] — record(1) is NOT in window 2; its interior and record(2) are');
ok(sC.windows[2].judged === 1, 'boundary: the window-3 interior stamp lands in window 3');
ok(sC.unassigned === 1 && sC.unassignedBetter === 1, 'boundary: a stamp after the last record is in flight, never counted');

// ---------- 4: CAN'T TELL is not BETTER ----------
const storeD = makeStore('cant', {
    passes: threePasses,
    scores: [
        { stamp: stampOf('2026-12-01T00:30:00Z'), head: 'c1', ...cant('cant', { cantToJon: true }) }, // window 1
        { stamp: stampOf('2026-12-01T12:00:00Z'), head: 'c2', ...cant('same') },                      // window 2
        { stamp: stampOf('2026-12-02T12:00:00Z'), head: 'c3', ...cant('before') },                    // window 3: WORSE
    ],
});
const sD = saturationState({ root: storeD });
ok(sD.saturated === true, "CAN'T TELL / SAME / WORSE never earn BETTER — three such passes are saturated");
ok(sD.windows[0].words["CAN'T TELL"] === 1, 'the words tally per window — CAN\'T TELL (cantToJon included)');
ok(sD.windows[1].words.SAME === 1 && sD.windows[2].words.WORSE === 1, 'the words tally per window — SAME and WORSE are not BETTER');

// ---------- 5: silent is tagged ----------
ok(sA.windows[0].silent === false && sA.windows[2].silent === true, 'silent: a window with no verdicts is tagged, a judged one is not');

// ---------- 6: fewer than three passes ----------
const storeE = makeStore('two', {
    passes: [{ n: 1, iso: T[1] }, { n: 2, iso: T[2] }],
    scores: [{ stamp: stampOf('2026-12-01T12:00:00Z'), head: 'e1', ...cant('cant') }],
});
const sE = saturationState({ root: storeE });
ok(sE.saturated === false && sE.flatPasses === 2 && sE.passCount === 2, 'fewer than three recorded passes → never saturated');
const storeE0 = makeStore('zero', { passes: [], scores: [] });
const sE0 = saturationState({ root: storeE0 });
ok(sE0.saturated === false && sE0.passCount === 0, 'no passes at all → never saturated');

// ---------- 7: the word is critic.mjs's own ----------
const recInputs = { pairVerdicts: { park: { side: 'after' } }, absScores: null, target: 'park', routeChanged: false };
ok(namedWordFor({ stamp: '2026-12-03T00-30-00-000Z', head: 'h3' }, storeB).word === namedVerdictWord(recInputs),
    'the word equals namedVerdictWord on the pair leg — the NAMED marker\'s own word (#8294)');
const storeR = makeStore('route', {
    passes: threePasses,
    scores: [{
        stamp: stampOf('2026-12-01T12:00:00Z'), head: 'r1', target: 'park', routeChanged: true, verdict: 'PASS',
        pairVerdicts: {}, absScores: { before: { park: 2 }, after: { park: 4 } },
    }],
});
const rWord = namedWordFor({ stamp: '2026-12-01T12-00-00-000Z', head: 'r1' }, storeR);
ok(rWord.source === 'record' && rWord.word === 'BETTER'
    && rWord.word === namedVerdictWord({ pairVerdicts: {}, absScores: { before: { park: 2 }, after: { park: 4 } }, target: 'park', routeChanged: true }),
    'the route-changed absolute leg reads its scores — BETTER on a route-changed pair');
ok(parseStamp('2026-12-16T05-51-46-795Z') === Date.parse('2026-12-16T05:51:46.795Z') && Number.isNaN(parseStamp('nope')),
    'parseStamp reads the dash-shaped store stamp and rejects junk');

// ---------- 8: the surfaces ----------
// `--store` is the PARENT of the store — storeRoot appends the slug — so the
// CLI fixtures live at <parent>/test-game.
const cli = (args) => spawnSync(process.execPath, [join(ROOT, 'scripts', 'director.mjs'), ...args], { encoding: 'utf8', timeout: 30000 });
const cliA = makeStore(join('cli-a', 'test-game'), { passes: threePasses, scores: flat3Scores });
const cliB = makeStore(join('cli-b', 'test-game'), { passes: threePasses, scores: better3Scores });
const cliAparent = join(dir, 'cli-a');
const rA = cli(['saturate', '--game', 'test-game', '--store', cliAparent]);
ok(rA.status === 0 && rA.stdout.trim() === 'SATURATED flat 3/3 passes 3 — never moved', 'director saturate prints the state line (fixture store)');
const rB = cli(['saturate', '--game', 'test-game', '--store', join(dir, 'cli-b')]);
ok(rB.status === 0 && rB.stdout.includes('not-saturated'), 'director saturate: a moving squad reads not-saturated');
const rNone = cli(['saturate', '--game', 'no-such-game', '--store', join(dir, 'no-store')]);
ok(rNone.status === 0 && rNone.stdout.trim() === '', 'director saturate fail-open: no store → no line, exit 0');
const rPulse = cli(['pulse', '--game', 'test-game', '--store', cliAparent, '--issues']);
ok(rPulse.status === 0 && rPulse.stdout.includes('saturation=SATURATED flat 3/3'), 'the warden\'s pulse line carries the saturation token');
const rStatus = cli(['status', '--game', 'test-game', '--store', cliAparent, '--issues']);
ok(rStatus.status === 0 && rStatus.stdout.includes('saturation=SATURATED flat 3/3 passes 3 — never moved'), 'status prints the saturation line');
const rCtx = cli(['context', '--game', 'test-game', '--store', cliAparent, '--issues']);
ok(rCtx.status === 0 && rCtx.stdout.includes('== SATURATION =='), 'context gains the == SATURATION == digest');
ok(rCtx.stdout.includes('LAW 1') && rCtx.stdout.includes('LAW 2'), 'the digest carries the two laws when saturated');
ok(rCtx.stdout.includes('silent') && rCtx.stdout.includes('no quality has ever earned a BETTER'), 'the digest tells silent from judged and never-moved');
const rCtxB = cli(['context', '--game', 'test-game', '--store', join(dir, 'cli-b'), '--issues']);
ok(rCtxB.stdout.includes('== SATURATION ==') && !rCtxB.stdout.includes('LAW 1'), 'a not-saturated digest states the state and no laws');

// ---------- 9: store anomalies + wiring pins ----------
const storeG = makeStore('anomalies', {
    passes: [...threePasses, { n: 4 }], // pass-4 snapshot without a record time
    scores: [
        { stamp: stampOf('2026-12-01T12:00:00Z'), head: 'g1', ...cant('cant') },  // window 2, record present
        { stamp: stampOf('2026-12-02T12:00:00Z'), head: 'g2', record: null, ...cant('cant') }, // window 3, NO record
        { raw: '{oops not json' },                                                 // malformed line
        { stamp: 'not-a-stamp', head: 'g3', ...cant('cant') },                    // orphan stamp
    ],
});
const sG = saturationState({ root: storeG });
ok(sG.passCount === 3 && sG.skippedSnapshots.includes(4), 'a snapshot without a record time is skipped, not guessed');
ok(sG.noRecord === 1 && sG.malformed === 1 && sG.orphaned === 1, 'missing record / malformed line / orphan stamp are counted');
ok(sG.windows[2].words["CAN'T TELL"] === 1 && sG.windows[2].flat === true, 'the row without a record reads CAN\'T TELL in its window — flat, the conservative direction');

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
ok(pkg.scripts && pkg.scripts.saturationcheck === 'node scripts/saturationcheck.mjs', 'package.json carries the saturationcheck alias');
ok(readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8').includes('npm run saturationcheck'), 'ci.yml runs saturationcheck');
ok(readFileSync(join(ROOT, 'scripts', 'checks.mjs'), 'utf8').includes("'saturationcheck'"), 'checks.mjs carries saturationcheck in the static gate');
const dirSrc = readFileSync(join(ROOT, 'scripts', 'director.mjs'), 'utf8');
ok(dirSrc.includes("case 'saturate'") && dirSrc.includes('saturation=') && dirSrc.includes('== SATURATION =='),
    'director wires the saturate command + pulse/status/context');
const forgeSrc = readFileSync(join(ROOT, 'scripts', 'forge'), 'utf8');
ok(forgeSrc.includes('saturate --game "$sq_game"') && forgeSrc.includes('sq_sat'),
    'forge status carries the saturation marker (fail-open)');
const satSrc = readFileSync(join(ROOT, 'scripts', 'lib', 'saturation.mjs'), 'utf8');
ok(satSrc.includes('namedVerdictWord') && satSrc.includes("./critic.mjs"), 'the word is lib/critic.mjs\'s namedVerdictWord — one definition');

rmSync(dir, { recursive: true, force: true });

// ---------- verdict ----------
if (fails.length) {
    console.error(`saturationcheck: ${fails.length} failure(s):`);
    for (const f of fails) console.error(`  ✗ ${f}`);
    process.exit(1);
}
console.log('saturationcheck: OK — #8337 done-whens proven: flat×3 → saturated, BETTER in the third → not, window boundaries, CAN\'T TELL ≠ BETTER, silent passes, <3 passes never saturate, the NAMED word is critic.mjs\'s own, the surfaces + wiring pinned');