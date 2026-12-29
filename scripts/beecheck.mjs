// BEEZEE — the garden audit. No browser, no dev server, ~0.1 s.
//
//   npm run beecheck              # fly every garden + pin the rules
//   npm run beecheck -- --mutate  # put eight bugs back and prove this file notices
//   npm run beecheck -- --map 0   # ASCII map of a garden, as the bee sees it
//
// Why this exists: the classic failure of a flier level is not an ugly frame, it
// is a garden that cannot actually be flown — flowers you can never hover, wind
// that outruns the thrust, a UV rule that is decoration, a web strung across the
// only way to a bloom. None of that shows up in a screenshot. All of it is a
// deterministic simulation in sim.js, and `autopilot` — the same brain the
// attract demo flies with — is the proof. A garden the autopilot cannot bank in
// is not winnable; it is furniture.
//
// THE AUDIT MUST BE ABLE TO FAIL. `--mutate` breaks every load-bearing number
// and demands the audit go red on each. A gate that passes on a broken garden is
// worse than no gate (this repo has shipped two AI agents that way).

import { readFileSync } from 'node:fs'
import { GARDENS, newGame, step, autopilot, windAt, gustAt, landRadius, CFG, FIXED_DT } from '../src/games/Beezee/sim.js'

// Mirror of sim.js's daylight fraction, so the mutation probe can compute the
// honest gap even while CFG.uvBonus is lying.
const landRadiusReal = (f) => f.hide * 0.25
const UV_REAL_BONUS = 2.2

const args = process.argv.slice(2)
const MUT = args.includes('--mutate')
const mapArg = args.includes('--map') ? +args[args.indexOf('--map') + 1] : null

let pass = 0
const fails = []
const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg) }
const section = (s) => console.log(`\n\x1b[1m${s}\x1b[0m`)

const runGarden = (gi, maxSec = CFG.day + 2) => {
    const g = newGame(gi)
    let stings = []
    const waspMax = new Array(g.world.wasps.length).fill(0)
    for (let i = 0; i < maxSec * 60 && !g.end; i++) {
        step(g, autopilot(g))
        for (const e of g.events) if (e.type === 'sting') stings.push(e.by)
        g.world.wasps.forEach((w, k) => { waspMax[k] = Math.max(waspMax[k], Math.hypot(w.x - w.home.x, w.z - w.home.z)) })
    }
    return { g, stings, waspMax }
}

if (mapArg !== null) {
    const g = newGame(mapArg)
    const W = 61
    const cell = CFG.radius * 2 / W
    const rows = []
    for (let j = 0; j < W; j++) {
        let line = ''
        for (let i = 0; i < W; i++) {
            const x = -CFG.radius + i * cell
            const z = CFG.radius - j * cell
            let ch = '.'
            if (Math.hypot(x, z) < 3.4) ch = 'H'
            for (const f of g.world.flowers) if (Math.hypot(f.x - x, f.z - z) < cell) ch = f.uv ? 'U' : (f.kind === 'daisy' ? 'd' : 't')
            for (const w of g.world.webs) if (Math.hypot(w.x - x, w.z - z) < cell) ch = '#'
            for (const w of g.world.wasps) if (Math.hypot(w.home.x - x, w.home.z - z) < cell) ch = 'W'
            if (Math.hypot(4.6 - x, 0.5 - z) < cell) ch = 'G'
            line += ch
        }
        rows.push(line)
    }
    console.log(`GARDEN ${mapArg} — ${g.world.name}  (H hive, d/t flowers, U uv-cup, # web, W wasp, G gecko)`)
    rows.forEach(r => console.log(r))
    process.exit(0)
}

// ------------------------------------------------------------------ winnable ----
for (let gi = 0; gi < GARDENS.length; gi++) {
    const { g, stings, waspMax } = runGarden(gi)
    const left = g.world.flowers.reduce((s, f) => s + f.nectar, 0)
    section(`GARDEN ${gi} — ${GARDENS[gi].name}`)
    ok(g.end === 'sun' || g.end === 'delivered',
        `autopilot died ('${g.end}') at t=${g.t.toFixed(0)}s — garden is a graveyard, not a garden (stings: ${stings.join(',')})`)
    ok(g.delivered >= 3, `autopilot banked only ${g.delivered} nectar in a full day — hovering cannot beat this wind`)
    ok(g.score >= 80, `autopilot scored ${g.score} — below the floor a real bee should clear easily`)
    ok(stings.length <= 3, `autopilot took ${stings.length} stings — hazard pressure past what a careful bee can dodge`)
    // wind, thrust and range must admit a solution: the autopilot suffers the
    // same physics the player does, so its success IS the reachability proof.
    ok(g.t >= CFG.day * 0.99, `sim ended at t=${g.t.toFixed(1)} — the day did not run its length`)
    // wasps on leash: a wanderer off the map is a wasp the player can never see coming
    waspMax.forEach((d, k) => ok(d <= 16, `wasp ${k} wandered ${d.toFixed(1)} m from home (leash 11 + orbit margin)`))
    // every hazard must be able to reach the bee it threatens, but never outrun a sprint
    ok(g.world.wasps.every(w => w.speed < CFG.sprintSpeed), 'a wasp is faster than bee sprint — no counterplay exists')
    ok(g.world.flowers.some(f => f.uv), 'no UV flower in this garden — the issue asked for ultraviolet vision')
    // and no flower may sit under a web: that is a tax, not a hazard
    for (const f of g.world.flowers) {
        ok(!g.world.webs.some(w => Math.hypot(w.x - f.x, w.z - f.z) < 2.8),
            `flower ${f.id} has a web inside 2.8 m — hovering it is unavoidable damage`)
    }
}

