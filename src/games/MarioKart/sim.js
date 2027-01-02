// SUPER MARIO KART — the pure machine. step(state, input) mutates state;
// nothing here reads the clock, the DOM or Math.random. The item tables
// weighted by standing are the dice — the original rolls them on a chip,
// this rolls them on arithmetic. The renderer, the autopilot (planner.js)
// and scripts/kartcheck.mjs all drive THIS code, which is how the harness
// can race the whole 5-lap GP in Node and how the attract demo is an
// honest replay instead of theatre.

import { MARIO, TX, TY } from './track.js'

export const LAPS = 5

export const CFG = {
    top: 9.2, acc: 0.075, brake: 0.24, coast: 0.015,
    grassTop: 3.6, kerbTop: 7.4,
    steer: 0.055, driftMul: 1.5, slide: 0.13,
    spinT: 50, bumpV: 0.42, wallLimit: 200,
    // the slick's grip cooldown (#11165 item 6): outlasts the spin (50) plus
    // the slide, so a swirling kart is never re-caught by the same stain.
    slickCd: 120,
    boostAcc: 0.17, boostOver: 4.2, boostDur: 95,
    rocketT: 40,
    // mini-turbo (#7045): hold a drift this many ticks → orange sparks,
    // twice that → blue. Releasing while rolling grants a short boost.
    // Corners here last 5–16 drift ticks (measured, mtmeasure), so the
    // thresholds sit inside that band: lvl1 = most corner exits, lvl2 =
    // the long ones, carried by the planner's hold-drift hysteresis
    mt1: 9, mt2: 16, mt1Boost: 40, mt2Boost: 60,
    // mini-turbo hop (#7087): the original pops the kart out of ANY drift
    // release. hopDur ticks of a deterministic sine arc — pure Z: no
    // movement code reads it, so the certified stream stays byte-identical.
    hopDur: 16, hopH: 9,
    // the feather (#11165 item 1): the back of the grid's way up — one
    // soaring leap. featherDur ticks of the hop family's sine arc at twice
    // the pop's height; while the window lives the kart is AIRBORNE and
    // peels, shells and rival bumps pass underneath (the laws below).
    // Pure Z like the pop: stateHash does not mix it, the pinned streams
    // stand (the autopilot never rolls the feather slot).
    featherDur: 42, featherH: 22,
    // the castle's stage 2 (#11411): zippers — the wall-riding boost strips,
    // stronger than the dash panels (55) and gated the same (a big boost is
    // never overwritten); Thwomps — the keep's hammering stone, a
    // deterministic slam clock (pure f(g.tick + phase), the renderer reads
    // the same export) that crushes a ROLLING kart under it the tick it
    // lands. Both ride OFF the certified line's envelope (track.js placement
    // — the WIN gate's race measures the threading), so the pins stand.
    zipBoost: 75, zipHalf: 25,
    thwompR: 40, thwompDown: 50, thwompSlam: 14,
    // the castle's stage 3 (#11411): the ramp and its air law. A ROLLING
    // kart at launch speed or faster, over the wedge's arc window +
    // lateral half-width, leaves the ground on the hop family's sine arc
    // at ramp height; while the arc lives the kart is AIRBORNE and slicks,
    // burrows, shells and peels pass underneath (the feather's law, #11165)
    // — rival karts still collide (the jump is short and low, documented
    // below). Pure Z + hazard skip: no motion code reads airT and
    // stateHash does not mix it, so the pinned streams stand byte-identical.
    rampDur: 28, rampH: 16, rampLaunchV: 5, rampHalf: 90, rampCd: 90,
    // the eight-racer grid (#11384 stage 2): rows CFG.gridSp apart by arc
    // length, alternating columns at lat ±85 — the cart's compact 2-wide
    // stagger, eight deep. The footprint (rows 60-480 px behind the line)
    // is audited clear of every slick, box and dash panel on all three
    // circuits by kartcheck: at eight deep the old 118 px rows landed on a
    // DONUT PLAINS slick and the GHOST VALLEY dash panel, and the old
    // segment-count placement mis-landed rows wherever segments ran uneven.
    gridSp: 60,
    shellV: 13.5, shellLife: 85, hitR: 30, bananaR: 24,
    // BALLOON BATTLE (#11411): the cart's battle law — every kart rides
    // three balloons; every hit pops one (spin() is the single choke
    // point); zero balloons is OUT of the arena and the battle's end law
    // (step) reads it. Additive state: stateHash does not mix it.
    battleBalloons: 3,
    // the red shell (#11170): the cabinet's pursuit missile — same speed,
    // life and wall law as the green shell, but it STEERS toward the kart
    // it locked. 0.08 rad/tick outruns the track's own curvature at shell
    // speed, so the missile can follow the road after its target.
    homeTurn: 0.08,
    // the starman (#11179): the cabinet's invincibility gift — 5 seconds of
    // star power for the back of the grid. Contact during the window is a
    // weapon (kartBump), ordnance cannot touch the holder (shellsStep), and
    // the grass ends it early (drive) — the original's law.
    starT: 300,
    // the lightning (#11165 item 1): the great equalizer — the back of the
    // grid's verdict on the whole pack. Spending it shrinks AND slows every
    // other unfinished kart for the star's own window; the shooter rides
    // untouched. The star aura does not interpose: the star guards what
    // TOUCHES the holder, lightning is the sky's own verdict. lightSlow is
    // the shrunk road-cap multiplier (drive), lightShrink the render scale.
    lightT: 300,
    lightSlow: 0.62,
    lightShrink: 0.55,
    respawnBox: 170, kartR: 27,
    // Coins (scout round 2, #13249): the 1992 cart's course resource. Each
    // coin raises the ROAD cap (coinTop per coin, capped at coinCap — the
    // manual's "not very noticeable" effect, calibrated: 0.01/coin is +2 km/h
    // at the cap of ten, and every certified stream survives the law); an
    // ITEM hit spends four (coinItemCost — slicks and Thwomps are course
    // furniture, not items, and spend nothing); a racer bump spends one apiece
    // (coinBumpCost, once per coinBumpCd — a long rub is one contact, not a
    // drain). The shield half (#13420): a zero-purse kart SPINS OUT when an
    // enemy's contact is HARD — the manual's "if you don't have any coins and
    // an enemy hits you, you will spin out" — gated by coinBumpSpinV, the
    // original's BOUNCE line (our contacts are continuous rubs; the scout
    // measured what an ungated spin does to the eight-kart pack: the rubs
    // never stop and every certified win flips). The grid search found the
    // line: the hardest contact the certified field measures rides below 11
    // (one at 10.5 flips MARIO's knife-edge win), so 12 sits just above it —
    // only a true head-on bounce reaches; the pack's welds and rear-end taps
    // stay below, and the spin never cascades (a spun kart decelerates to a
    // crawl, spin()'s guard holds, the pair window cools).
    // stateHash never mixes the purse (the balloons' own additive law).
    coinTop: 0.01, coinCap: 10, coinR: 26, coinItemCost: 4,
    coinBumpCost: 1, coinBumpCd: 45, coinBumpSpinV: 12,
    // the gophers (#11411): the circuit's living hazard — a burrower that
    // leaps onto a ROLLING kart and rides it until the driver shakes it
    // loose by ALTERNATING L/R. The ride is cargo: the road cap takes
    // gopherSlow (drive's drag) until it is thrown. gopherShakes sign flips
    // throw it — holding one direction does nothing, the mash IS the
    // mechanic. The burrow then rests gopherCd ticks before it waits again.
    gopherGrabR: 34, gopherSlow: 0.62, gopherShakes: 5, gopherCd: 240,
    // the character weapons (#13434 gap 2): the manual's own opponent law —
    // the CPU racers throw and drop their character's weapon on the road,
    // independent of the box table ("As opponents, Bowser throws fireballs
    // and Donkey Kong Jr. drops bananas… Yoshi will drop eggs… Peach can
    // drop poison mushrooms which shrink other drivers"). CPU-EXCLUSIVE by
    // the cart's own law (the manual's item table: each is "usable only by
    // CPU-controlled" its character) — the player meets them as hazards,
    // never rolls them. A deterministic per-seat clock (no dice): each
    // weapon character fires every weaponCd ticks while ROLLING on the road
    // in a race (never the arena, never spun, never finished). The
    // throw-or-lay law is the cart's own (the wayalla guide's measurement):
    // the weapon is THROWN forward when a human is AHEAD of the firer — it
    // rides the road at the leader — and LAID behind when the firer leads,
    // a trap for the chase ("If you are first, then he will throw them. If
    // you are second, then he will lay it"). Poison mushrooms are always
    // laid (the manual: "a stationary item"). The fireball rides a curl —
    // "works similar to a Banana Peel, but moves in a circular motion" —
    // a constant turn per fireball, the firer's seat choosing the hand;
    // the egg's "little hops" are render-only chrome (the hit law is the
    // peel's). Additive state: stateHash never reads g.weapons, weaponCd
    // or booT (the balloons' own additive law) — a weapon enters the
    // stream only through the kart it spins, which the hash does read.
    fireballV: 7.5, fireballTurn: 0.05, fireballLife: 90, fireballR: 26,
    eggV: 9.5, eggLife: 80, eggR: 24, poisonR: 26,
    // The cadence is SPARSE on purpose (#13434 gap 2): the cart's own
    // opponents throw their weapons at a walk, not a storm — and every
    // volley that spins a rival rewrites the pack's standings, which
    // rewrites the place-weighted item tables downstream (the coin purse
    // rides standings too). A dense storm turned the certified line's
    // wins into a coin-flip; the sparse cadence keeps the hazard real
    // (the player meets it every lap) and the pack's own race its own.
    weaponCd: { BOWSER: 1500, YOSHI: 1350, PEACH: 1650, TOAD: 1650 },
    weaponMinV: 3, weaponLaidLife: 180, weaponCap: 4,
    // the newborn grace: a weapon cannot hit for its first weaponGrace
    // ticks — it must leave the firer's hands first. Measured need (#13434
    // gap 2): a CPU running wheel-to-wheel with the human SPAWNS the
    // weapon inside the hit radius, and the hit lands in the same tick —
    // no dodge, no skill, no answer (measured: YOSHI's egg at tick 1464
    // on BOWSER CASTLE, born and dead in one step). The grace is the
    // cart's own throw frame, widened into a law: the hazard is real, the
    // birth is not an ambush.
    weaponGrace: 20,
    // the ghost's theft (#13434): the manual's Boo — invisibility and item
    // theft. The window is the star's own family; the theft takes the
    // nearest holder's item (deterministic: nearest by distance, seat order
    // breaks ties — no dice).
    booT: 240,
    count: 190,
}

