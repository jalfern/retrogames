#!/usr/bin/env node
// DIRECTORCHECK — #7558's done-whens, one by one (#7558, brief 4/5):
//
//   "A check proves: a planning pass files no more than one slice per lane,
//    no two open slices name the same code area, and the pass makes no
//    game-code change."
//
//   1. the filing engine REFUSES a second open slice for one lane (fixture);
//   2. the filing engine REFUSES a second open slice on one code area
//      (fixture);
//   3. the pass makes no game-code change, two ways:
//      a. structural — scripts/director.mjs contains NO filesystem-write
//         call at all; every write in the engine lives in lib/squadplan.mjs's
//         store helpers, each rooted at the squad store directory;
//      b. behavioral — a full pass (init → plan → slices → record) runs
//         against a sandbox "repo" tree and a sandbox store; the repo tree
//         must come back byte-identical and the store must hold only
//         squad.json / PLAN.md / issues.json;
//   4. the plan-file shape law holds both ways (a well-formed plan passes;
//      a missing section, an unordered gap list, a lane without its slice or
//      a non-rubric quality all fail);
//   5. quality spellings fold to the rubric's canonical slugs;
//   6. LIVE re-proof where a squad store exists (~/Dev/forge-squads or
//      $FORGE_SQUADS, or --live to force): across every squad's open slices,
//      no lane holds two and no area is named twice — the invariants against
//      reality, not just the fixture;
//   7. the GRIND CITY dry-run artifact (#7558's dry-run done-when): when the
//      store carries it, its plan is valid and its first two gaps are rails
//      and grinding, then a second level — Jon's order. The ORDER binds only
//      while the store still is the rehearsal (`dryRun`); a formed squad's
//      gap order is the director's judgment (#7806).
//   8. #7806's done-when: with a pass due, exactly one squad lane directs
//      (the `directing` lock refuses a second lane, a stale hat is
//      takeable) and files at most one slice per lane; with no pass due,
//      `begin` refuses and squad lanes take their slices; the pulse line
//      reports both states — DUE, not-due with the next due time, and the
//      squad lane(s) holding no open slice while a replan is not due;
//      `init --formed` clears a dry-run's flag; pulse is fail-open (no
//      store → silence, not an error).
//   9. #8295's shelf rule + daily sheet: a replan is due on the SHELF (open,
//      claimable slices < lanes), not only the clock — a held (building) slice
//      leaves the shelf and makes the replan due even with a fresh clock; the
//      warden's first dry-shelf reader stamps `shelfDryAt` (the wait window
//      squadgate reads) and `record` clears it; the daily sheet composes and
//      stamps `lastSheet` in fixture mode and is a no-op a second time within
//      24 h. (squadcheck proves squadgate's side of the wait.)
//   10. #8294's filing law: a slice naming no quality or run is NOT filed —
//      the engine refuses `slice` without `--run` or without `--quality`,
//      refuses a hand-written body meta block without the run line, and every
//      slice it does file names its run.
//   11. #8353: PR-shaped open items are not slices — two PR-shaped items
//      carrying the squad label must not collide as lane '?', the shelf count
//      stays honest beside them, and a filing with a free lane + distinct
//      area + valid quality/run must be ACCEPTED while the real refusals
//      (lane law, area law) still fire on real slices.
//   12. #8360: REST-shaped (OBJECT) labels list too — the fixtures' string
//      labels are rewritten into the {id,name,...} shape gh actually serves,
//      and the lane law + the context digest must still see the slice; the
//      live leg compares the CLI reader's OPEN SLICES against the raw REST
//      count. A string-only `.includes(label)` filter reads the live shelf
//      empty and every filing sails through unchallenged.
//   14. #11272: a parked slice leaves the lane hold — the byLane collector
//      exempts the `parked` label (Jon's parking is not the lane's work;
//      #11167 locked lane c for a whole episode), the AREA collector is
//      untouched (the park's area stays taken), two open UNPARKED slices for
//      one lane still refuse, and the live leg carries labels so a parked
//      slice beside its lane's new slice does not fail the re-proof.
//   15. #13169: the filing window is LOCKED — two overlapping `slice`
//      filings for one lane (spawned together, window widened by
//      FORGE_SLICE_WINDOW_MS so they are provably inside it at once) end with
//      exactly one filed slice and one lane-invariant refusal, and the
//      store's slice.lock is released; without the lock both would file.
//
// The fixture proofs run everywhere (CI-safe: no gh, no store needed). The
// live proofs skip themselves when no store exists. Proven able to fail:
// breaking `checkSliceInvariants`'s lane law turns 1 red — the session that
// ships this check runs that mutation by hand and restores (LANES build
// track, "prove it can fail once"). Bypassing `withSliceLock` in cmdSlice
// turns the #13169 overlap case red the same way.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isOpenIssue } from './lib/lanes.mjs';
import { hostSheetImage, sheetTelemetryPath } from './lib/sheetimage.mjs';
import {
    QUALITIES, checkSliceInvariants, normalizeQuality, parsePlan, parseSliceMeta,
    readFixtureIssues, renderSliceMeta, sliceMetaErrors, writeFixtureIssues,
} from './lib/squadplan.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIRECTOR = join(ROOT, 'scripts', 'director.mjs');
const fails = [];
const notes = [];
const ok = (cond, what) => { if (!cond) fails.push(what); };

// ---------- helpers ----------
const run = (args, { cwd, env } = {}) => spawnSync(process.execPath, [DIRECTOR, ...args], {
    encoding: 'utf8', cwd: cwd || ROOT, env: { ...process.env, ...(env || {}) }, timeout: 60000,
});