// ----------------------------------------------------------------- wind sign ----
{
    section('WIND + PHYSICS (sign conventions are load-bearing)')
    const g = newGame(0)
    const [wx0, wz0] = windAt(g.world, 1)
    g.bee.x = 0; g.bee.z = 0; g.bee.y = 2
    for (let i = 0; i < 60; i++) {
        g.t = 1 + i * FIXED_DT
        step(g, {})
    }
    const dot = (g.bee.x - 0) * wx0 + (g.bee.z - 0) * wz0
    const wm = Math.hypot(wx0, wz0)
    ok(wm > 0.5, `wind magnitude ${wm.toFixed(2)} — a calm meadow proves nothing about drift`)
    ok(dot > 0, `bee drifted AGAINST the wind vector (wind ${wx0.toFixed(1)},${wz0.toFixed(1)} → moved ${g.bee.x.toFixed(1)},${g.bee.z.toFixed(1)}) — the sign is inverted`)
    const drift = Math.hypot(g.bee.x, g.bee.z)
    ok(drift > wm * 0.6, `drift ${drift.toFixed(2)} m is far below the wind's ${wm.toFixed(2)} m/s — windGain lost teeth`)
}

// ------------------------------------------------------------------- squalls ----
// #6939: #81's "wind can be gentle OR violent" — the violent half. A squall is
// a magnitude-only envelope over the ambient wind: same direction (the sign pin
// above stays valid), smoothstep swell so the frame and the ear can read it.
// Every garden must schedule at least one squall that fits inside the day, the
// autopilot's winnable day above must actually SUFFER one (else the proof is
// vacuous), and gustGain must be felt — flattened to 1 the clause dies gentle.
{
    section('SQUALLS (#6939 — the violent half of #81\'s gentle-or-violent)')
    const ambientAt = (w, t) => Math.max(0, w.windBase + (Math.sin(t * 0.35) * 0.5 + Math.sin(t * 0.11 + 2) * 0.5) * w.windGust)
    for (let gi = 0; gi < GARDENS.length; gi++) {
        const g = newGame(gi)
        const sched = g.world.gusts
        ok(sched.length >= 1, `${GARDENS[gi].name}: no squall scheduled — the wind is gentle only`)
        for (const q of sched) {
            ok(q.s + q.ramp * 2 + q.hold <= CFG.day - 1.5,
                `${GARDENS[gi].name}: a squall straddles sunset (ends ${(q.s + q.ramp * 2 + q.hold).toFixed(1)}s) — no release tell`)
            const peakT = q.s + q.ramp + q.hold / 2
            ok(Math.abs(gustAt(g.world, peakT) - 1) < 1e-9,
                `${GARDENS[gi].name}: the squall at t=${q.s.toFixed(1)}s never reaches full strength`)
            ok(gustAt(g.world, q.s - 0.01) === 0 && gustAt(g.world, q.s + q.ramp * 2 + q.hold + 0.01) === 0,
                `${GARDENS[gi].name}: the squall envelope leaks outside its window — a step, not a swell`)
            // magnitude-only: at the peak the wind is the WORLD's gustGain × ambient,
            // same direction (#7298: the gain travels with the garden, not the CFG)
            const amb = ambientAt(g.world, peakT)
            const [px, pz] = windAt(g.world, peakT)
            const ratio = Math.hypot(px, pz) / amb
            ok(ratio >= g.world.gustGain * 0.98,
                `${GARDENS[gi].name}: squall peak is only ${ratio.toFixed(2)}× ambient — gustGain ${g.world.gustGain} lost teeth`)
            const dir = (g.world.seed % 7) / 7 * Math.PI * 2
            const cross = Math.abs(px * Math.sin(dir) - pz * Math.cos(dir))
            ok(cross < 1e-6 && px * Math.cos(dir) + pz * Math.sin(dir) > 0,
                `${GARDENS[gi].name}: the squall turned the wind — the sign convention is load-bearing`)
        }
        // the winnable proof must be non-vacuous: the autopilot's day suffers squalls
        let gustMax = 0, onsets = 0, releases = 0
        const g2 = newGame(gi)
        for (let i = 0; i < (CFG.day + 2) * 60 && !g2.end; i++) {
            step(g2, autopilot(g2))
            gustMax = Math.max(gustMax, g2.gust)
            for (const e of g2.events) {
                if (e.type === 'gust') onsets++
                if (e.type === 'gustEnd') releases++
            }
        }
        ok(gustMax > 0.9, `${GARDENS[gi].name}: the autopilot never felt a squall (gustMax ${gustMax.toFixed(2)}) — winnability above proves nothing about the violence`)
        ok(onsets === sched.length && releases === sched.length,
            `${GARDENS[gi].name}: ${onsets} gust / ${releases} gustEnd events for ${sched.length} squalls — the shell's cues would drift`)
    }
    // the schedule is world, not weather-of-the-moment: two builds, one meadow
    const wa = newGame(1).world.gusts, wb = newGame(1).world.gusts
    ok(wa.length === wb.length && wa.every((q, i) => q.s === wb[i].s && q.hold === wb[i].hold),
        'the squall schedule is not deterministic across builds — filed-seed replays would desync')

    // #7298 slice 1 (Jon's answer on #6951): the FIRST garden is the teaching
    // garden — its squalls were "too harsh for a new player". Law: at CLOVER's
    // worst-case squall peak (max ambient sine × its gain) the sprint airspeed
    // (sprintThrust/drag) still beats the wind by >= 0.5 m/s, so a player who
    // has NOT yet learned wind compensation can hold sprint upwind and still
    // make headway at the peak; and the first garden stays softer than the
    // later one — SUNNHY keeps the hard wind. The envelope, schedule and ambient
    // sine are untouched: same seeds rebuild the same meadow, same tells.
    {
        const sprintEqs = CFG.sprintThrust / CFG.drag
        const worstPeak = (w) => (w.windBase + w.windGust) * w.gustGain
        const clover = newGame(0).world, sunnhy = newGame(1).world
        ok(clover.gustGain < sunnhy.gustGain,
            `CLOVER gustGain ${clover.gustGain} is not softer than SUNNHY's ${sunnhy.gustGain} — the first garden teaches, the later garden punishes (#7298)`)
        ok(worstPeak(clover) <= sprintEqs - 0.5,
            `CLOVER's worst squall peak ${worstPeak(clover).toFixed(2)} m/s is within 0.5 of the sprint airspeed ${sprintEqs.toFixed(2)} — a new player holding sprint upwind cannot make headway at peak (#7298/#6951)`)
        ok(worstPeak(sunnhy) >= 12,
            `SUNNHY's worst squall peak ${worstPeak(sunnhy).toFixed(2)} m/s fell below 12 — the hard wind for later gardens must stay hard (#7298)`)
    }
}

