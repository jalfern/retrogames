#!/usr/bin/env node
// scripts/lib/scratch-prune.mjs — the careful reclaimer for /tmp/forge (#8473).
//
// The M3 Studio's /tmp is a dumping ground: lanes keep scratch in their own
// folders and critic sheets pile up (33 GB measured 2026-12-17). This reclaims
// only provably dead things, one folder at a time, by explicit path — never a
// wildcard, never a glob, never outside the canonical root:
//
//   scratch/<lane>/<stamp>/   deleted only when ALL of:
//       * older than 3 days (newest mtime in the whole tree, dir entries too);
//       * no live session for that lane (pgrep on the lane's prompt pattern);
//       * nothing open inside it (lsof +D).
//   critic/sheets-* and critic/replay-*   keep the newest 20 and anything
//     younger than 3 days; older ones only when the judge's verdict is
//     confirmed in the squad store — the stamp appears in a squad's
//     scores.jsonl or a verdicts/<head>/verdict-<stamp>* file. Unconfirmed
//     old sheets are kept, and the run says so.
//
// Structural guarantees (the check in scripts/scratchprunecheck.mjs proves
// each one):
//   * only $ROOT/scratch/** and $ROOT/critic/{sheets,replay}* are ever scanned;
//     everything else under /tmp/forge is structurally out of reach;
//   * $ROOT must resolve to /tmp/forge itself or a real path under it — a
//     symlinked root is refused, and --root outside the tree is refused;
//   * symlinks are never followed and never deleted (logged as refused);
//   * *.plist files and known warden/state names are never touched;
//   * an unknown lane, a broken pgrep/lsof, or a missing store all fail safe:
//     keep, log why, carry on.
//
// Dry-run by default (prints WOULD DELETE); --apply actually deletes.
// Exit codes: 0 ok · 2 refused (root guard) · 1 unexpected error.
// The warden gates this daily (step 5d); --apply only when a human has
// touched /tmp/forge/scratch-prune-apply.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FORGE_ROOT = '/tmp/forge';
const AGE_DAYS = 3;
const AGE_MS = AGE_DAYS * 24 * 60 * 60 * 1000;
const KEEP_NEWEST = 20;
const WALK_CAP = 10000; // never walk deeper than this many entries per tree

// Names that are never deleted even if they somehow land in a scanned slot.
// (The scan structure already excludes them; this is belt and suspenders.)
const PROTECTED_RE = /\.plist$|^(warden|asleep\.json|chrome-smoke|testwindows|neverdry|target-|capwarn|capwatch|portreap|devstop|keysync|worktreepurge|squads1b|outcap|depth\.jsonl|scratch-prune|last[-.])/;

// Lane folder name -> pgrep pattern for the lane's session prompt. Slots are
// forge lanes (scripts/forge.sh), the rest are QA nodes (scripts/forge-qa.sh).
// `node mini\.` keeps the literal dot so mini never matches mini2.
const QA_NODES = new Set(['mini', 'mini2', 'mbp', 'studio', 'builder', 'gpu3090']);
function builtinLanePattern(lane) {
    if (/^[a-e]$/.test(lane)) return lane === 'a' ? 'THE FORGE( on slot a)?\\.' : `THE FORGE on slot ${lane}\\.`;
    if (QA_NODES.has(lane)) return `QA MASTER on node ${lane}\\.`;
    return null; // unknown lane -> fail safe: keep everything, say so
}

function parseArgs(argv) {
    const opts = { apply: false, root: FORGE_ROOT, verbose: false, lanePatterns: new Map() };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--apply') opts.apply = true;
        else if (a === '--verbose') opts.verbose = true;
        else if (a === '--root') opts.root = argv[++i];
        else if (a === '--lane-pattern') {
            const kv = argv[++i] ?? '';
            const eq = kv.indexOf('=');
            if (eq < 1) throw new Error(`--lane-pattern wants <lane>=<regex>, got "${kv}"`);
            opts.lanePatterns.set(kv.slice(0, eq), kv.slice(eq + 1));
        } else if (a === '--help' || a === '-h') {
            process.stdout.write('usage: scratch-prune.mjs [--apply] [--root <dir>] [--lane-pattern <lane>=<regex>] [--verbose]\n');
            process.exit(0);
        } else throw new Error(`unknown argument "${a}"`);
    }
    if (opts.root === undefined) throw new Error('--root needs a path');
    return opts;
}

// Resolve a path for scanning: it must be real (not a symlink) and live under
// the canonical /tmp/forge. Returns the resolved absolute path or null when
// refused (the caller prints the refusal and exits 2).
function resolveGuarded(p) {
    let st;
    try { st = fs.lstatSync(p); } catch { return { error: `path absent: ${p}` }; }
    if (st.isSymbolicLink()) return { error: `refused: ${p} is a symlink — the pruner never follows links out of /tmp/forge` };
    const real = fs.realpathSync(p);
    const forgeReal = fs.realpathSync(FORGE_ROOT);
    const ok = real === forgeReal || real.startsWith(forgeReal + path.sep);
    if (!ok) return { error: `refused: ${p} (resolves to ${real}) is not under ${FORGE_ROOT}` };
    return { path: real };
}

