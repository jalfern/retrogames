#!/usr/bin/env node
// scripts/stashsweepcheck.mjs — proves scripts/lib/stash-sweep.mjs (#9525).
//
// The sweep is the visibility arm of the LANES.md stash rule: worktrees share
// one refs/stash, and a bare top-of-stack operation in any worktree can eat
// another lane's WIP (two losses 2026-12-20). This check proves the three
// load-bearing properties:
//
//   * read-only shape   — the sweep's source names no git stash verb other
//                         than `list` (no drop/pop/clear/apply/push), so it
//                         can never remove or apply an entry
//   * functional list   — in a throwaway repo with a backdated (10d) and a
//                         fresh entry, --json flags exactly the old one,
//                         extracts its `owner:` note, and a second run leaves
//                         the stack untouched (same entry count)
//   * the rule is filed — scripts/LANES.md carries the stash rule and cites
//                         #9525; package.json wires both aliases
//
// The fixture repo lives under /tmp/forge/stash-sweep-check-<pid>/ and is
// removed at the end (its stash stack is private to it — never this repo's).
//
// To prove this check can fail, break one load-bearing line of the sweeper
// (e.g. the default max-age 7 -> 999), rerun, and watch it go red; restore
// and rerun.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SWEEP = path.join(REPO, 'scripts', 'lib', 'stash-sweep.mjs');
const DAY = 24 * 60 * 60 * 1000;
const FIXTURE = path.join('/tmp/forge', `stash-sweep-check-${process.pid}`);

let failures = 0;
const ok = (cond, label) => {
  if (cond) { console.log(`  ok   ${label}`); } else { failures += 1; console.log(`  FAIL ${label}`); }
};

function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], ...opts });
}

// --- 1. read-only source shape ---------------------------------------------
const src = fs.readFileSync(SWEEP, 'utf8');
const forbidden = /\bstash\s+(drop|pop|clear|apply|push|create|store)\b/;
ok(!forbidden.test(src), 'sweeper source names no stash verb other than list');
ok(/['"]stash['"],\s*['"]list['"]/.test(src), 'sweeper runs the list verb');

// --- 2. functional list in a throwaway repo ---------------------------------
fs.mkdirSync(FIXTURE, { recursive: true });
try {
  git(['init', '-q'], { cwd: FIXTURE });
  git(['config', 'user.email', 'sweep@example.test'], { cwd: FIXTURE });
  git(['config', 'user.name', 'sweep-check'], { cwd: FIXTURE });
  fs.writeFileSync(path.join(FIXTURE, 'a.txt'), 'base\n');
  git(['add', 'a.txt'], { cwd: FIXTURE });
  git(['commit', '-qm', 'base'], { cwd: FIXTURE });

  // old entry: backdate the committer date 10 days, owner note in the message
  fs.appendFileSync(path.join(FIXTURE, 'a.txt'), 'old\n');
  git(['stash', 'push', '-m', 'slot x: 1111 wip owner: slot x'], {
    cwd: FIXTURE,
    env: { ...process.env, GIT_COMMITTER_DATE: new Date(Date.now() - 10 * DAY).toISOString() },
  });
  git(['checkout', '-q', '--', 'a.txt'], { cwd: FIXTURE });

  // fresh entry: no owner note, current date
  fs.appendFileSync(path.join(FIXTURE, 'a.txt'), 'new\n');
  git(['stash', 'push', '-m', 'lane-y wip'], { cwd: FIXTURE });

  const before = git(['stash', 'list'], { cwd: FIXTURE }).trim().split('\n').filter(Boolean).length;

  const run = spawnSync(process.execPath, [SWEEP, '--json', '--max-age-days', '7'], {
    cwd: FIXTURE, encoding: 'utf8',
  });
  ok(run.status === 0, '--json run exits 0');
  let doc = null;
  try { doc = JSON.parse(run.stdout); } catch { /* counted below */ }
  ok(doc !== null, '--json output parses');
  if (doc) {
    ok(doc.total === 2, `lists both entries (got ${doc.total})`);
    ok(doc.stale === 1, `flags exactly the 10d entry (got ${doc.stale})`);
    const old = doc.entries.find((e) => e.stale);
    ok(old?.owner === 'slot x', `extracts the owner note (got ${old?.owner ?? 'null'})`);
    ok(doc.entries.every((e) => e.ageDays >= 0), 'ages parse from committer dates');
  }

  const plain = spawnSync(process.execPath, [SWEEP], { cwd: FIXTURE, encoding: 'utf8' });
  ok(plain.status === 0 && /STALE/.test(plain.stdout) && /2 entries/.test(plain.stdout),
    'human run exits 0 and marks the stale entry');

  const after = git(['stash', 'list'], { cwd: FIXTURE }).trim().split('\n').filter(Boolean).length;
  ok(before === after && before === 2, `stack untouched by the sweep (${before} -> ${after})`);
} finally {
  fs.rmSync(FIXTURE, { recursive: true, force: true });
}

// --- 3. the rule is filed, the aliases are wired ----------------------------
const lanes = fs.readFileSync(path.join(REPO, 'scripts', 'LANES.md'), 'utf8');
ok(/git stash pop/.test(lanes) && lanes.includes('#9525'), 'LANES.md carries the stash rule citing #9525');
const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'));
ok(pkg.scripts?.stashsweep === 'node scripts/lib/stash-sweep.mjs', 'package.json wires stashsweep');
ok(pkg.scripts?.stashsweepcheck === 'node scripts/stashsweepcheck.mjs', 'package.json wires stashsweepcheck');

console.log(failures === 0 ? 'stashsweepcheck: all proofs pass' : `stashsweepcheck: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);