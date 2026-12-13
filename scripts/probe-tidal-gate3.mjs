/**
 * probe-tidal-gate3 — the #6870 measurement (Σ-drift gate-3 rung).
 *
 * Census said gate 3 is the hero's top miss hotspot. This probe answers WHY:
 * for every gate-3 verdict (hero AND rivals), the state at the judgment tick
 * plus the 1.5 s of lateral history before it — so the miss anatomy (wide?
 * widening? airborne? what does the wind do there?) is data, not story.
 *
 * Protocol: the census seeds (6 × both bays, autoPad head). Same judged-
 * transition tracking + finished-hull guard as probe-tidal-miss-census.
 *
 * Usage: node scripts/probe-tidal-gate3.mjs [gateIdx]
 */
import { makeGame, step, autoPad, windAt, rainAt } from '../src/games/TidalRush/sim.js';

const GATE = Number(process.argv[2] ?? 3);
const SEEDS = [7, 42, 99, 1234, 6168, 424242];
const BAYS = ['sunny', 'storm'];
const DT = 1 / 60;
const FINISH_CAP = 240;
const GATE_R = 9.0;
const TRACE_S = 1.5; // seconds of lateral history kept per hull

function analyze(seed, bay) {
    const gs = makeGame(seed, bay);
    const g = gs.course.gates[GATE];
    const lat = { x: g.tangent.z, z: -g.tangent.x }; // left of travel
    const correctSign = g.color === 'red' ? 1 : -1;  // sqCorrect > 0 = correct side
    const rows = []; // one per verdict: { id, lap, pass, speed, air, sq, d, trace, windLat, rain }
    let prev = gs.crafts.map((c) => c.judged.slice());
    const hist = gs.crafts.map(() => []);
    let t = 0;
    while (t < FINISH_CAP && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs));
        t += DT;
        const wnd = windAt(gs);
        const windLat = wnd.x * lat.x + wnd.z * lat.z; // + = wind pushes left of travel
        gs.crafts.forEach((c, ci) => {
            if (c.finished) { prev[ci] = c.judged.slice(); return; }
            const dx = c.x - g.x, dz = c.z - g.z;
            const sq = correctSign * (dx * lat.x + dz * lat.z);
            const h = hist[ci];
            h.push({ sq, v: c.speed, air: c.airborne ? 1 : 0 });
            if (h.length > Math.ceil(TRACE_S / DT)) h.shift();
            let p = prev[ci];
            if (p.every((j) => j !== 0)) p = p.map(() => 0);
            const j = c.judged[GATE];
            if (p[GATE] === 0 && j !== 0) {
                const d = Math.hypot(dx, dz);
                rows.push({
                    id: c.id, lap: c.lap, pass: j === 1,
                    speed: c.speed, air: c.airborne, sq, d,
                    windLat, rain: rainAt(gs, c.x, c.z),
                    trace: h.slice(-Math.ceil(TRACE_S / DT)).map((r) => r.sq),
                    vtrace: h.slice(-Math.ceil(TRACE_S / DT)).map((r) => r.v),
                    airtrace: h.slice(-Math.ceil(TRACE_S / DT)).map((r) => r.air),
                });
            }
            prev[ci] = c.judged.slice();
        });
    }
    return rows;
}

const all = [];
for (const bay of BAYS) for (const seed of SEEDS) {
    for (const r of analyze(seed, bay)) all.push({ ...r, seed, bay });
}

const hero = all.filter((r) => r.id === 0);
const rivals = all.filter((r) => r.id !== 0);
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const fmt = (r) => `${r.seed}/${r.bay.slice(0, 2)} L${r.lap} v${r.speed.toFixed(1)}${r.air ? ' AIR' : ''} sq${r.sq >= 0 ? '+' : ''}${r.sq.toFixed(1)} d${r.d.toFixed(1)}`;

console.log(`== gate ${GATE} verdicts: ${all.length} (${hero.length} hero, ${rivals.length} rivals) — ${SEEDS.length * BAYS.length} races ==`);
for (const [name, set] of [['HERO', hero], ['RIVALS', rivals]]) {
    const misses = set.filter((r) => !r.pass);
    const passes = set.filter((r) => r.pass);
    console.log(`\n${name}: ${passes.length} pass / ${misses.length} miss`);
    if (!misses.length) continue;
    const byLap = {}; const byBay = {};
    for (const m of misses) { byLap[m.lap] = (byLap[m.lap] || 0) + 1; byBay[m.bay] = (byBay[m.bay] || 0) + 1; }
    console.log(`  by lap: ${Object.entries(byLap).map(([k, v]) => `L${k}:${v}`).join(' ')}  by bay: ${Object.entries(byBay).map(([k, v]) => `${k}:${v}`).join(' ')}`);
    console.log(`  miss sq at judgment: mean ${mean(misses.map((m) => m.sq)).toFixed(1)}  (passes: ${mean(passes.map((p) => p.sq)).toFixed(1)})`);
    console.log(`  miss speed: mean ${mean(misses.map((m) => m.speed)).toFixed(1)}  (passes: ${mean(passes.map((p) => p.speed)).toFixed(1)})  airborne: ${misses.filter((m) => m.air).length}/${misses.length}`);
    // convergence: sq change over the last 1.0 s of trace (negative = converging to 0)
    const conv = misses.filter((m) => m.trace.length > 30).map((m) => m.trace[m.trace.length - 1] - m.trace[m.trace.length - 61]);
    console.log(`  miss lateral drift over last 1.0 s: mean ${mean(conv).toFixed(1)} m (negative = converging)  widening: ${conv.filter((c) => c > 0).length}/${conv.length}`);
    console.log('  misses:');
    for (const m of misses.sort((a, b) => a.sq - b.sq)) console.log(`    ${fmt(m)}  windLat ${m.windLat >= 0 ? '+' : ''}${m.windLat.toFixed(2)} rain ${m.rain.toFixed(2)}  trace[${m.trace.map((s) => s.toFixed(0)).join(',')}]`);
}

// the wind's geometry at this gate: does it push toward the wrong side?
{
    const gs = makeGame(42, 'storm');
    const g = gs.course.gates[GATE];
    const lat = { x: g.tangent.z, z: -g.tangent.x };
    const wnd = windAt(gs);
    console.log(`\ngate ${GATE} geometry (seed 42): pos (${g.x.toFixed(1)}, ${g.z.toFixed(1)}) color ${g.color} tangent (${g.tangent.x.toFixed(2)}, ${g.tangent.z.toFixed(2)})`);
    console.log(`  storm wind (${wnd.x.toFixed(2)}, ${wnd.z.toFixed(2)}) · lat = ${(wnd.x * lat.x + wnd.z * lat.z).toFixed(2)}  (sign vs correct side ${g.color === 'red' ? 1 : -1}: ${((wnd.x * lat.x + wnd.z * lat.z) * (g.color === 'red' ? 1 : -1)).toFixed(2)} — positive = wind pushes WRONG side)`);
}