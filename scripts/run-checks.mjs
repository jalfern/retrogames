#!/usr/bin/env node
// #601 step 2: the nightly full replay of scripts/checks.mjs — every lint,
// every check, mutants ON (PR `static` runs the same table scoped and
// mutant-free). Runs in series, keeps going past failures, exits 1 if any
// deterministic check died. `--smoke` replays the browser steps instead.
// #6271: the red-main fast path — `--only "a,b"` replays just those labels
// (nightly.yml's dispatch input routes a failed night's checks back through
// the static tier alone), `--plan` prints the resolved plan without running,
// `--selftest` asserts the table logic with node builtins only (the CI
// static job runs it pre-install, next to ciscope --selftest).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CORE, SCOPES } from './checks.mjs';
import { parseQuarantine, invalidQuarantine, isQuarantined } from './lib/quarantine.mjs';

const argv = process.argv.slice(2);
// #12130: `run-checks | head` closes our stdout mid-replay; the next write
// would throw EPIPE and kill the series, orphaning the spawned check — a
// --mutate leg then keeps mutating a worktree nobody is watching (.mutant-
// running). Swallow write errors so the parent lives to reap every child;
// the output just goes nowhere.
process.stdout.on('error', () => {});
process.stderr.on('error', () => {});
const smokeMode = argv.includes('--smoke');
const planMode = argv.includes('--plan');
const selftestMode = argv.includes('--selftest');
function flagValue(name) {
  const i = argv.indexOf(name);
  if (i >= 0) {
    const v = argv[i + 1] ?? '';
    return { present: true, value: v.startsWith('--') ? '' : v };
  }
  const eq = argv.find((a) => a.startsWith(`${name}=`));
  if (eq) return { present: true, value: eq.slice(name.length + 1) };
  return { present: false, value: null };
}
const onlyFlag = flagValue('--only');

// #12130: validate argv before anything dispatches. An unknown flag (a typo,
// or --help) used to fall through to the normal-mode loop at the bottom of
// this file — a mutants-ON replay that plants mutants in the caller's
// worktree and freezes it (#2047). Help prints usage and exits 0; anything
// unknown prints the offending flag and exits 2 without running a check.
const USAGE = `usage: node scripts/run-checks.mjs [flags]
  (no flag)     full nightly replay of scripts/checks.mjs, mutants ON — never pipe to head (#12130)
  --plan        print the resolved plan, run nothing (combine with --only "a,b")
  --selftest    assert the table logic, run nothing (the CI static job runs it pre-install)
  --smoke       replay the browser tier instead of the static tier
  --only "a,b"  replay just those static-tier labels (the red-main fast path, #6271)`;
const KNOWN_FLAGS = new Set(['--plan', '--selftest', '--smoke', '--only']);
function argvIssue(args) {
  if (args.some((a) => a === '--help' || a === '-h')) return { help: true };
  for (const a of args) {
    if (!a.startsWith('-')) continue; // --only's value is positional; only flags are checked
    const name = a.includes('=') ? a.slice(0, a.indexOf('=')) : a;
    if (!KNOWN_FLAGS.has(name)) return { unknown: a };
  }
  return null;
}
const argvBad = argvIssue(argv);
if (argvBad?.help) { console.log(USAGE); process.exit(0); }
if (argvBad) {
  console.error(`unknown flag "${argvBad.unknown}" — nothing ran; run-checks.mjs accepts --plan, --selftest, --smoke and --only "a,b" (a bare invocation is the mutants-ON nightly)`);
  console.error(USAGE);
  process.exit(2);
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const failed = [];
const quarantined = [];

// #2176: a red main must clear within 2 hours. While a red main is being
// fixed properly, at most the listed checks are skipped — each entry names
// the open issue that owns the fix, and the skip prints on the record.
let QUARANTINE = [];
try {
  const text = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'quarantine.json'), 'utf8');
  QUARANTINE = parseQuarantine(text);
  for (const bad of invalidQuarantine(text)) {
    console.log(`::warning::quarantine entry ${JSON.stringify(bad)} ignored — it names no open issue (#2176)`);
  }
} catch { /* no quarantine file = nothing skipped */ }

function run(label, args) {
  if (isQuarantined(label, QUARANTINE)) {
    const e = QUARANTINE.find((q) => label === q.label || label.startsWith(q.label + ' '));
    console.log(`::group::${label}`);
    console.log(`QUARANTINED ${label} — skipped (#2176): see #${e.issue}${e.reason ? ` — ${e.reason}` : ''}`);
    console.log('::endgroup::');
    quarantined.push(label);
    return;
  }
  process.stdout.write(`\n::group::${label}\n`);
  const r = spawnSync(npm, ['run', ...args], { stdio: 'inherit' });
  const code = r.status ?? 1;
  process.stdout.write(`::endgroup::${code === 0 ? '' : ` ${label} exit=${code}`}\n`);
  if (code !== 0) failed.push(label);
}

