/**
 * probe-tidal-air-census — the #6892 target scan (POLISH: BAY SERIES chain).
 *
 * Census question: what air does the game actually GENERATE, and what do the
 * two hardest commits get out of it? Rung 43 (#6886) read the meter axis; the
 * boost census re-run shows the pitch-verb side of the SAME meter is empty:
 * flip/hand charges 0 across 12 races x 3 hulls while flat spins (the same
 * 2π-0.6 band at a SLOWER rate — 0.598 s of air vs the flip's 0.517 s) pay 93.
 * The code's own words: "the hardest commit pays the meter, not just points"
 * (sim.js #3281) and "BACK FLIP +300 ... banks the biggest charge". Measured:
 * the biggest charge never fires. This probe reads the AIR axis so the next
 * rung's law is judged from data: air-time distribution, armed-air outcomes,
 * and — for the armed flip airs — the windline: the discipline law's release
 * (discHoldCommit, replicated tick-for-tick with the sim's own timeToWater)
 * versus the air the surface actually gave.
 *
 * The CANDIDATE-LAW section (#6892 rung 44) goes one step further: the static
 * tau assumes the water is frozen at its current height, but the launch only
 * happens over a FALLING face (surfVy < LAUNCH_VY) — the surface keeps dropping
 * away under the hull, so the real air outlasts the estimate. Two candidate
 * corrections are simulated tick-for-tick against the recorded air:
 *   A) tauLin  — linearized: the quadratic on the RELATIVE velocity
 *                (vy − surfVy), surfVy sampled now (the same sample stepCraft
 *                takes the tick). One mixVy call; closed form.
 *   B) tauRoot — root-find: bisect y(t) = surf(x(t), z(t), t) with the hull
 *                projected forward on its frozen velocity (heading·speed +
 *                rain drift) and the front advanced at FRONT_SPEED. The honest
 *                reference — if A is close to B, A ships (minimal, closed-form).
 * For each air and each law the hold schedule is replayed from the recorded
 * trajectory (brake is trajectory-neutral in the air: it only winds flipAng /
 * hsT — the splash tick, airT and speed law never read it), so "would this law
 * have banked the verb" is exact, not estimated. Verdicts: banked counts, and
 * the premature-release rate — the law saying "release" while the recorded air
 * still outlasted the wind the flip needed.
 *
 * Method: landing state (flipAng/hsPaid/spin) is wiped by stepCraft's reset
 * (sim.js:1017-1020) INSIDE step(), so the probe snapshots every hull pre-step
 * and classifies pays from the boost delta (exact: flip +0.34 lands on the
 * splash tick, handstand-3/3 +0.34 mid-air on the third chunk, spin +0.30,
 * barrel +0.22; handstand chunks 1-2 pay POINTS only — tracked from hsPaid).
 * Aerial time rides the sim's own c.airT (post-step); at the splash tick the
 * record takes pre.airT + DT (the sim wiped c.airT). One-tick staleness: the
 * pre-step flipAng misses the splash tick's wind (±FLIP_RATE*DT = 0.183 rad)
 * — noted where it matters, never load-bearing.
 *
 * Usage: node scripts/probe-tidal-air-census.mjs
 */
import {
  makeGame, step, autoPad, FLIP_BAND, timeToWater, discHoldCommit,
  G, RAIN_PUSH, windAt, windGust,
} from '../src/games/TidalRush/sim.js';
import {
  mixHeight, mixVy, heightAt, surfaceVy, frontW, FRONT_SPEED,
} from '../src/games/TidalRush/water.js';

const SEEDS = [7, 42, 99, 1234, 6168, 424242];
const DT = 1 / 60;
const FINISH_CAP = 240;

// sim.js constants (not exported; mirrored, checked 2026-12-13 at rung 46)
const TRICK_RATE = 9.5;    // sim.js:187 — flat spin rad/s
const FLIP_RATE = 11.0;    // sim.js:194 — back-flip pitch rad/s (brake alone)
const HAND_RATE = 7.0;     // sim.js:196 — handstand nose-down rad/s
const HAND_VERT = 1.15;    // sim.js:197 — inverted read threshold (rad)
const HAND_STEP = 0.16;    // sim.js:198 — s inverted per handstand pay (rung 46)
const HAND_CAP = 3;        // sim.js:209 — pays per air
// the wind-up windows the census tests airs against:
const T_FLIP = FLIP_BAND / FLIP_RATE;                        // 0.517 s brake-alone
const T_SPIN = (Math.PI * 2 - 0.6) / TRICK_RATE;             // 0.598 s A held
const T_HAND = HAND_VERT / HAND_RATE + HAND_CAP * HAND_STEP; // 0.644 s committed (rung 46)

