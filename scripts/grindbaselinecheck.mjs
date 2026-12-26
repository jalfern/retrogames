// grindbaselinecheck — #7780 (SQUADS 2/5), done-when per Jon's answer B on
// #7853 (2026-12-15): cross-session SIM-HASH identity (hard) plus in-session
// frame determinism (hard — the recorder re-grabs each mark over a 120 ms
// hold; the frozen-frame door must make the held draw a byte no-op), while
// the cross-session CAPTURE residual is reported per run (advisory: pixel
// decode via scripts/lib/pngdiff.mjs) and any frame pair that diverges
// whole-frame (>= 25% of pixels over thr 8) raises an `unstable-capture`
// flag — a warning, never a FAIL: presentation-side state the sim-only door
// key cannot see races on real-time boxes, and the sim hash is the proof.
// The residual is reported per run as max AND mean (#7853 answer B).
// It also proves the critic-input shape (12 frames + sheet + pad stream +
// trace per run per camera) and reports the feature counters each run showed.
//   node scripts/grindbaselinecheck.mjs [--full] [--cross <ref>]
// --full records every run in the list instead of the one fast run. --cross records
// the outdir B side at <ref> instead and asserts the sides DIFFER in sim
// hash — the comparator's prove-red: a different commit must never read as
// the same route.
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, rmSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { compare } from './lib/pngdiff.mjs'

const REPO = resolve(dirname(new URL(import.meta.url).pathname), '..')
const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null }
const full = args.includes('--full')
const cross = opt('--cross')
// #9543: the ladder's last two cards join the full set (the breadth law's own
// coverage — measured, not claimed), and --runs re-records only the named runs
// (the barNote idiom: "re-record both sides with --runs yards").
const runs = opt('--runs') || (full ? 'flat,rail,flip,ramp,line,bar,quarry,yards,amphitheatre' : 'flat')
const ROOT = '/tmp/forge/grindbaseline-check'
const A = join(ROOT, 'a'), B = join(ROOT, 'b')
rmSync(A, { recursive: true, force: true }); rmSync(B, { recursive: true, force: true })

// #7780 item 2: between the runs they must show flat-ground riding, a rail
// grind, a flip trick with its landing, a ramp or transition, a full line
// at speed, and the bar detour's steel ride (#8096). The counters the drive
// measured assert each law, so coverage is checked, not hoped for: flat
// shows NO grind and NO flip (pure riding), rail shows grind ticks, flip
// shows flip ticks, ramp shows transition slope AND air (the kicker), line
// shows the win line's speed and distance, bar shows the detour's grind.
const COVERAGE = {
    flat: (s) => s.grind === 0 && s.flip === 0,
    rail: (s) => s.grind > 0,
    flip: (s) => s.flip > 0,
    ramp: (s) => s.slope > 0 && s.airTicks > 0,
    line: (s) => s.maxSpeed >= 9 && s.dist > 100,   // #9258 re-ground: the re-cut line measures maxSpeed 9.65 / dist 137.4 (the >= 10 floor predates the #8520 fold — the #8694 freeze already measured 9.81 on the shipped sim, under it); the win line's speed and distance stand
    ladder: (s) => s.deepManual >= 1080 && s.manualTicks > 0,   // #8097: THE PIVOT's climb — the chip really showed MANUAL 1080 while the steer was held
    bar: (s) => s.grind > 0,   // #8096: the bar detour — the mark window seats ON the steel (1179 is the latch tick — the sheet shows the ride); the run's grind counter is the proof the steel was ridden (the tour's later rails add to it — the detour is the seated feature, not the only one)
    roster: (s) => s.manualTicks > 0 && s.deepManual >= 720 && s.grind === 0,   // #8220: THE LINKER carries the manual — the hold really ran (manualTicks: the held steer's own counter) and the chip really showed the Linker's ceiling MANUAL 720; no steel (the run shows the verb, not the spot line the dead railWindow sig rode)
    quarry: (s) => s.stage === 9 && s.dist > 60 && s.maxSpeed > 6 && s.grind > 0,   // #11372 re-cut: the run rides the bench LINE, not the plunge — stage 9 seated on the reset (the east leg's law), 86.1 m of ride at family speed (max 6.51 on the axis — the bench line never needs the pit's plunge; the old v5 cruise measured 14.03 on the capstone's flow line), and the grind counter is the line's OWN proof (48 on the stream's sample lattice — 409 per-tick grind ticks on four rails measured headless; the old v5 cruise rode grind=0 and this floor catches it). The floors catch a frozen run (dist ~0, maxSpeed ~3 at spawn) or an unseated one (stage ≠ 9); the grind floor catches a run that rolls the ground instead of riding the steel
    yards: (s) => s.stage === 13 && s.dist > 50 && s.maxSpeed > 7,   // #9543: the same law on the ladder's last card — stage 13, dist 60 and max speed 8.79 measured on the #9575 re-recorded apron cruise; the run #9266's verdict barNote asked for and the recording never carried
    amphitheatre: (s) => s.stage === 16 && s.dist > 30 && s.maxSpeed > 6,   // #11378: the bowl's OWN line — stage 16 seated on the reset, 37 m of ride measured (the diameter crossing, the five tiers pumped to the rim at y 4.5, the 51-tick flight and the bound sit), max speed 7.34 (the pump's held 6.5 + the rim launch's build — the family window). Zero grinds is the line's own shape, not a miss: the stage rail sits west of the seat and the line rides east away from it (measured headless at seed 7). The floors catch a frozen run (dist ~0) or an unseated one (stage ≠ 16); the speed floor catches a crawl up the tiers
    east: (s) => s.stage === 6 && s.dist > 52 && s.maxSpeed >= 6 && s.maxSpeed <= 14.5,   // #9562 judgment: the district stream RIDES the district ground — stage 6 seated on the reset (the east leg's law, the same measured counter the quarry leg asserts) and 52+ m of ride at family speed. Measured headless against the coast sim (the #9575 re-recorded v5 stream, seed 7, stage 6): path 103 m, x 28.36→68.00 with 547/760 ticks past the old ±52 seam, maxSpeed 9.59, zero bails — y tracks the drawn ground (-0.39→6.00), no fall through the old void. The floors catch a frozen run (dist ~0), an unseated one (stage ≠ 6) or a void fall that ends the ride early; the ceiling catches a physics regression past the family window (MAXV 14.0, the quarry's 14.03 plunge margin). east2/east3 share the seat and the stream — the cards differ, the ground ride is this law's.
}