// #6271 — the static-tier table in execution order (lints first, then checks
// deduped by key, the `alias -- --mutate` form for mutant legs). Mirrors the
// normal-mode loops below exactly; the --selftest block pins its rows.
function buildTable() {
  const entries = [];
  const seen = new Set();
  for (const l of new Set([...CORE.lint, ...Object.values(SCOPES).flatMap((s) => s.lint)])) {
    entries.push({ label: l, args: [l] });
    seen.add(l);
  }
  for (const cs of [CORE.checks, ...Object.values(SCOPES).map((s) => s.checks)]) {
    for (const c of cs) {
      const [alias, mutate] = Array.isArray(c) ? c : [c, false];
      const args = mutate ? [alias, '--', '--mutate'] : [alias];
      const key = args.join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ label: key, args });
    }
  }
  return entries;
}

// The browser tier: rejected by --only (a targeted run is the static tier;
// a smoke failure needs a full nightly, dispatched without `only`).
function smokeSet() {
  const out = new Set(CORE.smoke);
  for (const sc of Object.values(SCOPES)) for (const s of sc.smoke) out.add(s);
  return out;
}

function parseOnly(value) {
  const out = [];
  for (const part of value.split(',')) {
    const l = part.trim();
    if (l && !out.includes(l)) out.push(l);
  }
  return out;
}

function resolveOnly(labels) {
  const table = buildTable();
  const wanted = new Set(labels);
  const smokes = smokeSet();
  const picked = table.filter((e) => wanted.has(e.label));
  const errors = [];
  for (const l of labels) {
    if (smokes.has(l)) {
      errors.push(`"${l}" is a browser smoke check — --only covers the static tier; dispatch a full nightly (no "only" input) to exercise it`);
    } else if (!picked.some((e) => e.label === l)) {
      errors.push(`unknown label "${l}" — not in the nightly static tier (the table is scripts/checks.mjs)`);
    }
  }
  return { picked, errors };
}

function printPlan(entries, title) {
  console.log(`${title}: ${entries.length} check(s), in nightly order`);
  for (const e of entries) console.log(`  ${e.label}  ->  npm run ${e.args.join(' ')}`);
}

