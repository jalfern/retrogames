// SQUADPLAN — the director's plan file and slice metadata (#7558, brief 4/5).
//
// A squad's PLAN file is ONE short file per squad, not an issue thread (the
// Grind City steer thread carries 995 comments). It lives OUTSIDE every repo,
// at ~/Dev/forge-squads/<slug>/PLAN.md, so every lane session on mac-studio
// reads the same copy without a fetch and the public repo never carries it.
// Squad state (squad.json) sits beside it. The director REWRITES the plan
// every replanHours; this module is the shape law both writer and reader
// honor:
//
//   PLAN.md must carry four sections — Goal (a quoted line + a source line),
//   an ORDERED Gap list (index 0 is the next slice), Lanes, and Breadth
//   (levels/boards/riders — counted, not scored, per the rubric). A gap that
//   names a lane must name its slice; a gap that names a slice must name its
//   lane. Quality tags must be rubric qualities (or `breadth`).
//
//   A slice issue carries a machine-readable meta block:
//     <!-- squad-slice
//     lane: e
//     quality: tricks-and-combos
//     area: rails-and-grinding
//     run: rail            <- REQUIRED (#8294): the recorded run that shows the change
//     -->
//   The area is the code-area key: no two OPEN slices of a squad may name the
//   same area, and no lane may hold two open slices — the filing engine
//   (scripts/director.mjs) refuses both at creation time, and
//   scripts/directorcheck.mjs proves the refusal and re-proves it live.
//   #11272: a slice carrying the `parked` label is Jon's parking, not the
//   lane's work — it leaves the LANE hold (the shelf already does at claim
//   time, #8257); its AREA stays taken, so the park can come back without
//   colliding.
//
// EVERY filesystem write in the director lives in this module's store
// helpers, rooted at the squad store directory — the engine in
// scripts/director.mjs never writes a byte of its own (that is the structural
// half of "the pass makes no game-code change", #7558 done-when; the
// behavioral half is directorcheck's sandbox proof).
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// #11272: the parked-label read for checkSliceInvariants. lanes.mjs's `has`
// is the canonical shape law (plain strings AND the REST OBJECT
// {id,name,...} shape — #8360), but squadplan stays a LEAF module: the
// forge-merge sandboxes (criticcheck's buildSandbox, mergecheck's replay)
// copy squadplan.mjs alone, so an in-repo import here would break every
// sandboxed gate replay. The shape logic is one line and the contract is
// stable; keep the two in sync if the shape law ever moves.
const hasLabel = (s, name) => (s.labels || []).some((l) => (typeof l === 'string' ? l : l && l.name) === name);

export const DEFAULT_STORE_ROOT = join(process.env.HOME || '~', 'Dev', 'forge-squads');

// The rubric's eight qualities plus breadth (counted, not scored — Jon's
// rubric, ~/Dev/infra/platforms/forge-squads.md, accepted 2026-12-14).
// Keys are canonical slugs; values are the spellings a director may type.
export const QUALITIES = {
    'skater-animation': ['skater animation', 'animation', 'skater-animation'],
    'board': ['board'],
    'camera': ['camera'],
    'park': ['park'],
    'momentum': ['speed and momentum', 'momentum', 'speed'],
    'tricks-and-combos': ['tricks and combos', 'tricks & combos', 'tricks-and-combos', 'tricks'],
    'look': ['look'],
    'feedback-effects': ['feedback effects', 'feedback-effects', 'effects'],
    'breadth': ['breadth'],
};

export const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

