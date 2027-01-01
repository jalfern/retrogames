// PAPERBOY — the routes. Three hand-scripted stages; every house, crate, dog
// and cross-cart is named at an exact forward distance. Nothing here is
// generated at play time, so `papercheck` can audit the whole series offline:
// a window that a cross-cart sweep would occupy, an unreachable door, or a
// crate parked inside a delivery lane is a BUILD FAILURE, caught here.
//
//   houses:    one char per delivery slot — L/R = which side's door, ' ' = none.
//              slots sit at houseBase + i*houseStep.
//   wants:     one char per slot, index-aligned with `houses` — 'w' = this
//              house WANTS a paper (a yard sign says so); delivering to it
//              converts it to a subscriber, and subscribers throw money you
//              catch by riding over it. '.' = no sign, delivery as usual.
//   crates:    {s, x, w} — wrecked furniture on the road (w defaults to CFG.crateW)
//   dogs:      {s, side} — lunge across the road when your s enters range
//   riders:    {s, side} — #12827 gap 1: a kid on a skateboard rolls off the
//              kerb when your s comes within CFG.riderLead, sweeps across at
//              riderSpd and is gone past the far kerb. Dodge-only.
//   tires:     {s, x} — #12827 hazard roster: a loose tire rolling TOWARD the
//              boy down his own lane — the one hazard that attacks ALONG the
//              street instead of across it. It spawns ahead of its anchor,
//              commits when your s nears, and rolls back down the road; steer
//              out of its lane and it passes harmlessly.
//   mowers:    {s, x0, x1} — #12827 family four: a lawn mower anchoring a
//              lateral band [x0, x1] on its street. No trigger, no commit —
//              the machine mows whether or not the boy is there, ping-ponging
//              across the band at mowerSpd. Pure timeline.
//   cars:      {s, x} — #12827 family five: an oncoming CAR, the fastest thing
//              on the roster. The s-trigger commits the drive autoLead px
//              BEFORE the anchor (the horn — first stage); it spawns autoAhead
//              px past the anchor and comes back down the street at autoSpd
//              (the second, louder horn is the close-range tell). Dodge-only:
//              the car never turns toward the kerb, and the kerb is the one
//              place a car can't be.
//   drunks:    {s, from} — #12827 family six: a DRUNKARD on his kerb. The
//              s-trigger commits him drunkLead px BEFORE the anchor (the tell
//              — a slurred mumble); from then he stagger-walks across the
//              street — walk drunkWalk ticks at drunkSpd, stop drunkPause,
//              repeat — until he is past the far kerb and gone. from is the
//              kerb side he starts on (+1 right, -1 left). Dodge-only.
//   crossings: {s, P, ph, from} — a cart enters the road every P ticks (phase
//              ph, measured in ticks; at mid pedal that is a house length)
//              from side ±1, sweeping across.
//   bundles:   {s, side} — the route's paper resupply (#12763): the original's
//              mid-route bundles, stacks of papers standing on the public walk
//              (sim puts them at side * CFG.bundleX) between doorways. Ride
//              over one and the stack resets to full. Every s is audited clear
//              of houses, dogs, carts and crates by papercheck's BUNDLES row.

// The original's opening rule (#12774): the route begins with a choice of
// street — Easy Street pays face value, Middle Road doubles and Hard Way
// triples EVERY point value (the 1989 manual: "the latter two options double
// or triple all point values"). The choice is a run-level constant picked
// before tick 0 — sim.js's `pay()` is the single place it touches money.
export const STREETS = [
    { name: 'EASY STREET', short: 'EASY', mult: 1, blurb: 'EVERY PAPER AT FACE VALUE' },
    { name: 'MIDDLE ROAD', short: 'MIDDLE', mult: 2, blurb: 'EVERY POINT DOUBLED' },
    { name: 'HARD WAY', short: 'HARD', mult: 3, blurb: 'EVERY POINT TRIPLED' },
]

