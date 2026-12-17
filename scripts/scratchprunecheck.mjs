#!/usr/bin/env node
// scripts/scratchprunecheck.mjs — proves scripts/lib/scratch-prune.mjs (#8473).
//
// Builds a fake /tmp/forge tree under /tmp/forge/scratch-prune-check-<pid>/
// (inside the real root, so the pruner's guard accepts it) and runs the issue's
// check spec against it:
//
//   * an old, idle scratch folder            -> deleted (dry-run first, then --apply)
//   * an old folder with a file held open    -> kept (lsof +D sees the fd)
//   * a recent scratch folder                -> kept
//   * a symlink pointing outside /tmp/forge  -> refused, link and target untouched
//   * --root outside /tmp/forge (or a symlinked --root) -> refused, exit 2
//   * a lane whose session is still running  -> kept (pgrep liveness)
//   * an unknown lane                        -> kept, fail safe
//   * critic sheets: newest 20 kept, old ones only with a verdict confirmed
//     in the squad store (scores.jsonl stamp or verdicts/<head>/ file)
//
// Lane liveness is fed through --lane-pattern so the check never depends on
// what happens to be running on the machine. The patterns use the [X] trick
// (e.g. ZZ-NO-[S]UCH-LANE): the pruner's own command line carries the pattern
// text, and a character class does not match its own literal spelling — so
// pgrep can never match the pruner itself. (Real warden runs pass no
// --lane-pattern at all, so they cannot self-match either.)
//
// To prove this check can fail, break one load-bearing line of the pruner
// (e.g. AGE_DAYS = 3 -> 0), rerun, and watch it go red; restore and rerun.

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PRUNER = path.join(REPO, 'scripts', 'lib', 'scratch-prune.mjs');
const FORGE = '/tmp/forge';
const ROOT = path.join(FORGE, `scratch-prune-check-${process.pid}`);
const DAY = 24 * 60 * 60 * 1000;
const OLD = Date.now() - 10 * DAY;

let failures = 0;
function expect(cond, msg) {
    if (cond) process.stdout.write(`ok   ${msg}\n`);
    else { failures++; process.stdout.write(`FAIL ${msg}\n`); }
}

function age(p, when = OLD) {
    // Age every entry inside (the pruner's walk uses the newest mtime in the
    // whole tree), then the dir itself last — writing a file bumps the dir.
    try {
        for (const ent of fs.readdirSync(p, { withFileTypes: true })) {
            const full = path.join(p, ent.name);
            if (ent.isDirectory()) age(full, when);
            else fs.utimesSync(full, new Date(when), new Date(when));
        }
    } catch { /* best effort */ }
    fs.utimesSync(p, new Date(when), new Date(when));
}

function makeSheet(criticDir, name, when = OLD) {
    const p = path.join(criticDir, name);
    fs.mkdirSync(p, { recursive: true });
    fs.writeFileSync(path.join(p, 'frame.png'), 'x'.repeat(64));
    age(p, when); // dir after file: writing the file bumps the dir mtime
    return p;
}