// The character weapons' roster (#13434 gap 2): the four characters the
// manual gives a weapon of their own — Bowser's fireball, Yoshi's egg, the
// Princess/Toad's poison mushroom. DK JR.'s bananas are already the box
// table's own; the manual's other opponent habits (Mario/Luigi's star,
// Koopa's shells) are box items too. The map is the clock's roster: a name
// not here never fires.
const WEAPON_KINDS = { BOWSER: 'fireball', YOSHI: 'egg', PEACH: 'poison', TOAD: 'poison' }

// Items by standing, fixed cycles — no dice, but last place still gets the
// good stuff, like the original's weighted boxes.
// The coin item (#13434): the manual's twelve-item table's own dispenser —
// "adds 2 coins to your total", GP/MATCH only. It is a GIFT, not a weapon:
// it joins EVERY cycle as its LAST entry (the append law's spirit — the
// first rolls of every proven cycle stay put), and the arena's table filter
// (boxes()) never hands it out: the purse is the road's economy, and the
// battle fields no gold.
// The ghost's theft (#13434): the manual's BOO — the item table's last
// holdout — joins every cycle right behind the coin under the same append
// law, and the arena's filter never hands it out either: the balloon
// economy is its own, and the cart's Boo is a road ghost ("a ghost that
// robs the item from another player").
const ITEM_TABLES = {
    1: ['banana', 'banana', 'mushroom', 'banana', 'coin', 'boo'],
    2: ['shell', 'banana', 'shell', 'mushroom', 'coin', 'boo'],
    3: ['shell', 'mushroom', 'shell', 'banana', 'coin', 'boo'],
    4: ['mushroom', 'shell', 'shell', 'mushroom', 'coin', 'boo'],
    // last place carries the pursuit weapon — the back-of-the-grid comeback
    // law (#11170): the red shell joins the cycle at slot 2, where the shell
    // used to be. The starman (#11179) extends the cycle to five: the
    // invincibility gift the 1992 cart hands the back of the grid. The
    // lightning (#11165 item 1) grows it to six, joining as the late-race
    // equalizer — appended, so the first five rolls stay the proven cycle.
    // The feather (#11165 item 1) grows it to seven the same way: the leap
    // the back of the grid uses to jump the traffic it is stuck in.
    // The triple shells (#11165 item 1) grow it to eight the same way: the
    // cart's three-shell volley the back of the grid fires at the pack it
    // is stuck behind — appended, so the first seven rolls stay the proven
    // cycle (the streams re-pin once, the append law's spirit).
    5: ['mushroom', 'redshell', 'star', 'mushroom', 'shell', 'lightning', 'feather', 'tripleshell', 'coin', 'boo'],
    // The back tier (#11384 stage 2): places 6-8 join the field of eight,
    // and the comeback ladder keeps climbing — personal arsenal first
    // (pursuit weapon, club, leap), the pack-wide verdict last. Mushroom
    // leads EVERY cycle: the overtake's speed tool first. The LIGHTNING
    // rides only the very back (8th): the shrink-storm stays at the
    // certified era's frequency — one back-tier kart rolling the equalizer
    // every seventh box — while 6th/7th carry the climb tools (a second
    // red shell at 6th, a second star at 7th). Density never inverts:
    // 5th 4/7, 6th 4/7, 7th 5/7, 8th 6/7. Tables 1-5 never move — the
    // proven cycles stand (the append law's spirit: a re-pinned stream,
    // not a re-rolled one).
    6: ['mushroom', 'redshell', 'star', 'mushroom', 'shell', 'feather', 'redshell', 'tripleshell', 'coin', 'boo'],
    7: ['mushroom', 'redshell', 'star', 'shell', 'feather', 'redshell', 'star', 'tripleshell', 'coin', 'boo'],
    8: ['mushroom', 'redshell', 'star', 'lightning', 'feather', 'redshell', 'star', 'tripleshell', 'coin', 'boo'],
}

// The driver's seat (#11384): the 1992 cart's eight-driver roster — each
// entry is a WEIGHT CLASS. topMul scales the ROAD cap, accMul the engine
// accel: the heavies carry top speed and bog off the line, the lightweights
// reverse it. `skill` stays the CPU pace/bravery scalar the pack was tuned
// with (cpuInput's law) — and cpuInput's vmax brake scales with topMul too,
// so a heavy CPU carries its class speed instead of braking it away. MARIO
// at 1.0/1.0 is the shipped baseline: the default player's physics never
// moved. Roster order is the grid order — the player's rivals are the rest
// of the roster in order, rows 0-6 (makeGame, #11384 stage 2). DAISY is off
// the roster: she is not on the 1992 cart's eight (her sprite stays in the
// art bank, unused).
//
// The engine voice (#11411): the weight class also sets the engine note's
// base — the cart's engine note changes with the driver's weight class, and
// ours now does too. Heavies lug (a lower base), the lightweights rev
// (a higher one); the figures ride topMul's order, authored as data here so
// the table stays the ONE source: the note reads the player kart's voice
// (it rides the makeGame spread of DRIVERS[driver]), and the select
// screen's stat bars read the same rows — the DRIVER_COLORS single-table
// law, no parallel voice bank to drift from the stats.
export const DRIVERS = [
    { name: 'MARIO', color: 'mario', skill: 0.94, topMul: 1.0, accMul: 1.0, voice: 46 },
    { name: 'LUIGI', color: 'luigi', skill: 0.93, topMul: 1.01, accMul: 1.02, voice: 45 },
    { name: 'YOSHI', color: 'yoshi', skill: 0.93, topMul: 0.97, accMul: 1.05, voice: 47 },
    { name: 'PEACH', color: 'peach', skill: 0.915, topMul: 0.94, accMul: 1.08, voice: 49 },
    { name: 'BOWSER', color: 'bowser', skill: 0.895, topMul: 1.06, accMul: 0.88, voice: 43 },
    { name: 'DK JR.', color: 'dkjr', skill: 0.91, topMul: 1.04, accMul: 0.91, voice: 44 },
    { name: 'KOOPA', color: 'koopa', skill: 0.92, topMul: 0.95, accMul: 1.06, voice: 48 },
    { name: 'TOAD', color: 'toad', skill: 0.925, topMul: 0.92, accMul: 1.11, voice: 50 },
]

const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

function mkKart(def, row, trk, battle = false) {
    // Grid placement by ARC LENGTH (#11384 stage 2): the old segment-count
    // approximation (back / pts[0].d) mis-landed rows wherever segments ran
    // uneven — the footprint is now exactly (row+1)·CFG.gridSp behind the
    // line on every circuit, which is what the kartcheck audit measures.
    const back = (row + 1) * CFG.gridSp
    const target = trk.len - back
    const fi = trk.pts.findIndex((p) => p.s >= target)
    const i = fi === -1 ? trk.N - 1 : fi
    const p = trk.pts[i]
    const side = row % 2 ? 1 : -1
    const lat = side * 85
    return {
        ...def, row,
        x: p.x + Math.cos(p.a + Math.PI / 2) * lat,
        y: p.y + Math.sin(p.a + Math.PI / 2) * lat,
        a: p.a, v: 0, idx: i, hint: i,
        item: null, boxes: 0, boostT: 0, spinT: 0, slickCd: 0, driftT: 0, hopT: 0, starT: 0, smallT: 0, featherT: 0, airT: 0, rampCd: 0, triCharges: 0, steerVis: 0,
        coins: 0, bumpPairAt: null,
        cp: 0, lap: 0, crossed: false, lapStart: 0, lapTimes: [], place: row + 1,
        finished: false, finishT: 0, bananas: 0,
        offroad: false, bumpCd: 0, anim: 0,
        // the gopher's rider state (#11411) — pure Z for the hash (the
        // certified streams never carry one; the planner steps around the
        // burrows), but the drag below reads gopherOn for real.
        gopherOn: false, gopherShakes: 0, gopherSteer: 0,
        // the character weapons' clock (#13434 gap 2) and the ghost's
        // window — additive state stateHash never reads (the balloons'
        // own law). The clock starts staggered by grid row: the pack's
        // first volley never lands on one tick, and the stagger is pure
        // seat arithmetic, no dice.
        booT: 0, weaponCd: 1200 + row * 75,
        // the battle's balloons (#11411) — additive state stateHash never
        // reads, so every pinned stream stands; the GP modes field zero and
        // never pop. `out` is the popped-kart flag: frozen, untargetable,
        // undrawn — the arena's way of saying a kart is gone.
        balloons: battle ? CFG.battleBalloons : 0, out: false,
    }
}

// Engine classes (#11165 item 2): the original's 50/100/150cc scale
// EVERY kart's road top speed and acceleration — same track, same items,
// same rules, different pace. Index 1 (100cc) holds the values this game
// shipped with, and makeGame() defaults to it, so the pinned kartcheck
// streams stay byte-identical. Grass/kerb caps stay absolute: they are
// the road's fault, not the engine's.
export const CCS = [
    { name: '50cc', top: 7.8, acc: 0.063 },
    { name: '100cc', top: 9.2, acc: 0.075 },
    { name: '150cc', top: 10.4, acc: 0.086 },
]

