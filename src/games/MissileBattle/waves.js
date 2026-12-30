// MISSILE BATTLE — the attack scripts. Every warhead that ever falls is named
// here: tick, spawn column, target, flight time, split. No random, no
// snowflakes — three deterministic saturations, tuned against planner.js so
// the slack rule (one fewer interceptor in EVERY battery) still wins.
//
// Entry shapes (t is play-relative; banner ticks before the first entry):
//   { t, kind:'icbm',   x0, ti, spd, split?:{ y, n, spd } }
//   { t, kind:'smart',  x0, ti, spd, amp }
//   { t, kind:'bomber', y,  x0, vx,  drops:[{ t, ti }] }
//   { t, kind:'sat',    y,  x0, vx,  drops:[{ t, ti }] }   // killer satellite (#12565):
//                                                          // same cruise-and-fire law as
//                                                          // the bomber, its own score
// ti indexes TARGETS (6 cities then 3 bases). spd = flight ticks to ground.

export const CITIES = [54, 82, 110, 146, 174, 202]
export const BASES = [16, 128, 240]
export const TARGETS = [...CITIES, ...BASES]
const W = 256   // canvas width — the scripts' mirror pairs sum to 256

// `esc: true` marks the GRAND-BARRAGE class: smart bombs in these scripts
// play by the tougher escalation table (#2379). The class carries the
// escalation, not the index — #3971 put two scripts per barrage into the duo
// set, so wave NUMBER no longer maps to class; the flag keeps SATURATION
// teaching the plain escape at every seat and the GRANDs escalating at every
// seat. Solo behaviour is unchanged (GRAND BARRAGE is still the wave that
// escalates).
export const WAVES = [
    {
        name: 'FIRST SALVO',
        entries: [
            { t: 60, kind: 'icbm', x0: 30, ti: 0, spd: 330 },
            { t: 200, kind: 'icbm', x0: 226, ti: 5, spd: 320 },
            { t: 330, kind: 'icbm', x0: 120, ti: 2, spd: 310, split: { y: 84, n: 2, spd: 240 } },
            { t: 470, kind: 'icbm', x0: 8, ti: 7, spd: 300 },
            { t: 600, kind: 'icbm', x0: 250, ti: 4, spd: 300 },
            { t: 740, kind: 'icbm', x0: 160, ti: 3, spd: 290 },
            { t: 880, kind: 'icbm', x0: 60, ti: 1, spd: 280, split: { y: 92, n: 2, spd: 230 } },
            { t: 1020, kind: 'icbm', x0: 200, ti: 5, spd: 280 },
            { t: 1170, kind: 'icbm', x0: 140, ti: 2, spd: 270 },
            { t: 1310, kind: 'icbm', x0: 24, ti: 0, spd: 265, split: { y: 76, n: 2, spd: 225 } },
            { t: 1460, kind: 'icbm', x0: 214, ti: 3, spd: 265 },
            { t: 1610, kind: 'icbm', x0: 96, ti: 1, spd: 255 },
            { t: 1760, kind: 'icbm', x0: 236, ti: 8, spd: 250 },
            { t: 1910, kind: 'icbm', x0: 70, ti: 4, spd: 245 },
        ],
    },
    {
        name: 'SATURATION',
        entries: [
            { t: 60, kind: 'icbm', x0: 20, ti: 0, spd: 285, split: { y: 96, n: 2, spd: 230 } },
            { t: 130, kind: 'icbm', x0: 236, ti: 5, spd: 280, split: { y: 88, n: 2, spd: 225 } },
            { t: 210, kind: 'bomber', y: 42, x0: -18, vx: 0.62, drops: [{ t: 120, ti: 1 }, { t: 260, ti: 2 }, { t: 400, ti: 3 }, { t: 540, ti: 6 }] },
            { t: 280, kind: 'icbm', x0: 128, ti: 2, spd: 270 },
            { t: 360, kind: 'icbm', x0: 180, ti: 4, spd: 265, split: { y: 82, n: 3, spd: 220 } },
            { t: 440, kind: 'icbm', x0: 66, ti: 1, spd: 260 },
            // #12565 — the arcade's menagerie was one silhouette short here.
            // The KILLER SATELLITE first appears in wave 2: it crosses at
            // mid-altitude and fires attack missiles at the cities (100 pts,
            // the richest target in the game). It rides the bomber's
            // cruise-and-fire law — scripted altitude, scripted clock — and
            // escapes off-map with no penalty: let it cross and you lose the
            // 100, not the city (its drops are ordinary interceptable icbms).
            { t: 460, kind: 'sat', y: 66, x0: 274, vx: -0.5, drops: [{ t: 100, ti: 4 }, { t: 260, ti: 1 }] },
            { t: 520, kind: 'icbm', x0: 92, ti: 2, spd: 258, split: { y: 94, n: 2, spd: 216 } },
            { t: 600, kind: 'bomber', y: 56, x0: 274, vx: -0.6, drops: [{ t: 140, ti: 4 }, { t: 300, ti: 3 }, { t: 460, ti: 7 }] },
            { t: 690, kind: 'icbm', x0: 250, ti: 8, spd: 250 },
            // the FIRST smart bomb appears one wave earlier than the old scripts
            // (#2379): the arcade teaches the menagerie in order — meet the
            // weaver in SATURATION with its single escape, then face the
            // doubled, faster one in the GRAND BARRAGE (sim.js CFG.dodgeEsc).
            { t: 730, kind: 'smart', x0: 214, ti: 4, spd: 244, amp: 9 },
            { t: 780, kind: 'icbm', x0: 34, ti: 0, spd: 246, split: { y: 90, n: 2, spd: 215 } },
            { t: 870, kind: 'icbm', x0: 150, ti: 3, spd: 242 },
            { t: 960, kind: 'icbm', x0: 210, ti: 4, spd: 240, split: { y: 84, n: 3, spd: 212 } },
            { t: 1060, kind: 'icbm', x0: 96, ti: 1, spd: 236, split: { y: 78, n: 2, spd: 210 } },
            { t: 1160, kind: 'icbm', x0: 174, ti: 3, spd: 232 },
            { t: 1270, kind: 'icbm', x0: 50, ti: 2, spd: 228 },
            { t: 1390, kind: 'icbm', x0: 186, ti: 5, spd: 224, split: { y: 86, n: 2, spd: 205 } },
            { t: 1510, kind: 'icbm', x0: 120, ti: 3, spd: 222 },
        ],
    },
    {
        name: 'GRAND BARRAGE',
        esc: true,
        entries: [
            { t: 45, kind: 'icbm', x0: 16, ti: 0, spd: 255, split: { y: 92, n: 2, spd: 215 } },
            // #2379 — the arcade's yellow bomb both WEAVES and SHEDS: each
            // GRAND BARRAGE smart splits into 2-3 MIRVs near the deck, the
            // full menagerie in one silhouette. Split altitudes sit below the
            // ICBM splitter band (the shed is late, like the original) and the
            // children converge on the parent's city through spawnChild.
            { t: 110, kind: 'smart', x0: 240, ti: 5, spd: 252, amp: 11, split: { y: 118, n: 2, spd: 150 } },
            // #12565 — the finale's satellite. The arcade's menagerie addition
            // is ONE crossing per wave (it first appears in wave 2), and the
            // GRAND is where the sky is meant to feel full — smart, splitters,
            // bomber and now the satellite, all at once. Same cruise-and-fire
            // law as the bomber, three deliveries, cities only (bases keep
            // their own warheads). TWO satellites here were tried and removed:
            // the second one's kill spent the right battery's LAST round one
            // doctrine-beat early, and a MIRV fragment then sailed into the
            // dry sector 750 ticks later — the proven run's contract is a
            // perfect demo, and the finale keeps its satellite the way the
            // arcade shipped it: one crossing, one 100-point prize.
            { t: 150, kind: 'sat', y: 64, x0: -18, vx: 0.48, drops: [{ t: 120, ti: 0 }, { t: 290, ti: 2 }, { t: 460, ti: 4 }] },
            { t: 180, kind: 'icbm', x0: 120, ti: 2, spd: 248, split: { y: 84, n: 3, spd: 210 } },
            { t: 250, kind: 'bomber', y: 38, x0: -18, vx: 0.72, drops: [{ t: 110, ti: 1 }, { t: 240, ti: 2 }, { t: 370, ti: 3 }, { t: 500, ti: 4 }] },
            { t: 320, kind: 'icbm', x0: 66, ti: 1, spd: 244 },
            { t: 390, kind: 'smart', x0: 30, ti: 6, spd: 240, amp: 9, split: { y: 110, n: 2, spd: 160 } },
            { t: 460, kind: 'icbm', x0: 196, ti: 4, spd: 238, split: { y: 80, n: 2, spd: 205 } },
            { t: 540, kind: 'icbm', x0: 150, ti: 3, spd: 234 },
            { t: 610, kind: 'icbm', x0: 82, ti: 1, spd: 232, split: { y: 90, n: 2, spd: 208 } },
            { t: 690, kind: 'bomber', y: 52, x0: 274, vx: -0.68, drops: [{ t: 130, ti: 5 }, { t: 300, ti: 6 }, { t: 470, ti: 8 }] },
            // veterans: these two hold a SECOND escape (#2379 escalation)
            { t: 770, kind: 'smart', x0: 220, ti: 4, spd: 230, amp: 13, jinks: 2, split: { y: 112, n: 3, spd: 140 } },
            { t: 850, kind: 'icbm', x0: 40, ti: 0, spd: 228, split: { y: 88, n: 2, spd: 200 } },
            { t: 930, kind: 'icbm', x0: 170, ti: 3, spd: 226 },
            { t: 1020, kind: 'smart', x0: 90, ti: 1, spd: 224, amp: 10, split: { y: 122, n: 2, spd: 150 } },
            { t: 1110, kind: 'icbm', x0: 146, ti: 2, spd: 222, split: { y: 82, n: 3, spd: 200 } },
            { t: 1210, kind: 'icbm', x0: 250, ti: 8, spd: 220, split: { y: 76, n: 2, spd: 200 } },
            { t: 1310, kind: 'icbm', x0: 110, ti: 2, spd: 218 },
            // ti 3, not 5: the shed children must not all pile onto the right
            // span — the arc balance is what the slack rule grades (#2379)
            { t: 1420, kind: 'smart', x0: 200, ti: 3, spd: 215, amp: 12, jinks: 2, split: { y: 116, n: 2, spd: 145 } },
        ],
    },
]

