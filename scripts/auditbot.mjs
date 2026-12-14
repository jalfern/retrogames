// auditbot.mjs — #2961: the weekly npm audit watcher, one tracking issue.
//
// The 2026-11-22 one-off audit found 20 advisories (fixed in #2960); nothing
// watched after that, so they could pile up again. This is the watcher: a
// weekly cron runs `npm audit --json` on main and maintains ONE tracking
// issue:
//   - patch/minor-fixable advisories  -> the issue is claimable (`game-queue`
//     label): a lane ships the #2960-precedent fix PR — `npm audit fix`
//     (lockfile only), clean `npm ci`, `npm run build`, the scoped lint
//     gates, `npm run prodsmoke` (the built app's routes), rule-5 merge.
//   - major / no-fix advisories       -> the same issue, with the advisory
//     and its reach: shipped code (present in the prod dep tree) or
//     build/dev only (`npm ls <pkg> --package-lock-only --omit=dev` empty).
//   - a clean week                    -> the issue closes (nightly-heal #888).
//
// The decision core is pure and unit-tested here (`--selftest`); live mode
// shells out to `gh`/`npm`. Real filing is double-gated (workflow `if` + the
// ref check in planMode, nightly-heal's lesson): the schedule, or a dispatch
// with file=1 on main. A branch dispatch or a local run only prints DRY-RUN
// lines — the safe test path, the shape native-sync.yml and #2442 use.
//
// Usage: npm run auditbotcheck   — selftest vs fixtures, no network, no gh
//        npm run auditbot        — local run: dry by default (no env = dry),
//                                  prints the classification + would-be body
//        env: AUDIT_EVENT / AUDIT_FILE / GITHUB_REF drive planMode; the rest
//        of the GITHUB_* env is read as in the other workflow scripts.

import { execFileSync } from 'node:child_process';

const TITLE_PREFIX = 'npm audit:';

// ---------- pure decision core (selftested; no network, no gh) ----------

// classify(audit) — split `npm audit --json` vulnerabilities into the two
// buckets the issue asks for. fixAvailable is true | false | {version,
// isSemVerMajor}; "fixable without a major bump" = within-range (true) or a
// non-major range change (object without isSemVerMajor). Everything else
// (major bump, no fix) needs attention — a lane must not attempt it.
export function classify(audit) {
  const vulns = (audit && audit.vulnerabilities) || {};
  const fixable = [];
  const attention = [];
  for (const [name, v] of Object.entries(vulns)) {
    const fix = v.fixAvailable;
    const e = {
      name,
      severity: v.severity || 'unknown',
      range: v.range || '',
      advisories: (Array.isArray(v.via) ? v.via : [])
        .filter((x) => x && typeof x === 'object' && x.url)
        .map((x) => ({
          title: x.title || x.name || name,
          url: x.url,
          severity: x.severity || v.severity || 'unknown',
        })),
      fixKind:
        fix === true ? 'within-range'
          : fix && typeof fix === 'object' ? (fix.isSemVerMajor ? 'major' : 'range')
            : 'none',
      fixVersion: (fix && typeof fix === 'object' && fix.version) || '',
    };
    if (e.fixKind === 'within-range' || e.fixKind === 'range') fixable.push(e);
    else attention.push(e);
  }
  return { fixable, attention };
}

// planMode(eventName, fileInput, ref) — when may a run file for real?
// Never off main (a branch run must not touch the board — nightly-heal's
// double-gate lesson); on main, the schedule is real, and a dispatch is
// real only with file=1 (the post-merge live-path proof + future calibration).
export function planMode(eventName, fileInput, ref) {
  if (ref !== 'refs/heads/main') return 'dry';
  if (eventName === 'schedule') return 'real';
  if (String(fileInput ?? '') === '1') return 'real';
  return 'dry';
}

// parseReach(npmLsOut) — `npm ls <pkg> --package-lock-only --omit=dev --all`
// with the dev tree pruned: "(empty)" means the package is not reachable
// from production dependencies (build/dev only); a tree hit means it ships.
export function parseReach(out) {
  if (!out || !String(out).trim()) return 'unknown';
  return /\(empty\)/.test(String(out)) ? 'dev-only' : 'shipped';
}

const reachWord = { shipped: 'reaches shipped code', 'dev-only': 'build/dev only', unknown: 'reach unknown' };