function forgeRootOk() {
    let st;
    try { st = fs.lstatSync(FORGE_ROOT); } catch { return { absent: true }; }
    if (st.isSymbolicLink()) return { error: `refused: ${FORGE_ROOT} is a symlink — the pruner never follows the root out` };
    const real = fs.realpathSync(FORGE_ROOT);
    if (real !== '/tmp/forge' && real !== '/private/tmp/forge') {
        return { error: `refused: ${FORGE_ROOT} resolves to ${real}, which is not a canonical forge root` };
    }
    return { path: real };
}

// Capped walk: total file bytes + newest mtime anywhere in the tree.
// Symlinks are counted, never followed.
function walk(p) {
    let bytes = 0;
    let newest = 0;
    let n = 0;
    const stack = [p];
    while (stack.length && n < WALK_CAP) {
        const dir = stack.pop();
        n++;
        let ents;
        try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
        for (const ent of ents) {
            if (n >= WALK_CAP) break;
            n++;
            const full = path.join(dir, ent.name);
            let st;
            try { st = fs.lstatSync(full); } catch { continue; }
            if (st.mtimeMs > newest) newest = st.mtimeMs;
            if (ent.isSymbolicLink()) continue; // never follow, never count bytes
            if (ent.isDirectory()) { stack.push(full); continue; }
            bytes += st.size;
        }
    }
    try {
        const self = fs.statSync(p);
        if (self.mtimeMs > newest) newest = self.mtimeMs;
    } catch { /* gone mid-walk; newest stays */ }
    return { bytes, newest };
}

// Liveness: does any process match the lane's prompt pattern?
// pgrep exit 1 = no match (dead). Anything else (error, timeout, missing
// binary) fails safe: assume alive, keep the folders.
function laneAlive(pattern) {
    try {
        execFileSync('pgrep', ['-f', pattern], { stdio: 'ignore', timeout: 5000 });
        return true;
    } catch (err) {
        if (err.status === 1) return false; // no match — lane is dead
        return true; // pgrep itself failed — fail safe
    }
}

// Does anything hold a file open under dir? NOTE: this machine's lsof exits 1
// for `+D` whether or not it finds anything (measured 2026-12-17), so the exit
// code is meaningless here — the output lines are the signal: header only =
// nothing open, header + entries = open. A missing/timing-out lsof fails safe.
function hasOpenFile(dir) {
    let r;
    try {
        r = spawnSync('lsof', ['+D', dir], { encoding: 'utf8', timeout: 15000 });
    } catch {
        return true; // fail safe
    }
    if (r.error || r.signal) return true; // lsof absent or killed — fail safe
    const lines = (r.stdout ?? '').split('\n').filter((l) => l.trim().length > 0);
    return lines.length > 1;
}

// Is the judge's verdict for this stamp confirmed in the squad store?
// scores.jsonl carries the stamp; verdicts/<head>/verdict-<stamp>* travel with it.
function verdictConfirmed(storeRoot, stamp) {
    if (!stamp) return false;
    let squads;
    try { squads = fs.readdirSync(storeRoot, { withFileTypes: true }); } catch { return false; }
    for (const sq of squads) {
        if (!sq.isDirectory()) continue;
        const scores = path.join(storeRoot, sq.name, 'scores.jsonl');
        try {
            if (fs.readFileSync(scores, 'utf8').includes(stamp)) return true;
        } catch { /* no scores.jsonl for this squad */ }
        const verdicts = path.join(storeRoot, sq.name, 'verdicts');
        let heads;
        try { heads = fs.readdirSync(verdicts, { withFileTypes: true }); } catch { continue; }
        for (const head of heads) {
            if (!head.isDirectory()) continue;
            let files;
            try { files = fs.readdirSync(path.join(verdicts, head.name)); } catch { continue; }
            if (files.some((f) => f.startsWith(`verdict-${stamp}`))) return true;
        }
    }
    return false;
}

