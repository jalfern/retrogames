// JOUST — the endless wave schedule. Terrain is DATA (segments, hands,
// rosters) so scripts/joustcheck.mjs can audit it in plain Node before anyone
// draws it. Ground top is y=204, lava surface y=212, screen 256x224 (the
// arcade frame).
//
// #10911 — the cabinet never ends. Its wave table (WAVTBL in JOUSTRV4.ASM)
// runs 80 unique waves, then cycles 81–90 forever (WTBEND … REPEAT AT
// WTBRST); the run ends only when the player's lives do. This port ships the
// cabinet's first ten wave TYPES and cycles them for ever — schedule index =
// wave % WAVES.length, the HUD counter keeps climbing, the clear bonus keeps
// growing, and there is no victory state. The letters below are the
// cabinet's between-rounds tell (#10982): S = survival, G = GLADIATOR,
// E = egg wave, P = "BEWARE OF THE 'UNBEATABLE?' PTERODACTYL". The cabinet's
// wave 7 is a TEAM wave (two shadow lords); this port has no team mode, so
// wave 7 fields as an escalated S wave — the deviation lives in the README
// ledger.
//
// def.ptero fields the wave's OWN pterodactyls (the cabinet's P wave): they
// spawn in the air mid-wave through the proven spawnPtero entry and never
// block the clear (#10982 — the AtariAge tip: you do not have to kill the
// ptero to finish the wave). The STALL PUNISHER (#10982) is separate: a
// riderless 1000-pt flyer the stall clock in sim.js draws into any wave that
// drags on (up to three per wave), sharing the field cap with the wave's own.
//
// The egg waves (5, 10) are the cabinet's EGG WAVE shape (#10982): eggs ride
// the same two-stage hatch (#10951) a dropped egg does. The egg kinds are
// the hatch's input — a bounder egg cracks into a hunter hatchling, a hunter
// egg into the shadow hatchling — so the Shadow Lord stays reachable on egg
// waves even though they field few riders of their own.