export const STAGES = [
    {
        name: 'MAPLE STREET', theme: 'day', len: 5200,
        houseBase: 260, houseStep: 200,
        houses: 'LRRLRLLRLRLLRRLRLLRRLRL',
        wants: 'ww.ww..ww.ww.ww..ww.ww.',
        crates: [
            { s: 900, x: 0, w: 16 }, { s: 1750, x: 22 }, { s: 2600, x: -24 },
            { s: 3500, x: 6 }, { s: 4400, x: -14 },
        ],
        dogs: [{ s0: 1250, side: 1 }, { s0: 2200, side: 1 }, { s0: 2950, side: -1 }],
        riders: [{ s: 2540, side: -1 }], // #12827 gap 1: one skateboarder per street
        // #12827 family four: MAPLE's mower owns the left two-thirds — the
        // right lane (x >= 24, past the deck's reach) stays dry. Anchor clears
        // houses 3660/3860, crates 3500/4400, dogs 2950, crossings 3200/4800,
        // bundles 3360/4360, the rider at 2540.
        mowers: [{ s: 3790, x0: -50, x1: 14 }],
        // #12827 family five: MAPLE's car comes down the RIGHT lane — the
        // mower owns the left two-thirds, so the two hazards never share a
        // lane. Anchor clears houses 4460/4660, crate 4400, crossing 4800
        // (the car's world run 4430..4880 never overlaps the cart's active
        // window — the meet happens ~4590, long past), mower 3790, rider
        // 2540, dog 2950, bundle 4360.
        cars: [{ s: 4550, x: 20 }],
        // #12827 family six: MAPLE's drunkard starts on the LEFT kerb and
        // staggers right — anchor clears houses, crate 4400, crossing 3200,
        // mower 3790, rider 2540, dog 2950, bundle 4360, car 4550.
        drunks: [{ s: 4160, from: -1 }],
        crossings: [
            { s: 1600, P: 150, ph: 100, from: -1 },
            { s: 3200, P: 135, ph: 75, from: 1 },
            { s: 4800, P: 120, ph: 40, from: -1 },
        ],
        bundles: [
            { s: 760, side: 1 }, { s: 1960, side: -1 },
            { s: 3360, side: 1 }, { s: 4360, side: -1 },
        ],
    },
    {
        name: 'RADISH DOWNTOWN', theme: 'dusk', len: 5600,
        houseBase: 240, houseStep: 180,
        houses: 'RLRRLRLLRRLRLLRRLRLLRRLRLL',
        wants: 'w.ww.w.ww.w.w.ww..w.w.w.w.',
        crates: [
            { s: 900, x: -18 }, { s: 1550, x: 0, w: 16 }, { s: 2350, x: 20 },
            { s: 2850, x: -8, w: 14 }, { s: 3500, x: 26 }, { s: 4300, x: 0, w: 16 },
            { s: 5150, x: -20 },
        ],
        dogs: [
            { s0: 700, side: 1 }, { s0: 1800, side: -1 }, { s0: 2690, side: 1 },
            { s0: 4450, side: -1 },
        ],
        riders: [{ s: 3220, side: 1 }], // #12827 gap 1
        // #12827 family four: RADISH's mower owns the right half — the left
        // lane (x <= 5, past the deck's reach) stays dry, the centre line with
        // it. Anchor clears houses 1320/1500, crates 900/1550, dogs
        // 700/1800, crossings 1200/2100, bundles 1050/2310, the rider at
        // 3220.
        mowers: [{ s: 1400, x0: 14, x1: 56 }],
        // #12827 family five: RADISH's car comes down the LEFT lane — the
        // mower owns the right half, the centre line stays with it. Anchor
        // clears houses 4200, crate 5150, dog 4450, crossing 4800 (the car's
        // world run 4880..5330 starts past the cart's active window),
        // bundle 4650, rider 3220, mower 1400.
        cars: [{ s: 5000, x: -20 }],
        // #12827 family six: RADISH's drunkard starts on the RIGHT kerb and
        // staggers left — anchor clears houses 4200, crate 5150, dog 4450,
        // crossings 4800/2100, bundle 4650, rider 3220, mower 1400, car 5000.
        drunks: [{ s: 2500, from: 1 }],
        crossings: [
            { s: 1200, P: 140, ph: 84, from: -1 },
            { s: 2100, P: 130, ph: 65, from: 1 },
            { s: 3000, P: 150, ph: 105, from: -1 },
            { s: 3900, P: 130, ph: 91, from: 1 },
            { s: 4800, P: 140, ph: 70, from: -1 },
        ],
        bundles: [
            { s: 1050, side: 1 }, { s: 2310, side: -1 },
            { s: 3390, side: 1 }, { s: 4650, side: -1 },
        ],
    },
    {
        name: 'IRON HILL', theme: 'night', len: 6000,
        houseBase: 260, houseStep: 190,
        houses: 'LRLRRLRLLRRLRLLRRLRLLRRLRLRL',
        wants: '.ww.w.ww.w.ww..w.ww.w..w.ww.',
        crates: [
            { s: 800, x: -14, w: 10 }, { s: 800, x: 14, w: 10 },
            { s: 1800, x: 0, w: 16 }, { s: 2500, x: -22 }, { s: 3380, x: 18, w: 12 },
            { s: 4100, x: -6 }, { s: 4700, x: 22 }, { s: 5300, x: 0, w: 16 },
        ],
        dogs: [
            { s0: 1050, side: -1 }, { s0: 1900, side: 1 }, { s0: 3050, side: -1 },
            { s0: 3930, side: 1 }, { s0: 4950, side: -1 },
        ],
        riders: [{ s: 2800, side: -1 }], // #12827 gap 1
        // A loose tire from the hill above, rolling down the left lane. Its
        // lane clears every other anchor on the street: crates at x=-6 (4100,
        // 12px away — cosmetic, a tire never touches a crate) and x=22 (4700,
        // 40px), the rider's sweep at 2800, dogs 3930/4950, crossings 3800/
        // 5000, houses 4440/4630. One tire on the street (the roster rule:
        // same-family anchors sit >=100 apart — trivially true with one).
        tires: [{ s: 4500, x: -18 }],
        // #12827 family four: IRON HILL's mower patrols the left-centre — the
        // right lane (x >= 20, past the deck's reach) stays dry. Anchor clears
        // houses 1970/2160, crates 1800/2500, dogs 1900/3050, the rider at
        // 2800, crossings 1400/2600, bundle 2255, the tire at 4500.
        mowers: [{ s: 2090, x0: -50, x1: 10 }],
        // #12827 family five: IRON HILL's car comes down the RIGHT lane —
        // the mower owns the left-centre, the tire the left lane. Anchor
        // clears houses 4440, crate 5300 (the car's world run 5430..5880
        // starts past it), dog 4950, crossing 5000, bundle 5105, tire 4500,
        // rider 2800, mower 2090. Night asphalt: the headlights are the read.
        cars: [{ s: 5550, x: 18 }],
        // #12827 family six: IRON HILL's drunkard starts on the LEFT kerb and
        // staggers right — anchor clears houses 4440, crate 5300, dog 4950,
        // crossings 5000/3800, bundle 5105, tire 4500, rider 2800, mower 2090,
        // car 5550. Night asphalt: the mumble is the read, the shirt the tell.
        drunks: [{ s: 3200, from: -1 }],
        crossings: [
            { s: 1400, P: 135, ph: 95, from: -1 },
            { s: 2600, P: 125, ph: 60, from: 1 },
            { s: 3800, P: 140, ph: 84, from: -1 },
            { s: 5000, P: 130, ph: 52, from: 1 },
        ],
        bundles: [
            { s: 925, side: 1 }, { s: 2255, side: -1 },
            { s: 3585, side: 1 }, { s: 5105, side: -1 },
        ],
    },
]