// #3971 — SQUARE PARITY. The arcade ran 2P as long as both players stood, so
// turn parity was never fixed; with three named barrages seat 1 defended waves
// 1 and 3 while seat 2 got the single middle wave. The duo set is six waves —
// two scripts per barrage — so each defender mans exactly one script of every
// class, both ride the same ascending ladder, and the war still ends on a
// GRAND. Each twin is the mirror ghost of its original: every column flips
// (x0 → 256 − x0, the scripts' mirror pairs sum to 256) and cruisers (bombers
// and satellites, #12565) fly the other way, while targets, speeds, splits and
// the drumbeat are identical.
// After the sector retarget the two scripts fold to the SAME warhead multiset
// per sector city and the same arc balance the solo economy was tuned against
// — fairness by construction, not by luck. Solo still plays WAVES; this array
// is only ever selected when twoP is on (sim.js setFor, CFG.duoSet).
const mirror = (w) => ({
    ...w,
    entries: w.entries.map((e) => ({
        ...e,
        x0: W - e.x0,
        // a true mirror flips the weave too — the same sine phase would drift
        // both seats the same way and break the symmetry the fairness rests on
        ...(e.amp ? { amp: -e.amp } : {}),
        ...(e.kind === 'bomber' || e.kind === 'sat' ? { vx: -e.vx } : {}),
        ...(e.split ? { split: { ...e.split } } : {}),
        ...(e.drops ? { drops: e.drops.map((d) => ({ ...d })) } : {}),
    })),
})
const SALVO_II = { ...mirror(WAVES[0]), name: 'FIRST SALVO II' }
const SATURATION_II = { ...mirror(WAVES[1]), name: 'SATURATION II' }
const GRAND_II = { ...mirror(WAVES[2]), name: 'GRAND BARRAGE II' }

export const WAVES_DUO = [WAVES[0], SALVO_II, WAVES[1], SATURATION_II, WAVES[2], GRAND_II]
