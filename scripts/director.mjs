#!/usr/bin/env node
// DIRECTOR — the planning pass of a forge squad (#7558, brief 4/5).
//
// The director is a HAT, not a lane: one of a squad's builder lanes runs this
// pass every `replanHours`, reads the inputs, rewrites the squad's plan file
// and hands out slices. It does NOT build while planning, and it never
// overrules the critic once one exists. The procedure the hat follows lives
// in docs/SQUAD-DIRECTOR.md; this file is the machinery:
//
//   status   — is a replan due? (#8295, #10461 fix 3: the clock OR a stamped
//              change-trigger; a low shelf starts the wait window but does
//              not vote due by itself)
//   begin    — take the director hat (#7806): refuses when no pass is due or
//              another lane holds a fresh `directing` lock — one director at
//              a time is law, and the lock is squad.json's, not a lane's.
//   end      — lift the hat without recording (a pass abandoned mid-way).
//   pulse    — ONE line for the warden's squad loop (#7806): passes, last
//              pass, open slices, replan DUE/not-due, the director, and the
//              squad lanes holding no slice while a replan is NOT due. Also
//              stamps the dry-shelf clock (#8295) the fallback wait reads.
//   context  — the pass's inputs as one digest: squad state, plan validity,
//              the goal issue (Jon's words), what merged since the last pass,
//              open slices, the critic's latest gaps when a critic exists,
//              and Jon's newest word on the game.
//   plan     — validate a plan file's shape and write it (four sections,
//              ordered gaps, breadth counts).
//   slice    — file ONE slice issue for a lane, refusing at creation time if
//              the lane already holds an open slice, the area is taken, or the
//              slice names no quality or run (#8294 — the invariants, enforced
//              structurally).
//   record   — stamp the pass (lastPass + passCount) when the pass completes.
//   saturate — #8337: has the squad stopped moving? One line over the store's
//              scores.jsonl + history windows: three recorded passes in a row
//              with no `NAMED: … — BETTER` verdict → SATURATED. Pure read;
//              the pulse, status and context digests carry the same state.
//   sheet    — the daily sheet (#8295): what shipped in the last 24 h, one
//              line each, on the goal issue — once a day, contact-sheet
//              attempt + gist hosting, degrading to text when it can't.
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
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// #10461 fix 2: parseGaps reads the README honest-gaps list — the digest's
// weakest source. Same parser idle-kick scores with (struck-through and
// CLOSED-marked bullets are declined there and here alike).
import { parseGaps, parseRegistry } from './lib/idle.mjs';
import { has, isOpenIssue, shelfOpen } from './lib/lanes.mjs';
import {
    DIRECT_LOCK_MS, QUALITIES, checkSliceInvariants, dirWords, directorOf, norm, normArea, normalizeQuality,
    parsePlan, parseSliceMeta, passState, readFixtureIssues, readPlan, readSquadJson,
    renderSliceMeta, slugify, sliceMetaErrors, storeRoot, withSliceLock,
    writeFixtureIssues, writePlan, writeSquadJson,
} from './lib/squadplan.mjs';
// #8337: the saturation rule — pure store read (scores.jsonl + history
// windows + verdict records), no gh, no writes.
import { MIN_FLAT_PASSES, saturationLine, saturationState } from './lib/saturation.mjs';
// #8868: the sheet's picture-host chain (gist → forge-telemetry → text-only).
import { hostSheetImage } from './lib/sheetimage.mjs';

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
// labels ride along so the #8295 shelf count (shelfOpen) can read the same
// objects the pulse prints — one list, two readers.
function listSlices(slug, { fixture, root }) {
    const label = `squad:${slug}`;
    // #8353: the REST issues endpoint serves open PRs alongside issues (a PR
    // item carries a `pull_request` key), and a PR has no slice-meta block —
    // the old reader mapped two of them (#8334 × #8229) to lane '?' and the
    // two '?'s collided, refusing EVERY filing. The filter lives HERE, not in
    // ghOpenByLabel, so the fixture path shares the same law: one predicate
    // (isOpenIssue — the planner's own), two readers, they never disagree.
    // #8360: labels ride in from REST as OBJECTS ({id,name,...}), but the
    // fixtures and older callers use plain strings — `.includes(label)` only
    // ever matches strings, so live returned [] and every filing looked
    // invariant-clean. `has` (lanes.mjs, shared with the shelf predicates)
    // reads both shapes through one predicate.
    const issues = (fixture ? readFixtureIssues(root).issues : ghOpenByLabel(label))
        .filter((i) => isOpenIssue(i) && has(i, label));
    return issues.map((i) => {
        const meta = parseSliceMeta(i.body) || {};
        return { number: i.number, title: i.title || '', labels: i.labels || [], lane: meta.lane || '?', quality: meta.quality || '?', area: meta.area || '?', run: meta.run || '' };
    });
}

// #8295: the open, claimable slices — the shelf. Held (building/building-qa)
// and parked issues stay off it: a slice a lane is working is not work waiting.
const unheldOf = (slices) => slices.filter(shelfOpen).length;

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

// ---------- pass timing + the hat (#7806, #8295) ----------
// passState / directorOf / DIRECT_LOCK_MS live in lib/squadplan.mjs now, so
// squadgate shares the same laws at claim time (#8295): one definition of
// due-ness and of the hat, read by the engine and the gate alike.

