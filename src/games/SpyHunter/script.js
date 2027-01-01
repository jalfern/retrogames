// SPY HUNTER — the stages, written as pure data.
//
// Every enemy that ever touches the road is one entry here: {t, type, ...}
// fires when the stage clock (ticks since stage start) reaches t. Nothing in
// the sim rolls a die: this table is the arcade's hand-authored traffic,
// and it is the exact thing scripts/huntercheck.mjs audits — it projects
// the road ahead of the player tick by tick and refuses to let the slicks,
// the walls or the sweeper seal all three lanes at once. A stage that
// cannot be audited cannot ship.
//
// Types: laker (paints oil), rambler (rams you), sweeper (shoves you),
// killer (matches speed, fires back), traffic (oncoming), heli (bombs),
// supporter (carries a crate — shoot it, then catch the crate).
// Boats run outside the table: one per stage, wrapping the river.
//
// The intermission (#7242 stage 2) is a stage too: kind 'factory' swaps the
// road for the weapons factory — its events are {t, type} weapons on the
// assembly line (FAC_TYPES in sim.js carries the armor/points), fired off
// the same stage clock. The line feeds the chute; the gun answers.
//
// Intermission two (#7242 stage 3) is one stage in two acts: kind 'river'
// runs the bridge first (bridgeTicks), then the river run. The bridge's
// demolition is {t, type:'collapse', x} — a span falls ahead and lands as
// rubble; the audit projects that the rubble may never seal all three lanes
// (the oil law, generalized). The river's roster is RIVER_TYPES in sim.js:
// solid things you dodge (log, rock, rubble), threats you shoot (mine,
// patrol), plus the usual heli/supporter. The launch (the car becomes a
// boat) is booked at bridgeTicks — never silent.

// Lane centers on the 26..198 road.
export const L1 = 55, L2 = 112, L3 = 169