// #6271 --selftest: pure table logic, node builtins only, no npm spawn —
// the CI static job runs it pre-install on every PR, docs-only included.
if (selftestMode) {
  let pass = 0;
  const fails = [];
  const ok = (c, m) => { if (c) pass++; else fails.push(m); };
  const table = buildTable();
  const labels = table.map((e) => e.label);
  const smokes = smokeSet();
  ok(labels.includes('lint:ai') && labels.includes('lint:forge') && labels.includes('lint:pw'),
    'the table carries the CORE lints');
  ok(table.some((e) => e.label === 'grindcheck -- --mutate'), 'mutant legs carry the "alias -- --mutate" key');
  ok(table.some((e) => e.label === 'muteguardcheck -- --mutate'), 'the CORE mutant leg is in the table');
  ok(labels.filter((l) => l === 'recmethods -- --mutate').length === 1,
    'dedupe: the recmethods mutant leg (lem + bob) is listed once');
  ok(new Set(labels).size === labels.length, 'no duplicate labels in the table');
  ok(smokes.has('vpadboot') && smokes.has('heistsmoke') && !smokes.has('lint:ai'),
    'the smoke set is the browser tier only');
  const parsed = parseOnly(' lint:ai ,, lint:pw ,lint:ai ');
  ok(parsed.length === 2 && parsed[0] === 'lint:ai' && parsed[1] === 'lint:pw',
    'parseOnly splits on commas, trims, drops empties, dedupes');
  const good = resolveOnly(['lint:pw', 'lint:forge']);
  ok(good.errors.length === 0 && good.picked.map((e) => e.label).join(',') === 'lint:forge,lint:pw',
    'resolveOnly picks valid labels in table order, not the caller order');
  const mutant = resolveOnly(['grindcheck -- --mutate']);
  ok(mutant.picked.length === 1 && mutant.picked[0].args.join(' ') === 'grindcheck -- --mutate',
    'resolveOnly accepts the spaced "alias -- --mutate" key and keeps its args');
  const bad = resolveOnly(['lint:pw', 'nopecheck', 'vpadboot']);
  ok(bad.picked.length === 1 && bad.picked[0].label === 'lint:pw',
    'resolveOnly keeps the one valid label of a mixed request');
  ok(bad.errors.length === 2 && bad.errors.some((e) => e.includes('nopecheck')) && bad.errors.some((e) => e.includes('vpadboot')),
    'unknown and smoke labels are both rejected, each with its reason');
  // #12130 argv guard: help and unknown flags are caught before dispatch,
  // so a typo can never fall through to the mutants-ON nightly replay.
  ok(argvIssue(['--plan']) === null && argvIssue(['--selftest', '--smoke']) === null
    && argvIssue(['--only', 'lint:ai']) === null && argvIssue(['--only=x=y']) === null,
    'argvIssue accepts every known flag form, including --only with its value');
  ok(argvIssue(['--help']).help === true && argvIssue(['-h', '--plan']).help === true,
    'argvIssue treats --help and -h as help, wherever they sit');
  const unk = argvIssue(['--smoke', '--nope=1']);
  ok(unk !== null && !unk.help && unk.unknown === '--nope=1',
    'argvIssue names the first unknown flag, the =-form included');
  // #8091 wiring audit: every "alias -- --mutate" leg must run a script that
  // actually parses --mutate. The 17 scripts that spoke only --mutant would
  // have silently run the plain suite under this table (DD's pill-blind
  // survived because the plant never ran); this guard reds the selftest the
  // moment a leg is wired to a script that never hears the flag.
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const pkgScripts = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts;
  for (const e of table.filter((x) => x.args[1] === '--' && x.args[2] === '--mutate')) {
    const cmd = pkgScripts[e.args[0]] || '';
    const m = cmd.match(/scripts\/[\w./-]+\.mjs/);
    const src = m ? readFileSync(join(root, m[0]), 'utf8') : null;
    ok(src !== null && src.includes('--mutate'),
      `mutant leg "${e.args[0]}" runs -- --mutate but its script ${src === null ? `cannot be resolved from package.json ("${cmd}")` : 'never parses --mutate'} (#8091)`);
  }
  console.log(fails.length
    ? `run-checks --selftest: ${pass} cases ok, ${fails.length} FAILURES`
    : `run-checks --selftest: ${pass} cases ok`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(fails.length ? 1 : 0);
}

if (smokeMode && onlyFlag.present) {
  console.error('--only belongs to the static tier; --smoke replays the browser tier (a full nightly covers both)');
  process.exit(2);
}

if (planMode) {
  if (onlyFlag.present) {
    if (!onlyFlag.value.trim()) { console.error('--only needs at least one label, comma-separated'); process.exit(2); }
    const { picked, errors } = resolveOnly(parseOnly(onlyFlag.value));
    if (errors.length) { for (const e of errors) console.error(e); process.exit(2); }
    printPlan(picked, `targeted plan (${picked.length} of ${buildTable().length})`);
  } else {
    printPlan(buildTable(), 'full nightly static-tier plan');
  }
  process.exit(0);
}

if (onlyFlag.present) {
  if (!onlyFlag.value.trim()) { console.error('--only needs at least one label, comma-separated'); process.exit(2); }
  const { picked, errors } = resolveOnly(parseOnly(onlyFlag.value));
  if (errors.length) { for (const e of errors) console.error(e); process.exit(2); }
  for (const e of picked) run(e.label, e.args);
  const qNote = quarantined.length ? ` [QUARANTINED ${quarantined.length}: ${quarantined.join(', ')} — red-main-2h #2176]` : '';
  console.log(failed.length ? `TARGETED VERIFICATION RED (${failed.length}): ${failed.join(', ')}` : `TARGETED VERIFICATION GREEN${qNote}`);
  process.exit(failed.length ? 1 : 0);
}

if (smokeMode) {
  for (const s of CORE.smoke) run(s, [s]);
  for (const [k, sc] of Object.entries(SCOPES)) for (const s of sc.smoke) run(s, [s]);
} else {
  for (const l of new Set([...CORE.lint, ...Object.values(SCOPES).flatMap((s) => s.lint)])) run(l, [l]);
  const seen = new Set();
  for (const cs of [CORE.checks, ...Object.values(SCOPES).map((s) => s.checks)]) {
    for (const c of cs) {
      const [alias, mutate] = Array.isArray(c) ? c : [c, false];
      const args = mutate ? [alias, '--', '--mutate'] : [alias];
      const key = args.join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      run(key, args);
    }
  }
}

const qNote = quarantined.length ? ` [QUARANTINED ${quarantined.length}: ${quarantined.join(', ')} — red-main-2h #2176]` : '';
console.log(failed.length ? `NIGHTLY RED (${failed.length}): ${failed.join(', ')}` : `NIGHTLY GREEN${qNote}`);
process.exit(failed.length ? 1 : 0);