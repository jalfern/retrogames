// JOUST — the five waves. Terrain is DATA (segments, hands, rosters) so
// scripts/joustcheck.mjs can audit it in plain Node before anyone draws it.
// Ground top is y=204, lava surface y=212, screen 256x224 (the arcade frame).
//
// #10982 (gap 0 of #10910) — the cabinet's SPECIAL-WAVE shape: every wave
// carries its between-rounds `letter` (S = standard, E = egg wave; the
// cabinet's G and P letters wait on wave types this port has not built), and
// the fifth wave is the cabinet's EGG WAVE: no roster, twelve pre-placed eggs
// that ride the same two-stage hatch (#10951) a dropped egg does. The egg
// kinds are the hatch's input — a bounder egg cracks into a hunter hatchling,
// a hunter egg into the shadow hatchling — so the Shadow Lord stays reachable
// on the egg wave even though it fields no riders of its own.
//
// The pterodactyl is NOT a roster wave here: it ships as the STALL PUNISHER
// (#10982) — a riderless 1000-pt flyer the stall clock in sim.js draws into
// any wave that drags on (up to three per wave). The cabinet's P wave (wave 8,
// then every fifth — the wave that fields pterodactyls immediately) belongs
// to the loop #10911 owns.

export const WAVES = [
    {
        name: 'WAVE 1',
        letter: 'S',
        segs: [
            { x0: 0, x1: 104, y: 204, kind: 'ground' },
            { x0: 152, x1: 256, y: 204, kind: 'ground' },
            { x0: 48, x1: 96, y: 152, kind: 'plat' },
            { x0: 160, x1: 208, y: 152, kind: 'plat' },
        ],
        hands: [
            { x: 72, period: 360, phase: 0, outY: 150 },
            { x: 184, period: 360, phase: 180, outY: 150 },
        ],
        roster: [
            { kind: 'bounder', x: 64, delay: 60 },
            { kind: 'bounder', x: 128, delay: 260 },
            { kind: 'bounder', x: 192, delay: 460 },
        ],
        spawns: [[72, 120], [184, 120]],
    },
    {
        name: 'WAVE 2',
        letter: 'S',
        segs: [
            { x0: 0, x1: 40, y: 204, kind: 'ground' },
            { x0: 88, x1: 168, y: 204, kind: 'ground' },
            { x0: 216, x1: 256, y: 204, kind: 'ground' },
            { x0: 104, x1: 152, y: 136, kind: 'plat' },
        ],
        hands: [
            { x: 64, period: 320, phase: 40, outY: 150 },
            { x: 192, period: 320, phase: 200, outY: 150 },
        ],
        roster: [
            { kind: 'bounder', x: 56, delay: 60 },
            { kind: 'bounder', x: 128, delay: 240 },
            { kind: 'bounder', x: 200, delay: 420 },
            { kind: 'bounder', x: 96, delay: 640 },
        ],
        spawns: [[24, 120], [232, 120]],
    },
    {
        name: 'WAVE 3',
        letter: 'S',
        segs: [
            { x0: 0, x1: 96, y: 204, kind: 'ground' },
            { x0: 160, x1: 256, y: 204, kind: 'ground' },
            { x0: 24, x1: 80, y: 146, kind: 'plat', crumble: true },
            { x0: 176, x1: 232, y: 146, kind: 'plat', crumble: true },
        ],
        hands: [
            { x: 52, period: 280, phase: 0, outY: 150 },
            { x: 128, period: 280, phase: 93, outY: 150 },
            { x: 204, period: 280, phase: 186, outY: 150 },
        ],
        roster: [
            { kind: 'bounder', x: 64, delay: 60 },
            { kind: 'bounder', x: 192, delay: 240 },
            { kind: 'bounder', x: 128, delay: 420 },
            { kind: 'hunter', x: 40, delay: 640 },
            { kind: 'hunter', x: 216, delay: 760 },
        ],
        spawns: [[48, 120], [204, 120]],
    },
    {
        name: 'WAVE 4',
        letter: 'S',
        segs: [
            { x0: 0, x1: 32, y: 204, kind: 'ground' },
            { x0: 72, x1: 184, y: 204, kind: 'ground' },
            { x0: 224, x1: 256, y: 204, kind: 'ground' },
            { x0: 96, x1: 160, y: 132, kind: 'plat', crumble: true },
        ],
        hands: [
            { x: 52, period: 240, phase: 0, outY: 146 },
            { x: 128, period: 240, phase: 80, outY: 146 },
            { x: 204, period: 240, phase: 160, outY: 146 },
        ],
        roster: [
            { kind: 'bounder', x: 104, delay: 60 },
            { kind: 'bounder', x: 152, delay: 240 },
            { kind: 'hunter', x: 48, delay: 420 },
            { kind: 'hunter', x: 208, delay: 600 },
            { kind: 'hunter', x: 128, delay: 780 },
        ],
        spawns: [[16, 120], [240, 120]],
    },
    {
        name: 'WAVE 5',
        letter: 'E',
        segs: [
            { x0: 0, x1: 104, y: 204, kind: 'ground' },
            { x0: 152, x1: 256, y: 204, kind: 'ground' },
            { x0: 48, x1: 96, y: 150, kind: 'plat', crumble: true },
            { x0: 160, x1: 208, y: 150, kind: 'plat', crumble: true },
            { x0: 104, x1: 152, y: 96, kind: 'plat' },
        ],
        hands: [
            { x: 72, period: 210, phase: 0, outY: 140 },
            { x: 128, period: 210, phase: 70, outY: 140 },
            { x: 184, period: 210, phase: 140, outY: 140 },
        ],
        // the cabinet's egg wave fields no riders — it fields EGGS (#10982).
        // Every egg sits at y = its ledge's surface minus 6 (a dropped egg's
        // rest pose) and rides the same two-stage hatch a dropped egg does
        // (#10951): crack → hatchling → buzzard mount → the NEXT-stronger
        // rider. Kinds climb with reachability — the easy ground holds
        // bounder eggs (they crack into hunters), the risky crumble ledges
        // hold hunter eggs (into Shadow Lords), and the top ledge's two
        // shadow eggs are the chain's cap: nextEggKind('shadow') is null,
        // so they expire with no rider — collect them for the chain's score
        // or leave them to vanish. The hatch clock is staggered by ledge
        // (ground 240 → crumble 400 → top 560) so the wave builds in stages
        // the way the roster waves do, instead of cracking twelve at once.
        roster: [],
        eggs: [
            { kind: 'bounder', x: 20, y: 198, hatch: 240 },
            { kind: 'bounder', x: 52, y: 198, hatch: 240 },
            { kind: 'bounder', x: 88, y: 198, hatch: 240 },
            { kind: 'bounder', x: 164, y: 198, hatch: 240 },
            { kind: 'bounder', x: 200, y: 198, hatch: 240 },
            { kind: 'bounder', x: 236, y: 198, hatch: 240 },
            { kind: 'hunter', x: 56, y: 144, hatch: 400 },
            { kind: 'hunter', x: 84, y: 144, hatch: 400 },
            { kind: 'hunter', x: 172, y: 144, hatch: 400 },
            { kind: 'hunter', x: 196, y: 144, hatch: 400 },
            { kind: 'shadow', x: 116, y: 90, hatch: 560 },
            { kind: 'shadow', x: 140, y: 90, hatch: 560 },
        ],
        spawns: [[128, 60], [128, 84]],
    },
]

export const LAVA_TOP = 212
export const GROUND_Y = 204

// The issue asks for the pterodactyl; the original cycled mounts per level.
// Deviation ledger in README.md — the mount stays the pterodactyl, the waves
// get meaner instead.
