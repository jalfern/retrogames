#!/usr/bin/env node
// DIRECTOR — the planning pass of a forge squad (#7558, brief 4/5).
//
// The director is a HAT, not a lane: one of a squad's builder lanes runs this
// pass every `replanHours`, reads the inputs, rewrites the squad's plan file
// and hands out slices. It does NOT build while planning, and it never
// overrules the critic once one exists. The procedure the hat follows lives
// in docs/SQUAD-DIRECTOR.md; this file is the machinery:
//
//   status   — is a replan due? (reads squad.json's lastPass vs replanHours)
//   begin    — take the director hat (#7806): refuses when no pass is due or
//              another lane holds a fresh `directing` lock — one director at
//              a time is law, and the lock is squad.json's, not a lane's.
//   end      — lift the hat without recording (a pass abandoned mid-way).
//   pulse    — ONE line for the warden's squad loop (#7806): passes, last
//              pass, open slices, replan DUE/not-due, the director, and the
//              squad lanes holding no slice while a replan is NOT due.
//   context  — the pass's inputs as one digest: squad state, plan validity,
//              the goal issue (Jon's words), what merged since the last pass,
//              open slices, the critic's latest gaps when a critic exists,
//              and Jon's newest word on the game.
//   plan     — validate a plan file's shape and write it (four sections,
//              ordered gaps, breadth counts).
//   slice    — file ONE slice issue for a lane, refusing at creation time if
//              the lane already holds an open slice or the area is taken
//              (the two invariants, enforced structurally).
//   record   — stamp the pass (lastPass + passCount) when the pass completes.
//   init     — create the squad store (squad.json); formation fields optional.
//   dry-run  — a no-squad rehearsal: store + plan file, never any GitHub call.
//
// WRITE LAW: this file contains NO filesystem writes. Every byte the director
// lands goes through lib/squadplan.mjs's store helpers, rooted at the squad
// store dir (~/Dev/forge-squads/<slug>/ by default). That is the structural
// proof that a planning pass makes no game-code change; directorcheck proves
// it behaviorally too (sandbox pass, byte-identical tree).
//
// Fixture mode: --issues serves the fake GitHub from <store>/issues.json
// (no gh calls at all) — directorcheck's engine proofs run on it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseRegistry } from './lib/idle.mjs';
import {
    QUALITIES, checkSliceInvariants, dirWords, norm, normArea, normalizeQuality,
    parsePlan, parseSliceMeta, readFixtureIssues, readPlan, readSquadJson,
    renderSliceMeta, slugify, sliceMetaErrors, storeRoot, writeFixtureIssues,
    writePlan, writeSquadJson,
} from './lib/squadplan.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'jalfern/retrogames';

// ---------- tiny arg parser ----------
function parseArgs(argv) {
    const cmd = argv[0] || '';
    const flags = {};
    for (let i = 1; i < argv.length; i += 1) {
        const a = argv[i];
        if (a.startsWith('--')) {
            const key = a.slice(2);
            const next = argv[i + 1];
            if (next != null && !next.startsWith('--')) { flags[key] = next; i += 1; }
            else flags[key] = true;
        }
    }
    return { cmd, flags };
}

const die = (msg, code = 1) => { console.error(`director: ${msg}`); process.exit(code); };
const need = (flags, key) => {
    const v = flags[key];
    if (v == null || v === true || v === '') die(`--${key} is required`);
    return v;
};

// ---------- gh (live mode only) ----------
// ghRaw never throws — callers decide whether a failure is fatal (a missing
// label is NOT fatal: it gets created) or is (a dead gh IS).
//
// A body goes to gh as `--input -` on a REAL stdin pipe: gh reads the request
// body only from --input, and the old shape (payload on stdin with
// stdio[0]='ignore', no --input) delivered an empty body — GitHub answered
// 422 and every live slice died at ghCreateIssue (#7818; probes: stdin+ignore
// FAIL, `--input -` 3/3 OK, staged file OK). On failure the child's stderr is
// kept in ghLastErr so die() can surface it — "returned no number" hid a 422
// for a whole session.
let ghLastErr = '';
function ghRaw(args, input) {
    ghLastErr = '';
    const hasInput = input != null;
    try {
        return execFileSync('gh', ['api', ...(hasInput ? [...args, '--input', '-'] : args)], {
            encoding: 'utf8', input: hasInput ? input : undefined, timeout: 30000,
            stdio: [hasInput ? 'pipe' : 'ignore', 'pipe', 'pipe'],
        }).trim();
    } catch (err) {
        ghLastErr = String(err.stderr || err.message || '').trim();
        return null;
    }
}
const ghErrTail = () => (ghLastErr ? ` — gh said: ${ghLastErr.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 2).join(' | ')}` : '');
function ghApi(args, input) {
    const out = ghRaw(args, input);
    if (out === null) die(`gh api ${args.join(' ')} failed${ghErrTail()}`);
    return out;
}
const ghJson = (args, input) => { const out = ghRaw(args, input); return out === null ? null : JSON.parse(out || 'null'); };

