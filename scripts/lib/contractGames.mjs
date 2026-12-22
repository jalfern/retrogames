// contractGames.mjs — the contract-wired games and their driving patterns.
// ONE list, several readers: contractcheck proves the contract, juiceaudit
// (#1130) probes every action for feedback, nightly-bot plays them all. A game
// that leaves this list silently leaves every harness, so it lives here and
// nowhere else (AGENTS.md, "Adding a game": new games join contractcheck).

const GAMES = [
    { id: 'lunar-lander', path: '/lunar-lander' },
    { id: 'tempest', path: '/tempest' },
    { id: 'arkanoid', path: '/arkanoid' },
    { id: 'galaga', path: '/galaga' },
    { id: 'dig-dug', path: '/dig-dug' },
    { id: 'missile-battle', path: '/missile-battle' },
    { id: 'spy-hunter', path: '/spy-hunter' },
    { id: 'paperboy', path: '/paperboy' },
    { id: 'blob-battle', path: '/blob-battle' },
    { id: 'tetris', path: '/tetris' },
    { id: 'boulder-dash', path: '/boulder-dash' },
    { id: 'bubble-bobble', path: '/bubble-bobble' },
    { id: 'ice-climber', path: '/ice-climber' },
    { id: 'joust', path: '/joust' },
    { id: 'karateka', path: '/karateka' },
    { id: 'qbert', path: '/qbert' },
    { id: 'comet-drift', path: '/comet-drift' },
    { id: 'comet-drift-hd', path: '/comet-drift-hd' },
    { id: 'lemmings', path: '/lemmings' },
    { id: 'sonar', path: '/sonar' },
    { id: 'polarity', path: '/polarity' },
    { id: 'outpost', path: '/outpost' },
    { id: 'dogfight', path: '/dogfight' },
    { id: 'smash-tv', path: '/smash-tv' },
    { id: 'beezee', path: '/beezee' },
    { id: 'metroid', path: '/metroid' },
    { id: 'momentum', path: '/momentum' },
    { id: 'magic-carpet', path: '/magic-carpet' },
    { id: 'gauntlet', path: '/gauntlet' },
    { id: 'emberwood', path: '/emberwood' },
    { id: 'tidebell', path: '/tidebell' }, // #9864
    { id: 'garden-guard', path: '/garden-guard' },
    { id: 'homebody', path: '/homebody' },
    { id: 'frogger', path: '/frogger' },
    { id: 'asteroids', path: '/asteroids', syncPixel: true }, // #3586 — pixel proof wired (spec.draw)
    { id: 'donkeykong', path: '/donkeykong' }, // #1637 b27: whole-tick lift + WATCH seat
    { id: 'iron-ring', path: '/iron-ring' },
    { id: 'viper-pit', path: '/viper-pit' },
    { id: 'britannia', path: '/britannia' },
    { id: 'pick-rush', path: '/pick-rush' },
    { id: 'stomptown', path: '/stomptown' },
    { id: 'tidy-bot', path: '/tidy-bot' },
    { id: 'robot-lab', path: '/robot-lab' },
    { id: 'floor-boss', path: '/floor-boss' },
    { id: 'short-order-shout', path: '/short-order-shout' },
    { id: 'rally-co-driver', path: '/rally-co-driver' },
    { id: 'gravel-yard', path: '/gravel-yard' },
    { id: 'talk-me-down', path: '/talk-me-down' },
    { id: 'fire-crew', path: '/fire-crew' },
    { id: 'invaders', path: '/invaders' },
    { id: 'adventure', path: '/adventure' }, // POLISH #1568: join the spine — invisible to every shared harness before this
    { id: 'bomb-defuse', path: '/bomb-defuse' }, // #1800: the recorder's fifth title
    { id: 'contra', path: '/contra' }, // #2779: Jon's #1530 commission, S1 the jungle
    { id: 'double-dragon', path: '/double-dragon' }, // #2807: Jon's #2795 commission, S1 Walnuts Street
    { id: 'r-type', path: '/r-type' }, // #2808: Jon's #2795 second flagship, S1 Armament
    { id: 'pinball', path: '/pinball' }, // #3103: the shared table engine, rung 1
    { id: 'tidal-rush', path: '/tidal-rush' }, // #3104: jetski slalom, rung 1 (sunny bay)
    { id: 'grind-city', path: '/grind-city' }, // #3106: skate park, one park long lines
    { id: 'skyward', path: '/skyward' }, // #3105: flight school, rung 1
    { id: 'marble-rush', path: '/marble-rush' }, // #3107: sky-shelf marble roller, rung 1
    { id: 'skyhook-salvage', path: '/skyhook-salvage' }, // #6166: cargo airship over a storm sea, slice 1
    { id: 'pitfall', path: '/pitfall' }, // #4894: the jungle joins the spine with its escape endings
    { id: 'hexwardens', path: '/hexwardens' }, // #6167: turn-based hex tactics, slice 1 — the field, the squad, the CPU warband
    { id: 'prince-of-persia-ex', path: '/prince-of-persia-ex' }, // #7243: the massive-upgrade PoP fork, stage 1 — one night court
    { id: 'weakness-wheel', path: '/weakness-wheel' }, // #7414: the run-and-gun body, slice 1 — the scrapyard line
    { id: 'capsule-chain', path: '/capsule-chain' }, // #7418: the side-scrolling flight body, slice 2 — the amber reach + the escort-pod spring chain
    { id: 'whip-candle', path: '/whip-candle' }, // #7415: the Vigil hall, slice 1 — candle, heart, one bonewright
    { id: 'blue-blur', path: '/blue-blur' },
    { id: 'era-hop', path: '/era-hop' }, // #7422: the torus arena, slice 1 — one era, one hop
    { id: 'smiley-wall', path: '/smiley-wall' }, // #7420: the vector maze, slice 1 — rooms, one shot, Evil Otto
    { id: 'big-loop', path: '/big-loop' }, // #7421: THE RUSH, slice 1 — rail, loop, THE LONG
    { id: 'save-the-families', path: '/save-the-families' }, // #7419: twin-stick horde, slice 1 — one room, two verbs
    { id: 'lean-machine', path: '/lean-machine' }, // #7424: the lean-and-weave bike, slice 1 — the dusk ribbon
    { id: 'armor-optional', path: '/armor-optional' }, // #7417: the two-hit economy, slice 1 — the rampart, the torch, the spikers
    { id: 'crater-hop', path: '/crater-hop' }, // #7423: the Moon Patrol-style side-scroller, slice 1 — jeep, carvable craters, pods, disc
    { id: 'sandstorm-sortie', path: '/sandstorm-sortie' }, // #7428: the fuel-economy heli sim, slice 1 — fly, shoot, refuel (same seat, #1568)
    { id: 'toybox-gp', path: '/toybox-gp' }, // #7425: the kitchen-table circuit, slice 1 — one track, one rival
    { id: 'chain-reaction', path: '/chain-reaction' }, // #7426: the falling-pair puzzler, slice 1 — the first chain
    // #7427: the Archon-style duel — the world map, the snap, the dogfight
    // (slice 2: the dark side fields a bishop). `ends`: the ONLY game designed
    // to finish — possession (or annihilation) stops the ticks legitimately,
    // so contractcheck pins "survives 600 OR resolves to a named winner".
    { id: 'autobattle', path: '/autobattle', ends: true },
    { id: 'inklet', path: '/inklet' }, // #9714: the draw-to-life physics puzzler — finger draws ink, droplet obeys
    { id: 'four-halls', path: '/four-halls' }, // #9784: the first-person Gauntlet shell joins the spine — no __game meant no harness could ever step it
]
const TICKS = 600
// #527 item 1 — games whose loop banks live ticks (recordLiveTick). Only
// contractcheck looks at this; every other game's recorder is still fed by
// step(), so a full rollout is the remaining work on #527.
const LIVE = ['tetris', 'robot-lab']