// planIssue — the tracker lifecycle. Claimable only while a patch/minor
// fixable advisory exists (the `game-queue` label is what makes a lane pick
// it up); an attention-only week must not invite a claim it cannot honour.
export function planIssue({ fixable, attention, open }) {
  const n = fixable.length;
  const m = attention.length;
  if (n === 0 && m === 0) {
    return open ? { action: 'close', number: open.number } : { action: 'none' };
  }
  const plural = (k) => (k === 1 ? 'advisory' : 'advisories');
  const title = n > 0
    ? `${TITLE_PREFIX} ${n} ${plural(n)} fixable without a major bump — ship the lockfile-only fix PR`
    : `${TITLE_PREFIX} ${m} ${plural(m)} need${m === 1 ? 's' : ''} attention (major / no fix)`;
  const labels = n > 0 ? ['game-queue', 'lane:platform'] : ['lane:platform'];
  return {
    action: open ? 'update' : 'file',
    number: open ? open.number : null,
    title,
    labels,
    dropLabels: n > 0 ? [] : ['game-queue'],
  };
}

// issueBody — the full current state: fixable list + the fix-PR recipe (the
// #2960 precedent), then the attention list with each advisory's reach.
// reach: { [pkgName]: 'shipped' | 'dev-only' | 'unknown' }.
export function issueBody({ fixable, attention, reach, date, runUrl }) {
  const line = (e) => {
    const advisories = e.advisories.length
      ? e.advisories.map((a) => `  - [${a.title}](${a.url}) (${a.severity})`).join('\n')
      : '  - (no advisory record)';
    const fix = e.fixKind === 'within-range' ? 'fix: within the declared range — `npm audit fix` clears it, lockfile only'
      : e.fixKind === 'range' ? `fix: needs a non-major range bump to ${e.fixVersion} — bump the range by hand, still no major`
        : e.fixKind === 'major' ? `stuck at a major bump (${e.fixVersion}) — Jon's call, do not attempt`
          : 'no fix published — Jon\'s call, do not attempt';
    return `- **${e.name}** (${e.severity}; range \`${e.range}\`; ${reachWord[reach[e.name]] || 'reach unknown'})\n${advisories}\n  ${fix}`;
  };
  const sections = [
    `Weekly \`npm audit\` on main — ${date}${runUrl ? ` ([run](${runUrl}))` : ''}.`,
  ];
  if (fixable.length) {
    sections.push(
      `## Fixable without a major bump — a lane: ship the fix PR\n\n${fixable.map(line).join('\n')}`,
      `### Fix-PR recipe (the #2960 precedent)\n\n` +
      `1. Fresh branch from main; \`npm audit fix\` — **lockfile only**. If package.json ` +
      `changes, the plain fix refused a range change: bump that range by hand, still no major.\n` +
      `2. Clean \`npm ci\` and \`npm run build\`.\n` +
      `3. Scoped lint gates: \`npm run lint:mario && npm run lint:fps && npm run lint:ai\`.\n` +
      `4. \`npm run prodsmoke\` — the built app's routes.\n` +
      `5. \`npm audit\` — nothing fixable without a major left.\n` +
      `6. PR (\`Closes #<this issue>\`) and merge with \`scripts/forge-merge.sh\` (rule 5).`,
    );
  }
  if (attention.length) {
    sections.push(`## Needs attention (major bump / no fix) — do not attempt without Jon\n\n${attention.map(line).join('\n')}`);
  }
  sections.push(
    `---\n_Maintained by \`.github/workflows/audit-weekly.yml\` + \`scripts/auditbot.mjs\` (#2961). ` +
    `A clean week closes this issue; the fix PR for the claimable state closes it on merge._`,
  );
  return sections.join('\n\n');
}

// ---------- live mode (shells out to npm/gh; never runs in --selftest) ----------

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

// npm audit exits 1 when advisories exist — the JSON is still on stdout.
// Any other failure is real and must redden the run.
function readAudit() {
  let out;
  try {
    out = run('npm', ['audit', '--json']);
  } catch (e) {
    const so = e.stdout ? String(e.stdout) : '';
    if (so.trim().startsWith('{')) out = so;
    else throw new Error(`npm audit failed (exit ${e.status}): ${e.stderr || e.message}`);
  }
  return JSON.parse(out);
}

// npm ls exits 1 with "(empty)" on stdout when the dev tree is pruned away —
// both outcomes carry the answer, so the catch path parses the same way.
function reachOf(name) {
  try {
    return parseReach(run('npm', ['ls', name, '--package-lock-only', '--omit=dev', '--all']));
  } catch (e) {
    return parseReach(e.stdout ? String(e.stdout) : '');
  }
}