export const STAGES = [
    {
        name: 'STAGE 1',
        ticks: 2100,           // ~35 s at 60 fps, SCROLL 3.2 px/tick
        events: [
            { t: 60, type: 'laker', x: L3 },
            { t: 170, type: 'traffic', x: L1 },
            { t: 300, type: 'laker', x: L1 },
            { t: 360, type: 'traffic', x: L3 },
            { t: 470, type: 'rambler', x: L3 },
            { t: 560, type: 'traffic', x: L2 },
            { t: 640, type: 'supporter', x: L2, crate: 'missile' },
            { t: 800, type: 'laker', x: L3 },
            { t: 880, type: 'traffic', x: L1 },
            { t: 960, type: 'rambler', x: L1 },
            { t: 1050, type: 'traffic', x: L2 },
            { t: 1120, type: 'supporter', x: L3, crate: 'smoke' },
            { t: 1140, type: 'killer', x: L2 },
            { t: 1280, type: 'sweeper', x: L1, push: 1 },
            { t: 1420, type: 'traffic', x: L3 },
            { t: 1500, type: 'heli', x: 235, vx: -1.7, bombs: 4 },
            { t: 1600, type: 'laker', x: L2 },
            { t: 1690, type: 'supporter', x: L1, crate: 'gun' },
            { t: 1810, type: 'traffic', x: L1 },
            { t: 1900, type: 'rambler', x: L3 },
            { t: 1990, type: 'traffic', x: L2 },
        ],
    },
    {
        // INTERMISSION ONE — the weapons factory (#7242 stage 2). The line
        // ramps: lone rockets early, the enemy's heavy hardware later, and a
        // dense last third — the clock is the threat, the chute is the price.
        name: 'INTERMISSION — WEAPONS FACTORY',
        kind: 'factory',
        ticks: 1800,           // ~30 s at 60 fps; the line feeds at CFG.facLineV
        events: [
            { t: 90, type: 'rocket' },
            { t: 200, type: 'tank' },
            { t: 330, type: 'rocket' },
            { t: 430, type: 'chopper' },
            { t: 560, type: 'tank' },
            { t: 660, type: 'speedboat' },
            { t: 760, type: 'rocket' },
            { t: 850, type: 'chopper' },
            { t: 950, type: 'tank' },
            { t: 1030, type: 'rocket' },
            { t: 1120, type: 'speedboat' },
            { t: 1210, type: 'chopper' },
            { t: 1300, type: 'tank' },
            { t: 1380, type: 'rocket' },
            { t: 1470, type: 'chopper' },
            { t: 1560, type: 'speedboat' },
            { t: 1650, type: 'tank' },
        ],
    },
    {
        name: 'STAGE 2',
        ticks: 2250,
        events: [
            { t: 60, type: 'laker', x: L3 },
            { t: 130, type: 'traffic', x: L1 },
            { t: 230, type: 'killer', x: L2 },
            { t: 300, type: 'laker', x: L1 },
            { t: 360, type: 'traffic', x: L2 },
            { t: 470, type: 'sweeper', x: L2, push: -1 },
            { t: 520, type: 'traffic', x: L1 },
            { t: 620, type: 'rambler', x: L3 },
            { t: 700, type: 'supporter', x: L2, crate: 'missile' },
            { t: 820, type: 'heli', x: 235, vx: -1.8, bombs: 4 },
            { t: 900, type: 'traffic', x: L3 },
            { t: 980, type: 'laker', x: L2 },
            { t: 1060, type: 'rambler', x: L1 },
            { t: 1140, type: 'traffic', x: L2 },
            { t: 1230, type: 'sweeper', x: L3, push: 1 },
            { t: 1320, type: 'killer', x: L1 },
            { t: 1380, type: 'supporter', x: L3, crate: 'repair' },
            { t: 1440, type: 'supporter', x: L2, crate: 'oil' },
            { t: 1470, type: 'traffic', x: L1 },
            { t: 1540, type: 'heli', x: 30, vx: 1.8, bombs: 4 },
            { t: 1640, type: 'traffic', x: L2 },
            { t: 1720, type: 'laker', x: L3 },
            { t: 1800, type: 'rambler', x: L2 },
            { t: 1890, type: 'traffic', x: L1 },
            { t: 1970, type: 'laker', x: L1 },
            { t: 2050, type: 'traffic', x: L3 },
        ],
    },
    {
        // INTERMISSION TWO — the bridge & the river run (#7242 stage 3).
        // One stage, two acts, split at bridgeTicks: first the bridge —
        // a road crossing under demolition, {t, type:'collapse', x} firing
        // spans into lane-blocking rubble while helis strafe — then the
        // launch, and the river run: dodge, shoot, reach the end. The issue
        // body is the spec; the audit generalizes the oil law (the rubble
        // may never seal all three lanes) and pins the river's teeth.
        name: 'INTERMISSION TWO — BRIDGE & RIVER',
        kind: 'river',
        bridgeTicks: 900,          // ~15 s of bridge, then the car becomes a boat
        ticks: 2400,               // ~40 s total; the clock IS the far bank
        events: [
            // ACT ONE — THE BRIDGE (t < 900): strafing runs + the demolition.
            { t: 90, type: 'heli', x: 235, vx: -1.7, bombs: 3 },
            { t: 180, type: 'collapse', x: L1 },
            { t: 240, type: 'rambler', x: L2 },
            { t: 300, type: 'killer', x: L2 },   // slow strafe: it must finish its arc before the launch (573 ticks to the row)
            { t: 330, type: 'collapse', x: L3 },
            { t: 500, type: 'heli', x: 30, vx: 1.8, bombs: 3 },
            { t: 540, type: 'collapse', x: L1 },
            { t: 565, type: 'collapse', x: L3 },   // the double drop — two lanes, never three
            { t: 660, type: 'rambler', x: L3 },
            { t: 700, type: 'collapse', x: L2 },
            { t: 790, type: 'collapse', x: L1 },
            { t: 860, type: 'collapse', x: L3 },   // the last span falls as you launch
            // ACT TWO — THE RIVER RUN (t >= 900): dodge, shoot, reach the end.
            { t: 940, type: 'log', x: L2, vx: 0.4 },
            { t: 980, type: 'mine', x: L2 },
            { t: 1020, type: 'patrol', x: L1 },
            { t: 1060, type: 'rock', x: L3 },
            { t: 1080, type: 'supporter', x: L2, crate: 'missile' },  // the supply contract
            { t: 1120, type: 'mine', x: L1 },
            { t: 1160, type: 'log', x: L1, vx: -0.35 },
            { t: 1210, type: 'patrol', x: L3 },
            { t: 1260, type: 'rock', x: L2 },
            { t: 1300, type: 'mine', x: L3 },
            { t: 1350, type: 'heli', x: 235, vx: -1.8, bombs: 3 },
            { t: 1400, type: 'log', x: L3, vx: 0.5 },
            { t: 1450, type: 'patrol', x: L2 },
            { t: 1500, type: 'mine', x: L2 },
            { t: 1560, type: 'supporter', x: L1, crate: 'gun' },
            { t: 1600, type: 'rock', x: L1 },
            { t: 1650, type: 'log', x: L2, vx: -0.4 },
            { t: 1700, type: 'heli', x: 30, vx: 1.8, bombs: 3 },
            { t: 1750, type: 'patrol', x: L1 },
            { t: 1800, type: 'mine', x: L1 },
            { t: 1850, type: 'rock', x: L3 },
            { t: 1900, type: 'log', x: L1, vx: 0.45 },
            { t: 1950, type: 'patrol', x: L3 },
            { t: 2000, type: 'mine', x: L3 },
            { t: 2050, type: 'rock', x: L2 },
            { t: 2100, type: 'log', x: L3, vx: -0.5 },
            { t: 2150, type: 'patrol', x: L2 },
            { t: 2200, type: 'mine', x: L2 },
            { t: 2250, type: 'rock', x: L1 },
            { t: 2300, type: 'log', x: L2, vx: 0.4 },
            { t: 2350, type: 'patrol', x: L1 },
        ],
    },
]