const port = process.env.DEV_PORT || ''
const portArg = port ? ['--port', port] : []
const record = (out, target) => {
    const r = spawnSync('node', [join(REPO, 'scripts/grindbaseline.mjs'), target || REPO, out, '--runs', runs, ...portArg], { cwd: REPO, stdio: 'inherit' })
    if (r.status !== 0) { console.log(`FAIL: recorder exited ${r.status} for ${out}`); process.exit(1) }
}
record(A, null)
record(B, cross)

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const fail = []
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}: ${msg}`); if (!cond) fail.push(msg) }
const unstable = []

// The recorder names the sha dir after the target repo's HEAD (grindbaseline
// :649) — read THAT dir, never readdirSync[0]: a parallel lane's run sharing
// this ROOT can leave an older sha dir behind that sorts first (2026-12-26: a
// yards check silently read a viaduct recording and PASSed on the wrong
// evidence — the recorder's own subject line said 1/12 while the check said
// 12/12). A missing dir now fails loud instead of reading a stranger's.
const headSha = (dir) => spawnSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim()
const shaA = headSha(REPO)
const shaB = headSha(cross || REPO)
ok(existsSync(join(A, shaA)) && existsSync(join(B, shaB)), `both outdirs hold the recorded sha dir (${shaA} / ${shaB})`)
if (cross) ok(shaA !== shaB, 'cross mode: the two sides are different commits')
const dirs = (root, sha) => readdirSync(join(root, sha)).filter((d) => d.startsWith('run-')).sort()
const dA = dirs(A, shaA), dB = dirs(B, shaB)
const runIds = runs.split(',')
ok(dA.length === runIds.length * 2, `${dA.length} run/cam dirs in A (expect ${runIds.length * 2})`)
ok(JSON.stringify(dA) === JSON.stringify(dB), 'B recorded the same run/cam dirs')

for (const d of dA) {
    const pa = join(A, shaA, d), pb = join(B, shaB, d)
    const frames = readdirSync(pa).filter((f) => f.startsWith('frame-')).sort()
    ok(frames.length === 12, `${d}: 12 frames (got ${frames.length})`)
    ok(existsSync(join(pa, 'sheet.png')) && existsSync(join(pb, 'sheet.png')), `${d}: sheet.png on both sides`)
    const padsA = readFileSync(join(pa, 'pads.txt'), 'utf8')
    ok(padsA.length > 0 && padsA === readFileSync(join(pb, 'pads.txt'), 'utf8'), `${d}: pad stream identical`)
    const ta = JSON.parse(readFileSync(join(pa, 'trace.json'), 'utf8'))
    const tb = JSON.parse(readFileSync(join(pb, 'trace.json'), 'utf8'))
    ok(ta.hashes.length === 12 && ta.trace.length > 0 && tb.hashes.length === 12 && tb.trace.length > 0, `${d}: trace has 12 mark hashes + samples on both sides`)
    // hard 1: sim identity — the sim is a pure function of (seed, pads, commit)
    const hashesSame = JSON.stringify(ta.hashes) === JSON.stringify(tb.hashes)
    if (cross) ok(!hashesSame, `${d}: sim hashes DIFFER across commits (prove-red)`)
    else ok(hashesSame, `${d}: sim hashes identical across two sessions`)
    // hard 2: in-session frame determinism — held draws repaint nothing
    const heldOk = (t) => Array.isArray(t.heldStable) && t.heldStable.length === 12 && t.heldStable.every(Boolean)
    ok(heldOk(ta) && heldOk(tb), `${d}: in-session frame determinism (held-draw no-ops, both sessions)`)
    // hard 3 (#10565, #11346): no blank tiles — every sampled frame carries the
    // skater on both sessions. The judgecam lens has no solid-body solve, so on a
    // fast route it can end up behind plaza furniture and tile empty ground;
    // the recorder re-seats marks onto covered ticks, and this row proves no
    // blank entered the evidence (#9575's contest measured two of twelve).
    // #11346: and the census is CALIBRATED, not guessed — the recorded threshold
    // must seat strictly above the run's measured blank floor (its own dark
    // ticks: occlusion or a bailed tail) and at or below its covered floor, so
    // the row proves the window itself, not just the verdict.
    const subjOk = (t) => Array.isArray(t.subject) && t.subject.length === 12 && t.subject.every(Boolean)
    const calOk = (t) => !!t.census && t.census.thr > t.census.blankFloor && t.census.thr <= t.census.coveredFloor
    ok(subjOk(ta) && subjOk(tb) && calOk(ta) && calOk(tb), `${d}: no blank tiles — 12/12 frames carry the skater on both sessions, census thr seats between the measured blank and covered floors (lens subject probe, #10565/#11346)`)
    const movedR = (ta.reseats || []).filter((r) => r.moved)
    if (movedR.length) console.log(`  ${d}: ${movedR.length}/12 marks re-seated onto a covered tick (${movedR.map((r) => `${r.mark}->${r.to}`).join(', ')})`)
    // advisory: cross-session capture residual, per run — max AND mean (#7853
    // answer B: the critic step needs to know how noisy the frames are, and a
    // mean with no max hides a whole-frame divergence inside a quiet average)
    let same = 0, worst = null, sumPct = 0
    for (const f of frames) {
        if (sha(join(pa, f)) === sha(join(pb, f))) { same++; continue }
        const r = compare(join(pa, f), join(pb, f), 8)
        if (r.sizeMismatch) continue
        sumPct += r.pct
        if (!worst || r.pct > worst.pct) worst = { f, ...r }
    }
    const meanPct = +(sumPct / frames.length).toFixed(3)
    const sheetSame = sha(join(pa, 'sheet.png')) === sha(join(pb, 'sheet.png'))
    console.log(`  ${d}: capture residual ${12 - same}/12 frames differ across sessions — mean ${meanPct}%` + (worst ? ` — max ${worst.f} ${worst.diffPx}px (${worst.pct}%, maxD ${worst.maxD})` : ' — max 0%') + (sheetSame ? '; sheet identical' : '; sheet differs'))
    if (worst && worst.pct >= 25) { unstable.push(d); console.log(`  ${d}: UNSTABLE-CAPTURE — frame ${worst.f} diverges whole-frame (${worst.pct}%)` + (cross ? '' : ' (advisory: presentation race, sim hash is the proof)')) }
    if (cross) ok(same < 12 || !sheetSame, `${d}: capture DIFFERS across commits (comparator prove-red)`)
    console.log(`  ${d}: grind=${ta.seen.grind} flip=${ta.seen.flip} air=${ta.seen.airTicks} manual=${ta.seen.manualTicks} deepManual=${ta.seen.deepManual} maxSpeed=${ta.seen.maxSpeed} dist=${Math.round(ta.seen.dist)}`)
    const runId = d.replace(/^run-/, '').replace(/-(judge|game)$/, '')
    const law = COVERAGE[runId]
    if (law) ok(law(ta.seen), `${runId}: coverage — the run SHOWS its feature (grind=${ta.seen.grind} flip=${ta.seen.flip} air=${ta.seen.airTicks} slope=${ta.seen.slope} maxSpeed=${ta.seen.maxSpeed} dist=${Math.round(ta.seen.dist)})`)
}

if (fail.length) { console.log(`grindbaselinecheck: ${fail.length} FAIL`); process.exit(1) }
const mode = full ? 'full' : (opt('--runs') ? `runs ${opt('--runs')}` : 'quick')
console.log(`grindbaselinecheck: PASS (${mode}${cross ? ', cross ' + cross : ''}${unstable.length ? `, ${unstable.length} unstable-capture` : ''})`)