function live() {
  const repo = process.env.GITHUB_REPOSITORY || 'jalfern/retrogames';
  const eventName = process.env.AUDIT_EVENT || '';
  const ref = process.env.GITHUB_REF || '';
  const mode = planMode(eventName, process.env.AUDIT_FILE, ref);
  const date = new Date().toISOString().slice(0, 10);
  const runUrl = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : '';

  const { fixable, attention } = classify(readAudit());
  const reach = {};
  for (const e of [...fixable, ...attention]) reach[e.name] = reachOf(e.name);

  // The one tracking issue: search by title prefix, same dedupe shape as
  // native-sync's per-game lookup. A gh read failure must not silently drop
  // the tracker — redden instead (a missed update is the failure mode here).
  let open = null;
  const list = JSON.parse(run('gh', ['issue', 'list', '--repo', repo, '--state', 'open',
    '--search', 'npm audit in:title', '--json', 'number,title']));
  open = list.find((i) => (i.title || '').startsWith(TITLE_PREFIX)) || null;

  const plan = planIssue({ fixable, attention, open });
  const body = issueBody({ fixable, attention, reach, date, runUrl });
  const names = (xs) => xs.map((e) => `${e.name} (${e.severity})`).join(', ') || 'none';
  const summary = `${date}: ${fixable.length} fixable [${names(fixable)}], ${attention.length} attention [${names(attention)}]`;

  if (mode === 'dry') {
    console.log(`DRY-RUN (event=${eventName || 'local'} ref=${ref || '?'}): ${summary}`);
    if (plan.action === 'close') console.log(`DRY-RUN: would close #${plan.number} — npm audit clean`);
    else if (plan.action === 'file') console.log(`DRY-RUN: would file "${plan.title}" labels=[${plan.labels.join(', ')}]`);
    else if (plan.action === 'update') console.log(`DRY-RUN: would update #${plan.number} "${plan.title}" labels+=[${plan.labels.join(', ')}] labels-=[${plan.dropLabels.join(', ') || '-'}]`);
    else console.log('DRY-RUN: nothing to do (audit clean, no open tracker)');
    console.log('--- would-be body ---');
    console.log(body);
    return;
  }

  if (plan.action === 'close') {
    run('gh', ['issue', 'comment', String(plan.number), '--repo', repo,
      '--body', `npm audit clean on main (${date}) — closing.${runUrl ? ` Run: ${runUrl}` : ''}`]);
    run('gh', ['issue', 'close', String(plan.number), '--repo', repo, '--reason', 'completed']);
    console.log(`closed #${plan.number} — audit clean`);
    return;
  }

  let number = plan.number;
  if (plan.action === 'file') {
    const args = ['issue', 'create', '--repo', repo, '--title', plan.title, '--body', body];
    for (const l of plan.labels) args.push('--label', l);
    number = Number(run('gh', args).trim().split('/').pop());
    console.log(`filed #${number} — ${plan.title}`);
  } else {
    run('gh', ['issue', 'edit', String(number), '--repo', repo, '--title', plan.title, '--body', body]);
    for (const l of plan.labels) run('gh', ['issue', 'edit', String(number), '--repo', repo, '--add-label', l]);
    for (const l of plan.dropLabels) run('gh', ['issue', 'edit', String(number), '--repo', repo, '--remove-label', l]);
    console.log(`updated #${number} — ${plan.title}`);
  }
  // One history line per real run — the thread becomes the weekly record.
  run('gh', ['issue', 'comment', String(number), '--repo', repo,
    '--body', `${summary}${runUrl ? ` — ${runUrl}` : ''}`]);
}

// ---------- selftest (fixtures only; proves the checker can fail) ----------