// The course rides in the game state (#11343): makeGame() defaults to MARIO
// CIRCUIT — the proven circuit every pinned stream was raced on — and a race
// on DONUT PLAINS 1 passes the course in. Nothing below reads a module-level
// track any more: every track question goes through g.trk, so two games on
// two courses can never see each other's asphalt.
export function makeGame(cc = 1, course = MARIO, driver = 0, solo = false, twoP = false, battle = false) {
    // The eight-racer field (#11384 stage 2): the player rides
    // DRIVERS[driver] — the default MARIO, the shipped 1.0/1.0 baseline —
    // and the grid fields the WHOLE rest of the roster: seven rivals in
    // rows 0-6, the way the 1992 cart fields its GP. The player takes
    // row 7: LAST, the whole race is the overtake. g.karts[0] stays the
    // player — the HUD, the camera and the end card all read index 0.
    //
    // TIME TRIAL (#11430): solo is NOT a second engine — it is the same
    // machine with the rivals REMOVED. One kart on row 0 (pole), no item
    // boxes (the 1992 cart's Time Trial fields none), the hazards stay
    // (gophers, slicks — the course is the course), and every law below
    // (checkpoints, lap bank, finish) is the GP's own. The default stream
    // (solo = false) is byte-identical to the pre-#11430 makeGame.
    // BALLOON BATTLE (#11411): the fourth mode — the same GP field with
    // the lap flag SUPPRESSED (checkpoints) and the end law reading
    // balloons instead: every hit pops one, zero is OUT, last kart
    // standing wins. The default (battle = false) is the shipped stream,
    // byte-identical — the balloons/out fields are additive and the hash
    // never reads them.
    const karts = [mkKart({ ...DRIVERS[driver], name: 'PLAYER', isPlayer: true }, solo ? 0 : 7, course, battle)]
    // #11411 MATCH RACE: the second seat — the first roster driver that is
    // NOT P1's pick, on row 6 (right behind), a human like P1. Its name is
    // 'PLAYER 2', never 'PLAYER': the fx/sfx layer gates every kick on
    // ev.who === 'PLAYER', and the gopher rider guard compares names. The
    // rest of the roster still fields, rows 0-5. Default (twoP = false) is
    // the shipped stream, byte-identical.
    if (twoP) {
        const d2 = DRIVERS.findIndex((_, i) => i !== driver)
        karts.push(mkKart({ ...DRIVERS[d2], name: 'PLAYER 2', isPlayer: true }, 6, course, battle))
        DRIVERS.filter((_, i) => i !== driver && i !== d2)
            .forEach((d, i) => karts.push(mkKart(d, i, course, battle)))
    } else if (!solo) {
        DRIVERS.filter((_, i) => i !== driver)
            .forEach((d, i) => karts.push(mkKart(d, i, course, battle)))
    }
    // The starting purses (#13249): NONE — the manual's own law is "collect as
    // many as you can"; the grid starts empty and the course fills the purse.
    // (The rank-based purse idea was sourced nowhere in the manual — dropped
    // before it shipped.)
    // The bump's coin spend is PER ENEMY (#13249): the manual's table reads
    // "collision with enemy kart — 1 coin", and the original's contacts were
    // discrete bounces. A per-kart cooldown chain-drained the purse in a dense
    // pack (the wallet sat at zero for the whole race — the cap law dormant),
    // so the cooldown rides the PAIR: one spend per enemy per window, and a
    // kart squeezed between rivals pays each rival once, not the pack every
    // 45 ticks. The matrix is presentation-adjacent state (the purse's own
    // additive law — stateHash never reads it).
    karts.forEach((k) => { k.bumpPairAt = karts.map(() => -1e9) })
    // MATCH's humans ride the same empty grid.
    return {
        tick: 0, phase: 'count', count: CFG.count, cc,
        trk: course,
        karts,
        twoP: !!twoP,
        battle: !!battle,
        shells: [], bananas: [], weapons: [],
        boxes: solo ? [] : course.BOXES.map((b, i) => ({ ...b, id: i, taken: 0 })),
        // the gold (#13249): the cart's course resource rides the GP and the
        // MATCH field; TIME TRIAL fields none (the wiki's own law — no items,
        // no coins) and so does the arena (balloons are the battle's health).
        coins: (solo || battle) ? [] : course.COINS.map((c, i) => ({ ...c, id: i, taken: 0 })),
        // the burrows ride in the game state like the boxes (#11411): the
        // course says where they wait, the state says what they are doing.
        gophers: (course.GOPHERS || []).map((p) => ({
            x: p.x, y: p.y, i: p.i, s: p.s, id: p.id,
            state: 'lurk', rider: null, cd: 0,
        })),
        events: [], end: null,
        rocket: false,
    }
}

export function progress(k, trk) {
    // #11184: a kart that has crossed the start line but not yet banked a lap
    // (every race's first crossing, and any infield cut) ranks as a lap+1
    // fraction — ORDERING ONLY. The bank gate in checkpoints() still decides
    // laps and the finish; this keeps the place chip monotonic with race
    // order instead of inverting it for the whole first lap.
    const lap = k.crossed ? k.lap + 1 : k.lap
    return lap * trk.len + (k.finished ? trk.len : trk.pts[k.idx].s)
}

function rank(g) {
    // finished karts rank by who finished FIRST; still running by progress
    const score = (k) => (k.finished ? 1e12 - k.finishT : progress(k, g.trk))
    const order = [...g.karts].sort((a, b) => score(b) - score(a))
    order.forEach((k, i) => { k.place = i + 1 })
}

// the kart directly ahead by progress — the red shell's lock (#11170): the
// nearest unfinished rival whose progress beats the shooter's. Nobody ahead
// (the leader fires): null, and the missile rides straight like the green one.
function aheadKart(g, k) {
    const mine = progress(k, g.trk)
    let best = null
    for (const o of g.karts) {
        if (o === k || o.finished || o.out) continue
        const p = progress(o, g.trk)
        if (p > mine && (!best || p < progress(best, g.trk))) best = o
    }
    return best
}

function spendItem(g, k) {
    if (!k.item || k.spinT > 0) return
    const it = k.item
    k.item = null
    if (it === 'mushroom') {
        k.boostT = CFG.boostDur
        g.events.push({ e: 'boost', who: k.name })
    } else if (it === 'shell') {
        g.shells.push({ x: k.x + Math.cos(k.a) * 30, y: k.y + Math.sin(k.a) * 30,
            a: k.a, v: CFG.shellV, life: CFG.shellLife, from: k.name })
        g.events.push({ e: 'shell', who: k.name })
    } else if (it === 'tripleshell') {
        // the cart's triple green shells (#11165 item 1): one volley item,
        // three shells — each press fires the next green shell (same speed,
        // life and wall law as the single shell; the volley is the whole
        // difference). The item stays in the slot until the third shell is
        // spent, so the HUD counts down what is left in the hand.
        g.shells.push({ x: k.x + Math.cos(k.a) * 30, y: k.y + Math.sin(k.a) * 30,
            a: k.a, v: CFG.shellV, life: CFG.shellLife, from: k.name })
        g.events.push({ e: 'shell', who: k.name })
        k.triCharges = (k.triCharges || 1) - 1
        if (k.triCharges > 0) k.item = 'tripleshell'
    } else if (it === 'redshell') {
        // the cabinet's pursuit law (#11170): the missile locks the kart
        // directly ahead by progress and curves after it — the overtake
        // weapon of the back of the grid. Same speed, life and wall law as
        // the green shell; the curve is the whole difference.
        const tgt = aheadKart(g, k)
        g.shells.push({ x: k.x + Math.cos(k.a) * 30, y: k.y + Math.sin(k.a) * 30,
            a: k.a, v: CFG.shellV, life: CFG.shellLife, from: k.name,
            red: true, home: !!tgt, target: tgt ? tgt.name : null })
        g.events.push({ e: 'redshell', who: k.name })
    } else if (it === 'star') {
        // the invincibility gift (#11179): a bounded star window. Contact
        // during it is a club (kartBump), ordnance cannot touch the holder
        // (shellsStep), and the grass ends it early (drive) — the original's
        // three laws, one window.
        k.starT = CFG.starT
        g.events.push({ e: 'star', who: k.name })
    } else if (it === 'lightning') {
        // the great equalizer (#11165 item 1): every OTHER unfinished kart
        // shrinks and crawls for the star's own window; the shooter rides
        // untouched. The star aura does not interpose — the star guards what
        // TOUCHES its holder, lightning is the sky's own verdict on the pack
        // (an interpretation, documented in the README). The shrunk karts'
        // physics obey drive()'s lowered cap; nothing else needs to know.
        for (const o of g.karts) {
            if (o === k || o.finished || o.out || o.booT > 0) continue
            o.smallT = CFG.lightT
        }
        g.events.push({ e: 'lightning', who: k.name })
    } else if (it === 'feather') {
        // the leap (#11165 item 1): one soaring hop over the traffic the
        // back of the grid is stuck in. While featherT lives the kart is
        // AIRBORNE — peels (shellsStep), shells (shellsStep) and rival
        // bumps (kartBump) all pass underneath. An interpretation,
        // documented: the 1992 feather is a held hop button; our input
        // contract has no spare button, so the spend IS the leap — same
        // gate as every item, same instant spend for CPUs and autopilot.
        k.featherT = CFG.featherDur
        g.events.push({ e: 'feather', who: k.name })
    } else if (it === 'coin') {
        // the gold economy's own dispenser (#13434): the manual's twelve-item
        // table's COIN — "adds 2 coins to your total", its own figure. A gift,
        // not a weapon: the purse only ever feeds the road cap (coinTop per
        // coin, coinCap), so the spend is instant for CPUs and the autopilot
        // (the same rude-neighbour law as the mushroom — no aim, no wait),
        // and the slot clears in one press. GP/MATCH only: the arena's table
        // filter (boxes()) never hands it out — the battle fields no gold.
        k.coins += 2
        g.events.push({ e: 'coinItem', who: k.name, n: k.coins })
    } else if (it === 'boo') {
        // the ghost's theft (#13434): the manual's Boo — "a ghost that robs
        // the item from another player if they have one. The racer becomes
        // invisible for a period of time, obtaining immunity to the
        // Lightning Bolt." The invisibility is a window (booT): the road's
        // hazards and ordnance pass the holder by (shellsStep, slicks,
        // weaponsStep) and the sky's verdict skips it (lightning above).
        // The theft takes the NEAREST other kart holding an item — nearest
        // by distance, seat order breaking ties, no dice — and hands the
        // item (and any volley charges riding it) over; nobody holding, the
        // ghost found nothing and the slot simply clears (the manual's
        // "if they have one"). GP/MATCH only: the arena's table filter
        // (boxes()) never hands it out.
        k.booT = CFG.booT
        let victim = null, best = Infinity
        for (const o of g.karts) {
            if (o === k || o.finished || o.out || !o.item) continue
            const dd = Math.hypot(o.x - k.x, o.y - k.y)
            if (dd < best) { best = dd; victim = o }
        }
        const stole = victim ? victim.item : null
        if (victim) {
            if (stole === 'tripleshell') k.triCharges = victim.triCharges
            victim.item = null
            victim.triCharges = 0
            k.item = stole
        }
        g.events.push({ e: 'boo', who: k.name, stole })
    } else if (it === 'banana') {
        g.bananas.push({ x: k.x - Math.cos(k.a) * 34, y: k.y - Math.sin(k.a) * 34, from: k.name })
        // the road is not a landfill: two live peels per kart, five on the
        // circuit — the oldest goes, so lap 4 is not an obstacle course
        k.bananas++
        while (g.karts.reduce((n, o) => n + o.bananas, 0) > 2 * g.karts.length) {
            const old = g.bananas.find((b) => b.from === k.name)
            if (old) { g.bananas.splice(g.bananas.indexOf(old), 1); k.bananas-- } else break
        }
        while (g.bananas.length > 5) { g.bananas.shift() }
        g.events.push({ e: 'banana', who: k.name })
    }
}

