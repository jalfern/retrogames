// probe-tidal-hop — the rung-47 measurement (#6969): what does THE HOP cost
// and buy on real water? The law is pinned in tidalcheck (fire, edge, GO
// gate, cooldown, trick-inert air, determinism); this probe reads the FIELD
// the law lands in:
//
//   1. density  — a rider tapping A on the water every 1.5 s: how many hops
//                 actually fire per race (the cooldown + air time are the
//                 ceiling), and how long is the air each time?
//   2. tax      — the exit law judges hop landings like any other: what is
//                 the mean/median speed retention a hop landing pays, and how
//                 does it stack against the kicker sends of the same race?
//   3. the race — same seed, same course: autoPad baseline vs autoPad + hop
//                 taps. Does the skip buy line or burn time? (Hop air is
//                 air-fenced steering — x0.35 authority — so the honest
//                 guess is a small net cost; the probe says how small.)
//   4. spam     — a rider MASHING A every 5 ticks: the cooldown must cap the
//                 real hop rate (one hop per air+cooldown, ~1 per second at
//                 best), and the stream must stay deterministic. Spam is a
//                 toy, not an exploit — this measures the toy.
//
// No law changes here: sim.js untouched, no expectations pinned at seed-
// derived values — the probe prints distributions, the README quotes them.
//
// Usage: node scripts/probe-tidal-hop.mjs [--json <path>]
import { makeGame, step, autoPad, stateHash, EXIT_MIN, EXIT_MAX } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const RACE_TICKS = 240 * 60
const TAP_PERIOD = 90    // ticks between tap attempts (1.5 s) — a calm rider
const TAP_LEN = 2        // ticks the press is held (the edge fires on the first)
const SPAM_PERIOD = 5    // ticks between taps for the masher

const mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : NaN }
const pct = (x) => (100 * x).toFixed(1) + '%'

// run one race; hopMode: null (baseline autoPad) | 'tap' | 'spam'
const run = (seed, bay, hopMode) => {
    const gs = makeGame(seed, bay)
    const hops = []             // { tick, airTicks }
    const landTax = []          // retention paid at each hop landing
    const sendTax = []          // retention paid at each NON-hop landing (send/chatter)
    let airTicks = 0, wasAir = false, hopAir = false, taps = 0
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        const p = autoPad(gs)
        const c = gs.crafts[0]
        if (hopMode && !c.airborne && gs.lightPhase >= 1) {
            const ph = tick % (hopMode === 'spam' ? SPAM_PERIOD : TAP_PERIOD)
            if (ph < (hopMode === 'spam' ? 1 : TAP_LEN)) { p.a = true; taps++ }
        }
        const beforeHop = c.hopAir
        step(gs, p)
        tick++
        if (c.hopAir && !wasAir) airTicks = 0
        if (c.airborne) airTicks++
        // hop fired this tick?
        if (gs.events.some((e) => e.type === 'hop' && e.id === 0)) hops.push({ tick, airTicks: 0 })
        // a hop air ended (touchdown): bill the landing
        if (beforeHop && !c.hopAir) {
            const retention = EXIT_MIN + (c.exitQ || 0) * (EXIT_MAX - EXIT_MIN)
            landTax.push(retention)
            if (hops.length) hops[hops.length - 1].airTicks = airTicks
        } else if (!c.airborne && wasAir && !beforeHop) {
            const retention = EXIT_MIN + (c.exitQ || 0) * (EXIT_MAX - EXIT_MIN)
            sendTax.push(retention)
        }
        wasAir = c.airborne
    }
    const c0 = gs.crafts[0]
    return { seed, bay, hops, landTax, sendTax, taps, finishT: c0.finished ? c0.finishT : null, rank: c0.rank ?? null, hash: stateHash(gs) }
}

const rows = []
for (const bay of BAYS) for (const seed of SEEDS) {
    const base = run(seed, bay, null)
    const tapped = run(seed, bay, 'tap')
    const spammed = run(seed, bay, 'spam')
    rows.push({ bay, seed, base, tapped, spammed })
}