// Slug law: "GrindCity", "GRIND CITY", "grind city" and "grind-city" are one
// game. The store dir is the hyphen slug.
export const slugify = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// "GrindCity" -> "grind city" for registry label matching (idle.mjs dirWords).
export const dirWords = (dir) => norm(String(dir || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2'));

export function normalizeQuality(q) {
    const n = norm(q).replace(/&/g, 'and');
    for (const [slug, variants] of Object.entries(QUALITIES)) {
        if (variants.some((v) => norm(v) === n) || slug === n) return slug;
    }
    return null;
}

// The area is a code-area key, compared normalized: no two open slices of a
// squad may carry the same one (done-when #7558). Case, dashes and spacing
// all fold — "LEVEL geometry", "level-geometry" and "level  geometry" are
// one area.
export const normArea = (a) => norm(String(a || '').replace(/[-–—]/g, ' '));

// ---------- slice meta block ----------
// <!-- squad-slice ... --> with `key: value` lines. The meta block is the
// law; the prose is for humans.
export function parseSliceMeta(body) {
    const m = String(body || '').match(/<!--\s*squad-slice\s*\n([\s\S]*?)-->/);
    if (!m) return null;
    const meta = {};
    for (const line of m[1].split('\n')) {
        const kv = line.match(/^\s*([\w-]+)\s*:\s*(.*)$/);
        if (kv) meta[kv[1]] = kv[2].trim();
    }
    return meta;
}

export function renderSliceMeta({ lane, quality, area, run = '', evidence = '', check = '' }) {
    const runLine = run ? `\nrun: ${run}` : '';
    // #8342/#8459: the automated-evidence class — a DOM slice names the check
    // that is its judgment instead of the canvas pair-leg it cannot show.
    const evidenceLine = evidence ? `\nevidence: ${evidence}` : '';
    const checkLine = check ? `\ncheck: ${check}` : '';
    return `<!-- squad-slice\nlane: ${lane}\nquality: ${quality}\narea: ${area}${runLine}${evidenceLine}${checkLine}\n-->`;
}

export function sliceMetaErrors(meta) {
    const errs = [];
    if (!meta) return ['no <!-- squad-slice --> meta block in the body'];
    if (!meta.lane) errs.push('meta: lane missing');
    if (!meta.quality) errs.push('meta: quality missing');
    else if (!normalizeQuality(meta.quality)) errs.push(`meta: quality "${meta.quality}" is not a rubric quality (${Object.keys(QUALITIES).join(', ')}) or breadth`);
    if (!meta.area) errs.push('meta: area missing');
    // #8294 (Jon, 2026-12-16): the `run:` line is REQUIRED — every slice names
    // the recorded run that shows its change, and the critic passes it only
    // when its named quality is visibly better ON that run. A slice without
    // one is not filed; the director fixes it first. Shape is checked here,
    // membership never: the set grows when a PR adds a pad stream to the
    // recorder's RUNS.
    if (!meta.run || !String(meta.run).trim()) {
        errs.push('meta: run missing — name the recorded run that shows the change (flat, rail, flip, ramp, line, or a stream a PR added) (#8294)');
    } else if (!/^[\w-]+$/.test(String(meta.run).trim())) {
        errs.push(`meta: run "${meta.run}" is not a run id (word chars and dash)`);
    }
    // #8342/#8459: the automated-evidence class. Optional — a slice without
    // it is judged on the canvas pair-leg as today — but when named it must
    // be one of the two classes the gate knows (automated: #8342; measured:
    // #8522 item 4 — a slice whose change is a measured number), and it must
    // name the check that runs.
    if (meta.evidence != null && String(meta.evidence).trim() !== '') {
        const cls = String(meta.evidence).trim().toLowerCase();
        if (!['automated', 'measured'].includes(cls)) {
            errs.push(`meta: evidence "${meta.evidence}" is not a known evidence class (only "automated" — #8342, or "measured" — #8522)`);
        } else if (!meta.check || !/^[\w:-]+$/.test(String(meta.check).trim())) {
            errs.push(`meta: evidence ${cls} needs \`check: <npm alias>\` — the check that is the judgment (#8342; #8522 item 4)`);
        }
    }
    return errs;
}

// ---------- invariants over a set of slices ----------
// slices: [{number, lane, area, labels?}] — the two open-slice laws, as
// violations. #11272: a slice carrying the `parked` label is Jon's parking,
// not the lane's work — it leaves the shelf at claim time (#8257, shelfOpen)
// and must leave the LANE hold here too, or one park locks its lane out of
// squad work indefinitely (#11167 locked lane c for a whole episode). The
// AREA collector is untouched: the park's area stays taken, so Jon's park can
// come back without colliding. `labels` is optional — callers that predate
// #11272 pass plain {number, lane, area} and read as unparked.
export function checkSliceInvariants(slices) {
    const violations = [];
    const byLane = new Map();
    const byArea = new Map();
    for (const s of slices) {
        const lane = norm(s.lane);
        const area = normArea(s.area);
        if (!hasLabel(s, 'parked')) {
            if (byLane.has(lane)) violations.push(`lane "${lane}" holds two open slices: #${byLane.get(lane)} and #${s.number}`);
            else byLane.set(lane, s.number);
        }
        if (byArea.has(area)) violations.push(`area "${area}" named by two open slices: #${byArea.get(area)} and #${s.number}`);
        else byArea.set(area, s.number);
    }
    return violations;
}

// ---------- pass timing + the hat (#7806, #8295) ----------
// Moved out of director.mjs so squadgate shares the SAME laws at claim time —
// gate and engine must never disagree about due-ness or the hat. One director
// at a time: `begin` writes squad.json's `directing` lock; a lock older than
// this is a dead session's hat and may be taken over — the same shape as the
// liveness namespace's timeouts, sized to a replan scale.
export const DIRECT_LOCK_MS = 2 * 3600 * 1000;

// When is the next replan due? Shared by status/begin/pulse (#7806 done-when)
// and by squadgate's fallback wait (#8295). #10461 fix 3: a replan is due when
// the CLOCK says so OR a stamped change-trigger is pending — a squad slice
// merged/rejected/closed, Jon commented on the goal issue, or a slice added to
// the shelf since the last pass (`squad.pendingTriggers`, stamped by the
// warden's pulse that sees the change). An unchanged world is NOT a trigger:
// the shelf count alone no longer votes due — it feeds the dry-shelf stamp
// (#8295/#9709, which squadgate's fallback wait reads) and the status line,
// and a lane draining the shelf by CLAIMING slices (the squad is moving)
// rides the clock. `unheld: null` (the count is unknown) keeps the shelf read
// silent.
export function passState(squad, { unheld = null, now = Date.now() } = {}) {
    let clockDue = true;
    let next = null;
    if (squad.lastPass) {
        next = new Date(new Date(squad.lastPass).getTime() + (squad.replanHours || 4) * 3600 * 1000);
        clockDue = now >= next.getTime();
    }
    const lanes = (squad.lanes || []).length;
    const shelfDue = unheld != null && lanes > 0 && unheld < lanes;
    const kinds = (squad.pendingTriggers && squad.pendingTriggers.kinds) || [];
    return { due: clockDue || kinds.length > 0, next, clockDue, shelfDue, triggerDue: kinds.length > 0, unheld, lanes };
}

// The lane holding the hat right now, or null (a stale lock is no one's).
export function directorOf(squad, now = Date.now()) {
    const d = squad && squad.directing;
    if (!d || !d.lane) return null;
    const at = new Date(d.at).getTime();
    if (!Number.isFinite(at) || now - at >= DIRECT_LOCK_MS) return null;
    return d.lane;
}

// ---------- the plan file ----------
export const PLAN_SECTIONS = ['## Goal', '## Gap list', '## Lanes', '## Breadth'];

// Parse the four required sections. Returns {ok, errors, gaps, goal, breadth}.
export function parsePlan(text) {
    const t = String(text || '');
    const errors = [];
    const sections = {};
    for (const name of PLAN_SECTIONS) {
        const i = t.indexOf(name);
        if (i < 0) { errors.push(`missing section: ${name}`); continue; }
        const rest = t.slice(i + name.length);
        const next = PLAN_SECTIONS.map((n) => rest.indexOf(n)).filter((j) => j >= 0).sort((a, b) => a - b)[0];
        sections[name] = (next == null ? rest : rest.slice(0, next)).trim();
    }
    // Goal: a quoted line (Jon's words) and a source line.
    if (sections['## Goal']) {
        if (!/^>\s+\S/m.test(sections['## Goal'])) errors.push('Goal section needs a quoted line (> …) — Jon\'s words');
        if (!/^\s*[—-]\s*source\s*:/mi.test(sections['## Goal'])) errors.push('Goal section needs a "— source:" line naming where Jon\'s words come from');
    }
    // Gap list: numbered, ordered; each entry may carry (quality: …, area: …,
    // lane: …, slice: #n) tags. Lane and slice link both ways.
    const gaps = [];
    if (sections['## Gap list']) {
        const lines = sections['## Gap list'].split('\n');
        let n = 0;
        for (const line of lines) {
            const m = line.match(/^\s*(\d+)\.\s+(.*)$/);
            if (!m) continue;
            n += 1;
            if (Number(m[1]) !== n) errors.push(`gap list must be ordered 1..n — found ${m[1]} where ${n} was expected`);
            const tag = (key) => {
                const km = m[2].match(new RegExp(`${key}:\\s*([^,)]+)`, 'i'));
                return km ? km[1].trim() : null;
            };
            const quality = tag('quality');
            const area = tag('area');
            const lane = tag('lane');
            const slice = tag('slice');
            if (quality && !normalizeQuality(quality)) errors.push(`gap ${n}: quality "${quality}" is not a rubric quality or breadth`);
            if (lane && !slice) errors.push(`gap ${n}: names lane "${lane}" but no slice — a lane's slice must be filed before the plan says the lane is on it`);
            if (slice && !lane) errors.push(`gap ${n}: names slice ${slice} but no lane`);
            gaps.push({ order: n, text: m[2].replace(/\s*\((?:quality|area|lane|slice):[^,)]+\)/gi, '').trim(), quality, area, lane, slice });
        }
        if (gaps.length === 0) errors.push('gap list is empty — a plan with no gaps plans nothing');
    }
    // Lanes: at least one line (assignment or an honest "unassigned").
    if (sections['## Lanes'] && !sections['## Lanes']) errors.push('Lanes section is empty');
    // Breadth: the three counted numbers.
    const breadth = {};
    if (sections['## Breadth']) {
        for (const key of ['levels', 'boards', 'riders']) {
            const bm = sections['## Breadth'].match(new RegExp(`${key}\\s*[:=]\\s*(\\d+)`, 'i'));
            if (!bm) errors.push(`Breadth section needs a "${key}: <count>" number (counted, not scored)`);
            else breadth[key] = Number(bm[1]);
        }
    }
    return { ok: errors.length === 0, errors, gaps, goal: sections['## Goal'] || null, breadth };
}

// ---------- the store: every write the director makes ----------
// Rooted at the squad store dir, always. squad.json and PLAN.md live here;
// fixture mode keeps its fake GitHub in <root>/issues.json so even the test
// double is store-rooted (directorcheck's static proof depends on it).
export function storeRoot(game, { root } = {}) {
    return join(root || process.env.FORGE_SQUADS || DEFAULT_STORE_ROOT, slugify(game));
}

export function ensureStore(root) {
    if (!existsSync(root)) mkdirSync(root, { recursive: true });
    return root;
}

export function readSquadJson(root) {
    const p = join(root, 'squad.json');
    if (!existsSync(p)) return null;
    try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
}

export function writeSquadJson(root, squad) {
    ensureStore(root);
    writeFileSync(join(root, 'squad.json'), `${JSON.stringify(squad, null, 2)}\n`);
    return join(root, 'squad.json');
}

export function readPlan(root) {
    const p = join(root, 'PLAN.md');
    return existsSync(p) ? readFileSync(p, 'utf8') : null;
}

export function writePlan(root, text) {
    ensureStore(root);
    writeFileSync(join(root, 'PLAN.md'), text.endsWith('\n') ? text : `${text}\n`);
    return join(root, 'PLAN.md');
}

// Fixture GitHub — <root>/issues.json, shaped {next: n, issues: [...]}.
export function readFixtureIssues(root) {
    const p = join(root, 'issues.json');
    if (!existsSync(p)) return { next: 9001, issues: [] };
    try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return { next: 9001, issues: [] }; }
}