function spin(k, g, why, by) {
    if (k.spinT > 0 || k.finished || k.out) return
    k.spinT = CFG.spinT
    k.boostT = 0
    k.driftT = 0 // a hit cancels the charge — otherwise driftT freezes and a
                 // later release would hand out a boost for a drift you never
                 // finished (#7045)
    k.hopT = 0 // a hit cancels the hop mid-air too — same law (#7087)
    g.events.push({ e: 'spin', who: k.name, why, by })
    // the coin law (#13249): an ITEM hit spends four of the purse — the
    // manual's own figure. Course hazards (slick, thwomp) are furniture, not
    // items, and spend nothing; the star's club is a weapon and spends. The
    // bump's spend-and-spin half rides kartBump (contact, not spin()). The
    // character weapons join the list (#13434): the manual's own figure for
    // the fireball and the egg — "you'll lose four Coins" — same as every
    // other item hit.
    if (why === 'shell' || why === 'redshell' || why === 'banana' || why === 'star' || why === 'fireball' || why === 'egg') {
        k.coins = Math.max(0, k.coins - CFG.coinItemCost)
    }
    // BALLOON BATTLE (#11411): every hit pops one balloon. spin() is the
    // single hit choke point — the shell, the peel and the star's club all
    // ride it — so the pop rides here, and the guards above make a
    // double-pop impossible (a spinning kart cannot be hit again). Zero
    // balloons is OUT: the kart leaves the arena (frozen, untargetable,
    // undrawn) and the battle's end law in step() reads it.
    if (g.battle && k.balloons > 0) {
        k.balloons--
        g.events.push({ e: 'pop', who: k.name, left: k.balloons, by })
        if (k.balloons === 0) {
            k.out = true
            g.events.push({ e: 'out', who: k.name, by })
        }
    }
}

// One kart's physics for one tick. Shared by player and CPUs — the only
// difference is who computes the input.
function drive(g, k, inp) {
    // BALLOON BATTLE (#11411): an OUT kart is gone — fully frozen, no
    // coast, no drive, no item. It stays in the array (the seats and the
    // hash keep their indices) but the arena never touches it again.
    if (k.out) { k.v = 0; return }
    if (k.finished) {
        k.hopT = 0 // a hop never hovers past the finish line (#7087)
        k.v *= 0.97
        k.x += Math.cos(k.a) * k.v; k.y += Math.sin(k.a) * k.v
        return
    }
    if (k.spinT > 0) {
        k.spinT--
        k.a += 0.34
        k.v *= 0.975
    } else {
        const surf = g.trk.surfaceAt(k.x, k.y, k.hint)
        k.hint = surf.i; k.idx = surf.i
        k.offroad = surf.surf === 'grass' || surf.surf === 'kerb'
        // the star's off-course law (#11179): the grass ends the window
        // early — the invincibility is a road gift, not an off-road one.
        // Kerbs are track furniture; only the grass cancels.
        if (k.starT > 0 && surf.surf === 'grass') {
            k.starT = 0
            g.events.push({ e: 'staroff', who: k.name })
        }
        const C = CCS[g.cc] || CCS[1]
        // the lightning's law (#11165 item 1): a shrunk kart crawls — the
        // road cap takes lightSlow on EVERY surface, so grass and kerb shrink
        // with it. Overspeed bleeds back down through the existing laws
        // (coast and the cap-bleed below), no special case needed.
        // the driver's seat (#11384): the weight class rides on the ROAD cap
        // and the engine — grass/kerb caps stay absolute (the road's fault,
        // not the engine's, the CCS law). A heavy's cap is real; a
        // lightweight's acceleration is real.
        const baseTop = surf.surf === 'grass' ? CFG.grassTop : surf.surf === 'kerb' ? CFG.kerbTop : C.top * k.topMul + Math.min(k.coins, CFG.coinCap) * CFG.coinTop
        const top0 = k.smallT > 0 ? baseTop * CFG.lightSlow : baseTop
        // the rider's drag (#11411): a gopher on the kart is cargo — the road
        // cap takes gopherSlow until the driver shakes it loose. The grass/kerb
        // caps take it too: the drag is the rider's weight, not the road's.
        // Folding it into `top` keeps every law below (the accel gate, the
        // coast, the overspeed bleed, the grass drag) honest with one figure.
        const top = k.gopherOn ? top0 * CFG.gopherSlow : top0
        const cap = top + CFG.boostOver
        const boost = k.boostT > 0
        if (boost) { k.boostT--; if (k.v < cap) k.v += CFG.boostAcc }
        const steer = typeof inp.steer === 'number' ? inp.steer : ((inp.l ? -1 : 0) + (inp.r ? 1 : 0))
        const thr = typeof inp.thr === 'number' ? inp.thr : (inp.u ? 1 : 0)
        const brk = typeof inp.brk === 'number' ? inp.brk : (inp.d ? 1 : 0)
        if (thr > 0 && k.v < (boost ? cap : top)) k.v += C.acc * k.accMul * thr
        else if (thr <= 0 && k.v > top && !boost) k.v -= CFG.coast * 6
        if (brk > 0) k.v -= CFG.brake * brk
        if (thr <= 0 && brk <= 0 && k.v <= top && !boost) k.v -= CFG.coast
        if (surf.surf === 'grass' && k.v > top) k.v -= 0.2
        // a spent boost leaves the kart above the cap; throttle or no, bleed
        // the overspeed back down. Unbounded, stacked mushrooms rode v to
        // 33 px/tick (3x top speed) and banked 3-second "laps" — the boost
        // is a surge TO the boost cap, not an escalator past it
        if (k.v > (boost ? cap : top)) k.v -= 0.2
        k.steerVis = steer
        const grip = Math.min(1, k.v / 2.2)
        const dr = inp.drift && Math.abs(k.steerVis) > 0 && k.v > 4.5
        if (dr) {
            k.driftT++
            k.a += k.steerVis * CFG.steer * grip * CFG.driftMul
            k.x += Math.cos(k.a + k.steerVis * Math.PI * 0.35) * k.v * CFG.slide
            k.y += Math.sin(k.a + k.steerVis * Math.PI * 0.35) * k.v * CFG.slide
        } else {
            // mini-turbo release (#7045): a drift held past the spark threshold,
            // released while still rolling, pays a short boost. The v > 4.5 gate
            // means a wall-crash or spin-out release charges nothing — a drifted
            // hop out of a wreck is not a mini-turbo, same as the original
            if (k.driftT >= CFG.mt1 && k.v > 4.5) {
                const lvl = k.driftT >= CFG.mt2 ? 2 : 1
                k.boostT = Math.max(k.boostT, lvl === 2 ? CFG.mt2Boost : CFG.mt1Boost)
                g.events.push({ e: 'mini', who: k.name, lvl })
            }
            // the release pop (#7087): the original hops the kart out of ANY
            // drift release — the pop is the slingshot feel, the charge only
            // decides the boost. Pure Z: nothing below reads hopT for motion,
            // so stateHash and the pinned streams stay byte-identical.
            if (k.driftT > 0 && k.hopT === 0) {
                k.hopT = CFG.hopDur
                g.events.push({ e: 'hop', who: k.name,
                    lvl: k.driftT >= CFG.mt2 ? 2 : k.driftT >= CFG.mt1 ? 1 : 0 })
            }
            k.driftT = 0
            k.a += k.steerVis * CFG.steer * grip
        }
        const s2 = g.trk.surfaceAt(k.x, k.y, k.hint)
        if (s2.surf === 'wall') {
            // clamp EVERY tick — a one-shot clamp let karts sail through
            // the barrier between bump cooldowns on the old build
            const p = g.trk.pts[s2.i]
            const side = Math.sign(s2.lat)
            k.x = p.x + Math.cos(p.a + Math.PI / 2) * side * CFG.wallLimit
            k.y = p.y + Math.sin(p.a + Math.PI / 2) * side * CFG.wallLimit
            if (k.bumpCd === 0) {
                k.v *= CFG.bumpV
                k.bumpCd = 12
                g.events.push({ e: 'bump', who: k.name })
            }
        }
    }
    if (k.bumpCd > 0) k.bumpCd--
    if (k.slickCd > 0) k.slickCd-- // the slick's grip lets go (#11165 item 6)
    if (k.hopT > 0) { k.hopT--; if (k.hopT === 0) g.events.push({ e: 'land', who: k.name }) }
    if (k.starT > 0) k.starT--
    if (k.smallT > 0) k.smallT-- // the lightning's window (#11165 item 1)
    if (k.booT > 0) k.booT-- // the ghost's window (#13434): counts down in drive like the star's
    // the feather's window (#11165 item 1): counts down in drive like the
    // star's and the lightning's; the landing announces itself the way the
    // pop's does (#7087). Nothing can cut it short — no ordnance, bump or
    // peel can touch a leaping kart, so there is no spin-cancels law to
    // write (the immunity IS the law).
    if (k.featherT > 0) { k.featherT--; if (k.featherT === 0) g.events.push({ e: 'featherland', who: k.name }) }
    // the ramp's air law (#11411 stage 3): counts down like the feather's;
    // the landing announces itself the way the pop's does (#7087). rampCd
    // was set at launch and outlasts the arc, so a slow landing inside the
    // window is not re-launched (the slickCd's own law). Nothing cuts the
    // arc short — no ordnance, bump or peel can touch an airborne kart, so
    // there is no spin-cancels law to write (the immunity IS the law, the
    // leap's own words).
    if (k.airT > 0) { k.airT--; if (k.airT === 0) g.events.push({ e: 'land', who: k.name }) }
    if (k.rampCd > 0) k.rampCd--
    k.v = Math.max(0, k.v)
    k.x += Math.cos(k.a) * k.v
    k.y += Math.sin(k.a) * k.v
    k.x = Math.max(30, Math.min(TX - 30, k.x))
    k.y = Math.max(30, Math.min(TY - 30, k.y))
    k.anim++
}