function newAir(arm) {
  return {
    arm, airT: 0, windFlip: 0, windHand: 0, maxFlip: 0, minFlip: 0,
    hsPaid: 0, hsT: 0, spin: 0, roll: 0, paid: null, chunks: 0,
    // windline (armed pitch airs): the discipline law's release, replicated
    tick: 0, launchVy: 0, tau0: 0, windStart: null,
    relOff: null, relTau: null, relWindLeft: null,
    // candidate-law replay (#6892 rung 44): one row per airborne armed tick
    airTicks: [],
  };
}

function census(seed, bay, rows, rows2) {
  const gs = makeGame(seed, bay);
  const airs = gs.crafts.map(() => []);   // completed airs per hull
  const cur = gs.crafts.map(() => null);  // in-flight air record
  let t = 0;
  while (t < FINISH_CAP && !gs.crafts.every((c) => c.finished)) {
    const pads = autoPad(gs);
    // pre-step snapshot (landing wipes state inside step)
    const pre = gs.crafts.map((c) => ({
      airborne: c.airborne, flipAng: c.flipAng, hsPaid: c.hsPaid, hsT: c.hsT,
      spin: c.spin, rollSpin: c.rollSpin, airT: c.airT, boost: c.boost,
      trickArmed: c.trickArmed,
    }));
    // windline (armed pitch airs): the discipline law's release, replicated
    // tick-for-tick with the sim's own timeToWater — the pad this tick's
    // stepCraft will ride is computed from THIS state, exactly like
    // rivalPad -> landingDiscipline -> discHoldCommit.
    gs.crafts.forEach((c, ci) => {
      const a = cur[ci];
      if (!a || !c.airborne || pre[ci].trickArmed !== 2) return;
      if (a.relOff !== null) return; // first release only
      const tau = timeToWater(gs, c);
      if (!discHoldCommit(c, tau) && a.windFlip > 0) {
        a.relOff = a.tick;
        a.relTau = tau;
        a.relWindLeft = Math.max(0, (FLIP_BAND - Math.abs(c.flipAng)) / FLIP_RATE);
      }
    });
    // candidate laws (#6892 rung 44): record the FULL pre-step state of every
    // airborne armed-2/3 tick, so the hold schedule can be replayed offline
    // under tauLin / tauRoot against the recorded trajectory.
    gs.crafts.forEach((c, ci) => {
      const a = cur[ci];
      if (!a || !c.airborne) return;
      if (a.arm !== 2 && a.arm !== 3) return;
      const wnd = windAt(gs);
      const drift = c.rain > 0.02 ? RAIN_PUSH * c.rain * windGust(gs) : 0;
      a.airTicks.push({
        x: c.x, z: c.z, y: c.y, vy: c.vy,
        vx: Math.sin(c.heading) * c.speed + wnd.x * drift,
        vz: Math.cos(c.heading) * c.speed + wnd.z * drift,
        t: gs.t, seed: gs.seed,
        seaA: gs.seaCur, seaB: gs.seaTarget,
        fr: gs.front ? { dx: gs.front.dx, dz: gs.front.dz, h: gs.front.h, band: gs.front.band, prog: gs.front.prog } : null,
      });
    });
    step(gs, pads);
    t += DT;
    gs.crafts.forEach((c, ci) => {
      const p = pre[ci];
      const delta = c.boost - p.boost;
      if (c.airborne && !p.airborne) {
        // launch: the arm the head committed to BEFORE this air
        cur[ci] = newAir(p.trickArmed);
        cur[ci].launchVy = c.vy;
        cur[ci].tau0 = timeToWater(gs, c);
      }
      if (c.airborne && cur[ci]) {
        const a = cur[ci];
        a.tick++;
        a.airT = c.airT;
        const dFlip = c.flipAng - p.flipAng;
        if (dFlip > 1e-9) { a.windFlip++; if (a.windStart === null) a.windStart = a.tick; }
        else if (dFlip < -1e-9) a.windHand++;
        a.maxFlip = Math.max(a.maxFlip, Math.abs(c.flipAng));
        a.minFlip = Math.min(a.minFlip, c.flipAng);
        a.hsPaid = Math.max(a.hsPaid, c.hsPaid);
        if (c.hsPaid > a.chunks) a.chunks = c.hsPaid;
        a.hsT = c.hsT;
        a.spin = c.spin; a.roll = c.rollSpin;
        // mid-air pays (handstand chunks pay points; 3/3 banks the charge)
        if (Math.abs(delta - 0.34) <= 0.02 && c.hsPaid >= HAND_CAP) a.paid = 'hand3';
      }
      if (!c.airborne && p.airborne && cur[ci]) {
        // splash: classify the landing-tick pay from the exact boost delta
        const a = cur[ci];
        a.airT = p.airT + DT; // the sim wiped c.airT; the landing tick added DT
        if (!a.paid) {
          if (Math.abs(delta - 0.34) <= 0.02) a.paid = 'flip';
          else if (Math.abs(delta - 0.30) <= 0.02) a.paid = 'spin';
          else if (Math.abs(delta - 0.22) <= 0.02) a.paid = 'barrel';
          else if (a.chunks > 0) a.paid = 'handPartial'; // points paid in air, no charge
          else a.paid = 'none';
        }
        airs[ci].push(a);
        if (a.arm === 2 && a.airT >= 0.4) rows.push({ seed, bay, id: ci, ...a });
        if (a.arm === 2 || a.arm === 3) rows2.push({ seed, bay, id: ci, ...a });
        cur[ci] = null;
      }
    });
  }
  return airs;
}