// --- 1. density ---------------------------------------------------------------
const allHops = rows.flatMap((r) => r.tapped.hops)
const airOf = (h) => h.airTicks * DT
console.log(`== 1. density — tap every ${(TAP_PERIOD * DT).toFixed(1)} s, ${rows.length} races ==`)
console.log(`hops fired: ${allHops.length} total (${(allHops.length / rows.length).toFixed(1)} per race) — the cooldown+air ceiling`)
console.log(`air per hop: mean ${mean(allHops.map(airOf)).toFixed(3)} s · median ${med(allHops.map(airOf)).toFixed(3)} s · max ${Math.max(...allHops.map(airOf)).toFixed(3)} s`)
// per race: minimum tick gap between consecutive hops (air+cooldown floor)
const minGaps = rows.flatMap((r) => r.tapped.hops.slice(1).map((h, i) => h.tick - r.tapped.hops[i].tick))
console.log(`min gap between hops in a race: ${Math.min(...minGaps)} ticks (${(Math.min(...minGaps) * DT).toFixed(2)} s) — air+cooldown floor, no hop before it`)

// --- 2. tax -------------------------------------------------------------------
console.log(`\n== 2. tax — the exit law bills hop landings ==`)
const hopTax = rows.flatMap((r) => r.tapped.landTax.map((t) => 1 - t))
const sendTax = rows.flatMap((r) => r.tapped.sendTax.map((t) => 1 - t))
console.log(`hop landings: n=${hopTax.length} · mean loss ${pct(mean(hopTax))} · median ${pct(med(hopTax))} · max ${pct(Math.max(...hopTax))}`)
console.log(`other landings (same races): n=${sendTax.length} · mean loss ${pct(mean(sendTax))} · median ${pct(med(sendTax))}`)

// --- 3. the race --------------------------------------------------------------
console.log(`\n== 3. the race — baseline vs hop taps (same seed+bay) ==`)
const dTime = rows.map((r) => (r.base.finishT != null && r.tapped.finishT != null ? r.tapped.finishT - r.base.finishT : null)).filter((x) => x != null)
console.log(`finish-time delta: mean ${(mean(dTime) >= 0 ? '+' : '') + mean(dTime).toFixed(2)} s · median ${(med(dTime) >= 0 ? '+' : '') + med(dTime).toFixed(2)} s · worst +${Math.max(...dTime).toFixed(2)} s (n=${dTime.length} finisher pairs)`)
const slower = dTime.filter((x) => x > 0.05).length
console.log(`tapped slower on ${slower}/${dTime.length} pairs — the skip is a line tool, not a speed tool`)

// --- 4. spam ------------------------------------------------------------------
console.log(`\n== 4. spam — A mashed every ${SPAM_PERIOD} ticks ==`)
const spamHops = rows.flatMap((r) => r.spammed.hops)
console.log(`hops fired: ${spamHops.length} (${(spamHops.length / rows.length).toFixed(1)} per race) vs tap rider ${allHops.length} — the cooldown caps the masher too`)
const spamRate = spamHops.length ? spamHops.length / (rows.length * 240) : 0
console.log(`spam hop rate ceiling: ${spamRate.toFixed(2)} hops/s (law ceiling ≈ ${(1 / (0.45 + 0.55)).toFixed(2)}/s at minimum air)`)
// determinism under spam: same seed twice
const dupes = rows.filter((r) => run(r.seed, r.bay, 'spam').hash === r.spammed.hash).length
console.log(`determinism: ${dupes}/${rows.length} spam runs re-hash identically`)

const jsonIdx = process.argv.indexOf('--json')
if (jsonIdx > 0 && process.argv[jsonIdx + 1]) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(process.argv[jsonIdx + 1], JSON.stringify({
        seeds: SEEDS, bays: BAYS, tapPeriod: TAP_PERIOD, spamPeriod: SPAM_PERIOD,
        rows: rows.map(({ base, tapped, spammed }) => ({
            base: { finishT: base.finishT, hops: base.hops.length },
            tapped: { finishT: tapped.finishT, hops: tapped.hops.length, landTax: tapped.landTax },
            spammed: { finishT: spammed.finishT, hops: spammed.hops.length },
        })),
    }, null, 1))
    console.log(`\njson written: ${process.argv[jsonIdx + 1]}`)
}
