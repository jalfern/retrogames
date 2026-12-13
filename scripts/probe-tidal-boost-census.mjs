/**
 * probe-tidal-boost-census — the #6886 target scan (POLISH: BAY SERIES chain).
 *
 * Census question: what does the trick/boost economy actually DO for a craft?
 * Rung 41 (#6865) graded the miss CHOKE off a census; this probe answers the
 * meter axis: where does boost time go, what charges it, what it costs, and
 * what the lean scrub tax really takes — so the next rung's law can be judged
 * from data instead of vibes. Launch law is SATURATED (rung 20-25): do not
 * re-measure kickers; miss census is DONE (#6865): this probe reads the same
 * verdicts for the meter side, not the choke side.
 *
 * Method: gs.events is hero-only, so hero charges/misses come from events
 * (pass/miss/flip/trick/barrel/handstand) and every hull (hero + 2 rivals)
 * gets boost time-series stats from c.boost/c.boosting each tick. Rival charge
 * events are classified from boost deltas (charge values are exact: pass
 * +0.10, barrel +0.22, spin +0.30, flip/handstand +0.34, miss -0.25; the
 * 0.005/tick drain is added back from this tick's boosting state). A charge clamped by the 1.0 cap reads
 * short or ~0 and lands in the `clamped` bucket — cap time is measured
 * directly as the waste signal. Finished hulls stop being tracked (their
 * judged/boost state never resets — #6865 lesson).
 *
 * Usage: node scripts/probe-tidal-boost-census.mjs
 */
import { makeGame, step, autoPad, LEAN_MAX, DRAG, SCRUB, RAIN_DRAG } from '../src/games/TidalRush/sim.js';

const SEEDS = [7, 42, 99, 1234, 6168, 424242];
const DT = 1 / 60;
const FINISH_CAP = 240; // race clock seconds (launch probe uses 240*60 ticks)
const GATE_R = 9.0;     // sim.js:248 — judgement radius
const V_MAX = 17.0;     // sim.js:44 — not exported; mirrored (checked 2026-12-12)
const V_BOOST = 1.32;   // sim.js:45
const BOOST_DRAIN = 0.30;

// charge classification (sim.js exact values, tolerance +-0.035)
const CHARGES = [
  ['pass', 0.10],
  ['barrel', 0.22],
  ['spin', 0.30],
  ['flip', 0.34],
];

function newHull(id) {
  return {
    id, hero: id === 0,
    ticks: 0, raceT: 0,
    boosting: 0, atCap: 0, atZero: 0, deadband: 0, boostSum: 0,
    atVCap: 0, boostingAtVCap: 0, readyNoBoost: 0,
    hist: [0, 0, 0, 0, 0, 0], // 0-.1, .1-.2, .2-.3, .3-.5, .5-.75, .75-1
    charges: { pass: 0, barrel: 0, spin: 0, flip: 0, clamped: 0 },
    misses: 0, wrong: 0, skip: 0, boostLost: 0,
    trickPts: 0, scrubLost: 0, dragLost: 0,
  };
}