for (const st of STAGES) {
    st.houseCount = st.houses.replace(/[^LR]/g, '').length
    // the wants string is index-aligned with houses: same length, and a 'w'
    // only ever sits on a real door (a sign on a fence is not a customer)
    if (st.wants.length !== st.houses.length) throw new Error(`${st.name}: wants/houses length mismatch`)
    for (let i = 0; i < st.wants.length; i++) {
        if (st.wants[i] === 'w' && !'LR'.includes(st.houses[i])) throw new Error(`${st.name}: wants 'w' on no-door slot ${i}`)
        if (!'.w'.includes(st.wants[i])) throw new Error(`${st.name}: bad wants char '${st.wants[i]}' at ${i}`)
    }
    st.wantCount = st.wants.split('').filter((c) => c === 'w').length
}

// THE WEEK (#12798) — the original's frame: "The game consists of seven
// levels, each corresponding to a different day from Monday through Sunday"
// (Wikipedia, Paperboy 1985/1989). The run IS the week: seven days, one paper
// round per day, the three streets cycling across it (day % 3 — the week runs
// across three streets). The paper round is a morning job, so the week ends
// where it began: Sunday back on MAPLE STREET in the morning sun — carrying
// the original's Sunday rule, heavier papers that fly slower (sim's
// CFG.paperSpdSun). The daily street-overview map stays open (later slice).
export const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
export const WEEK = [0, 1, 2, 0, 1, 2, 0]