// -------------------------------------------------------------------- sprint ----
// #6909: the controls advertise "Shift / R: Sprint" and the README calls it
// "the only thing that outruns a wasp" — but R was never read and touch had no
// sprint verb at all, so on a phone a headwind (up to ~5.4 m/s in SUNNHY's calm) cut
// ground speed and the gecko's "fast hive approach" counterplay did not exist.
// The sim half is old; the PINS are new. Drag caps walk at ~3.5 m/s and sprint
// at ~6.2 — both under the speed caps — so these measure thrust, not the cap.
const sprintFly = (sprint, secs) => {
    const g = newGame(0)
    g.bee.x = 0; g.bee.z = 0; g.bee.y = 2; g.bee.yaw = 0.7; g.bee.pitch = 0
    g.bee.vx = g.bee.vy = g.bee.vz = 0
    for (let i = 0; i < Math.round(secs * 60); i++) {
        g.t = 1 + i * FIXED_DT
        step(g, { thrust: true, sprint })
    }
    return { x: g.bee.x, z: g.bee.z, v: Math.hypot(g.bee.vx, g.bee.vy, g.bee.vz) }
}
const sprintReal = () => {
    const walk = sprintFly(false, 5)
    const run = sprintFly(true, 5)
    // wind adds the SAME vector to both runs (same garden, same clock) —
    // the difference between them is pure thrust.
    return { walk, run, gain: Math.hypot(run.x - walk.x, run.z - walk.z) }
}
{
    section('SPRINT (the advertised verb must buy ground — #6909)')
    const { walk, run, gain } = sprintReal()
    ok(run.v > walk.v + 1, `sprint top speed ${run.v.toFixed(2)} vs walk ${walk.v.toFixed(2)} — sprint does not outrun walk`)
    ok(gain > 5, `sprint gained only ${gain.toFixed(1)} m over walk in 5 s — the wind/gecko counterplay has no teeth`)
}

// ------------------------------------------------------------------- the UV rule
{
    section('UV VISION (the issue asked for it; here is the proof it matters)')
    const g = newGame(0)
    const cup = g.world.flowers.find(f => f.uv && f.nectar >= 3)
    ok(!!cup, 'garden 0 has no UV cup to test with')
    // The rule is NOT "UV opens the cup" — it is "UV WIDENS the ring".
    // Hover offset between the two radii (blind: no; UV: yes). That is the
    // skill the mode buys you: aiming tolerance against the wind.
    const off = (landRadius(cup, false) + landRadius(cup, true)) / 2
    const park = () => {
        g.bee.x = cup.x + off; g.bee.z = cup.z
        g.bee.y = cup.stemH + 0.4
        g.bee.vx = g.bee.vy = g.bee.vz = 0
    }
    const hover = (uv, secs) => {
        g.bee.nectar = 0
        for (let i = 0; i < secs * 60; i++) {
            park()
            step(g, { thrust: true, uv })
        }
        return g.bee.nectar
    }
    const daylight = hover(false, 2.5)
    ok(daylight === 0, `a daylit hover at ${off.toFixed(2)} m off-center collected ${daylight} from a UV cup — UV is decoration`)
    const uvGot = hover(true, 2.5)
    ok(uvGot >= 2, `a UV hover at the same ${off.toFixed(2)} m collected only ${uvGot} — UV mode does not actually widen the ring`)
    ok(landRadius(cup, false) < landRadius(cup, true) * 0.6,
        `UV radius ratio ${landRadius(cup, false).toFixed(2)}/${landRadius(cup, true).toFixed(2)} — the modes are too similar to matter`)
    // ordinary flowers must NOT need UV (or the game is a chore)
    const daisy = g.world.flowers.find(f => !f.uv && f.nectar >= 2)
    g.bee.nectar = 0
    const nd0 = g.bee.nectar
    for (let i = 0; i < 2 * 60; i++) {
        g.bee.x = daisy.x; g.bee.z = daisy.z
        g.bee.y = daisy.stemH + 0.4
        g.bee.vx = g.bee.vy = g.bee.vz = 0
        step(g, { thrust: true, uv: false })
        void nd0
    }
    ok(g.bee.nectar > 0, 'a plain flower demands UV — every bloom should not be a puzzle')
}

// --------------------------------------------------------------- determinism ----
{
    section('DETERMINISM (one seed = one world, browser and harness alike)')
    const run = () => {
        const g = newGame(1)
        for (let i = 0; i < 60 * 40 && !g.end; i++) step(g, autopilot(g))
        return `${g.score}|${g.bee.x.toFixed(4)}|${g.delivered}`
    }
    const a = run(), b = run()
    ok(a === b, `two runs of seed differ: ${a} vs ${b}`)
}

