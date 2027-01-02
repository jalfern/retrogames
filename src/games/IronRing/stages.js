// IRON RING stages (#1095) — lively backdrops, designed from the SFII arcade
// idiom: a fighting floor, a standing crowd that moves, flags, neon, flood
// lamps. Six ports of call, each with its own palette — #11731 gap 4 grew the
// set from three to six so the ladder can give every rung a home stage.

export const STAGES = [
    {
        id: 'docklands', name: 'NEON DOCKLANDS',
        bed: 'ironringDocklands',
        ground: '#6b5a3e', groundLine: '#57482f', wall: '#33273f', style: 'concrete',
        crowdColors: ['#c84a4a', '#4a7ac8', '#c8a44a', '#5aa664', '#9a5ab0', '#d0d0d8'],
        banner: '#b83a2e', accent: 0xffb03c,
        neon: [
            { x: -6.5, y: 8.2, c: 0xff3c6a, w: 3.4, h: 0.5 },
            { x: 5.8, y: 9.1, c: 0x3cd6ff, w: 2.6, h: 0.42 },
            { x: 8.4, y: 7.4, c: 0xffd23e, w: 1.4, h: 1.4 },
            { x: -9.2, y: 6.6, c: 0x7aff9e, w: 1.8, h: 0.4 },
        ],
        midground: [
            { t: 'crane', x: -9.5, z: -11.6, s: 1.25, c: 0x2b3040, beacon: 0xff3c6a },
            { t: 'box', x: -6.4, y: 0.7, z: -11.7, w: 2.5, h: 1.4, d: 1.4, c: 0x7a3b2a },
            { t: 'box', x: -6.5, y: 1.95, z: -11.7, w: 2.0, h: 1.05, d: 1.2, c: 0x2f5a6a },
            { t: 'box', x: 8.6, y: 0.6, z: -11.8, w: 2.6, h: 1.2, d: 1.4, c: 0x6a5a2a },
            { t: 'box', x: 8.3, y: 1.6, z: -11.8, w: 1.8, h: 0.9, d: 1.1, c: 0x4a5a3a },
            { t: 'box', x: 0.6, y: 0.42, z: -11.9, w: 1.5, h: 0.84, d: 1.2, c: 0x3a3f4a },
        ],
    },
    {
        id: 'dojo', name: 'IRON DOJO',
        bed: 'ironringDojo',
        ground: '#7a5a36', groundLine: '#66482a', wall: '#3a2531', style: 'wood',
        crowdColors: ['#d8d8e0', '#b0b0c0', '#c8c0a8', '#a0a8b8', '#c0b090', '#909098'],
        banner: '#8a2430', accent: 0xd83a2f,
        neon: [
            { x: 0, y: 9.4, c: 0xff5a3c, w: 4.4, h: 0.5 },
            { x: -7.6, y: 8, c: 0xffb03c, w: 1.6, h: 0.4 },
            { x: 7.6, y: 8, c: 0xffb03c, w: 1.6, h: 0.4 },
        ],
        midground: [
            // #10268: the moon used to sit dead-center (x 0) right behind the HUD
            // timer plate — its cream edge bled around the plate and put the
            // most-read element in the frame inside a halo. Fighting-game HUD
            // convention keeps the timer column clean, so the moon rides the left
            // sky instead (the torii keeps the center line); same height, same
            // size, same emissive — composition only.
            { t: 'disc', x: -4.8, y: 8.3, z: -12.9, r: 2.2, c: 0xf2e6c8, e: 0.32 },
            { t: 'torii', x: 0, z: -12.4, s: 1.55, c: 0x7a2a2a },
            { t: 'lantern', x: -5.6, y: 5.7, z: -12.2, r: 0.5, c: 0xffb04a, e: 1.6 },
            { t: 'lantern', x: 5.6, y: 5.7, z: -12.2, r: 0.5, c: 0xffb04a, e: 1.6 },
            { t: 'box', x: -2.5, y: 9.7, z: -12.6, w: 10, h: 0.3, d: 0.4, c: 0x4a2a1a },
            { t: 'box', x: 3, y: 9.0, z: -12.6, w: 6.5, h: 0.25, d: 0.35, c: 0x5a3320 },
        ],
    },
    {
        id: 'skybridge', name: 'SKYBRIDGE AT DUSK',
        bed: 'ironringSkybridge',
        ground: '#3e4a5c', groundLine: '#313c4c', wall: '#1e2c45', style: 'steel',
        crowdColors: ['#5a7ac8', '#7a5ab0', '#4a9ab0', '#8a6ac0', '#3a6a9a', '#a090d0'],
        banner: '#3c5aff', accent: 0x7aa0ff,
        neon: [
            { x: -8.4, y: 8.6, c: 0x3cd6ff, w: 2.2, h: 0.44 },
            { x: 6.4, y: 9.3, c: 0xff3c6a, w: 3.2, h: 0.5 },
            { x: -3.2, y: 7.2, c: 0xffd23e, w: 1.2, h: 0.36 },
            { x: 9, y: 7, c: 0x7aff9e, w: 1.2, h: 1.2 },
        ],
        midground: [
            { t: 'skyline', z: -13.6, base: 0, c: 0x1a2438, window: 0xffd27a, beacon: 0xff4a5a, n: 9, seed: 7 },
            { t: 'girder', x: -7.5, y: 3.2, z: -12.7, w: 6.5, h: 1.0, c: 0x3a4a6a },
            { t: 'girder', x: 7.5, y: 2.6, z: -12.7, w: 5.2, h: 0.8, c: 0x3a4a6a },
            { t: 'box', x: 0, y: 0.9, z: -13.3, w: 23, h: 0.25, d: 0.6, c: 0x2a3448 },
        ],
    },
    {
        // #11731 gap 4: the foundry — charcoal dark, molten orange. The glow
        // disc rides the right sky (HUD timer column stays clean, #10268
        // lesson) and the ingot by the mold is the one emissive box on the
        // floor: the stage's whole palette in one prop.
        id: 'foundry', name: 'SLAG FOUNDRY',
        bed: 'ironringFoundry',
        ground: '#453830', groundLine: '#352a24', wall: '#241a18', style: 'steel',
        crowdColors: ['#c87a4a', '#8a6a5a', '#c8a44a', '#6a5a52', '#d08a3c', '#9a8a80'],
        banner: '#c85a1e', accent: 0xff7a2e,
        neon: [
            { x: -7.2, y: 8.6, c: 0xff7a2e, w: 3.0, h: 0.5 },
            { x: 6.8, y: 9.0, c: 0xffc23e, w: 2.4, h: 0.44 },
            { x: 9.0, y: 7.2, c: 0xff4a3c, w: 1.3, h: 1.3 },
            { x: -9.4, y: 6.8, c: 0xffa03c, w: 1.6, h: 0.4 },
        ],
        midground: [
            { t: 'disc', x: 5.6, y: 7.9, z: -13.1, r: 2.5, c: 0xff6a2a, e: 0.85 },
            { t: 'girder', x: 0.4, y: 8.9, z: -12.9, w: 9.0, h: 0.8, c: 0x3a2e28 },
            { t: 'girder', x: -6.8, y: 5.6, z: -12.7, w: 7.5, h: 1.1, c: 0x4a3a30 },
            { t: 'girder', x: 7.2, y: 4.2, z: -12.7, w: 5.6, h: 0.9, c: 0x4a3a30 },
            { t: 'box', x: -8.8, y: 0.75, z: -11.8, w: 2.8, h: 1.5, d: 1.5, c: 0x5a4a3a },
            { t: 'box', x: -5.9, y: 0.5, z: -11.7, w: 1.8, h: 1.0, d: 1.2, c: 0x3a3230 },
            { t: 'box', x: 8.4, y: 0.55, z: -11.8, w: 2.2, h: 1.1, d: 1.3, c: 0xff5a1e, e: 1.1 },
        ],
    },
    {
        // #11731 gap 4: the night market — deep teal dark, gold and red paper
        // lanterns strung at staggered heights over stall counters. The
        // lanterns pulse (buildMidground anim), so the crowd line reads warm.
        id: 'bazaar', name: 'LANTERN BAZAAR',
        bed: 'ironringBazaar',
        ground: '#5c4632', groundLine: '#4a3828', wall: '#16303a', style: 'wood',
        crowdColors: ['#d0a04a', '#c85a4a', '#4aa0c8', '#6ab06a', '#d0d0c0', '#b06ac0'],
        banner: '#c83a4a', accent: 0xffc23e,
        neon: [
            { x: 1.8, y: 9.2, c: 0xffc23e, w: 3.6, h: 0.46 },
            { x: -8.0, y: 8.2, c: 0xff5a4a, w: 2.2, h: 0.42 },
            { x: 8.2, y: 7.6, c: 0x4ad6c8, w: 1.8, h: 0.4 },
        ],
        midground: [
            { t: 'lantern', x: -7.4, y: 6.4, z: -12.1, r: 0.42, c: 0xffb04a, e: 1.7 },
            { t: 'lantern', x: -3.8, y: 7.2, z: -12.2, r: 0.5, c: 0xff5a4a, e: 1.6 },
            { t: 'lantern', x: 0.2, y: 6.8, z: -12.1, r: 0.44, c: 0xffc23e, e: 1.7 },
            { t: 'lantern', x: 4.2, y: 7.4, z: -12.2, r: 0.5, c: 0xff5a4a, e: 1.6 },
            { t: 'lantern', x: 7.8, y: 6.2, z: -12.1, r: 0.42, c: 0x4ad6c8, e: 1.5 },
            { t: 'box', x: -6.2, y: 0.8, z: -11.9, w: 3.4, h: 1.6, d: 1.3, c: 0x6a4a2e },
            { t: 'box', x: 6.4, y: 0.7, z: -11.9, w: 3.0, h: 1.4, d: 1.3, c: 0x5a3a26 },
            { t: 'box', x: 0.4, y: 0.45, z: -12.0, w: 2.0, h: 0.9, d: 1.1, c: 0x7a5a36 },
        ],
    },
    {
        // #11731 gap 4: the transit depot — blue-grey dark, a parked car with
        // a lit window band under catenary girders, one cool platform lamp.
        // Signal red on the right keeps the neon column honest.
        id: 'depot', name: 'TRANSIT DEPOT',
        bed: 'ironringDepot',
        ground: '#3c444e', groundLine: '#2e3640', wall: '#14202e', style: 'concrete',
        crowdColors: ['#5a8ac8', '#8a9ab0', '#4ab08a', '#c8c8d0', '#6a6ab0', '#a0b8c8'],
        banner: '#2e6ad0', accent: 0x4ad6ff,
        neon: [
            { x: -6.6, y: 9.0, c: 0x4ad6ff, w: 3.2, h: 0.5 },
            { x: 7.4, y: 8.4, c: 0x7aff9e, w: 2.2, h: 0.42 },
            { x: 9.2, y: 6.9, c: 0xff4a5a, w: 1.2, h: 1.2 },
        ],
        midground: [
            { t: 'girder', x: -5.5, y: 6.8, z: -12.7, w: 8.0, h: 0.9, c: 0x3a4654 },
            { t: 'girder', x: 6.5, y: 7.6, z: -12.7, w: 6.0, h: 0.8, c: 0x3a4654 },
            { t: 'box', x: 0, y: 1.0, z: -12.4, w: 16, h: 1.7, d: 1.0, c: 0x2e3a4a },
            { t: 'box', x: 0, y: 1.3, z: -12.25, w: 14.5, h: 0.5, d: 0.2, c: 0xffe8a0, e: 0.9 },
            { t: 'box', x: -8.9, y: 0.5, z: -11.7, w: 1.8, h: 1.0, d: 1.2, c: 0x3a424e },
            { t: 'box', x: 8.8, y: 0.6, z: -11.8, w: 1.6, h: 1.2, d: 1.2, c: 0x4a5664 },
            { t: 'lantern', x: -8.6, y: 5.4, z: -12.0, r: 0.4, c: 0xcfe8ff, e: 1.4 },
        ],
    },
]
