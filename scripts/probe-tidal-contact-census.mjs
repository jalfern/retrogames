/**
 * probe-tidal-contact-census — the #6894 target scan (BAY SERIES rung 45).
 *
 * Census question: what does the CONTACT economy actually do at pinned seeds?
 * Rung 7 (#6168) replaced the sticky ×0.985/tick grind ("17 m/s to a crawl,
 * 30–55 s per rival") with the closing-speed law (bumpRoles/bumpLoss: sink
 * for the absorbed, toll for the rammer, free graze under BUMP_EPS). That law
 * has never been censused: this probe reads every bumpLaw event and tracks
 * contact episodes directly (pairwise distance < BUMP_R, tick by tick) so the
 * next rung's contact law can be judged from data instead of the 2026 memory
 * of the old grind.
 *
 * What the census answers:
 *   - How much contact happens per race at all (episodes, contact-tick share)?
 *   - Who pays: sink vs toll split per hull, and who INITIATES (the rammer)?
 *   - Is the grind pathology still alive? Longest episode, and does an
 *     episode end with a hull grounded to a crawl (speed floor test)?
 *   - Impact distribution: taps vs head-ons vs the BUMP_MAX cap.
 *   - Is contact race-deciding: m/s lost per hull per race vs race time?
 *
 * Method: gs.events carries every bumpLaw event with full attribution
 * {t, a, b, j, sink, toll, sinkId, tollId, d} — no new instrumentation.
 * Episodes are detected from craft positions each tick (contact = d < BUMP_R,
 * any hull touching, graze included); sink/toll attach to the open episode.
 *
 * Usage: node scripts/probe-tidal-contact-census.mjs
 */
import { makeGame, step, autoPad, BUMP_R, BUMP_MAX } from '../src/games/TidalRush/sim.js';

const SEEDS = [7, 42, 99, 1234, 6168, 424242];
const DT = 1 / 60;
const FINISH_CAP = 240; // race clock seconds (launch probe uses 240*60 ticks)
const CRAWL = 5.0;      // m/s — "ground to a crawl" floor for the episode verdict
// bumpPass pushes a contacting pair to EXACTLY d = BUMP_R (push = (BUMP_R-d)*0.5
// each way, 2026-12-12 measured), so post-step contact sits on the boundary and a
// strict < misses it. Velocity moves hulls ~0.28 m/tick at 17 m/s, so a 1 mm
// epsilon catches every contact and nothing else.
const CONTACT_EPS = 0.001;
const CONTACT_R2 = (BUMP_R + CONTACT_EPS) * (BUMP_R + CONTACT_EPS);

function newHull(id) {
    return {
        id, hero: id === 0,
        contactTicks: 0, episodes: 0,
        sinkPaid: 0, tollPaid: 0, lawHits: 0, sumJ: 0, maxJ: 0,
        initiated: 0, absorbed: 0,
        raceT: 0,
    };
}