// ---------------------------------------------------------------- steer tells ----
{
    section('STEER TELLS (#3150 — an arrow press must answer, not just nudge)')
    const g = newGame(0)
    const ev = (inp, n = 1) => { const out = []; for (let i = 0; i < n; i++) { step(g, inp); out.push(...g.events.filter(e => e.type === 'steer')) } return out }
    const first = ev({ yaw: -1 })
    ok(first.length === 1 && first[0].axis === 'yaw' && first[0].sign < 0, 'pressing right produced no single yaw tick on the edge')
    ok(ev({ yaw: -1 }, 10).length === 0, 'holding the same steer ticks every frame — the tell must be an edge, not a drum')
    ev({})
    ok(ev({ yaw: 1 }).length === 1, 'flipping steer is a new edge — it must answer again')
    ok(Math.abs(g.bank - CFG.bankMax) < 1e-9, `bank ${g.bank} != +bankMax at full left yaw — camera tell and steer disagree`)
    ok(ev({ pitch: 1 }).length === 1, 'pitch got no tick event')
    ok(g.bank === 0, 'pitch steering tilts the bank — roll belongs to yaw only')
    ev({ yaw: -1 }); ok(Math.abs(g.bank + CFG.bankMax) < 1e-9, 'bank sign does not flip with steer direction')
    g.bee.stuck = 1
    ok(ev({ yaw: -1 }, 5).filter(e => e.axis === 'yaw').length === 0, 'steer ticks fire while tangled in a web')
    // the tell is presentation: flattening bank must not move the bee a millimetre
    const path = (bm) => { const s = CFG.bankMax; CFG.bankMax = bm; const gg = newGame(0)
        for (let i = 0; i < 60; i++) step(gg, { yaw: 1, thrust: true })
        CFG.bankMax = s; return `${gg.bee.x.toFixed(6)}|${gg.bee.z.toFixed(6)}` }
    ok(path(0) === path(CFG.bankMax), 'bee trajectory moved with bankMax — bank leaked into physics')
}

// ---------------------------------------------------------------- bird hazard ----
{
    section('BIRD HAZARD (#6906 — a committed strike you can break away from; never an inert shadow)')
    // Two probe findings this section exists to keep dead: the old dive re-homed
    // on the bee's LIVE position every tick at 15 m/s (probe: closest approach
    // 0.71 m against a full-climb sprint — a hit was certain, no counterplay),
    // and a pass whose dive window expired cruised on forever at 18 m as an
    // inert shadow (probe: bird.on=true, mode=cruise, t=-18 at g.t=30).
    const hermit = (g) => { g.world.wasps.length = 0; g.world.webs.length = 0 }
    // put the bird mid-dive, locked on the bee's CURRENT position, striking
    // down from behind-above — the exact state the commit produces.
    const forceDive = (g, bx, by, bz) => {
        hermit(g)
        const b = g.bee, bird = g.bird
        b.x = bx; b.y = by; b.z = bz; b.vx = b.vy = b.vz = 0
        b.grace = 0; b.stuck = 0; b.nectar = 0
        bird.on = true; bird.mode = 'dive'; bird.t = 8
        bird.x = bx - 8; bird.y = by + 9; bird.z = bz
        bird.sx = bx; bird.sy = by; bird.sz = bz
    }

    // (0) the commit: cruise inside 14 m of a high bee with the window open
    // locks the bee's position and screeches (the shell's cue rides this event).
    {
        const g = newGame(0)
        hermit(g)
        const b = g.bee, bird = g.bird
        b.x = 10; b.y = 6; b.z = 10; b.vx = b.vy = b.vz = 0; b.grace = 0; b.stuck = 0
        bird.on = true; bird.mode = 'cruise'; bird.t = 10
        bird.x = b.x - 8; bird.y = 18; bird.z = b.z
        step(g, {})
        ok(bird.mode === 'dive', 'cruise inside 14 m of a high bee with the window open did not commit a strike')
        ok(bird.sx === b.x && bird.sy === b.y && bird.sz === b.z,
            `the strike did not lock the bee position at commit (lock ${bird.sx ?? '—'},${bird.sy ?? '—'},${bird.sz ?? '—'} vs bee ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)})`)
        ok(g.events.some(e => e.type === 'dive'), 'the commit fired no dive event — the screech has nothing to ride')
    }

    // (1) counterplay: a bee that keeps moving is missed. Sprint straight away
    // from the strike; the bird flies the LOCKED point, reaches it, pulls up.
    {
        const g = newGame(0)
        forceDive(g, 10, 6, 10)
        g.bee.yaw = Math.PI / 2 // +x, directly away from the bird's approach
        let stung = false, sawPull = false
        for (let i = 0; i < 5 * 60; i++) {
            step(g, { thrust: true, sprint: true })
            if (g.events.some(e => e.type === 'sting' && e.by === 'bird')) stung = true
            if (g.bird.mode === 'pull') sawPull = true
            if (sawPull && !g.bird.on) break
        }
        ok(!stung, 'a bee sprinting straight away from a committed dive was still stung — the strike is not committed')
        ok(g.health === CFG.health, `the fleeing bee lost health (${g.health}/${CFG.health}) — something else reached it`)
        ok(sawPull && !g.bird.on, 'the missed strike never pulled up and departed — the bird lingers')
    }

    // (2) the strike still stings: stand in the locked point and it hits.
    // (Re-pin the bee each tick — wind would otherwise drift it off the point.)
    {
        const g = newGame(0)
        forceDive(g, 10, 6, 10)
        const hp0 = g.health
        let stung = false
        for (let i = 0; i < 3 * 60 && !stung; i++) {
            g.bee.x = 10; g.bee.y = 6; g.bee.z = 10
            g.bee.vx = g.bee.vy = g.bee.vz = 0
            g.bee.grace = 0; g.bee.stuck = 0
            step(g, {})
            stung = g.events.some(e => e.type === 'sting' && e.by === 'bird')
        }
        ok(stung, 'a bee that does not break away was never stung — the committed strike lost its teeth')
        ok(g.health === hp0 - 1, `the bird sting did not cost health (${g.health} vs ${hp0 - 1})`)
    }

    // (3) ballistic, not guided: dart the bee far away for one tick and the
    // bird must keep flying the LOCKED point, not the bee's new one.
    {
        const g = newGame(0)
        forceDive(g, 10, 6, 10)
        g.bee.z += 40 // the bee darts; a guided missile would follow
        const bird = g.bird
        const x0 = bird.x, y0 = bird.y, z0 = bird.z
        step(g, {})
        const mx = bird.x - x0, my = bird.y - y0, mz = bird.z - z0
        const n = Math.hypot(mx, my, mz) || 1
        const tsx = bird.sx - x0, tsy = bird.sy - y0, tsz = bird.sz - z0
        const nt = Math.hypot(tsx, tsy, tsz) || 1
        const tbx = g.bee.x - x0, tby = g.bee.y - y0, tbz = g.bee.z - z0
        const nb = Math.hypot(tbx, tby, tbz) || 1
        const toStrike = (mx * tsx + my * tsy + mz * tsz) / (n * nt)
        const toBee = (mx * tbx + my * tby + mz * tbz) / (n * nb)
        ok(toStrike > 0.99, `the dive veered off its locked point (alignment ${toStrike.toFixed(3)}) — it is homing again`)
        ok(toBee < 0.6, `the dive followed the bee's dart (alignment ${toBee.toFixed(3)}) — the strike is not committed`)
    }

    // (4) lifecycle: 60 s of low flight (bee under the 2.2 m strike line, so no
    // dive may trigger) — every pass whose window expires must DEPART and later
    // RETURN. Zero ticks may show the old shadow (on, cruising, t < -1).
    {
        const g = newGame(0)
        hermit(g)
        const b = g.bee
        let shadow = 0, departures = 0, returns = 0
        let wasOn = g.bird.on
        for (let i = 0; i < 60 * 60 && !g.end; i++) {
            b.x = 14; b.y = 1.3; b.z = 14
            b.vx = b.vy = b.vz = 0; b.grace = 0; b.stuck = 0
            g.health = 4
            step(g, {})
            const bird = g.bird
            if (bird.on && bird.mode === 'cruise' && bird.t < -1) shadow++
            if (wasOn && !bird.on) departures++
            if (!wasOn && bird.on) returns++
            wasOn = bird.on
        }
        ok(shadow === 0, `${shadow} ticks with the bird on, cruising and t < -1 — the inert shadow is back`)
        ok(departures >= 1, `no pass departed in 60 s of low flight — the re-arm timer never fires`)
        ok(returns >= 1, `the bird never came back in 60 s — departures without returns are a removed hazard, not a re-arm`)
    }
}