// ---- aggregate ---------------------------------------------------------------
const pct = (x, n) => n ? ((100 * x) / n).toFixed(1) + '%' : '—';
const ROLE = ['HERO', 'RIVAL1', 'RIVAL2'];
const agg = ROLE.map(() => []);
const windRows = [];
const candRows = [];
let totalRaces = 0;
for (const seed of SEEDS) {
  for (const bay of ['sunny', 'storm']) {
    const airs = census(seed, bay, windRows, candRows);
    totalRaces++;
    airs.forEach((list, ri) => agg[ri].push(...list));
  }
}

console.log('=== TIDAL RUSH air census (6 seeds x 2 bays, autoPad + rivalPad, ' + totalRaces + ' races) ===');
console.log(`wind-up windows: flip ${T_FLIP.toFixed(3)}s brake-alone | spin ${T_SPIN.toFixed(3)}s A-held | handstand-3/3 ${T_HAND.toFixed(3)}s committed\n`);

for (let ri = 0; ri < 3; ri++) {
  const airs = agg[ri];
  const ts = airs.map((a) => a.airT).sort((x, y) => x - y);
  const q = (f) => ts.length ? ts[Math.min(ts.length - 1, Math.floor(f * ts.length))].toFixed(2) : '—';
  console.log(`${ROLE[ri]}  airs ${airs.length}  airT mean ${(ts.reduce((s, v) => s + v, 0) / Math.max(1, ts.length)).toFixed(2)}s  p50 ${q(0.5)}  p90 ${q(0.9)}  max ${q(1)}`);
  console.log(`  air >= flip window ${pct(ts.filter((v) => v >= T_FLIP).length, ts.length)} | >= spin ${pct(ts.filter((v) => v >= T_SPIN).length, ts.length)} | >= hand-3/3 ${pct(ts.filter((v) => v >= T_HAND).length, ts.length)}`);
  const un = airs.filter((a) => a.arm === 0);
  if (un.length) {
    const pays = {};
    un.forEach((a) => { pays[a.paid] = (pays[a.paid] || 0) + 1; });
    console.log(`  UNARMED ${un.length}  pays: ` + Object.entries(pays).map(([k, v]) => `${k} ${v}`).join(', '));
  }
  for (const [arm, name] of [[1, 'spin-armed'], [2, 'FLIP-armed'], [3, 'hand-armed']]) {
    const sub = airs.filter((a) => a.arm === arm);
    if (!sub.length) continue;
    const st = sub.map((a) => a.airT).sort((x, y) => x - y);
    const pays = {};
    sub.forEach((a) => { pays[a.paid] = (pays[a.paid] || 0) + 1; });
    const flipped = sub.filter((a) => a.maxFlip >= FLIP_BAND).length;
    const handFull = sub.filter((a) => a.hsPaid >= HAND_CAP).length;
    const handChunk = sub.filter((a) => a.chunks >= 1).length;
    console.log(`  ${name} ${sub.length}  airT p50 ${st[Math.floor(st.length / 2)].toFixed(2)} max ${st[st.length - 1].toFixed(2)}  >=flip-window ${pct(st.filter((v) => v >= T_FLIP).length, st.length)}  banked: flip ${flipped} hand ${handFull} (chunk>=1 ${handChunk})  pays: ` + Object.entries(pays).map(([k, v]) => `${k} ${v}`).join(', '));
    if (arm === 2) {
      const short = sub.filter((a) => a.maxFlip < FLIP_BAND);
      const buckets = [0, 0, 0, 0]; // <25%, 25-50, 50-75, 75-<100
      let cut = 0;
      short.forEach((a) => {
        const r = a.maxFlip / FLIP_BAND;
        if (r < 0.25) buckets[0]++; else if (r < 0.5) buckets[1]++; else if (r < 0.75) buckets[2]++; else buckets[3]++;
        if (a.windFlip * DT < a.airT * 0.6) cut++;
      });
      console.log(`    short flips ${short.length}: reach <25% ${buckets[0]} | 25-50 ${buckets[1]} | 50-75 ${buckets[2]} | 75-100 ${buckets[3]}  | wind-cut (wind < 60% of air) ${cut}`);
    }
    if (arm === 3) {
      console.log(`    hand air chunks: 1+ ${handChunk}, 3/3 ${handFull}`);
    }
  }
  const left = airs.reduce((s, a) => s + (a.arm === 2 && a.paid !== 'flip' ? 0.34 : 0) + (a.arm === 3 && a.paid !== 'hand3' ? 0.34 : 0), 0);
  console.log(`  sprint charge left unbanked by pitch verbs: ${left.toFixed(2)} (${(left / totalRaces).toFixed(2)}/race)\n`);
}

