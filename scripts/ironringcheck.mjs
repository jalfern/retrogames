// ironringcheck — proves IRON RING boots, its core fighting rules hold, and it
// can be won. Part A runs the shared fighting core in plain Node (every verb:
// punch, block/chip, throw, projectile, anti-air, EX, super, charge, cancels,
// combos, round/match flow, seeded determinism, and every CPU tier beating a
// dummy). Part B drives the cabinet in headless Chrome with real key events:
// attract → select → fight → K.O., and checks the drawn frame moves when the
// logical state moves. `--mutate` proves the harness can fail: a dead hitbox
// (never active) must stop all damage.
//
//   npm run ironringcheck            # Node rules + browser drive
//   npm run ironringcheck -- --mutate  # prove red
//   needs `npm run dev` for Part B (IRONRING_URL to point elsewhere)

import { plantNew, pull } from './lib/mutateguard.mjs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { launch, requireDevServer, relayNoise } from './lib/harness.mjs'
import { hudLayout } from '../src/games/IronRing/hudlayout.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const URL = process.env.IRONRING_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/iron-ring`
const MUT = process.argv.includes('--mutate')
const MUTCONT = process.argv.includes('--mutate-continue')

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) { pass++; console.log(`  ok  ${msg}`) } else { fail++; console.error(`FAIL  ${msg}`) } }

// headless CI Chrome has no audio device — the AudioContext device error is
// noise, not a page fault (the britanniadrive/exciteplay/homebodydrive filter).
const deviceNoise = (s) => /AudioContext encountered an error from the audio device/i.test(String(s || ''))

const P = (o = {}) => ({ left: false, right: false, up: false, down: false, lp: false, hp: false, lk: false, hk: false, ...o })
const bust = (p) => `${p}?c=${Date.now()}${MUT ? 'm' : ''}`

// ---- Part A: rules in Node --------------------------------------------------------
console.log(`ironringcheck part A: fighting core rules${MUT ? ' (MUTANT: dead hitboxes)' : ''}`)
const SRC = path.join(HERE, '../src/engine/fighting.js')
if (MUT) {
    const src = await import('node:fs').then((fs) => fs.readFileSync(SRC, 'utf8'))
    const before = src
    const mutated = src.replace(
        "if (!mv || f.phase !== 'active' || !mv.box) return null",
        "if (!mv || f.phase !== 'active' || !mv.box) return null; if (globalThis.__IRONRING_NOHIT__) return null")
    ok(mutated !== before, 'mutate: hitbox gate line found to patch')
    plantNew(path.join(HERE, '../src/engine/.mutant-fighting.mjs'), mutated)
    globalThis.__IRONRING_NOHIT__ = true
}
const ENG_PATH = MUT ? '../src/engine/.mutant-fighting.mjs' : '../src/engine/fighting.js'
const e = await import(bust(ENG_PATH))
const { ROSTER, BY_ID, LADDER, matchupLine, endingLines } = await import(bust('../src/games/IronRing/fighters.js'))
const { STAGES } = await import(bust('../src/games/IronRing/stages.js'))
ok(ROSTER.length >= 6, `roster has ${ROSTER.length} distinct fighters`)
ok(LADDER.length >= 6, 'arcade ladder has 6 opponents')
ok(ROSTER.every((d) => d.moves.lp && d.moves.hp && d.moves.lk && d.moves.hk && d.moves.throw), 'every fighter has punch/kick/throw verbs')

// ---- #1761 item 3: per-matchup dialogue + per-stage midground (pure, Node) ----
console.log('part A: #1761 item 3 — matchup dialogue + midground data')
ok(ROSTER.every((d) => d.win && typeof d.win._default === 'string' && d.win._default.length > 0 && d.lose && typeof d.lose._default === 'string' && d.lose._default.length > 0), 'every fighter carries a win + lose _default line')
ok(matchupLine('kade', 'vexa', 'win') === BY_ID.kade.win.vexa, 'matchup win line resolves the specific table entry (kade vs vexa)')
ok(matchupLine('kade', 'no-such-opp', 'win') === BY_ID.kade.win._default, 'unknown opponent falls back to the _default win line')
ok(matchupLine('no-such-fighter', 'vexa', 'win') === '', 'unknown fighter returns an empty line')
{
    let varied = 0, total = 0
    for (const d of ROSTER) {
        for (const [opp, line] of Object.entries(d.win)) { total++; if (opp !== '_default' && line !== d.win._default) varied++ }
        for (const [opp, line] of Object.entries(d.lose)) { total++; if (opp !== '_default' && line !== d.lose._default) varied++ }
    }
    ok(varied >= 12, `matchup lines are genuinely varied (${varied} specific lines differ from their _default, of ${total} entries)`)
}
ok(ROSTER.some((d) => Object.values(d.win).some((l) => l && l !== d.quote)), 'at least one win line differs from the legacy single quote (feature is live, not a rename)')

// ---- #11731 gap 6: every fighter carries a three-beat ending for the champion screen ----
{
    let allThree = true
    for (const d of ROSTER) {
        const lines = endingLines(d.id)
        if (lines.length !== 3 || lines.some((l) => !l.trim())) { allThree = false; break }
    }
    ok(allThree, `every roster slot carries exactly three non-empty ending beats (${ROSTER.length} fighters)`)
    const kadeBeats = endingLines('kade')
    ok(kadeBeats.length === 3 && kadeBeats.every((l) => typeof l === 'string'), 'endingLines returns the fighter beats as strings')
    ok(new Set(ROSTER.flatMap((d) => endingLines(d.id))).size === ROSTER.length * 3, `ending beats are unique across the roster (${new Set(ROSTER.flatMap((d) => endingLines(d.id))).size} of ${ROSTER.length * 3})`)
    ok(endingLines('no-such-fighter').length === 0, 'endingLines of an unknown fighter is empty (no crash)')
}
ok(STAGES.length === 6, `six stages defined (${STAGES.length})`)
ok(new Set(STAGES.map((s) => s.id)).size === STAGES.length, 'stage ids are unique')
ok(new Set(STAGES.map((s) => s.wall)).size === STAGES.length, 'every stage carries its own wall palette')
ok(STAGES.every((s) => ['concrete', 'wood', 'steel'].includes(s.style)), 'every stage style is one of concrete/wood/steel')
{
    // #11731 gap 4: the cabinet maps each ladder rung to its own stage — the
    // mapping lives in index.jsx, so pin the line the way the crush gate pins
    // `guardCrush: true` (src gate, proven by mutation: revert and this goes red).
    const gsrc = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
    ok(gsrc.includes("STAGES[ladderIdx % STAGES.length]"), 'gap-4 gate: the CPU ladder maps each rung to its own home stage')
    ok(/m === 'cpu' && pin == null/.test(gsrc), 'gap-4 gate: the rung mapping yields to ?seed=N pinning (replay law #1473)')
}
ok(STAGES.every((s) => Array.isArray(s.midground) && s.midground.length >= 3), 'every stage has a non-empty midground (>=3 props)')
{
    const sigs = STAGES.map((s) => s.midground.map((p) => p.t).sort().join(','))
    ok(new Set(sigs).size === sigs.length, `midground layouts are per-stage distinct (${sigs.join(' | ')})`)
}

// ---- #5388 gap 2: the crowd reads as people on tiered stands, not tiles ----
// render.js is canvas-free at the top level, so buildCrowd runs in plain Node:
// bodies (torso+head), feet on the tier foot line, per-row depth shading and
// emissive falloff, waving arms on pivots, and a deterministic build.
console.log('part A: #5388 — crowd bodies, tiers, depth shading')
{
    const THREE = await import('three')
    const R = await import(bust('../src/games/IronRing/render.js'))
    ok(typeof R.buildCrowd === 'function', 'render.js exports buildCrowd (Node-importable, canvas-free)')
    const sig = (r) => JSON.stringify(r.crowd.map((c) => [c.position.x, c.position.y, c.position.z, c.userData.baseY, c.userData.ph, c.userData.arm ? 1 : 0,
        c.children.map((ch) => (ch.isMesh ? [ch.geometry.type, ch.scale.x, ch.scale.y, ch.scale.z, ch.material.color.getHexString(), ch.material.emissiveIntensity] : [ch.rotation.z]))]))
    // #8100: the bank is a calmer band — 16 seats a row with empty seats
    // (hash < 0.16), size/spacing jitter, shirts darkened then hazed into the
    // wall. The check keeps the old rigor: exact palette match per row depth,
    // the row emissive table, and the waving-arm count from the seat formula.
    const SEATS = 16, HAZE = [0.3, 0.47, 0.64], EIS = [0.05, 0.03, 0.02]
    const seatKept = (i, row) => ((i * 73 + row * 31) % 23) / 23 >= 0.16
    let wantWaving = 0
    for (let row = 0; row < 3; row++) for (let i = 0; i < SEATS; i++) if (seatKept(i, row) && (i + row) % 4 === 0) wantWaving++
    for (const st of STAGES) {
        const wall = new THREE.Color(st.wall)
        const a = R.buildCrowd(new THREE.Group(), st)
        ok(sig(a) === sig(R.buildCrowd(new THREE.Group(), st)), `${st.id}: buildCrowd is deterministic (two builds identical)`)
        ok(a.crowd.length >= 36 && a.crowd.length <= 48, `${st.id}: the bank holds a crowd band, not a wall or an empty lot (${a.crowd.length})`)
        ok(a.stands.length === 3 && a.stands.every((s, row) => Math.abs(s.position.y - s.scale.y / 2) < 1e-9 && Math.abs(s.position.y + s.scale.y / 2 - (1.15 + row * 0.75)) < 1e-9),
            `${st.id}: three tiers stand on the floor with their tops at the foot line`)
        let bodies = 0, waving = 0, grounded = true, shaded = true, eiOk = true
        for (const c of a.crowd) {
            const row = Math.round((c.userData.baseY - 1.15) / 0.75)
            const head = c.children.find((ch) => ch.isMesh && ch.geometry.type === 'SphereGeometry')
            const torso = c.children.find((ch) => ch.isMesh && ch.geometry.type === 'BoxGeometry' && ch.scale.y > 0.5)
            if (head && torso && torso.position.y - torso.scale.y / 2 === 0) bodies++
            if (c.userData.arm) waving++
            if (Math.abs(c.position.y - c.userData.baseY) > 1e-9) grounded = false
            // shirt must equal some palette colour darkened then hazed toward
            // the wall at this row's depth — exact match, no inverse index
            const depth = HAZE[row]
            let match = false
            for (const col of st.crowdColors) {
                const want = new THREE.Color(col).multiplyScalar(0.72).lerp(wall, depth)
                if (Math.abs(torso.material.color.r - want.r) < 1e-6 && Math.abs(torso.material.color.g - want.g) < 1e-6 && Math.abs(torso.material.color.b - want.b) < 1e-6) match = true
            }
            if (!torso || !match) shaded = false
            const ei = torso ? torso.material.emissiveIntensity : -1
            if (ei !== EIS[row]) eiOk = false
        }
        ok(bodies === a.crowd.length, `${st.id}: every spectator is a torso+head body standing on its feet (${bodies}/${a.crowd.length})`)
        ok(grounded, `${st.id}: spectators sit on the tier foot line — nothing floats`)
        ok(shaded, `${st.id}: row depth shading applied (shirts lerped toward the stage wall)`)
        ok(eiOk, `${st.id}: emissive falloff per row (0.05/0.03/0.02)`)
        ok(waving === wantWaving, `${st.id}: ${waving} raised waving arms on swing pivots (want ${wantWaving})`)
    }
}

const human = (id) => ({ ...BY_ID[id], cpu: false })
const go = (m) => { let g = 0; while (m.phase !== 'fight' && g++ < 400) e.step(m, [P(), P()]) }
const QCF = [{ down: true }, { down: true, right: true }, { right: true }, { right: true, lp: true }]
const QCB = [{ down: true }, { down: true, left: true }, { left: true }, { left: true, lp: true }]