// ---------------------------------------------------------------- web struggle ----
{
    section('WEB STRUGGLE (#6908 — the web must have counterplay, and mashing must not be it)')
    const g = newGame(0)
    const tangle = () => {
        g.bee.stuck = CFG.webStuck
        g.bee.wiggle = 0
        g.bee.wiggleDir = 0
        g.bee.vx = g.bee.vy = g.bee.vz = 0
    }
    // Run until freed (capped just past the tax); report seconds tangled + freed tells.
    const run = (inp) => {
        tangle()
        let ticks = 0
        const freed = []
        while (g.bee.stuck > 0 && ticks < (CFG.webStuck + 1) * 60) {
            step(g, typeof inp === 'function' ? inp(ticks) : inp)
            for (const e of g.events) if (e.type === 'freed') freed.push(e)
            ticks++
        }
        return { secs: ticks / 60, freed }
    }
    const idleRun = run({})
    ok(idleRun.secs >= CFG.webStuck - 0.05 && idleRun.freed.length === 1 && !idleRun.freed[0].early,
        `no-input escape took ${idleRun.secs.toFixed(2)}s / early=${idleRun.freed[0] && idleRun.freed[0].early} — the web tax shrank on its own`)
    // Wiggler: flip yaw every 9 ticks (~6.7 flips/s — a human rhythm, not a mash rate)
    const flipper = (t) => ({ yaw: Math.floor(t / 9) % 2 === 0 ? 1 : -1 })
    const wiggleRun = run(flipper)
    ok(wiggleRun.secs < CFG.webStuck - 0.4,
        `a 6.7-flips/s rhythm escaped in ${wiggleRun.secs.toFixed(2)}s vs the ${CFG.webStuck}s tax — shake-loose does not pay`)
    ok(wiggleRun.freed.length === 1 && wiggleRun.freed[0].early === true,
        'the earned escape did not carry the freed {early:true} tell')
    // Mash: hold ONE direction forever — must not beat the tax (rhythm, not mashing)
    const mashRun = run({ yaw: 1 })
    ok(mashRun.secs >= CFG.webStuck - 0.05 && !mashRun.freed[0]?.early,
        `mashing one direction escaped in ${mashRun.secs.toFixed(2)}s — mashing replaced rhythm`)
    // The struggle answers back (#3150 doctrine): a tick per REAL flip, none for holds
    tangle()
    let ticks = 0
    let told = 0
    while (g.bee.stuck > 0 && ticks < 100) {
        step(g, flipper(ticks))
        told += g.events.filter(e => e.type === 'wiggle').length
        ticks++
    }
    ok(told >= 5, `only ${told} wiggle tells across a full escape — the struggle is silent`)
    tangle()
    let held = 0
    for (let t = 0; t < 60; t++) {
        step(g, { yaw: 1 })
        held += g.events.filter(e => e.type === 'wiggle').length
    }
    ok(held === 0, `holding one direction generated ${held} wiggle tells — a hold is not a rhythm`)
}

// ---------------------------------------------------------------- load drop ----
// Sting the bee with a bird's locked dive — the deterministic hurt() path
// (#6932). Shared by the LOAD DROP pins below and the pollenDrop mutation
// probe, so both measure the RULE, not some incidental hazard geometry: wasps
// and webs are cleared, the bird is re-pinned to a strike from behind-above,
// and the bee is re-pinned every tick against the wind. Flowers sit ≥12 m out
// and the gecko only reaches 1.9 m of its rock, so nothing else can reach.
const stingAt = (g, bx, by, bz, load) => {
    g.world.wasps.length = 0; g.world.webs.length = 0
    const b = g.bee, bird = g.bird
    b.nectar = load; b.pollen = load
    b.grace = 0; b.stuck = 0
    bird.on = true; bird.mode = 'dive'; bird.t = 8
    bird.x = bx - 8; bird.y = by + 9; bird.z = bz
    bird.sx = bx; bird.sy = by; bird.sz = bz
    for (let i = 0; i < 3 * 60; i++) {
        // re-pin against the wind: one tick of drift cannot move the verdict
        b.x = bx; b.y = by; b.z = bz; b.vx = b.vy = b.vz = 0
        step(g, {})
        if (g.events.some(e => e.type === 'sting')) return g.events.filter(e => e.type === 'spill')
    }
    return null
}