function census(seed, bay) {
    const gs = makeGame(seed, bay);
    const n = gs.crafts.length;
    const hulls = gs.crafts.map((c) => newHull(c.id));
    // open episodes per pair: [i][j] -> { ticks, startSpeed:[sa,sb], minSpeed:[sa,sb] }
    const open = Array.from({ length: n }, () => Array(n).fill(null));
    const episodes = []; // { a, b, ticks, startSpeed, endSpeed, minSpeed, sink, toll, lawHits }
    let lawEvents = 0;   // ground truth: bumpLaw events this race (no geometry)
    let minD = Infinity;  // closest any pair ever gets (m) — sunny-dead-zone test
    let nearTicks = 0;    // ticks with some pair within 4 m — "lines converge?" test
    let t = 0;
    while (t < FINISH_CAP && !gs.crafts.every((c) => c.finished)) {
        const pads = autoPad(gs);
        step(gs, pads);
        t += DT;
        // pairwise contact detection — graze included (d < BUMP_R)
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                const a = gs.crafts[i], b = gs.crafts[j];
                const dx = b.x - a.x, dz = b.z - a.z;
                const d2 = dx * dx + dz * dz;
                const d = Math.sqrt(d2);
                if (d < minD) minD = d;
                if (d < 4.0) nearTicks++;
                const touching = d2 <= CONTACT_R2 && t < FINISH_CAP;
                const ep = open[i][j];
                if (touching) {
                    if (!ep) {
                        open[i][j] = { ticks: 0, startSpeed: [a.speed, b.speed], minSpeed: [a.speed, b.speed], sink: 0, toll: 0, lawHits: 0 };
                    }
                    const e = open[i][j];
                    e.ticks++;
                    e.minSpeed[0] = Math.min(e.minSpeed[0], a.speed);
                    e.minSpeed[1] = Math.min(e.minSpeed[1], b.speed);
                } else if (ep) {
                    open[i][j] = null;
                    episodes.push({ a: i, b: j, ticks: ep.ticks, startSpeed: ep.startSpeed, endSpeed: [a.speed, b.speed], minSpeed: ep.minSpeed, sink: ep.sink, toll: ep.toll, lawHits: ep.lawHits });
                }
            }
        }
        // attribute bumpLaw events to hulls + open episodes
        for (const ev of gs.events) {
            if (ev.type !== 'bumpLaw') continue;
            lawEvents++;
            const hs = hulls[ev.sinkId], ht = hulls[ev.tollId];
            hs.sinkPaid += ev.sink; hs.lawHits++; hs.absorbed++;
            ht.tollPaid += ev.toll; ht.lawHits++; ht.initiated++;
            hs.sumJ += ev.j; ht.sumJ += ev.j;
            hs.maxJ = Math.max(hs.maxJ, ev.j); ht.maxJ = Math.max(ht.maxJ, ev.j);
            const ep = open[ev.a][ev.b] || open[ev.b][ev.a];
            if (ep) { ep.sink += ev.sink; ep.toll += ev.toll; ep.lawHits++; }
        }
        // per-hull contact-tick / episode tallies (episode counted at close above,
        // but hull-level episode count must include the LAST open episode at end)
        for (let i = 0; i < n; i++) {
            const c = gs.crafts[i];
            hulls[i].raceT += DT;
            let touchingThisTick = false;
            for (let j = 0; j < n; j++) {
                if (j === i) continue;
                const o = gs.crafts[j];
                const dx = o.x - c.x, dz = o.z - c.z;
                if (dx * dx + dz * dz <= CONTACT_R2) touchingThisTick = true;
            }
            if (touchingThisTick) hulls[i].contactTicks++;
        }
    }
    // close any episodes still open at the clock
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const ep = open[i][j];
            if (ep) episodes.push({ a: i, b: j, ticks: ep.ticks, startSpeed: ep.startSpeed, endSpeed: [gs.crafts[i].speed, gs.crafts[j].speed], minSpeed: ep.minSpeed, sink: ep.sink, toll: ep.toll, lawHits: ep.lawHits });
        }
    }
    return { hulls, episodes, lawEvents, minD, nearTicks };
}

// ---- run + aggregate -----------------------------------------------------------
const agg = [newHull(0), newHull(1), newHull(2)];
const allEpisodes = [];
const perSeed = [];
const lawByBay = { sunny: 0, storm: 0 };
const nearByBay = { sunny: { minD: Infinity, nearTicks: 0, races: 0 }, storm: { minD: Infinity, nearTicks: 0, races: 0 } };
for (const seed of SEEDS) {
    for (const bay of ['sunny', 'storm']) {
        const { hulls, episodes, lawEvents, minD, nearTicks } = census(seed, bay);
        lawByBay[bay] += lawEvents;
        const nb = nearByBay[bay];
        nb.minD = Math.min(nb.minD, minD); nb.nearTicks += nearTicks; nb.races++;
        perSeed.push({ seed, bay, episodes: episodes.length, lawEvents });
        allEpisodes.push(...episodes);
        hulls.forEach((h, i) => {
            const a = agg[i];
            a.contactTicks += h.contactTicks;
            a.sinkPaid += h.sinkPaid; a.tollPaid += h.tollPaid;
            a.lawHits += h.lawHits; a.sumJ += h.sumJ; a.maxJ = Math.max(a.maxJ, h.maxJ);
            a.initiated += h.initiated; a.absorbed += h.absorbed;
            a.raceT += h.raceT;
        });
    }
}
for (const e of allEpisodes) { agg[e.a].episodes++; agg[e.b].episodes++; }

// episode-level stats (independent of hull tallies)
const epSecs = allEpisodes.map((e) => e.ticks * DT);
const longest = epSecs.length ? Math.max(...epSecs) : 0;
const longestEp = epSecs.length ? allEpisodes[epSecs.indexOf(longest)] : null;
const grounded = allEpisodes.filter((e) => {
    const minEnd = Math.min(e.endSpeed[0], e.endSpeed[1]);
    return minEnd < CRAWL && e.ticks > 1;
});
const lawEpisodes = allEpisodes.filter((e) => e.lawHits > 0);
const singleTick = allEpisodes.filter((e) => e.ticks === 1).length;
const taps = allEpisodes.filter((e) => e.ticks >= 2 && e.ticks <= 5).length;
const sustained = allEpisodes.filter((e) => e.ticks > 5).length;
// per-episode sink distribution — the grind-tail size the next law must bound
const sinkHist = [0, 0, 0, 0, 0]; // free, 0-.5, .5-1, 1-2, 2+ m/s
for (const e of allEpisodes) {
    const s = e.sink;
    sinkHist[s <= 0.001 ? 0 : s < 0.5 ? 1 : s < 1 ? 2 : s < 2 ? 3 : 4]++;
}
const maxEpSink = allEpisodes.length ? Math.max(...allEpisodes.map((e) => e.sink)) : 0;