function census(seed, bay) {
  const gs = makeGame(seed, bay);
  const hulls = gs.crafts.map((c) => newHull(c.id));
  let prevBoost = gs.crafts.map((c) => c.boost);
  let prevJudged = gs.crafts.map((c) => c.judged.slice());
  let prevBoosting = gs.crafts.map(() => false);
  const fin = [];
  let t = 0;
  while (t < FINISH_CAP && !gs.crafts.every((c) => c.finished)) {
    const pads = autoPad(gs);
    // pre-step snapshot of hero state for the scrub/drag integrals
    const heroPre = gs.crafts[0];
    const leanPre = Math.abs(heroPre.lean) / LEAN_MAX;
    const speedPre = heroPre.speed;
    step(gs, pads);
    t += DT;
    gs.crafts.forEach((c, ci) => {
      const h = hulls[ci];
      if (c.finished && h.raceT > 0 && !fin.some((f) => f.id === c.id)) {
        fin.push({ id: c.id, t: c.finishT });
      }
      if (c.finished) { prevBoost[ci] = c.boost; prevJudged[ci] = c.judged.slice(); prevBoosting[ci] = false; return; }
      h.ticks++;
      h.raceT += DT;
      h.boostSum += c.boost;
      if (c.boosting) h.boosting++;
      if (c.boost >= 0.999) h.atCap++;
      if (c.boost <= 0.001) h.atZero++;
      if (c.boost > 0.001 && c.boost < 0.3) h.deadband++;
      // refusal split: meter READY (>=0.3) but the pad said no = the head is
      // aiming, not starving; meter BELOW 0.3 = the deadband.
      if (c.boost >= 0.3 && !c.boosting && !c.finished) h.readyNoBoost++;
      const b = c.boost;
      h.hist[b < 0.1 ? 0 : b < 0.2 ? 1 : b < 0.3 ? 2 : b < 0.5 ? 3 : b < 0.75 ? 4 : 5]++;
      // sprint value: is the boosted cap actually reached?
      const vCap = V_MAX * (c.boosting ? V_BOOST : 1); // finished hulls are skipped above
      if (c.speed >= vCap * 0.98) { h.atVCap++; if (c.boosting) h.boostingAtVCap++; }
      // charge classification from the delta. The drain (BOOST_DRAIN*DT = 0.005)
      // lands on the SAME tick as a charge when pad.b held: c.boosting after
      // step() is this tick's pad state, so add it back before matching.
      const delta = c.boost - prevBoost[ci];
      if (delta > 0.05) {
        const drainBack = c.boosting ? BOOST_DRAIN * DT : 0;
        const raw = delta + drainBack;
        let hit = null;
        // +-0.02: spin(0.30) and flip/hand(0.34) are 0.04 apart — a wider
        // tolerance would let one landing classify as the other.
        for (const [name, val] of CHARGES) {
          if (Math.abs(raw - val) <= 0.02) { hit = name; break; }
        }
        if (hit) h.charges[hit]++;
        else h.charges.clamped++; // partial charge eaten by the 1.0 cap (or a double charge)
      } else if (delta < -0.15) {
        h.misses++;
        h.boostLost += -delta;
      }
      prevBoost[ci] = c.boost;
      prevBoosting[ci] = c.boosting;
      // fresh gate verdicts (lap-reset guard as in the rung-41 census)
      let p = prevJudged[ci];
      if (p.every((j) => j !== 0)) p = p.map(() => 0);
      c.judged.forEach((j, i) => {
        if (p[i] !== 0 || j === 0) return;
        if (j === -1) {
          const g = gs.course.gates[i];
          const dx = c.x - g.x, dz = c.z - g.z;
          const near = dx * dx + dz * dz < GATE_R * GATE_R;
          if (near) h.wrong++; else h.skip++;
        }
      });
      prevJudged[ci] = c.judged.slice();
    });
    // hero speed-tax integrals (the lean scrub vs the water). Mirrors the sim's
    // own laws: scrub only rides a GROUNDED hull past the start lights
    // (sim.js:1077-1082), drag is quadratic and rain-scaled (sim.js:875).
    const hero = hulls[0];
    if (!heroPre.airborne && gs.lightPhase >= 1) {
      hero.scrubLost += leanPre * SCRUB * speedPre * DT;
    }
    hero.dragLost += (DRAG + RAIN_DRAG * heroPre.rain) * speedPre * speedPre * DT;
  }
  return { hulls, fin, races: 3 * (gs.course.gates.length) };
}

// ---- aggregate ---------------------------------------------------------------
const agg = { hero: newHull(0), rivals: [newHull(1), newHull(2)] };
const perSeed = [];
for (const seed of SEEDS) {
  for (const bay of ['sunny', 'storm']) {
    const { hulls, fin } = census(seed, bay);
    perSeed.push({ seed, bay, fin });
    const h = hulls[0];
    agg.hero.ticks += h.ticks; agg.hero.boosting += h.boosting; agg.hero.atCap += h.atCap;
    agg.hero.atZero += h.atZero; agg.hero.deadband += h.deadband; agg.hero.boostSum += h.boostSum;
    agg.hero.atVCap += h.atVCap; agg.hero.boostingAtVCap += h.boostingAtVCap;
    agg.hero.readyNoBoost += h.readyNoBoost;
    h.hist.forEach((v, i) => { agg.hero.hist[i] += v; });
    for (const k of Object.keys(agg.hero.charges)) agg.hero.charges[k] += h.charges[k];
    agg.hero.misses += h.misses; agg.hero.wrong += h.wrong; agg.hero.skip += h.skip;
    agg.hero.boostLost += h.boostLost; agg.hero.trickPts += h.trickPts;
    agg.hero.scrubLost += h.scrubLost; agg.hero.dragLost += h.dragLost;
    agg.hero.raceT += h.raceT;
    hulls.slice(1).forEach((r, ri) => {
      const a = agg.rivals[ri];
      a.ticks += r.ticks; a.boosting += r.boosting; a.atCap += r.atCap; a.atZero += r.atZero;
      a.deadband += r.deadband; a.boostSum += r.boostSum; a.misses += r.misses;
      a.wrong += r.wrong; a.skip += r.skip; a.readyNoBoost += r.readyNoBoost;
      r.hist.forEach((v, i) => { a.hist[i] += v; });
      for (const k of Object.keys(a.charges)) a.charges[k] += r.charges[k];
    });
  }
}