function ghIssue(n) { return ghJson([`repos/${REPO}/issues/${n}`]); }
function ghComments(n) { return ghJson([`repos/${REPO}/issues/${n}/comments?per_page=100`]) || []; }
function ghOpenByLabel(label) {
    return ghJson([`repos/${REPO}/issues?state=open&labels=${encodeURIComponent(label)}&per_page=100`]) || [];
}
function ghEnsureLabel(label) {
    if (ghRaw([`repos/${REPO}/labels/${encodeURIComponent(label)}`]) !== null) return;
    ghApi([`repos/${REPO}/labels`, '--method', 'POST'], JSON.stringify({
        // A real hex color: 'squad12' is not hex, GitHub answered 422 on the
        // field — a second latent bug on the same dead path (#7818; the live
        // leg reds here once, probes confirmed field=color). Matches
        // squad:grind-city's color so squad labels stay one family.
        name: label, color: '5319e7', description: `Squad slice for ${label.split(':')[1] || label}`,
    }));
}
function ghCreateIssue({ title, body, labels }) {
    const out = ghJson([`repos/${REPO}/issues`, '--method', 'POST'], JSON.stringify({ title, body, labels }));
    if (!out || !out.number) die(`issue creation returned no number${ghErrTail()}`);
    return out.number;
}

// ---------- registry (slug -> dir/label), best effort ----------
function registryEntry(game) {
    try {
        const text = readFileSync(join(ROOT, 'src', 'config', 'games.js'), 'utf8');
        const slug = slugify(game);
        for (const g of parseRegistry(text)) {
            if (slugify(g.dir) === slug || slugify(g.label || '') === slug || dirWords(g.dir) === norm(game)) return g;
        }
    } catch { /* registry unreadable — the director runs without it */ }
    return null;
}

// ---------- slice listing (live or fixture) ----------
function listSlices(slug, { fixture, root }) {
    const label = `squad:${slug}`;
    const issues = fixture ? readFixtureIssues(root).issues.filter((i) => i.state === 'open' && (i.labels || []).includes(label))
        : ghOpenByLabel(label);
    return issues.map((i) => {
        const meta = parseSliceMeta(i.body) || {};
        return { number: i.number, title: i.title || '', lane: meta.lane || '?', quality: meta.quality || '?', area: meta.area || '?', run: meta.run || '' };
    });
}

// ---------- git context ----------
function mergesSince(dir, sinceISO) {
    if (!dir || !sinceISO) return [];
    let ref = 'HEAD';
    if (ghRawRef('origin/main') !== null) ref = 'origin/main';
    try {
        const out = execFileSync('git', ['log', ref, `--since=${sinceISO}`, '--format=%h %cs %s', '--', `src/games/${dir}/`],
            { encoding: 'utf8', timeout: 15000, cwd: ROOT }).trim();
        return out ? out.split('\n').slice(0, 20) : [];
    } catch { return []; }
}
function ghRawRef(ref) {
    try {
        return execFileSync('git', ['rev-parse', '--verify', '-q', ref], { encoding: 'utf8', timeout: 5000, cwd: ROOT }).trim() || null;
    } catch { return null; }
}

// ---------- pass timing + the hat (#7806) ----------
// One director at a time: `begin` writes squad.json's `directing` lock. A
// lock older than this is a dead session's hat and may be taken over — the
// same shape as the liveness namespace's timeouts, sized to a replan scale.
const DIRECT_LOCK_MS = 2 * 3600 * 1000;

// When is the next replan due? Shared by status/begin/pulse so the three can
// never disagree about the same squad.json (#7806 done-when).
function passState(squad, now = Date.now()) {
    let due = true;
    let next = null;
    if (squad.lastPass) {
        next = new Date(new Date(squad.lastPass).getTime() + (squad.replanHours || 4) * 3600 * 1000);
        due = now >= next.getTime();
    }
    return { due, next };
}