// ---- the windline: every armed flip air >= 0.4 s, release vs reality ---------
console.log('=== windline: armed-2 airs >= 0.4s (the flip question) ===');
console.log('seed/bay hull  airT  launchVy  tau0  windStart  rel@tick(t)  relTau  windLeft@rel  airNeededAfterRel  reach  verdict');
let premature = 0, correct = 0, neverRel = 0;
for (const r of windRows) {
  const reach = r.maxFlip / FLIP_BAND;
  let verdict;
  if (r.relOff === null && r.windFlip === 0) { verdict = 'never held (tau < windLeft at first sampled tick)'; neverRel++; }
  else if (r.relOff === null) { verdict = 'held to splash'; neverRel++; }
  else {
    const relT = r.relOff * DT;
    const need = relT + r.relWindLeft; // air the flip NEEDED if held from rel on
    verdict = r.airT >= need ? 'PREMATURE (air outlasted the release)' : 'correct (air was shorter)';
    if (r.airT >= need) premature++; else correct++;
  }
  console.log(
    `${r.seed}/${r.bay} h${r.id}  ${r.airT.toFixed(2)}  ${r.launchVy.toFixed(2)}  ${r.tau0.toFixed(2)}  ` +
    `${r.windStart === null ? '—' : r.windStart}  ` +
    `${r.relOff === null ? '—' : `${r.relOff}(${(r.relOff * DT).toFixed(2)}s)`}  ` +
    `${r.relTau === null ? '—' : r.relTau.toFixed(2)}  ${r.relWindLeft === null ? '—' : r.relWindLeft.toFixed(2)}  ` +
    `${r.relOff === null ? '—' : (r.relOff * DT + (r.relWindLeft || 0)).toFixed(2)}  ${reach.toFixed(2)}  ${verdict}`);
}
console.log(`\nverdicts: premature ${premature} | correct ${correct} | never-released ${neverRel} (of ${windRows.length} armed-2 airs >= 0.4s)`);
// ---- candidate laws (#6892 rung 44): replay the hold schedule ------------------
// The static tau assumes the water is frozen at its current height. But launch
// only happens over a FALLING face (surfVy < LAUNCH_VY, sim.js:1047) — the
// surface keeps dropping away under the hull, so the real air outlasts the
// estimate and the release law kills the commit before it can wind. Two
// candidate corrections, evaluated from each recorded tick's own state:
//   tauLin  — the quadratic on the RELATIVE velocity (vy − surfVy), surfVy
//             sampled now (the same sample stepCraft takes the tick). Closed
//             form, one extra mixVy call.
//   tauRoot — bisect the true crossing: hull projected on its frozen velocity
//             (heading·speed + rain drift), surface re-sampled at the projected
//             (x, z, t) with the front advanced at FRONT_SPEED. The honest
//             reference; if tauLin tracks it, tauLin ships (minimal).
// The replay re-runs the hold schedule tick-for-tick on the recorded
// trajectory: brake is trajectory-neutral in the air for law-selection purposes
// (it winds flipAng/hsT; the splash tick and airT come from the recorded run —
// the real test is re-running the census after the law ships).