export function writeFixtureIssues(root, store) {
    ensureStore(root);
    writeFileSync(join(root, 'issues.json'), `${JSON.stringify(store, null, 2)}\n`);
}

// #13169: the slice-filing window is a read → check → create sequence, and
// two filings overlapping inside it both read a world where the other's
// slice does not exist yet — the creation-time invariants (#8294) pass twice
// and a lane-meta pair the engine promised to refuse ships (observed twice:
// #13122+#13123 2 s apart, #13156+#13157 4 s apart, both meta'd to one lane).
// This lock serializes the window per squad store: a filing holds
// <root>/slice.lock from its first listSlices read to its last write, so the
// next filing's read necessarily sees the previous filing's slice and refuses
// with the normal invariant message — the overlapping case behaves exactly
// like the sequential one. The lock carries pid+timestamp; a crashed filer's
// lock is stolen (dead pid immediately; an unreadable lock only once it is
// older than SLICE_LOCK_STEAL_GRACE_MS — a lock seconds old is some filer's,
// even mid-create, never on content alone; age past SLICE_LOCK_STALE_MS is
// the hung-holder net — the same posture as the director hat's takeover,
// #7806). A waiter past SLICE_LOCK_WAIT_MS throws instead of filing blind:
// refusing is always safe.
export const SLICE_LOCK_WAIT_MS = 150 * 1000;
export const SLICE_LOCK_STALE_MS = 5 * 60 * 1000;
export const SLICE_LOCK_STEAL_GRACE_MS = 5 * 1000;