function runPrune(args, env = {}) {
    try {
        const out = execFileSync('node', [PRUNER, ...args], {
            encoding: 'utf8',
            env: { ...process.env, ...env },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        return { code: 0, out };
    } catch (err) {
        return { code: err.status ?? 1, out: `${err.stdout ?? ''}${err.stderr ?? ''}` };
    }
}

const laneArgs = [];
const markerPattern = `FORGE-PRUNE-CHECK-[M]ARKER-${process.pid}`; // does not self-match
for (const lane of ['a', 'b', 'c']) {
    laneArgs.push('--lane-pattern', `${lane}=ZZ-NO-[S]UCH-LANE-${lane.toUpperCase()}-${process.pid}`);
}
laneArgs.push('--lane-pattern', `d=${markerPattern}`);

let marker = null;
let openFd = -1;
const decoy = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-prune-check-decoy-'));
const symlinks = [];

try {
    // ---- fixtures ----------------------------------------------------------
    fs.mkdirSync(path.join(ROOT, 'scratch'), { recursive: true });
    const criticDir = path.join(ROOT, 'critic');
    fs.mkdirSync(criticDir, { recursive: true });

    // scratch/a: old + idle + dead lane -> deleted
    const aDir = path.join(ROOT, 'scratch', 'a', '20190101-000000');
    fs.mkdirSync(aDir, { recursive: true });
    fs.writeFileSync(path.join(aDir, 'notes.txt'), 'old scratch');
    age(aDir);

    // scratch/b: old but a file is held open by THIS process -> kept
    const bDir = path.join(ROOT, 'scratch', 'b', '20190102-000000');
    fs.mkdirSync(bDir, { recursive: true });
    openFd = fs.openSync(path.join(bDir, 'open.bin'), 'w+');
    age(bDir);

    // scratch/c: recent -> kept
    const cDir = path.join(ROOT, 'scratch', 'c', '20990101-000000');
    fs.mkdirSync(cDir, { recursive: true });
    fs.writeFileSync(path.join(cDir, 'fresh.txt'), 'fresh');

    // scratch/d: old but the lane has a live session (marker process) -> kept
    const dDir = path.join(ROOT, 'scratch', 'd', '20190104-000000');
    fs.mkdirSync(dDir, { recursive: true });
    fs.writeFileSync(path.join(dDir, 'wip.txt'), 'wip');
    age(dDir);
    marker = spawn(process.execPath, ['-e', `setTimeout(() => {}, 45000) // FORGE-PRUNE-CHECK-MARKER-${process.pid}`], { stdio: 'ignore', detached: true });
    marker.unref();

    // scratch/g: unknown lane, no liveness pattern -> kept, fail safe
    const gDir = path.join(ROOT, 'scratch', 'g', '20190105-000000');
    fs.mkdirSync(gDir, { recursive: true });
    fs.writeFileSync(path.join(gDir, 'mystery.txt'), '?');
    age(gDir);

    // symlinks pointing outside /tmp/forge -> refused, never followed
    const eLink = path.join(ROOT, 'scratch', 'e', '20190106-000000');
    fs.mkdirSync(path.join(ROOT, 'scratch', 'e'), { recursive: true });
    fs.symlinkSync(decoy, eLink);
    symlinks.push(eLink);
    const fakeLane = path.join(ROOT, 'scratch', 'fakelane');
    fs.symlinkSync(decoy, fakeLane);
    symlinks.push(fakeLane);
    fs.writeFileSync(path.join(decoy, 'precious.txt'), 'do not touch');

    // critic sheets: the newest-20 pool is exactly this recent sheet plus the
    // 19 confirmed 202001xx ones (all kept); three more old sheets are
    // verdict-confirmed (deleted) and one is not (kept); one recent replay.
    const confirmed = ['20991231-000000']; // recent sheet occupies a pool slot
    for (let i = 4; i <= 22; i++) {
        const stamp = `202001${String(i).padStart(2, '0')}-000000`;
        confirmed.push(stamp);
        makeSheet(criticDir, `sheets-${stamp}`);
    }
    for (const stamp of ['20200101-000000', '20200102-000000']) {
        confirmed.push(stamp);
        makeSheet(criticDir, `sheets-${stamp}`);
    }
    confirmed.push('20190303-000000');
    makeSheet(criticDir, 'replay-20190303-000000'); // confirmed via scores.jsonl
    makeSheet(criticDir, 'sheets-20190202-000000'); // confirmed via verdicts/<head>/
    makeSheet(criticDir, 'sheets-20190101-999999-noVerdict'); // old, unconfirmed -> kept
    makeSheet(criticDir, 'sheets-20991231-000000', Date.now()); // recent -> kept

    // squad store: scores.jsonl stamps + one verdicts/<head>/ file
    const store = path.join(ROOT, 'store');
    fs.mkdirSync(path.join(store, 'sq1'), { recursive: true });
    fs.writeFileSync(
        path.join(store, 'sq1', 'scores.jsonl'),
        confirmed.map((s) => JSON.stringify({ stamp: s, score: 1 })).join('\n') + '\n',
    );
    const headDir = path.join(store, 'sq2', 'verdicts', 'head9');
    fs.mkdirSync(headDir, { recursive: true });
    fs.writeFileSync(path.join(headDir, 'verdict-20190202-000000.json'), '{}');

    const baseArgs = ['--root', ROOT, ...laneArgs];
    const env = { FORGE_SQUAD_STORE: store };

    // ---- run A: dry-run deletes nothing ------------------------------------
    const dry = runPrune(baseArgs, env);
    expect(dry.code === 0, 'dry run exits 0');
    expect(/^WOULD DELETE .*scratch\/a\//m.test(dry.out), 'dry run names the old idle scratch folder');
    expect(!/^DELETED /m.test(dry.out), 'dry run actually deletes nothing');
    expect(fs.existsSync(aDir), 'dry run leaves the old folder on disk');
    expect(/WOULD DELETE .*sheets-20200101/m.test(dry.out), 'dry run names old confirmed sheets');

    // ---- run B: --apply deletes exactly the provably dead set ---------------
    const run = runPrune([...baseArgs, '--apply'], env);
    expect(run.code === 0, 'apply run exits 0');
    const deletedLines = run.out.match(/^DELETED /gm) ?? [];
    expect(deletedLines.length === 5, `apply deletes exactly 5 things (got ${deletedLines.length})`);
    expect(/scratch-prune: mode=apply .*deleted=5/.test(run.out), 'summary reports deleted=5');

    expect(!fs.existsSync(aDir), 'old idle scratch folder is gone');
    expect(fs.existsSync(bDir), 'old folder with an open file is kept');
    expect(/KEEP .*scratch\/b\/.*open/i.test(run.out), 'keep reason for the open folder is lsof');
    expect(fs.existsSync(cDir), 'recent scratch folder is kept');
    expect(fs.existsSync(dDir), 'folder of a lane with a live session is kept');
    expect(/KEEP .*scratch\/d\/.*session still running/i.test(run.out), 'keep reason for lane d is the live session');
    expect(fs.existsSync(gDir), 'unknown-lane folder is kept (fail safe)');
    expect(/KEEP .*scratch\/g\t\(unknown lane/.test(run.out), 'keep reason for lane g is unknown lane');

    // ---- symlinks: refused, link and target untouched -----------------------
    expect(/REFUSED .*scratch\/e\//.test(run.out), 'symlinked session folder is refused');
    expect(/REFUSED .*scratch\/fakelane/.test(run.out), 'symlinked lane dir is refused');
    expect(fs.lstatSync(eLink).isSymbolicLink(), 'the refused symlink still exists');
    expect(fs.readFileSync(path.join(decoy, 'precious.txt'), 'utf8') === 'do not touch', 'symlink target outside /tmp/forge is untouched');

    // ---- critic sheets -------------------------------------------------------
    expect(!fs.existsSync(path.join(criticDir, 'sheets-20200101-000000')), 'oldest confirmed sheet deleted');
    expect(!fs.existsSync(path.join(criticDir, 'sheets-20200102-000000')), 'second-oldest confirmed sheet deleted');
    expect(!fs.existsSync(path.join(criticDir, 'sheets-20190202-000000')), 'verdicts/<head> confirmation deletes its sheet');
    expect(!fs.existsSync(path.join(criticDir, 'replay-20190303-000000')), 'old confirmed replay sheet deleted');
    expect(fs.existsSync(path.join(criticDir, 'sheets-20991231-000000')), 'recent sheet kept (newest-20 pool + recency)');
    expect(fs.existsSync(path.join(criticDir, 'sheets-20200122-000000')), 'newest confirmed sheet kept (newest-20 pool)');
    expect(fs.existsSync(path.join(criticDir, 'sheets-20200104-000000')), '20th-pool sheet kept (newest-20 pool)');
    expect(fs.existsSync(path.join(criticDir, 'sheets-20190101-999999-noVerdict')), 'old sheet without a confirmed verdict is kept');
    expect(/KEEP .*sheets-20190101.*not confirmed/i.test(run.out), 'keep reason for unconfirmed sheet is the missing verdict');

    // ---- root guard: outside /tmp/forge or a symlink -> refused --------------
    const outside = runPrune(['--root', '/etc', ...laneArgs], env);
    expect(outside.code === 2 && /refused/i.test(outside.out), '--root outside /tmp/forge is refused with exit 2');
    const tmpRoot = runPrune(['--root', '/tmp', ...laneArgs], env);
    expect(tmpRoot.code === 2 && /refused/i.test(tmpRoot.out), '--root /tmp (sibling of /tmp/forge) is refused');
    const linkRoot = path.join(FORGE, `prune-check-link-${process.pid}`);
    fs.symlinkSync(os.tmpdir(), linkRoot);
    try {
        const symlinked = runPrune(['--root', linkRoot, ...laneArgs], env);
        expect(symlinked.code === 2 && /symlink/i.test(symlinked.out), 'a symlinked --root is refused, never followed');
    } finally {
        fs.rmSync(linkRoot, { force: true });
    }
} finally {
    // ---- cleanup: close, kill, unlink, then remove our own tree --------------
    try { fs.closeSync(openFd); } catch { /* already closed */ }
    if (marker) { try { process.kill(-marker.pid); } catch { /* gone */ } try { marker.kill(); } catch { /* gone */ } }
    for (const l of symlinks) { try { fs.unlinkSync(l); } catch { /* gone */ } }
    try { fs.rmSync(decoy, { recursive: true, force: true }); } catch { /* gone */ }
    try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { /* best effort */ }
}

if (failures) {
    process.stdout.write(`scratchprunecheck: ${failures} FAILURE(S)\n`);
    process.exit(1);
}
process.stdout.write('scratchprunecheck: all checks passed\n');