{
    section('LOAD DROP (#6932 — a sting drops THE load: pollen spills with the nectar)')
    // The README has said "a stung bee drops its load" since pollen existed,
    // but hurt() spilled nectar only — the declared rule was decoration, and
    // the pollen half of every trip was free insurance against wasps. Three
    // pins: the sting spills both, the trip is symmetric (one flower = one of
    // each, so "spills both" can never mean "keeps dust you never earned"),
    // and the hive banks both.

    // (1) a loaded sting drops the WHOLE trip, and says so in one spill tell.
    {
        const g = newGame(0)
        const spills = stingAt(g, 10, 6, 10, 3)
        ok(spills !== null, 'the forced dive never stung — the sting pin is broken')
        ok(g.bee.nectar === 0 && g.bee.pollen === 0,
            `a sting left the load behind (nectar ${g.bee.nectar}, pollen ${g.bee.pollen}) — clinging dust is back`)
        ok(spills && spills.length === 1 && spills[0].lost === 3 && spills[0].pollen === 3,
            `the spill tell did not carry the whole load (${JSON.stringify(spills)})`)
        ok(g.health === CFG.health - 1, 'the sting did not cost a heart')
        ok(g.pollenDelivered === 0,
            `a spilled load was counted as banked (${g.pollenDelivered}) — the counter only counts what reached the hive (#12306)`)
    }

    // (2) symmetry: one flower buys one nectar AND one pollen — and a sting on
    // an EMPTY bee is silent (no load, no spill tell, no audio lie).
    {
        const g = newGame(0)
        g.world.wasps.length = 0; g.world.webs.length = 0
        g.bird.on = false; g.bird.t = 1e6
        const f = g.world.flowers.find(fl => fl.nectar >= 1)
        ok(!!f, 'garden 0 has no flower to drink from — the collect pin is broken')
        let drank = 0
        for (let i = 0; i < 3 * 60 && !drank; i++) {
            const b = g.bee
            b.x = f.x; b.y = f.stemH + 0.4; b.z = f.z; b.vx = b.vy = b.vz = 0; b.stuck = 0
            step(g, {})
            drank = g.events.filter(e => e.type === 'collect').length
        }
        ok(drank === 1 && g.bee.nectar === 1 && g.bee.pollen === 1,
            `a flower gave nectar ${g.bee.nectar} / pollen ${g.bee.pollen} — the trip must be one of each`)
        const spills = stingAt(g, 10, 6, 10, 0)
        ok(spills !== null && spills.length === 0,
            `a sting on an empty bee fired ${spills ? spills.length : '?'} spill tells`)
    }

    // (3) the hive banks BOTH halves of the trip — pollen is points, not dust.
    {
        const g = newGame(0)
        g.world.wasps.length = 0; g.world.webs.length = 0
        g.bird.on = false; g.bird.t = 1e6
        const b = g.bee
        b.x = 0; b.y = 1; b.z = 0; b.vx = b.vy = b.vz = 0; b.nectar = 2; b.pollen = 2
        const before = g.score
        step(g, {})
        const want = 2 * CFG.nestValue + 2 * CFG.pollenValue
        ok(g.score - before === want,
            `delivery banked ${g.score - before} for 2 nectar + 2 pollen — expected ${want}`)
        ok(b.nectar === 0 && b.pollen === 0, 'delivery left the load behind')
        // #12306: the ledger column tracks the load — the count the over card
        // and the board row show (#81's "a leader board for nectar and pollen").
        ok(g.pollenDelivered === 2,
            `the hive counted ${g.pollenDelivered} banked pollen for a 2-pollen delivery — expected 2 (#12306)`)
        // and it accumulates: a second, different load ADDS — the counter is a
        // ledger, not a last-write-wins field.
        b.nectar = 1; b.pollen = 3
        step(g, {})
        ok(g.delivered === 3 && g.pollenDelivered === 5,
            `two deliveries banked ${g.delivered}🌼 / ${g.pollenDelivered}✿ — expected 3 / 5 (#12306)`)
    }
}

// ------------------------------------------------------------------ gecko law ----
// #8709: the hive-rock gecko taxes loiterers — but hurt()'s own law says the
// cost of carelessness is the trip, not the life. Pin a loiterer INSIDE the
// lash band and time the lashes: the gecko reaches 1.9 m of its rock at
// (4.6, 0.5), a band spanning 2.73–6.53 m from the hive; the deliver disk
// (hd < 2.6) is provably gecko-safe — its nearest point to the rock is
// 2.03 m. Velocity cancels the wind every tick (ground speed ≈ 0 < 1.5), the
// pin holds y = 1.2 < 2.6, and wasps/webs/bird are cleared so the gecko is
// the only sting source. Returns the g.t of each gecko sting (up to two).
const geckoLash = (g, load, maxSec) => {
    g.world.wasps.length = 0; g.world.webs.length = 0
    g.bird.on = false; g.bird.t = 1e6
    const b = g.bee
    b.nectar = load; b.pollen = load
    b.grace = 0; b.stuck = 0
    g.world.gecko.cool = 0
    const stings = []
    for (let i = 0; i < maxSec * 60 && stings.length < 2; i++) {
        const [wx, wz] = windAt(g.world, g.t)
        b.x = 5.6; b.y = 1.2; b.z = 0.5
        b.vx = -wx; b.vy = 0; b.vz = -wz
        step(g, {})
        if (g.events.some(e => e.type === 'sting' && e.by === 'gecko')) stings.push(g.t)
    }
    return stings
}