// THE TRAINING COURSE — the original's end-of-day BMX bonus round, and the
// top open gap in the README. Not one of the 77 doors: its own stage shape,
// its own state in sim.js (makeCourse/stepCourse), its own endings. The
// original's rules (researched 2026-12-30, sources on #12724): targets are
// struck WITH PAPERS and can be hit mid-air; ramps launch you; crashing or
// the clock running out ends the day WITHOUT costing a life; finishing pays
// 100 points per second remaining. The issue's contract pins +250 per target
// and the 45 s clock (the ST walkthrough's 100/200 split is two target
// kinds — this course has one kind, at the issue's number).
export const COURSE = {
    name: 'TRAINING COURSE', theme: 'day',
    len: 3200,                       // ~27 s at MID pedal — inside the 45 s clock
    time: 2700,                      // 45 s at 60 fps

    // Ramps: grounded contact inside the band launches (once per ramp).
    // power = launch vy in px/tick; with CFG.grav the hang is ~2*power ticks.
    ramps: [
        { s: 500, x: 0, w: 40, power: 7 },
        { s: 1450, x: -20, w: 36, power: 7.5 },
        { s: 2300, x: 16, w: 36, power: 7 },
        { s: 2900, x: 0, w: 44, power: 8 },
    ],

    // Barriers: grounded contact (y < h) inside the band ends the day — no
    // life lost. full: spans the road, MUST be jumped off the ramp in front
    // of it; partial: steered around. h is the clearance height.
    barriers: [
        { s: 516, x: 0, w: 120, h: 12 },    // jump off ramp 1 (16 past it)
        { s: 1150, x: 24, w: 56, h: 12 },   // open lane: x < -9
        { s: 1750, x: -26, w: 52, h: 12 },  // open lane: x > 5
        { s: 2050, x: 30, w: 44, h: 12 },   // open lane: x < 3
        { s: 2650, x: 0, w: 48, h: 12 },    // open both flanks
        { s: 2916, x: 0, w: 120, h: 12 },   // jump off ramp 4 (16 past it)
    ],

    // Targets: struck by a paper whose position is inside the band
    // (|paperX - t.x| <= w/2 and |paperS - t.s| <= CFG.targetS).
    targets: [
        { s: 300, x: -30, w: 16 }, { s: 700, x: 28, w: 16 }, { s: 950, x: -24, w: 16 },
        { s: 1250, x: 0, w: 20 }, { s: 1650, x: 30, w: 16 }, { s: 1950, x: -30, w: 16 },
        { s: 2150, x: 24, w: 16 }, { s: 2450, x: -20, w: 16 }, { s: 2550, x: 34, w: 16 },
        { s: 2750, x: 0, w: 20 }, { s: 3000, x: -28, w: 16 }, { s: 3080, x: 28, w: 16 },
        { s: 3130, x: -20, w: 16 }, { s: 3160, x: 20, w: 16 }, { s: 3170, x: 0, w: 20 },
    ],
}

// The course's hard rules, checked at import: a full-width wall with no ramp
// in front of it is an unreachable death (the launch law makes it
// unjumpable), and a target buried in a ramp/wall band is a hit nobody can
// line up. A layout that breaks its own physics must not load.
for (const b of COURSE.barriers) {
    if (b.s < 0 || b.s > COURSE.len) throw new Error(`COURSE: barrier at ${b.s} is off the course`)
    if (b.w >= 104) {
        const ramp = COURSE.ramps.find((r) => b.s - r.s > 0 && b.s - r.s <= 24 && Math.abs(r.x) <= 20)
        if (!ramp) throw new Error(`COURSE: full-width barrier at ${b.s} has no ramp in front of it`)
    }
}
for (const r of COURSE.ramps) {
    if (r.s < 0 || r.s > COURSE.len) throw new Error(`COURSE: ramp at ${r.s} is off the course`)
}
for (const t of COURSE.targets) {
    if (t.s < 0 || t.s > COURSE.len) throw new Error(`COURSE: target at ${t.s} is off the course`)
    if (Math.abs(t.x) > 52) throw new Error(`COURSE: target at x=${t.x} is off the road`)
    for (const r of COURSE.ramps) if (Math.abs(t.s - r.s) <= 6) throw new Error(`COURSE: target at ${t.s} sits on ramp ${r.s}`)
    for (const b of COURSE.barriers) if (Math.abs(t.s - b.s) <= 8) throw new Error(`COURSE: target at ${t.s} sits on barrier ${b.s}`)
}