function selftest() {
  let pass = 0;
  let fail = 0;
  const eq = (got, want, msg) => {
    const g = JSON.stringify(got);
    const w = JSON.stringify(want);
    if (g === w) { pass++; console.log(`ok   ${msg}`); }
    else { fail++; console.log(`FAIL ${msg}: got ${g} want ${w}`); }
  };

  const audit = {
    vulnerabilities: {
      within: {
        severity: 'critical', range: '1.0.0 - 1.0.3', fixAvailable: true,
        via: [{ name: 'within', title: 'within: bad', url: 'https://github.com/advisories/GHSA-1', severity: 'critical' }, 'some-dep'],
        nodes: ['node_modules/within'],
      },
      nonmajor: {
        severity: 'moderate', range: '<2.0.0',
        fixAvailable: { name: 'nonmajor', version: '1.5.0', isSemVerMajor: false }, via: [], nodes: [],
      },
      major: {
        severity: 'high', range: '<3.0.0',
        fixAvailable: { name: 'major', version: '3.0.0', isSemVerMajor: true }, via: [], nodes: [],
      },
      nofix: { severity: 'low', range: '*', fixAvailable: false, via: [], nodes: [] },
    },
  };
  const c = classify(audit);
  eq(c.fixable.map((e) => e.name), ['within', 'nonmajor'], 'fixAvailable true + non-major object are fixable');
  eq(c.attention.map((e) => e.name), ['major', 'nofix'], 'major object + false need attention');
  eq(c.fixable[0].advisories.map((a) => a.url), ['https://github.com/advisories/GHSA-1'], 'via: string entries dropped, advisory objects kept');
  eq(c.fixable[0].fixKind, 'within-range', 'fixAvailable true -> within-range');
  eq(c.fixable[1].fixKind, 'range', 'non-major object -> range');
  eq(c.attention[0].fixKind, 'major', 'isSemVerMajor -> major');
  eq(classify({}).fixable.length + classify({}).attention.length, 0, 'empty audit -> nothing');
  eq(classify(null).fixable.length + classify(null).attention.length, 0, 'null audit -> nothing');

  eq(planMode('schedule', '0', 'refs/heads/main'), 'real', 'schedule on main is real');
  eq(planMode('workflow_dispatch', '1', 'refs/heads/main'), 'real', 'dispatch file=1 on main is real');
  eq(planMode('workflow_dispatch', '0', 'refs/heads/main'), 'dry', 'bare dispatch on main is dry');
  eq(planMode('workflow_dispatch', '', 'refs/heads/main'), 'dry', 'empty input is dry');
  eq(planMode('workflow_dispatch', '1', 'refs/heads/forge/x'), 'dry', 'a branch dispatch never files');
  eq(planMode('schedule', '0', 'refs/heads/feature'), 'dry', 'off main is never real');
  eq(planMode('', undefined, ''), 'dry', 'a local run (no env) is dry');

  eq(parseReach('jalfern@0.0.0 /x\n`-- (empty)\n'), 'dev-only', 'pruned-empty prod tree -> dev-only');
  eq(parseReach('jalfern@0.0.0 /x\n`-- eslint@9.39.2\n  `-- cross-spawn@7.0.6\n'), 'shipped', 'prod tree hit -> shipped');
  eq(parseReach(''), 'unknown', 'no output -> unknown');

  const one = [{ name: 'a', severity: 'high', range: '*', advisories: [], fixKind: 'within-range', fixVersion: '' }];
  const two = [...one, { name: 'b', severity: 'low', range: '*', advisories: [], fixKind: 'within-range', fixVersion: '' }];
  const at = [{ name: 'm', severity: 'high', range: '*', advisories: [], fixKind: 'major', fixVersion: '2.0.0' }];
  const p1 = planIssue({ fixable: one, attention: [], open: null });
  eq(p1.action, 'file', 'fixable + no tracker -> file');
  eq(p1.title, `${TITLE_PREFIX} 1 advisory fixable without a major bump — ship the lockfile-only fix PR`, 'fixable title (singular)');
  eq(p1.labels, ['game-queue', 'lane:platform'], 'the fixable tracker is claimable');
  eq(planIssue({ fixable: two, attention: [], open: null }).title.startsWith(`${TITLE_PREFIX} 2 advisories fixable`), true, 'fixable title (plural)');
  const p2 = planIssue({ fixable: [], attention: at, open: null });
  eq(p2.action, 'file', 'attention-only + no tracker -> file');
  eq(p2.title, `${TITLE_PREFIX} 1 advisory needs attention (major / no fix)`, 'attention-only title');
  eq(p2.labels.includes('game-queue'), false, 'attention-only is NOT claimable');
  eq(p2.dropLabels, ['game-queue'], 'attention-only drops game-queue');
  eq(planIssue({ fixable: one, attention: at, open: { number: 5 } }).action, 'update', 'open tracker -> update');
  eq(planIssue({ fixable: [], attention: [], open: { number: 5 } }).action, 'close', 'clean + open tracker -> close');
  eq(planIssue({ fixable: [], attention: [], open: null }).action, 'none', 'clean + no tracker -> none');

  const body = issueBody({ fixable: c.fixable, attention: c.attention, reach: { within: 'dev-only', nonmajor: 'shipped', major: 'shipped', nofix: 'dev-only' }, date: '2026-12-14', runUrl: 'https://x/run/1' });
  eq(body.includes('**within** (critical'), true, 'body lists the fixable advisory with severity');
  eq(body.includes('build/dev only'), true, 'body carries the dev-only reach');
  eq(body.includes('reaches shipped code'), true, 'body carries the shipped reach');
  eq(body.includes('[within: bad](https://github.com/advisories/GHSA-1)'), true, 'body links the advisory');
  eq(body.includes('npm audit fix'), true, 'body carries the fix recipe');
  eq(body.includes('prodsmoke'), true, 'body carries the route-smoke step');
  eq(body.includes('forge-merge.sh'), true, 'body carries the rule-5 merge step');
  eq(body.includes('do not attempt without Jon'), true, 'attention items are marked not-a-lane-fix');
  eq(body.includes('**nofix**'), true, 'attention list is present');

  console.log(`\n${fail ? 'FAILED' : 'PASSED'} ${pass}/${pass + fail}`);
  process.exit(fail ? 1 : 0);
}

if (process.argv.includes('--selftest')) selftest();
else live();