// The lane holding the hat right now, or null (a stale lock is no one's).
function directorOf(squad, now = Date.now()) {
    const d = squad && squad.directing;
    if (!d || !d.lane) return null;
    const at = new Date(d.at).getTime();
    if (!Number.isFinite(at) || now - at >= DIRECT_LOCK_MS) return null;
    return d.lane;
}

// ---------- commands ----------
function resolveStore(flags) {
    const game = need(flags, 'game');
    const root = storeRoot(game, { root: flags.store });
    return { game: slugify(game), root };
}

function readBody(flags) {
    const f = flags['body-file'];
    if (f === true) die('--body-file needs a path (or - for stdin)');
    if (f && f !== '-') return readFileSync(f, 'utf8');
    if (process.stdin.isTTY) die('--body-file <path> is required (stdin is a terminal)');
    try { return readFileSync(0, 'utf8'); } catch { die('--body-file <path> or stdin is required'); }
    return null;
}

function cmdInit(flags) {
    const { game, root } = resolveStore(flags);
    const prev = readSquadJson(root) || {};
    const reg = registryEntry(game);
    const squad = {
        game,
        label: reg?.label || prev.label || null,
        dir: reg?.dir || prev.dir || null,
        goalIssue: flags['goal-issue'] ? Number(flags['goal-issue']) : (prev.goalIssue ?? null),
        replanHours: flags['replan-hours'] ? Number(flags['replan-hours']) : (prev.replanHours ?? 4),
        lanes: flags.lanes ? String(flags.lanes).split(',').map((s) => s.trim()).filter(Boolean) : (prev.lanes || []),
        criticIssue: flags['critic-issue'] ? Number(flags['critic-issue']) : (prev.criticIssue ?? null),
        formed: flags.formed ? true : (prev.formed ?? false),
        // #7806 item 4: formation ENDS the rehearsal — `init --formed` clears
        // a dry-run's flag instead of carrying it onto a formed squad.
        dryRun: flags.formed ? false : (prev.dryRun ?? false),
        lastPass: prev.lastPass ?? null,
        passCount: prev.passCount ?? 0,
        directing: prev.directing ?? null,
    };
    writeSquadJson(root, squad);
    console.log(`squad store: ${root}`);
    console.log(`squad.json: formed=${squad.formed} dryRun=${squad.dryRun} replanHours=${squad.replanHours} goalIssue=${squad.goalIssue ?? '-'} lanes=[${squad.lanes.join(',')}]`);
    return 0;
}

function cmdPlan(flags) {
    const { root } = resolveStore(flags);
    const body = readBody(flags);
    const parsed = parsePlan(body);
    if (!parsed.ok) {
        console.error('plan invalid:');
        for (const e of parsed.errors) console.error(`  ✗ ${e}`);
        process.exit(1);
    }
    const p = writePlan(root, body);
    console.log(`plan written: ${p}`);
    console.log(`gaps: ${parsed.gaps.length} · goal quoted ✓ · breadth ${JSON.stringify(parsed.breadth)}`);
    return 0;
}