// ---- #1761 item 5: guard crush — the gauge the cabinet now runs ----------------
// The engine option pre-existed (VIPER PIT); the cabinet turns it on, so these
// gates pin both the rules (drain, crush, chip, defenseless stagger, reset,
// regen, determinism) and the fact that IRON RING fights with the gauge live.
console.log('part A: #1761 item 5 — guard crush')
{
    const gsrc = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
    ok((gsrc.match(/guardCrush: true/g) || []).length >= 2, 'crush gate: the cabinet turns guardCrush on (real fight + attract)')
}
if (!MUT) {
    // a block drains the gauge by the move's damage
    let c = e.createMatch({ seed: 9, guardCrush: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].x = c.fighters[0].x + 1.4
    e.step(c, [P({ hp: true }), P({ right: true })])
    for (let i = 0; i < 14; i++) e.step(c, [P(), P({ right: true })])
    ok(c.fighters[1].st === 'blockstun' && Math.abs(c.fighters[1].guard - 91) < 0.01, `blocking drains the guard by the move's dmg (guard ${c.fighters[1].guard})`)

    // an empty gauge CRUSHES: the long stagger, the chip, the event
    c = e.createMatch({ seed: 9, guardCrush: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].x = c.fighters[0].x + 1.4
    // the gauge regens while the startup plays, so it starts EMPTY — the rig
    // tests the drain->zero->crush transition, not the topping.
    c.fighters[1].guard = 0
    const hpBefore = c.fighters[1].hp
    e.step(c, [P({ lp: true }), P({ right: true })])
    let crushed = false
    for (let i = 0; i < 12 && !crushed; i++) { e.step(c, [P(), P({ right: true })]); crushed = c.fighters[1].st === 'crush' }
    ok(crushed && c.fighters[1].guard === 0, 'a block that empties the gauge crushes the guard')
    ok(c.fighters[1].stun === 46, `the crush is the long stagger (stun ${c.fighters[1].stun})`)
    ok(hpBefore - c.fighters[1].hp === 7, `the crush chips ${hpBefore - c.fighters[1].hp} (CRUSH_CHIP)`)
    ok(c.events.some((ev) => ev.kind === 'crush' && ev.by === 0), 'the crush event fires on the attacker')

    // a crushed fighter is defenseless — the follow-up lands clean EVEN
    // THOUGH the victim keeps holding block (a live block would have
    // absorbed it for chip)
    const hpPre = c.fighters[1].hp
    // the crush freezes the sim for 8 ticks and the hp press banks through
    // it, so the follow-up needs the startup to play after the freeze
    e.step(c, [P({ hp: true }), P({ right: true })])
    for (let i = 0; i < 20; i++) e.step(c, [P(), P({ right: true })])
    ok(hpPre - c.fighters[1].hp === 9, `a punch during the crush lands clean (${hpPre - c.fighters[1].hp} dmg, the block is dead)`)

    // when the stagger wears off the guard resets full
    c = e.createMatch({ seed: 9, guardCrush: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].st = 'crush'; c.fighters[1].stun = 46; c.fighters[1].sf = 0; c.fighters[1].guard = 0
    for (let i = 0; i < 50; i++) e.step(c, [P(), P()])
    ok(c.fighters[1].st === 'idle' && c.fighters[1].guard === 100, 'the crushed guard resets full when the stagger wears off')

    // the gauge regens while free
    c = e.createMatch({ seed: 9, guardCrush: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].guard = 50
    for (let i = 0; i < 100; i++) e.step(c, [P(), P()])
    ok(Math.abs(c.fighters[1].guard - 85) < 0.6, `the gauge regens while not guarding (50 -> ${c.fighters[1].guard.toFixed(1)})`)

    // real pressure: sustained HYDE dash combos crush a blocking opponent with
    // no gauge manipulation — burst beats the regen, sustained blocks are the
    // mechanic's whole point.
    c = e.createMatch({ seed: 7, guardCrush: true, p1: { ...BY_ID.hyde, cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
    go(c)
    c.fighters[1].x = c.fighters[0].x + 2.0
    let sawCrush = false
    for (let rep = 0; rep < 60 && !sawCrush; rep++) {
        for (const q of QCF) { e.step(c, [P(q), P({ right: true })]); if (c.fighters[1].st === 'crush') { sawCrush = true; break } }
        for (let i = 0; i < 32 && !sawCrush; i++) { e.step(c, [P({ right: true }), P({ right: true })]); if (c.fighters[1].st === 'crush') sawCrush = true }
    }
    ok(sawCrush, 'burst dash pressure crushes a blocking opponent (no gauge manipulation)')

    // determinism holds with the gauge live
    const runCrush = (seed) => {
        const mm = e.createMatch({ seed, guardCrush: true, p1: { ...BY_ID.kade, cpu: true }, p2: { ...BY_ID.hyde, cpu: false } })
        go(mm)
        const hs = []
        for (let k = 0; k < 600; k++) {
            const t = k % 45
            e.step(mm, [P({ right: t < 14, down: t < 2, lp: t === 2 }), P({ right: t < 12 })])
            hs.push(e.matchHash(mm))
        }
        return hs.join(',')
    }
    ok(runCrush(17) === runCrush(17), 'determinism holds with guard crush in the stream')
}

// ---- #1785: input stun + air-escapable throws (the v2 mechanics remainder) ----
// Input stun: mashing attacks fills a hidden meter; a full meter STUNS — a
// stagger that cannot attack (walking and stand-block still work). Air-
// escapable throws: a throw on a controllable airborne victim is a grab with
// an escape window, not a guaranteed hit. Both ride the guardCrush option
// pattern (off by default — VIPER PIT stays bit-identical) and the cabinet
// turns both on, so these gates pin the rules and the fact that IRON RING
// fights with them live.
console.log('part A: #1785 — input stun + air-escapable throws')
{
    const ssrc = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
    ok((ssrc.match(/inputStun: true/g) || []).length >= 2, 'stun gate: the cabinet turns inputStun on (real fight + attract)')
    ok((ssrc.match(/airThrow: true/g) || []).length >= 2, 'air-throw gate: the cabinet turns airThrow on (real fight + attract)')
}
if (!MUT) {
    // a fast mash fills the hidden meter; a full meter STUNS (stagger + event)
    let c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    let stunned = false
    for (let i = 0; i < 80 && !stunned; i++) { e.step(c, [P({ lp: i % 4 === 0 }), P()]); stunned = c.fighters[0].st === 'stunned' }
    ok(stunned, 'a fast mash fills the stun meter and stuns the fighter')
    ok(c.fighters[0].stun === 90, `the stun is the 90-tick stagger (stun ${c.fighters[0].stun})`)
    ok(c.events.some((ev) => ev.kind === 'stunned' && ev.by === 0), 'the stunned event fires on the stunned side')

    // a slow tap does not fill — the regen wins, exactly like the guard gauge
    c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    let maxM = 0, everStunned = false
    for (let i = 0; i < 90; i++) { e.step(c, [P({ lp: i % 30 === 0 }), P()]); maxM = Math.max(maxM, c.fighters[0].stunMeter); everStunned = everStunned || c.fighters[0].st === 'stunned' }
    ok(!everStunned && maxM < 60, `a slow tap never stuns (meter peaked at ${maxM.toFixed(1)})`)

    // a stunned fighter cannot attack — the punch never starts, no damage
    c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[0].st = 'stunned'; c.fighters[0].stun = 90; c.fighters[0].sf = 0; c.fighters[0].stunMeter = 100
    c.fighters[1].x = c.fighters[0].x + 1.2
    const shp = c.fighters[1].hp
    e.step(c, [P({ lp: true }), P()])
    for (let i = 0; i < 20; i++) e.step(c, [P(), P()])
    ok(c.fighters[1].hp === shp && c.fighters[0].st === 'stunned', 'a stunned fighter cannot attack (no damage, the stagger holds)')

    // a stunned fighter still blocks — the defender is the stunned one:
    // hold back absorbs the punch
    c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].st = 'stunned'; c.fighters[1].stun = 90; c.fighters[1].sf = 0; c.fighters[1].stunMeter = 100
    c.fighters[1].x = c.fighters[0].x + 1.4
    const bhp = c.fighters[1].hp
    e.step(c, [P({ hp: true }), P({ right: true })])
    for (let i = 0; i < 14; i++) e.step(c, [P(), P({ right: true })])
    ok(c.fighters[1].st === 'blockstun' && bhp - c.fighters[1].hp <= 1, `a stunned fighter still blocks (${bhp - c.fighters[1].hp} chip)`)

    // the stagger wears off -> idle, meter reset
    c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[0].st = 'stunned'; c.fighters[0].stun = 90; c.fighters[0].sf = 0; c.fighters[0].stunMeter = 100
    for (let i = 0; i < 95; i++) e.step(c, [P(), P()])
    ok(c.fighters[0].st === 'idle' && c.fighters[0].stunMeter === 0, 'the stun wears off to idle and the meter resets')

    // a clean hit interrupts the stun (and resets the meter)
    c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[0].st = 'stunned'; c.fighters[0].stun = 90; c.fighters[0].sf = 0; c.fighters[0].stunMeter = 100
    c.fighters[1].x = c.fighters[0].x + 1.2
    e.step(c, [P(), P({ hp: true })])
    for (let i = 0; i < 16; i++) e.step(c, [P(), P()])
    ok(c.fighters[0].st === 'hitstun' && c.fighters[0].stunMeter === 0, 'a clean hit interrupts the stun and resets the meter')

    // the meter regens while not pressing
    c = e.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[0].stunMeter = 50
    for (let i = 0; i < 100; i++) e.step(c, [P(), P()])
    ok(Math.abs(c.fighters[0].stunMeter - 20) < 0.6, `the stun meter regens while not pressing (50 -> ${c.fighters[0].stunMeter.toFixed(1)})`)

    // a throw on an airborne (controllable) victim starts the escape window
    c = e.createMatch({ seed: 5, airThrow: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].x = c.fighters[0].x + 1.2
    e.step(c, [P(), P({ up: true })])
    for (let i = 0; i < 8; i++) e.step(c, [P(), P()])
    e.step(c, [P({ right: true, hp: true }), P()])
    let grabbed = false
    for (let i = 0; i < 6 && !grabbed; i++) { e.step(c, [P({ right: true }), P()]); grabbed = c.fighters[1].st === 'airthrow' }
    ok(grabbed && c.events.some((ev) => ev.kind === 'airgrab' && ev.by === 0), 'a throw on an airborne victim starts the air-grab window')
    ok(c.fighters[1].y > 0, `the victim is still airborne in the window (y ${c.fighters[1].y.toFixed(2)})`)

    // any attack button in the window ESCAPES — the jump continues, no damage
    {
        const ahp = c.fighters[1].hp
        e.step(c, [P(), P({ lp: true })])
        for (let i = 0; i < 4 && c.fighters[1].st === 'airthrow'; i++) e.step(c, [P(), P()])
        ok(c.fighters[1].st === 'jump' && c.fighters[1].hp === ahp, 'a button press inside the window escapes the air grab (no damage)')
        ok(c.events.some((ev) => ev.kind === 'airescape' && ev.by === 1), 'the airescape event fires on the escaping side')
    }

    // a window that closes LANDS the throw (damage + launch)
    c = e.createMatch({ seed: 5, airThrow: true, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].x = c.fighters[0].x + 1.2
    e.step(c, [P(), P({ up: true })])
    for (let i = 0; i < 8; i++) e.step(c, [P(), P()])
    e.step(c, [P({ right: true, hp: true }), P()])
    grabbed = false
    for (let i = 0; i < 6 && !grabbed; i++) { e.step(c, [P({ right: true }), P()]); grabbed = c.fighters[1].st === 'airthrow' }
    ok(grabbed, 'setup: the air-grab window opens')
    const lhp = c.fighters[1].hp
    for (let i = 0; i < 14; i++) e.step(c, [P(), P()])
    ok(lhp - c.fighters[1].hp === 12, `a grab whose window closes lands the throw (${lhp - c.fighters[1].hp} dmg)`)
    ok(c.events.some((ev) => ev.kind === 'hit' && ev.by === 0 && ev.mv === 'throw'), 'the landed air-throw scores as a throw hit')

    // default-off: without the option a throw on a jumper still lands
    // immediately (the other consumers stay bit-identical)
    c = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(c)
    c.fighters[1].x = c.fighters[0].x + 1.2
    e.step(c, [P(), P({ up: true })])
    for (let i = 0; i < 8; i++) e.step(c, [P(), P()])
    e.step(c, [P({ right: true, hp: true }), P()])
    grabbed = false
    for (let i = 0; i < 6 && !grabbed; i++) { e.step(c, [P({ right: true }), P()]); grabbed = c.fighters[1].st === 'hitstun' || c.fighters[1].st === 'hitair' }
    ok(grabbed && c.fighters[1].hp === 88 && !c.events.some((ev) => ev.kind === 'airgrab'),
        'default-off: a throw on a jumper lands immediately (no air-grab window)')

    // determinism holds with both mechanics in the stream
    const runStun = (seed) => {
        const mm = e.createMatch({ seed, inputStun: true, airThrow: true, p1: { ...BY_ID.hyde, cpu: false }, p2: { ...BY_ID.kade, cpu: true } })
        go(mm)
        const hs = []
        for (let k = 0; k < 600; k++) {
            const c2 = k % 40
            e.step(mm, [P({ right: c2 < 10, up: c2 === 5, lp: c2 % 4 === 0 }), P()])
            hs.push(e.matchHash(mm))
        }
        return hs.join(',')
    }
    ok(runStun(23) === runStun(23), 'determinism holds with the stun meter and air-grabs in the stream')
}

// punch lands
let m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
go(m)
m.fighters[1].x = m.fighters[0].x + 1.2
let hp = m.fighters[1].hp
e.step(m, [P({ hp: true }), P()])
for (let i = 0; i < 16; i++) e.step(m, [P(), P()])
    ok(MUT ? hp - m.fighters[1].hp === 0 : hp - m.fighters[1].hp === 9, `heavy punch deals ${hp - m.fighters[1].hp} dmg${MUT ? ' (mutant suppresses it)' : ''}`)

// block absorbs, chips heavy only
if (!MUT) {
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ hp: true }), P({ right: true })])
    for (let i = 0; i < 14; i++) e.step(m, [P(), P({ right: true })])
    ok(m.fighters[1].st === 'blockstun' && hp - m.fighters[1].hp <= 1, `blocking takes ${hp - m.fighters[1].hp} (chip), st ${m.fighters[1].st}`)

    // low must be crouch-blocked: standing block vs sweep
    m = e.createMatch({ seed: 5, p1: human('vexa'), p2: human('kade') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ down: true, lk: true }), P({ right: true })])
    for (let i = 0; i < 14; i++) e.step(m, [P({ down: true }), P({ right: true })])
    ok(hp - m.fighters[1].hp >= 4, `low kick hits a standing block (${hp - m.fighters[1].hp} dmg)`)
    m = e.createMatch({ seed: 5, p1: human('vexa'), p2: human('kade') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.4
    hp = m.fighters[1].hp
    e.step(m, [P({ down: true, lk: true }), P({ right: true, down: true })])
    for (let i = 0; i < 14; i++) e.step(m, [P({ down: true }), P({ right: true, down: true })])
    ok(hp - m.fighters[1].hp === 0, 'low kick is crouch-blocked cleanly')

    // throw ignores block
    m = e.createMatch({ seed: 5, p1: human('brakk'), p2: human('vexa') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.2
    hp = m.fighters[1].hp
    e.step(m, [P({ right: true, hp: true }), P({ left: true })])
    for (let i = 0; i < 8; i++) e.step(m, [P({ right: true }), P({ left: true })])
    ok(hp - m.fighters[1].hp === 12, `throw beats block (${hp - m.fighters[1].hp})`)

    // projectile
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('sable') })
    go(m)
    hp = m.fighters[1].hp
    for (const s of QCF) e.step(m, [P(s), P()])
    let spawned = 0
    for (let i = 0; i < 110; i++) { if (m.projectiles.length) spawned = 1; e.step(m, [P(), P()]) }
    ok(spawned === 1, 'fireball spawns')
    ok(hp - m.fighters[1].hp === 7, 'fireball hits for its damage')

    // anti-air dp
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    for (const s of [{ right: true }, { right: true, down: true }, { down: true }, { up: true, hp: true }]) e.step(m, [P(s), P()])
    ok(m.fighters[0].move === 'dp', 'rising anti-air (dp) starts')

    // ex + super auto-upgrade the same motion
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('sable') })
    go(m); m.fighters[0].meter = 60
    for (const s of QCF) e.step(m, [P(s), P()])
    ok(m.fighters[0].move === 'qcfx' && m.fighters[0].meter === 10, 'EX special at 50+ meter')
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('sable') })
    go(m); m.fighters[0].meter = 100
    for (const s of QCF) e.step(m, [P(s), P()])
    ok(m.fighters[0].move === 'qcf_S' && m.fighters[0].meter === 0, 'super auto-fires at full meter')

    // SABLE's qcb ward (#1732): motion → special, slow single-hit projectile that
    // outranges her hex, and the CPU earns it through the same parser a human uses.
    m = e.createMatch({ seed: 5, p1: human('sable'), p2: human('kade') })
    go(m)
    for (const s of QCB) e.step(m, [P(s), P()])
    ok(m.fighters[0].move === 'qcb', 'qcb motion starts SABLE ward')
    m.fighters[1].x = m.fighters[0].x + 6
    {
        let spawned = 0
        hp = m.fighters[1].hp
        for (let i = 0; i < 120; i++) { if (m.projectiles.some((p) => p.kind === 'ward')) spawned = 1; e.step(m, [P(), P()]) }
        ok(spawned === 1, 'ward spawns')
        ok(hp - m.fighters[1].hp === 10 && !m.projectiles.some((p) => p.owner === 0), `ward hits once for ${hp - m.fighters[1].hp} then clears`)
    }
    m = e.createMatch({ seed: 5, p1: human('sable'), p2: human('kade') })
    go(m); m.fighters[0].meter = 60
    for (const s of QCB) e.step(m, [P(s), P()])
    ok(m.fighters[0].move === 'qcbx' && m.fighters[0].meter === 10, 'EX ward at 50+ meter')
    m = e.createMatch({ seed: 5, p1: human('sable'), p2: human('kade') })
    go(m); m.fighters[0].meter = 100
    for (const s of QCB) e.step(m, [P(s), P()])
    ok(m.fighters[0].move === 'qcb_S' && m.fighters[0].meter === 0, 'ward super auto-fires at full meter')
    // ward + hex are distinct kinds so a zoner can wall both lanes at once (#481 keying)
    m = e.createMatch({ seed: 5, p1: human('sable'), p2: human('kade') })
    go(m); m.fighters[1].x = m.fighters[0].x + 8 // far, so the slow ward can't hit before the hex joins it
    for (const s of QCB) e.step(m, [P(s), P()])
    for (let i = 0; i < 60 && m.fighters[0].st === 'attack'; i++) e.step(m, [P(), P()]) // let qcb fully recover (ward stays airborne)
    for (const s of QCF) e.step(m, [P(s), P()])
    let both = 0
    for (let i = 0; i < 60; i++) { if (m.projectiles.some((p) => p.kind === 'ward') && m.projectiles.some((p) => p.kind === 'hex')) both = 1; e.step(m, [P(), P()]) }
    ok(both === 1, 'ward and hex fly together (distinct kinds)')
    // the CPU path: scriptMotion('p','qcb') now emits a real motion (was [{}] → never
    // fired), so a CPU SABLE must throw a ward within a match across a few seeds.
    {
        let cpuWard = 0
        for (let seed = 1; seed <= 12 && !cpuWard; seed++) {
            const c = e.createMatch({ seed, p1: { ...BY_ID.sable }, p2: human('vexa') })
            let g = 0
            while (c.phase !== 'over' && g++ < 4000) {
                e.step(c, [P(), P()])
                if (c.projectiles.some((p) => p.owner === 0 && p.kind === 'ward')) cpuWard = 1
            }
        }
        ok(cpuWard === 1, 'CPU SABLE throws its ward (scriptMotion qcb is live)')
    }

    // charge special
    m = e.createMatch({ seed: 5, p1: human('sable'), p2: human('vexa') })
    go(m)
    for (let i = 0; i < 50; i++) e.step(m, [P({ left: true }), P()])
    e.step(m, [P({ right: true, lp: true }), P()])
    ok(m.fighters[0].move === 'charge', 'charge special after holding back')

    // cancel chain: lp -> hp after the hit lands, combo >= 2
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.2
    hp = m.fighters[1].hp
    let i = 0
    for (; i < 40; i++) { e.step(m, [i === 0 ? P({ lp: true }) : P(), P()]); if (m.events.some((ev) => ev.kind === 'hit')) break }
    for (let j = 0; j < 4; j++) e.step(m, [P(), P()])
    e.step(m, [P({ hp: true }), P()])
    for (let j = 0; j < 14; j++) e.step(m, [P(), P()])
    ok(hp - m.fighters[1].hp >= 12 && m.fighters[0].combo >= 2, `cancel combo deals ${hp - m.fighters[1].hp} with ${m.fighters[0].combo}-hit counter`)

    // ---- #1734 item 2: the chain links through hit-stop --------------------------------
    // The player presses the next link DURING the freeze on contact. Hit-stop used to
    // discard the whole input pipeline (direction history frozen, padPrev stuck, so a
    // press was invisible even when held), which made normal->special/super chains
    // physically impossible. These rigs input exactly that way and must see the chain.
    const CDP = [{ right: true }, { right: true, down: true }, { down: true }, { up: true, hp: true }]
    const chainRig = (id, meter, stream, gap, pre = 5) => {
        const mm = e.createMatch({ seed: 7, p1: { ...BY_ID[id], cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
        go(mm)
        mm.fighters[0].meter = meter
        mm.fighters[1].x = mm.fighters[0].x + gap
        e.step(mm, [P({ lp: true }), P()])
        for (let i = 0; i < pre; i++) e.step(mm, [P(), P()]) // let contact + the freeze begin
        const after = stream === 'dp' ? CDP : QCF
        for (const q of after) e.step(mm, [P(q), P()]) // pressed straight through the freeze
        for (let i = 0; i < 25; i++) e.step(mm, [P(), P()]) // special resolves; still mid-move when read
        return mm
    }
    {
        const c = chainRig('kade', 0, 'qcf', 1.2)
        ok(c.fighters[0].move === 'qcf' && 100 - c.fighters[1].hp >= 11,
            `normal -> special: lp into buffered qcf chain lands (move ${c.fighters[0].move}, dmg ${100 - c.fighters[1].hp} = lp + ember)`)
    }
    {
        // the hard case: the button goes down INSIDE the freeze — only press
        // banking can deliver this link
        const c = chainRig('kade', 0, 'qcf', 1.2, 4)
        ok(c.fighters[0].move === 'qcf' && 100 - c.fighters[1].hp >= 11,
            `press banked inside the freeze still chains (move ${c.fighters[0].move}, dmg ${100 - c.fighters[1].hp})`)
    }
    {
        const c = chainRig('kade', 100, 'dp', 1.2)
        ok(c.fighters[0].move === 'dp_S' && c.fighters[0].meter < 50,
            `normal -> super: lp into full-bar dp cancels as dp_S (move ${c.fighters[0].move}, meter ${c.fighters[0].meter})`)
    }
    {
        // specials into supers: a landed dp opens the gate; the next dp press at a
        // full bar auto-upgrades out of the chain (bar topped by the harness — the
        // link under test is the cancel, not the farm).
        const mm = e.createMatch({ seed: 7, p1: { ...BY_ID.kade, cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
        go(mm)
        mm.fighters[1].x = mm.fighters[0].x + 1.2
        for (const q of CDP) e.step(mm, [P(q), P()])
        for (let i = 0; i < 12; i++) e.step(mm, [P(), P()]) // dp lands, still mid-recovery (a cancel, not a fresh press)
        ok(mm.fighters[0].move === 'dp' && mm.fighters[0].meter === 8, `plain dp lands and gates (${mm.fighters[0].move}, bar ${mm.fighters[0].meter})`)
        mm.fighters[0].meter = 100
        for (const q of CDP) e.step(mm, [P(q), P()])
        ok(mm.fighters[0].move === 'dp_S' && mm.fighters[0].meter === 0,
            `special -> super: landed dp cancels into dp_S (move ${mm.fighters[0].move}, meter ${mm.fighters[0].meter})`)
    }
    {
        // freshness law: a press banked during a freeze is short-lived — once the
        // window passes it must never fire out of nowhere
        const mm = e.createMatch({ seed: 7, p1: { ...BY_ID.kade, cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
        go(mm)
        mm.fighters[0].btnBuf = { key: 'lp', t: (mm.fighters[0].hf || 0) - 40 }
        e.step(mm, [P(), P()])
        ok(mm.fighters[0].st === 'idle' && !mm.fighters[0].move, 'stale banked press never starts a move (window closed)')
    }
    {
        // determinism survives the buffered pipeline: identical streams hash identical
        const runChain = (seed) => {
            const mm = e.createMatch({ seed, p1: { ...BY_ID.kade, cpu: true }, p2: { ...BY_ID.vexa, cpu: false } })
            go(mm)
            const hs = []
            for (let k = 0; k < 600; k++) {
                const c = k % 50
                e.step(mm, [P(), P({ right: c < 14, lp: c % 17 === 3, down: c % 17 === 1 })])
                hs.push(e.matchHash(mm))
            }
            return hs.join(',')
        }
        ok(runChain(21) === runChain(21), 'determinism holds with freeze-banked inputs')
    }

    // ---- MULTI: multi-hit specials (#1699) --------------------------------------
    // The re-hit rules: `hits` caps, `rehit` spaces, soft push keeps contact,
    // final hit pushes/launches. Rigs drive real pad streams through the same
    // parser a human uses.
    const DP = [{ right: true }, { right: true, down: true }, { down: true }, { up: true, hp: true }]
    const rig = (id, meter, gap, stream) => {
        const mm = e.createMatch({ seed: 7, p1: { ...BY_ID[id], cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
        go(mm)
        mm.fighters[0].meter = meter
        if (stream === 'charge') for (let i = 0; i < 50; i++) e.step(mm, [P({ left: true }), P()])
        mm.fighters[1].x = mm.fighters[0].x + gap
        const s = stream === 'charge' ? [{ right: true, hp: true }] : stream === 'dp' ? DP : QCF
        for (const q of s) e.step(mm, [P(q), P()])
        const mvName = mm.fighters[0].move
        let maxVictimY = 0
        for (let i = 0; i < 90; i++) {
            e.step(mm, [P({ right: i < 12 }), P()])
            if (mm.fighters[1].y > maxVictimY) maxVictimY = mm.fighters[1].y
        }
        return {
            mv: mvName,
            hits: mm.events.filter((ev) => ev.kind === 'hit' && ev.by === 0),
            blocks: mm.events.filter((ev) => ev.kind === 'block' && ev.by === 0),
            dmg: (mm.fighters[1].def.hp || 100) - mm.fighters[1].hp,
            launch: maxVictimY,
        }
    }
    const mh = (r, name, move, n, dmg) => {
        ok(r.mv === move && r.hits.length === n && r.dmg === dmg,
            `${name}: ${r.mv} scored ${r.hits.length}/${n} hits for ${r.dmg}/${dmg}`)
        const gaps = r.hits.slice(1).map((h, i) => h.t - r.hits[i].t)
        ok(gaps.every((g) => g >= 4), `${name}: re-hits spaced ${gaps.join(',') || '-'} ticks (no machine-gun)`)
    }
    mh(rig('hyde', 0, 2.0, 'qcf'), 'HYDE dash', 'qcf', 2, 10)
    mh(rig('hyde', 60, 2.2, 'qcf'), 'HYDE dash EX', 'qcfx', 3, 15)
    const hydeSup = rig('hyde', 100, 2.4, 'qcf')
    mh(hydeSup, 'HYDE dash super', 'qcf_S', 4, 20)
    ok(hydeSup.launch > 0, `HYDE dash super's final hit launches the victim (y ${hydeSup.launch.toFixed(2)})`)
    mh(rig('kade', 100, 1.6, 'dp'), 'KADE dp_S', 'dp_S', 3, 21)
    mh(rig('vexa', 100, 1.6, 'dp'), 'VEXA dp_S', 'dp_S', 2, 16)
    mh(rig('hyde', 100, 1.6, 'dp'), 'HYDE dp_S', 'dp_S', 3, 18)
    mh(rig('tessa', 100, 1.6, 'dp'), 'TESSA dp_S', 'dp_S', 3, 18)
    mh(rig('brakk', 100, 1.8, 'charge'), 'BRAKK charge_S', 'charge_S', 2, 22)
    mh(rig('sable', 100, 1.9, 'charge'), 'SABLE charge_S', 'charge_S', 2, 20)

    // caps are real: sustained contact past the window never exceeds `hits`
    ok(hydeSup.hits.length === 4, `dash super caps at 4 hits even with 90 ticks of contact (got ${hydeSup.hits.length})`)

    // single-hit law intact: normals, throws and projectiles still score once
    let mm2 = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(mm2); mm2.fighters[1].x = mm2.fighters[0].x + 1.2
    e.step(mm2, [P({ lp: true }), P()])
    for (let i = 0; i < 30; i++) e.step(mm2, [P(), P()])
    ok(mm2.events.filter((ev) => ev.kind === 'hit' && ev.mv === 'lp').length === 1, 'a normal still hits exactly once')
    const brakThrow = rig('brakk', 100, 1.2, 'qcf')
    ok(brakThrow.mv === 'qcf_S' && brakThrow.hits.length === 1 && brakThrow.dmg === 28,
        `throws stay single-hit (qcf_S ${brakThrow.hits.length} hit, ${brakThrow.dmg} dmg)`)

    // blocking a rush eats every hit — and low-per-hit damage never chips
    const mmB = e.createMatch({ seed: 7, p1: { ...BY_ID.hyde, cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
    go(mmB); mmB.fighters[1].x = mmB.fighters[0].x + 2.0
    for (const q of QCF) e.step(mmB, [P(q), P({ right: true })])
    let blockedDmg = 0
    for (let i = 0; i < 60; i++) e.step(mmB, [P({ right: i < 12 }), P({ right: true })])
    blockedDmg = 100 - mmB.fighters[1].hp
    ok(mmB.events.filter((ev) => ev.kind === 'block' && ev.by === 0).length >= 2 && blockedDmg === 0,
        `blocked dash absorbs all ${mmB.events.filter((ev) => ev.kind === 'block' && ev.by === 0).length} hits, chip ${blockedDmg}`)

    // budget law: every multi-hit move's total sits at original +0..+3
    const BUDGET = { 'kade dp_S': [18, 3], 'vexa dp_S': [16, 2], 'hyde qcf': [9, 2], 'hyde qcfx': [12, 3], 'hyde qcf_S': [17, 4], 'hyde dp_S': [17, 3], 'tessa dp_S': [16, 3], 'brakk charge_S': [22, 2], 'sable charge_S': [20, 2] }
    const budgetFails = []
    for (const [name, [orig, n]] of Object.entries(BUDGET)) {
        const [id, key] = name.split(' ')
        const mv = BY_ID[id].moves[key]
        const total = mv.dmg * mv.hits
        if (!(mv.hits === n && total >= orig && total <= orig + 3)) budgetFails.push(`${name}: hits ${mv.hits}/${n} total ${total} vs ${orig}..${orig + 3}`)
    }
    ok(budgetFails.length === 0, `multi-hit budgets hold at original+0..+3 (${budgetFails.join(' | ') || 'all 9'})`)

    // determinism survives live multi-hits (dash-driven stream vs CPU)
    const runRH = (seed) => {
        const mm = e.createMatch({ seed, p1: { ...BY_ID.hyde, cpu: false }, p2: { ...BY_ID.kade, cpu: true } })
        go(mm)
        const hs = []
        for (let k = 0; k < 600; k++) {
            const c = k % 60
            e.step(mm, [P({ right: c < 12, down: c === 10 || c === 11, lp: c === 12 }), P()])
            hs.push(e.matchHash(mm))
        }
        return hs.join(',')
    }
    ok(runRH(11) === runRH(11), 'determinism holds with multi-hit dashes in the stream')

    // the other engine consumer (guardButton mode, no hits set anywhere) is untouched
    const mmV = e.createMatch({ seed: 5, guardButton: true, p1: human('kade'), p2: human('vexa') })
    go(mmV); mmV.fighters[1].x = mmV.fighters[0].x + 1.2
    e.step(mmV, [P({ hp: true }), P()])
    for (let i = 0; i < 16; i++) e.step(mmV, [P(), P()])
    ok(mmV.events.filter((ev) => ev.kind === 'hit').length === 1 && 100 - mmV.fighters[1].hp === 9,
        'guardButton consumer still single-hits (9 dmg, one event)')

    // determinism: seed + pad streams -> identical hashes
    const run = (seed) => {
        const mm = e.createMatch({ seed, p1: human('kade'), p2: human('hyde') })
        go(mm)
        const hs = []
        for (let k = 0; k < 900; k++) {
            e.step(mm, [P({ right: k % 40 < 20, lp: k % 37 === 0, down: k % 90 === 0 }), P({ left: k % 50 < 25, hk: k % 53 === 0 })])
            hs.push(e.matchHash(mm))
        }
        return hs.join(',')
    }
    ok(run(3) === run(3), 'same seed + same pads -> identical hash stream')
    const runCpu = (seed) => {
        const mm = e.createMatch({ seed, p1: { ...BY_ID.kade, cpu: true }, p2: human('hyde') })
        go(mm)
        const hs = []
        for (let k = 0; k < 900; k++) { e.step(mm, [P(), P()]); hs.push(e.matchHash(mm)) }
        return hs.join(',')
    }
    ok(runCpu(3) !== runCpu(4), 'different seed -> different CPU stream')

    // the game can be won: every CPU tier beats an idle dummy 2-0
    for (const id of LADDER) {
        const mm = e.createMatch({ seed: 1234, p1: { ...BY_ID[id], cpu: true }, p2: human('vexa') })
        let g = 0
        while (mm.phase !== 'done' && g++ < 60 * 60 * 4) e.step(mm, [P(), P()])
        ok(mm.phase === 'done' && mm.winner === 0 && mm.fighters[0].wins >= 2, `CPU ${id} completes a match vs idle`)
    }

    // round + match structure: two KOs = done, timer decrements
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    const t0 = m.timer
    for (let i = 0; i < 60; i++) e.step(m, [P(), P()])
    ok(m.timer === t0 - 60, 'clock ticks 1 per second')
    let g = 0
    while (m.phase !== 'done' && g++ < 60000) { m.fighters[1].hp = 0; e.step(m, [P(), P()]) }
    ok(m.phase === 'done' && m.winner === 0 && m.fighters[0].wins >= 2, 'match completes when rounds are won')

    // ---- #11731 gap 1: the PERFECT callout (1991 arcade law) -----------------------
    // A round taken without taking a scratch shouts PERFECT, not K.O. — but only
    // where the cabinet opts in (perfectCall): VIPER PIT presents PERFECT through
    // its #1106 judge quotes and must not double up, and the finisher branch in
    // resolveHit still overrides with FINISH! right after koRound returns.
    {
        const mm = e.createMatch({ seed: 9, perfectCall: true, p1: human('kade'), p2: human('vexa') })
        go(mm)
        e.forceKO(mm, 0)
        ok(mm.phase === 'ko' && mm.banner === 'PERFECT!' && mm.fighters[0].wins === 1,
            `flawless round wins PERFECT! (banner ${mm.banner})`)
    }
    {
        const mm = e.createMatch({ seed: 9, perfectCall: true, p1: human('kade'), p2: human('vexa') })
        go(mm)
        mm.fighters[0].hp = 50
        e.forceKO(mm, 0)
        ok(mm.banner === 'K.O.', `a round won after taking damage stays K.O. (banner ${mm.banner})`)
    }
    {
        // flag off (ViperPit default): even a flawless round shouts K.O.
        const mm = e.createMatch({ seed: 9, p1: human('kade'), p2: human('vexa') })
        go(mm)
        e.forceKO(mm, 0)
        ok(mm.banner === 'K.O.', 'perfectCall off: flawless round still K.O. (ViperPit regression)')
    }
    {
        // shell wiring: IRON RING opts in at both createMatch sites; VIPER PIT does not
        const g = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
        const v = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/ViperPit/index.jsx'), 'utf8'))
        ok(/perfectCall: true/.test(g) && !/perfectCall/.test(v), 'IRON RING passes perfectCall, VIPER PIT does not')
    }

    // ---- #11731 gap 3: a 150 ms-per-direction roll must land ------------------------
    // The motion window used to be 16 ticks / 9 gap: a real human rolling QCF at
    // ~150 ms per direction (9 ticks each, diagonals included) whiffed, because the
    // down entry ages out before the press. 24/12 lands it — this is the pin.
    {
        const mm = e.createMatch({ seed: 9, p1: human('kade'), p2: human('vexa') })
        go(mm)
        const roll = []
        for (let i = 0; i < 9; i++) roll.push({ down: true })
        for (let i = 0; i < 9; i++) roll.push({ down: true, right: true })
        for (let i = 0; i < 9; i++) roll.push({ right: true })
        roll.push({ right: true, lp: true }) // the press rides the last forward tick
        let spawned = 0
        for (const q of roll) { e.step(mm, [P(q), P()]); if (mm.projectiles.length) spawned = 1 }
        for (let i = 0; i < 30; i++) { if (mm.projectiles.length) spawned = 1; e.step(mm, [P(), P()]) }
        ok(spawned === 1 || mm.fighters[0].move === 'qcf',
            `150 ms/dir QCF roll fires the special (spawned ${spawned}, move ${mm.fighters[0].move})`)
    }
}

if (MUT) {
    globalThis.__IRONRING_NOHIT__ = true
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.2
    hp = m.fighters[1].hp
    e.step(m, [P({ hp: true }), P()])
    for (let i = 0; i < 16; i++) e.step(m, [P(), P()])
    ok(m.fighters[1].hp === hp, 'MUTANT check: with the patched gate no damage ever lands (harness bites)')
    globalThis.__IRONRING_NOHIT__ = false
    pull(path.join(HERE, '../src/engine/.mutant-fighting.mjs'))

    // targeted mutant (#1734): make the freeze deaf (sensing stopped mid-freeze)
    // — the buffered normal->special chain must break while the raw lp still hits.
    const fs2 = await import('node:fs')
    const src2 = fs2.readFileSync(SRC, 'utf8')
    const mut2 = src2.replace('const frozen = senseInputs(m, pads)', 'const frozen = [emptyPad(), emptyPad()] // MUTANT: freeze goes deaf')
    ok(mut2 !== src2, 'mutate: freeze-sensing line found to patch')
    plantNew(path.join(HERE, '../src/engine/.mutant-fighting2.mjs'), mut2)
    const e2 = await import(`../src/engine/.mutant-fighting2.mjs?c=${Date.now()}m2`)
    {
        const mm = e2.createMatch({ seed: 7, p1: { ...BY_ID.kade, cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
        { let g = 0; while (mm.phase !== 'fight' && g++ < 400) e2.step(mm, [P(), P()]) }
        mm.fighters[1].x = mm.fighters[0].x + 1.2
        const hpBefore = mm.fighters[1].hp
        e2.step(mm, [P({ lp: true }), P()])
        for (let i = 0; i < 5; i++) e2.step(mm, [P(), P()])
        for (const q of [{ down: true }, { down: true, right: true }, { right: true }, { right: true, lp: true }, {}, {}, {}]) e2.step(mm, [P(q), P()])
        ok(mm.fighters[1].hp < hpBefore, 'mutant2 baseline: the lp link still lands (only the freeze is deaf)')
        ok(mm.fighters[0].move !== 'qcf', `MUTANT check: chain dies when the freeze cannot hear inputs (move ${mm.fighters[0].move})`)
    }
    pull(path.join(HERE, '../src/engine/.mutant-fighting2.mjs'))
}

// ---- #3142 juice: the ring answers every swing ---------------------------------
// The refreshed juice audit (#1130 bar, 2026-11-24) scored IRON RING 0%: its
// primary action `a` was silent — move starts gave the shell no callback, and the
// contract state omitted the match phase, so PREP probed through the round-intro
// freeze where inputs are ignored by design. The fix (mini's checkpoint, shipped
// here): startMove pushes a juice-only 'whiff' event for every move start except
// throws (their reaction rides the 'airgrab' event), the cabinet voices it the
// same frame (whoosh + spark), and contract state() exposes phase. Pinned here
// so silence can never return.
if (!MUT) {
    const jsrc = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
    ok(/e\.kind === 'whiff'/.test(jsrc) && /scene\.spark\(/.test(jsrc), 'juice gate: the cabinet voices the whiff (sfx + spark at the fighter)')
    ok(/phase: gs\.phase/.test(jsrc), 'juice gate: contract state exposes phase so PREP waits out the round intro')
    const esrc = await import('node:fs').then((fs) => fs.readFileSync(SRC, 'utf8'))
    ok(/kind: 'whiff'/.test(esrc) && /key !== 'throw'/.test(esrc), 'juice gate: startMove emits a whiff for every move start except throws')

    // live: the whiff lands on the SAME tick the attack starts, not when it hits
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    m.events.length = 0
    e.step(m, [P({ lp: true }), P()])
    ok(m.fighters[0].st === 'attack', 'juice pin: lp press starts an attack')
    ok(m.events.some((ev) => ev.kind === 'whiff' && ev.by === 0 && ev.mv === 'lp'), 'juice pin: the swing is announced the frame it starts (whiff mv lp)')

    // the jump attack answers too
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    e.step(m, [P({ up: true }), P()])
    m.events.length = 0
    let sawAl = false
    for (let i = 0; i < 4 && !sawAl; i++) {
        e.step(m, [P({ lp: true }), P()])
        sawAl = m.events.some((ev) => ev.kind === 'whiff' && ev.mv === 'al')
    }
    ok(sawAl, 'juice pin: the jump attack also announces itself (whiff mv al)')

    // throws stay off this path — the airgrab already carries their reaction
    m = e.createMatch({ seed: 5, p1: human('kade'), p2: human('vexa') })
    go(m)
    m.fighters[1].x = m.fighters[0].x + 1.2
    e.step(m, [P({ right: true, hk: true }), P()])
    ok(m.fighters[0].move === 'throw', `juice pin: close fwd+hk grabs (move ${m.fighters[0].move})`)
    ok(!m.events.some((ev) => ev.kind === 'whiff'), 'juice pin: a throw start emits no whiff (the airgrab carries it)')
}

if (MUT) {
    // targeted mutant (#3142): neuter the whiff push — the swing is back to
    // silence, the live pin must bite.
    const fs3 = await import('node:fs')
    const src3 = fs3.readFileSync(SRC, 'utf8')
    const mut3 = src3.replace(`if (key !== 'throw') m.events.push({ t: m.tick, kind: 'whiff'`, `if (false && key !== 'throw') m.events.push({ t: m.tick, kind: 'whiff'`)
    ok(mut3 !== src3, 'mutate: whiff-push line found to patch')
    plantNew(path.join(HERE, '../src/engine/.mutant-fighting3.mjs'), mut3)
    const e3 = await import(`../src/engine/.mutant-fighting3.mjs?c=${Date.now()}m3`)
    {
        const mm = e3.createMatch({ seed: 5, p1: { ...BY_ID.kade, cpu: false }, p2: { ...BY_ID.vexa, cpu: false } })
        { let g = 0; while (mm.phase !== 'fight' && g++ < 400) e3.step(mm, [P(), P()]) }
        e3.step(mm, [P({ lp: true }), P()])
        ok(mm.fighters[0].st === 'attack', 'mutant3 baseline: lp still starts an attack (only the whiff dies)')
        ok(!mm.events.some((ev) => ev.kind === 'whiff'), 'MUTANT check: with the whiff push neutered no swing is announced (harness bites)')
    }
    pull(path.join(HERE, '../src/engine/.mutant-fighting3.mjs'))
}

// ---- README honest-gaps honesty (#2569) ----------------------------------------
// parseGaps (scripts/lib/idle.mjs) turns this README's "## Honest gaps" section
// into the never-dry ladder's targets. The stun/air-throw bullet was a phantom:
// both mechanics shipped in #1792 (engine `stunMeter`/`airThrow`, gated in the
// #1785 block above), yet the line still counted as an open gap — it scored
// IRON RING as the shelf's weakest title and nearly had a lane rebuild shipped
// mechanics. Pinned: every bullet in the section carries a CLOSED marker, the
// parser counts zero open gaps here, and the phantom never returns.
{
    const { readFileSync } = await import('node:fs')
    const { parseGaps } = await import('./lib/idle.mjs')
    const md = readFileSync(path.join(HERE, '../src/games/IronRing/README.md'), 'utf8')
    const gaps = parseGaps(md)
    const sec = ((md.split(/^##\s+Honest gaps/im)[1] || '').split(/^##\s/m)[0])
    const marked = (sec.match(/^\s*-\s*\*\*CLOSED by/gim) || []).length
    ok(marked >= 7, `README gaps section carries its CLOSED markers (got ${marked}, want >= 7)`)
    ok(gaps.length === 0,
        `no counted gap left in the README (#2569)${gaps.length ? ' — leaked: ' + gaps.map((g) => g.slice(0, 60)).join(' | ') : ''}`)
    ok(!gaps.some((g) => /stun system|throws escapable in air/i.test(g)),
        'the stun/air-throw phantom no longer counts for the ladder (#2569)')
}

console.log(`part A: ${pass} ok, ${fail} fail`)

// ---- #11721: compact-landscape HUD layout (pure, Node) ---------------------------
// The clock and the names: where the two load-bearing labels sit per viewport.
// A phone turned sideways collapses the shell's rails onto the top band and
// rides the pad's mode pill top-centre — exactly on the classic timer seat and
// the nameplate seats — so compact landscape drops the timer plate below the
// band and the nameplates below the bars; every other viewport keeps the
// classic placement (the #8088 seats) untouched.
{
    const land = hudLayout(844, 390)
    const desk = hudLayout(1280, 720)
    const port = hudLayout(390, 844)
    ok(land.compact && !desk.compact && !port.compact,
        `compact is landscape-phone-only (844x390 ${land.compact}, 1280x720 ${desk.compact}, 390x844 ${port.compact})`)
    ok(land.timerTop >= land.by + land.bh + 8,
        `compact: the timer plate drops below the top band (timerTop ${land.timerTop.toFixed(1)} vs band bottom ${(land.by + land.bh).toFixed(1)})`)
    ok(land.plateY >= land.by + land.bh,
        `compact: the nameplates ride below the bars, past the chip band (plateY ${land.plateY.toFixed(1)})`)
    ok(Math.abs(desk.timerTop - (desk.by - 4)) < 0.01 && desk.plateY > desk.by && desk.plateY < desk.by + desk.bh,
        `desktop keeps the classic seats (timer plate ${desk.timerTop.toFixed(1)}, nameplate inside the bar ${desk.plateY.toFixed(1)})`)
    ok(Math.abs(port.timerTop - (port.by - 4)) < 0.01 && port.plateY > port.by && port.plateY < port.by + port.bh,
        `portrait keeps the classic seats (timer plate ${port.timerTop.toFixed(1)}, nameplate inside the bar ${port.plateY.toFixed(1)})`)
    ok(land.timerW > 0 && land.bw > 0 && land.bh > 0, 'the layout carries the bar geometry the renderer shares')
}

// ---- #11731 gap 2: the meter stack clears the phone pad (pure, Node) --------------
// The pad sits over the HUD's bottom edge in both phone orientations: a portrait
// phone owns a bottom band (measured 212px at 390x844 — the strips sat at y 760
// under the d-pad and the K/FIRE buttons), a landscape phone releases the band
// (#10073) but pins the clusters to the margins (measured 844x390: d-pad x12-192,
// K/FIRE x652-832 — the corner strips collided with both). The law: the band
// height (--vcpad-h) lifts the whole stack above the pad in portrait; compact
// landscape shrinks each strip and seats it in the dead-centre corridor between
// the margin clusters; desktop keeps the classic bottom corners byte-identical.
{
    // Desktop 1280x720, no pad: the classic seat, to the pixel.
    const desk = hudLayout(1280, 720, 0)
    const deskMy = 720 * 0.9, deskMw = 1280 * 0.28
    ok(desk.my === deskMy && desk.mw === deskMw && desk.mx0 === 1280 * 0.03
        && desk.mx1 === 1280 - 1280 * 0.03 - deskMw,
        `desktop keeps the classic bottom corners (my ${desk.my.toFixed(1)}, mw ${desk.mw.toFixed(1)}, mx0 ${desk.mx0.toFixed(1)}, mx1 ${desk.mx1.toFixed(1)})`)
    ok(desk.gy === deskMy - desk.mhh - Math.max(7, 720 * 0.016) && desk.sy < desk.gy && desk.gy < desk.my,
        'desktop keeps the classic stack offsets (stun above guard above meter)')

    // Portrait 390x844 with the measured 212px band: the lift fires and the
    // whole stack — stun top to METER legend baseline — clears the band top.
    const band = 212
    const port = hudLayout(390, 844, band)
    const bandTop = 844 - band
    ok(port.my < 844 * 0.9 && port.my > 0,
        `portrait: the lift fires (my ${port.my.toFixed(1)} vs classic ${(844 * 0.9).toFixed(1)})`)
    ok(port.meterY < bandTop && port.sy >= 0,
        `portrait: the stack clears the ${band}px band (legend ${port.meterY.toFixed(1)} < band top ${bandTop}, stun top ${port.sy.toFixed(1)})`)
    // Can-fail pin: the PRE-FIX portrait seat (classic my = H*0.9) put the
    // stack's lowest ink at y ~788, inside the 632..844 band — the bug gap 2
    // fixes. If this ever stops intersecting, the pin is measuring nothing.
    const preFixInk = 844 * 0.9 + Math.max(7, 844 * 0.016) + Math.max(11, 844 * 0.018)
    ok(preFixInk > bandTop,
        `can-fail pin: the classic portrait seat sits under the band (ink ${preFixInk.toFixed(1)} > band top ${bandTop})`)

    // Compact landscape 844x390, released band (padBand 0): each strip shrinks
    // and seats inside the corridor between the margin clusters (law's cluster
    // estimate H*0.5+24 = 219, measured clusters end at x192 / start at x652).
    const land = hudLayout(844, 390, 0)
    const cluster = 390 * 0.5 + 24
    ok(land.mw < 844 * 0.28 && land.mw >= 72,
        `compact landscape: each strip shrinks into the corridor (mw ${land.mw.toFixed(1)} vs classic ${(844 * 0.28).toFixed(1)}, floor 72)`)
    ok(land.mx0 >= cluster && land.mx1 + land.mw <= 844 - cluster,
        `compact landscape: both strips sit between the margin clusters (P1 ${land.mx0.toFixed(1)}..${(land.mx0 + land.mw).toFixed(1)}, P2 ${land.mx1.toFixed(1)}..${(land.mx1 + land.mw).toFixed(1)}, corridor ${cluster}..${(844 - cluster).toFixed(1)})`)
    ok(land.mx1 >= land.mx0 + land.mw,
        `compact landscape: the two strips never overlap (P1 ends ${(land.mx0 + land.mw).toFixed(1)}, P2 starts ${land.mx1.toFixed(1)})`)
    ok(land.sy >= 0 && land.meterY <= 390,
        `compact landscape: the stack stays on screen (stun ${land.sy.toFixed(1)}, legend ${land.meterY.toFixed(1)})`)
    // A near-square short window: the corridor is too narrow for two strips —
    // they seat at the same inboard edge rather than inverting the row.
    const sq = hudLayout(500, 400, 0)
    ok(sq.mw === 72 && sq.mx1 >= sq.mx0,
        `a corridor too narrow seats both strips at one edge, never inverted (mw ${sq.mw}, mx0 ${sq.mx0}, mx1 ${sq.mx1})`)
    // Compact landscape with the band HELD (#3986 overflow row withholds the
    // #10073 release): the lift still fires on top of the corridor seat.
    const held = hudLayout(844, 390, 120)
    ok(held.meterY < 390 - 120 && held.mx0 >= cluster,
        `a held band lifts the corridor seat above it (legend ${held.meterY.toFixed(1)} < ${(390 - 120).toFixed(1)})`)
}

// ---- Part A2: the online select-start gate (#1761) ------------------------------
// The wire carries the guest's pick on its own 'pick' message; the host is the
// launch authority. A FIGHT press that precedes the guest's pick must DEFER the
// start, and the late pick must fire it with the guest's real choice — never a
// seeded placeholder standing in for the challenger (#1761 item 4).
console.log('part A2: online select gate (netselect.js)')
{
    const { createHostSelect } = await import(bust('../src/games/IronRing/netselect.js'))
    const s1 = createHostSelect()
    const c1 = s1.commit('kade')
    ok(c1.start === null && c1.waiting === true, 'a FIGHT press before the guest pick DEFERS the start (waiting)')
    const g1 = s1.onPick('sable')
    ok(g1.start && g1.start.hostChar === 'kade' && g1.start.guestChar === 'sable',
        'the late pick launches with the guest REAL choice (sable), not a placeholder')

    const s2 = createHostSelect()
    s2.onPick('vexa')
    const c2 = s2.commit('hyde')
    ok(c2.start && c2.start.hostChar === 'hyde' && c2.start.guestChar === 'vexa' && c2.waiting === false,
        'a pick that lands before the host commits launches immediately with it')

    const s3 = createHostSelect()
    s3.onPick('vexa')
    s3.commit('hyde')
    const re = s3.onPick('brakk')
    ok(re.start === null, 'a re-pick after the host already started cannot relaunch the match')

    // #2478 (the #2476 pattern): a challenger who LEAVES must un-hang the
    // host — index.jsx drives hostSelect.reset() from onJoin/onLeave; the
    // machine pins here say what that reset must guarantee.
    const s4 = createHostSelect()
    s4.commit('kade')
    ok(s4.waiting === true, 'gate is waiting while the challenger owes a pick')
    s4.reset()
    ok(s4.waiting === false && s4.state.guestChar === null && s4.commit('kade').waiting === true,
        'a challenger LEAVING un-hangs the host: pending launch voided, next FIGHT re-arms the wait')

    const s5 = createHostSelect()
    s5.commit('kade')
    s5.onPick('vexa')
    s5.reset()
    ok(s5.commit('kade').start === null && s5.onPick('sable').start && s5.state.guestChar === 'sable',
        'leave after a stored pick: the stale choice is gone and the NEXT joiner fires it fresh')

    // #2478, the DEEPER bug (#2476 found it for ViperPit): relay/core.js
    // FORWARD_TYPES never carried 'pick' — the relay silently dropped every
    // challenger pick, so IronRing's #1761 gate could defer forever. Lock the
    // allowlist itself, and lock that unknown types STILL die.
    {
        const core = await import(bust('../relay/core.js'))
        const room = core.newRoom('IRON', 2)
        core.join(room, 'sock-host')
        core.join(room, 'sock-guest')
        const fwd = core.relay(room, 'sock-guest', { t: 'pick', s: 1, char: 'vexa' })
        ok(fwd.ok === true && fwd.to.length === 1 && fwd.to[0] === 'sock-host',
            'relay forwards a challenger pick to the host (allowlist carries pick)')
        const bad = core.relay(room, 'sock-guest', { t: 'pickx', s: 1 })
        ok(bad.ok === false && bad.err === 'type', 'relay still refuses unknown wire types (allowlist stays an allowlist)')
    }

    // ---- #13250 scout round 28: the phone select is browsable by tap -------
    // The grid is canvas-drawn; before this the only pointer path was "confirm
    // the default cursor", so a phone player was locked to KADE. The cabinet
    // source must carry the hit-test browse branch AND the coarse-pointer hint
    // (the browser leg below proves the behaviour; these pin the wiring).
    {
        const g = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
        ok(g.includes('if (hit >= 0 && hit !== cursor && !window.__IRONRING_NOSELECTTAP__) { cursor = hit;'),
            'a tap on another portrait walks the cursor there — the phone select browse (#13250)')
        ok(g.includes("(pointer: coarse)"),
            'the select hint switches to the tap grammar on a coarse primary pointer (#13250)')
        ok(g.includes('TAP A PORTRAIT · TAP IT AGAIN TO FIGHT'),
            'the coarse-pointer hint names the browse-then-confirm grammar (#13250)')
    }

    // ---- #13250 scout round 28 (round-27 gap 5): every rung carries a bed --
    // Six home stages, six ORIGINAL beds in the shared MUSIC table, and the
    // loop's per-frame contract: the bed rides the fight, everything else —
    // pause and desync included — is silent.
    {
        const st = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/stages.js'), 'utf8'))
        const ac = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/utils/AudioController.js'), 'utf8'))
        const beds = [...st.matchAll(/bed: '(\w+)'/g)].map((m) => m[1])
        ok(beds.length === 6 && new Set(beds).size === 6, `six stages, six unique beds (${beds.join(', ')})`)
        ok(beds.every((b) => ac.includes(`${b}: {`)), 'every stage bed exists in the shared MUSIC table')
        const g2 = await import('node:fs').then((fs) => fs.readFileSync(path.join(HERE, '../src/games/IronRing/index.jsx'), 'utf8'))
        ok(g2.includes("const bed = scr === 'play' && !pausedRef.current && !desyncRef.current && gs ? stage.bed : null"),
            'the loop carries the per-frame bed contract — play only, pause/desync silent (#13250)')
    }

    if (MUT) {
        // Mutant: restore the pre-#1761 behavior — commit launches immediately,
        // so a guest pick still in flight is dropped for a seeded placeholder.
        // The deferral invariant above must go RED on this.
        const fsx = await import('node:fs')
        const NSRC = path.join(HERE, '../src/games/IronRing/netselect.js')
        const src = fsx.readFileSync(NSRC, 'utf8')
        // Delete the gate line so `commit` falls straight through to launch —
        // the pre-#1761 behavior where a FIGHT press starts the match even if
        // the guest's pick is still in flight (and becomes a placeholder).
        const mutated = src.replace(
            'if (guestChar == null) return { start: null, waiting: true }',
            '// MUTANT: the gate is gone — commit launches before the pick lands')
        ok(mutated !== src, 'mutate: netselect gate line found to patch')
        const MNS = path.join(HERE, '../src/games/IronRing/.mutant-netselect.mjs')
        plantNew(MNS, mutated)
        const { createHostSelect: mutHost } = await import(bust(MNS))
        const ms = mutHost()
        const mc = ms.commit('kade')
        const deferred = mc.start === null && mc.waiting === true
        ok(!deferred, 'MUTANT check: the gate is gone — commit launches immediately, dropping the in-flight pick (harness bites)')
        pull(MNS)
    }
}

// ---- mutate-dialogue: prove the matchup-line gate bites --------------------------
// Revert matchupLine to the pre-#1761 behavior (ignore the matchup table, always
// return the legacy single quote). The Part A "specific table entry" assertion
// above must go RED on this — the harness catches a revert to generic quotes.
if (process.argv.includes('--mutate-dialogue')) {
    console.log('mutate-dialogue: proving the matchup-line gate bites')
    const fsx = await import('node:fs')
    const FSRC = path.join(HERE, '../src/games/IronRing/fighters.js')
    const src = fsx.readFileSync(FSRC, 'utf8')
    const mutated = src
        .replace('if (opp && table[opp]) return table[opp]', '// MUTANT: matchup table ignored')
        .replace('return table._default || def.quote || \'\'', 'return def.quote || \'\'')
    ok(mutated !== src, 'mutate-dialogue: matchupLine lines found to patch')
    const MF = path.join(HERE, '../src/games/IronRing/.mutant-fighters.mjs')
    plantNew(MF, mutated)
    const mf = await import(bust(MF))
    ok(mf.matchupLine('kade', 'vexa', 'win') !== mf.BY_ID.kade.win.vexa, 'MUTANT: the specific matchup line no longer resolves (Part A assertion goes red)')
    ok(mf.matchupLine('kade', 'vexa', 'win') === mf.BY_ID.kade.quote, 'MUTANT: the line collapses to the legacy single quote (harness bites)')
    pull(MF)
    console.log(`ironringcheck (mutate-dialogue): ${pass} ok, ${fail} fail`)
    process.exit(fail ? 1 : 0)
}

// ---- mutate-crush: prove the guard-crush gate bites ------------------------------
// Kill the gauge drain (a block costs the guard nothing). The "a block that
// empties the gauge crushes the guard" assertion above must go RED on this —
// a cabinet that quietly stopped crushing would ship as a passive block fest.
if (process.argv.includes('--mutate-crush')) {
    console.log('mutate-crush: proving the guard-crush gate bites')
    const fsx = await import('node:fs')
    const src = fsx.readFileSync(SRC, 'utf8')
    const mutated = src.replace(
        'def.guard = Math.max(0, def.guard - raw)',
        'def.guard = Math.max(0, def.guard) // MUTANT: the gauge never drains')
    ok(mutated !== src, 'mutate-crush: the drain line found to patch')
    const MF = path.join(HERE, '../src/engine/.mutant-fighting3.mjs')
    plantNew(MF, mutated)
    const mc = await import(bust(MF))
    {
        const c = mc.createMatch({ seed: 9, guardCrush: true, p1: human('kade'), p2: human('vexa') })
        { let g = 0; while (c.phase !== 'fight' && g++ < 400) mc.step(c, [P(), P()]) }
        c.fighters[1].x = c.fighters[0].x + 1.4
        c.fighters[1].guard = 0
        mc.step(c, [P({ lp: true }), P({ right: true })])
        for (let i = 0; i < 12; i++) mc.step(c, [P(), P({ right: true })])
        ok(c.fighters[1].st !== 'crush' && c.fighters[1].guard > 0, 'MUTANT: the gauge never drains — no crush lands (harness bites)')
    }
    pull(MF)
    console.log(`ironringcheck (mutate-crush): ${pass} ok, ${fail} fail`)
    process.exit(fail ? 1 : 0)
}

// ---- mutate-stun: prove the input-stun gate bites ------------------------------
// Kill the meter fill (presses cost the masher nothing). The "a fast mash
// fills the stun meter and stuns the fighter" assertion above must go RED on
// this — a cabinet that quietly stopped punishing mashing would ship as a
// free button-mash fest.
if (process.argv.includes('--mutate-stun')) {
    console.log('mutate-stun: proving the input-stun gate bites')
    const fsx = await import('node:fs')
    const src = fsx.readFileSync(SRC, 'utf8')
    const mutated = src.replace(
        "if (m.inputStun && f.st !== 'stunned') f.stunMeter = Math.min(STUN_MAX, f.stunMeter + STUN_FILL * countPresses(pad, f.padPrev))",
        'if (m.inputStun) f.stunMeter = 0 // MUTANT: the meter never fills')
    ok(mutated !== src, 'mutate-stun: the fill line found to patch')
    const MF = path.join(HERE, '../src/engine/.mutant-fighting4.mjs')
    plantNew(MF, mutated)
    const ms = await import(bust(MF))
    {
        const c = ms.createMatch({ seed: 9, inputStun: true, p1: human('kade'), p2: human('vexa') })
        { let g = 0; while (c.phase !== 'fight' && g++ < 400) ms.step(c, [P(), P()]) }
        let everStunned = false
        for (let i = 0; i < 80; i++) { ms.step(c, [P({ lp: i % 4 === 0 }), P()]); everStunned = everStunned || c.fighters[0].st === 'stunned' }
        ok(!everStunned, 'MUTANT: a fast mash never stuns — the meter never fills (harness bites)')
    }
    pull(MF)
    console.log(`ironringcheck (mutate-stun): ${pass} ok, ${fail} fail`)
    process.exit(fail ? 1 : 0)
}

// ---- mutate-continue: prove the ladder-loss continue gate can fail --------------
// (deleting the continue branch keeps a lost ladder run silently on 'play'/'attract'
// instead of the CONTINUE? screen — the normal-mode gate below must then go red.)
if (MUTCONT) {
    console.log('mutate-continue: proving the continue-screen gate bites')
    await requireDevServer(URL)
    const mb = await launch()
    const mp = await mb.newPage({ viewport: { width: 1024, height: 640 } })
    await mp.addInitScript(() => { window.__IRONRING_NOCONTINUE__ = true })
    await mp.goto(URL, { waitUntil: 'networkidle' })
    await mp.waitForFunction(() => window.__ironRingTest, null, { timeout: 15000 })
    await mp.evaluate(() => window.__ironRingTest.start())
    await mp.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await mp.evaluate(() => window.__ironRingTest.koP1())
    await mp.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await mp.evaluate(() => window.__ironRingTest.koP1())
    await mp.waitForTimeout(3200)
    const ms = await mp.evaluate(() => window.__ironRingTest.state)
    ok(ms.screen !== 'continue' && (ms.screen === 'play' || ms.screen === 'attract'),
        `mutant: loss never reaches the continue screen (screen ${ms.screen}) — the gate would catch its removal`)
    await mb.close()
    console.log(`ironringcheck (mutate-continue): ${pass} ok, ${fail} fail`)
    process.exit(fail ? 1 : 0)
}

// ---- mutate-selecttap: prove the phone select-browse gate can fail ---------------
// (the flag restores the pre-#13250 behaviour — ANY tap confirms the DEFAULT
// cursor — so the Part B "a tap on another portrait BROWSES" assertion must go
// RED on this: the first tap on cell 4 launches the match as kade.)
if (process.argv.includes('--mutate-selecttap')) {
    console.log('mutate-selecttap: proving the select-browse gate bites')
    await requireDevServer(URL)
    const mb = await launch()
    const mp = await mb.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    await mp.addInitScript(() => { window.__IRONRING_NOSELECTTAP__ = true })
    await mp.goto(URL, { waitUntil: 'networkidle' })
    await mp.waitForFunction(() => window.__ironRingTest, null, { timeout: 15000 })
    await mp.touchscreen.tap(195, 700)
    await mp.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'select', null, { timeout: 15000 })
    const mc = await mp.evaluate(() => {
        const hud = document.querySelector('canvas[data-ironring-hud]')
        const r = hud.getBoundingClientRect()
        const W = hud.width, H = hud.height
        const cw = Math.min(W * 0.26, H * 0.42), ch = cw * 0.74
        const col = 4 % 3, row = Math.floor(4 / 3)
        const x = W / 2 - cw * 1.55 + col * (cw * 1.05) + cw * 0.5
        const y = H * 0.235 + row * (ch * 1.08) + ch * 0.5
        return { x: r.x + x * (r.width / W), y: r.y + y * (r.height / H) }
    })
    await mp.touchscreen.tap(mc.x, mc.y)
    await mp.waitForTimeout(400)
    const ms = await mp.evaluate(() => window.__ironRingTest.state)
    ok(ms.screen === 'play' && ms.p1 === 'kade' && ms.cursor !== 4,
        `mutant: the first tap launches with the DEFAULT fighter — browse is gone (screen ${ms.screen}, p1 ${ms.p1}, cursor ${ms.cursor}) — the gate would catch its removal`)
    await mb.close()
    console.log(`ironringcheck (mutate-selecttap): ${pass} ok, ${fail} fail`)
    process.exit(fail ? 1 : 0)
}

// ---- Part B: browser drive ---------------------------------------------------------
if (!MUT) {
    console.log('part B: browser drive at', URL)
    await requireDevServer(URL)
    const browser = await launch()
    const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
    const errors = []
    page.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text(), msg.location()) && !deviceNoise(msg.text())) errors.push(msg.text()) })
    page.on('pageerror', (err) => { if (!deviceNoise(err)) errors.push(String(err)) })
    await page.goto(URL, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.querySelector('canvas[data-ironring-stage]') && window.__ironRingTest, null, { timeout: 15000 })

    let shots = await page.locator('canvas[data-ironring-stage]').screenshot()
    ok(shots.length > 5000, 'attract renders a rich frame (non-trivial canvas)')

    await page.keyboard.press('Digit1')
    await page.waitForTimeout(200)
    // #1637: the coin press must land on char select — offline attract is not a
    // parking lot (regression guard for the #1104 atAttract pin).
    let sc = await page.evaluate(() => window.__ironRingTest.state && window.__ironRingTest.state.screen)
    ok(sc === 'select', `insert coin advances attract -> select (screen ${sc})`)
    await page.keyboard.press('Space')
    await page.waitForTimeout(200)
    sc = await page.evaluate(() => window.__ironRingTest.state && window.__ironRingTest.state.screen)
    ok(sc === 'play', `the pick walks into the fight (screen ${sc})`)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase !== 'intro', null, { timeout: 20000 })
    let st = await page.evaluate(() => window.__ironRingTest.state)
    ok(st && (st.phase === 'fight' || st.phase === 'ko'), `fight starts from select (phase ${st && st.phase})`)

    // walk forward while punching: inputs must reach the sim, and land when in range
    await page.keyboard.down('ArrowRight')
    let punchStarted = false, hitLanded = false
    for (let i = 0; i < 16 && !(punchStarted && hitLanded); i++) {
        await page.keyboard.press('KeyK')
        await page.waitForTimeout(200)
        const s = await page.evaluate(() => window.__ironRingTest.state)
        if (s.st[0] === 'hp' || s.st[0] === 'lp' || s.st[0] === 'hk') punchStarted = true
        if (s.hp[1] < 100) hitLanded = true
    }
    const shotA = await page.locator('canvas[data-ironring-stage]').screenshot()
    await page.keyboard.press('KeyK')
    await page.waitForTimeout(250)
    const shotB = await page.locator('canvas[data-ironring-stage]').screenshot()
    await page.keyboard.up('ArrowRight')
    ok(Buffer.compare(shotA, shotB) !== 0, 'frame changes between consecutive frames (renderer alive)')
    st = await page.evaluate(() => window.__ironRingTest.state)
    ok(punchStarted, 'keyboard attack input starts a move in the sim (inputs reach the engine)')
    ok(hitLanded || st.x[0] !== -2.6, `attack closes on the CPU (P2 hp ${st.hp[1]}, P1 x ${st.x[0]})`)

    // ---- #1761 item 5: guard crush reaches the screen ----------------------------
    // The cabinet fights with the gauge live, so a crushed guard must be a
    // VISIBLE state: the chip lands, the GUARD BREAK banner fires, the gauge
    // reads zero — and when the stagger wears off the guard resets full.
    {
        const pre = await page.evaluate(() => window.__ironRingTest.state)
        const mid = await page.evaluate(() => { window.__ironRingTest.forceCrush(); return window.__ironRingTest.state })
        // stt = the raw state (st reports move-first — a CPU mid-move used to
        // hide the crush from this check)
        await page.waitForFunction(() => {
            const s = window.__ironRingTest.state
            return s && s.stt[1] === 'crush' && s.guard[1] === 0 && s.banner === 'GUARD BREAK'
        }, null, { timeout: 5000 })
        ok(pre.hp[1] - mid.hp[1] === 7, `the crush chips ${pre.hp[1] - mid.hp[1]} (CRUSH_CHIP) and the gauge reads zero`)
        await page.waitForFunction(() => {
            const s = window.__ironRingTest.state
            return s && s.stt[1] !== 'crush' && s.guard[1] === 100
        }, null, { timeout: 5000 })
        ok(true, 'the crushed guard resets full when the stagger wears off')
    }

    // ---- #1785: input stun reaches the screen ------------------------------------
    // The cabinet fights with the meter live, so a stunned fighter must be a
    // VISIBLE state: the STUNNED banner fires, the meter reads full, and when
    // the stagger wears off the meter resets.
    {
        await page.evaluate(() => window.__ironRingTest.forceStun())
        await page.waitForFunction(() => {
            const s = window.__ironRingTest.state
            return s && s.stt[1] === 'stunned' && s.stun[1] === 100 && s.banner === 'STUNNED'
        }, null, { timeout: 5000 })
        await page.waitForFunction(() => {
            const s = window.__ironRingTest.state
            return s && s.stt[1] !== 'stunned' && s.stun[1] === 0
        }, null, { timeout: 8000 })
        ok(true, 'the stun banner fires, the meter reads full, and resets when the stagger wears off')
    }

    // ---- #1785: the air-grab window reaches the screen ---------------------------
    // The seam puts P2 in an air-grab window (CPU benched for the check); the
    // window must be a visible state and, with no escape tap, the throw lands.
    {
        const pre = await page.evaluate(() => window.__ironRingTest.state)
        await page.evaluate(() => window.__ironRingTest.forceAirGrab())
        await page.waitForFunction(() => {
            const s = window.__ironRingTest.state
            return s && s.stt[1] === 'airthrow' && s.banner === 'AIR GRAB'
        }, null, { timeout: 5000 })
        await page.waitForFunction(() => {
            const s = window.__ironRingTest.state
            return s && s.stt[1] !== 'airthrow'
        }, null, { timeout: 8000 })
        const post = await page.evaluate(() => window.__ironRingTest.state)
        ok(pre.hp[1] - post.hp[1] === 12, `the air-grab window closes and the throw lands (${pre.hp[1] - post.hp[1]} dmg)`)
    }

    // ---- #1699: real keys drive HYDE's multi-hit dash — the combo reaches the
    // screen, not just the Node sim (down, forward + punch, retry vs the CPU) ----
    await page.evaluate(() => window.__ironRingTest.setChars('hyde', 'vexa'))
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 20000 })
    let sawMulti = false
    await page.keyboard.down('ArrowRight')
    for (let i = 0; i < 14 && !sawMulti; i++) {
        await page.keyboard.press('ArrowDown')
        await page.waitForTimeout(40)
        await page.keyboard.press('KeyJ')
        for (let p = 0; p < 5 && !sawMulti; p++) {
            await page.waitForTimeout(70)
            const s = await page.evaluate(() => window.__ironRingTest.state)
            if (s && s.st[0] === 'qcf' && s.combo[0] >= 2) sawMulti = true
        }
        await page.waitForTimeout(120)
    }
    await page.keyboard.up('ArrowRight')
    ok(sawMulti, 'real keys drive HYDE dash — a 2+ hit combo lands in the browser sim')

    // round + match flow: two K.O.s end the match with the human ahead
    let guard = 0
    while (guard++ < 8 && st.wins[0] < 2 && st.phase !== 'done') {
        await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
        await page.evaluate(() => window.__ironRingTest.koP2())
        await page.waitForTimeout(200)
        st = await page.evaluate(() => window.__ironRingTest.state)
    }
    ok(st.wins[0] >= 2 || st.phase === 'done', `two K.O.s advance rounds (wins ${st.wins.join('-')}, phase ${st.phase})`)

    // pause overlay
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    const pausedVisible = await page.evaluate(() => !!document.body.innerText.match(/IRON RING|RESUME|PAUSED|CONTROL/i))
    ok(pausedVisible, '?/Esc opens the pause overlay')
    await page.keyboard.press('Escape')

    // ---- continue screen (#1103): a lost ladder run asks CONTINUE? with credits ----
    await page.evaluate(() => window.__ironRingTest.start())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await page.evaluate(() => window.__ironRingTest.koP1())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await page.evaluate(() => window.__ironRingTest.koP1())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'continue', null, { timeout: 8000 })
    st = await page.evaluate(() => window.__ironRingTest.state)
    ok(st.screen === 'continue', `ladder loss lands on the CONTINUE screen (screen ${st.screen})`)
    ok(st.continueFrames > 0 && st.credits === 3, `continue shows a countdown + full credits (frames ${st.continueFrames}, credits ${st.credits})`)
    ok(st.quote === matchupLine(st.p2, st.p1, 'win'), `the winning CPU taunts with its MATCHUP win line (${st.quote})`)
    ok(st.quote !== BY_ID[st.opponent].quote, `the taunt is matchup-specific, not the legacy quote (${st.quote})`)
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'play', null, { timeout: 4000 })
    st = await page.evaluate(() => window.__ironRingTest.state)
    ok(st.credits === 2 && st.opponent === 'vexa', `SPACE spends a credit and retries the SAME rung (credits ${st.credits}, opp ${st.opponent})`)
    // lose the retried run too, then let the countdown run out (no key) → attract
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await page.evaluate(() => window.__ironRingTest.koP1())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await page.evaluate(() => window.__ironRingTest.koP1())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'continue', null, { timeout: 8000 })
    ok((await page.evaluate(() => window.__ironRingTest.state)).credits === 2, `second loss keeps the spent credit (credits 2)`)
    await page.evaluate(() => window.__ironRingTest.expireContinue())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'attract', null, { timeout: 2000 })
    st = await page.evaluate(() => window.__ironRingTest.state)
    ok(st.screen === 'attract' && st.credits === 0, `countdown expiry ends the run at attract, credits lost (credits ${st.credits})`)

    // ---- victory quote (#1103): winning the last rung crowns with the fighter's quote ----
    await page.evaluate(() => { window.__ironRingTest.start(); window.__ironRingTest.setLadder(5) })
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await page.evaluate(() => window.__ironRingTest.koP2())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 8000 })
    await page.evaluate(() => window.__ironRingTest.koP2())
    await page.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'champion', null, { timeout: 8000 })
    st = await page.evaluate(() => window.__ironRingTest.state)
    ok(st.screen === 'champion', `winning the final rung crowns the player (screen ${st.screen})`)
    ok(st.quote === matchupLine(st.champion, st.p2, 'win'), `champion screen shows the player's MATCHUP win line (${st.quote})`)
    ok(st.quote !== BY_ID[st.champion].quote, `the victory line is matchup-specific, not the legacy quote (${st.quote})`)

    // ---- #11731 gap 6: the champion screen plays the fighter's ending sequence ----
    {
        const beats = endingLines(st.champion)
        ok(beats.length === 3, `the champion carries a three-beat ending (${st.champion}: ${beats.length} beats)`)
        ok(st.endingBeat === 0 && st.endingTotal === 3, `the sequence starts on beat 0 as the screen appears (beat ${st.endingBeat}/${st.endingTotal})`)
        // beats advance on their own world-time clock (BEAT_TICKS = 150 ≈ 2.5 s)
        await page.waitForFunction(() => window.__ironRingTest.state.endingBeat >= 1, null, { timeout: 8000 })
        // any key skips to the final beat
        await page.keyboard.press('KeyA')
        await page.waitForFunction(() => window.__ironRingTest.state.endingBeat === window.__ironRingTest.state.endingTotal - 1, null, { timeout: 4000 })
        // on the final beat the exit key returns the cabinet to attract
        await page.keyboard.press('Enter')
        await page.waitForFunction(() => window.__ironRingTest.state.screen === 'attract', null, { timeout: 4000 })
        ok(true, 'the ending advances on its clock, a key skips to the final beat, and the next key returns to attract')
    }

    // ---- #11721: compact-landscape HUD — the clock and the names stay visible ----
    // The pad pill and the collapsed chip band are DOM over the HUD canvas;
    // measure their rects against the layout law the renderer draws by.
    {
        const lpage = await browser.newPage({ viewport: { width: 844, height: 390 } })
        lpage.on('pageerror', (err) => { if (!deviceNoise(err)) errors.push(String(err)) })
        lpage.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text(), msg.location()) && !deviceNoise(msg.text())) errors.push(msg.text()) })
        await lpage.goto(URL, { waitUntil: 'networkidle' })
        await lpage.waitForFunction(() => window.__ironRingTest, null, { timeout: 15000 })
        await lpage.evaluate(() => window.__ironRingTest.start())
        await lpage.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 15000 })
        const chrome = await lpage.evaluate(() => {
            const rects = []
            for (const el of document.querySelectorAll('body *')) {
                // the chrome is buttons (the pad's mode pill, the shell chips);
                // a text-content match alone also catches the full-screen
                // wrapper whose textContent contains every label
                if (el.tagName !== 'BUTTON') continue
                const t = (el.textContent || '').trim()
                // the pad pill carries glyph ornaments around its label, so match
                // on the label inside it; the chips are exact words
                const isPill = t.includes('D-PAD')
                if (!isPill && t !== 'ARCADE' && t !== 'PAUSE') continue
                const r = el.getBoundingClientRect()
                if (r.width > 0 && r.height > 0) rects.push({ t, x: r.x, y: r.y, w: r.width, h: r.height })
            }
            const hud = document.querySelector('canvas[data-ironring-hud]')
            const hr = hud.getBoundingClientRect()
            return { rects, hud: { x: hr.x, y: hr.y, w: hr.width, h: hr.height } }
        })
        const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
        const L = hudLayout(844, 390)
        const ox = chrome.hud.x, oy = chrome.hud.y
        ok(Math.abs(chrome.hud.w - 844) < 2 && Math.abs(chrome.hud.h - 390) < 2,
            `the HUD canvas fills the landscape viewport (${chrome.hud.w}x${chrome.hud.h})`)
        const timerRect = { x: ox + 844 / 2 - L.timerW / 2, y: oy + L.timerTop, w: L.timerW, h: L.bh + 8 }
        // the name glyphs' ink box: cap height above the baseline, not the full
        // font box — the chip band's bottom edge stops above the caps
        const fs = Math.max(11, 390 * 0.024)
        const capH = fs * 0.8
        const plateL = { x: ox + 844 * 0.03 + 6, y: oy + L.plateY - capH, w: 90, h: capH + 4 }
        const plateR = { x: ox + 844 - 844 * 0.03 - 844 * 0.36 - 6 - 90, y: plateL.y, w: 90, h: plateL.h }
        const pill = chrome.rects.find((r) => r.t.includes('D-PAD'))
        const chips = chrome.rects.filter((r) => r.t !== 'PAD · D-PAD')
        ok(!!pill && chips.length >= 2, `the landscape chrome is on screen (pill ${!!pill}, chips ${chips.length})`)
        ok(pill && !hit(pill, timerRect),
            `the pad pill does not cover the round-timer plate (pill y ${pill ? pill.y.toFixed(0) : '-'}, plate y ${timerRect.y.toFixed(0)})`)
        ok(chips.every((c) => !hit(c, plateL) && !hit(c, plateR)),
            `the chip band does not cover the nameplates (chips y ${chips.map((c) => c.y.toFixed(0)).join(',')} vs plate row ${plateL.y.toFixed(0)}..${(plateL.y + plateL.h).toFixed(0)})`)
        // can-fail pin: the PRE-FIX timer seat (top-centre plate) sat under the
        // pill — if that rect is clear today the premise moved and the gate
        // above proves nothing about the fix.
        const oldTimer = { x: ox + 844 / 2 - Math.max(30, 844 * 0.033), y: oy + 390 * 0.05 - 4, w: Math.max(60, 844 * 0.066) * 2, h: Math.max(14, 390 * 0.038) + 8 }
        ok(pill && hit(oldTimer, pill), 'the pre-fix timer seat WAS under the pad pill (the bug this fix removes)')
        // pixel truth: the layout law only matters if the RENDERER draws to it.
        // Read the HUD canvas: the clock digits live at the new seat, the old
        // top-centre seat is empty, and the names ride below the bars, not in
        // them (the bar fill is gold and the LIFE legend dims below the white
        // threshold, so neither fakes a nameplate).
        const px = await lpage.evaluate((L) => {
            const hud = document.querySelector('canvas[data-ironring-hud]')
            const ctx = hud.getContext('2d')
            const dpr = hud.width / hud.getBoundingClientRect().width
            const white = (x, y, w, h) => {
                const d = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), Math.round(w * dpr), Math.round(h * dpr)).data
                let n = 0
                for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) n++
                return n
            }
            const by = L.by, bh = L.bh, fs = Math.max(11, 390 * 0.024)
            return {
                newClock: white(844 / 2 - L.timerW / 2, L.timerTop, L.timerW, bh + 8),
                oldClock: white(844 / 2 - Math.max(30, 844 * 0.033), by - 4, Math.max(60, 844 * 0.066) * 2, bh + 8),
                newNames: white(844 * 0.03 + 6, L.plateY - fs, 90, fs + 6) + white(844 - 844 * 0.03 - 844 * 0.36 - 6 - 90, L.plateY - fs, 90, fs + 6),
                oldNames: white(844 * 0.03 + 2, by, 70, bh) + white(844 - 844 * 0.03 - 844 * 0.36 - 2 - 70, by, 70, bh),
            }
        }, L)
        ok(px.newClock > 40, `the clock digits draw at the new seat (${px.newClock} white px)`)
        ok(px.oldClock === 0, `the old top-centre seat draws nothing now (${px.oldClock} white px)`)
        ok(px.newNames > 20, `the nameplates draw below the bars (${px.newNames} white px)`)
        ok(px.oldNames === 0, `the bar ends no longer carry the names (${px.oldNames} white px)`)
        await lpage.close()
    }

    // ---- #11731 gap 2: portrait — the meter stack clears the pad band ----
    // The pad's stacked bar owns the bottom band (measured 212px at 390x844)
    // and the classic strip seat (my = H*0.9) put the steel under the d-pad
    // and the K/FIRE buttons. The renderer reads --vcpad-h off :root and the
    // law lifts the stack; this block measures the REAL pad DOM rects against
    // the law's strip rects, and the HUD canvas pixels against both seats.
    {
        const ppage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
        ppage.on('pageerror', (err) => { if (!deviceNoise(err)) errors.push(String(err)) })
        ppage.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text(), msg.location()) && !deviceNoise(msg.text())) errors.push(msg.text()) })
        await ppage.goto(URL, { waitUntil: 'networkidle' })
        await ppage.waitForFunction(() => window.__ironRingTest, null, { timeout: 15000 })
        await ppage.evaluate(() => window.__ironRingTest.start())
        await ppage.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 15000 })
        const dom = await ppage.evaluate(() => {
            const vcpad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h')) || 0
            // the pad's touch surfaces carry data-vc (the d-pad box, the
            // action zone, the A/B buttons); the bar is fixed at the bottom,
            // so every visible data-vc rect below mid-screen is pad chrome
            const pad = []
            for (const el of document.querySelectorAll('[data-vc]')) {
                const r = el.getBoundingClientRect()
                if (r.width > 4 && r.height > 4 && r.top > innerHeight * 0.5 && r.bottom < innerHeight + 2) pad.push({ x: r.x, y: r.y, w: r.width, h: r.height })
            }
            const hud = document.querySelector('canvas[data-ironring-hud]')
            const hr = hud.getBoundingClientRect()
            return { vcpad, pad, ih: innerHeight, hud: { x: hr.x, y: hr.y } }
        })
        ok(dom.vcpad > 0, `the portrait pad publishes its band height (--vcpad-h = ${dom.vcpad}px — the signal the renderer reads)`)
        ok(dom.pad.length >= 4, `the pad's controls are on screen (${dom.pad.length} data-vc touch surfaces below mid-screen)`)
        const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
        // The law with the DOM's real band: the stack's ink box (stun top →
        // legend baseline + a hair of descent) per player, in page coords.
        const L = hudLayout(390, 844, dom.vcpad)
        const ox = dom.hud.x, oy = dom.hud.y
        const strip = (mx) => ({ x: ox + mx, y: oy + L.sy, w: L.mw, h: L.meterY - L.sy + 4 })
        const s1 = strip(L.mx0), s2 = strip(L.mx1)
        ok(dom.pad.every((p) => !hit(p, s1) && !hit(p, s2)),
            `no pad control covers either strip (P1 y ${s1.y.toFixed(0)}..${(s1.y + s1.h).toFixed(0)}, P2 same row, band top ${(dom.ih - dom.vcpad).toFixed(0)})`)
        ok(L.meterY + 4 < dom.ih - dom.vcpad,
            `the stack's lowest ink clears the band top (legend ${L.meterY.toFixed(1)} vs ${(dom.ih - dom.vcpad).toFixed(1)})`)
        // can-fail pin: the PRE-FIX seat (my = H*0.9) sat under the d-pad /
        // K-FIRE buttons — if that rect is clear today the premise moved and
        // the gate above proves nothing about the fix.
        const mhh = Math.max(7, 844 * 0.016), ggap = Math.max(7, 844 * 0.016)
        const gh = Math.max(4, 844 * 0.01), sgap = Math.max(4, 844 * 0.012), sh = Math.max(3, 844 * 0.008)
        const oldTop = 844 * 0.9 - mhh - ggap - gh - sgap - sh
        const oldInk = 844 * 0.9 + mhh + Math.max(11, 844 * 0.018)
        const old1 = { x: ox + 390 * 0.03, y: oy + oldTop, w: 390 * 0.28, h: oldInk - oldTop + 4 }
        ok(dom.pad.some((p) => hit(p, old1)),
            `the pre-fix strip seat WAS under the pad controls (stack y ${oldTop.toFixed(0)}..${oldInk.toFixed(0)} — the bug this fix removes)`)
        // pixel truth: the guard gauge's steel (full guard at fight start, all
        // channels > 200) draws at the law's seat, and the old seat is empty —
        // the HUD canvas carries nothing but HUD ink.
        const px = await ppage.evaluate((L) => {
            const hud = document.querySelector('canvas[data-ironring-hud]')
            const ctx = hud.getContext('2d')
            const dpr = hud.width / hud.getBoundingClientRect().width
            const white = (x, y, w, h) => {
                const d = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), Math.round(w * dpr), Math.round(h * dpr)).data
                let n = 0
                for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) n++
                return n
            }
            const mhh = Math.max(7, 844 * 0.016), ggap = Math.max(7, 844 * 0.016)
            const gh = Math.max(4, 844 * 0.01)
            const oldGy = 844 * 0.9 - mhh - ggap
            return {
                newGuard: white(390 * 0.03, L.gy, 390 * 0.28, gh) + white(390 - 390 * 0.03 - 390 * 0.28, L.gy, 390 * 0.28, gh),
                oldGuard: white(390 * 0.03, oldGy, 390 * 0.28, gh) + white(390 - 390 * 0.03 - 390 * 0.28, oldGy, 390 * 0.28, gh),
            }
        }, L)
        ok(px.newGuard > 40, `the guard steel draws at the lifted seat (${px.newGuard} white px)`)
        ok(px.oldGuard === 0, `the old under-the-pad seat draws nothing now (${px.oldGuard} white px)`)
        await ppage.close()
    }

    // ---- #13250 scout round 28: the phone select browses by tap -------------
    // Pre-fix the only tap path on select was "confirm the default cursor", so
    // a phone player was locked to KADE. A tap inside another portrait must
    // BROWSE (cursor moves, no fight); a second tap on the lit cell confirms
    // with THAT fighter; the can-fail proof is the --mutate-selecttap run
    // (flag on: the first tap launches with the default, exactly the bug).
    {
        const spage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
        spage.on('pageerror', (err) => { if (!deviceNoise(err)) errors.push(String(err)) })
        spage.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text(), msg.location()) && !deviceNoise(msg.text())) errors.push(msg.text()) })
        await spage.goto(URL, { waitUntil: 'networkidle' })
        await spage.waitForFunction(() => window.__ironRingTest, null, { timeout: 15000 })
        await spage.touchscreen.tap(195, 700) // coin anywhere -> select
        await spage.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'select', null, { timeout: 15000 })
        // the cell centre in page coords, from the SAME geometry drawHud draws
        const cell = (i) => spage.evaluate((i) => {
            const hud = document.querySelector('canvas[data-ironring-hud]')
            const r = hud.getBoundingClientRect()
            const W = hud.width, H = hud.height
            const cw = Math.min(W * 0.26, H * 0.42), ch = cw * 0.74
            const col = i % 3, row = Math.floor(i / 3)
            const x = W / 2 - cw * 1.55 + col * (cw * 1.05) + cw * 0.5
            const y = H * 0.235 + row * (ch * 1.08) + ch * 0.5
            return { x: r.x + x * (r.width / W), y: r.y + y * (r.height / H) }
        }, i)
        let sst = await spage.evaluate(() => window.__ironRingTest.state)
        ok(sst.screen === 'select' && sst.cursor === 0, `select opens on the default cursor (screen ${sst.screen}, cursor ${sst.cursor})`)
        const c4 = await cell(4)
        await spage.touchscreen.tap(c4.x, c4.y)
        await spage.waitForTimeout(200)
        sst = await spage.evaluate(() => window.__ironRingTest.state)
        ok(sst.screen === 'select' && sst.cursor === 4,
            `a tap on another portrait BROWSES, it does not launch (screen ${sst.screen}, cursor ${sst.cursor} — want select/4)`)
        await spage.touchscreen.tap(c4.x, c4.y)
        await spage.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.screen === 'play', null, { timeout: 15000 })
        sst = await spage.evaluate(() => window.__ironRingTest.state)
        ok(sst.p1 === 'hyde', `the second tap confirms the BROWSED fighter, not the default (p1 ${sst.p1} — want hyde)`)
        await spage.close()
    }

    // ---- #13250 scout round 28 (round-27 gap 5): the stage bed lives --------
    // Attract silent; the fight carries its rung's own bed; pause silences it
    // and resume brings it back. The contract is per-frame in the loop, so
    // this is the same surface every screen change rides.
    {
        const mpage = await browser.newPage({ viewport: { width: 1024, height: 640 } })
        mpage.on('pageerror', (err) => { if (!deviceNoise(err)) errors.push(String(err)) })
        mpage.on('console', (msg) => { if (msg.type() === 'error' && !relayNoise(msg.text(), msg.location()) && !deviceNoise(msg.text())) errors.push(msg.text()) })
        await mpage.goto(URL, { waitUntil: 'networkidle' })
        await mpage.waitForFunction(() => window.__ironRingTest, null, { timeout: 15000 })
        let mst = await mpage.evaluate(() => window.__ironRingTest.state)
        ok(mst && mst.bed === null, `attract is silent (bed ${mst && mst.bed})`)
        await mpage.evaluate(() => window.__ironRingTest.start())
        await mpage.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.phase === 'fight', null, { timeout: 15000 })
        await mpage.waitForTimeout(400)
        mst = await mpage.evaluate(() => window.__ironRingTest.state)
        ok(mst.bed === 'ironringDocklands', `the first rung carries its own bed (${mst.bed})`)
        await mpage.keyboard.press('Escape')
        await mpage.waitForTimeout(250)
        mst = await mpage.evaluate(() => window.__ironRingTest.state)
        ok(mst.bed === null, `pause silences the bed (${mst.bed})`)
        await mpage.keyboard.press('Escape')
        await mpage.waitForFunction(() => window.__ironRingTest.state && window.__ironRingTest.state.bed === 'ironringDocklands', null, { timeout: 15000 })
        await mpage.close()
    }

    ok(errors.length === 0, `zero page errors (${errors.slice(0, 2).join(' | ') || 'clean'})`)
    await browser.close()
}

console.log(`ironringcheck: ${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)