// NOTE: sea tables are captured into locals before the call. Passing
// row.seaA/row.seB directly through the property access made mixHeight throw
// `b[0]` of undefined on a hot path while an identical locals-captured retry
// of the same row succeeded (node 26.10.0; data and function both verified
// sound — see the 2026-12-13 rung-44 note in the issue). Locals are the
// proven-passing form; do not "simplify" them back to property access.
function surfAt(row) {
  const A = row.seaA, B = row.seaB, fr = row.fr;
  if (!fr) return heightAt(row.x, row.z, row.t, A);
  return mixHeight(row.x, row.z, row.t, A, B, frontW(row.x, row.z, fr));
}
function vyAt(row) {
  const A = row.seaA, B = row.seaB, fr = row.fr;
  return fr
    ? mixVy(row.x, row.z, row.t, A, B, frontW(row.x, row.z, fr))
    : surfaceVy(row.x, row.z, row.t, A);
}

function tauStatic(row) {
  const h = row.y - surfAt(row);
  if (h <= 0) return 0;
  return (row.vy + Math.sqrt(row.vy * row.vy + 2 * G * h)) / G;
}

function tauLin(row) {
  const h = row.y - surfAt(row);
  if (h <= 0) return 0;
  const rel = row.vy - vyAt(row);
  return (rel + Math.sqrt(rel * rel + 2 * G * h)) / G;
}

function tauRoot(row) {
  const A = row.seaA, B = row.seaB, fr0 = row.fr; // locals: see surfAt note
  if (row.y - surfAt(row) <= 0) return 0;
  const f = (t) => {
    const fr = fr0 ? { ...fr0, prog: fr0.prog + FRONT_SPEED * t } : null;
    const x = row.x + row.vx * t, z = row.z + row.vz * t;
    const surf = fr
      ? mixHeight(x, z, row.t + t, A, B, frontW(x, z, fr))
      : heightAt(x, z, row.t + t, A);
    return row.y + row.vy * t - 0.5 * G * t * t - surf;
  };
  // walk at DT/2 to the FIRST sign change, then bisect inside that step —
  // robust against the surface rising back through the hull's path.
  const stepT = DT / 2;
  for (let t = stepT; t <= 4; t += stepT) {
    if (f(t) <= 0) {
      let a = t - stepT, b = t;
      for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; }
      return (a + b) / 2;
    }
  }
  return 4;
}