function cmdSlice(flags) {
    const { game, root } = resolveStore(flags);
    const fixture = flags.issues != null && flags.issues !== 'false';
    const lane = need(flags, 'lane');
    const rawQuality = need(flags, 'quality');
    const rawArea = need(flags, 'area');
    const title = need(flags, 'title');
    const quality = normalizeQuality(rawQuality);
    if (!quality) die(`quality "${rawQuality}" is not a rubric quality (${Object.keys(QUALITIES).join(', ')}) or breadth`);
    const area = normArea(rawArea);
    if (!area) die('area must not be empty');
    // #7995: the optional run the slice's change shows on. Shape-checked
    // here, membership never — the recorder's run set grows when a PR adds a
    // pad stream, and the judge downgrades to low when the named run is not
    // in the recording.
    const run = String(flags.run || '').trim();
    if (run && !/^[\w-]+$/.test(run)) die(`run "${run}" is not a run id (word chars and dash) — the recorder's runs are flat, rail, flip, ramp, line, or a stream a PR added`);

    const meta = { lane, quality, area, ...(run ? { run } : {}) };
    let body = flags['body-file'] && flags['body-file'] !== '-' ? readFileSync(flags['body-file'], 'utf8') : null;
    if (body == null) {
        body = `Squad slice for ${game} — one quality, one code area, something a player notices.\n\n`
            + `Target quality: ${quality}. Code area: ${area}. Lane: ${lane}.\n`;
    }
    const existing = parseSliceMeta(body);
    if (existing) {
        const errs = sliceMetaErrors(existing);
        if (errs.length) die(`body meta block invalid: ${errs.join('; ')}`);
        if (norm(existing.lane) !== norm(lane) || normalizeQuality(existing.quality) !== quality || normArea(existing.area) !== area || (existing.run || '') !== run) {
            die('body meta block disagrees with the flags — the flags are the law');
        }
    } else {
        body = `${body.trimEnd()}\n\n${renderSliceMeta(meta)}\n`;
    }

    // The two invariants, at creation time (#7558 done-when).
    const open = listSlices(game, { fixture, root });
    const violations = checkSliceInvariants(open.concat([{ number: 'NEW', ...meta }]));
    if (violations.length) {
        console.error('slice refused — the invariants hold:');
        for (const v of violations) console.error(`  ✗ ${v}`);
        process.exit(1);
    }

    const label = `squad:${game}`;
    let number;
    if (fixture) {
        const store = readFixtureIssues(root);
        number = store.next;
        store.issues.push({ number, title, body, labels: [label], state: 'open' });
        store.next += 1;
        writeFixtureIssues(root, store);
    } else {
        if (!readSquadJson(root)) die('no squad.json — run `init` (or `dry-run`) first');
        ghEnsureLabel(label);
        number = ghCreateIssue({ title, body, labels: [label] });
    }
    console.log(`SLICE #${number} filed — lane ${lane}, quality ${quality}, area ${area}${run ? `, run ${run}` : ''}`);
    return 0;
}

function cmdRecord(flags) {
    const { root } = resolveStore(flags);
    const squad = readSquadJson(root);
    if (!squad) die('no squad.json — run `init` first');
    squad.lastPass = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    squad.passCount = (squad.passCount || 0) + 1;
    // A completed pass ends the hat (#7806): record lifts the lock, so the
    // squad is never left "directing" by a pass that finished.
    if (squad.directing) {
        console.log(`hat lifted (was lane ${squad.directing.lane} since ${squad.directing.at})`);
        squad.directing = null;
    }
    writeSquadJson(root, squad);
    console.log(`pass #${squad.passCount} recorded at ${squad.lastPass}`);
    return 0;
}