// #13169: concurrent filings — spawnSync serializes the caller, so the
// overlap case spawns both children and awaits them together.
const runAsync = (args, { cwd, env } = {}) => new Promise((resolve) => {
    const child = spawn(process.execPath, [DIRECTOR, ...args], {
        cwd: cwd || ROOT, env: { ...process.env, ...(env || {}) },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 60000);
    child.on('close', (status) => { clearTimeout(timer); resolve({ status, stdout, stderr }); });
});

const VALID_PLAN = `# SQUAD PLAN — TEST CITY
## Goal
> The bar is the genre's best, judged on qualities, never likeness.
— source: Jon, fixture
## Gap list (ordered — index 0 is the next slice)
1. rails read as decoration — make grinding a real part of the line (quality: tricks-and-combos, area: rails-and-grinding)
2. one park only — a second level with its own lines (quality: park, area: level-geometry)
## Lanes
- no squad formed — lanes unassigned (dry-run)
## Breadth (counted, not scored)
levels: 1 · boards: 2 · riders: 1
`;

// A repo tree as one hash: every path + every file's bytes. A pass that
// writes anything under the tree changes it.
function treeHash(dir) {
    const h = createHash('sha1');
    const walk = (d) => {
        for (const name of readdirSync(d).sort()) {
            const p = join(d, name);
            h.update(`${name}:`);
            let isDir = true;
            try { readdirSync(p); } catch { isDir = false; }
            if (isDir) walk(p);
            else h.update(readFileSync(p));
        }
    };
    walk(dir);
    return h.digest('hex');
}

// ---------- 4/5. pure shape laws (fixtures only — always run) ----------
{
    const good = parsePlan(VALID_PLAN);
    ok(good.ok, `well-formed plan must pass, got: ${good.errors.join('; ')}`);
    ok(good.gaps.length === 2 && good.gaps[0].quality === 'tricks-and-combos', 'gap tags must parse');
    ok(good.breadth.levels === 1 && good.breadth.boards === 2 && good.breadth.riders === 1, 'breadth counts must parse');

    ok(!parsePlan(VALID_PLAN.replace('## Breadth (counted, not scored)\nlevels: 1 · boards: 2 · riders: 1', '')).ok,
        'a plan missing the Breadth section must fail');
    const unordered = VALID_PLAN.replace(/^2\. one park/m, '3. one park');
    ok(!parsePlan(unordered).ok, 'a gap list numbered 1,3 must fail (ordered)');
    const laneNoSlice = VALID_PLAN.replace('(quality: park, area: level-geometry)', '(quality: park, area: level-geometry, lane: e)');
    ok(!parsePlan(laneNoSlice).ok, 'a gap naming a lane with no slice must fail');
    const sliceNoLane = VALID_PLAN.replace('(quality: park, area: level-geometry)', '(quality: park, area: level-geometry, slice: #1)');
    ok(!parsePlan(sliceNoLane).ok, 'a gap naming a slice with no lane must fail');
    const badQuality = VALID_PLAN.replace('quality: park', 'quality: vibes');
    ok(!parsePlan(badQuality).ok, 'a non-rubric quality tag must fail');
    const noQuote = VALID_PLAN.replace('> The bar is the genre\'s best, judged on qualities, never likeness.', 'The bar is good.');
    ok(!parsePlan(noQuote).ok, 'a Goal without a quoted line must fail');
    const noSource = VALID_PLAN.replace('— source: Jon, fixture', '');
    ok(!parsePlan(noSource).ok, 'a Goal without a source line must fail');

    ok(normalizeQuality('Tricks & Combos') === 'tricks-and-combos', '"Tricks & Combos" must fold');
    ok(normalizeQuality('Speed and momentum') === 'momentum', '"Speed and momentum" must fold');
    ok(normalizeQuality('feedback effects') === 'feedback-effects', '"feedback effects" must fold');
    ok(normalizeQuality('breadth') === 'breadth', 'breadth must be a legal (counted) target');
    ok(normalizeQuality('vibes') === null, 'a made-up quality must not fold');

    const meta = parseSliceMeta(`body text\n\n${renderSliceMeta({ lane: 'e', quality: 'camera', area: 'camera rig', run: 'rail' })}`);
    ok(meta && meta.lane === 'e' && meta.quality === 'camera' && meta.area === 'camera rig' && meta.run === 'rail', 'slice meta must round-trip');
    ok(sliceMetaErrors({ lane: 'e' }).length === 3, 'meta missing quality+area+run must report all three (#8294)');
    ok(sliceMetaErrors({ lane: 'e', quality: 'camera', area: 'camera rig' }).some((e) => /run missing/.test(e)),
        'a meta naming no run must report the missing run (#8294 — the run is required at filing)');
    ok(sliceMetaErrors({ lane: 'e', quality: 'camera', area: 'camera rig', run: 'rail' }).length === 0,
        'a complete meta (lane, quality, area, run) must pass clean');
    ok(sliceMetaErrors(null).length === 1, 'missing meta block must be reported');

    const inv = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails' },
        { number: 2, lane: 'e', area: 'camera' },
    ]);
    ok(inv.length === 1 && /two open slices/.test(inv[0]), 'the lane invariant must fire on a duplicate lane');
    const inv2 = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails' },
        { number: 2, lane: 'f', area: 'RAILS ' },
    ]);
    ok(inv2.length === 1 && /area/.test(inv2[0]), 'the area invariant must fire on a normalized duplicate area');
    ok(checkSliceInvariants([{ number: 1, lane: 'e', area: 'rails' }, { number: 2, lane: 'f', area: 'camera' }]).length === 0,
        'distinct lanes+areas must pass clean');
    // #11272: a parked slice is Jon's parking, not the lane's work — it
    // leaves the lane hold at filing time the way #8257 leaves it at claim
    // time (shelfOpen). The AREA collector is untouched: the park's area
    // stays taken, so Jon's park can come back without colliding.
    const inv3 = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails', labels: ['parked'] },
        { number: 2, lane: 'e', area: 'camera' },
    ]);
    ok(inv3.length === 0, `a parked slice must not fire the lane invariant (#11272), got: ${inv3.join('; ')}`);
    const inv4 = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails', labels: ['parked'] },
        { number: 2, lane: 'f', area: 'RAILS ' },
    ]);
    ok(inv4.length === 1 && /area/.test(inv4[0]),
        `a parked slice's area must stay taken (#11272 — the park can come back without colliding), got: ${inv4.join('; ')}`);
    const inv5 = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails', labels: [{ id: 7, name: 'squad:test' }, { id: 8, name: 'parked' }] },
        { number: 2, lane: 'e', area: 'camera' },
    ]);
    ok(inv5.length === 0, `the REST OBJECT label shape must read as parked too (#8360 shape law, #11272), got: ${inv5.join('; ')}`);
    const inv6 = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails', labels: ['parked'] },
        { number: 2, lane: 'e', area: 'camera', labels: ['parked'] },
    ]);
    ok(inv6.length === 0, `two parked slices for one lane fire nothing (#11272), got: ${inv6.join('; ')}`);
    const inv7 = checkSliceInvariants([
        { number: 1, lane: 'e', area: 'rails', labels: ['parked'] },
        { number: 2, lane: 'e', area: 'camera' },
        { number: 3, lane: 'e', area: 'skaters' },
    ]);
    ok(inv7.length === 1 && /two open slices/.test(inv7[0]) && /#2 and #3/.test(inv7[0]),
        `the lane invariant's prove-red stays red — two UNPARKED open slices still refuse even beside a park (#11272), got: ${inv7.join('; ')}`);
}