function main() {
    const opts = parseArgs(process.argv.slice(2));
    const now = Date.now();

    const root = forgeRootOk();
    if (root.absent) {
        process.stdout.write(`scratch-prune: ${FORGE_ROOT} absent, nothing to do\n`);
        return 0;
    }
    if (root.error) { process.stderr.write(`${root.error}\n`); return 2; }

    const guarded = resolveGuarded(opts.root);
    if (guarded.error) { process.stderr.write(`${guarded.error}\n`); return 2; }
    const R = guarded.path;

    const scratchDir = path.join(R, 'scratch');
    const criticDir = path.join(R, 'critic');
    const storeRoot = process.env.FORGE_SQUAD_STORE || path.join(os.homedir(), 'Dev', 'forge-squads');

    let deleted = 0, bytes = 0, kept = 0, refused = 0;
    const mode = opts.apply ? 'apply' : 'dry';
    const say = (line) => process.stdout.write(`${line}\n`);
    const rm = (p, why) => {
        if (opts.apply) {
            fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 });
            say(`DELETED ${p}\t(${why})`);
        } else {
            say(`WOULD DELETE ${p}\t(${why})`);
        }
        deleted++;
    };

    // ---- scratch/<lane>/<stamp>/ ------------------------------------------
    let scratchSeen = 0;
    if (fs.existsSync(scratchDir) && fs.statSync(scratchDir).isDirectory()) {
        for (const laneEnt of fs.readdirSync(scratchDir, { withFileTypes: true })) {
            const lane = laneEnt.name;
            const lanePath = path.join(scratchDir, lane);
            if (laneEnt.isSymbolicLink()) {
                say(`REFUSED ${lanePath}\t(symlink lane dir — never followed)`);
                refused++;
                continue;
            }
            if (!laneEnt.isDirectory()) continue;
            const pattern = opts.lanePatterns.get(lane) ?? builtinLanePattern(lane);
            if (!pattern) {
                say(`KEEP ${lanePath}\t(unknown lane — no liveness pattern, fail safe)`);
                kept++;
                continue;
            }
            const alive = laneAlive(pattern);
            for (const sessEnt of fs.readdirSync(lanePath, { withFileTypes: true })) {
                const p = path.join(lanePath, sessEnt.name);
                if (PROTECTED_RE.test(sessEnt.name)) {
                    say(`REFUSED ${p}\t(protected name)`);
                    refused++;
                    continue;
                }
                if (sessEnt.isSymbolicLink()) {
                    say(`REFUSED ${p}\t(symlink — never followed, never deleted)`);
                    refused++;
                    continue;
                }
                if (!sessEnt.isDirectory()) continue; // stray files are not ours
                scratchSeen++;
                const { bytes: fb, newest } = walk(p);
                const ageDays = (now - newest) / 86400000;
                if (ageDays < AGE_DAYS) {
                    if (opts.verbose) say(`KEEP ${p}\t(recent, ${ageDays.toFixed(1)}d old)`);
                    kept++;
                } else if (alive) {
                    say(`KEEP ${p}\t(lane "${lane}" session still running)`);
                    kept++;
                } else if (hasOpenFile(p)) {
                    say(`KEEP ${p}\t(file open inside — lsof +D)`);
                    kept++;
                } else {
                    bytes += fb;
                    rm(p, `old idle scratch, ${ageDays.toFixed(1)}d, lane ${lane} dead, nothing open`);
                }
            }
        }
    }

    // ---- critic/{sheets,replay}-* ------------------------------------------
    let criticSeen = 0;
    if (fs.existsSync(criticDir) && fs.statSync(criticDir).isDirectory()) {
        const pool = [];
        for (const ent of fs.readdirSync(criticDir, { withFileTypes: true })) {
            if (!/^(sheets|replay)-/.test(ent.name)) continue; // everything else: structurally out
            const p = path.join(criticDir, ent.name);
            if (PROTECTED_RE.test(ent.name)) {
                say(`REFUSED ${p}\t(protected name)`);
                refused++;
                continue;
            }
            if (ent.isSymbolicLink()) {
                say(`REFUSED ${p}\t(symlink — never followed, never deleted)`);
                refused++;
                continue;
            }
            if (!ent.isDirectory() && !ent.isFile()) continue;
            pool.push({ p, name: ent.name, isDir: ent.isDirectory() });
        }
        // Newest first by name (the stamp is in the name); ties by mtime.
        pool.sort((a, b) => b.name.localeCompare(a.name));
        criticSeen = pool.length;
        for (let i = 0; i < pool.length; i++) {
            const { p, name, isDir } = pool[i];
            const { bytes: fb, newest } = isDir ? walk(p) : (() => {
                const st = fs.statSync(p);
                return { bytes: st.size, newest: st.mtimeMs };
            })();
            if (i < KEEP_NEWEST) {
                if (opts.verbose) say(`KEEP ${p}\t(newest ${KEEP_NEWEST})`);
                kept++;
                continue;
            }
            const ageDays = (now - newest) / 86400000;
            if (ageDays < AGE_DAYS) {
                say(`KEEP ${p}\t(critic sheet younger than ${AGE_DAYS} days)`);
                kept++;
                continue;
            }
            const stamp = name.replace(/^(sheets|replay)-/, '').replace(/\.[^.]+$/, '');
            if (!verdictConfirmed(storeRoot, stamp)) {
                say(`KEEP ${p}\t(old, but verdict for "${stamp}" not confirmed in ${storeRoot})`);
                kept++;
                continue;
            }
            bytes += fb;
            rm(p, `critic sheet ${ageDays.toFixed(1)}d old, verdict confirmed in store`);
        }
    }

    say(`scratch-prune: mode=${mode} scanned=${scratchSeen + criticSeen} deleted=${deleted} bytes=${bytes} kept=${kept} refused=${refused}`);
    return 0;
}

try {
    process.exit(main());
} catch (err) {
    process.stderr.write(`scratch-prune: error: ${err.message}\n`);
    process.exit(1);
}