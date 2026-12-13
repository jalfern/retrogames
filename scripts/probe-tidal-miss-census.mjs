/**
 * probe-tidal-miss-census — the #6865 target scan (POLISH: BAY SERIES chain).
 *
 * Census question: where does time actually go for a craft? Per-gate
 * pass/miss counts (all hulls, wrong-side vs full-skip split) so the miss
 * penalty's bite — and the shape of the misses themselves — can be judged
 * from data instead of vibes. Launch law is SATURATED (rung 20-25 probe):
 * do not re-measure kickers/gates/caps — this probe answers a different axis.
 *
 * Method: gs.events is hero-only, so every hull (3 per race: hero + 2 rivals)
 * is tracked by transitions of c.judged (0 -> 1 pass, 0 -> -1 miss) between
 * ticks; the wrong-side vs skip split is geometric (inside GATE_R at the miss
 * tick = wrong-side graze, beyond = full skip). GATE_R is module-private;
 * 9.0 is the sim's radius. Finished hulls stop being tracked (their judged
 * array never resets and would fake verdicts every tick).
 *
 * Usage: node scripts/probe-tidal-miss-census.mjs
 */
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js';

const SEEDS = [7, 42, 99, 1234, 6168, 424242];
const DT = 1 / 60;
const FINISH_CAP = 240; // race clock seconds (launch probe uses 240*60 ticks)
const GATE_R = 9.0;

function census(seed, bay) {
  const gs = makeGame(seed, bay);
  const gates = gs.course.gates.length;
  // per gate: { pass, miss, wrong, skip } summed over ALL hulls; hero kept apart
  const per = Array.from({ length: gates }, () => ({
    all: { pass: 0, miss: 0, wrong: 0, skip: 0 },
    hero: { pass: 0, miss: 0, wrong: 0, skip: 0 },
  }));
  let prev = gs.crafts.map((c) => c.judged.slice());
  const fin = [];
  let t = 0;
  while (t < FINISH_CAP && !gs.crafts.every((c) => c.finished)) {
    step(gs, autoPad(gs));
    t += DT;
    gs.crafts.forEach((c, ci) => {
      // a finished hull keeps judged all-nonzero forever (no lap reset once
      // racing stops) — stop tracking it or the reset guard below re-fires
      // every tick and invents verdicts.
      if (c.finished) { prev[ci] = c.judged.slice(); return; }
      let p = prev[ci];
      // lap reset (sim.js:691) zeroes judged at the top of a step; if the
      // previous tick ended with every gate judged, treat this tick's verdicts
      // as fresh even though prev is all-nonzero (reset + re-judge same tick).
      if (p.every((j) => j !== 0)) p = p.map(() => 0);
      c.judged.forEach((j, i) => {
        if (p[i] !== 0 || j === 0) return; // only fresh verdicts count
        const g = gs.course.gates[i];
        const dx = c.x - g.x, dz = c.z - g.z;
        const near = dx * dx + dz * dz < GATE_R * GATE_R;
        const slot = j === 1 ? 'pass' : 'miss';
        per[i].all[slot]++;
        if (c.id === 0) {
          per[i].hero[slot]++;
          if (slot === 'miss') {
            per[i].hero[near ? 'wrong' : 'skip']++;
            per[i].all[near ? 'wrong' : 'skip']++;
          }
        } else if (slot === 'miss') {
          per[i].all[near ? 'wrong' : 'skip']++;
        }
      });
      prev[ci] = c.judged.slice();
    });
    for (const c of gs.crafts) {
      if (c.finished && !fin.some((f) => f.id === c.id)) fin.push({ id: c.id, t: c.finishT });
    }
  }
  return { per, fin, gates };
}

const blank = () => ({ pass: 0, miss: 0, wrong: 0, skip: 0 });
const aggAll = blank();
const aggHero = blank();
const gateMiss = new Map(); // idx -> {m, w, s}
const finishes = { hero: [], rival: [] };
let runs = 0;

for (const bay of ['sunny', 'storm']) {
  for (const seed of SEEDS) {
    const { per, fin, gates } = census(seed, bay);
    runs++;
    for (let i = 0; i < gates; i++) {
      for (const k of ['pass', 'miss', 'wrong', 'skip']) {
        aggAll[k] += per[i].all[k];
        aggHero[k] += per[i].hero[k];
      }
      if (per[i].hero.miss > 0) {
        const a = gateMiss.get(i) || { m: 0, w: 0, s: 0 };
        a.m += per[i].hero.miss;
        a.w += per[i].hero.wrong;
        a.s += per[i].hero.skip;
        gateMiss.set(i, a);
      }
    }
    for (const f of fin) (f.id === 0 ? finishes.hero : finishes.rival).push(f.t);
  }
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + '%' : '—');

console.log(`== ${runs} runs (seeds ${SEEDS.join(',')} x sunny/storm, autoPad) ==`);
console.log(`all hulls: pass ${aggAll.pass}  miss ${aggAll.miss}  (wrong-side ${aggAll.wrong}, skip ${aggAll.skip})  miss rate ${pct(aggAll.miss, aggAll.pass + aggAll.miss)}`);
console.log(`hero:      pass ${aggHero.pass}  miss ${aggHero.miss}  (wrong-side ${aggHero.wrong}, skip ${aggHero.skip})  miss rate ${pct(aggHero.miss, aggHero.pass + aggHero.miss)}`);
console.log(`hero finish mean ${mean(finishes.hero).toFixed(2)}s (n=${finishes.hero.length})  rival mean ${mean(finishes.rival).toFixed(2)}s (n=${finishes.rival.length})`);

console.log('\n== hero gates that ever missed (misses / wrong-side / skip) ==');
for (const [g, a] of [...gateMiss.entries()].sort((x, y) => y[1].m - x[1].m)) {
  console.log(`gate ${String(g).padStart(2)}: ${a.m} misses  (wrong ${a.w}, skip ${a.s})`);
}

console.log('\n== seed 42 sunny, hero per-gate ==');
{
  const { per, fin } = census(42, 'sunny');
  per.forEach((p, i) => {
    const h = p.hero;
    if (h.miss > 0) console.log(`gate ${String(i).padStart(2)}: pass ${h.pass} miss ${h.miss} (wrong ${h.wrong} skip ${h.skip})`);
  });
  console.log('finishes:', fin.map((f) => `${f.id}:${f.t.toFixed(2)}`).join(' '));
}