export const WAVES = [
    {
        letter: 'S',
        // #13317 item 4 — the cabinet's gentle introduction: waves 1-2 sit
        // on a FLOOR covering the lava pit ("After the second wave of
        // attacking Buzzard Riders, the Troll's fire burns away the
        // bridges" — 7800 manual). The bridge burns away on wave 3; the
        // troll's hands ride from wave 4 on, never before.
        segs: [
            { x0: 0, x1: 104, y: 204, kind: 'ground' },
            { x0: 104, x1: 152, y: 204, kind: 'ground' }, // the bridge over the pit
            { x0: 152, x1: 256, y: 204, kind: 'ground' },
            { x0: 48, x1: 96, y: 152, kind: 'plat' },
            { x0: 160, x1: 208, y: 152, kind: 'plat' },
        ],
        hands: [],
        roster: [
            { kind: 'bounder', x: 64, delay: 60 },
            { kind: 'bounder', x: 128, delay: 260 },
            { kind: 'bounder', x: 192, delay: 460 },
        ],
        spawns: [[72, 120], [184, 120]],
    },
    {
        letter: 'S',
        segs: [
            { x0: 0, x1: 40, y: 204, kind: 'ground' },
            { x0: 40, x1: 88, y: 204, kind: 'ground' }, // the bridge over the pit
            { x0: 88, x1: 168, y: 204, kind: 'ground' },
            { x0: 168, x1: 216, y: 204, kind: 'ground' }, // the bridge over the pit
            { x0: 216, x1: 256, y: 204, kind: 'ground' },
            { x0: 104, x1: 152, y: 136, kind: 'plat' },
        ],
        hands: [], // #13317 item 4 — the troll rides from wave 4 on
        roster: [
            { kind: 'bounder', x: 56, delay: 60 },
            { kind: 'bounder', x: 128, delay: 240 },
            { kind: 'bounder', x: 200, delay: 420 },
            { kind: 'bounder', x: 96, delay: 640 },
        ],
        spawns: [[24, 120], [232, 120]],
    },
    {
        letter: 'S',
        segs: [
            { x0: 0, x1: 96, y: 204, kind: 'ground' },
            { x0: 160, x1: 256, y: 204, kind: 'ground' },
            { x0: 24, x1: 80, y: 146, kind: 'plat', crumble: true },
            { x0: 176, x1: 232, y: 146, kind: 'plat', crumble: true },
        ],
        // #13317 item 4 — wave 3: the troll's fire has burned the bridges
        // away (the pit at x 96-160 stands open), but the troll itself only
        // inhabits the pit from wave 4 on — no hand rides before then.
        hands: [],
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
        // the cabinet's wave 4 is a GLADIATOR wave (WAVTBL $33,$01,0,6 —
        // bounders and hunters at once, GLAD intro): the letter is G.
        letter: 'G',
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
    {
        // the cabinet's wave 6 escalates the survival shape — wave 2's pits
        // with crumble ledges and two hunters on top.
        letter: 'S',
        segs: [
            { x0: 0, x1: 40, y: 204, kind: 'ground' },
            { x0: 104, x1: 152, y: 204, kind: 'ground' },
            { x0: 216, x1: 256, y: 204, kind: 'ground' },
            { x0: 56, x1: 96, y: 146, kind: 'plat', crumble: true },
            { x0: 160, x1: 200, y: 146, kind: 'plat', crumble: true },
        ],
        hands: [
            { x: 72, period: 260, phase: 0, outY: 150 },
            { x: 128, period: 260, phase: 87, outY: 150 },
            { x: 184, period: 260, phase: 174, outY: 150 },
        ],
        roster: [
            { kind: 'bounder', x: 24, delay: 60 },
            { kind: 'bounder', x: 128, delay: 200 },
            { kind: 'bounder', x: 232, delay: 340 },
            { kind: 'bounder', x: 72, delay: 500 },
            { kind: 'hunter', x: 184, delay: 660 },
            { kind: 'hunter', x: 104, delay: 820 },
        ],
        spawns: [[24, 120], [232, 120]],
    },
    {
        // the cabinet's wave 7 is a TEAM wave (two shadow lords, shared
        // score); this port has no team mode, so it fields as wave 3's shape
        // escalated by one shadow lord — README ledger.
        letter: 'S',
        segs: [
            { x0: 0, x1: 96, y: 204, kind: 'ground' },
            { x0: 160, x1: 256, y: 204, kind: 'ground' },
            { x0: 24, x1: 80, y: 146, kind: 'plat', crumble: true },
            { x0: 176, x1: 232, y: 146, kind: 'plat', crumble: true },
            { x0: 104, x1: 152, y: 96, kind: 'plat' },
        ],
        hands: [
            { x: 48, period: 260, phase: 0, outY: 150 },
            { x: 128, period: 260, phase: 87, outY: 150 },
            { x: 208, period: 260, phase: 174, outY: 150 },
        ],
        roster: [
            { kind: 'bounder', x: 64, delay: 60 },
            { kind: 'bounder', x: 192, delay: 220 },
            { kind: 'bounder', x: 128, delay: 380 },
            { kind: 'hunter', x: 40, delay: 560 },
            { kind: 'hunter', x: 216, delay: 700 },
            { kind: 'shadow', x: 128, delay: 900 },
        ],
        spawns: [[48, 120], [208, 120]],
    },
    {
        // the cabinet's P wave (WAVTBL $06,$01,1 — six hunters and ONE
        // pterodactyl, "BEWARE OF THE 'UNBEATABLE?' PTERODACTYL"). The port
        // fields four hunters at port scale; the ptero below is the wave's
        // own — sim.js draws it in the air mid-wave and it never blocks the
        // clear (#10982). Open terrain: the ptero is dodged, not jousted.
        letter: 'P',
        ptero: 1,
        segs: [
            { x0: 0, x1: 104, y: 204, kind: 'ground' },
            { x0: 152, x1: 256, y: 204, kind: 'ground' },
            { x0: 48, x1: 96, y: 152, kind: 'plat' },
            { x0: 160, x1: 208, y: 152, kind: 'plat' },
        ],
        hands: [
            { x: 72, period: 300, phase: 0, outY: 150 },
            { x: 184, period: 300, phase: 150, outY: 150 },
        ],
        roster: [
            { kind: 'hunter', x: 64, delay: 60 },
            { kind: 'hunter', x: 192, delay: 240 },
            { kind: 'hunter', x: 128, delay: 420 },
            { kind: 'hunter', x: 24, delay: 600 },
        ],
        spawns: [[72, 120], [184, 120]],
    },
    {
        // the cabinet's second GLADIATOR wave (WAVTBL $06,$02 — hunters and
        // shadow lords): wave 4's terrain with a shadow lord on top.
        letter: 'G',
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
            { kind: 'bounder', x: 152, delay: 220 },
            { kind: 'hunter', x: 48, delay: 400 },
            { kind: 'hunter', x: 208, delay: 560 },
            { kind: 'hunter', x: 128, delay: 720 },
            { kind: 'shadow', x: 80, delay: 900 },
        ],
        spawns: [[16, 120], [240, 120]],
    },
    {
        // the second egg wave — the cabinet's wave 10 fields bounders AND
        // eggs ($80 + egg entries); the port keeps wave 5's egg shape and
        // adds a two-rider escort so the loop's last wave is not a repeat.
        letter: 'E',
        segs: [
            { x0: 0, x1: 104, y: 204, kind: 'ground' },
            { x0: 152, x1: 256, y: 204, kind: 'ground' },
            { x0: 48, x1: 96, y: 150, kind: 'plat', crumble: true },
            { x0: 160, x1: 208, y: 150, kind: 'plat', crumble: true },
            { x0: 104, x1: 152, y: 96, kind: 'plat' },
        ],
        hands: [
            { x: 72, period: 220, phase: 0, outY: 140 },
            { x: 128, period: 220, phase: 73, outY: 140 },
            { x: 184, period: 220, phase: 146, outY: 140 },
        ],
        roster: [
            { kind: 'bounder', x: 72, delay: 120 },
            { kind: 'bounder', x: 184, delay: 480 },
        ],
        eggs: [
            { kind: 'bounder', x: 20, y: 198, hatch: 240 },
            { kind: 'bounder', x: 236, y: 198, hatch: 240 },
            { kind: 'hunter', x: 60, y: 144, hatch: 400 },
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