function dashPanels(g, k) {
    if (k.finished || k.v < 1) return
    const s = g.trk.pts[k.idx].s
    for (const b of g.trk.BOOSTS) {
        if (s > b.s0 && s < b.s1) {
            if (k.boostT < 40) { k.boostT = Math.max(k.boostT, 55); g.events.push({ e: 'dash', who: k.name }) }
        }
    }
}

function checkpoints(g, k, prevS) {
    if (k.finished || prevS === undefined) return
    const T = g.trk
    const CHECKPOINTS = T.CHECKPOINTS
    const s = T.pts[k.idx].s
    const wrapped = prevS > T.len * 0.7 && s < T.len * 0.3
    if (!wrapped) {
        for (let ci = 0; ci < CHECKPOINTS.length; ci++) {
            const c = CHECKPOINTS[ci]
            if (prevS < c && s >= c && (ci === 0 || k.cp & (1 << (ci - 1)))) k.cp |= 1 << ci
        }
    }
    const crossed = prevS > T.len - 600 && s < 600
    if (crossed && k.cp === (1 << CHECKPOINTS.length) - 1) {
        k.lap++
        k.lapTimes.push(g.tick - k.lapStart)
        k.lapStart = g.tick
        k.cp = 0
        k.crossed = false
        g.events.push({ e: 'lap', who: k.name, lap: k.lap, t: k.lapTimes[k.lapTimes.length - 1] })
        if (k.lap >= LAPS && !g.battle) {
            // BALLOON BATTLE (#11411): the arena fields NO flag — the lap
            // banks (the ranking keeps its ladder) but the race never
            // finishes on laps; the end law reads balloons instead.
            k.finished = true
            k.finishT = g.tick
            g.events.push({ e: 'finish', who: k.name, place: k.place, t: k.finishT })
        }
    } else if (crossed) {
        // #11184: crossed without the checkpoint mask — never a lap (the
        // anti-shortcut law above is untouched); the flag only feeds the
        // ordering-only lap+1 fraction in progress().
        k.crossed = true
    } else if (prevS < 600 && s > T.len - 600) {
        k.crossed = false // backed up across the line: the crossing is undone
    }
}

function boxes(g, k) {
    if (k.item || k.finished) return
    for (const b of g.boxes) {
        if (b.taken > 0) continue
        if (Math.hypot(k.x - b.x, k.y - b.y) < 46 && k.v > 1) {
            const full = ITEM_TABLES[k.place] || ITEM_TABLES[3]
            // GP/MATCH only (#13434, the manual's own mode law): the coin
            // item is the road's gold economy, and the arena fields no gold —
            // the battle's table never hands it out. The ghost rides the
            // same filter: the balloon economy is its own, and the cart's
            // Boo is a road ghost, not an arena one.
            const table = g.battle ? full.filter((t) => t !== 'coin' && t !== 'boo') : full
            b.taken = CFG.respawnBox
            k.item = table[k.boxes++ % table.length]
            // the triple shells (#11165 item 1) arrive as a volley: three
            // charges ride the item, one green shell per press (spendItem).
            if (k.item === 'tripleshell') k.triCharges = 3
            g.events.push({ e: 'pickup', who: k.name, item: k.item })
        }
    }
}

// Coins (#13249): the cart's course gold. A ROLLING kart that rolls over one
// pockets it — the purse the HUD reads and the cap the road rides. One-time
// per race: the original's coins do not respawn. The gold is a gift, not a
// hazard: the star aura and the leap do not skip it, and a parked kart is
// untouched (the v gate, the slicks' own law).
function coins(g, k) {
    if (k.finished || k.out) return
    if (k.v <= 0.5) return
    for (const c of g.coins) {
        if (c.taken) continue
        if (Math.hypot(k.x - c.x, k.y - c.y) < CFG.coinR) {
            c.taken = 1
            k.coins++
            g.events.push({ e: 'coin', who: k.name, n: k.coins })
        }
    }
}

// Oil slicks (#11165 item 6): the original's courses carry hazards — oil
// that spins you out. The law is the peel's: a ROLLING kart that touches a
// stain spins; the star aura and the leap ride over (the immunities
// ordnance holds); a parked kart is untouched. The oil grips ONCE per pass:
// slickCd outlasts the spin plus the slide, so a kart swirling inside a
// stain is never re-caught by it — a fast kart's spin circle is narrower
// than the stain, and without the cooldown it would re-trigger until the
// spin bled the speed out (the spin-lock law).
function slicks(g, k) {
    if (k.finished || k.v <= 1) return
    if (k.spinT > 0 || k.starT > 0 || k.featherT > 0 || k.airT > 0 || k.booT > 0) return
    if (k.slickCd > 0) return
    for (const s of g.trk.SLICKS) {
        if (Math.hypot(k.x - s.x, k.y - s.y) < s.r) {
            k.slickCd = CFG.slickCd
            spin(k, g, 'slick', null)
            return
        }
    }
}

// Zippers (#11411 stage 2): the castle's wall-riding boost strips — the
// dash panels' hotter cousins. The law is the panel's: a ROLLING kart inside
// the strip (arc window + lateral half-width) fires a boost stronger than any
// dash panel (zipBoost 75 over the panel's 55), the same gate (boostT < 40 —
// a big boost is never overwritten), a parked kart is untouched. An
// interpretation, documented: the strip's pull IS its boost — the original's
// wall-magnetism is the forward fire, our own; the ramp's air law waits with
// stage 3. Placement rides OFF the certified line's envelope (track.js — the
// WIN gate measures the threading), so the pinned streams stand: the human
// line rides the rim, the proven paces never touch one.
// The ramp (#11411 stage 3): the castle's launch wedge — the cart's ramps
// the stage-2 comment deferred ("the ramp's air law waits with stage 3").
// The law is the feather's family: a ROLLING kart at launch speed or faster
// over the wedge's arc window + lateral half-width leaves the ground on a
// deterministic sine arc (the renderer reads airT the way it reads hopT and
// featherT); while the arc lives the kart is AIRBORNE — slicks, burrows,
// shells and peels pass underneath — and rival karts still collide (the
// jump is short and low: a leap over the traffic is the feather's gift, the
// wedge's is the air; documented interpretation). Launch sets rampCd so a
// slow landing inside the window is not re-launched (the slickCd's own
// law); a popping kart does not launch (hopT gate) and a spinning one
// cannot. Placement rides the road (track.js rampDefs); the zone is audited
// clear of slicks, burrows, boxes, dash panels, zippers, Thwomps and the
// grid footprint by kartcheck, and the arc changes no motion, so the pinned
// streams stand byte-identical with the wedge ON the racing line.
function rampZones(g, k) {
    if (k.finished || k.out || k.v < CFG.rampLaunchV) return
    if (k.spinT > 0 || k.hopT > 0 || k.airT > 0 || k.rampCd > 0) return
    const R = g.trk.RAMPS
    if (!R || !R.length) return
    const s = g.trk.pts[k.idx].s
    const n = g.trk.nearest(k.x, k.y, k.idx)
    for (const r of R) {
        if (s > r.s0 && s < r.s1 && Math.abs(n.lat - r.lat) < CFG.rampHalf) {
            k.airT = CFG.rampDur
            k.rampCd = CFG.rampCd
            g.events.push({ e: 'launch', who: k.name })
            return
        }
    }
}

function zippers(g, k) {
    if (k.finished || k.v < 1) return
    const Z = g.trk.ZIPPS
    if (!Z || !Z.length) return
    const s = g.trk.pts[k.idx].s
    const n = g.trk.nearest(k.x, k.y, k.idx)
    for (const z of Z) {
        if (s > z.s0 && s < z.s1 && Math.abs(n.lat - z.lat) < CFG.zipHalf) {
            if (k.boostT < 40) { k.boostT = Math.max(k.boostT, CFG.zipBoost); g.events.push({ e: 'zip', who: k.name }) }
            return
        }
    }
}