{
    section('GECKO LAW (#8709 — the cost of carelessness is the trip, not the life)')
    // The rock's tax and the rock's mercy, pinned from both sides: a lash that
    // SPILLS a load extends the gecko's cool (CFG.geckoSpillCool) so the
    // spilled bee flies home unharried — and an EMPTY loiterer is still taxed
    // on the normal 2.5–4.5 s cadence, so the gecko never becomes soft scenery.

    // (1) a spilled loiterer gets the trip-back window: no second lash inside
    // 6 s (the normal cool tops out at 4.5), and the hazard is not removed —
    // the second lash still comes, inside the extended cool's reach (≤ 9 s).
    {
        const g = newGame(0)
        const stings = geckoLash(g, 3, 10)
        ok(stings.length === 2, `the pinned loiterer drew ${stings.length} lashes in 10 s — the gecko pin is broken`)
        const gap = stings[1] - stings[0]
        ok(gap >= 6, `a spilled bee was re-lashed ${gap.toFixed(1)} s after the spill — the trip became the life (#8709 spiral)`)
        ok(gap <= 9, `the spilled loiterer was never re-lashed within 9 s — the extension removed the hazard instead of spacing it`)
        ok(g.bee.nectar === 0 && g.bee.pollen === 0, 'the gecko lash did not spill the load (#6932 stands)')
    }

    // (2) an empty loiterer keeps the normal cadence: the second lash lands
    // inside 5 s (cool 2.5–4.5). The mercy is for the spilled trip, not the bee.
    {
        const g = newGame(0)
        const stings = geckoLash(g, 0, 10)
        ok(stings.length === 2, `the empty loiterer drew ${stings.length} lashes in 10 s — the cadence pin is broken`)
        const gap = stings[1] - stings[0]
        ok(gap <= 5, `an empty loiterer was re-lashed ${gap.toFixed(1)} s later — the normal cadence is 2.5–4.5 s; the rock went soft`)
    }
}

