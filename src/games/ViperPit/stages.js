// VIPER PIT stages (#1096) — dark, atmospheric arenas designed from the 1992
// arcade idiom of the gritty fighter: a lit fighting floor surrounded by night.
// Five pits, each with its own fog, key light, and background furniture; the
// renderer reads only this data. #11853: the ladder runs all five, one per
// rung — the climb descends from the street into the dark (LADDER_ARENAS).

export const STAGES = [
    {
        id: 'alley', name: 'BACK ALLEY, 2 A.M.',
        bed: 'viperAlley',
        ground: '#2c2a26', groundLine: '#201e1a', fog: 0x0a0c12, fogD: 0.052,
        key: 0xd8c8a8, keyI: 1.15, rim: 0x3a5f8a,
        props: 'dumpster',
        trash: ['#4a463e', '#3a3630', '#565045'],
        neonSigns: [
            { x: -7.2, y: 4.35, c: 0xff3030, w: 3.2, h: 0.5, label: 'OPEN' },
            { x: 6.4, y: 4.55, c: 0x30d0ff, w: 2.4, h: 0.44, label: 'BAR' },
        ],
        crowd: '#1e2536', crowdLit: 0x6a7a9c,
        lampColor: 0xffe6b0, lamps: [-5.5, 5.5],
        midground: [
            { t: 'crate', x: -8.6, z: -3.4 },
            { t: 'barrel', x: -6.9, z: -3.9 },
            { t: 'barrel', x: -6.2, z: -3.3 },
            { t: 'crate', x: 8.8, z: -3.2 },
            { t: 'barrel', x: 7.4, z: -3.6 },
            { t: 'sign', x: 0.4, z: -4.0 },
        ],
    },
    {
        id: 'foundry', name: 'THE FOUNDRY',
        bed: 'viperFoundry',
        ground: '#33261e', groundLine: '#241a14', fog: 0x160b06, fogD: 0.045,
        // #6489 art pass: the warm key stays the foundry's identity, but at
        // keyI 1.35 with a warm rim it washed the whole pit sepia — fighters
        // and props shared one hue with the walls. Calmer key + cool steel rim
        // let the molten pool and lamps read as warm keys inside cool dark.
        key: 0xffb070, keyI: 1.0, rim: 0x4a86a8,
        props: 'girders',
        trash: ['#4c3426', '#5c3c28', '#3a2a1e'],
        neonSigns: [
            { x: 0, y: 4.55, c: 0xff7a20, w: 4.2, h: 0.55, label: 'MELT' },
            { x: -8, y: 4.35, c: 0xffb03c, w: 1.6, h: 0.4, label: '' },
        ],
        crowd: '#2d1c0e', crowdLit: 0xa85c30,
        lampColor: 0xff9040, lamps: [-6.5, 0, 6.5],
        midground: [
            { t: 'tank', x: -9.0, z: -3.8 },
            { t: 'drum', x: -7.4, z: -3.4 },
            { t: 'drum', x: -3.4, z: -3.2 },
            { t: 'tank', x: 9.2, z: -3.9 },
            { t: 'drum', x: 7.6, z: -3.5 },
            { t: 'sign', x: 3.6, z: -4.1 },
        ],
    },
    {
        id: 'subway', name: 'MIDTOWN, LAST TRAIN',
        bed: 'viperSubway',
        ground: '#26262e', groundLine: '#1b1b22', fog: 0x07070d, fogD: 0.05,
        key: 0xcfd8ff, keyI: 1.0, rim: 0x4a7ad8,
        props: 'tiles',
        trash: ['#3c3c48', '#484856', '#30303c'],
        neonSigns: [
            { x: -6.8, y: 4.35, c: 0xffd23e, w: 2.8, h: 0.46, label: 'EXIT' },
            { x: 5.6, y: 4.55, c: 0xb04aff, w: 2.6, h: 0.46, label: 'LINE 9' },
        ],
        crowd: '#1b1e2e', crowdLit: 0x7080b8,
        lampColor: 0xcfe0ff, lamps: [-4.5, 4.5],
        midground: [
            { t: 'booth', x: -9.2, z: -3.7 },
            { t: 'bench', x: -5.4, z: -3.4 },
            { t: 'sign', x: 0.0, z: -4.2 },
            { t: 'bench', x: 8.8, z: -3.3 },
            { t: 'drum', x: 6.4, z: -3.6 },
        ],
    },
    // #11853 — rung 4 (RIV): the last open sky before the drop. Containers
    // rust in the harbor fog; the water reads as cold rim against sodium key.
    {
        id: 'docks', name: 'THE DOCKS, LOW TIDE',
        bed: 'viperDocks',
        ground: '#28221a', groundLine: '#1a1610', fog: 0x0c1016, fogD: 0.058,
        key: 0xd0b890, keyI: 1.05, rim: 0x3a6a9a,
        props: 'containers',
        trash: ['#3c3428', '#4a3e2e', '#2e2820'],
        neonSigns: [
            { x: -6.8, y: 4.4, c: 0x30d0ff, w: 3.0, h: 0.5, label: 'DOCK 9' },
            { x: 6.6, y: 4.55, c: 0xffb03c, w: 2.6, h: 0.44, label: 'LOW TIDE' },
        ],
        crowd: '#1c2430', crowdLit: 0x6a86a8,
        lampColor: 0xffd9a0, lamps: [-6.5, 0, 6.5],
        midground: [
            { t: 'crate', x: -8.8, z: -3.3 },
            { t: 'barrel', x: -7.1, z: -3.7 },
            { t: 'crate', x: -6.3, z: -3.1 },
            { t: 'drum', x: 7.9, z: -3.5 },
            { t: 'crate', x: 8.7, z: -3.9 },
            { t: 'sign', x: 0.5, z: -4.1 },
        ],
    },
    // #11853 — rung 5 (KRAX, the boss): the game's namesake. THE PIT — oil
    // earth under a dense row of bare bulbs, chain-link closing the cage in,
    // the hungriest crowd closest to the floor. One red sign; the pit does
    // not do neon colors.
    {
        id: 'pit', name: 'THE PIT',
        bed: 'viperPit',
        ground: '#241c14', groundLine: '#171009', fog: 0x0a0704, fogD: 0.075,
        key: 0xe8c880, keyI: 0.9, rim: 0x5a6a8a,
        props: 'cage',
        trash: ['#3a2e20', '#2e2418', '#46382a'],
        neonSigns: [
            { x: 0, y: 4.6, c: 0xff3030, w: 3.8, h: 0.52, label: 'NO REFUNDS' },
        ],
        crowd: '#2a1c10', crowdLit: 0xc07030,
        lampColor: 0xffe0a0, lamps: [-8.5, -4.25, 0, 4.25, 8.5],
        midground: [
            { t: 'barrel', x: -9.2, z: -3.6 },
            { t: 'drum', x: 9.0, z: -3.4 },
            { t: 'sign', x: 0.2, z: -4.2 },
        ],
    },
]

// #11853 — the ladder's arena order: the climb descends from the street into
// the dark, every rung its own pit, the boss his own. A pure function of the
// rung — a rematch on the same rung keeps the same arena. Ids, not indices:
// the stage list may reorder; the climb may not. Five rungs, five pits.
export const LADDER_ARENAS = ['alley', 'subway', 'foundry', 'docks', 'pit']