// Thwomps (#11411 stage 2): the keep's hammering stone. A block that hangs
// over the track on its own clock — the cycle is a PURE function of
// g.tick + phase (the renderer reads this same export, so a replayed attract
// demo slams identically) — and slams: hover for period - thwompDown ticks,
// drop in thwompSlam, rest grounded thwompDown - thwompSlam. The crush fires
// ONCE per landing, on the first grounded tick: a ROLLING kart within
// thwompR is crushed into a spin (the slick's own law — the star aura, the
// leap and the spin ride past, a parked kart is untouched). The hammer IS
// the mechanic: the block never drags, and the landing thud is the castle's
// own voice (an ambient event, not a player-feedback tone).
export function thwompCycle(tick, phase, period) {
    const c = ((tick + phase) % period + period) % period
    const hover = period - CFG.thwompDown
    const land = hover + CFG.thwompSlam
    return {
        c,
        drop: c < hover ? 0 : Math.min(1, (c - hover) / CFG.thwompSlam),
        grounded: c >= land,
        justLanded: c === land,
    }
}

function thwompsStep(g) {
    const TW = g.trk.THWOMPS
    if (!TW || !TW.length) return
    for (const tw of TW) {
        const cyc = thwompCycle(g.tick, tw.phase, tw.period)
        if (!cyc.justLanded) continue
        g.events.push({ e: 'thwompland', who: tw.id })
        for (const k of g.karts) {
            if (k.out || k.finished || k.v <= 1 || k.spinT > 0 || k.starT > 0 || k.featherT > 0 || k.airT > 0) continue
            if (Math.hypot(k.x - tw.x, k.y - tw.y) < CFG.thwompR) spin(k, g, 'thwomp', null)
        }
    }
}

// Gophers (#11411): the original drops gophers that ride your kart until you
// shake them off with L/R — the README honest gap this closes. The law is the
// slick's: a ROLLING kart within grab range of a waiting burrow is grabbed;
// the star aura, the leap and the spin ride past (the immunities ordnance
// holds); a parked kart is untouched. PLAYER-ONLY by the issue's own words
// ("ride YOUR kart") — the CPU field never carries one, so the certified
// streams keep their shape; the burrows ride OFF the certified line's
// envelope (track.js placement — the WIN gate measures the threading), and
// the planner still mashes the shake law if one ever lands (planner.js). The
// ride drags the road cap
// (drive's gopherSlow); the shake is ALTERNATING L/R — gopherShakes sign
// flips throw the gopher, holding one direction does nothing (the mash IS the
// mechanic). A spin-out or the leap's pop throws the rider too — the gopher
// cannot hold on in a swirl or in mid-air. The burrow rests gopherCd ticks
// after a throw before it waits again.
function throwGopher(g, gp, P) {
    gp.state = 'lurk'; gp.rider = null; gp.cd = CFG.gopherCd
    P.gopherOn = false; P.gopherShakes = 0; P.gopherSteer = 0
    g.events.push({ e: 'gopheroff', who: P.name })
}

function gophersStep(g, inp, K = g.karts[0]) {
    // #11411 MATCH RACE: the burrows read whichever human rides — the
    // default call is the shipped player law, byte-identical (solo never
    // passes a second kart), and the 2P race runs the same law a second
    // time for karts[1]. A gopher aboard ANOTHER kart is that kart's
    // problem: the rider guard below keeps the second pass honest.
    const P = K
    for (const gp of g.gophers) {
        if (gp.cd > 0) { gp.cd--; continue }
        if (gp.state === 'lurk') {
            if (P.finished || P.v <= 1 || P.spinT > 0 || P.starT > 0 || P.featherT > 0 || P.airT > 0) continue
            if (Math.hypot(P.x - gp.x, P.y - gp.y) < CFG.gopherGrabR) {
                gp.state = 'ride'; gp.rider = P.name
                P.gopherOn = true; P.gopherShakes = 0; P.gopherSteer = 0
                g.events.push({ e: 'gopheron', who: P.name })
            }
        } else if (gp.state === 'ride') {
            if (gp.rider !== P.name) continue
            // the swirl and the leap throw the rider — a gopher cannot hold on
            // in a spin or ride the pop's arc (the immunity family's own escape)
            if (P.spinT > 0 || P.finished || P.featherT > 0 || P.airT > 0) { throwGopher(g, gp, P); continue }
            const steer = typeof inp.steer === 'number' ? inp.steer : ((inp.l ? -1 : 0) + (inp.r ? 1 : 0))
            const sgn = Math.sign(steer)
            if (sgn !== 0) {
                if (P.gopherSteer !== 0 && sgn !== P.gopherSteer) {
                    P.gopherShakes++
                    if (P.gopherShakes >= CFG.gopherShakes) { throwGopher(g, gp, P); continue }
                }
                P.gopherSteer = sgn
            }
        }
    }
}

function cpuInput(g, k) {
    const inp = { u: true, d: false, l: false, r: false, drift: false, item: false }
    if (g.phase !== 'race') return inp
    const T = g.trk
    const look = 4 + Math.round(k.v * 2.6)
    const t = T.pts[(k.idx + look) % T.N]
    const kmax = T.aheadK((k.idx + look) % T.N, look + 6)
    // the apex line, capped by how far the target actually is: an 75 px
    // offset on a target 34 px away asks for a 70-degree heading — the
    // front row launched sideways every race and crawled there (grip is
    // v/2.2, so yaw dies near standstill). A low-speed kart may only aim
    // as far sideways as the road ahead can absorb.
    const arc = look * (T.len / T.N)
    let lat = -Math.sign(t.k) * Math.min(75, Math.abs(t.k) * 6.5e4)
    lat = Math.max(-arc * 0.3, Math.min(arc * 0.3, lat))
    const tx = t.x + Math.cos(t.a + Math.PI / 2) * lat
    const ty = t.y + Math.sin(t.a + Math.PI / 2) * lat
    const want = Math.atan2(ty - k.y, tx - k.x)
    const da = wrap(want - k.a)
    if (da < -0.02) inp.l = true
    if (da > 0.02) inp.r = true
    // bravery scales with skill: one flat fear constant for every CPU was
    // the real pack-sorter — it walked them ALL into corners 12% under the
    // player's line whatever the skill scalar said. Now skill decides who
    // attacks the apex and who coasts, and top speed is the difference.
    const fear = k.skill * 0.0492
    // the driver's seat (#11384): the brake scales with the weight class —
    // a heavy CPU carries its top speed instead of braking it away. The
    // fear law (bravery) stays skill's alone.
    const vmax = Math.min((CCS[g.cc] || CCS[1]).top * k.skill * k.topMul, fear / Math.max(kmax, 9e-4))
    if (k.v > vmax + 0.4) { inp.d = true; inp.u = false }
    if (Math.abs(k.steerVis) > 0 && Math.abs(da) > 0.2 && k.v > 5) inp.drift = true
    if (k.item) {
        if (k.item === 'mushroom') inp.item = true
        else if (k.item === 'shell') {
            for (const o of g.karts) {
                if (o === k || o.finished || o.out) continue
                const dd = Math.hypot(o.x - k.x, o.y - k.y)
                if (dd < 1000 && Math.abs(wrap(Math.atan2(o.y - k.y, o.x - k.x) - k.a)) < 0.32) { inp.item = true; break }
            }
        } else if (k.item === 'redshell') {
            // the pursuit missile needs no steady aim — it curves after its
            // lock. Fire it at whoever is ahead within the green shell's
            // reach law; the homing does the aiming (#11170).
            for (const o of g.karts) {
                if (o === k || o.finished || o.out) continue
                if (progress(o, g.trk) > progress(k, g.trk) && Math.hypot(o.x - k.x, o.y - k.y) < 1000) { inp.item = true; break }
            }
        } else if (k.item === 'star') {
            // the star needs no aim — it is a shield and a club. Spend it
            // the instant it lands, in the traffic it was rolled in (#11179,
            // the mushroom's rude-neighbour law).
            inp.item = true
        } else if (k.item === 'lightning') {
            // the equalizer needs no aim either — it shrinks the whole pack
            // regardless of where anyone is (#11165 item 1). Spend it the
            // instant it lands: a CPU holding lightning is the back of the
            // grid with a verdict.
            inp.item = true
        } else if (k.item === 'feather') {
            // the leap needs no aim — spend it the instant it lands, in the
            // traffic it was rolled in (#11165 item 1, the star's
            // rude-neighbour law).
            inp.item = true
        } else if (k.item === 'coin') {
            // the dispenser is a gift, not a weapon (#13434) — the purse
            // only ever feeds the road cap, so spend it the instant it
            // lands and keep the slot free for a tool.
            inp.item = true
        } else if (k.item === 'boo') {
            // the ghost needs no aim either (#13434) — it robs the nearest
            // holder and wraps the thief in its window. Spend it the
            // instant it lands: a CPU holding Boo is the pack's own thief
            // (the mushroom's rude-neighbour law).
            inp.item = true
        } else if (k.item === 'banana' && kmax > 0.0028) inp.item = true
    }
    return inp
}