// ------------------------------------------------------------------ mutations ----
if (MUT) {
    section('MUTATIONS — each one MUST make a real check go red')
    // Each probe returns TRUE on the honest world (baseline) and must go FALSE
    // under its mutation. A survivor is reported, and this process exits red.
    const tryMut = (name, apply, probe) => {
        const base = probe()
        ok(base, `mutation harness is broken: baseline for '${name}' is already false`)
        const save = { ...CFG }
        apply(CFG)
        const verdict = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${verdict ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(!verdict, `${name} SURVIVED — a check has stopped touching this rule`)
    }
    tryMut('windGain sign inverted', c => { c.windGain = -1 }, () => {
        const g = newGame(0)
        const [wx0, wz0] = windAt(g.world, 1)
        g.bee.x = 0; g.bee.z = 0; g.bee.y = 2
        for (let i = 0; i < 60; i++) { g.t = 1 + i * FIXED_DT; step(g, {}) }
        return g.bee.x * wx0 + g.bee.z * wz0 > 0
    })
    tryMut('carry disabled', c => { c.carry = 0 }, () => {
        const g = newGame(0)
        for (let i = 0; i < CFG.day * 60 + 5 && !g.end; i++) step(g, autopilot(g))
        return g.delivered >= 3
    })
    tryMut('steer bank flattened', c => { c.bankMax = 0 }, () => {
        const g = newGame(0)
        step(g, { yaw: 1 })
        return g.bank >= 0.06 // honest bankMax is 0.12 — hardcoded so flattening cannot chase the goal shut
    })
    tryMut('UV bonus flattened to daylight', c => { c.uvBonus = 1.01 }, () => {
        // hover the ring GAP (offset between the real radii): UV collects there,
        // and a flattened bonus must stop collecting
        const g = newGame(0)
        const cup = g.world.flowers.find(f => f.uv && f.nectar >= 3)
        // off is pinned to the HONEST numbers — if it were recomputed from the
        // mutated radius the probe would keep chasing the mutated hole shut.
        const off = (landRadiusReal(cup) + cup.hide * UV_REAL_BONUS) / 2
        let got = 0
        for (let i = 0; i < 3 * 60; i++) {
            g.bee.x = cup.x + off; g.bee.z = cup.z; g.bee.y = cup.stemH + 0.4
            g.bee.vx = g.bee.vy = g.bee.vz = 0
            step(g, { thrust: true, uv: true })
            got = Math.max(got, g.bee.nectar)
        }
        return got >= 2
    })
    tryMut('wiggleGain flattened (shake-loose dead)', c => { c.wiggleGain = 0 }, () => {
        // The honest-world wiggler escapes the tax early; with the gain flattened
        // the SAME rhythm must sit the full webStuck — struggle restored = caught.
        const g = newGame(0)
        g.bee.stuck = CFG.webStuck
        g.bee.wiggle = 0
        g.bee.wiggleDir = 0
        let ticks = 0
        while (g.bee.stuck > 0 && ticks < (CFG.webStuck + 1) * 60) {
            step(g, { yaw: Math.floor(ticks / 9) % 2 === 0 ? 1 : -1 })
            ticks++
        }
        return ticks / 60 < CFG.webStuck - 0.4
    })
    tryMut('sprint flattened to walk', c => { c.sprintSpeed = c.maxSpeed; c.sprintThrust = c.thrust }, () => {
        // #6909: with sprint equal to walk the verb buys no ground — the pin
        // that proves sprint is real must go red.
        const { walk, run, gain } = sprintReal()
        return run.v > walk.v + 1 && gain > 5
    })
    tryMut('pollenDrop flattened (clinging dust returns)', c => { c.pollenDrop = 0 }, () => {
        // #6932: with the drop flattened, a sting keeps the pollen half of the
        // load — the old bug. The sting pin must notice the dust that stayed.
        const g = newGame(0)
        stingAt(g, 10, 6, 10, 3)
        return g.bee.nectar === 0 && g.bee.pollen === 0
    })
    tryMut('squalls flattened (gentle-only returns)', c => { c.gustGain = 1 }, () => {
        // #6939: with the gain flattened the wind is gentle only — #81's violent
        // half dies. The peak-ratio pin must notice the missing violence.
        const g = newGame(1)
        const q = g.world.gusts[0]
        const peakT = q.s + q.ramp + q.hold / 2
        const amb = Math.max(0, g.world.windBase + (Math.sin(peakT * 0.35) * 0.5 + Math.sin(peakT * 0.11 + 2) * 0.5) * g.world.windGust)
        const [px, pz] = windAt(g.world, peakT)
        return Math.hypot(px, pz) / amb >= 2.0 // honest gustGain is 2.4; flattened is 1.0
    })
    tryMut('geckoSpillCool flattened (execution spiral returns)', c => { c.geckoSpillCool = 0 }, () => {
        // #8709: with the extension flattened the normal 2.5–4.5 s cadence
        // taxes a spilled loiterer inside 6 s again — the trip becomes the
        // life. The honest-world window (≥ 6 s) must go red.
        const g = newGame(0)
        const stings = geckoLash(g, 3, 10)
        return stings.length === 2 && stings[1] - stings[0] >= 6
    })
}

// #3912 (art pass, render-only): the GOAL must stay textured, warm and lit.
// beecheck is browser-free, so this pins the hive's look at the source: a comb
// map on the tiers, warm emissive that survives dusk/UV, the mouth proud of the
// 1.15-shell (the old z=1.02 sat INSIDE the sphere — invisible entrance), and
// the beacon driven by the WORLD clock, never setTimeout.
{
    const src = readFileSync(new URL('../src/games/Beezee/index.jsx', import.meta.url), 'utf8')
    ok(/map:\s*combTex/.test(src), 'hive tiers wear the comb texture (map: combTex)')
    ok(/emissive:\s*0x5a3208/.test(src) && /emissive:\s*0x3a2270/.test(src), 'hive tiers carry warm day + cool UV emissive (dusk-proof goal)')
    ok(/hiveGlow[\s\S]{0,700}AdditiveBlending/.test(src), 'the hive mouth has an additive glow beacon')
    ok(/mouth\.position\.set\(0,\s*0\.5,\s*(1\.(1[6-9]|[2-9]\d))\)/.test(src), 'the mouth sits proud of the shell (z > 1.15 — the buried-entrance bug stays fixed)')
    ok(/hiveGlow\.scale\.setScalar\(1\.35 \+ hivePulse/.test(src) && /hivePulse = 0\.5 \+ 0\.5 \* Math\.sin\(gs\.t \* 2\.6\)/.test(src), 'the beacon breathes on the world clock (gs.t, not setTimeout)')
    ok(/tier\.material = uv \? tier\.mats\.uv : tier\.mats\.day/.test(src), 'paintUv swaps the hive to its UV skin')
}

// #3916 (HUD collision, layout-only): the chrome stack owns the top band —
// ARCADE y12-38 + FEEDBACK y44-70 (left), PAUSE y12-38 + PADS y44-70 +
// WATCH y56-100 (right). The sun row sat at top-3, writing SUN under ARCADE
// and the score under PAUSE. Pin the row below the tallest stack (100px +
// gap = 6.5rem), honoring the safe-area inset, and forbid the old top-N.
{
    const src = readFileSync(new URL('../src/games/Beezee/index.jsx', import.meta.url), 'utf8')
    ok(/left-4 right-4 flex[\s\S]{0,120}calc\(8rem \+ var\(--sat, 0px\)\)/.test(src), 'the SUN/score HUD row docks below the lifted WATCH pill — 8rem, the #4048 toast law (#3916, re-docked by #4408)')
    ok(!/top-[1-5] left-4 right-4 flex/.test(src), 'the HUD row never climbs back under ARCADE/PAUSE (#3916)')
}

// #6872 (art pass, shell chrome): the shared shell footer (JALFERN.COM + BEEZEE)
// painted its dark watermark directly over the bee's brown thorax at every
// frame and resolution — attract, day, UV — so the /beezee registry entry opts
// `footer: 'none'` (Mario #5492 / RaccoonHeist #6613 precedent). Pin it: the
// watermark must never ride back over the bee.
{
    const src = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const entry = src.slice(src.indexOf("path: '/beezee'"), src.indexOf("path:", src.indexOf("path: '/beezee'") + 10))
    ok(/^\s*footer:\s*'none',/m.test(entry), 'the /beezee registry entry opts out of the shared shell footer (#6872)')
}

// #12060 (pad verb law, the #11970/#11974 family): the phone pad's A face
// dispatched Space — the bee's THRUST — but the /beezee pad declared no
// aLabel, and faceLayout defaults the label to FIRE when aLabel is unset:
// the one button that flies the bee was labelled with a verb the game does
// not have. Pin the declaration (lemmings `aLabel: 'ACT'` precedent) so the
// A face says THRUST and FIRE never rides back over it.
{
    const src = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const entry = src.slice(src.indexOf("path: '/beezee'"), src.indexOf("path:", src.indexOf("path: '/beezee'") + 10))
    ok(entry.includes("aLabel: 'THRUST'"), 'FACE-VERB: the /beezee registry pad declares aLabel THRUST — the A face says the game\'s own verb, not faceLayout\'s FIRE default (#12060)')
    ok(!/label:\s*'FIRE'/.test(entry), 'FACE-VERB: no FIRE face rides the /beezee pad — fire lives nowhere in this game (#12060)')
}

// #6909 (sprint reachability, input path): every advertised sprint key must be
// wired, and touch must carry the verb — R was dead ("Shift / R" in the
// controls, read by nothing) and the pad had no sprint button while a 5.8 m/s
// headwind cut phones to a crawl. The sim-side teeth are pinned above; these
// pin the shell wiring the browser legs depend on.
{
    const src = readFileSync(new URL('../src/games/Beezee/index.jsx', import.meta.url), 'utf8')
    ok(/keys\.has\('KeyR'\)/.test(src), 'R is dead — the controls advertise "Shift / R: Sprint" but the shell never reads KeyR (#6909)')
    ok(/thirdAction=\{\{ label: 'SPRINT', code: 'ShiftRight' \}\}/.test(src), 'the touch pad carries no SPRINT hold button — phones cannot sprint against the wind (#6909)')
}

console.log(`\nbeecheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach(f => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