const PATTERNS = {
    'save-the-families': (i) => {
        // circle the room while firing: the GLOOM's drift punishes standing
        // still, and the held cadence keeps bolts (and the kin-safe lines) busy
        const d = i % 8
        const dirs = [{ right: true }, { right: true, down: true }, { down: true }, { left: true, down: true },
            { left: true }, { left: true, up: true }, { up: true }, { right: true, up: true }]
        return { ...dirs[d], a: i % 11 < 2, aimRight: d % 2 === 0, aimUp: d % 4 === 1 }
    },
    'lunar-lander': (i) => ({ left: i % 71 < 16, right: false, up: i % 37 < 18 }),
    invaders: (i) => ({ left: i % 83 < 30, right: i % 83 >= 40 && i % 83 < 70, a: i % 7 < 3 }),
    tempest: (i) => ({ left: i % 53 < 12, right: i % 53 >= 20 && i % 53 < 34, a: i % 9 < 4 }),
    arkanoid: (i) => ({ left: i % 43 < 21, right: i % 43 >= 24 && i % 43 < 40, a: i % 29 < 3 }),
    galaga: (i) => ({ left: i % 47 < 18, right: i % 47 >= 23 && i % 47 < 40, a: i % 7 < 3, up: i % 97 < 2 }),
    'dig-dug': (i) => ({ left: i % 53 < 15, right: i % 53 >= 20 && i % 53 < 35, up: i % 61 < 12, down: i % 61 >= 30 && i % 61 < 42, a: i % 11 < 4 }),
    'missile-battle': (i) => ({ left: i % 31 < 14, right: i % 31 >= 16 && i % 31 < 28, up: i % 41 < 9, a: i % 13 < 2 }),
    'spy-hunter': (i) => ({ left: i % 37 < 15, right: i % 37 >= 19 && i % 37 < 31, a: i % 5 < 3, b: i % 23 < 2 }),
    paperboy: (i) => ({ left: i % 41 < 17, right: i % 41 >= 22 && i % 41 < 36, up: i % 3 === 0, down: i % 89 < 4, a: i % 17 < 2 }),
    tetris: (i) => ({ left: i % 43 < 18, right: i % 43 >= 22 && i % 43 < 38, down: i % 17 < 4, a: i % 11 < 2 }),
    'boulder-dash': (i) => ({ left: i % 53 < 14, right: i % 53 >= 18 && i % 53 < 32, up: i % 61 < 10, down: i % 61 >= 28 && i % 61 < 40, a: i % 7 < 3 }),
    'bubble-bobble': (i) => ({ left: i % 47 < 16, right: i % 47 >= 20 && i % 47 < 36, up: i % 59 < 8, down: i % 59 >= 30 && i % 59 < 38, a: i % 13 < 2 }),
    'ice-climber': (i) => ({ left: i % 41 < 15, right: i % 41 >= 19 && i % 41 < 33, up: i % 53 < 12, down: i % 53 >= 26 && i % 53 < 36, a: i % 9 < 3 }),
    joust: (i) => ({ left: i % 37 < 14, right: i % 37 >= 17 && i % 37 < 30, a: i % 5 < 2 }),
    karateka: (i) => ({ left: i % 43 < 10 && i % 89 !== 0, right: i % 43 >= 20 && i % 43 < 34, down: i % 29 < 5, a: i % 13 < 2, b: i % 23 < 1 }),
    // #7415: the Vigil hall — walk the hall, hold the whip through its full
    // charge (34-tick bursts so tiers 1–3 all get exercised), occasional hop.
    // Deaths respawn and the run keeps hashing, contra-style.
    'whip-candle': (i) => ({ left: i % 43 < 12 && i % 89 !== 0, right: i % 43 >= 20 && i % 43 < 34, down: i % 53 >= 30 && i % 53 < 38, a: i % 41 < 34, b: i % 211 === 0 }),
    // #7425: the kitchen-table circuit — throttle held, a gentle weave through
    // the corridor, one drift burst per five seconds. The car must keep moving:
    // the lap clock is the law, and a patterned driver that stalls proves
    // nothing about the drive.
    'toybox-gp': (i) => ({ up: true, left: i % 240 < 40, right: i % 240 >= 160 && i % 240 < 200, a: i % 300 === 0 }),
    'blue-blur': (i) => ({ right: i % 47 < 42, a: i % 59 < 4 }),
    // #7422: the torus — wander the eight ways and fire steadily. Deaths are
    // legal: the scatter + respawn keep ticks flowing and the hashes
    // deterministic, contra-style.
    'era-hop': (i) => ({ left: i % 53 < 14, right: i % 53 >= 20 && i % 53 < 34, up: i % 61 < 10, down: i % 61 >= 26 && i % 61 < 40, a: i % 9 < 3 }),
    // #7427: the duel — walk the world map in a compass cycle, then hop the
    // arena's eight knight offsets. No fire verb: the d-pad IS the game.
    'autobattle': (i) => {
        const d = i % 8
        const dirs = [{ right: true }, { right: true, down: true }, { down: true }, { left: true, down: true },
            { left: true }, { left: true, up: true }, { up: true }, { right: true, up: true }]
        return dirs[d]
    },
    // #7420: the vector maze — walk the rooms, keep the one shot flying.
    // Deaths respawn and the run keeps hashing, contra-style.
    'smiley-wall': (i) => ({ right: i % 47 < 22, left: i % 47 >= 26 && i % 47 < 34, up: i % 53 < 12, down: i % 53 >= 30 && i % 53 < 38, a: i % 23 < 3 }),
    // #7421: THE RUSH — the rider never stops moving (aimed fire commits at
    // launch, so a weaving rider is the dodge), firing most of the time.
    'big-loop': (i) => ({ a: i % 9 < 7, right: i % 151 < 45, left: i % 151 >= 100 && i % 151 < 145, up: i % 97 < 30, down: i % 97 >= 65 && i % 97 < 95 }),
    // #7424: the lean-and-weave bike — hold the throttle, lean with the road.
    'lean-machine': (i) => ({ up: i % 7 < 6, right: i % 89 < 30, left: i % 89 >= 45 && i % 89 < 65, a: i % 131 < 3 }),
    // #7417: the rampart — walk east, leap the spikers and the pit lips,
    // throw the arcing torch on its own cadence. Deaths respawn and the run
    // keeps hashing, contra-style.
    'armor-optional': (i) => ({ right: i % 47 < 40, left: i % 47 >= 42 && i % 47 < 45, up: i % 61 < 8, b: i % 29 < 2 }),
    // #7423: the side-scroller — hold the throttle, hop the rims on a cadence,
    // keep the cannon dry between bursts. Deaths respawn and the run keeps
    // hashing, contra-style.
    'crater-hop': (i) => ({ right: i % 53 < 46, a: i % 61 < 4, b: i % 17 < 3 }),
    // #7426: the jelly well — slide, turn, soft-drop; the pairs keep falling
    // and the pops keep chaining whether the bot means to or not.
    'chain-reaction': (i) => ({ left: i % 47 < 16, right: i % 47 >= 20 && i % 47 < 36, up: i % 61 < 8, down: i % 29 >= 22, a: i % 13 < 2 }),
    // #7428: the basin — the measured route: diagonal in, north leg, coast to
    // a stop ON the DEPOT F1 pad (settles 9.8 px from the center, radius 38),
    // then hover and fire the rack. The tank is finite, so the pattern sips:
    // fuel caps at 100 and the run never ends — 600 ticks of live hashes.
    'sandstorm-sortie': (i) => (i < 100 ? { up: true, left: true } : i < 305 ? { up: true } : i < 360 ? {} : { a: i % 17 < 6 }),
    qbert: (i) => ({ left: i % 43 < 18 && i % 89 < 50, right: i % 43 >= 20 && i % 43 < 38, up: i % 29 < 14, down: i % 29 >= 15 && i % 29 < 28, a: i % 31 < 2 }),
    'comet-drift': (i) => ({ left: i % 43 < 15, right: i % 43 >= 21 && i % 43 < 34, up: i % 59 !== 0, a: i % 11 < 4 }),
    'comet-drift-hd': (i) => ({ left: i % 43 < 15, right: i % 43 >= 21 && i % 43 < 34, up: i % 59 !== 0, a: i % 11 < 4 }),
    lemmings: (i) => ({ pointer: { x: (i % 50) / 50, y: (i % 37) / 37, down: i % 97 === 0 }, b: i % 61 === 0 }),
    sonar: (i) => ({ left: i % 47 < 14, right: i % 47 >= 18 && i % 47 < 32, up: i % 53 < 10, down: i % 53 >= 28 && i % 53 < 40, a: i % 9 < 2 }),
    polarity: (i) => ({ left: i % 43 < 15, right: i % 43 >= 19 && i % 43 < 34, up: i % 59 < 8, down: i % 59 >= 30 && i % 59 < 38, a: i % 7 < 3, b: i % 23 < 2 }),
    outpost: (i) => ({ left: i % 41 < 16, right: i % 41 >= 20 && i % 41 < 36, up: i % 61 < 10, down: i % 61 >= 26 && i % 61 < 38, a: i % 11 < 3, b: i % 31 < 2 }),
    'dogfight': (i) => ({ left: i % 37 < 14, right: i % 37 >= 17 && i % 37 < 30, up: i % 41 < 12, down: i % 41 >= 20 && i % 41 < 30, a: i % 5 < 2, b: i % 53 < 20 }),
    'smash-tv': (i) => ({ left: i % 41 < 16, right: i % 41 >= 20 && i % 41 < 36, up: i % 53 < 12, down: i % 53 >= 26 && i % 53 < 38, a: i % 9 < 3, b: i % 29 < 2 }),
    beezee: (i) => ({ left: i % 47 < 16, right: i % 47 >= 20 && i % 47 < 34, up: i % 53 < 12, down: i % 53 >= 28 && i % 53 < 38, a: i % 7 < 4, b: i % 61 < 20 }),
    metroid: (i) => ({ left: i % 43 < 15, right: i % 43 >= 19 && i % 43 < 34, down: i % 67 < 6, a: i % 11 < 3, b: i % 17 < 2 }),
    momentum: (i) => ({ left: i % 97 < 6, right: i % 97 >= 10, up: i % 17 < 4, a: i % 19 < 5 }),
    'magic-carpet': (i) => ({ left: i % 41 < 14, right: i % 41 >= 18 && i % 41 < 32, up: i % 53 < 12, down: i % 53 >= 26 && i % 53 < 38, a: i % 13 < 2, b: i % 29 < 2 }),
    gauntlet: (i) => ({ left: i % 47 < 16, right: i % 47 >= 20 && i % 47 < 36, up: i % 59 < 12, down: i % 59 >= 30 && i % 59 < 42, a: i % 9 < 2, b: i % 23 < 2 }),
    tidebell: (i) => ({ left: i % 47 < 14, right: i % 47 >= 20 && i % 47 < 36, up: i % 59 < 16, down: i % 59 >= 28 && i % 59 < 40, a: i % 13 < 3, b: i % 190 < 2 }),
    emberwood: (i) => ({ left: i % 43 < 16, right: i % 43 >= 20 && i % 43 < 34, up: i % 53 < 12, down: i % 53 >= 26 && i % 53 < 36, a: i % 11 < 4, b: i % 29 < 2 }),
    'blob-battle': (i) => ({ left: i % 43 < 15, right: i % 43 >= 20 && i % 43 < 34, down: i % 17 < 4, a: i % 11 < 2, b: i % 23 === 0 }),
    homebody: (i) => ({ left: i % 53 < 12, right: i % 53 >= 20 && i % 53 < 30, up: i % 61 < 8, down: i % 61 >= 26 && i % 61 < 34, a: i % 17 === 0, b: i % 97 === 0, pointer: { x: 0.35 + 0.3 * Math.sin(i / 47), y: 0.45 + 0.25 * Math.cos(i / 41), down: i % 43 === 0 } }),
    frogger: (i) => (i % 13 === 0 ? { up: true } : i % 19 === 0 ? { right: true } : i % 23 === 0 ? { left: true } : i % 31 === 0 ? { a: true } : {}),
    asteroids: (i) => ({ left: i % 37 < 8, right: i % 37 >= 14 && i % 37 < 22, up: i % 53 < 12, a: i % 11 < 3 }),
    // b27: a reckless pattern would just die on barrels and re-spawn; alternate
    // the girders and reach the ladders instead. The up/down windows are long
    // enough to actually mount and ride a ladder, and the a-taps arc (a landing
    // on a barrel is a death in this game — determinism only needs repeatability).
    donkeykong: (i) => ({ left: i % 47 < 16, right: i % 47 >= 20 && i % 47 < 38, up: i % 67 < 14, down: i % 67 >= 30 && i % 67 < 40, a: i % 13 < 2 }),
    'garden-guard': (i) => ({ left: i % 13 < 3, right: i % 17 >= 8 && i % 17 < 11, up: i % 29 < 2, down: i % 23 >= 6 && i % 23 < 8, a: i % 7 < 2, b: i % 31 < 1, pointer: { x: 0.55 + 0.32 * Math.sin(i / 40), y: 0.55 + 0.3 * Math.cos(i / 37), down: i % 53 === 0 } }),
    'iron-ring': (i) => ({ left: i % 61 >= 44, right: i % 61 < 22, up: i % 89 < 2, down: i % 61 >= 22 && i % 61 < 44, a: i % 13 < 2, b: i % 29 < 2 }),
    'viper-pit': (i) => ({ left: i % 61 >= 44, right: i % 61 < 22, up: i % 89 < 2, down: i % 61 >= 22 && i % 61 < 44, a: i % 13 < 2, b: i % 29 < 2 }),
    britannia: (i) => ({ left: i % 53 >= 42, right: i % 53 < 15, up: i % 61 >= 50, down: i % 61 < 12, a: i % 47 < 2, b: i % 97 === 0 }),
    'pick-rush': (i) => ({ left: i % 43 < 17, right: i % 43 >= 21 && i % 43 < 38, down: i % 67 < 6, a: i % 149 === 0 && i < 200, b: false }),
    'tidy-bot': (i) => ({ left: i % 47 < 16, right: i % 47 >= 22 && i % 47 < 38, up: i % 61 < 8, down: i % 61 >= 26 && i % 61 < 40, a: i % 151 === 0 && i < 200, b: false }),
    'robot-lab': (i) => ({ left: i % 71 < 22, right: i % 71 >= 28 && i % 71 < 50, up: i % 53 < 14, down: i % 53 >= 20 && i % 53 < 34, a: i % 19 < 3, b: i % 37 < 2 }),
    'floor-boss': (i) => ({ left: i % 61 < 14, right: i % 61 >= 24 && i % 61 < 44, up: i % 47 < 9, down: i % 47 >= 16 && i % 47 < 26, a: i % 23 < 2, b: i % 41 < 2 }),
    'short-order-shout': (i) => ({ left: i % 53 < 12, right: i % 53 >= 20 && i % 53 < 34, up: i % 43 < 10, down: i % 43 >= 18 && i % 43 < 28, a: i % 19 < 2, b: i % 37 < 2 }),
    'rally-co-driver': (i) => ({ left: i % 120 < 14, right: i % 120 >= 28 && i % 120 < 42, up: true, down: false, a: i % 241 === 0, b: false }),
    'gravel-yard': (i) => ({ left: i % 53 < 12, right: i % 53 >= 20 && i % 53 < 34, up: i % 43 < 10, down: i % 43 >= 18 && i % 43 < 28, a: i % 19 < 2, b: i % 37 < 2 }),
    // #1362: every wrong verb is a strike and three strikes end the bomb, so an
    // a-spam pattern died at tick 461 and the run never reached the 600-tick
    // determinism sample. Like pick-rush/tidy-bot, guard the presses: exactly two
    // A taps per run — at ticks where NO direction is held (the defuser acts on
    // one verb per tick, directions first), so the cut/press/SET verb actually
    // fires: the first tap sparks (strike + 3 s module lock), the second lands
    // inside that lock and exercises the refusal. ≤2 strikes keep it alive to 600.
    'talk-me-down': (i) => ({ left: i % 47 < 11, right: i % 47 >= 18 && i % 47 < 30, up: i % 31 < 7, down: i % 31 >= 12 && i % 31 < 20, a: i === 411 || i === 454, b: i % 53 < 2 }),
    'fire-crew': (i) => ({ left: i % 53 < 14, right: i % 53 >= 20 && i % 53 < 36, up: i % 43 < 10, down: i % 43 >= 16 && i % 43 < 28, a: i % 7 < 4, b: i % 97 < 3 }),
    // #1568: Adventure's pad verb is DROP (a). Safe to press: a no-op while empty-handed,
    // and a placed item is always re-pickable (bridge law #1551), so a spammed drop can
    // never strand the run. Same seed + same script replays bit-identical (seeded rand).
    adventure: (i) => ({ left: i % 47 < 15, right: i % 47 >= 20 && i % 47 < 34, up: i % 53 < 12, down: i % 53 >= 28 && i % 53 < 38, a: i % 97 < 2 }),
    // #1800: blind pad, alive to 600 by construction — both keys latch every
    // 16 ticks (SYNC clears), the arm walks colors every 5 so a matching snip
    // lands inside the ≥48-tick window, B is pinned so a VENT holder never
    // surges. Wrong-wire nicks cost only 120 frames (engine law: mistakes
    // eat time, strikes only for broken windows) and whiffed VENT seats are
    // duds — worst-case costs stay far under bomb 0's 3600-frame fuse.
    'bomb-defuse': (i) => ({ up: i % 5 === 0, down: false, left: false, right: false, a: i % 16 === 0, b: true }),
    // #2779: run-and-gun. Death is legal here (respawn keeps ticks flowing and
    // the hashes deterministic); the pattern fires steadily, jumps every so
    // often, and sweeps the aim so 8-way firing gets sampled.
    'double-dragon': (i) => ({ left: i % 53 < 14, right: i % 53 >= 20 && i % 53 < 38, up: i % 61 < 8, down: i % 61 >= 26 && i % 61 < 40, a: i % 97 < 2, b: i % 7 < 2 }),
    // #3103: blind pad — plunges early (down 5..28), flips on a 40-step cycle, an
    // occasional nudge. Death (drain) is legal: balls reset and hashes stay deterministic.
    'pinball': (i) => ({ left: i % 40 < 12, right: i % 40 >= 20 && i % 40 < 32, down: i >= 5 && i < 28, b: i % 199 < 2 }),
    'tidal-rush': (i) => ({ up: i % 200 < 160, left: i % 200 >= 120 && i % 200 < 160, right: i % 200 >= 40 && i % 200 < 80, a: i % 311 < 3, b: i % 155 < 6 }),
    // #3106: carving S-lines, periodic ollies (a) and pumps (b). Bails are
    // legal: the tumble respawns and hashes stay deterministic.
    'grind-city': (i) => ({ left: i % 240 < 50, right: i % 240 >= 120 && i % 240 < 170, a: i % 150 < 4, b: i % 90 < 40 }),
    // #3105: analog sway on both axes, long GO presses (thrust / marker starts),
    // rare DROP taps. Crashes are legal: the ground crew ferries you back and
    // hashes stay deterministic.
    'skyward': (i) => ({ x: Math.sin(i * 0.05) * 0.65, y: Math.sin(i * 0.031) * 0.5 - 0.15, a: i % 97 < 5, b: i % 211 === 0 }),
    'marble-rush': (i) => ({ up: i % 180 < 130, left: i % 97 < 22, right: i % 97 >= 30 && i % 97 < 55, down: i % 149 >= 90 && i % 149 < 100, x: Math.sin(i * 0.04) * 0.5 }),
    // #6166: the airship — gentle analog yaw and a slow altitude hunt so the
    // survey loop gets flown and the hull occasionally bites (splashdowns are
    // legal; the run keeps ticking and hashes stay deterministic).
    'skyhook-salvage': (i) => ({ x: Math.sin(i * 0.037) * 0.7, y: Math.sin(i * 0.021) * 0.6, up: i % 151 < 40, down: i % 151 >= 110 && i % 151 < 140 }),
    contra: (i) => ({ left: i % 89 < 18, right: i % 89 >= 24 && i % 89 < 70, up: i % 53 < 8, down: i % 53 >= 30 && i % 53 < 38, a: i % 17 < 2, b: i % 5 < 3 }),
    // #2808: the pod-shooter — steady stream, sideways sway to sample the
    // lane war, occasional thrusts (death by edge is legal; respawn keeps
    // ticks flowing and hashes deterministic, contra-style).
    'r-type': (i) => ({ right: i % 89 < 30, left: i % 89 >= 60 && i % 89 < 72, up: i % 61 < 12, down: i % 61 >= 30 && i % 61 < 42, a: i % 5 < 4, b: i % 97 === 0 }),
    // #4894: the jungle — wander right with hops, and periodically climb the
    // screen-0 exit ladder partway; a full escape (done) is pitfallcheck's job,
    // the smoke pattern just keeps ticks, screens and hashes flowing honestly.
    'pitfall': (i) => ({ right: i % 240 < 40, left: i % 240 >= 48 && i % 240 < 56, up: i % 240 >= 64 && i % 240 < 128, down: i % 240 >= 128 && i % 240 < 136, a: i % 24 < 3 }),
    stomptown: (i) => ({ left: i % 53 < 14, right: i % 53 >= 20 && i % 53 < 38, up: i % 67 < 16, down: i % 67 >= 34 && i % 48 < 20, a: i % 7 < 2, b: i % 13 < 2 }),
    // #6167: turn-based tactics — the cursor walks the field, A confirms
    // (select → move → strike → wait), B cancels then ends the turn. Every
    // verb fires on its own cadence; a dead end is legal (the run keeps
    // ticking to the win/loss banner) and hashes stay deterministic.
    hexwardens: (i) => ({ left: i % 11 < 2, right: i % 11 >= 7 && i % 11 < 9, up: i % 13 < 2, down: i % 13 >= 9 && i % 13 < 11, a: i % 17 < 2, b: i % 29 < 2 }),
    // #7243 stage 1: run right, hop the cadences, climb when a ledge is caught
    // (up while hanging). Deaths and restarts are legal — the run keeps ticking.
    'prince-of-persia-ex': (i) => ({ right: i % 67 < 48, a: i % 53 < 3, up: i % 71 < 6, down: i % 89 < 3 }),
    // #7414 slice 1: run the line right, hop on a cadence, fire the cannon,
    // and press down often enough to catch a slide. Pit deaths and restarts
    // are legal — the run keeps ticking and the hashes stay deterministic.
    'weakness-wheel': (i) => ({ right: i % 47 < 40, down: i % 61 < 6, a: i % 29 < 3, b: i % 17 < 4 }),
    // #7418 slice 1: ride the right edge, stream the guns, sway the altitude
    // and tap the speed bar now and then. Deaths are legal — the respawn
    // keeps ticks flowing and the hashes stay deterministic.
    'capsule-chain': (i) => ({ right: true, up: i % 61 < 10, down: i % 61 >= 30 && i % 61 < 38, a: i % 5 < 4, b: i % 199 < 2 }),
    // gentle air: mostly banked circles with periodic GO — free flight never
    // needs input; crashes are legal and respawn keeps ticks flowing.
    // #9714 INKLET: the finger doodles (long drags commit strokes, overspend
    // refusals are legal), GO releases the droplet now and then, UNDO lifts
    // strokes. Pit deaths and re-inks are legal — the run keeps ticking.
    inklet: (i) => ({
        pointer: { x: 0.42 + 0.26 * Math.sin(i / 37), y: 0.46 + 0.22 * Math.cos(i / 29), down: i % 89 < 34 },
        a: i % 151 === 0, b: i % 199 === 0,
    }),
    // #9784: the four halls — wander the maze in compass bursts, sword out
    // front on a steady cadence so what stands ahead meets the blade. Deaths
    // respawn (lives carry over) and the run keeps hashing, contra-style.
    'four-halls': (i) => ({ left: i % 53 < 14, right: i % 53 >= 20 && i % 53 < 34, up: i % 61 < 10, down: i % 61 >= 26 && i % 61 < 40, a: i % 9 < 3 }),
}
const scriptFor = (id) => Array.from({ length: TICKS }, (_, i) => PATTERNS[id](i))

export { GAMES, TICKS, PATTERNS, scriptFor, LIVE }