// Renderer palettes — every colour the painter uses lives here so a stage is
// one honest object, and the pixel probes in paperplay can name what they see.
// Road and grass are FLAT one colour each: the 1989 original is a plain grey
// road and a plain green field, and the alternating-band look was the bug
// (#186). paperplay counts band edges down the road/grass columns and fails
// on more than two. The grass texture keys (grassHi/grassLo/flower/treeHi)
// are scattered flecks, never bands — and every one sits >24 RGB from
// `grass`, so the gate's "within 24 of the palette colour" filter skips them
// by design: texture that cannot move a band edge.
export const PALETTES = {
    day: {
        skyTop: '#2f7fd6', skyBot: '#cfeaff', sun: '#fff3a8', hill: '#2c7a3d', hillFar: '#69a871',
        grass: '#43a94c', road: '#5c6069', stripe: '#f2df8f', edge: '#e8e4d8',
        walk: '#cfc9bb', kerb: '#a59f91', tree: '#1e6b33', trunk: '#6a4a2c',
        grassHi: '#5cc063', grassLo: '#2e8a3c', flower: '#f5f2e8', treeHi: '#359048',
        wall: ['#d8b26c', '#c8685c', '#b0c4d8'], wall2: ['#b58f4e', '#a8564c', '#8fa3ba'],
        roof: '#7a3b3b', door: '#5a3a22', win: '#eaf4ff', box: '#b83232', cart: '#c94f4f',
        cloud: '#ffffff', haze: 'rgba(207,234,255,0.55)',
    },
    dusk: {
        skyTop: '#2b2050', skyBot: '#ff9d5c', sun: '#ffd27a', hill: '#26304d', hillFar: '#41355f',
        grass: '#2f6b3c', road: '#484c58', stripe: '#e8cf8a', edge: '#cfc4ae',
        walk: '#8f887b', kerb: '#6e675c', tree: '#17442a', trunk: '#4c3420',
        grassHi: '#3d8a4e', grassLo: '#245231', flower: '#ffd98a', treeHi: '#2a5c3a',
        wall: ['#a8885a', '#9c5c52', '#8798ac'], wall2: ['#8a6d46', '#7f4a42', '#6d7c8e'],
        roof: '#572e33', door: '#402818', win: '#ffd98a', box: '#93303a', cart: '#b04040',
        cloud: '#ffd9c2', haze: 'rgba(255,157,92,0.5)',
    },
    night: {
        skyTop: '#05060f', skyBot: '#1c2650', sun: '#dfe6ff', hill: '#0d1226', hillFar: '#131c38',
        grass: '#173222', road: '#2e313b', stripe: '#b3ab72', edge: '#8d8876',
        walk: '#5c584e', kerb: '#45423a', tree: '#0e2c18', trunk: '#33241a',
        grassHi: '#204a30', grassLo: '#0c1e11', flower: '#b3ab72', treeHi: '#1b4a2a',
        wall: ['#6b5a3e', '#64413c', '#4e5c70'], wall2: ['#57482f', '#513531', '#404c5c'],
        roof: '#38242b', door: '#2c1c12', win: '#ffe9a0', box: '#5c2226', cart: '#8f3535',
        cloud: '#7d86ad', haze: 'rgba(28,38,80,0.55)',
        // #12827 finding 5: the night street's lamps. Both keys sit >24 RGB
        // from P.grass (the #186 law) — the post is a near-black silhouette,
        // the head the same warm read as the house windows.
        lampPost: '#14161f', lampHead: '#ffedb0',
    },
}