function shellsStep(g) {
    for (const s of g.shells) {
        // the red shell steers (#11170): each tick it turns toward its lock
        // by at most homeTurn rad — the missile curves after the kart ahead,
        // it does not teleport. homeTurn outruns the track's own curvature at
        // shell speed, so it can follow the road. A lost lock (target
        // finished) rides straight, like the green shell.
        if (s.home && s.target) {
            const t = g.karts.find((o) => o.name === s.target)
            if (t && !t.finished && !t.out) {
                const da = wrap(Math.atan2(t.y - s.y, t.x - s.x) - s.a)
                s.a += Math.max(-CFG.homeTurn, Math.min(CFG.homeTurn, da))
            }
        }
        s.x += Math.cos(s.a) * s.v
        s.y += Math.sin(s.a) * s.v
        s.life--
        const near = g.trk.surfaceAt(s.x, s.y, -1)
        if (near.surf === 'wall') s.life = 0
        for (const k of g.karts) {
            // the star aura (#11179): ordnance simply cannot touch the
            // holder while the window lives — the shell flies on through,
            // the peel stays for the next kart. Invincible, not absorbing.
            // The feather's leap (#11165 item 1) reads the same: the shell
            // passes UNDERNEATH a leaping kart, it does not absorb.
            if (k.name === s.from || k.finished || k.out || k.spinT > 0 || k.starT > 0 || k.featherT > 0 || k.airT > 0 || k.booT > 0) continue
            if (Math.hypot(k.x - s.x, k.y - s.y) < CFG.hitR) { s.life = 0; spin(k, g, s.red ? 'redshell' : 'shell', s.from) }
        }
    }
    g.shells = g.shells.filter((s) => s.life > 0)
    for (const b of g.bananas) {
        for (const k of g.karts) {
            if (k.finished || k.out || k.spinT > 0 || k.starT > 0 || k.featherT > 0 || k.airT > 0 || k.booT > 0) continue   // the star aura (#11179); the leap passes over the peel (#11165 item 1); the ramp's arc the same (#11411 stage 3); the ghost passes through the road's own hazards (#13434)
            if (Math.hypot(k.x - b.x, k.y - b.y) < CFG.bananaR && k.v > 1.5) {
                b.gone = true
                const own = g.karts.find((o) => o.name === b.from)
                if (own) own.bananas = Math.max(0, own.bananas - 1)
                spin(k, g, 'banana', b.from)
            }
        }
    }
    g.bananas = g.bananas.filter((b) => !b.gone)
}

// The character weapons (#13434 gap 2): the manual's own opponent law — the
// CPU racers throw and drop their character's weapon on the road, on their
// own clock, independent of the box table ("As opponents, Bowser throws
// fireballs and Donkey Kong Jr. drops bananas… Yoshi will drop eggs… Peach
// can drop poison mushrooms which shrink other drivers"). CPU-EXCLUSIVE by
// the cart's own law — the manual's item table gives each weapon to its
// character alone ("usable only by CPU-controlled Bowser/Yoshi/Princess/
// Toad"), so the box table never rolls them for anybody and the player
// meets them as hazards, never as a tool. DK JR.'s bananas and the star's
// club are already the road's own (the box table fields bananas; the star
// is a box item), so the clock carries the four the manual names as
// opponents. A deterministic per-seat clock (no dice): each weapon
// character fires every CFG.weaponCd ticks while ROLLING on the road in a
// race — never the arena, never spun, never finished, never a human seat
// (the second human's MATCH seat is a driver, not an opponent). The
// throw-or-lay law is the cart's own (the wayalla guide's measurement):
// the weapon is THROWN forward when a human is AHEAD of the firer — it
// rides the road at the leader — and LAID behind when the firer leads, a
// trap for the chase ("If you are first, then he will throw them. If you
// are second, then he will lay it"). The fireball rides a curl — "works
// similar to a Banana Peel, but moves in a circular motion" — a constant
// turn per fireball, the firer's seat choosing the hand; the laid forms
// simply sit (the egg's "little hops" are render-only chrome). The road
// keeps its own landfill law: weaponCap live weapons, the oldest goes.
// Additive state: stateHash never reads g.weapons or weaponCd — a weapon
// enters the stream only through the kart it spins, which the hash does
// read (the balloons' own additive law).
function cpuWeapons(g) {
    if (g.battle || g.phase !== 'race') return
    for (let i = 1; i < g.karts.length; i++) {
        const k = g.karts[i]
        if (k.isPlayer || k.finished || k.out || k.spinT > 0) continue
        const kind = WEAPON_KINDS[k.name]
        if (!kind) continue
        if (--k.weaponCd > 0) continue
        k.weaponCd = CFG.weaponCd[k.name]
        if (k.v < CFG.weaponMinV) continue
        // the throw-or-lay law: a human ahead of the firer takes the thrown
        // form; otherwise the weapon is laid behind as a chase trap.
        const thrown = g.karts.some((o) => o.isPlayer && !o.finished && !o.out &&
            progress(o, g.trk) > progress(k, g.trk))
        const w = { kind: WEAPON_KINDS[k.name], from: k.name, thrown, life: 0, grace: CFG.weaponGrace }
        if (w.kind === 'poison') {
            // the stationary trap, dropped under the banana's own law —
            // behind the firer, where the chase runs.
            w.x = k.x - Math.cos(k.a) * 34; w.y = k.y - Math.sin(k.a) * 34
            w.life = CFG.weaponLaidLife
        } else if (thrown) {
            w.x = k.x + Math.cos(k.a) * 30; w.y = k.y + Math.sin(k.a) * 30
            w.a = k.a
            if (w.kind === 'fireball') {
                // the curl: a constant turn per fireball — the seat's parity
                // chooses the hand, no dice. The fireball rides its arc at
                // fireballV; the egg rides straight at eggV.
                w.v = CFG.fireballV; w.turn = (i % 2 ? 1 : -1) * CFG.fireballTurn
                w.life = CFG.fireballLife
            } else {
                w.v = CFG.eggV; w.life = CFG.eggLife
            }
        } else {
            // laid: the fireball and the egg both sit behind the firer, the
            // banana's drop law — a trap for whoever chases.
            w.x = k.x - Math.cos(k.a) * 34; w.y = k.y - Math.sin(k.a) * 34
            w.life = CFG.weaponLaidLife
        }
        g.weapons.push(w)
        while (g.weapons.length > CFG.weaponCap) g.weapons.shift()
        g.events.push({ e: 'weapon', kind: w.kind, who: k.name, thrown })
    }
}

// The weapons' own step: the moving forms ride (the fireball curling, the
// egg straight), the wall law ends a moving form the shells obey, and the
// hit law is the peel's — a ROLLING kart that touches spins (the fireball
// and the egg) or shrinks (the poison). The star aura, the leap, the arc
// and the ghost's invisibility ride over it; a spinning kart is never
// re-caught (the spin-lock law). The poison's own law is the manual's:
// the shrink OR the cure — a shrunk kart that touches it reverts to normal
// ("If the player already is shrunken down when running into the item, the
// player instead reverts back to normal size"). One hit consumes the
// weapon, the peel's law.
// WHO THE WEAPON SEEKS (#13434 gap 2, the documented interpretation): the
// cart's own throw law is player-directed — "If you are first, then he will
// throw them" — the CPU's arsenal is the PLAYER's trial. Rival karts pass
// through a weapon untouched, only a human seat (isPlayer — both seats in
// MATCH) collides. The measured reason, not just the reading: every volley
// that spins a RIVAL rewrites the pack's standings, which rewrites the
// place-weighted item tables and the coin purse downstream — a dense storm
// turned the certified line's wins into a coin flip (measured: an 8-coin
// LUIGI run overtook the player on BOWSER CASTLE at every cadence tried).
// The hazards are real — the human driver meets them every lap, shrinks
// under the poison, and a shrunk human reverts — and the harness's win
// proof stays a proof.
function weaponsStep(g) {
    for (const w of g.weapons) {
        if (w.grace > 0) w.grace-- // the newborn grace rides down while it flies
        if (w.thrown) {
            if (w.kind === 'fireball') w.a += w.turn
            w.x += Math.cos(w.a) * w.v
            w.y += Math.sin(w.a) * w.v
            w.life--
            const near = g.trk.surfaceAt(w.x, w.y, -1)
            if (near.surf === 'wall') w.life = 0
        } else {
            w.life--
        }
    }
    g.weapons = g.weapons.filter((w) => w.life > 0)
    for (const w of g.weapons) {
        if (w.grace > 0) continue // still in the firer's hands — no hit yet
        const r = w.kind === 'fireball' ? CFG.fireballR : w.kind === 'egg' ? CFG.eggR : CFG.poisonR
        for (const k of g.karts) {
            if (!k.isPlayer) continue // the pack's race is the pack's own — see above
            if (k.finished || k.out || k.spinT > 0 || k.starT > 0 || k.featherT > 0 || k.airT > 0 || k.booT > 0) continue
            if (Math.hypot(k.x - w.x, k.y - w.y) < r && k.v > 1.5) {
                if (w.kind === 'poison') {
                    if (k.smallT > 0) {
                        k.smallT = 0
                        g.events.push({ e: 'cure', who: k.name })
                    } else {
                        k.smallT = CFG.lightT
                        g.events.push({ e: 'shrink', who: k.name, by: w.from })
                    }
                } else {
                    spin(k, g, w.kind, w.from)
                }
                w.life = 0
                break
            }
        }
    }
    g.weapons = g.weapons.filter((w) => w.life > 0)
}