const pct = (x, n) => n ? ((100 * x) / n).toFixed(1) + '%' : '—';
const mean = (x, n) => n ? (x / n).toFixed(3) : '—';
const perRace = (x) => (x / perSeed.length).toFixed(2);

console.log('=== TIDAL RUSH contact-economy census (6 seeds x 2 bays, autoPad) ===\n');
console.log(`LAW EVENTS (ground truth, no geometry): sunny ${lawByBay.sunny} (${perRace(lawByBay.sunny / 6)}/race)  storm ${lawByBay.storm} (${perRace(lawByBay.storm / 6)}/race)`);
console.log(`  per-seed: ` + perSeed.map((p) => `${p.seed}/${p.bay}: ${p.lawEvents}`).join('  '));
for (const bay of ['sunny', 'storm']) {
    const nb = nearByBay[bay];
    console.log(`CLOSENESS ${bay}: closest pair ever ${nb.minD.toFixed(2)}m (bubble ${BUMP_R}m) | ticks with some pair <4m: ${nb.nearTicks} over ${nb.races} races`);
}
console.log('');
console.log(`EPISODES  ${allEpisodes.length} total across ${perSeed.length} races (${perRace(allEpisodes.length)}/race)`);
console.log(`  length: single-tick ${singleTick} | taps(2-5) ${taps} | sustained(>5) ${sustained}`);
console.log(`  longest ${longest.toFixed(2)}s` + (longestEp ? ` (pair ${longestEp.a}/${longestEp.b}, start ${longestEp.startSpeed.map((s) => s.toFixed(1)).join('/')} → end ${longestEp.endSpeed.map((s) => s.toFixed(1)).join('/')} m/s, ${longestEp.lawHits} law hits, sink ${longestEp.sink.toFixed(2)} toll ${longestEp.toll.toFixed(2)})` : ''));
console.log(`  episodes with law hits ${lawEpisodes.length}/${allEpisodes.length} (${pct(lawEpisodes.length, allEpisodes.length)}) — the rest are grazes/separations (free by law)`);
console.log(`  GROUNDED verdict: episodes ending with a hull < ${CRAWL} m/s (and >1 tick): ${grounded.length}`);
if (grounded.length) {
    for (const e of grounded.slice(0, 5)) {
        console.log(`    pair ${e.a}/${e.b} ${e.ticks}t (${(e.ticks * DT).toFixed(2)}s) end ${e.endSpeed.map((s) => s.toFixed(1)).join('/')} m/s start ${e.startSpeed.map((s) => s.toFixed(1)).join('/')} sink ${e.sink.toFixed(2)} toll ${e.toll.toFixed(2)}`);
    }
}
console.log(`  episode sink: free ${sinkHist[0]} | <0.5 ${sinkHist[1]} | 0.5-1 ${sinkHist[2]} | 1-2 ${sinkHist[3]} | 2+ ${sinkHist[4]}  (max ${maxEpSink.toFixed(2)} m/s in one episode)`);
console.log('');
for (const h of agg) {
    console.log(`${h.hero ? 'HERO ' : `RIVAL${h.id}`}  contact-ticks ${h.contactTicks} (${(h.contactTicks / 60 / perSeed.length).toFixed(1)}s/race)  law hits ${h.lawHits}  initiated ${h.initiated}  absorbed ${h.absorbed}`);
    console.log(`       sink paid ${h.sinkPaid.toFixed(2)} m/s (${perRace(h.sinkPaid)}/race)  toll paid ${h.tollPaid.toFixed(2)} m/s (${perRace(h.tollPaid)}/race)  total ${(h.sinkPaid + h.tollPaid).toFixed(2)} m/s`);
    console.log(`       impact: mean ${mean(h.sumJ, Math.max(1, h.lawHits))}  max ${h.maxJ.toFixed(2)}  (cap ${BUMP_MAX})`);
}
console.log('\nper-seed: episodes / law events —', perSeed.map((p) => `${p.seed}/${p.bay}: ${p.episodes}/${p.lawEvents}`).join('  '));