// ---------- 1/2/3. the engine, against a fixture store ----------
const store = mkdtempSync(join(tmpdir(), 'directorcheck-store-'));
const sandbox = mkdtempSync(join(tmpdir(), 'directorcheck-sandbox-'));
const inputs = mkdtempSync(join(tmpdir(), 'directorcheck-inputs-'));
try {
    // a fake "repo" tree the pass must NEVER touch
    mkdirSync(join(sandbox, 'src', 'games', 'FakeGame'), { recursive: true });
    writeFileSync(join(sandbox, 'src', 'games', 'FakeGame', 'index.js'), '// fake game code\nexport const SHIP = 1;\n');
    writeFileSync(join(sandbox, 'package.json'), '{"name":"fake-sandbox"}\n');
    const before = treeHash(sandbox);

    // 3a. structural: director.mjs carries no fs-write call; every write in
    // the engine lives in squadplan.mjs's store helpers.
    const directorSrc = readFileSync(DIRECTOR, 'utf8');
    const WRITE_APIS = ['writeFileSync(', 'mkdirSync(', 'appendFileSync(', 'createWriteStream(', 'rmSync(', 'unlinkSync(', 'renameSync(', 'cpSync(', 'rmdirSync('];
    for (const api of WRITE_APIS) {
        ok(!directorSrc.includes(api), `director.mjs must contain no ${api.slice(0, -1)} call — writes belong to lib/squadplan.mjs's store helpers`);
    }
    const planSrc = readFileSync(join(ROOT, 'scripts', 'lib', 'squadplan.mjs'), 'utf8');
    const segments = planSrc.split(/export function (\w+)/);
    // segments: [pre, name1, body1, name2, body2, ...] — ANY function body
    // carrying a write call must be one of the store helpers, no skips: a
    // "pure" function that writes is exactly the violation to catch.
    const STORE_WRITERS = new Set(['ensureStore', 'writeSquadJson', 'writePlan', 'writeFixtureIssues', 'withSliceLock']);
    for (let i = 1; i < segments.length; i += 2) {
        const name = segments[i];
        const body = segments[i + 1] || '';
        for (const api of WRITE_APIS) {
            if (body.includes(api)) ok(STORE_WRITERS.has(name), `squadplan.mjs write (${api.slice(0, -1)}) outside the store helpers — found in "${name}"`);
        }
    }

    // 1. a slice for lane e files; a SECOND slice for lane e is refused.
    //    #8294 first: a slice naming no quality or run is NOT filed at all.
    const noRun = run(['slice', '--game', 'test-city', '--lane', 'e', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--title', 'SLICE TEST CITY: no run named', '--store', store, '--issues'], { cwd: sandbox });
    ok(noRun.status !== 0 && /--run is required/.test(noRun.stderr), `a slice with no --run must be REFUSED at filing (#8294), got status ${noRun.status}: ${noRun.stdout}${noRun.stderr}`);
    const noQuality = run(['slice', '--game', 'test-city', '--lane', 'e', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE TEST CITY: no quality named', '--store', store, '--issues'], { cwd: sandbox });
    ok(noQuality.status !== 0 && /--quality is required/.test(noQuality.stderr), `a slice with no --quality must be REFUSED at filing (#8294), got status ${noQuality.status}: ${noQuality.stdout}${noQuality.stderr}`);
    const badMetaFile = join(inputs, 'bad-meta-slice.md');
    writeFileSync(badMetaFile, 'slice body\n\n<!-- squad-slice\nlane: e\nquality: camera\narea: camera-rig\n-->\n');
    const badMeta = run(['slice', '--game', 'test-city', '--lane', 'e', '--quality', 'camera', '--area', 'camera-rig', '--run', 'rail', '--title', 'SLICE TEST CITY: body meta without run', '--body-file', badMetaFile, '--store', store, '--issues'], { cwd: sandbox });
    ok(badMeta.status !== 0 && /run missing/.test(badMeta.stderr), `a hand-written body meta naming no run must be refused (#8294), got status ${badMeta.status}: ${badMeta.stdout}${badMeta.stderr}`);
    const planFile = join(inputs, 'plan-input.md');
    writeFileSync(planFile, VALID_PLAN);
    const initR = run(['init', '--game', 'test-city', '--replan-hours', '4', '--store', store], { cwd: sandbox });
    ok(initR.status === 0, `init must succeed: ${initR.stderr}`);
    const planR = run(['plan', '--game', 'test-city', '--body-file', planFile, '--store', store], { cwd: sandbox });
    ok(planR.status === 0, `plan must succeed: ${planR.stderr}`);
    const s1 = run(['slice', '--game', 'test-city', '--lane', 'e', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE TEST CITY: rails read as decoration', '--store', store, '--issues'], { cwd: sandbox });
    ok(s1.status === 0 && /SLICE #\d+ filed/.test(s1.stdout), `first slice must file: ${s1.stdout}${s1.stderr}`);
    const s2 = run(['slice', '--game', 'test-city', '--lane', 'e', '--quality', 'camera', '--area', 'camera-rig', '--run', 'rail', '--title', 'SLICE TEST CITY: second for lane e', '--store', store, '--issues'], { cwd: sandbox });
    ok(s2.status !== 0 && /refused/.test(s2.stderr), `a second open slice for lane e must be REFUSED, got status ${s2.status}: ${s2.stdout}${s2.stderr}`);

    // 2. lane f files on a fresh area; the SAME area on lane g is refused.
    const s3 = run(['slice', '--game', 'test-city', '--lane', 'f', '--quality', 'park', '--area', 'level-geometry', '--run', 'flat', '--title', 'SLICE TEST CITY: a second level', '--store', store, '--issues'], { cwd: sandbox });
    ok(s3.status === 0, `slice on a fresh area must file: ${s3.stdout}${s3.stderr}`);
    const s4 = run(['slice', '--game', 'test-city', '--lane', 'g', '--quality', 'park', '--area', 'LEVEL geometry', '--run', 'flat', '--title', 'SLICE TEST CITY: same area again', '--store', store, '--issues'], { cwd: sandbox });
    ok(s4.status !== 0 && /refused/.test(s4.stderr), `a second open slice on one area must be REFUSED (normalized), got status ${s4.status}: ${s4.stdout}${s4.stderr}`);

    // 2b. #13169: two OVERLAPPING filings for one lane — the creation window
    //     is serialized by the store's slice lock, so exactly one files and
    //     the other refuses with the lane invariant: the overlapping pair
    //     behaves like the sequential pair above, not like two filings.
    //     FORGE_SLICE_WINDOW_MS widens the window so the two children are
    //     provably inside it at once; without the lock both would file and
    //     this case goes red (bypassed by hand at ship time, per the header).
    const raceStore = mkdtempSync(join(tmpdir(), 'directorcheck-race-'));
    try {
        run(['init', '--game', 'race-city', '--replan-hours', '4', '--store', raceStore], { cwd: sandbox });
        const filing = (lane, area, title) => runAsync(
            ['slice', '--game', 'race-city', '--lane', lane, '--quality', 'camera', '--area', area, '--run', 'rail', '--title', title, '--store', raceStore, '--issues'],
            { cwd: sandbox, env: { FORGE_SLICE_WINDOW_MS: '600' } });
        const [ra, rb] = await Promise.all([
            filing('e', 'camera-rig', 'SLICE RACE CITY: first filing'),
            filing('e', 'level-geometry', 'SLICE RACE CITY: overlapping filing'),
        ]);
        const filedA = ra.status === 0 && /SLICE #\d+ filed/.test(ra.stdout);
        const filedB = rb.status === 0 && /SLICE #\d+ filed/.test(rb.stdout);
        ok(filedA !== filedB, `exactly one of the two overlapping filings must file, got A status ${ra.status} B status ${rb.status} — the slice lock must serialize the window (#13169)`);
        const loser = filedA ? rb : ra;
        ok(loser.status !== 0 && /refused/.test(loser.stderr) && /two open slices/.test(loser.stderr),
            `the loser must refuse with the lane invariant, got status ${loser.status}: ${loser.stdout}${loser.stderr}`);
        const fxB = readFixtureIssues(join(raceStore, 'race-city'));
        ok(fxB.issues.length === 1, `the store must carry exactly one slice after the race, got ${fxB.issues.length}`);
        ok(!existsSync(join(raceStore, 'race-city', 'slice.lock')), 'the slice lock must be released after the race (#13169)');
    } finally {
        rmSync(raceStore, { recursive: true, force: true });
    }

    // 3b. behavioral: the pass completes, the sandbox tree is byte-identical,
    // and the store holds only its own files.
    const recR = run(['record', '--game', 'test-city', '--store', store], { cwd: sandbox });
    ok(recR.status === 0, `record must succeed: ${recR.stderr}`);
    const after = treeHash(sandbox);
    ok(before === after, 'a full planning pass must leave the repo tree byte-identical — the pass makes no game-code change');
    const gameStore = join(store, 'test-city');
    const storeFiles = readdirSync(gameStore).sort();
    ok(JSON.stringify(storeFiles) === JSON.stringify(['PLAN.md', 'issues.json', 'squad.json']),
        `the store must hold only its own files, got: ${storeFiles.join(', ')}`);
    const fx = readFixtureIssues(gameStore);
    ok(fx.issues.length === 2, `the fixture store must carry exactly the two filed slices, got ${fx.issues.length}`);
    ok(fx.issues.every((i) => (i.labels || []).includes('squad:test-city')), 'every slice carries its squad label');
    ok(fx.issues.every((i) => /run: [\w-]+/.test(i.body || '')), 'every filed slice names its run (#8294)');

    // status/context read the fixture store without gh.
    const stR = run(['status', '--game', 'test-city', '--store', store, '--issues'], { cwd: sandbox });
    ok(stR.status === 0 && /NOT-DUE/.test(stR.stdout), `status after record must read NOT-DUE: ${stR.stdout}${stR.stderr}`);
    const ctxR = run(['context', '--game', 'test-city', '--store', store, '--issues'], { cwd: sandbox });
    ok(ctxR.status === 0 && /OPEN SLICES/.test(ctxR.stdout) && /#9001/.test(ctxR.stdout), `context must digest the fixture slices: ${ctxR.stdout}${ctxR.stderr}`);
    ok(/no critic yet/.test(ctxR.stdout), 'context must say so when no critic exists');

    // an invalid plan never lands
    const badPlanFile = join(inputs, 'bad-plan.md');
    writeFileSync(badPlanFile, '# SQUAD PLAN — BAD\n## Goal\nno quote here\n');
    const badR = run(['plan', '--game', 'test-city', '--body-file', badPlanFile, '--store', store], { cwd: sandbox });
    ok(badR.status !== 0 && /invalid/.test(badR.stderr), `an invalid plan must be refused, got status ${badR.status}`);
} finally {
    rmSync(store, { recursive: true, force: true });
    rmSync(sandbox, { recursive: true, force: true });
    rmSync(inputs, { recursive: true, force: true });
}

// ---------- 8. #7806: the hat, the lock and the pulse ----------
// The done-when, one clause at a time, on a second fixture store:
// "with a pass due, exactly one squad lane directs and files at most one
// slice per lane; with no pass due, squad lanes take their slices; the pulse
// line reports both states."
{
    const hatStore = mkdtempSync(join(tmpdir(), 'directorcheck-hat-'));
    const hatInputs = mkdtempSync(join(tmpdir(), 'directorcheck-hatinputs-'));
    try {
        const hatPlan = join(hatInputs, 'plan.md');
        writeFileSync(hatPlan, VALID_PLAN);

        // item 4: formation ends the rehearsal — `init --formed` clears a
        // dry-run's dryRun flag instead of carrying it onto the formed squad.
        const dryR = run(['dry-run', '--game', 'hat-city', '--replan-hours', '4', '--body-file', hatPlan, '--store', hatStore]);
        ok(dryR.status === 0, `dry-run must succeed: ${dryR.stderr}`);
        const initR = run(['init', '--game', 'hat-city', '--replan-hours', '4', '--lanes', 'c,d,b', '--formed', '--store', hatStore]);
        ok(initR.status === 0, `init --formed must succeed: ${initR.stderr}`);
        const squadPath = join(hatStore, 'hat-city', 'squad.json');
        let sq = JSON.parse(readFileSync(squadPath, 'utf8'));
        ok(sq.formed === true && sq.dryRun === false, `init --formed must clear dryRun, got formed=${sq.formed} dryRun=${sq.dryRun}`);
        const setSquad = (over) => { sq = { ...sq, ...over }; writeFileSync(squadPath, `${JSON.stringify(sq, null, 2)}\n`); };

        // --- a pass DUE: exactly one lane directs ---
        setSquad({ lastPass: new Date(Date.now() - 5 * 3600 * 1000).toISOString(), passCount: 1 });
        const dueR = run(['status', '--game', 'hat-city', '--store', hatStore, '--issues']);
        ok(dueR.status === 0 && /(^|\n)DUE( |\n|$)/.test(dueR.stdout), `an old lastPass must read DUE (with a reason): ${dueR.stdout}`);
        const pulseDue = run(['pulse', '--game', 'hat-city', '--store', hatStore, '--issues']);
        ok(pulseDue.status === 0 && /replan DUE/.test(pulseDue.stdout), `pulse must report the DUE state: ${pulseDue.stdout}${pulseDue.stderr}`);

        const b1 = run(['begin', '--game', 'hat-city', '--lane', 'c', '--store', hatStore]);
        ok(b1.status === 0 && /DIRECTOR/.test(b1.stdout), `begin must take the hat when due: ${b1.stdout}${b1.stderr}`);
        const b2 = run(['begin', '--game', 'hat-city', '--lane', 'd', '--store', hatStore]);
        ok(b2.status !== 0 && /one director at a time/.test(b2.stderr), `a second lane must be refused while lane c directs, got ${b2.status}: ${b2.stderr}`);
        const b3 = run(['begin', '--game', 'hat-city', '--lane', 'c', '--store', hatStore]);
        ok(b3.status === 0, `the holder must be able to refresh its own hat: ${b3.stderr}`);

        // ... and files at most one slice per lane while directing.
        const h1 = run(['slice', '--game', 'hat-city', '--lane', 'c', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE HAT CITY: rails', '--store', hatStore, '--issues']);
        ok(h1.status === 0, `the directing pass must file lane c's slice: ${h1.stdout}${h1.stderr}`);
        const h2 = run(['slice', '--game', 'hat-city', '--lane', 'c', '--quality', 'camera', '--area', 'camera-rig', '--run', 'rail', '--title', 'SLICE HAT CITY: second for c', '--store', hatStore, '--issues']);
        ok(h2.status !== 0 && /refused/.test(h2.stderr), `at most one slice per lane, got ${h2.status}: ${h2.stdout}${h2.stderr}`);
        const h3 = run(['slice', '--game', 'hat-city', '--lane', 'd', '--quality', 'park', '--area', 'level-geometry', '--run', 'flat', '--title', 'SLICE HAT CITY: level', '--store', hatStore, '--issues']);
        ok(h3.status === 0, `a second lane files its own slice: ${h3.stdout}${h3.stderr}`);

        // a stale lock is a dead session's hat — another lane may take it.
        setSquad({ directing: { lane: 'c', at: new Date(Date.now() - 3 * 3600 * 1000).toISOString() } });
        const b4 = run(['begin', '--game', 'hat-city', '--lane', 'e', '--store', hatStore]);
        ok(b4.status === 0, `a stale hat must be takeable, got ${b4.status}: ${b4.stderr}`);

        // record completes the pass AND lifts the hat. (--issues: the record
        // stamps the pass signature, and a fixture store reads the fixture —
        // a live gh leg would stamp an empty one for this fake game.)
        const rec = run(['record', '--game', 'hat-city', '--store', hatStore, '--issues']);
        ok(rec.status === 0 && /hat lifted/.test(rec.stdout), `record must lift the hat: ${rec.stdout}${rec.stderr}`);
        sq = JSON.parse(readFileSync(squadPath, 'utf8'));
        ok(sq.directing === null && sq.passCount === 2, `record must stamp the pass and clear the hat, got directing=${JSON.stringify(sq.directing)} passCount=${sq.passCount}`);

        // #10461 fix 3: a claim is not a change — filing lane b's slice
        // stamps no trigger, and the not-due scenario below (fresh clock, no
        // triggers) holds with a wet OR dry shelf. The slice still files
        // because the pulse's `laneless` pin below needs every lane holding.
        const hb = run(['slice', '--game', 'hat-city', '--lane', 'b', '--quality', 'look', '--area', 'hud-and-feedback', '--run', 'flat', '--title', 'SLICE HAT CITY: hud', '--store', hatStore, '--issues']);
        ok(hb.status === 0, `lane b's slice must file to wet the shelf: ${hb.stdout}${hb.stderr}`);

        // --- no pass due: squad lanes take their slices ---
        const nd = run(['status', '--game', 'hat-city', '--store', hatStore, '--issues']);
        ok(/NOT-DUE/.test(nd.stdout) && /shelf=3\/3/.test(nd.stdout), `status after record (wet shelf, fresh clock) must read NOT-DUE: ${nd.stdout}`);
        const b5 = run(['begin', '--game', 'hat-city', '--lane', 'e', '--store', hatStore, '--issues']);
        ok(b5.status !== 0 && /NOT-DUE/.test(b5.stderr), `begin must refuse when no pass is due, got ${b5.status}: ${b5.stderr}`);

        // pulse reports the not-due state. With a wet shelf no squad lane is
        // idle, so the pulse carries no `laneless` field. NOTE the pulse's
        // sig-diff DID see hb's new slice and stamped `scout-added` — but
        // AFTER computing due: this line reports the world as the warden last
        // saw it, and the stamped trigger fires on the next reader (#10461
        // fix 3, one pulse cycle of latency).
        const pulseNd = run(['pulse', '--game', 'hat-city', '--store', hatStore, '--issues']);
        ok(pulseNd.status === 0 && /replan not-due/.test(pulseNd.stdout), `pulse must report the not-due state: ${pulseNd.stdout}${pulseNd.stderr}`);
        ok(!/laneless=/.test(pulseNd.stdout), `a wet shelf leaves no idle squad lane, so the pulse must carry no laneless field, got: ${pulseNd.stdout}`);

        // fail-open: no squad.json → no line at all, exit 0 (the warden's
        // own diagnostic still stands when the store is absent).
        const pulseNone = run(['pulse', '--game', 'nowhere-city', '--store', hatStore, '--issues']);
        ok(pulseNone.status === 0 && pulseNone.stdout.trim() === '', `pulse with no store must stay silent, got: ${pulseNone.stdout}${pulseNone.stderr}`);

        // end lifts a fresh hat without recording.
        setSquad({ lastPass: new Date(Date.now() - 5 * 3600 * 1000).toISOString() });
        const b6 = run(['begin', '--game', 'hat-city', '--lane', 'c', '--store', hatStore]);
        ok(b6.status === 0, `begin must work again once due: ${b6.stderr}`);
        const endR = run(['end', '--game', 'hat-city', '--store', hatStore]);
        ok(endR.status === 0 && /hat lifted/.test(endR.stdout), `end must lift the hat: ${endR.stdout}${endR.stderr}`);
    } finally {
        rmSync(hatStore, { recursive: true, force: true });
        rmSync(hatInputs, { recursive: true, force: true });
    }
}

// ---------- 9. #8295/#10461: the wait stamp, the change-triggers, the daily sheet ----------
// #10461 fix 3 superseded the shelf rule: a replan is due on the CLOCK or a
// stamped change-trigger — a squad slice merged/rejected/closed, Jon commented
// on the goal issue, or a slice added to the shelf since the last pass. An
// unchanged world is NOT a trigger, and a claim (a held slice) is not a
// change. The shelf count no longer votes due; it still starts the
// `shelfDryAt` wait window (#8295) — the window squadgate's fallback wait
// reads — and the stamp marks the dry EPISODE: an empty pass does not clear
// it (#9709 — the re-arm fenced the lanes out forever), only a state change
// (the shelf wet again) does. The warden's pulse is also the change watcher:
// it diffs the world against the last recorded pass's signature and stamps
// `pendingTriggers`; the first observation stamps the baseline WITHOUT
// triggers. The daily sheet composes without GitHub in fixture mode and posts
// at most once a day (`lastSheet`).
{
    const shelfStore = mkdtempSync(join(tmpdir(), 'directorcheck-shelf-'));
    const shelfGame = join(shelfStore, 'shelf-city');
    try {
        const squadPath = join(shelfGame, 'squad.json');
        const issuesPath = join(shelfGame, 'issues.json');
        const readSquad = () => JSON.parse(readFileSync(squadPath, 'utf8'));
        const setSquad = (over) => { const sq = { ...readSquad(), ...over }; writeFileSync(squadPath, `${JSON.stringify(sq, null, 2)}\n`); };
        // patch a fixture issue's labels — simulate a lane picking the slice up
        const patchLabels = (number, add) => {
            const fx = readFixtureIssues(shelfGame);
            const it = fx.issues.find((i) => i.number === number);
            it.labels = [...new Set([...(it.labels || []), ...add])];
            writeFileSync(issuesPath, `${JSON.stringify(fx, null, 2)}\n`);
        };

        const initR = run(['init', '--game', 'shelf-city', '--replan-hours', '4', '--lanes', 'c,d', '--formed', '--store', shelfStore]);
        ok(initR.status === 0, `init must succeed: ${initR.stderr}`);
        // a fresh clock: the last pass just happened, so the CLOCK says not due.
        setSquad({ lastPass: new Date().toISOString(), passCount: 0 });

        // Two open slices, one per lane → the shelf is WET (2 unheld of 2 lanes).
        const sc = run(['slice', '--game', 'shelf-city', '--lane', 'c', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE SHELF CITY: rails', '--store', shelfStore, '--issues']);
        ok(sc.status === 0, `lane c slice must file: ${sc.stdout}${sc.stderr}`);
        const sd = run(['slice', '--game', 'shelf-city', '--lane', 'd', '--quality', 'park', '--area', 'level-geometry', '--run', 'flat', '--title', 'SLICE SHELF CITY: level', '--store', shelfStore, '--issues']);
        ok(sd.status === 0, `lane d slice must file: ${sd.stdout}${sd.stderr}`);
        const numD = Number((sd.stdout.match(/SLICE #(\d+)/) || [])[1]);

        // wet shelf + fresh clock → NOT-DUE (the clock rule alone is satisfied).
        const wet = run(['status', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(/NOT-DUE/.test(wet.stdout) && /shelf=2\/2/.test(wet.stdout), `a wet shelf with a fresh clock must read NOT-DUE: ${wet.stdout}`);

        // A lane picks its slice up (building) → it leaves the shelf. Under
        // #10461 fix 3 a claim is NOT a change: with a fresh clock and no
        // stamped triggers the replan stays NOT-DUE at 1/2 — the shelf read
        // rides the status line, and the pulse starts the #8295 wait window.
        patchLabels(numD, ['building']);
        const held = run(['status', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(/NOT-DUE/.test(held.stdout) && /shelf=1\/2/.test(held.stdout), `a held slice must not make the replan due — a claim is not a change (#10461): ${held.stdout}`);

        // The warden's first reader stamps the dry-shelf window (#8295) and
        // the BASELINE signature — a first observation stamps no triggers,
        // the clock rule still applies (#10461 fix 3).
        const pulse = run(['pulse', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(pulse.status === 0 && /replan not-due/.test(pulse.stdout), `the first pulse must read not-due (baseline, fresh clock): ${pulse.stdout}${pulse.stderr}`);
        ok(Number.isFinite(Date.parse(readSquad().shelfDryAt)), `pulse must stamp shelfDryAt on the dry shelf, got: ${readSquad().shelfDryAt}`);
        const stampBefore = readSquad().shelfDryAt;
        const rec = run(['record', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(rec.status === 0 && readSquad().shelfDryAt === stampBefore,
            `record must NOT re-arm the dry-shelf window — the stamp survives an empty pass (#9709), got: ${readSquad().shelfDryAt} (was ${stampBefore})`);
        const pulse2 = run(['pulse', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(pulse2.status === 0 && readSquad().shelfDryAt === stampBefore,
            `the next reader must not re-stamp a surviving stamp (#9709), got: ${readSquad().shelfDryAt}`);
        ok(!readSquad().pendingTriggers,
            `an unchanged world must stamp no trigger — it is not a trigger (#10461), got: ${JSON.stringify(readSquad().pendingTriggers)}`);
        // A state change clears it: the held slice goes back on the shelf
        // (wet — 2 unheld of 2 lanes) and the next reader lifts the stamp.
        {
            const fx = readFixtureIssues(shelfGame);
            const it = fx.issues.find((i) => i.number === numD);
            it.labels = (it.labels || []).filter((l) => (l && l.name ? l.name : l) !== 'building');
            writeFileSync(join(shelfGame, 'issues.json'), `${JSON.stringify(fx, null, 2)}\n`);
        }
        const wetPulse = run(['pulse', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(wetPulse.status === 0 && readSquad().shelfDryAt === null,
            `a wet shelf must clear the stamp — the episode ended (#9709), got: ${readSquad().shelfDryAt}`);

        // --- #10461 fix 3: the close-flow — Jon's law end to end ---
        // A squad slice leaves the shelf (merged/rejected/closed): the pulse
        // that sees the change stamps the trigger AFTER computing due (this
        // tick still reports the world as last seen); the NEXT reader reads
        // the replan DUE on the trigger; record consumes it — one pass per
        // trigger, the next replan waits for the clock or a NEW change.
        {
            const fx = readFixtureIssues(shelfGame);
            const it = fx.issues.find((i) => i.number === numD);
            it.state = 'closed';
            writeFileSync(join(shelfGame, 'issues.json'), `${JSON.stringify(fx, null, 2)}\n`);
        }
        const closePulse = run(['pulse', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(closePulse.status === 0 && /replan not-due/.test(closePulse.stdout),
            `the tick that sees the close must still report the world as last seen — the trigger fires on the next reader (#10461): ${closePulse.stdout}${closePulse.stderr}`);
        const trig = readSquad().pendingTriggers;
        ok(trig && trig.kinds.some((k) => k.startsWith('slice-left')),
            `pulse must stamp the slice-left trigger, got: ${JSON.stringify(readSquad().pendingTriggers)}`);
        const duePulse = run(['pulse', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(/replan DUE \(trigger slice-left:1\)/.test(duePulse.stdout),
            `the next reader must read the replan DUE on the stamped trigger (#10461): ${duePulse.stdout}${duePulse.stderr}`);
        const stT = run(['status', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(/DUE \(trigger slice-left:1\)/.test(stT.stdout) && /pendingTriggers=slice-left:1/.test(stT.stdout),
            `status must carry the trigger reason and the pendingTriggers line (#10461): ${stT.stdout}`);
        // The record files no slice since the pass floor → EMPTY (done-when
        // 2: the count that keeps empty director passes under 10/day). The
        // old lastSliceAt makes the comparison deterministic — the whole
        // block runs inside one second, and a same-second tie would read
        // not-empty.
        setSquad({ lastSliceAt: '2020-01-01T00:00:00Z' });
        const recT = run(['record', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(recT.status === 0 && /EMPTY/.test(recT.stdout),
            `a record that filed no slice must say EMPTY (#10461 done-when 2): ${recT.stdout}${recT.stderr}`);
        const stAfter = run(['status', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(/NOT-DUE/.test(stAfter.stdout),
            `record must consume the trigger — the next replan waits for the clock or a NEW change (#10461): ${stAfter.stdout}`);
        ok(readSquad().passesToday >= 1 && readSquad().emptyPassToday >= 1,
            `the status counters must count passes and empty passes (#10461 done-when 2), got passesToday=${readSquad().passesToday} emptyPassToday=${readSquad().emptyPassToday}`);

        // --- the daily sheet: composes in fixture mode, posts once a day ---
        const sheet1 = run(['sheet', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(sheet1.status === 0 && /DAILY SHEET/.test(sheet1.stdout), `sheet must compose and print in fixture mode: ${sheet1.stdout}${sheet1.stderr}`);
        ok(Number.isFinite(Date.parse(readSquad().lastSheet)), `sheet must stamp lastSheet, got: ${readSquad().lastSheet}`);
        const sheet2 = run(['sheet', '--game', 'shelf-city', '--store', shelfStore, '--issues']);
        ok(sheet2.status === 0 && /already posted/.test(sheet2.stdout), `a second sheet within 24 h must be a no-op: ${sheet2.stdout}${sheet2.stderr}`);
    } finally {
        rmSync(shelfStore, { recursive: true, force: true });
    }
}

// ---------- 11. #8353: PR-shaped items are not slices ----------
// The REST issues endpoint serves open PRs with the squad label too; a PR
// carries no <!-- squad-slice --> meta, so the old reader mapped it to lane
// '?' — and two '?'s collided, refusing EVERY filing (pass 22, lane mini:
// #8334 × #8229 red the live leg and blocked the director's own filings).
// Proof it can fail: drop isOpenIssue from listSlices' filter — the filing
// below reds on the '?' collision (the live leg is the same shape).
{
    const prStore = mkdtempSync(join(tmpdir(), 'directorcheck-pr-'));
    try {
        const initR = run(['init', '--game', 'pr-city', '--replan-hours', '4', '--lanes', 'c,d', '--formed', '--store', prStore]);
        ok(initR.status === 0, `init must succeed: ${initR.stderr}`);
        const prGame = join(prStore, 'pr-city');
        // two PR-shaped open items with the squad label — the exact shape
        // #8334/#8229 have on the live repo: no meta block, pull_request key
        const fx = readFixtureIssues(prGame);
        fx.issues.push(
            { number: 8334, title: 'PR-shaped A: gate-blocked stage select', body: 'a PR body with no slice meta', labels: ['squad:pr-city'], state: 'open', pull_request: { url: 'https://api.github.com/repos/jalfern/retrogames/pulls/8334' } },
            { number: 8229, title: 'PR-shaped B: the linker WIP', body: 'another PR body, no meta', labels: ['squad:pr-city'], state: 'open', pull_request: { url: 'https://api.github.com/repos/jalfern/retrogames/pulls/8229' } },
        );
        writeFixtureIssues(prGame, fx);
        // the honest shelf: two PR-shaped items, zero real slices → 0/2 and
        // no lane '?' anywhere in the print (the old reader said 2/4-style
        // unheld slices with two '?' lanes)
        const st = run(['status', '--game', 'pr-city', '--store', prStore, '--issues']);
        ok(st.status === 0 && /shelf=0\/2/.test(st.stdout) && !/lane \?/.test(st.stdout),
            `status must read PR-shaped items as no-ones slices (shelf=0/2, no lane '?'), got: ${st.stdout}${st.stderr}`);
        // a filing with a free lane + distinct area + valid quality/run is
        // ACCEPTED despite the two PR-shaped open items
        const s1 = run(['slice', '--game', 'pr-city', '--lane', 'c', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE PR CITY: filed past the PRs', '--store', prStore, '--issues']);
        ok(s1.status === 0 && /SLICE #\d+ filed/.test(s1.stdout),
            `a filing must be ACCEPTED with two PR-shaped open items, got ${s1.status}: ${s1.stdout}${s1.stderr}`);
        // the real refusals still fire on real slices — the laws did not move
        const s2 = run(['slice', '--game', 'pr-city', '--lane', 'c', '--quality', 'camera', '--area', 'camera-rig', '--run', 'rail', '--title', 'SLICE PR CITY: second for lane c', '--store', prStore, '--issues']);
        ok(s2.status !== 0 && /refused/.test(s2.stderr) && /lane/.test(s2.stderr),
            `the lane law must still refuse a second slice for lane c, got ${s2.status}: ${s2.stdout}${s2.stderr}`);
        const s3 = run(['slice', '--game', 'pr-city', '--lane', 'd', '--quality', 'park', '--area', 'RAILS and grinding', '--run', 'flat', '--title', 'SLICE PR CITY: same area again', '--store', prStore, '--issues']);
        ok(s3.status !== 0 && /refused/.test(s3.stderr) && /area/.test(s3.stderr),
            `the area law must still refuse a duplicate area (normalized), got ${s3.status}: ${s3.stdout}${s3.stderr}`);
    } finally {
        rmSync(prStore, { recursive: true, force: true });
    }
}

// ---------- 12. #8360: OBJECT-shaped labels (the REST shape) list too ----------
// gh's issues endpoint serves labels as OBJECTS ({id,node_id,name,...}); the
// fixtures and older callers use plain strings. listSlices' old filter was
// `.includes(label)` — string-only — so the LIVE shelf read empty,
// checkSliceInvariants saw zero open slices, and EVERY filing was accepted
// unconditionally (the #8354 over-correction this issue records). Proof it
// can fail: restore `.includes(label)` in listSlices — the refusal below
// reds (the second slice is ACCEPTED because the shelf reads empty).
{
    const objStore = mkdtempSync(join(tmpdir(), 'directorcheck-objlabels-'));
    try {
        const initR = run(['init', '--game', 'obj-city', '--replan-hours', '4', '--lanes', 'e,f', '--formed', '--store', objStore]);
        ok(initR.status === 0, `init must succeed: ${initR.stderr}`);
        const s1 = run(['slice', '--game', 'obj-city', '--lane', 'e', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE OBJ CITY: the shelf slice', '--store', objStore, '--issues']);
        ok(s1.status === 0 && /SLICE #\d+ filed/.test(s1.stdout), `first slice must file: ${s1.stdout}${s1.stderr}`);
        const filedN = (/SLICE #(\d+)/.exec(s1.stdout || '') || [])[1];
        // rewrite the fixture's string labels into the REST OBJECT shape —
        // what ghOpenByLabel serves live ({id,node_id,name,...})
        const objGame = join(objStore, 'obj-city');
        const fx = readFixtureIssues(objGame);
        fx.issues = fx.issues.map((i) => ({
            ...i,
            labels: (i.labels || []).map((name, k) => ({ id: 5000 + k, node_id: `LAB_${name}`, name, color: '5319e7', default: false })),
        }));
        writeFixtureIssues(objGame, fx);
        // the lane law must fire on the OBJECT-shaped shelf: a second slice
        // for lane e is REFUSED (pre-fix this was ACCEPTED — empty shelf)
        const s2 = run(['slice', '--game', 'obj-city', '--lane', 'e', '--quality', 'camera', '--area', 'camera-rig', '--run', 'rail', '--title', 'SLICE OBJ CITY: second for lane e', '--store', objStore, '--issues']);
        ok(s2.status !== 0 && /refused/.test(s2.stderr),
            `a second slice for lane e must be REFUSED with REST-shaped labels (#8360), got ${s2.status}: ${s2.stdout}${s2.stderr}`);
        // the digest reader sees the same shelf
        const ctx = run(['context', '--game', 'obj-city', '--store', objStore, '--issues']);
        ok(ctx.status === 0 && filedN && ctx.stdout.includes(`#${filedN}`),
            `context must digest the OBJECT-labelled slice #${filedN}, got: ${ctx.stdout}${ctx.stderr}`);
    } finally {
        rmSync(objStore, { recursive: true, force: true });
    }
}

// ---------- 13. #8868: the sheet's picture-host chain ----------
// gh 2.107.0 refuses a binary file in `gist create` (client-side — the
// refusal reproduces on more than one box), so the daily sheet degraded to
// text-only for two days running. The chain in lib/sheetimage.mjs: gist
// first (unchanged where gh still accepts a binary), forge-telemetry's
// Contents API next (the base64 host the film strips already ride, #1132),
// and only then the text-only degrade (#8295's law: no picture may kill
// the post). Pinned offline with fake hosts — no network, no real gist, no
// repo write. Proof it can fail: make hostSheetImage return null when the
// gist leg throws instead of falling through — the second ok() below reds.
{
    const calls = [];
    const gistOk = () => { calls.push('gist'); return 'https://gist.githubusercontent.com/x/abc123/raw/p.png'; };
    const gistRefuses = () => { calls.push('gist'); throw new Error('failed to upload p.png: binary file not supported'); };
    const telOk = (t) => { calls.push(`telemetry:${t.path}`); };
    const telRefuses = (t) => { calls.push(`telemetry:${t.path}`); throw new Error('boom (HTTP 422)'); };

    // a working gist hosts the sheet untouched — telemetry never touched.
    calls.length = 0;
    const a = hostSheetImage('p.png', 'grind-city-2026-12-19', { gist: gistOk, telemetry: telOk });
    ok(a && a.url === 'https://gist.githubusercontent.com/x/abc123/raw/p.png' && calls.join(',') === 'gist',
        `a working gist must host the sheet with no fallback: ${JSON.stringify(a)} calls=[${calls}]`);

    // the gist refuses the binary → forge-telemetry hosts it under sheets/.
    calls.length = 0;
    const b = hostSheetImage('p.png', 'grind-city-2026-12-19', { gist: gistRefuses, telemetry: telOk });
    ok(b && b.url === 'https://raw.githubusercontent.com/jalfern/forge-telemetry/main/sheets/grind-city-2026-12-19.png',
        `a refused gist must fall through to forge-telemetry: ${JSON.stringify(b)}`);
    ok(calls.join(',') === 'gist,telemetry:sheets/grind-city-2026-12-19.png',
        `the fallback must upload under sheets/<slug>-<date>.png: calls=[${calls}]`);

    // both hosts refuse → null: the sheet degrades to text-only, never dies.
    calls.length = 0;
    const c = hostSheetImage('p.png', 'grind-city-2026-12-19', { gist: gistRefuses, telemetry: telRefuses });
    ok(c === null && calls.join(',') === 'gist,telemetry:sheets/grind-city-2026-12-19.png',
        `two refused hosts must degrade to null (text-only), got: ${JSON.stringify(c)} calls=[${calls}]`);

    // the key law: a crafted name can never escape sheets/ (the same law
    // telemetryPath honors for strips, #1132).
    const evil = sheetTelemetryPath('../../evil');
    ok(evil && evil.path === 'sheets/..-..-evil.png' && !evil.path.slice('sheets/'.length).includes('/'),
        `a traversal name must fold to a flat sheets/ key, got: ${JSON.stringify(evil)}`);
    ok(sheetTelemetryPath('') === null && sheetTelemetryPath(null) === null,
        `an empty name must yield no key, not a bare sheets/.png`);
    ok(sheetTelemetryPath('grind-city-2026-12-19').url.startsWith('https://raw.githubusercontent.com/jalfern/forge-telemetry/main/sheets/'),
        `the hosted URL must be the forge-telemetry raw CDN`);
}

// ---------- 14. #11272: a parked slice leaves the lane hold ----------
// Jon parked #11167 (the fourteenth park, 2026-12-25: "Stop here… keep the
// branch") — it left the shelf but kept lane c locked: the byLane collector
// counted the parked slice against the lane's one-slice hold, so every new
// filing for lane c refused (`lane "c" holds two open slices: #11167 and
// #NEW`, passes 392-393). A park is Jon's parking, not the lane's work: the
// lane must be free to take the next slice. The AREA collector is untouched —
// the park's area stays taken, so Jon's park can come back without colliding.
// Proof it can fail: drop the parked exemption from checkSliceInvariants —
// the parked filing below refuses again (the unparked pair's prove-red is
// section 1's, and stays red either way).
{
    const parkStore = mkdtempSync(join(tmpdir(), 'directorcheck-parked-'));
    try {
        const initR = run(['init', '--game', 'park-city', '--replan-hours', '4', '--lanes', 'c,d', '--formed', '--store', parkStore]);
        ok(initR.status === 0, `init must succeed: ${initR.stderr}`);
        const parkGame = join(parkStore, 'park-city');
        // lane c's slice — the shape #11167 has: open, real, then parked
        const s1 = run(['slice', '--game', 'park-city', '--lane', 'c', '--quality', 'tricks and combos', '--area', 'rails-and-grinding', '--run', 'rail', '--title', 'SLICE PARK CITY: the slice Jon parks', '--store', parkStore, '--issues']);
        ok(s1.status === 0 && /SLICE #\d+ filed/.test(s1.stdout), `first slice must file: ${s1.stdout}${s1.stderr}`);
        const parkedN = (/SLICE #(\d+)/.exec(s1.stdout || '') || [])[1];
        const fx = readFixtureIssues(parkGame);
        fx.issues = fx.issues.map((i) => (i.number === Number(parkedN) ? { ...i, labels: [...(i.labels || []), 'parked'] } : i));
        writeFixtureIssues(parkGame, fx);
        // THE FIX'S PROOF: lane c's second slice is ACCEPTED while the park
        // is open — a parked slice no longer refuses its lane's second slice
        const s2 = run(['slice', '--game', 'park-city', '--lane', 'c', '--quality', 'camera', '--area', 'camera-rig', '--run', 'rail', '--title', 'SLICE PARK CITY: lane c takes the next slice', '--store', parkStore, '--issues']);
        ok(s2.status === 0 && /SLICE #\d+ filed/.test(s2.stdout),
            `a parked slice must NOT hold its lane's slot — lane c's second slice must be ACCEPTED (#11272), got ${s2.status}: ${s2.stdout}${s2.stderr}`);
        // the area law did not move: the park's area stays taken, so Jon's
        // park can come back without colliding
        const s3 = run(['slice', '--game', 'park-city', '--lane', 'd', '--quality', 'park', '--area', 'RAILS and grinding', '--run', 'flat', '--title', 'SLICE PARK CITY: the parked slice\'s area again', '--store', parkStore, '--issues']);
        ok(s3.status !== 0 && /refused/.test(s3.stderr) && /area/.test(s3.stderr),
            `the parked slice's area must stay taken (#11272 — area collector untouched), got ${s3.status}: ${s3.stdout}${s3.stderr}`);
        // the lane invariant's prove-red stays red: an UNPARKED second slice
        // for lane c (beside the park) still refuses — s2 is now lane c's
        // open unparked slice, so a third must hit the lane law
        const s4 = run(['slice', '--game', 'park-city', '--lane', 'c', '--quality', 'look', '--area', 'look-pass', '--run', 'line', '--title', 'SLICE PARK CITY: third for lane c', '--store', parkStore, '--issues']);
        ok(s4.status !== 0 && /refused/.test(s4.stderr) && /lane/.test(s4.stderr),
            `two open UNPARKED slices for one lane must still refuse (#11272 — prove-red stays red), got ${s4.status}: ${s4.stdout}${s4.stderr}`);
    } finally {
        rmSync(parkStore, { recursive: true, force: true });
    }
}

// ---------- 6/7. live proofs where a store exists ----------
const liveFlag = process.argv.includes('--live');
const storeRoot = process.env.FORGE_SQUADS || join(process.env.HOME || '~', 'Dev', 'forge-squads');
const gh = (args) => {
    try {
        return execFileSync('gh', ['api', ...args], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    } catch { return null; }
};
let liveGames = [];
if (existsSync(storeRoot)) {
    liveGames = readdirSync(storeRoot).filter((d) => existsSync(join(storeRoot, d, 'squad.json')));
}
if (liveFlag) ok(liveGames.length > 0, '--live asked for but no squad store exists');
if (liveGames.length) {
    for (const game of liveGames) {
        const squad = JSON.parse(readFileSync(join(storeRoot, game, 'squad.json'), 'utf8'));
        const label = `squad:${game}`;
        const out = gh([`repos/jalfern/retrogames/issues?state=open&labels=${encodeURIComponent(label)}&per_page=100`]);
        if (out === null) { notes.push(`live: gh unavailable for ${game} — live re-proof skipped for it`); continue; }
        // #8353: this leg reads gh directly — drop the PR-shaped items with
        // the engine's own predicate (listSlices filters them there).
        const slices = JSON.parse(out || '[]').filter(isOpenIssue).map((i) => {
            const m = parseSliceMeta(i.body) || {};
            // #11272: labels ride along so the lane-hold exemption sees the
            // same shapes the REST serves — a parked slice (e.g. #11167) must
            // not fail this leg once its lane takes a new slice.
            return { number: i.number, lane: m.lane || '?', area: m.area || '?', labels: i.labels || [] };
        });
        const violations = checkSliceInvariants(slices);
        ok(violations.length === 0, `LIVE ${game}: ${violations.join('; ')}`);
        notes.push(`live ${game}: ${slices.length} open slice(s), invariants hold`);
        // #8360: the CLI reader (context, live mode) must agree with the raw
        // REST count — gh serves OBJECT-shaped labels, and a string-only
        // filter in listSlices reads the live shelf empty while REST carries
        // the slices. Both readers filter with isOpenIssue, so the number
        // sets must be identical.
        const ctxL = run(['context', '--game', game, '--store', storeRoot]);
        const sec = /== OPEN SLICES ==([\s\S]*?)(?=\n== |$)/.exec(ctxL.stdout || '');
        const listed = sec ? [...sec[1].matchAll(/^\s+#(\d+)/gm)].map((m) => m[1]) : [];
        const rest = slices.map((s) => String(s.number));
        ok(ctxL.status === 0 && listed.length === rest.length && rest.every((n) => listed.includes(n)),
            `LIVE ${game}: context's OPEN SLICES must match raw REST (#8360) — CLI listed [${listed.join(',')}] vs REST [${rest.join(',')}]${ctxL.status !== 0 ? ` (exit ${ctxL.status}: ${ctxL.stderr})` : ''}`);
        // 7. the GRIND CITY dry-run artifact (Jon's order, #7558 done-when)
        if (game === 'grind-city') {
            const planPath = join(storeRoot, game, 'PLAN.md');
            if (!existsSync(planPath)) { fails.push('LIVE grind-city: the dry-run store has no PLAN.md'); continue; }
            const planText = readFileSync(planPath, 'utf8');
            const p = parsePlan(planText);
            ok(p.ok, `LIVE grind-city: dry-run plan must be valid — ${p.errors.join('; ')}`);
            // Jon's rails-then-level order governed the DRY-RUN artifact. A
            // formed squad's gap order is the director's judgment (#7806 —
            // the plan is rewritten every pass), so the order proof only
            // binds while the store still is the rehearsal.
            if (squad.dryRun && p.gaps.length >= 2) {
                const g0 = p.gaps[0].text.toLowerCase();
                const g1 = p.gaps[1].text.toLowerCase();
                ok(/rail|grind/.test(g0), `LIVE grind-city: the first gap must be rails and grinding (Jon's order), got "${p.gaps[0].text}"`);
                ok(/level/.test(g1), `LIVE grind-city: the second gap must be a second level (Jon's order), got "${p.gaps[1].text}"`);
            } else if (squad.dryRun) {
                fails.push('LIVE grind-city: the dry-run plan needs at least two gaps (rails/grinding, then a second level)');
            }
        }
    }
} else if (!liveFlag) {
    notes.push('live proofs skipped — no squad store at ' + storeRoot);
}

// ---------- live write leg (#7818) ----------
// Fixture mode never touches gh, so a dead live POST path could stay dead
// silently (it did, for a whole session). This leg drives the REAL CLI
// end-to-end: a throwaway store, then `slice` in live mode — which exercises
// ghEnsureLabel + ghCreateIssue through the fixed `--input -` body path —
// against a probe slug. The scratch issue must come back labelled; it is then
// closed and the probe label deleted, so the leg is re-runnable.
if (liveFlag) {
    const probeSlug = 'directorcheck-probe';
    const probeLabel = `squad:${probeSlug}`;
    const probeStore = mkdtempSync(join(tmpdir(), 'directorcheck-live-'));
    try {
        const initR = run(['init', '--game', probeSlug, '--replan-hours', '4', '--store', probeStore]);
        ok(initR.status === 0, `live write leg: init must succeed: ${initR.stderr}`);
        const sliceR = run(['slice', '--game', probeSlug, '--lane', 'qa-probe', '--quality', 'camera',
            '--area', 'live-write-probe', '--run', 'rail', '--title', 'DIRECTORCHECK LIVE PROBE — auto-close (#7818)',
            '--store', probeStore]);
        const filed = /SLICE #(\d+) filed/.exec(sliceR.stdout || '');
        ok(sliceR.status === 0 && filed,
            `live write leg: slice must file through the live gh path: ${sliceR.stdout}${sliceR.stderr}`);
        if (filed) {
            const n = filed[1];
            const iss = gh([`repos/jalfern/retrogames/issues/${n}`]);
            const labels = iss === null ? null : (JSON.parse(iss || '{}').labels || []);
            ok(labels.some((l) => l.name === probeLabel),
                `live write leg: #${n} must carry ${probeLabel}, got: ${iss}`);
            try {
                execFileSync('gh', ['issue', 'close', n, '--repo', 'jalfern/retrogames'],
                    { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
                notes.push(`live write leg: #${n} filed through gh, labelled, closed`);
            } catch (err) {
                fails.push(`live write leg: #${n} filed but could not be closed — close it by hand: ${String(err.stderr || err.message).split('\n')[0]}`);
            }
        }
        if (gh([`repos/jalfern/retrogames/labels/${encodeURIComponent(probeLabel)}`, '--method', 'DELETE']) === null) {
            notes.push(`live write leg: probe label ${probeLabel} could not be deleted (harmless; later runs reuse it and skip label creation)`);
        }
    } finally {
        rmSync(probeStore, { recursive: true, force: true });
    }
}

// ---------- verdict ----------
for (const n of notes) console.log(`  · ${n}`);
if (fails.length) {
    console.error(`directorcheck: ${fails.length} failure(s):`);
    for (const f of fails) console.error(`  ✗ ${f}`);
    process.exit(1);
}
console.log('directorcheck: OK — #7558 done-whens proven (one slice per lane, one area per slice, no game-code change) + #7806 (one hat at a time, pulse reports both states) + #8295 (shelf rule, wait stamp, daily sheet) + #8353 (PR-shaped items are not slices) + #8360 (OBJECT-shaped labels list) + #8868 (the sheet picture-host chain: gist → forge-telemetry → text-only) + #11272 (a parked slice leaves the lane hold; its area stays taken) + #13169 (the filing window is locked: overlapping filings refuse)');