function kartBump(g) {
    for (let i = 0; i < g.karts.length; i++) {
        for (let j = i + 1; j < g.karts.length; j++) {
            const a = g.karts[i]; const b = g.karts[j]
            const dx = b.x - a.x; const dy = b.y - a.y
            const d = Math.hypot(dx, dy)
            if (d > 0 && d < CFG.kartR * 2) {
                // the feather's leap law (#11165 item 1): a leaping kart
                // passes OVER its rivals — no push, no speed rub, no club.
                // Two feathers pass each other; a feather over a star
                // touches nothing either (the star guards what TOUCHES its
                // holder, #11179 — a leap is not a touch).
                if (a.out || b.out || a.featherT > 0 || b.featherT > 0) continue
                const push = (CFG.kartR * 2 - d) / 2
                const nx = dx / d; const ny = dy / d
                a.x -= nx * push; a.y -= ny * push
                b.x += nx * push; b.y += ny * push
                // the coin law (#13249): a bump spends one coin apiece — the
                // manual's own figure — once per ENEMY per coinBumpCd window
                // (a long rub is one contact; a squeeze between rivals pays
                // each rival once, not the pack on a chain). The star pays
                // nothing (invincible, the club law's own spirit); the arena
                // fields no coins, so the purse law never rides the balloons.
                if (!g.battle
                    && g.tick - a.bumpPairAt[j] >= CFG.coinBumpCd
                    && g.tick - b.bumpPairAt[i] >= CFG.coinBumpCd) {
                    a.bumpPairAt[j] = g.tick; b.bumpPairAt[i] = g.tick
                    if (a.starT <= 0 && a.coins > 0) a.coins -= CFG.coinBumpCost
                    if (b.starT <= 0 && b.coins > 0) b.coins -= CFG.coinBumpCost
                    // the manual's shield half (#13420): a zero-purse kart
                    // SPINS OUT when an enemy's contact is HARD. The scout
                    // measured the ungated shape — our contacts are continuous
                    // rubs, so the empty-purse spins cascaded and every
                    // course's certified win flipped. The original's contacts
                    // were BOUNCES, so the spin rides only a real impact: the
                    // two karts' normal CLOSING speed at the contact tick must
                    // reach coinBumpSpinV. The pack running abreast carries
                    // almost no normal speed and pays nothing; a rear-end hit
                    // or a head-on clash does. The cascade stays dead on two
                    // more legs: a spun kart decelerates to a crawl, so the
                    // pair's next contact is soft (the gate shut), and
                    // spin()'s own guard (already-spinning) holds the line —
                    // one impact, one spin, per coinBumpCd window per enemy.
                    // The star is never spun and never spins by this law (the
                    // club law owns its contacts); a spinning rival hits soft
                    // and spins nobody.
                    const vaN = Math.cos(a.a) * a.v * nx + Math.sin(a.a) * a.v * ny
                    const vbN = Math.cos(b.a) * b.v * nx + Math.sin(b.a) * b.v * ny
                    if (vaN - vbN >= CFG.coinBumpSpinV) {
                        if (a.coins <= 0 && a.starT <= 0 && a.spinT <= 0 && b.starT <= 0 && b.spinT <= 0) spin(a, g, 'bump', b.name)
                        else if (b.coins <= 0 && b.starT <= 0 && b.spinT <= 0 && a.starT <= 0 && a.spinT <= 0) spin(b, g, 'bump', a.name)
                    }
                }
                // a side swipe shaves a slice of the SPEED DELTA, not a
                // clamp to the average: the old rule dropped the faster
                // kart to the slower one's pace every tick of contact, so
                // the pack welded into a queue and P5 could never climb
                // out of traffic — but karts do slow when they rub
                const dv = Math.abs(a.v - b.v)
                if (a.v > b.v) a.v -= dv * 0.04; else b.v -= dv * 0.04
                // the star's contact law (#11179): a star-powered kart spins
                // any rival it touches out of the race — the invincibility is
                // a club, not just a shield. Two stars rub: neither spins.
                // spin() holds its own guards (already-spinning, finished).
                if (a.starT > 0 && b.starT <= 0) spin(b, g, 'star', a.name)
                else if (b.starT > 0 && a.starT <= 0) spin(a, g, 'star', b.name)
            }
        }
    }
}

export function step(g, inp, inp2) {
    g.tick++
    if (g.end) return
    const P = g.karts[0]
    if (g.phase === 'count') {
        // #7018 — the marquee teaches "HOLD X AT 3-2-1 = ROCKET", so the
        // rocket is a hold, not a latch: an accidental tap used to buy the
        // same boost as a deliberate hold through GO. The gas must still be
        // on at the tick GO fires. Player-only — the CPUs never set the
        // rocket and planner.js gasses nothing during the count, so every
        // pinned stream (demo, proven win, seeds) is byte-identical.
        const held = !!(inp && (inp.u || (typeof inp.thr === 'number' && inp.thr > 0)))
        const prev = Math.ceil(g.count / 60)
        g.count--
        const now = Math.ceil(g.count / 60)
        if (now !== prev && now > 0) g.events.push({ e: 'count', n: now })
        if (g.count <= 0) {
            g.phase = 'race'
            g.events.push({ e: 'go' })
            for (const k of g.karts) k.lapStart = g.tick
            g.rocket = held
            if (g.rocket) { P.boostT = CFG.rocketT; g.events.push({ e: 'rocket', who: 'PLAYER' }) }
            // #11411 MATCH RACE: the second human's rocket is the same
            // hold law on their own gas — the boost is silent to the fx
            // layer (which reads the PLAYER's events), but the launch is
            // real. Solo never carries inp2: this branch cannot run.
            if (g.twoP && inp2) {
                const K2 = g.karts[1]
                if (inp2.u || (typeof inp2.thr === 'number' && inp2.thr > 0)) {
                    K2.boostT = CFG.rocketT
                    g.events.push({ e: 'rocket', who: K2.name })
                }
            }
        }
    }
    const locked = g.phase !== 'race'
    const pin = locked ? {} : inp || {}
    // Digital keys always normalise to 0/1 booleans; analog fields (steer/thr/
    // brk, #290 step 4) pass through untouched when present.
    const pd = { u: !!pin.u, d: !!pin.d, l: !!pin.l, r: !!pin.r, drift: !!pin.drift }
    if (typeof pin.steer === 'number') pd.steer = pin.steer
    if (typeof pin.thr === 'number') pd.thr = pin.thr
    if (typeof pin.brk === 'number') pd.brk = pin.brk
    // #11411 MATCH RACE: the second human's pin rides the SAME normalisation
    // law as P1's — and the same lock law (locked zeroes it, exactly like
    // pd). null whenever the race is not a two-player one, so the CPU loop
    // below runs byte-identical for every pinned stream.
    let pd2 = null
    let pin2 = null
    if (g.twoP && inp2) {
        pin2 = locked ? {} : inp2
        pd2 = { u: !!pin2.u, d: !!pin2.d, l: !!pin2.l, r: !!pin2.r, drift: !!pin2.drift }
        if (typeof pin2.steer === 'number') pd2.steer = pin2.steer
        if (typeof pin2.thr === 'number') pd2.thr = pin2.thr
        if (typeof pin2.brk === 'number') pd2.brk = pin2.brk
    }
    drive(g, P, pd)
    if (pin.item && g.phase === 'race') spendItem(g, P)
    for (let i = 1; i < g.karts.length; i++) {
        const k = g.karts[i]
        // BALLOON BATTLE (#11411): an OUT kart is never driven again — no
        // CPU input, no item spend. The seat keeps its index; the arena
        // does not.
        if (k.out) continue
        if (i === 1 && pd2) {
            // the second human's seat: karts[1] stops being a CPU and rides
            // pd2 — same drive(), same item law, same lock.
            drive(g, k, pd2)
            if (pin2.item && g.phase === 'race') spendItem(g, k)
            continue
        }
        const ci = cpuInput(g, k)
        if (locked) ci.u = false
        drive(g, k, ci)
        if (ci.item && g.phase === 'race') spendItem(g, k)
    }
    for (const k of g.karts) {
        // BALLOON BATTLE (#11411): an OUT kart banks no checkpoints, picks
        // up no box, rides no slick — it is gone, and the frozen position
        // is its final resting place.
        if (k.out) continue
        checkpoints(g, k, k.lastS)
        k.lastS = g.trk.pts[k.idx].s
        dashPanels(g, k)
        boxes(g, k)
        coins(g, k)
        slicks(g, k)
        zippers(g, k)
        rampZones(g, k)
    }
    // the burrows read the player's live input for the shake law (#11411) —
    // pd is the normalized player pin, the same figure drive() just rode.
    // MATCH RACE runs the same law for the second human's pin.
    gophersStep(g, pd)
    if (pd2) gophersStep(g, pd2, g.karts[1])
    // the castle's hammering stone (#11411 stage 2): a world law on the sim's
    // own clock — once per tick, after the karts have moved, like shellsStep.
    thwompsStep(g)
    for (const b of g.boxes) if (b.taken > 0) b.taken--
    shellsStep(g)
    // the character weapons' own clocks (#13434 gap 2): fire, then ride —
    // once per tick, after the karts have moved, like shellsStep.
    cpuWeapons(g)
    weaponsStep(g)
    kartBump(g)
    rank(g)
    // BALLOON BATTLE (#11411): the arena's own end law — the lap flag is
    // suppressed (checkpoints), so the battle ends on balloons alone: last
    // kart standing wins, a popped player loses. The GP law below stands
    // byte-identical for every non-battle mode (g.battle false never
    // enters this branch).
    if (g.battle && !g.end) {
        if (P.out) {
            g.end = 'lose'
            g.events.push({ e: 'end', place: P.place, t: g.tick, battle: true })
        } else if (g.karts.every((o) => o === P || o.out)) {
            g.end = 'win'
            g.events.push({ e: 'end', place: 1, t: g.tick, battle: true })
        }
    }
    // MATCH RACE ends on the FIRST human to the flag (the solo law, one
    // seat wider): the place chip still reads P1's, and the end card reads
    // the two humans' finish times itself.
    const playerDone = P.finished || (g.twoP && g.karts[1].finished)
    if (playerDone && !g.end) {
        g.end = P.place === 1 ? 'win' : 'lose'
        g.events.push({ e: 'end', place: P.place, t: P.finishT })
    }
    g.events.splice(0, Math.max(0, g.events.length - 300))
}

export function stateHash(g) {
    let h = 2166136261
    const mix = (n) => { h ^= Math.round(n * 100) & 0xffffffff; h = Math.imul(h, 16777619) }
    mix(g.tick); mix(g.phase === 'race' ? 1 : 0)
    for (const k of g.karts) { mix(k.x); mix(k.y); mix(k.a); mix(k.v); mix(k.lap); mix(k.place); mix(k.item ? 1 : 0) }
    mix(g.shells.length); mix(g.bananas.length)
    // g.weapons, booT and weaponCd are additive state (#13434): the hash
    // never reads them — a weapon enters the stream only through the kart
    // it spins, which the mix above does read (the balloons' own law).
    return (h >>> 0).toString(16)
}

export function fmtTime(ticks) {
    const s = ticks / 60
    const m = Math.floor(s / 60)
    const r = s - m * 60
    return `${m}:${r.toFixed(2).padStart(5, '0')}`
}