const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

export function withSliceLock(root, fn, { waitMs = SLICE_LOCK_WAIT_MS, staleMs = SLICE_LOCK_STALE_MS } = {}) {
    ensureStore(root);
    const lockPath = join(root, 'slice.lock');
    const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
    const t0 = Date.now();
    for (;;) {
        let fd;
        try {
            fd = openSync(lockPath, 'wx');
        } catch (err) {
            if (err.code !== 'EEXIST') throw err;
            let pid = 0;
            let tsAge = NaN;
            let fileAge = NaN;
            try {
                const [p, ts] = readFileSync(lockPath, 'utf8').trim().split(/\s+/);
                pid = Number(p);
                tsAge = Date.now() - Number(ts);
            } catch { /* empty — the holder may be between openSync and its write */ }
            try { fileAge = Date.now() - statSync(lockPath).mtimeMs; } catch { fileAge = 0; }
            // a NEGATIVE age is the freshest lock there is: APFS mtimes carry
            // sub-millisecond precision while Date.now() is millisecond-wide,
            // so a lock created in the current millisecond can stat a hair
            // into the future — it is the holder's, mid-create, never stolen
            const fresh = fileAge < SLICE_LOCK_STEAL_GRACE_MS;
            // a dead pid is dead at any age; an unreadable lock is only
            // stealable once the grace has passed; a readable-but-old stamp
            // is the hung-holder net
            const stale = (pid > 0 && !pidAlive(pid))
                || (!fresh && (!(pid > 0) || !(Number.isFinite(tsAge) && tsAge <= staleMs)));
            if (stale) {
                try { rmSync(lockPath, { force: true }); } catch { /* another stealer got there first */ }
                continue;
            }
            if (Date.now() - t0 > waitMs) {
                throw new Error(`slice filing busy — another filing has held ${lockPath} for over ${Math.round(waitMs / 1000)}s; nothing was filed, retry`);
            }
            sleepSync(200);
            continue;
        }
        try { writeFileSync(fd, `${process.pid} ${Date.now()}\n`); } finally { closeSync(fd); }
        // process.exit (a die() inside the window) and uncaught throws skip
        // the finally below, so the 'exit' hook is the release that survives
        // them — the lock never outlives the filer that took it
        const release = () => { try { rmSync(lockPath, { force: true }); } catch { /* already gone */ } };
        process.once('exit', release);
        try {
            return fn();
        } finally {
            process.removeListener('exit', release);
            release();
        }
    }
}