// Replay the discipline hold under one law. Returns banked + release health.
// arm 2: hold winds flip at FLIP_RATE (brake-alone; the law's own intent —
//   flipWind keeps the gas eased). arm 3: hold runs the handstand branch
//   (brake+gas: DISC_GAS 0.55 > 0.5 keeps `up` true through the descent).
function replay(a, law) {
  const m = a.airTicks.length;
  let flip = 0, hsT = 0, hsPaid = 0;
  let held = 0, everHeld = false, premature = 0;
  const errs = [];
  for (let k = 0; k < m; k++) {
    const row = a.airTicks[k];
    const tau = law(row);
    // air left from this tick's step through the splash: rows are pre-step
    // states of airborne ticks; the splash lands inside the last one.
    const truth = (m - k) * DT;
    errs.push(tau - truth);
    let hold = false;
    if (a.arm === 2) {
      const windLeft = Math.max(0, (FLIP_BAND - flip) / FLIP_RATE);
      hold = flip < FLIP_BAND && tau >= windLeft;
      if (hold) { flip += FLIP_RATE * DT; held++; everHeld = true; }
      else if (flip < FLIP_BAND && windLeft > 0 && truth >= windLeft) premature++;
    } else if (a.arm === 3 && hsPaid < HAND_CAP) {
      const toVert = Math.max(0, (HAND_VERT - Math.abs(flip)) / HAND_RATE);
      const toChunk = Math.max(0, (hsPaid + 1) * HAND_STEP - hsT);
      hold = tau >= toVert + toChunk;
      if (hold) {
        held++; everHeld = true;
        flip -= HAND_RATE * DT;
        if (flip <= -HAND_VERT) {
          hsT += DT;
          while (hsPaid < HAND_CAP && hsT >= (hsPaid + 1) * HAND_STEP) hsPaid++;
        }
      } else if (truth >= toVert + toChunk) premature++;
    }
  }
  const banked = a.arm === 2 ? flip >= FLIP_BAND : hsPaid >= HAND_CAP;
  errs.sort((x, y) => x - y);
  const med = errs.length ? errs[Math.floor(errs.length / 2)] : 0;
  const p90 = errs.length ? Math.abs(errs[Math.min(errs.length - 1, Math.floor(0.9 * errs.length))]) : 0;
  return { banked, everHeld, held, premature, med, p90, flip, hsPaid };
}

const LAWS = [['static (shipped)', tauStatic], ['tauLin (relative vy)', tauLin], ['tauRoot (moving surf)', tauRoot]];
console.log('\n=== candidate laws: hold-schedule replay of every armed air (12 races) ===');
console.log('law                     arm  airs  banked  held-air%  prematureAirs  medTauErr(s)  p90|err|');
for (const [name, law] of LAWS) {
  for (const arm of [2, 3]) {
    const sub = candRows.filter((a) => a.arm === arm && a.airTicks.length > 0);
    if (!sub.length) continue;
    let banked = 0, heldAir = 0, prem = 0;
    const errs = [];
    for (const a of sub) {
      const r = replay(a, law);
      if (r.banked) banked++;
      if (r.everHeld) heldAir++;
      if (r.premature > 0) prem++;
      errs.push(...errs0(a, law));
    }
    errs.sort((x, y) => x - y);
    const med = errs.length ? errs[Math.floor(errs.length / 2)] : 0;
    const p90 = errs.length ? Math.abs(errs[Math.floor(0.9 * (errs.length - 1))]) : 0;
    console.log(
      `${name.padEnd(22)}  ${arm}    ${String(sub.length).padStart(3)}   ${String(banked).padStart(3)}    ` +
      `${((100 * heldAir) / sub.length).toFixed(0).padStart(3)}%        ${String(prem).padStart(3)}          ` +
      `${med.toFixed(2)}        ${p90.toFixed(2)}`);
  }
}
// tau error helper (per tick, law vs truth-remaining)
function errs0(a, law) {
  const m = a.airTicks.length;
  const out = [];
  for (let k = 0; k < m; k++) out.push(law(a.airTicks[k]) - (m - k) * DT);
  return out;
}

// head-to-head: how far apart are the candidates, and how close does tauLin get?
{
  const dl = [], dr = [];
  for (const a of candRows) {
    for (const row of a.airTicks) {
      dl.push(Math.abs(tauLin(row) - tauStatic(row)));
      dr.push(Math.abs(tauLin(row) - tauRoot(row)));
    }
  }
  const med = (v) => { const s = [...v].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  console.log(`\narmed-tick tau deltas (n=${dl.length}):`);
  console.log(`  |tauLin − tauStatic|  med ${med(dl).toFixed(3)}s  mean ${mean(dl).toFixed(3)}s`);
  console.log(`  |tauLin − tauRoot|    med ${med(dr).toFixed(3)}s  mean ${mean(dr).toFixed(3)}s  ← the shipping question`);
}
