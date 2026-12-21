#!/usr/bin/env node
// scripts/lib/stash-sweep.mjs — the stale-entry lister for #9525.
//
// All worktrees of this repo share ONE refs/stash. A bare top-of-stack
// operation in any worktree can eat another lane's uncommitted work (two
// losses on 2026-12-20 — #9525). The prevention rule lives in LANES.md
// ("Parallel-lane rules"): checkpoint commit+push is the sanctioned way to
// carry dirt; a stash entry is only ever applied by an explicit ref whose
// message names the lane that made it.
//
// This script is the visibility arm: it LISTS the stack (age per entry,
// branch, owner note) and flags entries older than --max-age-days (default
// 7) as STALE so a human can hand them back to their owners. It is strictly
// read-only — the only git stash verb it runs is `list`. It never removes,
// applies, or touches an entry; dropping an entry is its owner's act, not
// the sweeper's. scripts/stashsweepcheck.mjs proves the read-only shape.
//
// Usage:
//   node scripts/lib/stash-sweep.mjs [--max-age-days N] [--json]
//
// Exit 0 always (a listing is not a gate). Any git failure prints one line
// and exits 0 — the sweep must never block a session.

import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const json = args.includes('--json');
const maxAgeIdx = args.indexOf('--max-age-days');
const maxAgeDays = maxAgeIdx >= 0 ? Number(args[maxAgeIdx + 1]) : 7;
const DAY = 24 * 60 * 60 * 1000;

function git(args_) {
  return execFileSync('git', args_, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}

// %gd = ref name (stash@{n}), %ci = committer date (ISO), %gs = subject.
// Unit separator keeps multi-word subjects intact.
let raw;
try {
  raw = git(['stash', 'list', '--format=%gd%x1f%ci%x1f%gs']);
} catch (err) {
  if (!json) console.log(`stash-sweep: could not read the stack (${String(err.message).split('\n')[0]}) — nothing listed`);
  process.exit(0);
}

const entries = raw.split('\n').filter((l) => l.trim() !== '').map((line) => {
  const [ref, date, subject = ''] = line.split('\x1f');
  const when = Date.parse(date);
  const ageDays = Number.isFinite(when) ? Math.floor((Date.now() - when) / DAY) : -1;
  // Subject shapes: "On <branch>: <msg>", "WIP on <branch>: <sha> <msg>",
  // "On (no branch): <msg>". Peel the prefix, keep the rest.
  const m = /^(?:WIP )?[Oo]n ([^:]+):\s*(?:[0-9a-f]{7,40}\s*)?(.*)$/.exec(subject);
  const branch = m ? m[1] : '';
  const msg = m ? m[2].trim() : subject.trim();
  // Owner hints lanes already write into messages: an "owner:" note (runs to
  // the next ; or — delimiter), a "RE-STASH by <lane>" token, or a bare
  // "<lane>/<issue>" prefix. Display truncates; the JSON keeps the message.
  const owner =
    /\bowner:\s*(.+?)(?:\s*[;—]|$)/i.exec(msg)?.[1].trim().slice(0, 48) ??
    /\bby\s+([A-Za-z0-9_-]+)\b/.exec(msg)?.[1] ??
    null;
  return { ref, ageDays, stale: ageDays >= maxAgeDays, branch, msg, owner };
});

const stale = entries.filter((e) => e.stale);

if (json) {
  console.log(JSON.stringify({ maxAgeDays, total: entries.length, stale: stale.length, entries }, null, 2));
  process.exit(0);
}

if (entries.length === 0) {
  console.log('stash-sweep: the stack is empty — nothing to hand back');
  process.exit(0);
}

console.log(`stash-sweep: ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}, ${stale.length} stale (≥${maxAgeDays}d) — read-only listing, #9525`);
for (const e of entries) {
  const bits = [
    e.ref.padEnd(10),
    `${e.ageDays < 0 ? '??' : e.ageDays}d`.padStart(4),
    e.branch ? `[${e.branch}]` : '[?]',
    e.owner ? `(owner: ${e.owner})` : '',
    e.stale ? 'STALE' : '',
  ].filter(Boolean).join(' ');
  console.log(`  ${bits}  ${e.msg.slice(0, 90)}`);
}
if (stale.length > 0) {
  console.log('  -> stale entries are handed back by their owners (LANES.md stash rule); the sweeper never removes one');
}
process.exit(0);