// One numbering on every display surface (#13082, scout round 2): the HUD's
// stage box and the clear card count the campaign's stages 1..4, while the
// road banners used to wear the data's own names — so road 2 announced
// "STAGE 2" beside a box reading 3 and a clear card reading "STAGE 3 CLEAR!".
// stageLabel is the single source the box, the start banner and the clear
// card all read: roads wear their ordinal, intermissions keep their names.
export const stageLabel = (i) => {
    const s = STAGES[i]
    return s != null && s.kind == null ? `STAGE ${i + 1}` : s.name
}

// Per-loop roster deepening (#7343, the gap's first bullet): the loop ramp
// is speed-only — later loops also bring a DENSER road. The overlay is
// hand-authored data in the same {t,type,x} language as the base table, and
// stageEvents() below merges it, so scripts/huntercheck.mjs projects the
// deepened road under the SAME placement laws as the base (oil never seals
// all three lanes, nothing spawns off-road, every scripted car reaches the
// driving row). The roads deepened first (#7343); the river run deepens too
// (#7368, the gap's second bullet — its own proof project): the bridge act
// stays law (tier additions are river-run only, t >= 900), and the factory
// intermission stays a breather every loop. The speed ramp still bites
// every river threat on every loop.
//
// Two tiers, saturating at loop 2: an endless road is an unwinnable road.
// loopRampMax keeps scaling speed to loop 5 — the deepening feeds that cap,
// it does not extend it. Every t stays inside its stage's clock, every
// ground type sits on a lane center, and no supporter is added: the crate
// economy (and the slack rule's lever) fires identically every loop.
export const LOOP_ROSTER = [
    {
        // TIER 1 — loop 1+: the gaps widen into traffic, one laker keeps the
        // oil law honest at distance, and the tail carries a parting car.
        0: [
            { t: 230, type: 'traffic', x: L2 },
            { t: 720, type: 'traffic', x: L3 },
            { t: 1010, type: 'laker', x: L1 },
            { t: 1350, type: 'traffic', x: L1 },
            { t: 1750, type: 'traffic', x: L3 },
            { t: 2050, type: 'traffic', x: L2 },
        ],
        2: [
            { t: 170, type: 'traffic', x: L3 },
            { t: 760, type: 'traffic', x: L1 },
            { t: 1590, type: 'traffic', x: L3 },
            { t: 1770, type: 'laker', x: L2 },
            { t: 2150, type: 'traffic', x: L2 },
        ],
        3: [
            // THE RIVER RUN deepens too (#7368): the gaps close into
            // traffic — a rock where the base swims clear, a mine between
            // the two L1 spawns, logs in the channel's drift lanes. The
            // bridge act (t < 900) is law and stays untouched; no
            // supporter is added — the crate economy fires identically.
            { t: 1000, type: 'rock', x: L3 },
            { t: 1140, type: 'mine', x: L3 },
            { t: 1285, type: 'log', x: L2, vx: 0.45 },
            { t: 1525, type: 'rock', x: L3 },
            { t: 1775, type: 'mine', x: L2 },
            { t: 2025, type: 'log', x: L1, vx: 0.4 },
        ],
    },
    {
        // TIER 2 — loop 2+: the remaining gaps close, and the deepening
        // earns its teeth — a rambler mid-road, a killer where the base
        // already fights. Saturates here (stageEvents caps the tiers).
        0: [
            { t: 415, type: 'traffic', x: L2 },
            { t: 920, type: 'rambler', x: L2 },
            { t: 1240, type: 'traffic', x: L3 },
            { t: 1460, type: 'killer', x: L3 },
            { t: 1860, type: 'traffic', x: L1 },
        ],
        2: [
            { t: 265, type: 'traffic', x: L3 },
            { t: 570, type: 'rambler', x: L1 },
            { t: 1100, type: 'traffic', x: L1 },
            { t: 1680, type: 'killer', x: L1 },
            { t: 2210, type: 'traffic', x: L1 },
        ],
        3: [
            // TIER 2 — loop 2+: the deepening earns its teeth in the LATE
            // channel, where the base already fights — a mine between the
            // patrols, a patrol mid-stream, a rock at the far bank. Late on
            // purpose: events at t >= 1980 do not fire until stageT 1980, and
            // the autopilot reads only fired threats, so the early/mid channel
            // (and the 1700 heli's bomb) plays out exactly as loop 1 proved
            // it. No heli: the base's two strafing runs are the sky's full
            // bomb pressure — a third would seal it. Saturates here.
            { t: 1980, type: 'mine', x: L2 },
            { t: 2130, type: 'patrol', x: L1 },
            { t: 2330, type: 'rock', x: L3 },
        ],
    },
]

// The stage's event table for a given loop: loop 0 IS the base table (the
// same array — the determinism replay and every loop-0 proof stay untouched);
// loop 1 merges tier 1; loop 2+ merges every tier (saturated). The merge is
// a sorted copy — the base table is never mutated — and the sort is stable,
// so equal t values keep base-first order.
export function stageEvents(stage, loop) {
    const base = STAGES[stage].events
    if (loop < 1) return base
    let merged = base
    for (let tier = 0; tier < Math.min(loop, LOOP_ROSTER.length); tier++) {
        const add = LOOP_ROSTER[tier][stage]
        if (add) merged = merged.concat(add)
    }
    if (merged === base) return base   // nothing added (the intermissions): the base table, untouched
    return merged.sort((a, b) => a.t - b.t)
}