function cmdBegin(flags) {
    const { game, root } = resolveStore(flags);
    const lane = need(flags, 'lane');
    const squad = readSquadJson(root);
    if (!squad) die('no squad.json — run `init` first');
    const { due } = passState(squad);
    if (!due) die('NOT-DUE — no replan due; squad lanes take their slices');
    const holder = directorOf(squad);
    if (holder && norm(holder) !== norm(lane)) {
        die(`lane ${holder} holds the hat (since ${squad.directing.at}) — one director at a time; take a slice instead`);
    }
    squad.directing = { lane, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') };
    writeSquadJson(root, squad);
    console.log(`DIRECTOR: lane ${lane} holds the hat for ${game} — a lock stale after ${DIRECT_LOCK_MS / 3600000}h may be taken; \`record\` or \`end\` lifts it`);
    return 0;
}

function cmdEnd(flags) {
    const { root } = resolveStore(flags);
    const squad = readSquadJson(root);
    if (!squad) die('no squad.json — run `init` first');
    const d = squad.directing;
    squad.directing = null;
    writeSquadJson(root, squad);
    console.log(d ? `hat lifted (was lane ${d.lane} since ${d.at})` : 'no hat was held');
    return 0;
}

// One line for the warden's squad loop (#7806 items 2–3): passes, last pass,
// open slices, replan DUE/not-due, the director — and while a replan is NOT
// due, the squad lanes holding no open slice, so an idle squad lane reads in
// the pulse instead of drifting silently to the default queue. Fail-open by
// design: no squad.json → no line at all (empty stdout, exit 0), and a dead
// gh degrades the slice list through listSlices' own guard.
function cmdPulse(flags) {
    const { game, root } = resolveStore(flags);
    const squad = readSquadJson(root);
    if (!squad) return 0;
    const fixture = flags.issues != null && flags.issues !== 'false';
    const { due, next } = passState(squad);
    const open = listSlices(game, { fixture, root });
    const held = new Set(open.map((s) => norm(s.lane)));
    const laneless = due ? [] : (squad.lanes || []).map(norm).filter((l) => l && !held.has(l));
    const director = directorOf(squad);
    const parts = [
        `squad ${game}`,
        `passes=${squad.passCount || 0}`,
        `lastPass=${squad.lastPass ?? 'never'}`,
        due ? 'replan DUE' : `replan not-due (next ${next ? next.toISOString().replace(/\.\d+Z$/, 'Z') : '?'})`,
        `openSlices=${open.length}${open.length ? ` (${open.map((s) => `#${s.number}/lane ${s.lane}`).join(', ')})` : ''}`,
        `director=${director ?? 'none'}`,
    ];
    if (laneless.length) parts.push(`laneless=${laneless.join(',')}`);
    console.log(parts.join(' — '));
    return 0;
}

function cmdStatus(flags) {
    const { game, root } = resolveStore(flags);
    const squad = readSquadJson(root);
    if (!squad) { console.log(`NO-SQUAD ${root}`); return 0; }
    const fixture = flags.issues != null && flags.issues !== 'false';
    const planText = readPlan(root);
    const plan = planText ? parsePlan(planText) : null;
    const open = listSlices(game, { fixture, root });
    const { due, next } = passState(squad);
    console.log(`SQUAD ${game} — ${root}`);
    console.log(`formed=${squad.formed} dryRun=${squad.dryRun} replanHours=${squad.replanHours} passes=${squad.passCount}`);
    console.log(`lastPass=${squad.lastPass ?? 'never'} nextDue=${next ? next.toISOString() : 'NOW'}`);
    console.log(`director=${directorOf(squad) ?? 'none'}`);
    console.log(`plan: ${planText ? (plan.ok ? 'valid' : `INVALID (${plan.errors.length}): ${plan.errors[0]}`) : 'MISSING'}`);
    console.log(`openSlices=${open.length}${open.length ? ` (${open.map((s) => `#${s.number}/lane ${s.lane}`).join(', ')})` : ''}`);
    console.log(due ? 'DUE' : 'NOT-DUE');
    return 0;
}

function cmdContext(flags) {
    const { game, root } = resolveStore(flags);
    const fixture = flags.issues != null && flags.issues !== 'false';
    const squad = readSquadJson(root);
    if (!squad) { console.log(`NO-SQUAD ${root}`); return 0; }
    console.log(`== SQUAD ${game} ==`);
    console.log(`formed=${squad.formed} dryRun=${squad.dryRun} replanHours=${squad.replanHours} passCount=${squad.passCount} lastPass=${squad.lastPass ?? 'never'}`);
    console.log(`goalIssue=${squad.goalIssue ?? '-'} criticIssue=${squad.criticIssue ?? '-'} lanes=[${(squad.lanes || []).join(',')}]`);

    console.log('== PLAN ==');
    const planText = readPlan(root);
    if (!planText) console.log('MISSING — the pass must write one (`plan --body-file …`)');
    else {
        const p = parsePlan(planText);
        console.log(p.ok ? 'valid' : `INVALID: ${p.errors.join('; ')}`);
        for (const g of p.gaps) {
            const tags = [g.quality, g.area, g.lane && `lane ${g.lane}`, g.slice].filter(Boolean).join(' · ');
            console.log(`  ${g.order}. ${g.text.slice(0, 90)}${g.text.length > 90 ? '…' : ''}${tags ? ` [${tags}]` : ''}`);
        }
    }

    console.log('== GOAL (Jon\'s words) ==');
    if (squad.goalIssue && !fixture) {
        const iss = ghIssue(squad.goalIssue);
        if (!iss) console.log('goal issue unreadable');
        else {
            console.log(`#${iss.number} ${iss.title} [${iss.state}]`);
            console.log(String(iss.body || '').split('\n').slice(0, 8).join('\n'));
            const comments = ghComments(squad.goalIssue)
                .filter((c) => !/^(FORGE \(|QA \(|WARDEN:)/.test(String(c.body || '')));
            for (const c of comments.slice(-3)) {
                console.log(`  ${c.created_at} ${c.user?.login}: ${String(c.body || '').split('\n')[0].slice(0, 120)}`);
            }
        }
    } else {
        console.log('none — squad not formed (dry-run); Jon\'s quoted words live in the plan\'s Goal section');
    }

    console.log('== MERGED SINCE LAST PASS ==');
    const merges = mergesSince(squad.dir, squad.lastPass);
    if (!merges.length) console.log(squad.lastPass ? `none touching src/games/${squad.dir || '?'}/` : 'first pass — everything so far');
    else for (const m of merges) console.log(`  ${m}`);

    console.log('== OPEN SLICES ==');
    const open = listSlices(game, { fixture, root });
    if (!open.length) console.log('none');
    for (const s of open) console.log(`  #${s.number} lane ${s.lane} · ${s.quality} · ${s.area}${s.run ? ` · run ${s.run}` : ''} — ${s.title.slice(0, 70)}`);

    console.log('== CRITIC ==');
    if (squad.criticIssue && !fixture) {
        const comments = ghComments(squad.criticIssue);
        const last = comments[comments.length - 1];
        console.log(last ? `#${squad.criticIssue} latest (${last.created_at}): ${String(last.body || '').split('\n').slice(0, 6).join(' / ').slice(0, 300)}`
            : `#${squad.criticIssue} has no comments yet`);
    } else {
        console.log('no critic yet (brief 5 unfiled) — the pass reads gaps from Jon\'s direction and the merged history');
    }

    console.log('== JON\'S NEWEST WORD ==');
    if (fixture) console.log('fixture mode — skipped');
    else {
        try {
            const found = ghJson([`search/issues?q=${encodeURIComponent(`repo:${REPO} is:open label:steer ${game.split('-').join(' ')}`)}&per_page=5`]) || { items: [] };
            const items = (found.items || []).filter((i) => !i.pull_request);
            if (!items.length) console.log('no open steer issue names the game — the goal issue and the plan carry his direction');
            for (const i of items.slice(0, 3)) console.log(`  #${i.number} ${i.title} (comments ${i.comments})`);
        } catch { console.log('steer search unavailable'); }
    }
    return 0;
}

function cmdDryRun(flags) {
    const { game, root } = resolveStore(flags);
    const body = readBody(flags);
    const parsed = parsePlan(body);
    if (!parsed.ok) {
        console.error('dry-run plan invalid:');
        for (const e of parsed.errors) console.error(`  ✗ ${e}`);
        process.exit(1);
    }
    if (!readSquadJson(root)) cmdInit({ ...flags, game });
    const squad = readSquadJson(root);
    squad.dryRun = true;
    squad.formed = false;
    writeSquadJson(root, squad);
    const p = writePlan(root, body);
    console.log(`DRY-RUN ${game} — no squad, no GitHub calls`);
    console.log(`store: ${root}`);
    console.log(`plan:  ${p} (${parsed.gaps.length} gaps, first: ${parsed.gaps[0].text.slice(0, 60)})`);
    return 0;
}

// ---------- main ----------
const { cmd, flags } = parseArgs(process.argv.slice(2));
switch (cmd) {
    case 'init': process.exit(cmdInit(flags));
    case 'plan': process.exit(cmdPlan(flags));
    case 'slice': process.exit(cmdSlice(flags));
    case 'record': process.exit(cmdRecord(flags));
    case 'begin': process.exit(cmdBegin(flags));
    case 'end': process.exit(cmdEnd(flags));
    case 'pulse': process.exit(cmdPulse(flags));
    case 'status': process.exit(cmdStatus(flags));
    case 'context': process.exit(cmdContext(flags));
    case 'dry-run': process.exit(cmdDryRun(flags));
    default:
        console.error('usage: director.mjs <init|plan|slice|record|begin|end|pulse|status|context|dry-run> --game <slug> [flags]');
        console.error('  init       [--replan-hours N] [--goal-issue N] [--lanes a,b] [--critic-issue N] [--formed]');
        console.error('  plan       --body-file <f|->');
        console.error('  slice      --lane <l> --quality <q> --area <a> --title <t> [--body-file <f>] [--issues]');
        console.error('  record');
        console.error('  begin      --lane <l>          (take the hat; refuses NOT-DUE or a held lock)');
        console.error('  end                                    (lift the hat without recording)');
        console.error('  pulse      [--issues]           (one warden line: passes, slices, DUE, laneless)');
        console.error('  status     [--issues]');
        console.error('  context    [--issues]');
        console.error('  dry-run    --replan-hours N --body-file <f|->');
        process.exit(2);
}