const pct = (x, n) => n ? ((100 * x) / n).toFixed(1) + '%' : '—';
const mean = (x, n) => n ? (x / n).toFixed(3) : '—';
console.log('=== TIDAL RUSH boost-economy census (6 seeds x 2 bays, autoPad) ===\n');
const H = agg.hero;
console.log(`HERO  race-time ${H.raceT.toFixed(1)}s over ${perSeed.length} races`);
console.log(`  boost mean ${mean(H.boostSum, H.ticks)}  | at-cap ${pct(H.atCap, H.ticks)}  at-zero ${pct(H.atZero, H.ticks)}  deadband(0,.3) ${pct(H.deadband, H.ticks)}`);
console.log(`  boosting ${pct(H.boosting, H.ticks)} of ticks (${(H.boosting / 60).toFixed(1)}s/race)  | at-vCap ${pct(H.atVCap, H.ticks)}  boosting-at-vCap ${pct(H.boostingAtVCap, Math.max(1, H.boosting))}`);
console.log(`  refusal split: ready(>=.3) but pad said no ${pct(H.readyNoBoost, H.ticks)}  vs deadband-starved ${pct(H.deadband, H.ticks)}`);
console.log(`  boost histogram: .0-.1 ${pct(H.hist[0], H.ticks)} | .1-.2 ${pct(H.hist[1], H.ticks)} | .2-.3 ${pct(H.hist[2], H.ticks)} | .3-.5 ${pct(H.hist[3], H.ticks)} | .5-.75 ${pct(H.hist[4], H.ticks)} | .75-1 ${pct(H.hist[5], H.ticks)}`);
console.log(`  charges: pass ${H.charges.pass}  barrel ${H.charges.barrel}  spin ${H.charges.spin}  flip/hand ${H.charges.flip}  clamped/partial ${H.charges.clamped}`);
console.log(`  misses ${H.misses} (wrong-side ${H.wrong} / skip ${H.skip})  boost lost to misses ${H.boostLost.toFixed(2)} (${(H.boostLost / Math.max(1, perSeed.length)).toFixed(2)}/race)`);
console.log(`  speed tax: scrub ${H.scrubLost.toFixed(1)} m/s-integral vs drag ${H.dragLost.toFixed(1)} (scrub share ${pct(H.scrubLost, H.scrubLost + H.dragLost)})`);
for (let ri = 0; ri < 2; ri++) {
  const a = agg.rivals[ri];
  console.log(`RIVAL${ri + 1}  boost mean ${mean(a.boostSum, a.ticks)}  at-cap ${pct(a.atCap, a.ticks)}  at-zero ${pct(a.atZero, a.ticks)}  boosting ${pct(a.boosting, a.ticks)}  ready-no-boost ${pct(a.readyNoBoost, a.ticks)}`);
  console.log(`        charges: pass ${a.charges.pass}  barrel ${a.charges.barrel}  spin ${a.charges.spin}  flip/hand ${a.charges.flip}  clamped ${a.charges.clamped}  misses ${a.misses} (wrong ${a.wrong}/skip ${a.skip})`);
}
console.log('\nfinishes:', perSeed.map((p) => `${p.seed}/${p.bay}: ` + p.fin.map((f) => `id${f.id}@${f.t.toFixed(1)}s`).join(' ')).join('\n           '));