// #8295: the dry-shelf clock — squadgate's fallback wait reads it. Stamped
// when the shelf is first seen low (#10461 fix 3: the shelf no longer votes
// the replan due — the stamp now only starts the wait window); cleared by any
// reader that sees the shelf wet again — the stamp marks the dry EPISODE (#9709: an
// empty pass does NOT clear it, or the next reader re-stamps and the
// re-arm fences out the lanes that already waited the window). Written ONLY
// through the store helpers (the WRITE LAW), and only when the value
// actually changes.
const isoNow = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
function stampShelfDry(root, squad, shelfDue) {
    if (shelfDue && !squad.shelfDryAt) {
        squad.shelfDryAt = isoNow();
        writeSquadJson(root, squad);
        return squad;
    }
    if (!shelfDue && squad.shelfDryAt) {
        squad.shelfDryAt = null;
        writeSquadJson(root, squad);
    }
    return squad;
}

// #10461 fix 3: the change-trigger signature — what the world looked like at
// the last recorded pass. Open slice ids (ALL open, held included: a claim is
// not a change; only ids GONE — merged/rejected/closed — or ids NEW — filed
// since the last pass — are) plus the goal issue's comment count with bot
// chatter filtered (the digest's own FORGE (/QA (/WARDEN: law). Fixture mode
// has no comments: 0. A read that FAILED is not a world that changed: gh
// unreachable answers null and both callers skip the diff (the pulse's
// triggerKinds guard, record's keep-the-last-signature) — a gh outage must
// never stamp a false trigger (fail-open, the pulse's own law).
function passSig(game, squad, open, fixture) {
    if (!fixture && ghJson([`repos/${REPO}`]) === null) return null;
    const ids = open.map((s) => s.number).sort((a, b) => a - b);
    let comments = 0;
    if (squad.goalIssue && !fixture) {
        const cs = ghJson([`repos/${REPO}/issues/${squad.goalIssue}/comments?per_page=100`]);
        comments = cs === null ? -1 : cs.filter((c) => !/^(FORGE \(|QA \(|WARDEN:)/.test(String(c.body || ''))).length;
    }
    return { ids, comments };
}

// The trigger kinds between two signatures — Jon's law (#10461): a squad
// slice merged/rejected/closed (ids gone), a slice added to the shelf since
// the last pass (ids new — the squad scout, or a pass's own filing; record
// stamps the sig AFTER filing, so a pass never trips on its own slice), or
// Jon commented on the goal issue (the human comment count changed). An
// unchanged world answers []: it is not a trigger.
function triggerKinds(prev, cur) {
    if (!prev || !cur) return [];
    const prevIds = new Set(prev.ids || []);
    const curIds = new Set(cur.ids || []);
    const kinds = [];
    const gone = (prev.ids || []).filter((id) => !curIds.has(id));
    const added = (cur.ids || []).filter((id) => !prevIds.has(id));
    if (gone.length) kinds.push(`slice-left:${gone.length}`);
    if (added.length) kinds.push(`scout-added:${added.length}`);
    if ((prev.comments ?? -1) >= 0 && (cur.comments ?? -1) >= 0 && prev.comments !== cur.comments) kinds.push('goal-comment');
    return kinds;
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
        // #8295: the dry-shelf clock (squadgate's fallback wait reads it) and
        // the daily-sheet stamp — both survive a re-init untouched.
        shelfDryAt: prev.shelfDryAt ?? null,
        lastSheet: prev.lastSheet ?? null,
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
    // #8294 (Jon, 2026-12-16): the run the slice's change shows on is REQUIRED
    // at filing — a slice naming no quality or run is not filed; the director
    // fixes it first. Shape-checked here, membership never — the recorder's run
    // set grows when a PR adds a pad stream. (#8294's judge-side refusal of a
    // missing run is gone: #8522 item 1 judges such slices on the standard
    // recorded runs with a note — filing still asks for the run.)
    const run = need(flags, 'run');
    if (!/^[\w-]+$/.test(run)) die(`run "${run}" is not a run id (word chars and dash) — the recorder's runs are flat, rail, flip, ramp, line, or a stream a PR added`);

    // #8342/#8459: the automated-evidence class is optional at filing — a DOM
    // slice (menus, pad faces, lobby) whose delta the canvas recorder cannot
    // see names the check that IS its judgment instead of the pair-leg.
    // #8522 item 4 adds `measured`: a slice whose change is a measured number
    // (speed, time to recover, hills crested) names the pinned check whose
    // posted before/after numbers ARE its judgment.
    const evidence = flags.evidence || '';
    const check = flags.check || '';
    if (evidence && !['automated', 'measured'].includes(String(evidence).trim().toLowerCase())) die(`evidence "${evidence}" is not a known evidence class (only "automated" — #8342, or "measured" — #8522)`);
    if (check && !/^[\w:-]+$/.test(check)) die(`check "${check}" is not an npm alias shape (word chars, dash, colon)`);
    if (!evidence && check) die('check needs an evidence class — automated (#8342) or measured (#8522): the class decides what the check proves');

    const meta = { lane, quality, area, run };
    if (evidence) meta.evidence = String(evidence).trim().toLowerCase();
    if (check) meta.check = check;
    let body = flags['body-file'] && flags['body-file'] !== '-' ? readFileSync(flags['body-file'], 'utf8') : null;
    if (body == null) {
        body = `Squad slice for ${game} — one quality, one code area, something a player notices.\n\n`
            + `Target quality: ${quality}. Recorded run: ${run}. Code area: ${area}. Lane: ${lane}.\n`;
    }
    const existing = parseSliceMeta(body);
    if (existing) {
        const errs = sliceMetaErrors(existing);
        if (errs.length) die(`body meta block invalid: ${errs.join('; ')}`);
        if (norm(existing.lane) !== norm(lane) || normalizeQuality(existing.quality) !== quality || normArea(existing.area) !== area || (existing.run || '') !== run
            || (flags.evidence && String(existing.evidence || '').trim().toLowerCase() !== meta.evidence) || (flags.check && (existing.check || '') !== check)) {
            die('body meta block disagrees with the flags — the flags are the law');
        }
    } else {
        body = `${body.trimEnd()}\n\n${renderSliceMeta(meta)}\n`;
    }

    // The two invariants, at creation time (#7558 done-when) — serialized
    // (#13169): the whole read → check → create window holds the squad
    // store's slice lock, so two overlapping filings can never both read a
    // world without the other's slice; the second refuses with the normal
    // invariant message, exactly like a filing one window later. The refusal
    // RETURNS instead of exiting inside the window (one shape for the lock's
    // finally), and a busy lock dies before anything is filed.
    const label = `squad:${game}`;
    let filed;
    try {
        filed = withSliceLock(root, () => {
            const open = listSlices(game, { fixture, root });
            // #13169's prove-red widens the window on demand — directorcheck's
            // overlap case spawns two filings that must be inside it at once;
            // unset in production.
            const windowMs = Number(process.env.FORGE_SLICE_WINDOW_MS || 0);
            if (windowMs > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, windowMs);
            const violations = checkSliceInvariants(open.concat([{ number: 'NEW', ...meta }]));
            if (violations.length) return { violations };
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
            return { number };
        });
    } catch (err) {
        die(String((err && err.message) || err));
    }
    if (filed.violations) {
        console.error('slice refused — the invariants hold:');
        for (const v of filed.violations) console.error(`  ✗ ${v}`);
        process.exit(1);
    }
    const number = filed.number;
    // #10461 fix 3: the empty-pass clock — a pass that files a slice is not
    // an empty pass. Best-effort: a store without squad.json (a fixture leg)
    // simply carries no stamp.
    const sliced = readSquadJson(root);
    if (sliced) {
        sliced.lastSliceAt = isoNow();
        writeSquadJson(root, sliced);
    }
    console.log(`SLICE #${number} filed — lane ${lane}, quality ${quality}, area ${area}, run ${run}${evidence ? `, evidence ${evidence} (${check})` : ''}`);
    return 0;
}

function cmdRecord(flags) {
    const { game, root } = resolveStore(flags);
    const fixture = flags.issues != null && flags.issues !== 'false';
    const squad = readSquadJson(root);
    if (!squad) die('no squad.json — run `init` first');
    // #10461 fix 3: one pass per trigger — the triggers this pass answered
    // are consumed; the next replan waits for the clock or a NEW change. The
    // signature is stamped AFTER any slices this pass filed (cmdSlice stamps
    // lastSliceAt): a slice the pass itself filed is not a change for the
    // next pass, and an unchanged world is not a trigger. The empty-pass
    // count (done-when 2: <10 empty director passes/day) — a pass that filed
    // no slice is empty; the floor is when THIS pass began (begin stamps
    // passStarted), falling back to the last recorded pass for a record
    // without a hat.
    const floor = squad.passStarted || squad.lastPass || '';
    const empty = !squad.lastSliceAt || squad.lastSliceAt < floor;
    const today = isoNow().slice(0, 10);
    if (squad.passesDate !== today) { squad.passesDate = today; squad.passesToday = 0; }
    if (squad.emptyPassDate !== today) { squad.emptyPassDate = today; squad.emptyPassToday = 0; }
    squad.passesToday = (squad.passesToday || 0) + 1;
    squad.emptyPassCount = (squad.emptyPassCount || 0) + (empty ? 1 : 0);
    if (empty) squad.emptyPassToday += 1;
    squad.pendingTriggers = null;
    const sig = passSig(game, squad, listSlices(game, { fixture, root }), fixture);
    // An unreadable world keeps the last signature: a failed read is not a
    // world that changed, and stamping null here would let the next pulse
    // re-baseline over changes the consumed pass never actually saw.
    if (sig !== null) squad.lastPassSig = sig;
    squad.lastPass = isoNow();
    squad.passCount = (squad.passCount || 0) + 1;
    // #9709: the stamp marks the dry EPISODE, not the last look at it. A
    // recorded pass answers the replan but changes nothing while the shelf
    // stays dry — clearing here let the next reader start a FRESH window
    // (the re-arm), so a director that re-passed promptly fenced the squad
    // lanes out forever: every answer re-stamped the wait the lanes had
    // already waited out. The stamp now survives an empty pass and is
    // cleared only by a state change — any reader that sees the shelf wet
    // again (stampShelfDry). A pass that filed a slice wets the shelf, and
    // the next reader clears it there.
    // A completed pass ends the hat (#7806): record lifts the lock, so the
    // squad is never left "directing" by a pass that finished.
    if (squad.directing) {
        console.log(`hat lifted (was lane ${squad.directing.lane} since ${squad.directing.at})`);
        squad.directing = null;
    }
    writeSquadJson(root, squad);
    console.log(`pass #${squad.passCount} recorded at ${squad.lastPass}${empty ? ' — EMPTY (no slice filed since the pass began)' : ''}`);
    return 0;
}

// #8337: the saturation rule as one line — the surface `forge status` and the
// warden read. No store → no line (fail-open, same as the pulse).
function cmdSaturate(flags) {
    const { root } = resolveStore(flags);
    const sat = saturationState({ root });
    if (!sat) return 0;
    console.log(saturationLine(sat));
    return 0;
}

function cmdBegin(flags) {
    const { game, root } = resolveStore(flags);
    const lane = need(flags, 'lane');
    const fixture = flags.issues != null && flags.issues !== 'false';
    const squad = readSquadJson(root);
    if (!squad) die('no squad.json — run `init` first');
    // #8295/#10461 fix 3: due is the clock OR a stamped change-trigger —
    // begin reads the SAME passState status and pulse print, so a trigger
    // opens the hat inside the clock.
    const { due, shelfDue } = passState(squad, { unheld: unheldOf(listSlices(game, { fixture, root })) });
    if (!due) die('NOT-DUE — no replan due; squad lanes take their slices');
    stampShelfDry(root, squad, shelfDue);
    const holder = directorOf(squad);
    if (holder && norm(holder) !== norm(lane)) {
        die(`lane ${holder} holds the hat (since ${squad.directing.at}) — one director at a time; take a slice instead`);
    }
    squad.directing = { lane, at: isoNow() };
    squad.passStarted = isoNow(); // #10461 fix 3: the empty-pass floor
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
    const open = listSlices(game, { fixture, root });
    // #8295: the pulse is the warden's every-10-minutes reader — it stamps the
    // dry-shelf clock here (idempotent: only when the value changes), so the
    // wait window starts on the first tick that sees the shelf low.
    const { due, next, shelfDue, clockDue, unheld, lanes } = passState(squad, { unheld: unheldOf(open) });
    stampShelfDry(root, squad, shelfDue);
    // #10461 fix 3: the warden's every-cycle reader is ALSO the change
    // watcher — it diffs the world against the last recorded pass's
    // signature and stamps the triggers the replan waits for. First
    // observation (no lastPassSig): stamp the baseline WITHOUT triggers —
    // the clock rule still applies, and the baseline exists within one
    // cycle. An unchanged world stamps nothing: it is not a trigger. The
    // stamp lands AFTER the passState call above on purpose — this line
    // reports the world as the warden last saw it, and a trigger stamped
    // here fires on the next reader (one pulse cycle of latency).
    const sig = passSig(game, squad, open, fixture);
    if (sig !== null) {
        const prevSig = squad.lastPassSig || null;
        if (!prevSig) {
            squad.lastPassSig = sig;
            writeSquadJson(root, squad);
        } else {
            const kinds = triggerKinds(prevSig, sig);
            if (kinds.length) {
                squad.pendingTriggers = { kinds, at: isoNow() };
                writeSquadJson(root, squad);
            }
        }
    }
    const held = new Set(open.map((s) => norm(s.lane)));
    const laneless = due ? [] : (squad.lanes || []).map(norm).filter((l) => l && !held.has(l));
    const director = directorOf(squad);
    // #10461 fix 3: the reason names the clock and the stamped triggers —
    // the shelf no longer votes due (it starts the #8295 wait window and
    // rides the status line). The warden's contract: `replan DUE` and
    // `director=none` stay greppable.
    const trig = squad.pendingTriggers && (squad.pendingTriggers.kinds || []).length
        ? squad.pendingTriggers.kinds.join(',') : '';
    const reason = clockDue && trig ? `clock+trigger ${trig}` : trig ? `trigger ${trig}` : 'clock';
    const parts = [
        `squad ${game}`,
        `passes=${squad.passCount || 0}`,
        `lastPass=${squad.lastPass ?? 'never'}`,
        due ? `replan DUE (${reason})` : `replan not-due (next ${next ? next.toISOString().replace(/\.\d+Z$/, 'Z') : '?'})`,
        `openSlices=${open.length}${open.length ? ` (${open.map((s) => `#${s.number}/lane ${s.lane}`).join(', ')})` : ''}`,
        `director=${director ?? 'none'}`,
    ];
    if (squad.shelfDryAt) parts.push(`shelfDryAt=${squad.shelfDryAt}`);
    if (laneless.length) parts.push(`laneless=${laneless.join(',')}`);
    // #8337: the warden's squad line says so — compact form; the digest in
    // `context` carries the per-window detail and the two laws.
    const sat = saturationState({ root });
    if (sat) parts.push(`saturation=${sat.saturated ? 'SATURATED' : 'ok'} flat ${sat.flatPasses}/${MIN_FLAT_PASSES}${sat.unassignedBetter ? ` +${sat.unassignedBetter}-BETTER-in-flight` : ''}`);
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
    // #8295: status prints the shelf beside the clock — a lane at step 1a
    // sees WHY a replan is due, and the stamp starts the wait window here too
    // (the warden's pulse may have missed ticks while the box slept).
    const { due, next, shelfDue, clockDue, unheld, lanes } = passState(squad, { unheld: unheldOf(open) });
    stampShelfDry(root, squad, shelfDue);
    // #10461 fix 3: the reason names the clock and the stamped triggers —
    // the shelf no longer votes due (fix 1's SQUADSCOUT and the #8295 wait
    // window cover the dry shelf; the replan rides the clock or a change).
    const trig = squad.pendingTriggers && (squad.pendingTriggers.kinds || []).length
        ? squad.pendingTriggers.kinds.join(',') : '';
    const reason = clockDue && trig ? `clock+trigger ${trig}` : trig ? `trigger ${trig}` : 'clock';
    console.log(`SQUAD ${game} — ${root}`);
    console.log(`formed=${squad.formed} dryRun=${squad.dryRun} replanHours=${squad.replanHours} passes=${squad.passCount}`);
    console.log(`lastPass=${squad.lastPass ?? 'never'} nextDue=${next ? next.toISOString() : 'NOW'}`);
    // #10461 done-when 2: <10 empty director passes/day — the count rides the
    // status line where step 1a reads it.
    const today = isoNow().slice(0, 10);
    const passesToday = squad.passesDate === today ? (squad.passesToday || 0) : 0;
    const emptyToday = squad.emptyPassDate === today ? (squad.emptyPassToday || 0) : 0;
    console.log(`passes/day: ${passesToday} today (${emptyToday} empty), empty total ${squad.emptyPassCount || 0}`);
    if (squad.pendingTriggers && (squad.pendingTriggers.kinds || []).length) {
        console.log(`pendingTriggers=${squad.pendingTriggers.kinds.join(',')} @ ${squad.pendingTriggers.at}`);
    }
    console.log(`shelf=${unheld ?? '?'}/${lanes} unheld slice(s)${shelfDue ? ' — low: the #8295 wait window starts; the replan rides the clock or a trigger' : ''}`);
    console.log(`director=${directorOf(squad) ?? 'none'}`);
    console.log(`plan: ${planText ? (plan.ok ? 'valid' : `INVALID (${plan.errors.length}): ${plan.errors[0]}`) : 'MISSING'}`);
    console.log(`openSlices=${open.length}${open.length ? ` (${open.map((s) => `#${s.number}/lane ${s.lane}`).join(', ')})` : ''}`);
    // #8337: the saturation state beside the shelf — a lane at step 1a sees
    // whether the squad has stopped moving while it reads the shelf.
    const sat = saturationState({ root });
    if (sat) console.log(`saturation=${saturationLine(sat)}`);
    console.log(due ? `DUE (${reason})` : 'NOT-DUE');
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
    // #8295: the shelf and the sheet, where the pass reads them.
    const open = listSlices(game, { fixture, root });
    const shelf = passState(squad, { unheld: unheldOf(open) });
    console.log(`shelf=${shelf.unheld ?? '?'}/${shelf.lanes} unheld${shelf.shelfDue ? ' — LOW: the #8295 wait window starts; the replan rides the clock or a change-trigger (#10461)' : ''}`);
    console.log(`lastSheet=${squad.lastSheet ?? 'never'} — daily sheet: \`sheet --game ${game}\` posts the last 24 h on the goal issue (once per 24 h)`);

    // #10461 fix 2: the pass's three sources, in the order the plan law reads
    // them — the goal issue in Jon's words FIRST (comments since the last
    // pass included), the gap vs the reference set SECOND, the README
    // honest-gaps list LAST. The operational state (plan, merges, slices,
    // critic, saturation, steer) follows the sources; the planning law
    // closes the digest.
    console.log('== GOAL (Jon\'s words) — source 1 ==');
    if (squad.goalIssue && !fixture) {
        const iss = ghIssue(squad.goalIssue);
        if (!iss) console.log('goal issue unreadable');
        else {
            console.log(`#${iss.number} ${iss.title} [${iss.state}]`);
            console.log(String(iss.body || '').split('\n').slice(0, 8).join('\n'));
            // #10461 fix 2: Jon's comments since the last pass ride with the
            // goal — his newest words ARE source 1, not a footnote. Bot
            // chatter (FORGE/QA/WARDEN prefixes) is filtered, as always.
            const comments = ghComments(squad.goalIssue)
                .filter((c) => !/^(FORGE \(|QA \(|WARDEN:)/.test(String(c.body || '')));
            const since = squad.lastPass ? comments.filter((c) => String(c.created_at || '') > squad.lastPass) : [];
            console.log(`comments since the last pass: ${since.length}${since.length ? '' : ' — none; his newest words stand'}`);
            for (const c of (since.length ? since : comments).slice(-3)) {
                console.log(`  ${c.created_at} ${c.user?.login}: ${String(c.body || '').split('\n')[0].slice(0, 120)}`);
            }
        }
    } else {
        console.log('none — squad not formed (dry-run); Jon\'s quoted words live in the plan\'s Goal section');
    }

    // #10461 fix 2: the reference set — the bar the live game is judged
    // against. The folder lives outside the repo (~/Dev/forge-reference/,
    // one folder per squad game, hyphens stripped — the parent README's
    // convention): CLIPS.md maps each frozen clip to the qualities it is the
    // bar for. The director plays the game BESIDE the sheets; the digest
    // names the folder and prints the map. Never fatal: a squad with no
    // reference set yet plans from the goal and the README.
    console.log('== GAP VS REFERENCE SET — source 2 ==');
    const refDir = join(process.env.HOME || '~', 'Dev', 'forge-reference', game.split('-').join(''));
    if (!existsSync(refDir)) {
        console.log(`no reference set at ${refDir} — the goal and the README carry the plan (never fatal)`);
    } else {
        console.log(refDir);
        try {
            const clipsPath = join(refDir, 'CLIPS.md');
            if (existsSync(clipsPath)) {
                console.log(readFileSync(clipsPath, 'utf8').split('\n').slice(0, 60).join('\n'));
            } else {
                const files = readdirSync(refDir).filter((f) => !f.startsWith('.') && f !== 'FROZEN' && !f.startsWith('_'));
                console.log(`no CLIPS.md — the folder holds: ${files.join(', ') || '(empty)'}`);
            }
            console.log('play the live game beside the sheets — each clip names the qualities it is the');
            console.log('bar for; the gap between what the sheets show and what the game does IS the');
            console.log('next slice\'s source.');
        } catch { console.log(`reference set unreadable at ${refDir} — never fatal`); }
    }

    // #10461 fix 2: the README honest-gaps list — the WEAKEST source, read
    // last. An empty or missing list never ends the plan: it is silence, not
    // a veto (parseGaps declines struck-through and CLOSED-marked bullets —
    // shipped work is not a gap, lib/idle.mjs's own law).
    console.log('== README GAPS — source 3 (weakest; empty never ends the plan) ==');
    // #10839 (harness): --readme points source 3 at a fixture file so a
    // selftest can run the digest against a controlled README — the live
    // honest-gaps list legitimately grows OPEN bullets as a scout logs gaps
    // (that is the system working: the digest shows them to the next pass),
    // and a selftest must not ride on that repo state.
    const readmePath = flags.readme ? flags.readme : (squad.dir ? join(ROOT, 'src', 'games', squad.dir, 'README.md') : null);
    const readmeGaps = readmePath && existsSync(readmePath) ? parseGaps(readFileSync(readmePath, 'utf8')) : [];
    if (!readmeGaps.length) console.log('no open honest-gaps list — silence, not a veto: sources 1–2 still plan the pass');
    for (const g of readmeGaps) console.log(`  - ${g.slice(0, 120)}`);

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

    console.log('== MERGED SINCE LAST PASS ==');
    const merges = mergesSince(squad.dir, squad.lastPass);
    if (!merges.length) console.log(squad.lastPass ? `none touching src/games/${squad.dir || '?'}/` : 'first pass — everything so far');
    else for (const m of merges) console.log(`  ${m}`);

    console.log('== OPEN SLICES ==');
    if (!open.length) console.log('none');
    for (const s of open) console.log(`  #${s.number} lane ${s.lane} · ${s.quality} · ${s.area}${s.run ? ` · run ${s.run}` : ''} — ${s.title.slice(0, 70)}`);
    // #8295: the filing target — every lane covered, one spare so a fast lane
    // cannot drain the shelf between replans.
    const lanesN = (squad.lanes || []).length;
    if (lanesN) {
        console.log(`file target: ${lanesN + 1} slice(s) at the next replan — every lane covered, one spare;`
            + ' file the spare `--lane any` (the first lane to free takes it; both #7558 invariants hold)');
    }

    console.log('== CRITIC ==');
    if (squad.criticIssue && !fixture) {
        const comments = ghComments(squad.criticIssue);
        const last = comments[comments.length - 1];
        console.log(last ? `#${squad.criticIssue} latest (${last.created_at}): ${String(last.body || '').split('\n').slice(0, 6).join(' / ').slice(0, 300)}`
            : `#${squad.criticIssue} has no comments yet`);
    } else {
        console.log('no critic yet (brief 5 unfiled) — the pass reads gaps from Jon\'s direction and the merged history');
    }

    // #8337: the saturation digest — the state, the trailing flat run window
    // by window, what merged across it, which qualities ever moved, and the
    // two laws when the state is SATURATED. The tool reports the data; the
    // director writes the guess on the goal issue.
    console.log('== SATURATION ==');
    const sat = saturationState({ root });
    if (!sat) console.log('no store — nothing to read');
    else {
        console.log(saturationLine(sat));
        if (!sat.passCount) console.log('no recorded passes yet — the rule needs three');
        if (sat.flatPasses > 0) {
            const run = sat.windows.slice(-sat.flatPasses);
            const silent = run.filter((w) => w.silent).length;
            console.log(`trailing flat run: passes ${run[0].pass}–${run[run.length - 1].pass} (${run.length} window(s)${silent ? `, ${silent} silent — nothing judged in them` : ''})`);
            for (const w of run.slice(-5)) {
                const words = Object.entries(w.words).map(([k, v]) => `${k}×${v}`).join(', ') || 'no verdicts';
                console.log(`  window ${w.pass}: judged ${w.judged}, BETTER ${w.better}${w.silent ? ' (silent)' : ''} — ${words}`);
            }
            const from = run[0].fromISO;
            const merges = from ? mergesSince(squad.dir, from) : [];
            console.log(`merged across the flat run (src/games/${squad.dir || '?'}/)${from ? ` since ${from}` : ' — no floor: the run starts at the first recorded pass'}: ${merges.length ? '' : 'none'}`);
            for (const m of merges) console.log(`  ${m}`);
        }
        const movedEntries = Object.entries(sat.moved || {});
        if (movedEntries.length) {
            for (const [t, iso] of movedEntries) console.log(`moved: ${t} — last BETTER ${iso}`);
        } else {
            console.log('moved: no quality has ever earned a BETTER verdict');
        }
        if (sat.unassigned) console.log(`${sat.unassigned} verdict(s) since the last record — in flight, not yet a recorded pass${sat.unassignedBetter ? `, ${sat.unassignedBetter} BETTER` : ''}`);
        const notes = [];
        if (sat.noRecord) notes.push(`${sat.noRecord} scores row(s) without a verdict record (read CAN'T TELL)`);
        if (sat.orphaned) notes.push(`${sat.orphaned} row(s) with an unreadable stamp (orphaned)`);
        if (sat.malformed) notes.push(`${sat.malformed} malformed scores line(s)`);
        if (sat.skippedSnapshots.length) notes.push(`pass snapshot(s) ${sat.skippedSnapshots.join(', ')} without a record time (skipped)`);
        if (notes.length) console.log(`store notes: ${notes.join('; ')}`);
        if (sat.saturated) {
            console.log('LAW 1 (#8337): the goal issue gets waiting-jon + ONE comment — what merged in the flat');
            console.log('  windows (above), what the critic said (the words above), and the director\'s own best');
            console.log('  guess at why. The tool reports the data; the director writes the guess.');
            console.log('LAW 2 (#8337): the next plan names what the squad NEEDS (a new run, a new reference,');
            console.log('  a decision from Jon, or to be unfocused) — never easier slices.');
        }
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

    // #10461 fix 2: the planning law closes the digest — the director reads
    // the sources above UNDER these laws, and the pass is judged by them.
    console.log('== PLANNING LAW (#10461) ==');
    console.log('sources in order: 1. the goal issue (Jon\'s words) — 2. the gap vs the reference set —');
    console.log('  3. the README gaps (weakest, never a veto). Jon\'s direction outranks anything scouting finds.');
    console.log('not manufactured: a player would notice the change, AND the slice traces to one of the three');
    console.log('  sources (a quality in CLIPS.md\'s table, a line in the README list, or Jon\'s own words).');
    console.log('never parked on Jon: no squad slice and no goal issue takes waiting-jon from the squad');
    console.log('  (one-time setup flows excepted) — a question goes through jonq ask with a default that');
    console.log('  keeps the lanes building; past the deadline the default runs and the squad keeps moving.');
    console.log('cannot name a slice? say so once with what was looked at, hand the free lanes the squad');
    console.log('  scout (the SQUADSCOUT kick) — never record an empty pass and wait for a trigger.');
    return 0;
}

// ---------- the daily sheet (#8295) ----------
// The registry's route slug for a game dir — contactsheet navigates to
// `/retrogames/<slug>` and the store only knows the dir. The `path:` window
// naming the dir's component alias is the registry's own answer (the shape
// parseRegistry reads, narrowed to dir→path).
function routeSlugForDir(dir) {
    if (!dir) return null;
    try {
        const src = readFileSync(join(ROOT, 'src', 'config', 'games.js'), 'utf8');
        const aliasDir = new Map();
        for (const m of src.matchAll(/(\w+)\s*=\s*lazy\(\(\)\s*=>\s*import\('\.\.\/games\/(\w+)'\)\)/g)) aliasDir.set(m[1], m[2]);
        for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\.\/games\/(\w+)'/g)) {
            for (const a of m[1].split(',')) {
                const name = a.trim().split(/\s+as\s+/).pop();
                if (name) aliasDir.set(name, m[2]);
            }
        }
        const starts = [];
        const re = /\n {8}path: '\/([^']+)'/g;
        let m2;
        while ((m2 = re.exec(src))) starts.push({ slug: m2[1], at: m2.index });
        for (let i = 0; i < starts.length; i += 1) {
            const end = i + 1 < starts.length ? starts[i + 1].at : src.length;
            const cm = src.slice(starts[i].at, end).match(/component:\s*(\w+)/);
            if (cm && aliasDir.get(cm[1]) === dir) return starts[i].slug;
        }
    } catch { /* registry unreadable — the heuristic below stands */ }
    return slugify(dirWords(dir));
}

// The picture half of the sheet: contactsheet.mjs (#7548) shoots the game as
// it stands — OUR OWN game only, never reference footage, the repo is public —
// and lib/sheetimage.mjs hosts the PNG (#8868: gist first, forge-telemetry
// when the gist refuses a binary) so the issue comment can embed it. Every
// failure degrades to the text sheet with a one-line note: the lines are the
// point, the picture helps Jon, and no picture may kill the post.
function sheetImage(squad, dateStr) {
    const script = join(ROOT, 'scripts', 'contactsheet.mjs');
    if (!existsSync(script)) return { note: 'contactsheet script absent — text-only sheet' };
    const slug = routeSlugForDir(squad.dir);
    if (!slug) return { note: 'no registry slug for the squad dir — text-only sheet' };
    // The name carries the squad's slug so two squads sharing a box on one
    // day never overwrite each other's capture (#8868).
    const out = join(ROOT, 'scripts', '.shots', `sheet-${slug}-${dateStr}.png`);
    try {
        execFileSync(process.execPath, [script, '--games', slug, '--out', out], {
            timeout: 180000, cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
        });
    } catch {
        return { note: 'contact sheet unavailable (dev server or Chrome down on this box?) — text-only sheet' };
    }
    if (!existsSync(out)) return { note: 'contact sheet produced no file — text-only sheet' };
    // #8868: gh >= 2.107.0 refuses a binary file in `gist create`, so the
    // gist alone can no longer carry the picture. The chain (gist →
    // forge-telemetry → give up) lives in lib/sheetimage.mjs;
    // scripts/directorcheck.mjs pins it offline.
    const hosted = hostSheetImage(out, `${slug}-${dateStr}`);
    return hosted ? { url: hosted.url } : { note: 'sheet image could not be hosted — text-only sheet' };
}

// #8295: the daily sheet — what shipped in the last 24 hours, one line each,
// on the squad's goal issue, once a day. The director runs it as part of the
// pass; the once-a-day guard (lastSheet in squad.json, through the store
// helpers — the WRITE LAW holds) makes extra passes a no-op. Fixture mode
// (--issues): compose + print + stamp, never a gh call, never a capture.
function cmdSheet(flags) {
    const { game, root } = resolveStore(flags);
    const fixture = flags.issues != null && flags.issues !== 'false';
    const squad = readSquadJson(root);
    if (!squad) { console.log(`NO-SQUAD ${root}`); return 0; }
    if (squad.lastSheet) {
        const at = Date.parse(squad.lastSheet);
        if (Number.isFinite(at) && Date.now() - at < 24 * 3600 * 1000) {
            console.log(`sheet already posted ${squad.lastSheet} — once a day; nothing to do`);
            return 0;
        }
    }
    if (!fixture && !squad.goalIssue) die('no goalIssue in squad.json — `init --goal-issue <n>` before the sheet can post');
    const dir = squad.dir || (registryEntry(game) || {}).dir || null;
    const ships = dir ? mergesSince(dir, new Date(Date.now() - 24 * 3600 * 1000).toISOString()) : [];
    const lines = ships.length ? ships.map((m) => `- ${m}`) : ['- nothing shipped in the last 24 h'];
    const dateStr = new Date().toISOString().slice(0, 10);
    let body = `**DAILY SHEET — ${squad.label || game} — ${dateStr}**\n\n`
        + `Shipped in the last 24 h${dir ? ` (origin/main, src/games/${dir}/)` : ''}:\n${lines.join('\n')}\n`;
    let imgLine = 'no';
    if (!fixture) {
        const img = sheetImage(squad, dateStr);
        if (img.url) body += `\n![${squad.label || game} as it stands](${img.url})\n`;
        if (img.note) body += `\n_${img.note}_\n`;
        imgLine = img.url ? 'yes' : `no (${img.note})`;
    }
    body += '\n_(per-change before/after shots live in each PR; the sheet is the game as it stands — #8295)_\n';
    if (fixture) {
        console.log(body);
    } else {
        ghApi([`repos/${REPO}/issues/${squad.goalIssue}/comments`, '--method', 'POST'], JSON.stringify({ body }));
        console.log(`sheet posted on #${squad.goalIssue} — ${ships.length} line(s), image: ${imgLine}`);
    }
    squad.lastSheet = isoNow();
    writeSquadJson(root, squad);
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
    case 'saturate': process.exit(cmdSaturate(flags));
    case 'begin': process.exit(cmdBegin(flags));
    case 'end': process.exit(cmdEnd(flags));
    case 'pulse': process.exit(cmdPulse(flags));
    case 'status': process.exit(cmdStatus(flags));
    case 'context': process.exit(cmdContext(flags));
    case 'sheet': process.exit(cmdSheet(flags));
    case 'dry-run': process.exit(cmdDryRun(flags));
    default:
        console.error('usage: director.mjs <init|plan|slice|record|begin|end|pulse|status|context|saturate|sheet|dry-run> --game <slug> [flags]');
        console.error('  init       [--replan-hours N] [--goal-issue N] [--lanes a,b] [--critic-issue N] [--formed]');
        console.error('  plan       --body-file <f|->');
        console.error('  slice      --lane <l> --quality <q> --area <a> --run <id> --title <t> [--evidence automated|measured --check <alias>] [--body-file <f>] [--issues]');
        console.error('  record');
        console.error('  begin      --lane <l>          (take the hat; refuses NOT-DUE or a held lock)');
        console.error('  end                                    (lift the hat without recording)');
        console.error('  pulse      [--issues]           (one warden line: passes, slices, DUE, laneless)');
        console.error('  status     [--issues]');
        console.error('  context    [--issues]');
        console.error('  saturate                                (#8337: one line — has the squad stopped moving?)');
        console.error('  sheet      [--issues]           (the daily sheet: 24 h of ships on the goal issue, once a day)');
        console.error('  dry-run    --replan-hours N --body-file <f|->');
        process.exit(2);
}
