// sim.js — DOUBLE DRAGON S1 "Walnuts Street" — the pure brawler engine.
// DOM-free: Node (ddragoncheck) and the browser shell share THIS truth.
// Determinism law: every sim random derives from the seed (mulberry32);
// Math.random() may only feed juice in the shell (particles, shake).
//
// The spec (issue #2807, the original: Technōs arcade 1987):
//  - belt-scroll brawl with a depth axis (8-way walk, y = depth, draw order)
//  - weighted strikes: punch / kick / jump kick; stagger, knockdown, get-up
//  - the signature spin back-heel when surrounded
//  - one hit costs Billy a life (arcade lethal); 3 lives, respawn i-frames
//  - stick pickup extends reach and damage
//  - waves: Williams goons -> Amons (one armed) -> Abobo mini-boss
// S2 (the weapons wall, #2807): thrown knives (reusable steel), the whip
// (long multi-hit lash), smashable barrels (solid props hiding a weapon),
// one weapon in hand — contextual PUNCH: bare jab / knife throw / whip lash.
// S3 (the hideout, #2807): a second stage — the industrial yard. Knife-casting
// Williamses turn the weapons wall against you; the arcade's stage-2 boss
// Williams duels with steel; and Marian waits tied at the yard's end — the
// rescue that ends the run-loop (score carried, arcade continuation law).

export const W = 320
export const H = 224
export const DEEP_TOP = 132   // far edge of the street band (feet y)
export const DEEP_BOT = 206   // near edge of the street band
export const STAGE_W = 960     // three screens to the clear
export const PROPS_DEPTH = DEEP_BOT + 4 // foreground props sit nearer than the fight band

// #12691: the stage-1 billboard building — the arcade's two-level fight. The
// facade at FACADE_Y splits the street band: behind it a 26px alley, in front
// the 48px sidewalk; the building footprint itself is solid street ground.
// The roof is the SAME footprint lifted by ROOF_Z via the z channel (screen y
// = y − z), walkable band DEEP_TOP..FACADE_Y−4. The ladder at LADDER_X is the
// only way down; the roof edges are solid.
export const ROOF_X0 = 560
export const ROOF_X1 = 760
export const FACADE_Y = 158    // facade line: street y ≥ FACADE_Y is in front of the wall
export const ROOF_Z = 44       // the lift from street to roof (z channel)
export const LADDER_X = 566    // the wood's center line (left edge of the footprint)
export const LADDER_TOL = 5    // grab tolerance around the wood

export const CFG = {
    walkSpeed: 1.2,
    deepSpeed: 0.9,
    jumpV: 4.7,
    jumpG: 0.23,
    punch: { startup: 4, active: 4, recover: 6, reach: 15, depth: 7, dmg: 1 },
    kick: { startup: 6, active: 5, recover: 8, reach: 21, depth: 7, dmg: 2 },
    stickPunchReach: 23,
    stickKickReach: 27,
    stickDmg: 2,
    spin: { total: 26, reach: 24, dmg: 2 },
    jumpKickDmg: 3,
    hitstun: 14,          // enemy stagger on a non-knockdown hit
    downTime: 44,         // ticks flat on the street
    // #3005 idle seat (Jon's #2908/#2930 — "yes cpu takes over"): a human-
    // held red seat whose P2 input goes silent for 5 s of world time hands
    // Jimmy back to dragonBrain; any later live pad2 re-seats the friend.
    seatIdle: 300,
    // #2935 weight-true knockback: a landed blow imparts velocity scaled by
    // the strike's weight and the man's mass, decaying with friction. x-only
    // (the depth axis stays the dodge answer); props hold (blocked(), no
    // k-slip — a shoved body never changes lanes). A bare jab travels about
    // what the old uniform shuffle did (5-6 px — law-neutral); the weight is
    // in the heavier strikes: kick, spin, jump kick, and the down-slide.
    knock: {
        punch: 0.75, kick: 2.25, jumpkick: 3.0, spin: 1.8, whip: 0.85, stomp: 0, // the foot pinning a downed man holds him — it does not shove him
        uppercut: 1.8,   // #8288: the finisher's rise — a rising blow shoves harder than the jab that built it
        elbow: 1.0,      // #8288: the sweep's shove — a shade past the jab, under the boot
        spinkick: 3.0,   // #8314: the spin kick's shove — it IS the air kick's press, so it carries the jump kick's weight (#2935's ladder reads through it)
        headbutt: 2.0,   // #8314: the crown's shove — a committed lunge's weight
        prop: 2.4,      // #7775 gap 3: a heavy hurled at a man shoves like a kick's parent — heavier than the boot, lighter than the fall
        bat: 1.8,       // #7775 gap 3: the table's swing — a solid shove between the whip's snap and the prop's weight
        dynamite: 3.2,  // #7775 gap 3: the blast throws a man — harder than any kick's parent
        stickMul: 1.3,   // steel adds bite to every pushed pound
        downMul: 1.15,   // a knockdown skids further than the man was rocking
        friction: 0.86,  // total travel ≈ v * friction / (1 - friction) ≈ 6.1 v
        downFriction: 0.62, // the asphalt catches a flat body FAST: a knockdown
                            // skids short and sharp (~1.6 v) — long enough to
                            // read as thrown down, short enough that the classic
                            // stomp-the-downed-man beat still reaches him
        min: 0.06,       // below this the slide is sub-pixel — call it rest
        mass: { williams: 1, amon: 1.15, abobo: 1.7, duel: 1.35, chief: 1.3, foreman: 1.1,
            // #7775 the roster: the whip woman is light on her feet, the
            // heavy-thrower is a mountain, the green giant rocks less than
            // the fat one (he is lighter, not softer)
            linda: 0.9, roper: 1.5, mibobo: 1.45,
            // #7775 the twins: giant-family weight between the green giant and
            // the fat man — the pair barely rocks
            zack: 1.55, jack: 1.55,
            // #11122: BOLO — the cabinet's Mission-1 boss, the strongest
            // strongman on the shelf: heavier than the fat man, not lighter
            bolo: 1.85,
            // #7775 the rival: a fighter's weight — he rocks like the champion
            jeff: 1.2 },
    },
    getupTime: 22,        // then this many ticks of enemy i-frames
    respawnIFrames: 100,
    // #9084: the breath after a surviving gauge hit — the flicker window that
    // keeps a surround from eating the meter on consecutive ticks. Shorter
    // than the respawn mercy (100), longer than a grip escape (24): one unit
    // per beat, the cabinet's one-at-a-time cadence (#8969's five chances).
    hitIFrames: 36,
    // #2874 first-timer readability: a life costs a VISIBLE beat — the seat
    // is knocked flat where it fell, then remounts at the usual spawn with
    // the old flicker. The HUD answers a loss with a blinking LIVES tag.
    respawnKnock: 36,
    livesFlash: 90,
    tipHold: 300,
    grabRange: 15,
    grabEscape: 3,        // presses to break free
    grabTimeout: 52,      // ticks held before the thug's knee lands (a life)
    // --- #8288: the dragons' close play — the grapple game. The arcade's
    // grab was never a button: you WALKED a leaning man into your hands. ---
    closePlay: {
        gripRange: 12,    // the walk-in window — contact, not reach (the snap is the hair-grab pulling him in)
        hold: 90,         // ticks of grip before the man slips free into a stagger
        kneeDmg: 1,       // one knee — the man reels in the hold, the hold holds
        knees: 3,         // knee him THREE times — then the punch IS the shoulder
        kneeTotal: 9,     // the knee's beat: the blow lands on tick 2, the grip reclaims at 9
        shoulderWind: 5,  // the shoulder's read — the man leaves the hands on this tick
        shoulderTotal: 12,// the throw's pose holds a beat past the release
        throwDmg: 2,      // the shoulder's impact
        throwSpeed: 4.6,  // the hurl's velocity — divided by the man's MASS (#2935's weight law rides the arm: the giant flies short)
        throwFriction: 0.88, // the flight's glide — a thrown body travels (~7× v) and lands flat
        // #9355 (#7775 gap 4): the suplex — the arcade's other half of the
        // grapple. A inside the grip is the lift: the man rises overhead, the
        // dragon hangs, and the slam hurls him BEHIND him on his head. Lift +
        // hang are the commitment (the grip is locked, the man is helpless —
        // total damage for total exposure); the slam is the payoff. dmg 5
        // one-shots the light carriers (Williams 4, Linda 5) and leaves the
        // heavy flying on a thread (Amon 6); mass divides the hurl like the
        // shoulder's own.
        suplex: { lift: 6, arch: 8, total: 26, dmg: 5, flight: 5.0 },
        crossDmg: 1,      // a standing man the flight crosses takes one knockdown blow, once each
        crossReach: 9,    // the crossing's x-window — the body is a lane event
        chainWindow: 40,  // a hot punch chain cools after this many ticks without a landed punch
        chainFinish: 3,   // three landed punches — the next press is the uppercut that finishes them
        uppercut: { startup: 5, active: 4, recover: 10, reach: 16, dmg: 2 }, // the finisher: a rising strike that KNOCKS DOWN
        elbow: { startup: 3, active: 4, recover: 6, reach: 15, depth: 8, dmg: 2 }, // jump + punch — the close sweep that strikes BEHIND
        // #8314: the tail — the spin as a press, and the head-butt.
        spinkick: { startup: 3, active: 8, recover: 8, reach: 20, depth: 10, dmg: 3 }, // jump + kick — the air kick's press reborn as the spin: radial, both ways, KD; dmg 3 = the boot's air weight (#2935 reads through it)
        headbutt: { hit: 6, total: 24, reach: 13, depth: 8, dmg: 2 }, // double-tap — the crown's forward window; the miss's punish is the long recover
        tapWindow: 13,    // two presses of one direction inside this many ticks = the butt
    },
    // #11139 item 1: the giant-family rag-doll toss — abobo/bolo/mibobo grab
    // the air and throw you across the floor like baggage. Additive to #7775's
    // settled hold-and-knee (a separate wind-up → release pair of states, its
    // own range/cooldown, never touching the grab flow).
    giantToss: {
        range: 26,        // reach of the grabbing arms (grab is 15 — no overlap)
        wind: 26,         // telegraph: arms up, body cocked — the window to jump out
        dmg: 2,           // the landing blow
        tumble: 30,       // ticks sprawled on the floor after the landing
        cool: 240,        // ticks between one giant's tosses
        lift: 4.2,        // launch vertical (normal jump is 4.7 — a toss is not a jump)
        speed: 3.4,       // launch horizontal, px/tick, before friction
        friction: 0.88,   // same cloth as closePlay.throwFriction
    },
    attackersMax: 2,      // crowd law: never three at once
    lives: 3,
    // #8994 gap 2: the cabinet paid lives by points — the first extra at
    // 30,000, then every 60,000 (manual and StrategyWiki agree). Our board
    // is a shared co-op score, so the award lands on every seat still in
    // the run; `nextExtra` is the next threshold — sim truth, rides the hash.
    firstExtra: 30000,
    extraEvery: 60000,
    // #8969 scout: the cabinet's life gauge — five units of health per dragon
    // (the strength graph at the bottom of the screen, per the Taito manual).
    // A melee blow takes one unit, thrown steel two, a grab's beating two;
    // only the cabinet's instant-death attacks (Willy's magazine) skip the
    // meter and take the bank outright. An empty gauge costs a life, and the
    // gauge refills with it.
    gaugeUnits: 5,
    seatMelee: 1,
    seatBlade: 2,
    seatGrab: 2,
    // #8994: the cabinet's stage clock — every mission ran on a time limit
    // and the clock reaching zero cost a life (the gameplay law every source
    // repeats; the manual's screen map carries the counter). 99 = the era's
    // two-digit counter; the measured autopilot clears every stage inside
    // 78s, so the limit is a real law that never taxes honest play.
    timeLimit: 99 * 60,   // ticks at 60Hz — the seconds the cabinet gives a stage
    clearHold: 150,       // STAGE CLEAR banner ticks before the loop re-runs
    // #8399 scout: the continuation law — the cabinet's loop made each lap
    // after the rescue meaner. One multiplier per lap, capped; lap 0 is
    // exactly 1, so the first pass stays byte-identical to the table.
    loopSpeed: { mul: 0.07, cap: 4 },
    // --- S2 weapons wall (#2807) ---
    throwK: { startup: 4, total: 14 },   // PUNCH with a knife: the delivery
    knifeSpeed: 3.6,
    knifeDmg: 4,          // a thrown blade kills a Williams outright
    whip: { startup: 8, active: 8, recover: 12, reach: 34, dmg: 2, depth: 9 },
    barrelHp: 3,
    // #2819 S2 polish beats: landed steel stands in the ground for a moment
    // before it can be picked up, the whip holds a white crack-flash on the
    // tick it connects, and the wood spits its cargo with a bouncing clatter.
    knifeStick: 20,
    whipFlash: 4,
    clatterTicks: 14,
    // --- S3 the hideout (#2807) ---
    goonKnife: { windup: 16, speed: 3.0, keep: 34 },  // aimed cast; lethal on the line; #2825 thrower's distance
    // --- #7745 Willy's magazine: faster than any thrown steel, three rounds a
    // beat apart. Bullets never land as pickable steel — a casing is not a weapon.
    willyBullet: { speed: 4.6, cock: 20 },
    // --- #7775 gap 2: the roster's heavy-thrower law. A drum is heavier than
    // a blade and the read runs longer: the fetch reaches across the fight,
    // the hoist is a beat longer than a cast's cock, and the hurl walks the
    // lane slower than a cast — spent heavy is nobody's pickup (#7745's
    // casing law extended: a drum is not steel).
    roperFetch: 70,                    // px of x-window he fetches a prop across
    roperHoist: 22,                    // ticks of lift — longer read than the cast's 16
    roperThrow: { speed: 2.6, cool: 110 },  // the drum's walk + the re-load between heaves
    // --- #7775: JEFF, the rival's copy law. The buffer is the read: react is
    // the human beat before he answers, window is how long a strike stays
    // copyable, range is his own territory (he answers inside his fight, not
    // across the yard), cool is his pace between answers — one copy per
    // strike, the buffer spent on the answer.
    jeffMirror: { react: 10, window: 80, range: 44, cool: 70 },
    // #7775: the Abobo twins — the pair's own law. The VOLLEY: one charges at
    // a time; the partner holds his run-up while a charge is live (the
    // alternation IS the pair's pressure). The FURY: one falls, the other
    // answers — faster on the feet, a shorter read, a shorter rest.
    twinFury: { ticks: 240, speedAdd: 0.25, wind: 10, coolMul: 0.5 },
    // --- #7775 gap 3: props as weapons. The yard's heavies enter the fight. ---
    // The hoist ring is Roper's lean-in width (the solid ring holds a body 10+
    // off the wood, so the grab reaches from just outside it), the lift is a
    // quick grab's read, and the mass laws ride the release: ROLL kinds (the
    // street's barrel, drum, girder, press) slide the lane flat and fast; the
    // CRATE bounces — arcs, hops, spent at the third ground contact. A kicked
    // heavy runs the lane multi-hit (2 a man, once each — "runs over anyone in
    // its path"); a thrown heavy shatters where the blade sticks (3, knockdown).
    // Prop contact splinters the prop and spends the heavy (the solidity law
    // holds in the air); spent heavy is nobody's pickup (#7745's casing law).
    propHoist: { ring: 18, depth: 14, lift: 8 },  // lean-in ring + the grab's read
    propKickRing: 20, propKickDepth: 12,          // the foot's own ring
    propThrow: { startup: 6, total: 16, dmg: 3 }, // the overhead heave
    propKick: { startup: 4, total: 12, dmg: 2 },  // the foot shove
    propRollSpeed: 3.4,                           // the roll's walk — faster than a cast
    propKickSpeed: 2.7,                           // the shove is a foot's push, not an arm's
    propCrate: { vz: 2.1, kickVz: 1.1, grav: 0.23, bounce: 0.55, slow: 0.85, hops: 3 },
    propRange: 260,                               // a shove spends itself before the stage ends
    // --- #7775 gap 3: the table itself — bat, dynamite, carton, rock. ---
    // The arcade's seven-deep table (knife, dynamite, bat, whip, carton, drum,
    // rock): knife/whip/stick ride the drop, drum rides the prop, and these
    // four stand in the world as their own pickups — one per chapter, themed
    // to its place (the street's rubble, the site's powder, the floor's
    // shipping carton, the gang's own bat in the yard). The BAT is the melee
    // answer — a swing, not a throw (the beat-em-up's own law; the stick's
    // heavier cousin). The DYNAMITE is thrown and owns its blast radius —
    // contact with man or wood, the stage edge, or the fuse's end: it blows
    // (men AND seats — the dragons know where their own powder lands; #8994
    // gap 3: the blast takes health from any seat caught in it, the thrower
    // included). The ROCK rolls flat and fast ("barrels and rocks roll"),
    // single-hit, spent at
    // its first man. The CARTON arcs and hops ("crates bounce" — the crate's
    // light cousin), spent at the second contact. Spent table items are
    // nobody's pickup (#7745's casing law, extended: powder is not steel).
    bat: { startup: 6, active: 6, recover: 12, reach: 26, dmg: 4, depth: 10 },
    dynamite: { speed: 3.0, fuse: 90, blast: 34, blastDepth: 16, dmg: 6 },
    rock: { speed: 3.2, dmg: 3 },
    carton: { speed: 2.8, dmg: 2, vz: 1.7, hops: 2 },
    // --- #2944 the carrier rotation (the later arcade waves fight back) ---
    // A carried steel extends the thug's swing; the whip's snap owns a long
    // line. The windup stays the telegraph law — and the whip's is a beat
    // LONGER than a jab's, because the raised loop is the read.
    enemyStick: 7,                // goon stick: reach bonus over bare knuckles
    goonWhip: { windup: 14, min: 12 },   // min: point-blank the whip folds into a punch
    duelHp: 10, duelScore: 800, duelSpeed: 1.05, duelReach: 17,
    rescueRange: 22, rescueCuts: 2, rescueBonus: 1000, rescueCheer: 100,
    // --- #2882 chain scoring ---
    chainWindow: 180,   // a hot chain cools after this many ticks without a take (~3 s)
    chainMax: 4,        // the escalation tops out at ×4 (Abobo pays 4000 at the cap)
    // --- #2857 partner-personality juice (all render-side laws: hash-free) ---
    guardTicks: 8,      // a guardian sprint keeps its glint trail this long
    reliefTicks: 9,     // freed from a grip: arms-up relief pose
    flourishTicks: 20,  // own-hand KO: flick of the wrist, then the shoulder check
}

// --- #2891 the original's opening: the kidnapping of Marian -------------------
// Technōs 1987 opened by telling you why the fight happens: the Black Warriors
// close in on the night street, the giant takes Marian overhead, the two
// dragons charge and are swarmed — then Walnuts Street opens and you go get
// her back. This is that movie: a FIXED script riding gs.intro. It consumes
// nothing the run keeps — no gs.r, no nextId (the cast wears negative ids),
// no collisions (step() routes the whole game around it) — so the stage that
// opens after the last caption is bit-identical to a run that never played it
// (pinned: `hash` equality after the curtain). Default OFF at sim level —
// makeGame/contract/reset streams drive the law-clean run; the shell's human
// start opts in. Any input after the grace beat skips it: the movie respects
// the player, and "PRESS ANY KEY" still means play now.
export const INTRO = {
    total: 458,        // ticks of the full movie (~7.6 s; #2897: the tail walks)
    grace: 30,         // ticks before an input may skip — the start tap settles
    fleeAt: 90,        // Marian spots the gang
    grabAt: 155,       // the giant's prize
    takenAt: 300,      // "MARIAN TAKEN!" — the crime named on screen
    takenShown: 124,   // ticks the caption stands (#2897: a back-row hold)
    flash: 8,          // #2897: white frames the caption punches in on (fast decay)
    walkY: (DEEP_TOP + DEEP_BOT) / 2 | 0,   // the line the street reopens on
}

// #9299: the ending sequence — the arcade closed the run with a card between
// the cheer and the loop: the rescue, then the message the two players
// remember, then a closing card, before the street reopened faster. The card
// run opens in the clear banner's place (mode stays 'clear' — the field stays
// frozen, as the banner always held it) and yields to loopRun like the banner
// always did. Draw-only flow: `ending` is not a stateHash field, so the hash
// never hears the card (#9299's law, pinned). Any input after the grace beat
// skips the whole run — the movie's own law (#2891): the card respects the
// player, and a hand never waits on a curtain.
export const ENDING = {
    grace: 30,         // ticks before an input may skip — the cheer's hand settles
    hold: 150,         // ticks per card — the clear banner's own beat
    duel: 240,         // #11139 item 2: the drawn scene gets a longer beat —
                       // a step-in, a squabble and a settle need the room
}

// the cast: negative ids keep the game's id stream byte-clean (#2891).
const mkIntroGoon = (id, kind, x, y) => ({
    id, kind, x, y, face: -1,
    hp: ENEMY_DEF[kind].hp, state: 'walk', stateT: 0, anim: 0,
    hasStick: false, stickDropped: false, hasKnife: false,
    attackCooldown: 1e9, inv: 0, spinHit: false, wob: 0, kb: 0,
})

// seed the movie: cast and victim stand by off-frame, stage 1 fresh.
function armIntro(gs) {
    gs.intro = {
        t: 0, takenT: 0, flashT: 0,
        marian: { x: 300, y: 160, grabbed: false, lift: 0, bubble: 0, scared: false, anim: 0 },
        goons: null,   // filled below; the script holds direct links
    }
    const g = [
        mkIntroGoon(-1, 'williams', 330, 168),
        mkIntroGoon(-2, 'amon', 330, 178),
        mkIntroGoon(-3, 'williams', 330, 158),
        mkIntroGoon(-4, 'abobo', 330, 172),
    ]
    gs.intro.goons = g
    gs.enemies.push(...g)
}

// the curtain: reset the street to exact spawn truth — same x/y/face/i-frames
// makeFighter gives, zero residue (tick is rewound so the run that watched the
// movie is bit-identical to the run that skipped everything).
export function endIntro(gs) {
    gs.intro = null
    gs.enemies.length = 0
    for (const p of fighters(gs)) {
        p.x = p.tag === 'billy' ? 24 : 40 // #10252: the cabinet's spawn order — P1 (Billy) left, P2 (Jimmy) right
        p.y = INTRO.walkY
        p.face = 1; p.z = 0; p.zv = 0
        p.state = 'idle'; p.stateT = 0; p.anim = 0
        p.lvl = 0; p.onLadder = false; p.climb = 0   // #12691: the stage starts on the street
        p.inv = CFG.respawnIFrames
        p.grabFrom = null; p.guard = 0; p.relief = 0; p.flourish = 0
    }
    gs.waveIdx = 0; gs.waveActive = false; gs.camLock = false; gs.camX = 0
    gs.banner = 0; gs.bannerKind = null
    gs.tick = 0
    gs.lastStrike = null   // #7775: the tick rewinds — the rival's buffer must not outlive the movie
    gs.events.push('stage')
}

const anyInput = (a, b) =>
    !!(a && (a.left || a.right || a.up || a.down || a.a || a.b || a.punch)) ||
    !!(b && (b.left || b.right || b.up || b.down || b.a || b.b || b.punch))

// the movie, beat by beat (pure function of t — no rng, no physics).
function stepIntro(gs, pad, pad2) {
    const I = gs.intro
    if (I.t > INTRO.grace && anyInput(pad, pad2)) { endIntro(gs); return gs }
    I.t += 1
    const t = I.t
    const seg = (t0, t1) => Math.max(0, Math.min(1, (t - t0) / (t1 - t0)))
    const at = (t0) => t === t0
    const [w1, am, w2, ab] = I.goons
    const m = I.marian

    // — the dragons stroll the street (they have nowhere to be yet)
    const b = gs.billy
    if (t < 80) { b.x = 8 + 0.5 * t; b.state = 'walk'; b.face = 1; b.anim += 1 }
    else if (t < 190) { b.x = 48; b.state = 'idle' }
    else if (t < 236) { b.x = 48 + 2.2 * (t - 190); b.state = 'walk'; b.face = 1; b.anim += 1 }
    else if (t < 252) { b.x = 150; if (b.state !== 'punch') { b.state = 'punch'; b.stateT = 0 } else b.stateT += 1 }
    else if (t < 268) { b.x = 150 + 0.8 * (t - 252); b.state = 'walk'; b.anim += 1 }
    else if (t < 294) { if (b.state !== 'dying') { b.state = 'dying'; b.stateT = 0 } else b.stateT += 1 }
    else if (t < 360) { b.state = 'down'; b.stateT += 1 }
    else { b.x = 163 - (163 - 40) * seg(360, INTRO.total - 10); b.state = t < INTRO.total - 10 ? 'walk' : 'idle'; b.face = -1; b.anim += 1 }

    const j = gs.jimmy
    if (j) {
        if (t < 80) { j.x = -6 + 0.5 * t; j.state = 'walk'; j.face = 1; j.anim += 1 }
        else if (t < 192) { j.x = 34; j.state = 'idle' }
        else if (t < 254) { j.x = 36 + (130 - 36) * seg(192, 254); j.state = 'walk'; j.face = 1; j.anim += 1 }
        else if (t < 270) { j.x = 130; if (j.state !== 'punch') { j.state = 'punch'; j.stateT = 0 } else j.stateT += 1 }
        else if (t < 276) { j.state = 'idle' }
        else if (t < 302) { if (j.state !== 'dying') { j.state = 'dying'; j.stateT = 0 } else j.stateT += 1 }
        else if (t < 370) { j.state = 'down'; j.stateT += 1 }
        else { j.x = 130 - (130 - 24) * seg(370, INTRO.total - 10); j.state = t < INTRO.total - 10 ? 'walk' : 'idle'; j.face = -1; j.anim += 1 }
    }

    // — Marian: a walk with nowhere to be, then the running, then the lift
    if (!m.grabbed) {
        if (t < INTRO.fleeAt) { m.x = 300 - 0.8 * t; m.scared = false }
        else { m.x = 236 - 1.1 * (t - INTRO.fleeAt); m.scared = true }
        m.anim += 1
    }
    if (t >= INTRO.grabAt && !m.grabbed) { m.grabbed = true; m.bubble = INTRO.takenShown; gs.events.push('grabbed') }
    if (m.grabbed) { m.lift = Math.round(22 * seg(INTRO.grabAt, INTRO.grabAt + 10)); if (m.bubble > 0) m.bubble -= 1 }

    // — the Black Warriors close in: Williams, Amon, Williams, then the giant
    if (t === 80) gs.events.push('wave')
    if (t === 95 || t === 158 || t === 166) gs.events.push('scream')
    if (t < 112) { w1.x = 330 - (330 - 250) * seg(80, 112); w1.state = 'walk'; w1.anim += 1 }
    else if (t < 160) w1.state = 'idle'
    else if (t < 236) { w1.x = 250 - (250 - 212) * seg(160, 236); w1.state = 'walk'; w1.anim += 1 }
    else if (t < 240) w1.state = 'windup'
    else if (t === 240) { w1.state = 'dying'; w1.stateT = 0; gs.events.push('ko') }   // Billy's answer
    else if (w1.state === 'dying' && w1.stateT <= 30) w1.stateT += 1

    if (t < 120) { am.x = 330 - (330 - 272) * seg(80, 120); am.state = 'walk'; am.anim += 1 }
    else if (t < 160) am.state = 'idle'
    else if (t < 240) { am.x = 272 - (272 - 216) * seg(160, 240); am.state = 'walk'; am.anim += 1 }
    else if (t < 258) { am.state = 'idle' }
    else if (t < 268) { am.state = 'windup' }
    else if (t === 268) { am.state = 'attack'; gs.events.push('hit_hard') }             // the swarm lands
    else if (t < 276) { am.state = 'walk'; am.x = 216 - (216 - 195) * seg(268, 276); am.anim += 1 }
    else if (t === 276) { am.state = 'attack'; gs.events.push('hit_hard') }             // and again
    else if (t < 300) am.state = 'idle'
    else { am.x = 195 + 175 * seg(300, INTRO.total - 6); am.state = 'walk'; am.face = 1; am.anim += 1 }   // #2897: the straggler — mid-exit as the caption clears, gone six ticks before the curtain

    if (t < 128) { w2.x = 330 - (330 - 294) * seg(80, 128); w2.state = 'walk'; w2.anim += 1 }
    else if (t < 160) w2.state = 'idle'
    else if (t < 254) { w2.x = 294 - (294 - 258) * seg(160, 254); w2.state = 'walk'; w2.anim += 1 }
    else if (t < 258) w2.state = 'windup'
    else if (t === 258) { w2.state = 'dying'; w2.stateT = 0; gs.events.push('ko') }    // Jimmy's answer
    else if (w2.state === 'dying' && w2.stateT <= 30) w2.stateT += 1

    // Abobo: in heavy, take the prize, walk east with the prize — he never
    // fights; he never has to.
    if (t < 150) { ab.x = 330 - (330 - 178) * seg(80, 150); ab.state = 'walk'; ab.anim += 1 }
    else if (t < 170) { ab.state = 'grab'; ab.anim += 1 }
    else { ab.x = 178 + (330 + 40 - 178) * seg(170, 300); ab.state = 'walk'; ab.face = 1; ab.anim += 1 }
    // the prize rides the shoulder EXACTLY — Marian samples Abobo AFTER he
    // moves this tick, so they never drift a pixel apart on the carry east.
    if (m.grabbed) { m.x = ab.x; m.y = ab.y }

    if (I.flashT > 0) I.flashT -= 1   // #2897: the white beat under the caption decays
    if (at(INTRO.takenAt)) { I.takenT = INTRO.takenShown; I.flashT = INTRO.flash; gs.events.push('taken') }
    if (I.takenT > 0) I.takenT -= 1

    if (t >= INTRO.total) endIntro(gs)
    return gs
}

export const ENEMY_DEF = {
    williams: { hp: 4, speed: 0.85, score: 200, reach: 16, tall: 32, color: 'williams' },
    amon: { hp: 6, speed: 0.95, score: 300, reach: 17, tall: 36, color: 'amon' },
    abobo: { hp: 14, speed: 0.7, score: 1000, reach: 20, tall: 44, color: 'abobo' },
    // #11122: BOLO — the arcade's Mission-1 main boss ("moves much like
    // Abobo but is slightly stronger", arcadequartermaster's stage guide;
    // Wikipedia's Mission-1 record names him the first stage's end-boss).
    // The strongest strongman on the shelf: the giant's laws at a heavier
    // weight. He closes Walnuts Street the way the cabinet closes its first
    // mission — alone and announced (#7354's shape), one named man where the
    // crowd falls away.
    bolo: { hp: 16, speed: 0.72, score: 1800, reach: 20, tall: 44, color: 'bolo' },
    // --- #7775 gap 2: the Black Warriors roster, the scout's six (#7294,
    // recorded in #7755). The crowd stops being one pair of hands: the whip
    // woman, the heavy-thrower and the fast green giant walk the later waves.
    // LINDA — the whip woman: quicker than the grunt, her leather is her own
    // (the whip rides the #2944 carrier law verbatim), and she answers a lane
    // from a body-and-a-half out.
    linda: { hp: 5, speed: 1.0, score: 400, reach: 16, tall: 33, color: 'linda' },
    // ROPER — the heavy-thrower: slow as the giant, tougher than the crowd,
    // and the yard's props are his ammunition — he fetches them and hurls
    // them (the hoist law below; no heavy in reach, he brawls like the heavy
    // he is).
    roper: { hp: 9, speed: 0.75, score: 600, reach: 18, tall: 38, color: 'roper' },
    // MIBOBO — the fast green Abobo: the giant's family charge and grab, a
    // beat faster and a cut tougher-less than the fat man — between the
    // giant and the crowd in every column that matters.
    mibobo: { hp: 10, speed: 0.95, score: 1500, reach: 20, tall: 43, color: 'mibobo' },
    // ZACK & JACK — the Abobo twins (#7775): the last of the scout's six walk
    // as a pair. Two giant-family bodies in two coats — the family's charge
    // and grab verbatim — and a law of their own: the volley (one charges at
    // a time, the pair takes turns) and the fury (one falls, the other
    // answers faster: speedAdd on the feet, a shorter read, a shorter rest).
    zack: { hp: 10, speed: 0.85, score: 900, reach: 20, tall: 43, color: 'zack' },
    jack: { hp: 10, speed: 0.85, score: 900, reach: 20, tall: 43, color: 'jack' },
    // JEFF — the rival martial artist (#7775): the yard's first copy-cat.
    // Quicker than the crowd's best and tougher than anyone but the giants'
    // family; he answers the dragons' own bare strikes with their own moves
    // (the mirror law in 'walk'), and he fights CLEAN — the grab law never
    // touches him, the way a rival never wrestles.
    jeff: { hp: 11, speed: 1.05, score: 1600, reach: 18, tall: 36, color: 'jeff' },
    // S3 duel: Williams the lieutenant (the arcade's stage-2 boss) — faster,
    // tougher than his cap-wearing namesakes, and he fights with steel.
    duel: { hp: CFG.duelHp, speed: CFG.duelSpeed, score: CFG.duelScore, reach: CFG.duelReach, tall: 34, color: 'duel' },
    // #7354 S1's closer: the street's champion. The arcade ended EVERY stage
    // with a named man walking in alone; Walnuts Street only ever ended with
    // a crowd wave. The champion is that shape on the street: an elite stick
    // master, tougher than any goon, and the crowd law still holds around him.
    chief: { hp: 12, speed: 1.0, score: 1500, reach: 18, tall: 38, color: 'chief' },
    // #7365 item 1: the site's closer — the foreman owns the pour. Tougher
    // than the crowd, quick as the champion, bare-handed: the man who signs
    // the timesheets settles them with his fists. Every stage ends with one
    // named man walking in alone (#7354); the site's is MACK.
    foreman: { hp: 10, speed: 1.0, score: 1200, reach: 17, tall: 36, color: 'foreman' },
    // #7526 the factory's closer — VANCE, THE MACHINIST: the man who signs the
    // work orders settles them with his fists, bare-handed like the foreman and
    // a touch tougher (the run's third place sits between the site and the
    // hideout). Every stage ends with one named man walking in alone (#7354);
    // the factory's is VANCE. His draw case (color 'machinist') lands with the
    // wiring session — data first, green and additive.
    vance: { hp: 11, speed: 1.0, score: 1350, reach: 18, tall: 37, color: 'machinist' },
    // #7745 the hideout's true closer: WILLY, the machine gun — the Black
    // Warriors' leader walks into the yard alone the way the arcade ended its
    // run ("the main hall where Willy awaits"). His fight is the cabinet's own
    // climax: a magazine emptied down the lane in three readable rounds — the
    // run's first bullet-dodge beat — and a gun-butt for anyone who closes.
    // Tougher than any man the yard has fielded; the ropes still wait for him.
    willy: { hp: 16, speed: 0.9, score: 2000, reach: 18, tall: 37, color: 'willy' },
}

export const WAVES = [
    { triggerX: 90, spawns: [{ kind: 'williams', side: 'left' }, { kind: 'williams', side: 'right' }] },
    { triggerX: 340, spawns: [{ kind: 'amon', side: 'right', stick: true }, { kind: 'amon', side: 'left' }] },
    // #2944: the later waves carry steel that BITES — Walnuts' third wave
    // answers with the arcade's whip man beside the giant.
    // #12691: the billboard wave — the arcade's two-level fight. The bat
    // Williams is the ONLY climber: he answers a climb up the ladder (and
    // only he can). The whip man stays on the street.
    { triggerX: 560, spawns: [{ kind: 'abobo', side: 'right' }, { kind: 'williams', side: 'left', bat: true }, { kind: 'williams', side: 'right', whip: true }] },
    // #11139 item 3: the arcade's Bolo walks in "with his flank of goons" —
    // the flank arrives as its OWN wave body just short of the announced
    // duel, the way the cabinet walked the mob up the street ahead of the
    // boss. It is ADDITIVE by law: #7354's solo-closer law is settled and
    // the wave below stays the street's last word — BOLO, alone, announced.
    { triggerX: 665, spawns: [{ kind: 'williams', side: 'left' }, { kind: 'williams', side: 'right' }] },
    // #7354: the arcade's stage-end shape — the crowd falls away and ONE named
    // man walks in alone. #11122: the man is BOLO, the cabinet's Mission-1
    // boss — the street closes on the strongman the arcade closes on (a
    // stronger Abobo-type), solo, announced, held pose, then the duel.
    { triggerX: 720, spawns: [{ kind: 'bolo', side: 'right' }] },
]

// #7365 item 1 — S2, the building site: the night shift closes its own pour.
// The crew pairs up, the mixed shift answers the alarm, the giant finishes
// what the crowd started, and the FOREMAN walks in alone (#7354: every stage
// ends with one named man). Two per wave at most — the crowd law holds.
export const WAVES_S2 = [
    { triggerX: 90, spawns: [{ kind: 'amon', side: 'right', stick: true }, { kind: 'williams', side: 'left' }] },
    // #7775: the whip woman answers the alarm — the site's leather walks in
    // with its owner (Linda's whip is her own; the wave table never says it).
    { triggerX: 340, spawns: [{ kind: 'linda', side: 'right' }, { kind: 'amon', side: 'left', stick: true }] },
    { triggerX: 560, spawns: [{ kind: 'abobo', side: 'right' }, { kind: 'williams', side: 'left' }] },
    { triggerX: 720, spawns: [{ kind: 'foreman', side: 'right' }] },
]

// S3 — the hideout: casters first (the arcade stage-2 trademark), then the
// duel with Williams himself. No third wheel in the duel: one man, one lie.
// #2944: the yard is the fullest rotation — steel in one pair of hands,
// leather in the next, knives at the lieutenant's belt.
// #7775 gap 2: the yard stops fielding the generic Williams pair — its
// mid-waves answer with the roster's named hands: the whip woman leads, the
// heavy-thrower fetches the crates, the green giant clears the middle, and
// the rival walks it with him. The duel and Willy keep their places exactly
// (#7745's ending stands).
export const WAVES_S3 = [
    { triggerX: 90, spawns: [{ kind: 'williams', side: 'left', stick: true }, { kind: 'linda', side: 'right' }] },
    { triggerX: 360, spawns: [{ kind: 'williams', side: 'left', knife: true }, { kind: 'roper', side: 'right' }] },
    // #7775: the green giant clears the yard's middle — the proven giant
    // pairing's shape (a bare Williams beside him), in the green man's hands.
    { triggerX: 490, spawns: [{ kind: 'mibobo', side: 'right' }, { kind: 'williams', side: 'left' }] },
    // #7775: the Abobo twins walk as a pair — the last of the scout's six.
    // The pincer is their entrance: one from each side, and the pair IS the
    // wave (the crowd law holds at two). The giant thread continues: Mibobo
    // clears the middle, the twins answer, the rival walks it next.
    { triggerX: 525, spawns: [{ kind: 'zack', side: 'left' }, { kind: 'jack', side: 'right' }] },
    // #7775: the rival walks the yard's middle — JEFF, the copy-cat, in the
    // proven pairing's shape (a bare Williams beside him). His fight is the
    // mirror law: he answers the dragons' strikes with their own moves.
    { triggerX: 555, spawns: [{ kind: 'jeff', side: 'right' }, { kind: 'williams', side: 'left' }] },
    { triggerX: 620, spawns: [{ kind: 'duel', side: 'right', knife: true }] },
    // #7745: the arcade's ending battle — the leader himself walks in alone.
    // The duel stops being the yard's last word; WILLY closes the run.
    { triggerX: 760, spawns: [{ kind: 'willy', side: 'right' }] },
]
export const wavesFor = (gs) => (gs.stage === 2 ? WAVES_S2 : gs.stage === 3 ? WAVES_FACTORY : gs.stage === 4 ? WAVES_S3 : WAVES)

// #7526 — the factory floor: the cabinet's third place (street → site →
// FACTORY → hideout → rescue). WIRED: this table runs as gs.stage 3 and the
// hideout renumbered to 4 (enterStage4). The night shift in its own rotation —
// leather in the first pair of hands, the mixed shift answers the alarm, the
// giant clears the aisle — and VANCE walks in alone at the end (#7354's law
// holds on every stage). Two or three a wave: the crowd law holds.
export const WAVES_FACTORY = [
    { triggerX: 90, spawns: [{ kind: 'williams', side: 'right', whip: true }, { kind: 'williams', side: 'left' }] },
    // the mixed shift answers the alarm — steel in one pair of hands, and
    // #7775 the heavy in the other: Roper debuts on the factory floor, where
    // the drums are (one amon, not two: the floor's bank of lives is the
    // SAME bank the street and the site already spent, #7526)
    { triggerX: 340, spawns: [{ kind: 'amon', side: 'left', stick: true }, { kind: 'roper', side: 'right' }] },
    // the giant clears the aisle — and the aisle is BARE-HANDED beside him:
    // the site's wave three (abobo + a bare Williams) is the proven pairing;
    // the factory's first pass carried a KNIFE with the giant and the honest
    // autopilot bled out on it (seeds 5/9/10/11), and leather beside the
    // giant bled out worse (seeds 2/4/7). The knives belong to the hideout.
    { triggerX: 560, spawns: [{ kind: 'abobo', side: 'right' }, { kind: 'williams', side: 'left' }] },
    { triggerX: 720, spawns: [{ kind: 'vance', side: 'right' }] },
]

// mulberry32 — the one seeded rng the sim consumes.
export function mulberry32(seed) {
    let a = seed >>> 0
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// S4 (#2807, co-op): a seat is a fighter — Billy and Jimmy share the exact
// physics bank (strikes, lethal law, weapons, pickups). `tag` names the seat
// for events/hash; `human` is the drop-in flag — a first touch of a P2 input
// hands the CPU seat to a person, and since #3005 (Jon's #2908/#2930) the
// seat comes BACK: `idle` counts the silent ticks a held seat has seen, and
// at CFG.seatIdle the computer resumes driving (`idle` and `human` are
// stream-derived, never hashed — same convention as the #1712 seat2At rule,
// so a replay of the banked pad pair reproduces the same seat timeline).
// `out` means the pool is empty — the seat goes dark until a second wind at
// the next stage.
function makeFighter(tag) {
    return {
        tag,
        x: tag === 'billy' ? 24 : 40, y: (DEEP_TOP + DEEP_BOT) / 2 | 0, face: 1, // #10252: P1 left of P2, the 1987 cabinet's own order
        z: 0, zv: 0, vx: 0, // #11139 item 1: vx rides the giant-family rag-doll toss's flight only
        // #12691: the two-level truth — lvl 0 street / 1 roof, onLadder while
        // on the wood, climb 0..1 up the ladder. A fighter KEEPS his pre-grab
        // lvl while climbing (the street's level gates still read him; the
        // roof's bat reads "target on another level" and answers the climb).
        lvl: 0, onLadder: false, climb: 0,
        state: 'idle',    // idle|walk|jump|punch|kick|spin|throw|whip|bat|hoist|carry|heave|kickprop|grab|knee|shoulder|uppercut|elbow|grabbed|dying|tossed|tumble (#11139)
        stateT: 0, anim: 0,
        attackHit: null,  // set of enemy ids hit by the current swing
        inv: CFG.respawnIFrames, // merciful flicker at the start
        weapon: null,     // null | the table: 'stick' | 'knife' | 'whip' | 'bat' | 'dynamite' | 'rock' | 'carton' (#7775 gap 3)
        throwKind: null,  // #7775 gap 3: the table's delivery — the kind that left the hand on the throw beat
        // #7775 gap 3: the heavy in hand — a live prop object ({ id, kind, hp })
        // between hoist and release, null in every other truth. Sim truth like
        // every carry: it rides stateHash.
        hoist: null,
        grabFrom: null,   // enemy id holding him
        // #8288: the grip's own truth — the held man's id, the knees landed
        // in this hold (three and the punch IS the shoulder), the grip's
        // clock. And the punch chain: landed bare punches, the window's
        // remaining ticks — the uppercut finishes what the chain built.
        holdId: null, knees: 0, holdT: 0,
        // #8314: the tail's own input state — the spin's landing flip and the
        // double-tap memory (juice-adjacent; the memory never rides stateHash).
        spinFlip: false, lastTapT: -999, lastTapDir: 0, prevLeft: false, prevRight: false,
        chain: 0, chainT: 0,
        presses: 0, pressCooldown: 0,
        lash: 0,          // #2819: white crack-flash ticks left on the whip
        lives: CFG.lives,
        hp: CFG.gaugeUnits,   // #8969: the cabinet's meter, full on spawn day
        human: false,
        idle: 0,      // #3005: silent ticks a human-held seat has counted toward hand-back
        out: false,
        backAt: -9999, // #2833: tick a drained seat returned on second wind (HUD flash window)
        guard: 0,      // #2857: ticks left wearing the guardian glint (sprinting the holder)
        relief: 0,     // #2857: ticks left of the freed-seat arms-up pose
        flourish: 0,   // #2857: ticks left of the post-KO flourish (flick → shoulder check)
        knock: 0,      // #2874: ticks left flat on the boards after losing a life
    }
}

const makeBilly = () => makeFighter('billy')

// The dragons on the street: always Billy; Jimmy when the co-op seat exists.
// Seats with empty pools (out) don't fight, breathe or get targeted.
export function fighters(gs) {
    return gs.jimmy ? [gs.billy, gs.jimmy] : [gs.billy]
}
const activeFighters = (gs) => fighters(gs).filter((p) => !p.out && p.state !== 'dying')

// Crowd law (S4): two thugs pile on one lone dragon; three when the street
// holds two — the arcade's co-op crowds are visibly deeper.
const attackerCap = (gs) => (gs.coop ? CFG.attackersMax + 1 : CFG.attackersMax)

// Commitment with hysteresis: a goon works the nearest dragon and only
// switches when the other gets 24px meaningfully closer — no dithering
// between two men standing side by side.
function targetOf(gs, e) {
    const cands = activeFighters(gs)
    if (cands.length === 0) return gs.billy
    const dist = (p) => Math.abs(p.x - e.x) + Math.abs(p.y - e.y) * 0.6
    let cur = cands.find((p) => p.tag === e.tgt)
    // mid-action, the commitment holds: a grab, a swing or a committed cast
    // never teleports to the other dragon half-way through
    if (cur && COMMITTED.has(e.state)) return cur
    let best = cands[0]
    for (const p of cands) if (dist(p) < dist(best)) best = p
    if (!cur || dist(best) + 24 < dist(cur)) { e.tgt = best.tag; return best }
    return cur
}

// states where the thug is committed to its chosen dragon
const COMMITTED = new Set(['windup', 'chargewind', 'charge', 'aim', 'cast', 'burst', 'attack', 'grab'])

// #2874: the arcade cabinet marquee told you which keys bit; our screen said
// nothing. One strip, the cabinet's own wording, shown on the attract screen
// and for the first seconds of 1-1. Lives in the sim so the check can pin the
// words themselves, not just that something drew.
export const TIP = 'ARROWS WALK  Z PUNCH  X KICK  SPACE JUMP'
// #7365 item 4: the pad's own verbs. On a touch device the strip that rides
// the street used to teach keyboard keys under a thumb that sits on
// JUMP / KICK / PUNCH — the hint now wears the pad's wording there. TIP above
// stays the keyboard strip (the check pins its words); the component picks
// which one the sim wears via makeGame's `tip` option.
//
// #8862 scout: the strip must name a walk surface the glass actually draws.
// The pad this game declares offers D-PAD and FULL PAD (games.js `supports`),
// and BOTH draw a d-pad as the walk surface — the only pad type where a stick
// is the walk surface ('stick') is not offered here, so the old "STICK WALKS"
// wording taught a thumb to hunt a stick that never appears on the glass
// (the scout's phone legs: the chip read PAD · D-PAD under a STICK WALKS
// strip). The verb is D-PAD until the declaration changes; ddragoncheck pins
// it against the declared types (`tip-blind` goes red on the old wording).
export const TIP_TOUCH = 'D-PAD WALKS  JUMP  KICK  PUNCH'

export function makeGame(seed = 1, opts = {}) {
    // rng rides IN the state so snapshot/restore is byte-exact (#391):
    // a JSON deep-copy of gs carries the generator integer, not a closure.
    // S4: co-op is a GAME option — the shell plays co-op by default (Jon's
    // multiplayer rule), the sim defaults solo so every S1..S3 law fixture
    // still drives exactly one dragon.
    const coop = opts.coop === true
    const gs = {
        seed: seed >>> 0, rngState: seed >>> 0, nextId: 1,
        tick: 0, mode: 'play',   // play | clear | gameover
        // #7775: the rival's buffer — the newest bare strike (either seat) and
        // the tick it landed; Jeff copies what is in it. null = nothing read.
        lastStrike: null,
        score: 0, hi: 0,
        nextExtra: CFG.firstExtra,   // #8994 gap 2: the points that buy the next life
        cleared: false,
        loop: 0,              // #8399: the laps walked — the feet and the waves read it
        stage: 1,               // 1 Walnuts Street · 2 the building site (#7365) · 3 the factory floor (#7526) · 4 the hideout (#2807 S3)
        camX: 0, camLock: false,
        coop,                   // S4: Jimmy Lee fights beside Billy (#2807)
        billy: makeBilly(),
        jimmy: coop ? makeFighter('jimmy') : null,
        enemies: [],
        pickups: makeTable(1),   // #7775 gap 3: the table stands in the world — the street's rubble out front
        barrels: makeBarrels(1),   // stage props: barrels out front, steel on the site, presses on the factory floor, crates in the yard
        projectiles: [],
        waveIdx: 0, waveActive: false, banner: 0,
        timeLeft: CFG.timeLimit,   // #8994: the cabinet's clock — zero costs a life
        duelIntro: 0,       // #2825: the lieutenant announces himself (banner + held pose)
        marian: null,           // set when stage 2 opens — tied at the yard's end
        rescueT: 0,             // cheer ticks after the ropes part
        ending: null,       // #9299: { page, t } — the ending card run between the cheer and the loop (never rides stateHash)
        scoreFlash: null, // { v, t } — HUD score delta on a KO/pickup (juice, not scored state)
        eatFlash: null,   // #9168 item 1: { t } — the eat beat's blink (juice, never scored state)
        livesFx: null,  // #2874 { tag, t } — a seat just lost a life; the HUD blinks its LIVES
        tipT: CFG.tipHold, // #2874 ticks left showing the key strip at play's start
        tipText: opts.tip || TIP,   // #2874 the strip itself (a sim constant so checks can pin its words); #7365 item 4: `tip` lets a pad device wear TIP_TOUCH
        fx: null,       // { x, y } — where the last barrel splintered (shell shard spawn, juice)
        gripFx: null,   // #2857 { x, y } — where a grip just broke (shell impact flash, juice)
        events: [],   // one-shot cues drained by the shell (sound/juice only)
        chain: 0,     // #2882: consecutive takes; the payout rides min(chain, chainMax)
        chainT: 0,    // ticks left in the chain window — a lapse cools the chain to 0
        intro: null,  // #2891: the opening movie (null in every law fixture — opt-in)
    }
    if (opts.intro === true) armIntro(gs)
    return gs
}

// #8399 scout: the continuation law, pure — the lap's feet multiplier. Lap 0
// is exactly 1 (the first pass stays the table); each lap after the rescue
// adds 7% to every goon's walk, capped at +28% so the fourth lap is still a
// street a trained hand walks, not a wall.
export const loopSpeedMul = (gs) => 1 + CFG.loopSpeed.mul * Math.min(gs && gs.loop ? gs.loop : 0, CFG.loopSpeed.cap)

export function spawnEnemy(gs, kind, side, stick) {
    const def = ENEMY_DEF[kind]
    const e = {
        id: gs.nextId++, kind,
        // #8399: the feet are issued at the door, not read off the table —
        // the lap rides the body from its first tick (the fallback keeps the
        // shell's inline debug spawns honest).
        spd: def.speed * loopSpeedMul(gs),
        // #2810 item 5: spawn well off-screen so the enter FSM is actually
        // SEEN marching in — the old ±20 px faded in at the very pixel edge.
        x: side === 'left' ? gs.camX - 44 : gs.camX + W + 44,
        y: DEEP_TOP + Math.floor(rng(gs) * (DEEP_BOT - DEEP_TOP)),
        face: side === 'left' ? 1 : -1,
        hp: def.hp, state: 'enter', stateT: 0, anim: Math.floor(rng(gs) * 8),
        hasStick: !!stick, stickDropped: false,
        hasKnife: false, castCooldown: 0, knifeUser: false,   // S3: steel in a goon's hand
        // #2944: the carrier rotation — leather in a goon's hand, and the kind
        // of swing its current windup resolved to (whip | stick | punch). Both
        // ride stateHash: the carry and the telegraph ARE the future.
        // #7775: Linda's leather is her own — the whip woman walks in armed,
        // the wave table never has to say it twice.
        hasWhip: kind === 'linda', atkKind: null,
        // #7775: the committed hoist — which prop is in Roper's hands. Sim
        // truth like every carry: it rides stateHash.
        hoistTarget: null,
        tgt: null,                          // S4: which dragon this thug works
        attackCooldown: 30 + Math.floor(rng(gs) * 60),
        mirrorCool: 0,                      // #7775: the rival's pace between answers (only Jeff reads it)
        tossCool: kind === 'abobo' || kind === 'bolo' || kind === 'mibobo' ? CFG.giantToss.cool : 1e9, // #11139 item 1: the giant-family toss — giants' first toss waits out the cool; nobody else has arms for it
        fury: 0,                           // #7775: the survivor's fury clock (only the twins' pair-law reads it)
        inv: 0, spinHit: false,
        lash: 0,                            // #2944: crack-flash ticks on a whip bite (juice)
        wob: 0,                             // #2857: stagger wobble juice (never hashed)
        kb: 0,                              // #2935: knockback velocity, px/t (sim truth)
        // #12691: the two-level truth (lvl 0 street / 1 roof, onLadder, climb
        // 0..1, z the lift the wood carries) and the issued bat — the wave
        // table's `bat` flag makes THIS Williams the only climber on the
        // street. Enemies have no fall physics: the wood snaps them, it never
        // drops them.
        hasBat: false, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0,
    }
    // #12691: stage-1 spawn clamp — a wave body that would land INSIDE the
    // billboard's footprint behind the facade gets walked out to the sidewalk
    // (the building is solid street ground; the roof is a separate plane).
    if (gs.stage === 1 && e.x >= ROOF_X0 && e.x <= ROOF_X1 && e.y < FACADE_Y) e.y = FACADE_Y + 8
    gs.enemies.push(e)
    return e
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

// --------------------------------------------------------- S2 solid props ---
// Three barrels squat on Walnuts Street. They are OBSTACLES: anything that
// moves asks blocked() (the lamppost law) — Billy walks around them or hops
// the waist-high ones; goons slide the depth axis to get round them. Three
// clean hits splinter one and it gives up the steel inside.
// #7365 item 1: the building site stacks STEEL instead — girders and oil
// drums. #7526: the factory floor stacks its own machine-shop solid — press
// pedestals and an oil drum. S4: the hideout yard stacks CRATES. Same
// solidity law everywhere (the props array keeps its name; `kind` only
// steers the art).
export function makeBarrels(stage = 1) {
    if (stage === 2) {
        return [
            { id: 1, x: 250, y: DEEP_TOP + 8, hp: CFG.barrelHp, shake: 0, kind: 'girder' },
            { id: 2, x: 460, y: 168, hp: CFG.barrelHp, shake: 0, kind: 'drum' },
            { id: 3, x: 690, y: DEEP_BOT - 8, hp: CFG.barrelHp, shake: 0, kind: 'girder' },
        ]
    }
    if (stage === 3) {
        return [
            { id: 1, x: 260, y: DEEP_TOP + 12, hp: CFG.barrelHp, shake: 0, kind: 'press' },
            { id: 2, x: 470, y: 166, hp: CFG.barrelHp, shake: 0, kind: 'drum' },
            { id: 3, x: 680, y: DEEP_BOT - 10, hp: CFG.barrelHp, shake: 0, kind: 'press' },
        ]
    }
    if (stage === 4) {
        return [
            { id: 1, x: 240, y: DEEP_BOT - 10, hp: CFG.barrelHp, shake: 0, kind: 'crate' },
            { id: 2, x: 420, y: DEEP_TOP + 10, hp: CFG.barrelHp, shake: 0, kind: 'crate' },
            { id: 3, x: 540, y: DEEP_BOT - 6, hp: CFG.barrelHp, shake: 0, kind: 'crate' },
        ]
    }
    return [
        { id: 1, x: 250, y: DEEP_TOP + 8, hp: CFG.barrelHp, shake: 0 },
        { id: 2, x: 430, y: 168, hp: CFG.barrelHp, shake: 0 },
        { id: 3, x: 700, y: DEEP_BOT - 8, hp: CFG.barrelHp, shake: 0 },
    ]
}

// #7775 gap 3: the table stands in the world — one item per chapter, themed to
// its place. Static placement is deliberate: the drop's rng flow is pinned law
// (the seed pins ride it), and the table does not need to ride it — a pickup
// is a pickup. The street's rubble, the site's powder, the floor's shipping
// carton, the gang's own bat in the yard.
export function makeTable(stage = 1) {
    const mid = ((DEEP_TOP + DEEP_BOT) / 2) | 0
    if (stage === 2) return [{ x: 350, y: mid, kind: 'dynamite', bob: 0 }]
    if (stage === 3) return [{ x: 360, y: mid, kind: 'carton', bob: 0 }]
    if (stage === 4) return [{ x: 330, y: mid, kind: 'bat', bob: 0 }]
    return [{ x: 150, y: mid, kind: 'rock', bob: 0 }]
}

// #12691: the building law is STAGE-1 ONLY (the billboard walk); the other
// chapters keep the bare barrel law. Street (lvl 0): the building footprint
// behind the facade is masonry — solid ground, walked around (the alley
// beside it and the sidewalk in front stay open). Roof (lvl 1): the plane is
// the footprint's walkable top and everything off it is open air; street
// furniture never reaches the roof, so the plane skips the barrel check whole.
export function blocked(gs, x, y, radius = 0, lvl = 0) {
    if (gs.stage === 1) {
        if (lvl === 1) {
            return x < ROOF_X0 + 4 || x > ROOF_X1 - 4 || y < DEEP_TOP || y > FACADE_Y - 4
        }
        if (x >= ROOF_X0 - radius && x <= ROOF_X1 + radius && y < FACADE_Y) return true
    }
    return gs.barrels.some((bar) => Math.abs(bar.x - x) <= 10 + radius && Math.abs(bar.y - y) <= 11 + radius)
}

// the walkable depth band for a body's level (#12691): the roof plane stops
// at the facade's lip; the street runs to DEEP_BOT.
const bandBot = (lvl) => ((lvl || 0) === 1 ? FACADE_Y - 4 : DEEP_BOT)

// #12691: the plane a body stands on — the street's z is 0, the roof's is
// ROOF_Z. Every grounded/air gate that reads z compares against THIS, never
// against a bare 0: a roof fighter is "grounded" at z === ROOF_Z, and the
// arcade's air laws (elbow, spin kick) are relative to their own plane.
const baseZ = (p) => ((p.lvl || 0) === 1 ? ROOF_Z : 0)

// axis-separated move so a snagged x never eats the y (and vice versa).
// If a wanted x-step is denied by a prop, k-slip depth to the nearest open
// lane — real thugs walk AROUND the barrels, they do not lean on them.
function moveEntity(gs, ent, dx, dy, radius = 0) {
    const lvl = ent.lvl || 0   // #12691: the roof plane walks its own band
    let movedX = false
    if (dx && !blocked(gs, ent.x + dx, ent.y, radius, lvl)) { ent.x += dx; movedX = true }
    if (dy && !blocked(gs, ent.x, ent.y + dy, radius, lvl)) ent.y += dy
    if (dx && !movedX) {
        // k-slip: the wanted x was refused — open the depth axis toward the
        // direction the body ALREADY wanted (dy). Down-first k-slip fought
        // depthSlip's up-pull over a crate corner and froze both dragons and a
        // Williams in a tug-of-war for 57,000 ticks (the S4 co-op seed-2 stall).
        for (let k = 2; k <= 32; k++) {
            const dn = clamp(ent.y + k, DEEP_TOP, bandBot(lvl)), up = clamp(ent.y - k, DEEP_TOP, bandBot(lvl))
            const first = dy < 0 ? [up, dn] : [dn, up]
            if (first[0] !== ent.y && !blocked(gs, ent.x, first[0], radius, lvl)) { ent.y = first[0]; return }
            if (first[1] !== ent.y && !blocked(gs, ent.x, first[1], radius, lvl)) { ent.y = first[1]; return }
        }
    }
}

// Corner deadlock: a body pressed into a footprint corner can have BOTH axes
// blocked (every single-step destination is still inside). Slide the depth
// axis outward to the nearest open lane — nobody freezes on a barrel.
function stuckFree(gs, ent, radius = 0) {
    const lvl = ent.lvl || 0   // #12691
    if (!blocked(gs, ent.x, ent.y, radius, lvl)) return
    for (let k = 1; k <= 32; k++) {
        const dn = ent.y + k, up = ent.y - k
        if (dn <= bandBot(lvl) && !blocked(gs, ent.x, dn, radius, lvl)) { ent.y = dn; return }
        if (up >= DEEP_TOP && !blocked(gs, ent.x, up, radius, lvl)) { ent.y = up; return }
    }
    // #12691: a roof body is never shoved off the plane — the fallback pushes
    // it toward the plane's middle instead of the street's ±12.
    if (lvl === 1) { ent.x = ent.x <= (ROOF_X0 + ROOF_X1) / 2 ? ROOF_X0 + 12 : ROOF_X1 - 12; return }
    ent.x += ent.x <= gs.camX + W / 2 ? -12 : 12
}

// The barrel-law shared by every walking branch: when a body wants to step
// but wood owns the destination, slide the DEPTH axis until the lane opens.
// Keep the chosen direction while the road stays shut (re-derived dirs
// ping-pong on the mid-line); flip when the clamp eats the step (the pocket
// at DEEP_BOT under barrel 3 — the Abobo freeze); k-slip out if ±0.9 can't
// clear the band at this x at all. Seeds 1..24 pin every shape of this.
function depthSlip(gs, ent, radius = 0) {
    // #12691: barrel-driven slip is a street law — the roof plane has no
    // furniture to slip around, and its edges are solid by definition.
    if ((ent.lvl || 0) === 1) return
    if (gs.barrels.length === 0) return
    const lvl = ent.lvl || 0
    const bar = gs.barrels.reduce((a, q) => (Math.abs(q.x - ent.x) < Math.abs(a.x - ent.x) ? q : a), gs.barrels[0])
    let dir = ent.dodge || (ent.y >= bar.y ? CFG.deepSpeed : -CFG.deepSpeed)
    let ny = clamp(ent.y + dir, DEEP_TOP, bandBot(lvl))
    if (ny === ent.y || blocked(gs, ent.x, ny, radius, lvl)) {
        const f = -dir
        const fy = clamp(ent.y + f, DEEP_TOP, bandBot(lvl))
        if (fy !== ny && !blocked(gs, ent.x, fy, radius, lvl)) { dir = f; ny = fy }
    }
    ent.dodge = ny !== ent.y ? dir : 0
    if (ny !== ent.y && !blocked(gs, ent.x, ny, radius, lvl)) ent.y = ny
    if (ent.dodge === 0) {
        for (let k = 2; k <= 32; k++) {
            const dn = clamp(ent.y + k, DEEP_TOP, bandBot(lvl)), up = clamp(ent.y - k, DEEP_TOP, bandBot(lvl))
            if (dn !== ent.y && !blocked(gs, ent.x, dn, radius, lvl)) { ent.y = dn; ent.dodge = CFG.deepSpeed; break }
            if (up !== ent.y && !blocked(gs, ent.x, up, radius, lvl)) { ent.y = up; ent.dodge = -CFG.deepSpeed; break }
        }
    }
}

function rollWeaponDrop(gs, x, y, clatter = 0) {
    const roll = rng(gs)
    const kind = roll < 0.4 ? 'knife' : roll < 0.8 ? 'whip' : 'stick'
    gs.pickups.push({ x: clamp(x, 8, STAGE_W - 8), y, kind, bob: 0, clatter })
}

// #2882 chain scoring — the arcade pays flurries. Every takedown (a fighter
// KO, a barrel/crate splinter) is a TAKE: consecutive takes multiply the base
// payout ×2, ×3, capped at ×4. Damage (playerDies) or a window lapse cools it.
// The escalation is sim truth — chain/chainT ride stateHash; the ×N tag on the
// popup is juice. Zero gs.r: pure arithmetic on existing per-KO values.
function payTakedown(gs, base) {
    const mult = Math.min(gs.chain + 1, CFG.chainMax)
    gs.score += base * mult
    gs.hi = Math.max(gs.hi, gs.score)
    gs.chain = mult
    gs.chainT = CFG.chainWindow
    if (mult > 1) gs.events.push('chain')
    awardExtra(gs)   // #8994 gap 2: a take can cross the life threshold
    return base * mult
}

// #8994 gap 2: the points buy the life — the arcade's 30,000/60,000 ladder.
// The board is a shared co-op score, so the award lands on every seat still
// in the run (a spent seat is out; the second wind and the continue refill
// its bank anyway). The while loop keeps one huge chain payout from skipping
// a threshold, and the tracker rides stateHash — the award is sim truth.
function awardExtra(gs) {
    while (gs.score >= gs.nextExtra) {
        for (const p of fighters(gs)) if (!p.out) p.lives += 1
        gs.events.push('life')
        gs.nextExtra += CFG.extraEvery
    }
}

// a swing/blade met a barrel — hp down, splinter when empty
// #2825: the yard's crates report their own events — pine takes the blows
// with a heavier thud and splits louder than the street's barrels.
function hurtBarrel(gs, bar) {
    bar.hp -= 1
    bar.shake = 6
    gs.events.push(bar.kind === 'crate' ? 'crate_hit' : 'barrel_hit')
    if (bar.hp <= 0) {
        gs.barrels = gs.barrels.filter((q) => q !== bar)
        const v = payTakedown(gs, 100)
        gs.scoreFlash = { v, t: 48, m: gs.chain }
        gs.fx = { x: bar.x, y: bar.y }   // #2819: the shell throws wood shards here
        gs.events.push(bar.kind === 'crate' ? 'crate_break' : 'barrel_break')
        rollWeaponDrop(gs, bar.x, bar.y, CFG.clatterTicks)
    }
}

// #2833: the friend seat sounds like no one else. Seat-centric sounds take a
// `_b` suffix when Jimmy is the one swinging — the shell detunes them so the
// two dragons sit apart at an ear. Nothing here rides stateHash (events are
// juice).
const blue = (seat, ev) => (seat === 'jimmy' ? ev + '_b' : ev)

function throwKnife(gs, p) {
    gs.projectiles.push({ id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.knifeSpeed, spin: 0, side: p.tag, lvl: p.lvl || 0 })
    gs.events.push(blue(p.tag, 'throw'))
}

// #7775 gap 3: the table's own throws — the delivery beat is the knife's, the
// mass law is each item's own. The dynamite walks the lane on its fuse; the
// rock rolls flat and fast ("barrels and rocks roll"); the carton arcs and
// hops ("crates bounce" — the crate's light cousin, two hops where a crate
// takes three). Spent on the beat: the hand is empty the moment the item
// leaves it (the casing law's read — powder is not steel, a spent rock is
// nobody's pickup).
function throwDynamite(gs, p) {
    gs.projectiles.push({ id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.dynamite.speed, spin: 0, side: p.tag, kind: 'dynamite', fuse: CFG.dynamite.fuse, lvl: p.lvl || 0 })
    gs.events.push(blue(p.tag, 'throw'))
}
function throwRock(gs, p) {
    gs.projectiles.push({
        id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.rock.speed, spin: 0, side: p.tag,
        heavy: true, kind: 'rock', law: 'roll', mode: 'throw', dmg: CFG.rock.dmg,
        multi: false, hits: [], traveled: 0, z: 0, vz: 0, hops: 0, hopsMax: 0, lvl: p.lvl || 0,
    })
    gs.events.push(blue(p.tag, 'prop_heave'))
}
function throwCarton(gs, p) {
    gs.projectiles.push({
        id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.carton.speed, spin: 0, side: p.tag,
        heavy: true, kind: 'carton', law: 'bounce', mode: 'throw', dmg: CFG.carton.dmg,
        multi: false, hits: [], traveled: 0, z: 12, vz: CFG.carton.vz, hops: 0, hopsMax: CFG.carton.hops, lvl: p.lvl || 0,
    })
    gs.events.push(blue(p.tag, 'prop_heave'))
}

// #7775 gap 3: the blast — every man inside the powder's radius goes down.
// The depth law holds (the blast is a lane event: wide in x, tight in y —
// the same law a cast's lane rides). Kills ride hurtEnemy's own law (KO,
// chain, the twins' fury). The stick itself is spent: powder is not steel,
// and the spent powder is nobody's pickup (#7745's casing law, extended).
//
// #8994 gap 3: the dragons know where their own powder lands — the blast
// takes health from ANY seat caught in it, the thrower included, on the
// same radius and the same dmg it pays men. Seats ride hitSeat's own meter
// law (inv/dying/down gates, gauge first, empty gauge costs the bank), so
// a graze is a slice and a direct stand is lethal — the cabinet's rule,
// not a mercy.
function dynamiteBlast(gs, pr) {
    // #11260: the blast drops the row one body after another, ranked from the
    // powder outward — the same stagger the spin rides (negative stateT = the
    // fall has not started; the art draws him reeling until his tick comes).
    const victims = []
    for (const e of gs.enemies) {
        if (e.state === 'dying' || e.state === 'down' || e.inv > 0) continue
        if ((pr.lvl || 0) !== (e.lvl || 0)) continue   // #12691: the blast fights its own level
        if (Math.abs(pr.x - e.x) <= CFG.dynamite.blast && Math.abs(pr.y - e.y) <= CFG.dynamite.blastDepth) {
            victims.push([Math.abs(pr.x - e.x), e.id, e])
        }
    }
    victims.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    victims.forEach(([, , e], rank) => {
        hurtEnemy(gs, e, CFG.dynamite.dmg, true, undefined, pr.side, 'dynamite')
        if (rank > 0 && e.state === 'down') { e.stateT = -2 * rank; e.wob = 4 }
    })
    for (const f of activeFighters(gs)) {
        if ((pr.lvl || 0) !== (f.lvl || 0)) continue   // #12691: the blast fights its own level
        if (Math.abs(pr.x - f.x) <= CFG.dynamite.blast && Math.abs(pr.y - f.y) <= CFG.dynamite.blastDepth) {
            hitSeat(gs, f, CFG.dynamite.dmg)
        }
    }
    gs.events.push('dynamite_blast')
    gs.fx = { x: clamp(pr.x, 8, STAGE_W - 8), y: pr.y, blast: true }
}

// S3: a Williams lets one fly — flat down its own lane, the arcade's stage-2
// cast. The depth law is the only answer: same lane, it takes the life.
function goonCast(gs, e) {
    gs.projectiles.push({ id: gs.nextId++, x: e.x + e.face * 10, y: e.y, vx: e.face * CFG.goonKnife.speed, spin: 0, side: 'goon', lvl: e.lvl || 0 })
    gs.events.push('goon_throw')
}

// #7775: the nearest LIVE prop in the heavy-thrower's fetch window (x only —
// the depth axis is his to walk; the window is how far he leaves the fight to
// fetch). Props are spent the moment they are hurled, so "live" is the barrels
// array itself.
function nearestProp(gs, e, window) {
    let best = null, bd = 1e9
    for (const q of gs.barrels) {
        if (Math.abs(q.x - e.x) > window) continue
        const d = Math.abs(q.x - e.x) + Math.abs(q.y - e.y) * 0.5
        if (d < bd) { bd = d; best = q }
    }
    return best
}

// #7775: the heavy-thrower's release. The prop he hoisted leaves the yard and
// walks the lane — slower than a cast, heavier than a blade. It splinters the
// props it meets (the solidity law holds in the air) and shatters where a
// blade sticks; spent heavy is nobody's pickup (#7745's casing law extended).
// The committed target first; the nearest live prop in arm's reach if the
// hoist was knocked loose mid-cock; nothing at all if the yard is clean — the
// hurl whiffs into the throw's motion and the threat is spent.
function heaveProp(gs, e) {
    let bar = e.hoistTarget && gs.barrels.includes(e.hoistTarget) ? e.hoistTarget : null
    if (!bar) {
        let bd = 41
        for (const q of gs.barrels) {
            const d = Math.abs(q.x - e.x) + Math.abs(q.y - e.y)
            if (d < bd) { bd = d; bar = q }
        }
    }
    e.hoistTarget = null
    if (!bar) return
    gs.barrels = gs.barrels.filter((q) => q !== bar)
    gs.projectiles.push({ id: gs.nextId++, x: e.x + e.face * 12, y: e.y, vx: e.face * CFG.roperThrow.speed, spin: 0, side: 'goon', heavy: true, kind: bar.kind, lvl: e.lvl || 0 })
    gs.events.push('roper_heave')
}

// #7775 gap 3: a live prop inside the lean-in ring? Roper's own width — the
// solid ring holds a body 10+ off the wood, so the grab reaches from just
// outside it (the same law his fetch already rides).
function propInRing(gs, p, rx, ry) {
    for (const q of gs.barrels) {
        if (Math.abs(q.x - p.x) <= rx && Math.abs(q.y - p.y) <= ry) return q
    }
    return null
}

// #7775 gap 3: the fight always answers first — an enemy inside the swing's own
// lane owns the press. The window is applySwing's own read (forward, reach,
// depth tol); the dying and the downed own nothing (a standing swing does not
// stomp them), so a field of corpses is the quiet street again.
function enemyInLane(gs, p, reach, tol) {
    for (const e of gs.enemies) {
        if (e.state === 'dying' || e.state === 'down') continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the lane is the fighter's own level
        const dx = (e.x - p.x) * p.face
        if (dx > -6 && dx <= reach && Math.abs(e.y - p.y) <= tol) return true
    }
    return false
}

// #7775 gap 3: the drop law — a grip (or any knockdown that lands here) while
// carrying puts the heavy back at the fighter's feet, one step ahead of the
// body. Walled feet shatter it instead: the wood gives way, and the carry is
// spent either way — no re-hoist on the spot.
function dropProp(gs, p) {
    const bar = p.hoist
    p.hoist = null
    if (!bar) return
    for (let k = 0; k <= 8; k++) {
        const x = clamp(p.x + p.face * 16 + (k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 8), 8, STAGE_W - 8)
        if (!blocked(gs, x, p.y, 0, p.lvl)) {   // #12691: the drop reads the fighter's own level
            gs.barrels.push({ id: bar.id, kind: bar.kind, hp: bar.hp, shake: 0, x, y: p.y })
            return
        }
    }
    gs.events.push('prop_shatter')
    gs.fx = { x: p.x, y: p.y }
}

// #7775 gap 3: the release — a thrown or kicked heavy leaves hand or foot with
// its mass law. ROLL kinds (the street's barrel, drum, girder, press) slide the
// lane flat; the CRATE arcs and hops (the throw from overhead, the kick a low
// bounce). `multi` is the kick's law — it runs over anyone in its path, one hit
// per man; a thrown heavy shatters where the blade sticks. The hit list rides
// as ids (JSON-safe like every carry — no closures, #391).
function releaseProp(gs, p, mode) {
    const bar = p.hoist
    p.hoist = null
    if (!bar) return
    const crate = bar.kind === 'crate'
    const pr = {
        id: gs.nextId++, x: p.x + p.face * 10, y: p.y, spin: 0, side: p.tag,
        heavy: true, kind: bar.kind, law: crate ? 'bounce' : 'roll', mode,
        dmg: mode === 'kick' ? CFG.propKick.dmg : CFG.propThrow.dmg,
        multi: mode === 'kick', hits: [], traveled: 0,
        vx: p.face * (mode === 'kick' ? CFG.propKickSpeed : CFG.propRollSpeed),
        z: 0, vz: 0, hops: 0, lvl: p.lvl || 0,
    }
    if (crate) { pr.z = mode === 'kick' ? 4 : 14; pr.vz = mode === 'kick' ? CFG.propCrate.kickVz : CFG.propCrate.vz }
    gs.projectiles.push(pr)
    gs.events.push(blue(p.tag, mode === 'kick' ? 'prop_roll' : 'prop_heave'))
}

// #8969 scout: the cabinet's meter law — a blow takes units of health, not the
// life; only an empty gauge (or the cabinet's instant-death attacks, which skip
// this door entirely) costs the bank. The i-frame and the down/dying states
// stay the gate: a flickering or fallen seat eats nothing.
function hitSeat(gs, p, dmg) {
    if (gs.mode !== 'play' || p.inv > 0 || p.state === 'dying' || p.state === 'down') return false
    // #12691: a blow on the wood drops the man — detach and snap to the
    // street BEFORE the wear (the fall IS the hit's cost; the seat lands on
    // the asphalt with the inv flicker, never mid-air over the plane).
    if (p.onLadder) {
        p.onLadder = false; p.climb = 0
        p.lvl = 0; p.z = 0; p.zv = 0
        p.x = LADDER_X; p.y = 164
        p.state = 'idle'; p.stateT = 0
    }
    p.hp -= dmg
    // #2882 rides the meter: a slice is still a blow eaten — the shared board
    // cools its chain and the seat's own punch chain cools with it, exactly
    // as the full stop did before the gauge.
    gs.chain = 0; gs.chainT = 0
    p.chain = 0; p.chainT = 0
    if (p.hp > 0) {
        // #9084: the breath — a surviving blow buys a flicker, the cabinet's
        // one-at-a-time cadence made flesh. Without it a surround ate the
        // meter on consecutive ticks (two goons, two units, inv never leaving
        // zero — the scout's head-on probe); with it the pair's second swing
        // flies past and the seat gets a beat to answer. The respawn flicker
        // (#2874) is the same language, a shorter sentence.
        p.inv = Math.max(p.inv, CFG.hitIFrames)
        return true
    }
    p.hp = 0
    playerDies(gs, p)
    return true
}

// A seat takes a hit that costs a life — the empty gauge or the cabinet's
// instant-death attacks. Both dragons wear the law; game over only when every
// pool is empty (S4: the partner carries on).
function playerDies(gs, p) {
    p.lives -= 1
    p.weapon = null
    p.throwKind = null   // #7775 gap 3: the delivery dies with the seat — no lingering kind
    dropProp(gs, p)   // #7775 gap 3: a life spent drops the load where it fell
    // #12691: the seat died ON the wood or the roof (the clock, a bullet —
    // the damage paths snap first, but death rides every law): the body
    // belongs to the street. Detach, reset the level, land on the asphalt —
    // the knock-remount nudge and the remount itself read street semantics.
    if (p.onLadder || (p.lvl || 0) === 1) {
        p.onLadder = false; p.climb = 0; p.lvl = 0
        p.y = 164; p.z = 0; p.zv = 0
    }
    // #8288: a life spent mid-grip puts the man back on his feet — the drop
    // law, the hoist's own (a load never outlives the hand that held it).
    // BEFORE the lives branch: a seat on its last life returns early (dying /
    // seat_down), and a dying seat never runs updateFighter's safety net —
    // the grip's release has to ride the death itself.
    if (p.holdId != null) {
        const held = gs.enemies.find((e) => e.id === p.holdId && e.state === 'held')
        if (held) { held.state = 'stagger'; held.stateT = CFG.hitstun; held.kb = 0 }
        p.holdId = null; p.knees = 0; p.holdT = 0
    }
    // #2882: damage is the full stop — whoever eats the blow, the shared
    // score board cools its chain (the arcade rewards pressing on untouched).
    gs.chain = 0; gs.chainT = 0
    // #8288: and the seat's own punch chain cools with it — the flurry died
    // on the blow that dropped him.
    p.chain = 0; p.chainT = 0
    gs.events.push(p.tag === 'billy' ? 'billy_die' : 'jimmy_die')
    if (p.lives <= 0) {
        p.out = true
        p.state = 'dying'; p.stateT = 0
        gs.livesFx = { tag: p.tag, t: CFG.livesFlash } // #2874: show the cost
        if (activeFighters(gs).length === 0) { gs.mode = 'gameover'; return }
        gs.events.push('seat_down')
        return
    }
    // #2874: the arcade knocked you flat before it put you back — a seat
    // losing a life drops where it fell for a beat (no input, no hits), then
    // remounts at the spawn point with the old i-frame flicker. Newcomers
    // read *why* the screen moved; the lethal law itself is untouched.
    p.state = 'down'; p.stateT = 0; p.z = 0; p.zv = 0
    p.knock = CFG.respawnKnock
    p.inv = CFG.respawnIFrames
    p.hp = CFG.gaugeUnits   // #8969: the cabinet refilled the meter with the life
    p.grabFrom = null
    gs.livesFx = { tag: p.tag, t: CFG.livesFlash }
    gs.enemies.forEach((e) => { if (e.state === 'grab' && e.tgt === p.tag) { e.state = 'stagger'; e.stateT = CFG.hitstun } })
}

// #8994: the clock's law — the counter reaching zero costs a life, as every
// source of the cabinet's rules repeats. It rides the death law itself (the
// knockdown, the remount at the spawn point, the i-frames, the refilled
// gauge; an empty bank still ends in seat_down/gameover) and deliberately
// does NOT clear the field — the street stays as it was; only the clock
// resets for the next try. Seats already paying for a fall (hitSeat's own
// guard: dying and down seats take no hits) pay no second time.
function timeUp(gs) {
    gs.events.push('time_up')
    for (const p of activeFighters(gs)) {
        if (p.state === 'down') continue
        playerDies(gs, p)
    }
    if (gs.mode !== 'gameover') gs.timeLeft = CFG.timeLimit
}

// hit an enemy; returns true if it died
// #8288: the fall — extracted verbatim from hurtEnemy's death branch so the
// shoulder throw's kill rides the same payout, fury, flair and dropped steel
// as any other takedown. Pure move: the law it carries is untouched.
function killEnemy(gs, e, seat) {
    e.state = 'dying'; e.stateT = 0
    const v = payTakedown(gs, ENEMY_DEF[e.kind].score)
    gs.scoreFlash = { v, t: 48, m: gs.chain } // #2810 item 6, #2882 rides the tag
    gs.events.push('ko')
    // #7775: the fury — one twin falls, the other answers. The survivor
    // carries the pair's grief as a clock: faster on the feet, a shorter
    // read, a shorter rest — and the yard HEARS it (a growl under the ko).
    if (isTwin(e.kind)) {
        const p = twinPartner(gs, e)
        if (p) { p.fury = CFG.twinFury.ticks; gs.events.push('twin_fury') }
    }
    // #2857 post-KO flair: the seat that dropped him poses over the body —
    // the arcade strut. A barrel's splinter pays score but never the pose.
    const hero = fighters(gs).find((pp) => pp.tag === seat)
    if (hero) { hero.flourish = CFG.flourishTicks; gs.events.push(blue(seat, 'flair')) }
    if (e.hasStick && !e.stickDropped) {
        e.hasStick = false
        gs.pickups.push({ x: e.x, y: e.y, kind: 'stick', bob: 0 })
    }
    // S3: armed goons pay out their steel when they go down
    if (e.hasKnife) {
        e.hasKnife = false
        gs.pickups.push({ x: e.x, y: e.y, kind: 'knife', bob: 0 })
    }
    // #2944: the whip carrier pays the arcade's reward loop too — kill the
    // man, take his leather. It clatters down like steel spat from wood.
    if (e.hasWhip) {
        e.hasWhip = false
        gs.pickups.push({ x: e.x, y: e.y, kind: 'whip', bob: 0, clatter: CFG.clatterTicks })
    }
}

function hurtEnemy(gs, e, dmg, knockdown, onDowned, seat, kind) {
    if (e.inv > 0 || e.state === 'dying' || e.state === 'getup') return false
    if (e.state === 'down' && !onDowned) return false
    // #12691: a blow on the wood drops the man — the grip is commitment and
    // the street is the only floor. Detach and snap BEFORE the damage flow
    // (which then claims the state: stagger or down, never climb). Enemies
    // have no fall physics: the snap IS the fall.
    if (e.onLadder) {
        e.onLadder = false; e.climb = 0; e.climbDest = 0
        e.lvl = 0; e.z = 0
        e.y = 164; e.x = LADDER_X
    }
    e.hp -= dmg
    // #2857 cadence readability: the red seat's bare jab bites with its own
    // voice — a snap, not a slam — so technique reads apart from power at an
    // ear. Billy's sounds and every knockdown keep the shared hit/hit_hard.
    // #8288: the knee in the grip gets its own voice — a short snap under
    // the hold, not the street's hit.
    const held = e.state === 'held'
    const knee = held && kind === 'knee'
    const jab = seat === 'jimmy' && kind === 'punch' && !knockdown && !held
    gs.events.push(blue(seat, knee ? 'knee' : jab ? 'jab' : knockdown ? 'hit_hard' : 'hit'))
    // #8767 item 5: the blow's own contact point — the shell's heavy-hit burst
    // lands where the fist/foot actually landed (the man's chest, a half-step
    // toward the swing), not wherever the striker stands. Same side-channel law
    // as gs.fx (#2819) and gs.gripFx (#2857): sim truth in, juice out; drain()
    // consumes it and clears the trail every step. Deterministic — no roll here.
    {
        const swinger = fighters(gs).find((pp) => pp.tag === seat)
        const toward = (swinger ? Math.sign(e.x - swinger.x) : 0) || -e.face
        gs.hitFx = { x: e.x - toward * 3, y: e.y - 14 }
    }
    // #2935 weight-true knockback: the blow imparts velocity by ITS weight,
    // divided by the man's MASS (giants barely rock), away from the striker's
    // x — the direction of the fist, not whatever way the goon faces. The
    // impulse rides decay in updateEnemy through blocked(): props hold, the
    // depth axis is never touched. Hashed — the slide is sim truth.
    {
        const K = CFG.knock
        const hero = fighters(gs).find((pp) => pp.tag === seat)
        const base = K[kind] ?? K.punch
        const steel = hero && hero.weapon === 'stick' && (kind === 'punch' || kind === 'kick')
        const dir = (hero ? Math.sign(e.x - hero.x) : 0) || -e.face
        const mass = K.mass[e.kind] || 1
        e.kb = dir * base * (steel ? K.stickMul : 1) * (knockdown ? K.downMul : 1) / mass
    }
    if (e.hp <= 0) {
        killEnemy(gs, e, seat)
        return true
    }
    if (knockdown) {
        e.state = 'down'; e.stateT = 0
        // #8093: the heavy family owns a deeper landing — a knockdown on a
        // giant (Abobo 1.7, the twins 1.55, the roper 1.5, mibobo 1.45)
        // announces itself with `thud_heavy`, the shell's hit-stop cue. The
        // mass line is the law: duel (1.35) and every lighter carrier never
        // push it. Deterministic sim output; drain() clears events each step.
        if ((CFG.knock.mass[e.kind] || 1) >= 1.45) gs.events.push('thud_heavy')
    }
    else if (held) {
        // #8288: the knee lands IN THE GRIP — the man reels where he is
        // held (the wobble is the read; the grip's lock is the truth, so
        // the hold never slides). A knockdown blow rips him loose instead —
        // the state falls to 'down' above and the grip empties itself.
        e.wob = seat === 'jimmy' ? 7 : 5
        e.kb = 0
    }
    else {
        e.state = 'stagger'; e.stateT = CFG.hitstun
        // #2857: the technician's jabs leave a wider wobble on the man they
        // rock — the red seat's hits read bigger at a glance than the blue's.
        e.wob = seat === 'jimmy' ? 7 : 4
    }
    e.flash = 6 // #2874: every landed blow lights the man white — hits SHOW
    return false
}

function fighterAttack(gs, p, kind) {
    if (p.state === 'punch' || p.state === 'kick' || p.state === 'spin' || p.state === 'throw' || p.state === 'whip'
        || p.state === 'bat' || p.state === 'hoist' || p.state === 'heave' || p.state === 'kickprop'
        // #8288: the grip and the close play answer their own presses — the
        // generic strike never sees them (the grip branch owns those inputs).
        || p.state === 'grab' || p.state === 'knee' || p.state === 'shoulder'
        || p.state === 'uppercut' || p.state === 'elbow'
        // #8314: the tail's committed beats own their own presses too.
        || p.state === 'spinkick' || p.state === 'headbutt'
        // #9355: the suplex's lift-hang-slam owns the seat whole.
        || p.state === 'suplex'
        // #11139 item 1: the rag-doll flight and its sprawl are not strikes —
        // the seat answers nothing until the tumble ends.
        || p.state === 'tossed' || p.state === 'tumble'
        // #12691: the wood owns the seat whole — the ladder branch returns
        // before attack inputs ever reach here; this is the belt-and-braces.
        || p.state === 'climb') return
    // #7775 gap 3: the heavy in hand answers the press first — PUNCH heaves it
    // overhead, KICK shoves it from the hands (the foot's own laws). The carry
    // outranks the spin: a load overhead is committed, and the surround heel is
    // an empty-hand trick.
    if (p.hoist) {
        if (kind === 'punch') { p.state = 'heave'; p.stateT = 0; return }
        if (kind === 'kick') { p.state = 'kickprop'; p.stateT = 0; return }
    }
    // the signature spin back-heel: a swing asked for while surrounded —
    // surround counts radially (the heel boots BOTH ways), unlike a aimed swing
    // #8288: the grip and the flight are not surround — a held man is in the
    // holder's arms and a flung body is air; the heel answers the standing.
    const grounded = gs.enemies.filter((e) => e.state !== 'dying' && e.state !== 'down'
        && e.state !== 'held' && e.state !== 'flung' && e.inv <= 0)
    // #12691: the surround counts the fighter's OWN level — a heel on the
    // street does not answer a climber on the wood.
    const near = grounded.filter((e) => (e.lvl || 0) === (p.lvl || 0) && Math.abs(e.x - p.x) <= CFG.spin.reach + 6 && Math.abs(e.y - p.y) <= 10)
    if (p.z === baseZ(p) && near.length >= 2) {
        p.state = 'spin'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'whoosh'))
        return
    }
    // #8288: the uppercut finisher — three landed bare punches build the
    // chain, and the next press is the rising strike that finishes it. The
    // spin's surround answered above (the back-heel's guarantee stands);
    // the grip, the load and the steel keep their own presses. The chain is
    // spent on the COMMIT, not on the landing — a whiffed finisher costs the
    // flurry it never paid for.
    if (kind === 'punch' && p.z === baseZ(p) && !p.weapon && !p.hoist && p.chain >= CFG.closePlay.chainFinish) {
        p.chain = 0; p.chainT = 0
        p.state = 'uppercut'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'uppercut'))
        return
    }
    // #7775 gap 3: the hoist — the quiet street's verb. Empty hands, no enemy
    // owning the punch lane, a live prop in the lean-in ring: the punch takes
    // the wood instead of splintering it. The steel law and the fight answer
    // first — a man in the lane, a weapon in hand or the spin's surround all
    // keep the press its own.
    if (kind === 'punch' && p.z === baseZ(p) && !p.weapon && !enemyInLane(gs, p, CFG.punch.reach, CFG.punch.depth + 2)) {
        const bar = propInRing(gs, p, CFG.propHoist.ring, CFG.propHoist.depth)
        if (bar) {
            gs.barrels = gs.barrels.filter((q) => q !== bar)
            p.hoist = bar
            p.state = 'hoist'; p.stateT = 0
            gs.events.push(blue(p.tag, 'prop_hoist'))
            return
        }
    }
    // #7775 gap 3: the kick-hurl — the foot's answer when no man owns the kick
    // lane: the heavy leaves as a ground shove (the roll runs the lane, the
    // crate low-bounces). A man in the lane still owns the press — the kick
    // stays a kick in the fight, exactly as the punch stays a splinter.
    if (kind === 'kick' && p.z === baseZ(p) && !enemyInLane(gs, p, CFG.kick.reach, CFG.punch.depth + 2)) {
        const bar = propInRing(gs, p, CFG.propKickRing, CFG.propKickDepth)
        if (bar) {
            gs.barrels = gs.barrels.filter((q) => q !== bar)
            p.hoist = bar
            p.state = 'kickprop'; p.stateT = 0
            gs.events.push(blue(p.tag, 'prop_hoist'))
            return
        }
    }
    // contextual PUNCH — the weapons wall (#2807): the knife is thrown, not
    // waved; the whip lashes. KICK stays a kick whatever you hold.
    // #7775 gap 3: the table throws too — dynamite, rock and carton leave the
    // hand on the same delivery beat (throwKind carries the kind out; the
    // hand empties on the release, the casing law's own read).
    if (kind === 'punch' && p.z === baseZ(p) && (p.weapon === 'knife' || p.weapon === 'dynamite' || p.weapon === 'rock' || p.weapon === 'carton')) {
        p.throwKind = p.weapon
        p.weapon = null
        p.state = 'throw'; p.stateT = 0
        return
    }
    // #7775 gap 3: the bat is the melee answer — its own swing, not a throw.
    if (kind === 'punch' && p.z === baseZ(p) && p.weapon === 'bat') {
        p.state = 'bat'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'bat'))
        return
    }
    if (kind === 'punch' && p.z === baseZ(p) && p.weapon === 'whip') {
        p.state = 'whip'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'whip'))
        return
    }
    // #7775: the rival's buffer — the bare strike (either seat, grounded or
    // air) is the read Jeff copies. The prop verbs, the spin and the steel
    // returned above and never enter it; the buffer is one strike deep.
    gs.lastStrike = { seat: p.tag, kind, t: gs.tick }
    // #8288: jump + PUNCH is the elbow — the close sweep that strikes
    // BEHIND (its own state machine and apply law below). #8314: the tail —
    // jump + KICK is the spinning jump kick now: the air KICK press takes the
    // spin (the elbow's own pattern one button over), and the flat air kick's
    // law retires with it. The heel's guarantee stands BY CONSTRUCTION — the
    // back-heel answers a grounded swing (p.z === 0, surround >= 2), the spin
    // kick is air-only (p.z > 0): the two can never answer the same press.
    if (p.z > baseZ(p)) {
        if (kind === 'punch') { p.state = 'elbow'; p.attackHit = new Set(); gs.events.push(blue(p.tag, 'whoosh')); return }
        p.state = 'spinkick'; p.stateT = 0; p.spinFlip = true; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'spinkick'))
        return
    }
    p.state = kind
    p.stateT = 0
    p.attackHit = new Set()
    gs.events.push(blue(p.tag, 'whoosh'))
}

function reachFor(p, kind) {
    if (kind === 'whip') return CFG.whip.reach
    if (kind === 'bat') return CFG.bat.reach   // #7775 gap 3: the table's swing owns its own arc
    if (kind === 'uppercut') return CFG.closePlay.uppercut.reach   // #8288: the finisher's own rise
    const stick = p.weapon === 'stick'
    if (kind === 'punch') return stick ? CFG.stickPunchReach : CFG.punch.reach
    return stick ? CFG.stickKickReach : CFG.kick.reach
}

function applySwing(gs, p) {
    // #8288: the uppercut's own config lives under closePlay — resolve it here
    // so the finisher rides the swing law whole (its reach, its dmg, its window)
    const cfg = p.state === 'uppercut' ? CFG.closePlay.uppercut : CFG[p.state]
    if (!cfg) return
    if (p.stateT < cfg.startup || p.stateT >= cfg.startup + cfg.active) return
    const reach = reachFor(p, p.state)
    const stick = p.weapon === 'stick'
    const dmg = stick ? CFG.stickDmg : p.state === 'whip' ? CFG.whip.dmg : cfg.dmg
    // #8288: the uppercut is a KNOCKDOWN — the finisher's payoff (the punch
    // chain's whole point: the third blow ends the man on his back).
    const down = p.state === 'kick' || stick || p.state === 'whip' || p.state === 'bat' || p.state === 'uppercut'
    const tol = p.state === 'whip' ? CFG.whip.depth : p.state === 'bat' ? CFG.bat.depth : CFG.punch.depth + 2
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id)) continue
        if (e.state === 'dying') continue
        // #8288: standing swings do not stomp, and the grip and the flight
        // are no one's target — the held man is in the holder's arms and a
        // flung body is already spent steel in the air.
        if (e.state === 'down' || e.state === 'held' || e.state === 'flung') continue
        // #12691: the blow lands on the swing's own level — street and roof
        // are different planes, and a swing never crosses them.
        if ((e.lvl || 0) !== (p.lvl || 0)) continue
        const dx = (e.x - p.x) * p.face
        if (dx > -6 && dx <= reach && Math.abs(e.y - p.y) <= tol) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, dmg, down, undefined, p.tag, p.state)
            // #8288: a landed BARE punch builds the chain — the uppercut
            // finishes what the chain built (the steel never does)
            if (p.state === 'punch' && !stick) { p.chain += 1; p.chainT = CFG.closePlay.chainWindow }
            if (p.state === 'whip') p.lash = CFG.whipFlash   // #2819: crack on the bite tick
        }
    }
    // barrels take the blows too — that is how the steel comes out
    // #12691: the wood carries no steel — a roof swing spares the street's barrels
    if ((p.lvl || 0) === 0) for (const bar of gs.barrels) {
        const key = 'b' + bar.id
        if (p.attackHit.has(key)) continue
        const dx = (bar.x - p.x) * p.face
        if (dx > -6 && dx <= reach && Math.abs(bar.y - p.y) <= tol) {
            p.attackHit.add(key)
            hurtBarrel(gs, bar)
            if (p.state === 'whip') p.lash = CFG.whipFlash
        }
    }
}

function applyJumpKick(gs, p) {
    if (p.z <= baseZ(p) + 2) return
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down') continue
        // #8288: the grip and the flight are not the boot's target
        if (e.state === 'held' || e.state === 'flung') continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the boot's own level
        if (Math.abs(e.x - p.x) <= 18 && Math.abs(e.y - p.y) <= CFG.punch.depth) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, CFG.jumpKickDmg, true, undefined, p.tag, 'jumpkick')
        }
    }
}

// #8288: the elbow — jump + PUNCH. The close sweep that strikes BEHIND:
// radial in x (front AND back of the dragon, the arcade's own read of the
// move), the depth law untouched. No below-hit (that is the boot's law), no
// knockdown (the elbow rocks; the finisher and the boot drop).
function applyElbow(gs, p) {
    const E = CFG.closePlay.elbow
    if (p.stateT < E.startup || p.stateT >= E.startup + E.active) return
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down') continue
        if (e.state === 'held' || e.state === 'flung') continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the elbow's own level
        if (Math.abs(e.x - p.x) <= E.reach && Math.abs(e.y - p.y) <= E.depth) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, E.dmg, false, undefined, p.tag, 'elbow')
        }
    }
}

// #8314: the spinning jump kick — jump + KICK. The air sibling of the heel:
// the radial sweep (BOTH ways, the heel's own law — the spin kicks behind and
// before), knockdown on the bite, and the wood takes the blow too. The face
// flip rides the landing (the landing block consumes spinFlip).
function applySpinkick(gs, p) {
    const S = CFG.closePlay.spinkick
    if (p.stateT < S.startup || p.stateT >= S.startup + S.active) return
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down') continue
        if (e.state === 'held' || e.state === 'flung') continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the spin kick's own level
        if (Math.abs(e.x - p.x) <= S.reach && Math.abs(e.y - p.y) <= S.depth) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, S.dmg, true, undefined, p.tag, 'spinkick')
        }
    }
    // #12691: the wood carries no steel — the roof spin spares the street's barrels
    if ((p.lvl || 0) === 0) for (const bar of gs.barrels) {
        const key = 'b' + bar.id
        if (p.attackHit.has(key)) continue
        if (Math.abs(bar.x - p.x) <= S.reach && Math.abs(bar.y - p.y) <= S.depth) {
            p.attackHit.add(key)
            hurtBarrel(gs, bar)
        }
    }
}

// #8314: the head-butt — double-tap a direction. The committed lunge: the
// crown leads the FORWARD window (the grip's own contact range reads close),
// knockdown on the bite, and the miss's own punish is the long recover.
function applyHeadbutt(gs, p) {
    const H = CFG.closePlay.headbutt
    if (p.stateT !== H.hit) return
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down') continue
        if (e.state === 'held' || e.state === 'flung') continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the crown's own level
        const dx = (e.x - p.x) * p.face
        if (dx >= 1 && dx <= H.reach && Math.abs(e.y - p.y) <= H.depth) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, H.dmg, true, undefined, p.tag, 'headbutt')
        }
    }
}

function applySpin(gs, p) {
    // #11260: the row is mown down, not dropped as one blob. The sweep takes
    // every man in the ring on the same tick, but the falls are ranked from
    // the dragon outward: the nearest goes down at once, each body after him
    // hangs a two-tick stagger behind (negative stateT = the fall has not
    // started; the art draws him reeling until his tick comes). stateT is
    // juice and never hashed, the hang rides inside the down case's own
    // count-up and ends when stateT reaches 0 — total time on the ground is
    // downTime plus the hang, the settled law untouched. A kill in the sweep
    // rides killEnemy's dying tumble whole (the guard below only staggers a
    // body that actually lands 'down').
    const victims = []
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down') continue
        // #8288: the heel sweeps the street, not the grip or the flight
        if (e.state === 'held' || e.state === 'flung') continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the heel sweeps its own level
        const dx = Math.abs(e.x - p.x)
        if (dx <= CFG.spin.reach && Math.abs(e.y - p.y) <= 10) {
            p.attackHit.add(e.id)
            victims.push([dx, e.id, e])
        }
    }
    victims.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    victims.forEach(([, , e], rank) => {
        hurtEnemy(gs, e, CFG.spin.dmg, true, undefined, p.tag, 'spin')
        if (rank > 0 && e.state === 'down') { e.stateT = -2 * rank; e.wob = 4 }
    })
    // #12691: the wood carries no steel — the roof heel spares the street's barrels
    if ((p.lvl || 0) === 0) for (const bar of gs.barrels) {
        const key = 'b' + bar.id
        if (p.attackHit.has(key)) continue
        if (Math.abs(bar.x - p.x) <= CFG.spin.reach && Math.abs(bar.y - p.y) <= 10) {
            p.attackHit.add(key)
            hurtBarrel(gs, bar)
        }
    }
}

function applyStomp(gs, p) {
    if (p.z > baseZ(p)) return
    for (const e of gs.enemies) {
        if (e.state !== 'down' || p.attackHit.has(e.id)) continue
        if ((e.lvl || 0) !== (p.lvl || 0)) continue   // #12691: the stomp's own level
        if (Math.abs(e.x - p.x) <= reachFor(p, 'kick') && Math.abs(e.y - p.y) <= 9) {
            p.attackHit.add(e.id)
            e.inv = 0
            hurtEnemy(gs, e, 1, false, true, p.tag, 'stomp')
            if (e.hp > 0) { e.state = 'down'; e.stateT = Math.floor(CFG.downTime / 2) }
            gs.events.push('stomp')
        }
    }
}

// #8288: the shoulder throw — the man leaves the hands at the dragon's
// facing, at his own weight's speed (#2935's weight law rides the arm: the
// giant flies short). The flight is the kb's own slide at the throw's
// friction, blocked() holds it at wood, and every standing man it crosses
// takes ONE knockdown blow each — the thrown body is a weapon, the arcade's
// own read. A kill on the release rides killEnemy's law whole (payout,
// fury, flair, dropped steel); the body still leaves the hands either way.
function flingHeld(gs, p, e) {
    const C = CFG.closePlay
    const dir = p.face
    e.hp -= C.throwDmg
    e.flash = 6
    e.flingDir = dir
    e.flightHits = []
    e.kb = 0
    if (e.hp <= 0) {
        killEnemy(gs, e, p.tag)
        e.kb = dir * C.throwSpeed / (CFG.knock.mass[e.kind] || 1)
        return
    }
    e.state = 'flung'; e.stateT = 0
    e.kb = dir * C.throwSpeed / (CFG.knock.mass[e.kind] || 1)
    e.flingBy = p.tag   // the crossing's payout rides the thrower's tag
    gs.events.push(blue(p.tag, 'shoulder'))
}

// #9355 (#7775 gap 4): the suplex's release — the arcade's own read: the man
// leaves the hands OVERHEAD and lands on his head BEHIND the dragon. Same
// laws the shoulder rides whole (mass divides the hurl, the flight crosses
// the street one knockdown blow at a time, a kill on the release rides
// killEnemy's law — payout, fury, flair, dropped steel); the one difference
// is the direction: the shoulder hurls where the dragon faces, the suplex
// hurls the way his back points. The held law keeps him in the hold until
// this tick — the slam is the only road out but the air.
function suplexSlam(gs, p, e) {
    const S = CFG.closePlay.suplex
    const dir = -p.face
    e.hp -= S.dmg
    e.flash = 6
    e.flingDir = dir
    e.flightHits = []
    e.kb = 0
    if (e.hp <= 0) {
        killEnemy(gs, e, p.tag)
        e.kb = dir * S.flight / (CFG.knock.mass[e.kind] || 1)
        return
    }
    e.state = 'flung'; e.stateT = 0
    e.kb = dir * S.flight / (CFG.knock.mass[e.kind] || 1)
    e.flingBy = p.tag
    gs.events.push(blue(p.tag, 'suplex'))
}

export function updateFighter(gs, p, pad) {
    // #8314: the double-tap edges — captured before ANY early return so the
    // tap memory never rots in a state the machine skips (dying, out, knock).
    // A rising edge is a fresh press of that direction this tick; the memory
    // itself (lastTapT/lastTapDir) is juice-adjacent input state and never
    // rides stateHash (the presses/pressCooldown precedent).
    const tapLEdge = !!pad.left && !p.prevLeft
    const tapREdge = !!pad.right && !p.prevRight
    p.prevLeft = !!pad.left
    p.prevRight = !!pad.right
    // #2819: a bitten whip keeps its crack-flash a beat past the bite tick
    if (p.lash > 0) p.lash -= 1
    if (p.out) { if (p.state === 'dying') p.stateT += 1; return }
    if (p.state === 'dying') { p.stateT += 1; return }
    // #2874 knockdown beat: flat on the boards, off the input stream, until
    // the beat ends — then the old spawn rule remounts the seat.
    if (p.knock > 0) {
        p.knock -= 1
        if (p.knock === 0) {
            p.state = 'idle'; p.stateT = 0
            // #12691 insurance: the remount reads street semantics, and a roof
            // fighter who somehow reached the knock beat up there would remount
            // at camX+30 in mid-air over the plane. playerDies already lands a
            // roof/ladder death on the street before the beat — this keeps the
            // remount law self-contained if any future road ever sets knock.
            if ((p.lvl || 0) === 1) { p.lvl = 0; p.onLadder = false; p.climb = 0; p.y = 164; p.z = 0; p.zv = 0 }
            p.x = clamp(gs.camX + (p.tag === 'billy' ? 30 : 44), 8, STAGE_W - 8)
            let nudge = 0
            while (blocked(gs, p.x, p.y, 0, p.lvl) && nudge++ < 60) p.x = clamp(p.x + 8, 8, STAGE_W - 8)
        }
        return
    }
    // #2857 juice beats: the relief pose and the KO flourish fade on their own
    // clocks; the glint fades with the sprint (re-stamped while closing).
    if (p.relief > 0) p.relief -= 1
    if (p.flourish > 0) p.flourish -= 1
    // #7775 gap 3: the drop law — a grip (or any knockdown that lands here)
    // while carrying puts the heavy back at the feet; walled feet shatter it.
    // A life spent already dropped it inside playerDies — this catches the grip.
    if (p.hoist && (p.state === 'grabbed' || p.state === 'down' || p.knock > 0)) {
        dropProp(gs, p)
        if (p.state === 'hoist' || p.state === 'carry' || p.state === 'heave' || p.state === 'kickprop') { p.state = 'idle'; p.stateT = 0 }
    }
    // #8288: the grip's drop law — a seat that leaves the grip by ANY road
    // but the grip's own sequence (a knockdown landing here, a state flip)
    // puts the man back on his feet. playerDies releases his own directly;
    // this is the safety net for every other road.
    if (p.holdId != null && p.state !== 'grab' && p.state !== 'knee' && p.state !== 'shoulder' && p.state !== 'suplex') {
        const h = gs.enemies.find((e) => e.id === p.holdId && e.state === 'held')
        if (h) { h.state = 'stagger'; h.stateT = CFG.hitstun; h.kb = 0 }
        p.holdId = null; p.knees = 0; p.holdT = 0
    }
    const px0 = p.x, py0 = p.y
    if (p.inv > 0) p.inv -= 1
    if (p.pressCooldown > 0) p.pressCooldown -= 1

    // grabbed: mash B (kick) to break free
    if (p.state === 'grabbed') {
        p.guard = 0   // #2857: a seat in grips is the rescue's problem, not a glint's
        p.stateT += 1
        if (pad.b && p.pressCooldown <= 0) { p.presses += 1; p.pressCooldown = 6; gs.events.push(blue(p.tag, 'struggle')) }
        const holder = gs.enemies.find((e) => e.state === 'grab' && e.tgt === p.tag)
        // #2851 release law: a grip is only as strong as the thug holding it.
        // When a partner's fists stagger or drop the holder, his prize comes
        // loose — the arcade freed you when the grabber took a hit. Short
        // i-frames so the next windup can't re-steal the seat mid-relief.
        // (matched by grip, not id: the harness fixtures reuse ids; the law
        // must read the same truth the eye sees — who is holding me?)
        if (!holder) {
            // #2857 grip-break juice: the impact reports where it landed (the
            // shell flashes steel-blue there) and the freed seat throws his
            // arms up — relief you can read across the yard.
            const gone = gs.enemies.find((q) => q.tgt === p.tag && q.state !== 'grab')
            gs.gripFx = { x: gone ? gone.x : p.x, y: gone ? gone.y : p.y }
            p.state = 'idle'; p.stateT = 0; p.presses = 0; p.grabFrom = null
            p.inv = Math.max(p.inv, 24)
            p.relief = CFG.reliefTicks
            gs.events.push(blue(p.tag, 'escape'))
            return
        }
        if (p.presses >= CFG.grabEscape) {
            p.state = 'idle'; p.stateT = 0; p.presses = 0; p.grabFrom = null
            // #2935: the struggle shoves the grabber off the seat — the
            // release law (#2851) now carries the push its animation promised.
            if (holder) { holder.state = 'stagger'; holder.stateT = CFG.hitstun; holder.attackCooldown = 80; gs.gripFx = { x: holder.x, y: holder.y }; holder.kb = (Math.sign(holder.x - p.x) || -holder.face) * CFG.knock.punch / (CFG.knock.mass[holder.kind] || 1) }
            p.relief = CFG.reliefTicks
            gs.events.push(blue(p.tag, 'escape'))
        } else if (p.stateT >= CFG.grabTimeout) {
            p.state = 'idle'; p.presses = 0; p.grabFrom = null
            hitSeat(gs, p, CFG.seatGrab)   // #8969: the beating costs units, not the bank
            // #10070: the release law, the timeout's own sentence — the knee
            // that ends the beat ends the grip too. The mash path (#2935)
            // staggers the holder off the seat; this path used to leak him:
            // a 'grab' state has no exit of its own (his AI reads 'walk', his
            // commitment never lapses), so a thug who survived the knee froze
            // mid-hold forever — drifting with the seat, parked behind a
            // masher's face where his whiffs could never reach, the wave
            // never clearing. The hold is spent; he reels off it.
            if (holder) { holder.state = 'stagger'; holder.stateT = CFG.hitstun; holder.attackCooldown = 80; gs.gripFx = { x: holder.x, y: holder.y }; holder.kb = (Math.sign(holder.x - p.x) || -holder.face) * CFG.knock.punch / (CFG.knock.mass[holder.kind] || 1) }
        }
        return
    }

    // #11139 item 1: the giant-family rag-doll toss — the flight and the
    // landing. The giant's TOSS release put the seat in the air (z/zv/vx set
    // there); here the horizontal flight steps and the SHARED z-physics below
    // flies the vertical arc (no duplicated gravity — this branch falls through
    // to it on purpose). On the landing tick the z-physics deals the blow and
    // sprawls the seat (tumble); the tumble beats, then the seat rises. No pad
    // steering mid-air (canWalk excludes 'tossed'), no attack, no jump out.
    if (p.state === 'tossed') {
        // horizontal flight — friction bleeds the launch; a wall stops it dead
        // and the arc drops straight down (no stuckFree risk, vx just halts).
        const nx = p.x + p.vx
        if (blocked(gs, nx, p.y, 0, p.lvl)) p.vx = 0
        else p.x = nx
        p.vx *= CFG.giantToss.friction
    } else if (p.state === 'tumble') {
        p.stateT += 1
        p.vx = 0
        if (p.stateT >= CFG.giantToss.tumble) { p.state = 'idle'; p.stateT = 0 }
    }

    // #8288: the grip — the dragons' close play. The walk-in landed it (the
    // trigger below); from here the grip owns the seat's inputs: PUNCH is
    // the knee (three of them, and then the punch IS the shoulder), KICK is
    // the shoulder at any time, and the grip walks the lane with the man
    // locked in front. The generic fighterAttack never sees a grip press.
    if (p.state === 'grab' || p.state === 'knee') {
        const held = gs.enemies.find((e) => e.id === p.holdId && e.state === 'held')
        if (!held) {
            // the man slipped away or fell elsewhere — the grip is empty
            p.state = 'idle'; p.stateT = 0; p.knees = 0; p.holdT = 0; p.holdId = null
        } else {
            p.stateT += 1
            p.holdT += 1
            if (p.state === 'grab') {
                if ((pad.a || pad.jump) && p.pressCooldown <= 0) {
                    // #9355 (#7775 gap 4): the suplex — A inside the grip is
                    // the lift. The man's render clock starts here (the art's
                    // lift/arch/slam beats ride it; juice law, never the hash);
                    // the state machine below owns the rest of the commitment.
                    p.state = 'suplex'; p.stateT = 0; p.pressCooldown = 6
                    held.suplex = 0
                } else if (pad.b && p.pressCooldown <= 0) {
                    p.state = 'shoulder'; p.stateT = 0; p.pressCooldown = 6
                } else if (pad.punch && p.pressCooldown <= 0) {
                    p.pressCooldown = 4
                    if (p.knees >= CFG.closePlay.knees) { p.state = 'shoulder'; p.stateT = 0 }  // the sequence finished — the punch IS the shoulder
                    else { p.state = 'knee'; p.stateT = 0 }
                } else if (p.holdT >= CFG.closePlay.hold) {
                    // the man slips free — onto his feet, reeling, and out
                    // of the grip's reach for a beat (the re-grab is earned)
                    held.state = 'stagger'; held.stateT = CFG.hitstun
                    held.kb = (Math.sign(held.x - p.x) || -held.face) * CFG.knock.punch / (CFG.knock.mass[held.kind] || 1)
                    p.state = 'idle'; p.stateT = 0; p.knees = 0; p.holdT = 0; p.holdId = null
                    p.pressCooldown = 12
                    gs.events.push(blue(p.tag, 'escape'))
                }
            } else { // the knee's beat — the blow lands on tick 2, the grip reclaims
                if (p.stateT === 2) {
                    hurtEnemy(gs, held, CFG.closePlay.kneeDmg, false, undefined, p.tag, 'knee')
                    if (held.state === 'held') p.knees += 1
                    else { p.state = 'idle'; p.stateT = 0; p.knees = 0; p.holdT = 0; p.holdId = null }  // the knee ended him
                }
                if (p.state === 'knee' && p.stateT >= CFG.closePlay.kneeTotal) { p.state = 'grab'; p.stateT = 0 }
            }
        }
    } else if (p.state === 'shoulder') {
        // #8288: the shoulder's read — the wind-up, then the man leaves the
        // hands on the wind tick; the pose holds a beat past the release.
        p.stateT += 1
        if (p.stateT === CFG.closePlay.shoulderWind && p.holdId != null) {
            const held = gs.enemies.find((e) => e.id === p.holdId && e.state === 'held')
            if (held) flingHeld(gs, p, held)
            p.holdId = null; p.knees = 0; p.holdT = 0
        }
        if (p.stateT >= CFG.closePlay.shoulderTotal) { p.state = 'idle'; p.stateT = 0 }
    } else if (p.state === 'suplex') {
        // #9355 (#7775 gap 4): the suplex's beat — the lift (the man rises
        // overhead, render clock riding), the hang (the dragon holds him
        // there, locked and helpless), and the SLAM on the hang's end: the
        // release rides suplexSlam, the pose holds a beat past it (the
        // landing's read). The grip's lock keeps the man close over the whole
        // commitment; a hit anywhere in it is the arcade's own punish — the
        // drop law puts the man back on his feet.
        p.stateT += 1
        const S = CFG.closePlay.suplex
        const held = gs.enemies.find((e) => e.id === p.holdId && e.state === 'held')
        if (held) held.suplex = (held.suplex || 0) + 1
        if (p.stateT === S.lift + S.arch) {
            if (held) { held.suplex = null; suplexSlam(gs, p, held) }
            p.holdId = null; p.knees = 0; p.holdT = 0
        }
        if (p.stateT >= S.total) { p.state = 'idle'; p.stateT = 0 }
    }

    // attack state machines
    if (p.state === 'punch' || p.state === 'kick' || p.state === 'whip' || p.state === 'bat' || p.state === 'uppercut') {
        p.stateT += 1
        // #8288: the uppercut's config lives under closePlay — the finisher's
        // own window, or the state machine reads an undefined cfg and crashes
        const cfg = p.state === 'uppercut' ? CFG.closePlay.uppercut : CFG[p.state]
        applySwing(gs, p)
        // #8288: the uppercut is a fist, not a foot — no stomp under the rise
        if (p.state !== 'whip' && p.state !== 'bat' && p.state !== 'uppercut') { applyJumpKick(gs, p); applyStomp(gs, p) }
        if (p.stateT >= cfg.startup + cfg.active + cfg.recover) { p.state = p.z > baseZ(p) ? 'jump' : 'idle'; p.stateT = 0 }
    } else if (p.state === 'elbow') {
        // #8288: the elbow's beat — its own sweep law (applyElbow): the close
        // radial that strikes behind. No below-hit — that is the boot's law.
        p.stateT += 1
        applyElbow(gs, p)
        if (p.stateT >= CFG.closePlay.elbow.startup + CFG.closePlay.elbow.active + CFG.closePlay.elbow.recover) { p.state = p.z > baseZ(p) ? 'jump' : 'idle'; p.stateT = 0 }
    } else if (p.state === 'spinkick') {
        // #8314: the spin kick's beat — the heel's radial sweep in the air on
        // its own clock; the landing flips the face (the landing block's
        // spinFlip), whatever state the special left the seat in.
        p.stateT += 1
        applySpinkick(gs, p)
        if (p.stateT >= CFG.closePlay.spinkick.startup + CFG.closePlay.spinkick.active + CFG.closePlay.spinkick.recover) { p.state = p.z > baseZ(p) ? 'jump' : 'idle'; p.stateT = 0 }
    } else if (p.state === 'headbutt') {
        // #8314: the butt's beat — the crown lands on its own tick, and the
        // long recover is the miss's own punish.
        p.stateT += 1
        applyHeadbutt(gs, p)
        if (p.stateT >= CFG.closePlay.headbutt.total) { p.state = 'idle'; p.stateT = 0 }
    } else if (p.state === 'throw') {
        p.stateT += 1
        // #7775 gap 3: the delivery beat answers for the whole table — the
        // knife's throw, and the table's own mass laws on the same beat.
        if (p.stateT === CFG.throwK.startup) {
            if (p.throwKind === 'dynamite') throwDynamite(gs, p)
            else if (p.throwKind === 'rock') throwRock(gs, p)
            else if (p.throwKind === 'carton') throwCarton(gs, p)
            else throwKnife(gs, p)
        }
        if (p.stateT >= CFG.throwK.total) { p.state = 'idle'; p.stateT = 0; p.throwKind = null }
    } else if (p.state === 'spin') {
        p.stateT += 1
        applySpin(gs, p)
        if (p.stateT >= CFG.spin.total) { p.state = 'idle'; p.stateT = 0 }
    } else if (p.state === 'hoist') {
        // #7775 gap 3: the grab's read — the lift commits a beat before the carry
        p.stateT += 1
        if (p.stateT >= CFG.propHoist.lift) { p.state = 'carry'; p.stateT = 0 }
    } else if (p.state === 'heave') {
        // #7775 gap 3: the overhead heave — the release rides the startup tick
        p.stateT += 1
        if (p.stateT === CFG.propThrow.startup) releaseProp(gs, p, 'throw')
        if (p.stateT >= CFG.propThrow.total) { p.state = 'idle'; p.stateT = 0 }
    } else if (p.state === 'kickprop') {
        // #7775 gap 3: the foot shove — the same release on the foot's own clock
        p.stateT += 1
        if (p.stateT === CFG.propKick.startup) releaseProp(gs, p, 'kick')
        if (p.stateT >= CFG.propKick.total) { p.state = 'idle'; p.stateT = 0 }
    }

    // #12691: the wood — the ladder's own branch, ahead of every attack/walk/
    // physics law below. The grip is the commitment: while a seat is ON the
    // wood there is no punch, no kick, no jump, no depth walk — the climb
    // carries it (x and y locked to the wood, z the climb's own height), and
    // the top and the bottom are the only doors off. This is the arcade's
    // two-level law: the roof is a place you earn with the wood, and a seat
    // that climbs is a seat the bat Williams answers.
    if (p.onLadder) {
        p.state = 'climb'; p.stateT += 1
        const dir = pad.up ? 1 : pad.down ? -1 : 0
        if (dir !== 0) {
            p.climb = clamp(p.climb + dir / 40, 0, 1)
            p.z = p.climb * ROOF_Z
            p.x = LADDER_X; p.y = FACADE_Y
        }
        if ((dir === 1 && p.climb >= 1) || (dir === -1 && p.climb <= 0)) {
            // the top or the bottom: step off onto the level. The climb is one
            // commitment — no attack cooldown on the step-off (the enemy's
            // 14-tick cool is the thug's own law, not the seat's).
            p.onLadder = false
            p.lvl = dir === 1 ? 1 : 0
            p.z = p.lvl * ROOF_Z
            p.y = p.lvl === 1 ? 152 : 164
            p.state = 'idle'; p.stateT = 0
            gs.events.push('climb_off')
        }
        return
    }
    // the grab: ArrowUp at the wood's foot (street, on the sidewalk strip in
    // front of the facade at the wood's center line) takes it up; ArrowDown at
    // the roof's lip takes it down. A held press — the wood is position-and-
    // direction, exactly the enemy's gate; the depth walk is solid at the
    // wood's own x anyway, so a held press can never fight the depth axis here.
    // Only a free, grounded seat takes it: idle or walk, no load, no grip, no
    // committed beat (the jump gate's own states, plus the prop carry).
    const atWood = Math.abs(p.x - LADDER_X) <= LADDER_TOL
    const free = (p.state === 'idle' || p.state === 'walk') && !p.hoist && p.holdId == null && p.z === baseZ(p)
    if (free) {
        if ((p.lvl || 0) === 0 && pad.up && p.z === 0 && p.y >= FACADE_Y && p.y <= FACADE_Y + 10 && atWood) {
            p.onLadder = true; p.climb = 0; p.state = 'climb'; p.stateT = 0
            p.x = LADDER_X; p.y = FACADE_Y; p.z = 0
            gs.events.push('climb_grab')
            return
        }
        if ((p.lvl || 0) === 1 && pad.down && p.z === ROOF_Z && p.y >= FACADE_Y - 14 && atWood) {
            p.onLadder = true; p.climb = 1; p.state = 'climb'; p.stateT = 0
            p.x = LADDER_X; p.y = FACADE_Y; p.z = ROOF_Z
            gs.events.push('climb_grab')
            return
        }
    }

    // new attack inputs
    if (pad.b) fighterAttack(gs, p, 'kick')
    else if (pad.punch) fighterAttack(gs, p, 'punch')

    // jump: the A verb (Space / pad.a). ArrowUp/Down are the DEPTH axis —
    // in a belt-scroller the stick walks the street, the buttons do the tricks.
    // #7775 gap 3: no jump under a load — the carry's own states hold the feet.
    // #8288: no jump out of the grip or the finisher's rise — the hold and
    // the uppercut are committed beats.
    if ((pad.a || pad.jump) && p.z === baseZ(p) && !p.hoist && p.state !== 'punch' && p.state !== 'kick' && p.state !== 'spin' && p.state !== 'throw' && p.state !== 'whip' && p.state !== 'bat'
        && p.state !== 'grab' && p.state !== 'knee' && p.state !== 'shoulder' && p.state !== 'uppercut'
        // #8314: no jump out of the tail's committed beats either.
        && p.state !== 'spinkick' && p.state !== 'headbutt'
        // #9355: no jump out of the suplex — the lift is the commitment, and
        // A already spent itself there (the trigger above outranks this block).
        && p.state !== 'suplex'
        // #11139 item 1: no jump out of the toss's flight or its sprawl — the
        // giant owns the air; the floor's beat is the seat's to absorb.
        && p.state !== 'tossed' && p.state !== 'tumble') {
        p.z = 0.001; p.zv = CFG.jumpV
        p.state = 'jump'; p.stateT = 0
        gs.events.push(blue(p.tag, 'jump'))
    }
    // #12691: the floor is the fighter's own level — a jump on the roof lands
    // back on the roof (z returns to ROOF_Z, never through the plane).
    const floor = baseZ(p)
    if (p.z > floor || p.zv > 0) {
        p.z += p.zv
        p.zv -= CFG.jumpG
        if (p.z <= floor) {
            p.z = floor; p.zv = 0
            if (p.state === 'jump') { p.state = 'idle'; p.stateT = 0 }
            // #8314: the spin kick's landing flips the face — consumed here,
            // whatever state the special left the seat in.
            if (p.spinFlip) { p.face = -p.face; p.spinFlip = false }
            // #11139 item 1: the rag-doll landing — the toss ends on the floor
            // with one blow, then the sprawl. The generic 'land' juice is
            // suppressed for the toss (the thud IS the landing's sound). The
            // death guard: hitSeat may end the seat (playerDies sets 'down'),
            // so the tumble is only claimed while the seat is still 'tossed'.
            if (p.state === 'tossed') {
                p.vx = 0
                hitSeat(gs, p, CFG.giantToss.dmg)
                // the sprawl is claimed on the state alone: hitSeat may have
                // ended the seat (playerDies sets 'down' — no tumble), or the
                // blow may have been eaten by i-frames (false, state stays
                // 'tossed' — the floor still claims him).
                if (p.state === 'tossed') { p.state = 'tumble'; p.stateT = 0 }
                gs.events.push(blue(p.tag, 'thud_heavy'))
            } else {
                gs.events.push(blue(p.tag, 'land'))
            }
        }
    }

    // walking (locked out mid-swing on the ground; air keeps drift).
    // Barrels are solid to grounded bodies — walk round them, hop over them.
    let moving = false
    // #8288: the grip walks the lane — the hold drags the man with it
    const canWalk = (p.z > 0 && p.state !== 'tossed') || p.state === 'idle' || p.state === 'walk' || p.state === 'carry' || p.state === 'grab' // #7775 gap 3: the carry walks the lane; #11139: the toss owns the air, not the pad
    const solid = p.z <= baseZ(p) + 8   // #12691: grounded-feel is level-relative — a roof fighter walking the plane is solid to its own edges
    if (canWalk) {
        let denyL = false
        let denyR = false
        if (pad.left) { p.face = -1; if (solid && blocked(gs, p.x - CFG.walkSpeed, p.y, 0, p.lvl)) denyL = true; else { p.x -= CFG.walkSpeed; moving = true } }
        if (pad.right) { p.face = 1; if (solid && blocked(gs, p.x + CFG.walkSpeed, p.y, 0, p.lvl)) denyR = true; else { p.x += CFG.walkSpeed; moving = true } }
        const wantU = pad.up && p.z === baseZ(p)
        const wantD = pad.down && p.z === baseZ(p)
        if (wantU && !(blocked(gs, p.x, p.y - CFG.deepSpeed, 0, p.lvl))) { p.y -= CFG.deepSpeed; moving = true }
        if (wantD && !(blocked(gs, p.x, p.y + CFG.deepSpeed, 0, p.lvl))) { p.y += CFG.deepSpeed; moving = true }
        // #9291: the straight press walks AROUND the wood, it does not lean on
        // it. The goons' body law (moveEntity's k-slip) already slides a denied
        // step to the nearest open lane — "real thugs walk AROUND the barrels,
        // they do not lean on them" — and the fighters wore no slip of their
        // own: a held forward into a squat barrel froze the seat on the spot
        // while the wave gate waited on leadX and the stage clock spent lives
        // on the empty street (measured: seed 1, frozen at 419 against the
        // 560 trigger, clock deaths at ticks 5944 and 11884, foes empty). A
        // refused horizontal step with no depth wanted now takes the same
        // slip — down lane first, then up, the enemy law's own order — inside
        // the band. Depth input is never slipped: the dodge axis stays the
        // player's own.
        if ((denyL || denyR) && !wantU && !wantD) {
            for (let k = 2; k <= 32; k++) {
                const dn = clamp(p.y + k, DEEP_TOP, bandBot(p.lvl || 0))
                const up = clamp(p.y - k, DEEP_TOP, bandBot(p.lvl || 0))
                let slipped = false
                for (const lane of [dn, up]) {
                    if (lane !== p.y && !blocked(gs, p.x, lane, 0, p.lvl)) { p.y = lane; moving = true; slipped = true; break }
                }
                if (slipped) break
            }
        }
    }
    p.x = clamp(p.x, 8, STAGE_W - 8)
    p.y = clamp(p.y, DEEP_TOP, bandBot(p.lvl || 0))
    if (p.z <= baseZ(p) + 8) stuckFree(gs, p)
    // #8288: the grip is not a walk state — the hold survives the stride
    // (the drag reads through the pose; the grip's clock keeps running).
    if (p.z === baseZ(p) && p.state !== 'grab') p.state = moving ? 'walk' : (p.state === 'walk' ? 'idle' : p.state)
    if (moving || p.state !== 'idle') p.anim += 1

    // #8288: the man rides the grip — locked in front of the dragon, on the
    // dragon's lane, facing his holder. The grip's lock IS the position
    // truth (the held law forces his kb to zero; the slide never moves him).
    if (p.holdId != null && (p.state === 'grab' || p.state === 'knee' || p.state === 'suplex')) {
        const held = gs.enemies.find((e) => e.id === p.holdId && e.state === 'held')
        // #9355: the suplex's lock rides close — the man is OVERHEAD for the
        // lift and the hang, not out in front; the hold's x-truth stays the
        // holder's law (the art lifts him the rest of the way, draw-only).
        if (held) { held.x = clamp(p.x + p.face * (p.state === 'suplex' ? 3 : 9), 8, STAGE_W - 8); held.y = p.y; held.face = -p.face; held.kb = 0 }
    }

    // #8288: the hair-grab is a WALK-IN — the arcade never gave it a button.
    // A staggered (leaning) man walked into by a grounded, bare-handed
    // dragon, in the facing lane inside the contact window, is the grip's
    // invite. A standing man is never grabbed — the lean is the invite, and
    // the stagger's own window is the rhythm: hit, lean, grab.
    if (p.z === baseZ(p) && !p.weapon && !p.hoist && p.holdId == null && p.pressCooldown <= 0
        && (p.state === 'idle' || p.state === 'walk')) {
        const mark = gs.enemies.find((e) => e.state === 'stagger' && e.inv <= 0 && (e.lvl || 0) === (p.lvl || 0) &&
            (e.x - p.x) * p.face > 0 && Math.abs(e.x - p.x) <= CFG.closePlay.gripRange && Math.abs(e.y - p.y) <= 7)
        if (mark) {
            mark.state = 'held'; mark.stateT = 0; mark.kb = 0; mark.wob = 0
            p.state = 'grab'; p.stateT = 0; p.knees = 0; p.holdT = 0; p.holdId = mark.id
            gs.events.push(blue(p.tag, 'grabhold'))
        }
    }

    // #8314: the head-butt — double-tap a direction. The trigger spends the
    // memory (one double-tap is one butt), the grip outranks the butt (the
    // walk-in above owns the seat on this same tick — its state law does the
    // ranking), and the miss's own punish is the long recover in the state
    // machine. The tap faces the lunge: the crown leads where the feet point.
    const tapDir = tapLEdge ? -1 : tapREdge ? 1 : 0
    if (tapDir !== 0 && (p.state === 'idle' || p.state === 'walk')) {
        if (p.lastTapDir === tapDir && gs.tick - p.lastTapT <= CFG.closePlay.tapWindow) {
            p.lastTapT = -999; p.lastTapDir = 0
            if (p.z === 0 && !p.hoist && !p.weapon && p.pressCooldown <= 0) {
                p.face = tapDir
                p.state = 'headbutt'; p.stateT = 0; p.attackHit = new Set(); p.pressCooldown = 8
                gs.events.push(blue(p.tag, 'headbutt'))
            }
        } else {
            p.lastTapT = gs.tick; p.lastTapDir = tapDir
        }
    }

    // #2857 guardian telegraph: a dragon sprinting the thug who holds his
    // brother wears a glint trail — help is visibly on the way before it
    // lands. Honest by construction: it stamps only when boots actually move
    // toward the holder this tick, so a seat ignoring the grip earns no
    // promise. Juice only — the trail never touches stateHash.
    if (gs.jimmy) {
        const ally = p === gs.billy ? gs.jimmy : gs.billy
        const holder = ally && !ally.out && ally.state === 'grabbed'
            ? gs.enemies.find((e) => e.state === 'grab' && e.tgt === ally.tag) : null
        const mx = p.x - px0, my = p.y - py0
        if (holder && (holder.x - px0) * mx + (holder.y - py0) * my > 0) p.guard = CFG.guardTicks
        else if (p.guard > 0) p.guard -= 1
    }

    // weapon pickups — one in hand, the original carries no armoury. First
    // dragon home takes the steel (S4: both seats may arm, never one seat two).
    for (let i = gs.pickups.length - 1; i >= 0; i--) {
        const q = gs.pickups[i]
        q.bob += 1
        if (q.clatter > 0) q.clatter -= 1
        if (q.stick > 0) { q.stick -= 1; continue }   // still standing in the asphalt
        if (Math.abs(q.x - p.x) > 10 || Math.abs(q.y - p.y) > 8) continue
        if (q.kind === 'chicken') {
            // #9168 item 1: the walk-over eat — a wounded seat buys the unit
            // back (capped at the cabinet's five, #8969); a full gauge leaves
            // the bird standing for later. No score: the unit IS the reward.
            if (p.hp < CFG.gaugeUnits) {
                gs.pickups.splice(i, 1)
                p.hp += 1
                gs.eatFlash = { t: 48 }
                gs.events.push(blue(p.tag, 'eat'))
            }
            continue
        }
        if (!p.weapon) {
            gs.pickups.splice(i, 1)
            p.weapon = q.kind
            gs.score += 100
            gs.scoreFlash = { v: 100, t: 48 }
            awardExtra(gs)   // #8994 gap 2: the steel's 100 can buy the ladder's next life
            gs.events.push(blue(p.tag, 'pickup'))
        }
    }
}

function attackerCount(gs) {
    return gs.enemies.filter((e) => e.state === 'attack' || e.state === 'windup').length
}

// #7775: the Abobo twins — the pair's laws live here. The volley: a twin
// holds his run-up while his partner's charge is live (the alternation IS
// the pair's pressure — never two shoulders at once). The fury: one falls,
// the other answers (set in hurtEnemy's death branch, cooled every tick).
const isTwin = (kind) => kind === 'zack' || kind === 'jack'
const twinPartner = (gs, e) => gs.enemies.find((o) => o !== e && isTwin(o.kind) && o.state !== 'dying')
const twinVolleys = (gs, e) => {
    if (!isTwin(e.kind)) return false
    const p = twinPartner(gs, e)
    return !!(p && (p.state === 'chargewind' || p.state === 'charge'))
}

function nearestEnemy(gs, self) {
    let best = null, bd = 1e9
    for (const e of gs.enemies) {
        // #7775: a downed man is not the mark — the brain that fixates on the
        // corpse kicks it through the window law's blind spot (down is not in
        // swingOk's exclusion list) and locks itself kick-deep while the real
        // threat casts (seed 2: a roper's body 2px off, a williams' knife 140px
        // off, the locked body ate the cast). Position against the standing.
        // #8288: the grip and the flight are not marks either — the held man
        // is in a holder's arms (his own seat's, in co-op) and a flung body
        // is already spent steel in the air.
        if (e.state === 'dying' || e.state === 'enter' || e.state === 'down'
            || e.state === 'held' || e.state === 'flung') continue
        const d = Math.abs(e.x - self.x) + Math.abs(e.y - self.y) * 0.6
        if (d < bd) { bd = d; best = e }
    }
    return best
}

function updateEnemy(gs, e) {
    // S4: a thug works the nearest dragon (commitment + hysteresis above),
    // not Billy by name — with two seats on the street the crowd splits.
    const b = targetOf(gs, e)
    const def = ENEMY_DEF[e.kind]
    // #8399: the walk reads the issued feet (e.spd), never the bare table —
    // the lap's multiplier rides every step, the chase, the strafe and the
    // retreat alike. The table fallback keeps inline debug spawns honest.
    const espd = e.spd || def.speed
    // Solidity is center-line: a body-radius INFLATES the footprint until the
    // pocket between barrel and street-edge has no open step — bodies re-pin
    // (seeds 7/8/10/19/21/23 all froze this way). Center-line + k-slip keeps
    // the street flowing; a few px of sprite overlap at the rim is the honest
    // arcade abstraction.
    const rad = e.kind === 'abobo' || e.kind === 'bolo' ? 8 : e.kind === 'mibobo' || e.kind === 'zack' || e.kind === 'jack' ? 7 : e.kind === 'roper' ? 6
        : e.kind === 'amon' || e.kind === 'duel' || e.kind === 'chief' || e.kind === 'foreman' ? 5 : 4
    if (e.inv > 0) e.inv -= 1
    e.anim += 1
    if (e.wob > 0) e.wob -= 1   // #2857: the stagger wobble settles as he recovers
    if (e.flash > 0) e.flash -= 1 // #2874: the hit-light fades fast — a flash, not a glow
    if (e.lash > 0) e.lash -= 1   // #2944: the whip's crack-flash decays (juice)
    if (e.fury > 0) e.fury -= 1   // #7775: the survivor's fury cools — the pair's answer has a clock
    // #2944: the telegraph exists only while a swing is cooking — a staggered
    // or grounded thug starts its next turn bare again, and the hash says so.
    if (e.atkKind && e.state !== 'windup' && e.state !== 'attack') e.atkKind = null

    // #2825 item 4: the duel intro — the lieutenant holds his pose at the
    // frame edge while the banner says his name. He marches IN (the arcade
    // entrance), but nothing else until the announce is done.
    if ((e.kind === 'duel' || e.kind === 'chief' || e.kind === 'foreman' || e.kind === 'willy' || e.kind === 'bolo') && gs.duelIntro > 0 && e.state !== 'enter' && e.state !== 'dying') {
        e.face = Math.sign(b.x - e.x) || e.face
        return
    }

    // #2935: the knockback slide — velocity decays with friction every tick,
    // in ANY state (stagger reels, a downed body skids, dying men travel).
    // blocked() holds: a man shoved into a barrel stops at the wood. No
    // k-slip on this axis — a pushed body NEVER changes lanes (the depth
    // axis stays the only dodge answer, #2807). The slide lives inside the
    // field margins the thugs' own footwork uses (the thrower-retreat bounds,
    // camX±16): a shoved body is pressed against the wall of the screen, it
    // is never launched through it — the wave-2 whiff-war (kb parked a body
    // past Billy's camera-edge reach, seeds 4/8/12, this stage's found bug)
    // was exactly that escape. A wall-stop still bleeds the velocity.
    if (e.kb) {
        let nx = e.x + e.kb
        if (!blocked(gs, nx, e.y, rad, e.lvl)) e.x = nx
        e.kb *= (e.state === 'down' || e.state === 'dying') ? CFG.knock.downFriction
            : e.state === 'flung' ? CFG.closePlay.throwFriction   // #8288: the flight glides
            : CFG.knock.friction
        if (Math.abs(e.kb) < CFG.knock.min) e.kb = 0
    }

    switch (e.state) {
    case 'enter': {
        // walk onto the street from the spawn side (#2810 item 5: the walk-in
        // runs deep into the frame — 70 px of visible march, not a edge-fade)
        const tx = e.x < b.x ? gs.camX + 26 : gs.camX + W - 26
        const dx = Math.sign(tx - e.x)
        const sp = espd + 0.5
        if (dx > 0 && !blocked(gs, e.x + sp, e.y, rad)) { e.x += sp; e.dodge = 0 }
        else if (dx < 0 && !blocked(gs, e.x - sp, e.y, rad)) { e.x -= sp; e.dodge = 0 }
        else {
            // slip AWAY from the blocking barrel lane, and keep the direction
            // while the road stays shut. Three traps, all pinned by seeds 1..24:
            // re-deriving dir from the current y ping-pongs on the mid-line; a
            // clamp at the depth edge returns ny === e.y (a vacuous dodge - the
            // Abobo freeze at barrel 3 near lip); and at rad 8 the barrel band
            // can cover the whole pocket, so the only open lane may be the
            // barrels own side - hence try both directions, keep the first one
            // that actually moves.
            // #13481: a clean street has no barrel to dodge around — but the
            // stage-1 facade still blocks (blocked()'s masonry footprint, line
            // 903), and an entering thug pinned by it used to seed the dodge
            // off gs.barrels[0], which is undefined on an empty street: the
            // whole sim threw every frame. No barrel, no seed — the k-slip
            // below finds the open lane on its own (the law depthSlip pins at
            // line 967: no barrels, no barrel slip).
            const bar = gs.barrels.length === 0 ? null
                : gs.barrels.reduce((a, q) => (Math.abs(q.x - e.x) < Math.abs(a.x - e.x) ? q : a), gs.barrels[0])
            let dir = e.dodge || (bar ? (e.y >= bar.y ? CFG.deepSpeed : -CFG.deepSpeed) : 0)
            let ny = clamp(e.y + dir, DEEP_TOP, DEEP_BOT)
            if (ny === e.y || blocked(gs, e.x, ny, rad)) {
                const f = -dir
                const fy = clamp(e.y + f, DEEP_TOP, DEEP_BOT)
                if (fy !== ny && !blocked(gs, e.x, fy, rad)) { dir = f; ny = fy }
            }
            e.dodge = ny !== e.y ? dir : 0
            if (ny !== e.y && !blocked(gs, e.x, ny, rad)) e.y = ny
            // still pinned (deep body in a shallow pocket: floor + barrel):
            // k-slip depth to the nearest lane that truly opens
            if (e.dodge === 0) {
                for (let k = 2; k <= 32; k++) {
                    const dn = clamp(e.y + k, DEEP_TOP, DEEP_BOT), up = clamp(e.y - k, DEEP_TOP, DEEP_BOT)
                    if (dn !== e.y && !blocked(gs, e.x, dn, rad)) { e.y = dn; e.dodge = CFG.deepSpeed; break }
                    if (up !== e.y && !blocked(gs, e.x, up, rad)) { e.y = up; e.dodge = -CFG.deepSpeed; break }
                }
            }
        }
        e.face = Math.sign(b.x - e.x) || 1
        if ((dx > 0 && e.x >= gs.camX + 26 && !blocked(gs, e.x, e.y, rad)) || (dx < 0 && e.x <= gs.camX + W - 26 && !blocked(gs, e.x, e.y, rad))) { e.state = 'walk'; e.stateT = 0 }
        break
    }
    case 'walk': {
        if (b.state === 'dying' || gs.mode === 'gameover') break
        e.face = Math.sign(b.x - e.x) || 1
        const dx = b.x - e.x
        const dy = b.y - e.y
        const adx = Math.abs(dx)
        if (e.attackCooldown > 0) e.attackCooldown -= 1
        if (e.castCooldown > 0) e.castCooldown -= 1
        if (e.mirrorCool > 0) e.mirrorCool -= 1   // #7775: the rival's pace between answers
        if (e.tossCool > 0) e.tossCool -= 1       // #11139 item 1: the giant's arms between tosses

        // #12691: the billboard is THE two-level fight — the bat Williams is
        // the only climber on the street, and the wood is the only road. When
        // the fight is on two levels (a seat on the roof, or a seat ON the
        // wood), the bat-holder answers the climb: it walks to the ladder
        // base first — the normal approach would park it under the facade
        // punching the wall — and the 'climb' state carries the rest. The
        // attacker cap still rules: a crowd already on the seat never climbs.
        if (e.hasBat && !e.onLadder && b.state !== 'dying' && e.attackCooldown <= 0
            && attackerCount(gs) < attackerCap(gs)) {
            // the seat's destination level: mid-climb it is the far side of
            // the wood (b.lvl is the level it LEFT); settled, it is its own
            const destLvl = b.onLadder ? 1 - b.lvl : b.lvl
            if ((b.onLadder || b.lvl !== e.lvl) && destLvl !== e.lvl) {
                const ldx = LADDER_X - e.x, ldy = FACADE_Y + 6 - e.y
                if (Math.abs(ldx) <= 6 && Math.abs(ldy) <= 8) {
                    // at the wood: take it — climb toward the seat's level
                    e.state = 'climb'; e.stateT = 0; e.onLadder = true
                    e.climbDest = destLvl
                    e.climb = e.lvl   // start where the feet are: 0 street, 1 roof
                    e.x = LADDER_X; e.y = FACADE_Y; e.z = e.lvl * ROOF_Z
                    gs.events.push('climb_grab')
                    break
                }
                // walk to the wood: depth first, then the lane (the facade is
                // solid street-level — the approach must come from below it)
                if (Math.abs(ldy) > 2) {
                    const stepY = clamp(ldy, -espd, espd)
                    if (!blocked(gs, e.x, e.y + stepY, rad, e.lvl)) e.y += stepY
                }
                if (Math.abs(ldx) > 2) {
                    const stepX = clamp(ldx, -espd, espd)
                    e.face = Math.sign(ldx) || e.face
                    if (!blocked(gs, e.x + stepX, e.y, rad, e.lvl)) e.x += stepX
                }
                break
            }
        }

        // Abobo's shoulder charge (#2810 item 3): from mid-distance the giant
        // telegraphs two beats of run-up, then body-checks the lane. Telegraph
        // first, depth still decides (a lane over, it whooses past).
        // #7775: the family move — the green giant charges the same way; his
        // speed is the only difference the law makes. The twins ride it too —
        // and the volley: a twin holds his run-up while his partner's charge
        // is live (the pair takes turns; never two shoulders at once).
        if ((e.kind === 'abobo' || e.kind === 'bolo' || e.kind === 'mibobo' || isTwin(e.kind)) && adx >= 40 && adx <= 150 && Math.abs(dy) <= 14
            && e.attackCooldown <= 0 && attackerCount(gs) < attackerCap(gs) && !twinVolleys(gs, e)) {
            e.state = 'chargewind'; e.stateT = 0
            gs.events.push('chargewind')
            break
        }

        // #7775: ROPER, the heavy-thrower — the yard's props are his
        // ammunition. The #2948 retrieval law, heavy edition: out of punch
        // range with a prop in the fetch window, he walks the heavy to the
        // fight (blocked()/k-slip gait like every walk — whoever reaches it
        // first owns it); at the prop he hoists, and the aim state's longer
        // cock is the read. In punch range the fist answers first — the fetch
        // never ignores a free kill. No heavy in reach, he brawls like the
        // heavy he is.
        if (e.kind === 'roper' && b.z === 0 && b.inv <= 0 && b.state !== 'dying'
            && adx > def.reach + 6 && e.castCooldown <= 0 && attackerCount(gs) < attackerCap(gs)) {
            const bar = nearestProp(gs, e, CFG.roperFetch)
            if (bar) {
                // the grab leans in: blocked() holds a body 10+radius off the
                // wood, so the reach is the solid ring's own width — he takes
                // the heavy from just outside it, the way a man leans for a drum
                if (Math.abs(bar.x - e.x) <= 18 && Math.abs(bar.y - e.y) <= 14) {
                    e.state = 'aim'; e.stateT = 0; e.hoistTarget = bar
                    gs.events.push('roper_hoist')
                    break
                }
                const rx = bar.x - e.x, ry = bar.y - e.y
                const stepX = Math.abs(rx) > 2 ? clamp(rx, -espd, espd) : 0
                const stepY = Math.abs(ry) > 2 ? clamp(ry, -espd * 0.8, espd * 0.8) : 0
                const px = e.x, py = e.y
                moveEntity(gs, e, stepX, stepY, rad)
                if ((stepX !== 0 && e.x === px) || (stepY !== 0 && e.y === py)) depthSlip(gs, e, rad)
                break
            }
        }

        // S3: the casters. Steel stays steel at range — an armed goon holds its
        // ground mid-field and aims a throw down the lane (16 ticks of readable
        // windup; the depth axis is the dodge). Close men fight with fists.
        if (e.hasKnife && b.z === 0 && b.inv <= 0 && b.state !== 'dying'
            && adx >= 34 && adx <= 130 && Math.abs(dy) <= 12
            && e.castCooldown <= 0 && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'aim'; e.stateT = 0
            gs.events.push('aim')
            break
        }

        // #7745: Willy's magazine. The leader holds his ground at range and
        // cocks the gun before the volley — the same readable windup law as a
        // cast, and the depth axis is the dodge (a lane over, the rounds walk
        // past). Close men, the gun answers with its butt (see 'attack').
        if (e.kind === 'willy' && b.z === 0 && b.inv <= 0 && b.state !== 'dying'
            && adx >= 46 && adx <= 210 && Math.abs(dy) <= 12
            && e.castCooldown <= 0 && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'aim'; e.stateT = 0
            gs.events.push('aim')
            break
        }

        // #2944: a whip carrier holds its ground ON THE LINE — the loop goes up
        // for a beat longer than a jab's windup (the raised leather is the read,
        // same law as the cast's cocked blade), then the snap punishes a lazy
        // lane-share from a body-and-a-half out. Depth is still the whole dodge;
        // point-blank the whip folds away and knuckles answer instead (min).
        if (e.hasWhip && b.z === 0 && b.inv <= 0 && b.state !== 'dying' && b.state !== 'grabbed'
            && adx >= CFG.goonWhip.min && adx <= CFG.whip.reach && Math.abs(dy) <= CFG.whip.depth + 4
            && e.attackCooldown <= 0 && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'windup'; e.stateT = 0; e.atkKind = 'whip'
            gs.events.push('goon_lashwind')
            break
        }

        // #2948 the retrieval beat: steel spent is steel FETCHED. A thrower
        // with empty hands walks its blade back off the asphalt (the arcade's
        // knife-fight over the ground — blocked()/k-slip gait like every other
        // walk, and the #2819 law holds: a blade still quivering in the dirt
        // belongs to nobody yet). Whoever reaches it first owns it, so the
        // dragon can DENY the lieutenant his cast. Close enough to punch, the
        // fist answers first — retrieval never ignores a free kill.
        if (e.knifeUser && !e.hasKnife && adx > def.reach + 6) {
            let steel = null, bd = 1e9
            for (const q of gs.pickups) {
                if (q.kind !== 'knife' || q.stick > 0) continue
                const d = Math.abs(q.x - e.x) + Math.abs(q.y - e.y)
                if (d < bd) { bd = d; steel = q }
            }
            if (steel) {
                if (Math.abs(steel.x - e.x) <= 10 && Math.abs(steel.y - e.y) <= 8) {
                    gs.pickups.splice(gs.pickups.indexOf(steel), 1)
                    e.hasKnife = true
                    e.castCooldown = 20   // a short cock — the hand closes on the grip
                    gs.events.push('goon_rearm')
                } else {
                    const rx = steel.x - e.x, ry = steel.y - e.y
                    const stepX = Math.abs(rx) > 2 ? clamp(rx, -espd, espd) : 0
                    const stepY = Math.abs(ry) > 2 ? clamp(ry, -espd * 0.8, espd * 0.8) : 0
                    const px = e.x, py = e.y
                    moveEntity(gs, e, stepX, stepY, rad)
                    if ((stepX !== 0 && e.x === px) || (stepY !== 0 && e.y === py)) depthSlip(gs, e, rad)
                    break
                }
            }
        }

        // #2825 item 3: throwers keep thrower's distance. An armed Williams at
        // punching range back-pedals to a fresh angle instead of idling into
        // the fist fight (the arcade's casters dance). A spinner with its
        // reload still up closes to brawl; cornered ones always swing — the
        // retreat only holds while the yard leaves them room.
        if (e.hasKnife && (e.kind === 'duel' || e.castCooldown <= 0)
            && adx < CFG.goonKnife.keep && !(e.kind === 'amon' || e.kind === 'abobo' || e.kind === 'bolo')) {
            const retreat = -Math.sign(dx || 1)
            const nx = e.x + retreat * espd * 0.9
            if (nx >= gs.camX + 16 && nx <= gs.camX + W - 16 && !blocked(gs, nx, e.y, rad, e.lvl)) {
                const px = e.x, py = e.y
                const strafe = Math.abs(dy) > 3
                    ? clamp(dy, -espd * 0.5, espd * 0.5)
                    : (gs.tick % 60 < 30 ? CFG.deepSpeed : -CFG.deepSpeed)
                moveEntity(gs, e, retreat * espd * 0.9, strafe, rad)
                if ((e.x === px) || (strafe !== 0 && e.y === py)) depthSlip(gs, e, rad)
                break
            }
        }

        // #7775: JEFF, the rival — he copies the dragons' moves. The buffer is
        // the read: the newest bare strike (either seat) stays copyable for a
        // beat, and an engaged Jeff answers it with the SAME move after a
        // human reaction — the windup's own 12 ticks are the tell, and depth
        // still decides (the belt axis is the dodge, as ever). The buffer is
        // spent on the answer: one copy per strike, a new strike re-buffers.
        // He fights CLEAN: the grab law below never touches him, the way a
        // rival never wrestles (the break-free answer rides the grapple
        // family's own session — there is no player grab to break yet).
        if (e.kind === 'jeff' && gs.lastStrike && e.mirrorCool <= 0
            && b.z === 0 && b.inv <= 0 && b.state !== 'dying' && b.state !== 'grabbed'
            && adx <= CFG.jeffMirror.range && Math.abs(dy) <= 8
            && attackerCount(gs) < attackerCap(gs)) {
            const age = gs.tick - gs.lastStrike.t
            if (age >= CFG.jeffMirror.react && age <= CFG.jeffMirror.window) {
                e.state = 'windup'; e.stateT = 0; e.atkKind = gs.lastStrike.kind
                e.mirrorCool = CFG.jeffMirror.cool
                gs.lastStrike = null
                gs.events.push('jeff_mirror')
                break
            }
        }

        // grab attempt (grounded, uninvited Billy)
        // #7775: the giant family grabs — the green giant's hands are his
        // father's hands, and the twins' hands are the family's hands too.
        // #7775: the rival is NOT in the family — Jeff fights
        // clean; the grab law is the thugs' tool and never his.
        const grabOk = (e.kind === 'amon' || e.kind === 'abobo' || e.kind === 'bolo' || e.kind === 'mibobo' || isTwin(e.kind))
        // #8288: a dragon working the grip is not free stock — the thug's
        // hands find an empty seat, never one already busy with a man of his
        // own (the grip's drop law would only untangle it a tick later).
        if (grabOk && b.z === 0 && !b.onLadder && b.inv <= 0 && b.state !== 'grabbed'
            && b.state !== 'dying' && b.state !== 'grab' && b.state !== 'knee' && b.state !== 'shoulder'
            // #9355: a dragon mid-suplex is not free stock either — the thug's
            // hands would untangle a man already overhead a tick later.
            && b.state !== 'suplex'
            && adx <= CFG.grabRange && Math.abs(dy) <= 5 && e.attackCooldown <= 0
            && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'grab'; e.stateT = 0
            b.state = 'grabbed'; b.stateT = 0; b.presses = 0; b.grabFrom = e.id
            gs.events.push('grabbed')
            break
        }

        // #11139 item 1: the giant-family rag-doll toss — abobo/bolo/mibobo
        // throw you across the floor like baggage. ADDITIVE to the settled grip
        // flow above (grab is a close 15 px hold-and-knee): this is a separate
        // wind-up → release pair with its own range and cooldown, and its gate
        // is deliberately stricter than grabOk's — a grounded, unflinching,
        // idle-or-walking man only. mk()'s old fixtures carry no tossCool, and
        // `?? 1e9` means no fixture ever tosses: the settled sim is untouched.
        if ((e.kind === 'abobo' || e.kind === 'bolo' || e.kind === 'mibobo')
            && (e.tossCool ?? 1e9) <= 0 && b.z === 0 && b.inv <= 0 && gs.mode === 'play'
            && (b.state === 'idle' || b.state === 'walk')
            && adx <= CFG.giantToss.range && Math.abs(dy) <= 5
            && e.attackCooldown <= 0 && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'tosswind'; e.stateT = 0
            gs.events.push('tosswind')
            break
        }

        // attack decision — #2944: carried steel reaches past bare knuckles,
        // and the windup remembers which weapon answers (hashed, not painted).
        const eStick = e.hasStick && !e.stickDropped
        const inRange = adx <= def.reach + (eStick ? CFG.enemyStick : 0) && Math.abs(dy) <= 6 && b.state !== 'dying'
        if (inRange && e.attackCooldown <= 0 && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'windup'; e.stateT = 0; e.atkKind = eStick ? 'stick' : 'punch'
            if (eStick) gs.events.push('goon_steel')   // the wood whistle IS the wider reach's telegraph
            break
        }
        // approach: close x and match depth; back-row thugs hang slightly off.
        // The queue law counts the SAME-SIDE men already between me and the
        // dragon (closer to him than I am), not the men inside a fixed ring —
        // the old 26px window read the same small slot for every thug beyond
        // it, so the whole back row converged on one spot and piled into a
        // single sprite (a blob the spin/whip then swept for free). Counting
        // who is ahead of me queues the row one body-width at a time: the
        // front man holds the reach, the next hangs a slot behind, and the
        // line forms the way the cabinet's mob walks up the street.
        // #7775: the fury — the survivor of a fallen twin walks faster (the
        // pair's answer has legs; the clock is the fury's own).
        const spd = e.fury > 0 ? espd + CFG.twinFury.speedAdd : espd
        const slot = gs.enemies.filter((o) => o !== e && o.state !== 'dying' && Math.sign(o.x - b.x) === Math.sign(e.x - b.x) && Math.abs(o.x - b.x) < Math.abs(e.x - b.x)).length
        const wantX = b.x - Math.sign(dx || 1) * (def.reach - 4 + slot * 14)
        const stepX = Math.abs(wantX - e.x) > 3 ? clamp(wantX - e.x, -spd, spd) : 0
        // #11260: the back row now actually hangs off — the queue is a street
        // mob with depth, not a single-file line at a bus stop. Slot 0 holds
        // the lane; every body behind rides an alternating half-step near/far
        // (odd slots near, even slots deep) so the column reads in depth the
        // way the cabinet's mob walks up the street. The offset is at most
        // 5px — inside every depth gate in the game (enemy attack |dy|<=6,
        // giant toss <=5, spin <=10, charge hit <=8) — so the attacker cap and
        // the turn-taking law (#7526/#2944) pass exactly as before; the x law
        // above is untouched and #11256's pin reads x only. Deterministic: the
        // slot is counted from state, no RNG.
        const wantY = slot === 0 ? b.y : b.y + (slot % 2 ? 5 : -5)
        const dyW = clamp(wantY, DEEP_TOP, bandBot(e.lvl)) - e.y
        const stepY = Math.abs(dyW) > 2 ? clamp(dyW, -spd * 0.8, spd * 0.8) : 0
        const px = e.x, py = e.y
        moveEntity(gs, e, stepX, stepY, rad)
        if ((stepX !== 0 && e.x === px) || (stepY !== 0 && e.y === py)) depthSlip(gs, e, rad)
        else if (stepX !== 0) e.dodge = 0
        break
    }
    case 'climb': {
        // #12691: the wood carries him — x and y locked to the ladder, z the
        // climb's own height, no attack while on the wood (the grip is the
        // commitment). Enemies have no fall physics: the climb snaps between
        // levels at the top and the bottom, it never drops a body.
        e.stateT += 1
        const dir = e.climbDest === 1 ? 1 : -1
        e.climb = clamp(e.climb + dir / 40, 0, 1)
        e.z = e.climb * ROOF_Z
        e.x = LADDER_X; e.y = FACADE_Y
        if ((dir === 1 && e.climb >= 1) || (dir === -1 && e.climb <= 0)) {
            // the top or the bottom: step off onto the level
            e.onLadder = false
            e.lvl = e.climbDest
            e.z = e.lvl * ROOF_Z
            e.y = e.lvl === 1 ? 152 : 164
            e.state = 'walk'; e.stateT = 0; e.attackCooldown = 14
            gs.events.push('climb_off')
            break
        }
        break
    }
    case 'windup': {
        e.stateT += 1
        e.face = Math.sign(b.x - e.x) || e.face
        // #2944: the whip's loop needs its own beat above the jab's 12 — the
        // telegraph law stretched, not skipped; the read stays, the threat grows.
        const wind = e.atkKind === 'whip' ? CFG.goonWhip.windup : 12
        if (e.stateT >= wind) { e.state = 'attack'; e.stateT = 0 }
        break
    }
    case 'chargewind': {
        // two running frames + a dip — the read before the body-check lands
        e.stateT += 1
        e.face = Math.sign(b.x - e.x) || e.face
        if (Math.abs(b.y - e.y) > 2) e.y += clamp(b.y - e.y, -espd * 0.6, espd * 0.6)
        e.y = clamp(e.y, DEEP_TOP, bandBot(e.lvl))
        stuckFree(gs, e, rad)
        // #7775: the fury shortens the read — the survivor's run-up is a snap
        // (the telegraph law stretched by anger, not skipped: the dip runs)
        if (e.stateT >= (e.fury > 0 ? CFG.twinFury.wind : 16)) { e.state = 'charge'; e.stateT = 0; gs.events.push('charge') }
        break
    }
    case 'charge': {
        e.stateT += 1
        const dash = e.face * 2.8
        if (blocked(gs, e.x + dash, e.y, rad, e.lvl)) {
            // the shoulder meets wood — Abobo splinters it (#2807 props law)
            const bar = gs.barrels.find((q) => Math.abs(q.x - (e.x + dash)) <= 10 + rad && Math.abs(q.y - e.y) <= 11 + rad)
            if (bar) hurtBarrel(gs, bar)
        } else e.x += dash
        if (e.stateT > 2) {
            // #12691: the charge reads the fighter's own level — a street stampede
            // never reaches a man on the wood (the giants never carry the climb).
            const hit = b.z <= baseZ(b) + 6 && (b.lvl || 0) === (e.lvl || 0) && Math.abs(e.x - b.x) <= 16 && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
            if (hit && b.inv <= 0 && b.state !== 'dying' && gs.mode === 'play') {
                hitSeat(gs, b, CFG.seatMelee)   // #8969: the giant's charge is melee — one unit
                e.state = 'back'; e.stateT = 0; e.attackCooldown = e.fury > 0 ? 45 : 90
                break
            }
        }
        const off = e.x < gs.camX - 10 || e.x > gs.camX + W + 10
        // #7775: the fury shortens the rest too — the survivor is back on the
        // lane sooner (the pair's pressure never ends, it only takes turns)
        if (e.stateT >= 60 || off) { e.state = 'back'; e.stateT = 0; e.attackCooldown = Math.round((70 + Math.floor(rng(gs) * 40)) * (e.fury > 0 ? CFG.twinFury.coolMul : 1)) }
        break
    }
    case 'aim': {
        // the read before the cast: feet planted, blade cocked, depth drifts
        // onto Billy's lane so a lazy lane-share still gets punished
        e.stateT += 1
        e.face = Math.sign(b.x - e.x) || e.face
        if (Math.abs(b.y - e.y) > 3) {
            const stepY = clamp(b.y - e.y, -espd * 0.5, espd * 0.5)
            if (!blocked(gs, e.x, e.y + stepY, rad, e.lvl)) e.y += stepY
        }
        e.y = clamp(e.y, DEEP_TOP, bandBot(e.lvl))
        // #7775: the heavy's cock runs longer than the cast's — a drum over
        // the head is a bigger read than a blade at the hip.
        const wind = e.kind === 'roper' ? CFG.roperHoist : CFG.goonKnife.windup
        if (e.stateT >= wind) { e.state = e.kind === 'willy' ? 'burst' : 'cast'; e.stateT = 0 }
        break
    }
    case 'burst': {
        // #7745: three rounds, a beat apart — the magazine walks down the lane.
        // The cock is the read; the muzzle is juice (never hashed, like the
        // whip's crack-flash). Feet stay planted: a gunner commits.
        e.stateT += 1
        e.face = Math.sign(b.x - e.x) || e.face
        if (e.muzzle > 0) e.muzzle -= 1
        if (e.stateT === 3 || e.stateT === 12 || e.stateT === 21) {
            gs.projectiles.push({ id: gs.nextId++, x: e.x + e.face * 12, y: e.y, vx: e.face * CFG.willyBullet.speed, spin: 0, side: 'goon', bullet: true, lvl: e.lvl || 0 })
            e.muzzle = 4
            gs.events.push('willy_shot')
        }
        if (e.stateT >= 34) { e.state = 'back'; e.stateT = 0; e.attackCooldown = 50 + Math.floor(rng(gs) * 30); e.castCooldown = CFG.willyBullet.cock + 40 }
        break
    }
    case 'cast': {
        e.stateT += 1
        if (e.stateT === 3) {
            if (e.kind === 'roper') {
                // #7775: the heavy answers — the prop leaves the yard and
                // walks the lane; the hands are empty and the reload is long.
                heaveProp(gs, e)
                e.castCooldown = CFG.roperThrow.cool + Math.floor(rng(gs) * 40)
            } else {
                goonCast(gs, e)
                // #2948 steel RUNS: the cast spends the blade — for the lieutenant
                // too. The arcade's duel was a fight over the ground: his belt is
                // one knife, and the rest lives on the asphalt until he walks it
                // back (see the retrieval beat in 'walk'). The old "belt full,
                // cooldown is his reload" comfort traded the arcade's most quoted
                // duel beat for uptime — fidelity wins (AGENTS law).
                e.hasKnife = false
                e.castCooldown = e.kind === 'duel' ? 60 + Math.floor(rng(gs) * 30) : 70 + Math.floor(rng(gs) * 50)
            }
        }
        if (e.stateT >= 14) { e.state = 'back'; e.stateT = 0; e.attackCooldown = 40 }
        break
    }
    case 'attack': {
        e.stateT += 1
        if (e.stateT === 3) {
            // #2944: which line the snap punishes. The bare knuckle law stands
            // verbatim below (the depth-blind mutant plants it); the carrier
            // adds its own reach ON TOP — steel a few px past the fist, the
            // whip the arcade's long leather line. Same depth law: leave the
            // lane during the windup and every one of them whooses past.
            const kind = e.atkKind || 'punch'
            if (kind === 'whip') gs.events.push('goon_lash')
            // #12691: the reach is RELATIVE to the seat's own lift — a roof
            // fight is fought at z=44, a street fight at z=0, and the wood
            // protects a climber more than 8px up (the ladder's own law).
            const zRel = Math.abs(b.z - (e.z || 0)) <= 8
            const extra = (kind === 'stick' && e.hasStick && !e.stickDropped)
                ? zRel && Math.abs(e.x - b.x) <= def.reach + 4 + CFG.enemyStick && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
                : kind === 'whip'
                    ? zRel && Math.abs(e.x - b.x) <= CFG.whip.reach && Math.abs(e.y - b.y) <= CFG.whip.depth && b.state !== 'grabbed'
                    // #7745: the gun-butt — Willy's close answer carries the
                    // weapon's own length past the fist (the arcade's leader
                    // smacks you with the gun when you crowd him).
                    : e.kind === 'willy'
                        ? zRel && Math.abs(e.x - b.x) <= def.reach + 8 && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
                        : false
            const hit = zRel && Math.abs(e.x - b.x) <= def.reach + 4 && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
            if ((hit || extra) && b.inv <= 0 && b.state !== 'dying' && gs.mode === 'play') {
                if (!hit && kind === 'whip') e.lash = CFG.whipFlash   // the crack lands WITH the bite
                hitSeat(gs, b, CFG.seatMelee)   // #8969: every melee wear takes one unit of the meter
            }
        }
        if (e.stateT >= 14) { e.state = 'back'; e.stateT = 0; e.attackCooldown = 50 + Math.floor(rng(gs) * 50) }
        break
    }
    // #11139 item 1: the giant-family rag-doll toss — the two beats after the
    // tosswind branch above. TOSSWIND is the telegraph (arms up, body cocked):
    // the window to jump or step out. TOSS is the release: the man leaves the
    // floor on his first beat, then the giant follows through and cools.
    case 'tosswind': {
        e.stateT += 1
        e.face = Math.sign(b.x - e.x) || e.face
        // the arms come down empty if the man left the floor, the lane, or the
        // moment — a toss commits to a grounded, present target.
        if (b.z > 0 || b.inv > 0 || gs.mode !== 'play' || (b.state !== 'idle' && b.state !== 'walk')
            || Math.abs(b.x - e.x) > CFG.giantToss.range + 6 || Math.abs(b.y - e.y) > 7) {
            e.state = 'walk'; e.stateT = 0
            break
        }
        if (e.stateT >= CFG.giantToss.wind) { e.state = 'toss'; e.stateT = 0; gs.events.push('toss') }
        break
    }
    case 'toss': {
        e.stateT += 1
        if (e.stateT === 1) {
            b.state = 'tossed'; b.stateT = 0
            b.z = 0.001; b.zv = CFG.giantToss.lift
            b.vx = e.face * CFG.giantToss.speed
        }
        if (e.stateT >= 14) {
            e.state = 'back'; e.stateT = 0
            e.attackCooldown = 90
            e.tossCool = CFG.giantToss.cool
        }
        break
    }
    case 'back': {
        e.stateT += 1
        moveEntity(gs, e, -e.face * espd * 0.7, 0, rad)
        if (e.stateT >= 24) { e.state = 'walk'; e.stateT = 0 }
        break
    }
    case 'grab': {
        // holding Billy; the escape/timeout is resolved in updateBilly
        e.face = Math.sign(b.x - e.x) || e.face
        const drag = clamp(b.x - e.face * 10 - e.x, -1, 1)
        if (!blocked(gs, e.x + drag, e.y, rad, e.lvl)) e.x += drag
        break
    }
    case 'stagger': {
        e.stateT -= 1
        // #2935: the reel is the impulse (kb above), no longer a uniform
        // shuffle — a jab rocks, a kick drives, by weight.
        if (e.stateT <= 0) { e.state = 'walk'; e.stateT = 0 }
        break
    }
    case 'held': {
        // #8288: in the holder's arms — the grip's lock IS his position truth
        // (the holder's drag law sets it every tick, his kb held at zero);
        // the man's body does nothing but reel inside the hold (the wobble).
        break
    }
    case 'flung': {
        // #8288: the flight — the body rides the throw's kb at the throw's
        // friction (the slide law above), face locked to the hurl, and every
        // standing man it crosses takes ONE knockdown blow each (the thrown
        // body is a weapon — the flightHits list is the once-each law, and
        // it is JSON-safe truth: the snapshot carries the movie). The flight
        // ends when the velocity dies: flat on the boards, with a thud.
        e.stateT += 1
        e.face = e.flingDir || e.face
        if (!e.flightHits) e.flightHits = []
        const C = CFG.closePlay
        for (const o of gs.enemies) {
            if (o === e || o.state === 'dying' || o.state === 'down' || o.state === 'held' || o.state === 'flung') continue
            if (e.flightHits.includes(o.id)) continue
            if (Math.abs(o.x - e.x) <= C.crossReach && Math.abs(o.y - e.y) <= 8) {
                e.flightHits.push(o.id)
                hurtEnemy(gs, o, C.crossDmg, true, undefined, e.flingBy || null, 'throw')
                // the crossing re-aims the fallen man's slide along the hurl
                o.kb = (e.flingDir || 1) * CFG.knock.kick * 1.2 / (CFG.knock.mass[o.kind] || 1)
            }
        }
        if (Math.abs(e.kb) < CFG.knock.min) {
            e.state = 'down'; e.stateT = 0; e.kb = 0
            gs.events.push('thud')
        }
        break
    }
    case 'down': {
        e.stateT += 1
        if (e.stateT >= CFG.downTime) { e.state = 'getup'; e.stateT = 0; e.inv = CFG.getupTime }
        break
    }
    case 'getup': {
        e.stateT += 1
        if (e.stateT >= CFG.getupTime) { e.state = 'walk'; e.stateT = 0; e.attackCooldown = 20 }
        break
    }
    case 'dying': {
        e.stateT += 1
        break
    }
    }
    e.y = clamp(e.y, DEEP_TOP, bandBot(e.lvl))   // #12691: the roof plane stops at the facade's lip
    // #8288: the held man's position is the grip's lock, and the flung body
    // is the kb slide's own law (blocked() holds it at wood) — neither is
    // pushed by the pocket law. #12691: a body ON the wood pins its own
    // place — the pocket law has nothing to say about a climber.
    if (e.state !== 'dying' && e.state !== 'down' && e.state !== 'getup'
        && e.state !== 'held' && e.state !== 'flung' && e.state !== 'climb') stuckFree(gs, e, rad)
    // #2935 field bounds: a thug that has entered the screen LIVES inside it —
    // the thrower-retreat margins (camX±16) are the arena for every engaged
    // state. Knockback presses a body against the wall of the screen; nothing
    // walks or slides through it. (enter marches in from outside; charge is
    // a committed dash that leaves the frame by design; dying leaves as a
    // corpse where it fell.) Without this a pushed man parked outside
    // Billy's own camera-edge reach and the wave could never end (#found).
    if (e.state !== 'enter' && e.state !== 'charge' && e.state !== 'dying') {
        e.x = clamp(e.x, gs.camX + 16, gs.camX + W - 16)
    }
}

// ------------------------------------------------------------ S3 the yard ---
// The hideout (issue #2807 stage 3): a fresh industrial field, crates where
// the barrels were, Marian tied at the far end. Winning the duel unlocks the
// rescue; freeing her loops the whole run with `cleared` earned.
function clearField(gs) {
    gs.waveIdx = 0
    gs.waveActive = false
    gs.camLock = false
    gs.enemies = []
    gs.pickups = makeTable(gs.stage)   // #7775 gap 3: every fresh field re-stocks the table for its chapter
    gs.projectiles = []
    gs.camX = 0
    gs.timeLeft = CFG.timeLimit   // #8994: every fresh field re-arms the cabinet's clock
    // S4 second wind: when the road opens a fresh stage, a drained seat
    // returns with one life — the dragons enter the next street together.
    // #2833: the return stamps `backAt` so the cabinet can blink the seat
    // home — a revived bank should read at a glance, not whisper.
    for (const p of fighters(gs)) {
        if (p.out) p.backAt = gs.tick
        p.out = false
        p.lives = Math.max(p.lives, 1)
        p.hp = CFG.gaugeUnits   // #8969: every fresh field refills the meter with the seat
        p.state = 'idle'; p.stateT = 0; p.z = 0; p.zv = 0
        p.knock = 0 // #2874: the second wind walks on immediately — no stale beat
        p.inv = CFG.respawnIFrames
        // #12691: a seat that cleared the stage ON the roof or the wood comes
        // back to the street — the level fields reset with the feet, or the
        // spawn point would read at z=44 over the asphalt. (y stays: the deep
        // band is legal street at any x outside the footprint.)
        p.lvl = 0; p.onLadder = false; p.climb = 0
        p.grabFrom = null
        p.x = p.tag === 'billy' ? 24 : 40 // #10252: the cabinet's spawn order — P1 (Billy) left, P2 (Jimmy) right
    }
}

// #7365 item 1: the road runs on — Walnuts Street clears to the BUILDING
// SITE. The site is its own stage now: its own crew, its own steel under
//foot, and its own named man closing the shift (the foreman, wave four).
export function enterStage2(gs) {
    gs.stage = 2
    clearField(gs)
    gs.chain = 0; gs.chainT = 0   // #2882: the road carries the score, not the chain
    gs.barrels = makeBarrels(2)
    gs.bannerKind = 'stage2'
    gs.banner = 90   // the site announces itself for a beat and a half
    gs.mode = 'play'
    gs.events.push('stage')
}

// #7526: the site clears to the FACTORY FLOOR — the run's third place, the
// cabinet's night shift. Its own solid (presses + an oil drum), its own waves
// (WAVES_FACTORY), and its own named man closing the shift: VANCE, the
// machinist, who walks in alone at the end (#7354's law holds on every stage).
export function enterStage3(gs) {
    gs.stage = 3
    clearField(gs)
    gs.chain = 0; gs.chainT = 0   // #2882: the road carries the score, not the chain
    gs.barrels = makeBarrels(3)
    gs.bannerKind = 'stage3'
    gs.banner = 90   // the floor announces itself for a beat and a half
    gs.mode = 'play'
    gs.events.push('stage')
}

// #7365 item 1 / #7526: the factory clears to the hideout — the yard is the
// run's ending now (stage 4): Marian, the ropes, the duel with Williams.
export function enterStage4(gs) {
    gs.stage = 4
    clearField(gs)
    gs.chain = 0; gs.chainT = 0   // #2882: the road carries the score, not the chain
    gs.barrels = makeBarrels(4)
    gs.marian = { x: 912, y: 170, freed: false, cuts: 0, cutT: 0, cheer: 0 }
    gs.bannerKind = 'stage4'
    gs.banner = 90   // the yard announces itself for a beat and a half
    gs.mode = 'play'
    gs.events.push('stage')
}

// #7364 the cabinet's second chance: a spent CONTINUE re-opens the stage the
// dragons fell on — the bank refills to the full three and the score carries
// the way a cabinet always carried it. The run never rewinds to stage 1:
// the arcade put you back where you died, richer in nothing but time.
export function continueRun(gs) {
    gs.mode = 'play'
    gs.chain = 0; gs.chainT = 0   // #2882: the continue carries the score, not the streak
    clearField(gs)                // waves, camera, field and seats back to the stage head
    for (const p of fighters(gs)) {
        p.lives = CFG.lives       // the full bank, not the second wind's single life
        p.weapon = null
        p.throwKind = null        // #7775 gap 3: the continue carries no spent delivery
        p.attackHit = null
        p.presses = 0; p.pressCooldown = 0
        p.lash = 0
        p.guard = 0; p.relief = 0; p.flourish = 0
        p.face = 1
    }
    gs.duelIntro = 0
    gs.scoreFlash = null; gs.livesFx = null; gs.fx = null; gs.gripFx = null; gs.hitFx = null
    gs.eatFlash = null // #9168 item 1: a fresh field clears the eat beat with everything else
    gs.barrels = makeBarrels(gs.stage)
    gs.marian = gs.stage === 4 ? { x: 912, y: 170, freed: false, cuts: 0, cutT: 0, cheer: 0 } : null
    gs.rescueT = 0
    gs.bannerKind = gs.stage === 4 ? 'stage4' : gs.stage === 3 ? 'stage3' : gs.stage === 2 ? 'stage2' : null
    if (gs.stage >= 2) gs.banner = 90
    gs.events.push('stage')
}

function loopRun(gs) {
    gs.mode = 'play'
    gs.cleared = true
    gs.loop = (gs.loop || 0) + 1   // #8399: the lap counts — the feet and the waves read it
    gs.stage = 1
    gs.marian = null
    gs.rescueT = 0
    gs.ending = null           // #9299: the card run is spent — the street reopens
    gs.chain = 0; gs.chainT = 0   // #2882: the run carries the score, not the chain
    clearField(gs)
    gs.barrels = makeBarrels(1)
    gs.bannerKind = null
}

// #9299: the run earns its ending — the rescue's clear banner gives way to the
// card run in the banner's own place (mode stays 'clear', the field stays
// frozen). The pages come from endingPages; the last card yields to loopRun,
// exactly where the banner used to.
function startEnding(gs) {
    gs.ending = { page: 0, t: 0 }
    gs.banner = ENDING.hold
}

// #9299: the ending's page table — the flow truth the card reads (#7755's
// law: the read and the pin share one source; the ink lives in art.js). The
// arcade's twist message — the brothers turn on each other for Marian, the
// winner takes her — is for the two HUMAN seats: `human` is the drop-in
// law's own flag (a first touch of a P2 input takes the red seat out of the
// CPU's hands, #2860/#3005), and Billy's seat is always the keyboard's. A CPU
// Jimmy — or a solo run — never reads the message; the closing card names the
// run's end for everyone. #11139 item 2: the human seats also read the drawn
// scene between the message and the close — the squabble staged, not told.
export function endingPages(gs) {
    const pages = []
    if (gs && gs.jimmy && gs.jimmy.human) pages.push('twist', 'duel')
    pages.push('closing')
    return pages
}

// #9299: the card yields to a hand — any key or tap after the grace beat loops
// the run at once (the movie's own law, #2891). The shell's canvas tap never
// reaches the pad, so it lands the same skip through this door.
export function skipEnding(gs) {
    if (!gs || !gs.ending) return false
    gs.ending = null
    loopRun(gs)
    return true
}

export function rescueReady(gs) {
    return gs.stage === 4 && gs.mode === 'play' && !!gs.marian && !gs.marian.freed &&
        gs.waveIdx >= WAVES_S3.length && gs.enemies.length === 0
}

// #8324 — the cabinet's music law, pure: the shell asks which bed the live
// state names at this instant, so the check can prove every shift without a
// browser. null = silence — the opening movie, the clear banner and the game
// over own their own voices (the clear jingle owns the 'clear' event; the
// theme drops when the street opens). The closer set is the wave table's own
// (#7354's law: every stage ends with ONE named man walking in alone); his
// fall is still the boss's moment — `dying` keeps the boss bed until the
// field is truly clean, so no street-bed gap opens under a corpse. The
// ending run is rescueReady (the ropes) plus the cheer it pays (freed).
export const CLOSERS = ['duel', 'foreman', 'vance', 'willy', 'bolo']

export function bedFor(gs) {
    if (!gs || gs.mode !== 'play') return null
    if (gs.intro) return null
    if (gs.enemies.some((e) => CLOSERS.includes(e.kind))) return 'ddBoss'
    if (gs.stage === 4 && gs.marian && (gs.marian.freed || rescueReady(gs))) return 'ddEnd'
    // #9177: the fight changes rooms — the factory floor (3) gets the press
    // room, the hideout (4) its cold room, until the ropes lift the ending.
    // The building site (2) is still the street's fight.
    if (gs.stage === 3) return 'ddFactory'
    if (gs.stage === 4) return 'ddHideout'
    return 'ddStreet'
}

export function step(gs, pad = {}, pad2 = {}) {
    gs.tick += 1
    if (gs.mode === 'play' && gs.banner > 0) gs.banner -= 1
    if (gs.duelIntro > 0) gs.duelIntro -= 1
    if (gs.scoreFlash && --gs.scoreFlash.t <= 0) gs.scoreFlash = null
    if (gs.eatFlash && --gs.eatFlash.t <= 0) gs.eatFlash = null // #9168 item 1
    if (gs.livesFx && --gs.livesFx.t <= 0) gs.livesFx = null // #2874
    if (gs.tipT > 0 && !gs.intro && gs.mode === 'play') gs.tipT -= 1 // #2874
    if (gs.chainT > 0 && --gs.chainT <= 0) gs.chain = 0   // #2882: the window lapses, the chain cools
    // #8288: the punch chain's own window — the same cooling law, per seat
    for (const p of fighters(gs)) { if (p.chainT > 0 && --p.chainT <= 0) p.chain = 0 }

    // #2891: the movie owns the street — waves, physics and the collision laws
    // stay behind this gate until the curtain lifts (or a hand skips it).
    if (gs.intro) return stepIntro(gs, pad, pad2)

    if (gs.mode === 'clear') {
        // #9299: the ending's card run — it opens in the rescue banner's place,
        // holds one beat per card, and yields to a hand (any input after the
        // grace beat, the movie's law). The last card gives way to loopRun,
        // exactly where the banner used to.
        if (gs.ending) {
            gs.ending.t += 1
            if (gs.ending.t > ENDING.grace && anyInput(pad, pad2)) { skipEnding(gs); return gs }
            gs.banner -= 1
            if (gs.banner <= 0) {
                gs.ending.page += 1
                const pages = endingPages(gs)
                if (gs.ending.page >= pages.length) skipEnding(gs)
                // #11139 item 2: the drawn scene holds its own, longer beat.
                else gs.banner = pages[gs.ending.page] === 'duel' ? ENDING.duel : ENDING.hold
            }
            return gs
        }
        gs.banner -= 1
        if (gs.banner <= 0) {
            if (gs.stage === 1) enterStage2(gs)          // the road runs on: the building site
            else if (gs.stage === 2) enterStage3(gs)     // the site clears: the factory floor
            else if (gs.stage === 3) enterStage4(gs)     // the factory clears: the hideout
            else if (gs.bannerKind === 'rescue') startEnding(gs)   // #9299: the run earns its ending
            else loopRun(gs)                             // Marian freed — Walnuts again, score carried
        }
        return gs
    }
    if (gs.mode === 'gameover') {
        updateFighter(gs, gs.billy, {})
        if (gs.jimmy) updateFighter(gs, gs.jimmy, {})
        gs.enemies.forEach((e) => updateEnemy(gs, e))
        return gs
    }

    // #8994: the cabinet's clock — everything above returned, so this rides
    // the play path alone: the intro gate, STAGE CLEAR and the game over all
    // pause it, as the cabinet's did. Zero costs every standing seat a life
    // and re-arms the counter (timeUp's own law).
    gs.timeLeft = (gs.timeLeft ?? CFG.timeLimit) - 1
    if (gs.timeLeft <= 0) timeUp(gs)

    updateFighter(gs, gs.billy, pad)
    // #3005 the walked-away friend law (Jon's #2908/#2930): the red seat
    // belongs to whoever is driving it, not to the first hand that touched
    // the keys. A held seat with silence on pad2 counts idle up; at
    // CFG.seatIdle dragonBrain takes it back. Any live pad2 press re-seats
    // the stream (the live shell flips first and pays the join shout — this
    // flip is what makes replays and dataset streams reproduce the same
    // seat timeline). The clock rides the play path only: the movie, the
    // stage banners and gameover return above it, so a friend mid-transition
    // is never blamed for a screen they cannot steer. Idle keeps counting
    // while the seat is DOWN — a silent friend and a fallen dragon both
    // mean the computer drives at second wind — but a live press while down
    // does NOT re-seat: the #2833 falling-seat law stands verbatim.
    if (gs.jimmy) {
        const live2 = !!(pad2 && (pad2.left || pad2.right || pad2.up || pad2.down || pad2.a || pad2.b || pad2.punch))
        if (gs.jimmy.human) {
            gs.jimmy.idle = live2 ? 0 : gs.jimmy.idle + 1
            if (gs.jimmy.idle >= CFG.seatIdle) { gs.jimmy.human = false; gs.jimmy.idle = 0 }
        } else if (!gs.jimmy.out && live2) { gs.jimmy.human = true; gs.jimmy.idle = 0 }
    }
    // S4: the red seat runs on its own honest-percept brain until a human
    // takes it drop-in (Contra S4 law) — the shell passes pad2 only then.
    const jpad = gs.jimmy ? (gs.jimmy.human ? pad2 : jimmyBrain(gs)) : null
    if (gs.jimmy) updateFighter(gs, gs.jimmy, jpad)

    // camera: the front dragon leads, then lock while a wave lives
    const active = activeFighters(gs)
    const leadX = active.reduce((m, p) => Math.max(m, p.x), gs.billy.x)
    if (!gs.camLock) {
        const target = clamp(leadX - Math.floor(W * 0.45), 0, STAGE_W - W)
        gs.camX += clamp(target - gs.camX, -3, 3)
    }
    for (const p of active) p.x = clamp(p.x, gs.camX + 8, gs.camX + W - 8)

    // wave triggers (the front dragon opens the next fight)
    if (!gs.waveActive && gs.waveIdx < wavesFor(gs).length && leadX >= wavesFor(gs)[gs.waveIdx].triggerX) {
        const w = wavesFor(gs)[gs.waveIdx]
        gs.waveActive = true
        gs.camLock = true
        w.spawns.forEach((s) => {
            const e = spawnEnemy(gs, s.kind, s.side, s.stick)
            if (s.knife) { e.hasKnife = true; e.knifeUser = true }   // #2948: steel that was issued can be fetched
            if (s.whip) e.hasWhip = true   // #2944: the rotation walks in armed
            if (s.bat) e.hasBat = true     // #12691: the bat Williams — the only climber
            // #2825 item 4: the boss wave announces itself — WILLIAMS rides the
            // banner while he holds his pose at the frame edge, then the duel.
            // #7354: the champion announces himself the same way on the street.
            if (s.kind === 'duel' || s.kind === 'chief' || s.kind === 'foreman' || s.kind === 'vance' || s.kind === 'willy' || s.kind === 'bolo') { gs.duelIntro = 90; gs.events.push('duel') }
        })
        // #8399 scout: the continuation law — from the second lap on the later
        // waves walk a body fuller (the cabinet's loop meant); the boss wave
        // stays ONE named man (#7354's law untouched) and the crowd law caps
        // the swing, not the street.
        if ((gs.loop || 0) >= 1 && gs.waveIdx >= 2 &&
            !w.spawns.some((s) => CLOSERS.includes(s.kind))) {
            spawnEnemy(gs, 'williams', w.spawns[0].side === 'left' ? 'right' : 'left')
        }
        gs.events.push('wave')
    }

    gs.enemies.forEach((e) => updateEnemy(gs, e))
    gs.enemies = gs.enemies.filter((e) => !(e.state === 'dying' && e.stateT > 30))

    // thrown blades: flat flight down the lane; steel is reusable — a knife
    // that hits (or leaves the frame) lands as a pickup again.
    // S3: blades now have a side. Billy's cut the enemy line; a Williams'
    // cast cuts Billy's — lethal ON the lane, harmless off it (depth law),
    // stopped by wood, and landing as pickable steel either way.
    for (let i = gs.projectiles.length - 1; i >= 0; i--) {
        const pr = gs.projectiles[i]
        pr.x += pr.vx
        pr.spin += 1
        let done = false
        if (pr.side === 'goon') {
            for (const bar of gs.barrels) {
                if (Math.abs(pr.x - bar.x) <= 10 && Math.abs(pr.y - bar.y) <= 11) {
                    hurtBarrel(gs, bar)
                    gs.events.push('blade_wood')
                    done = true
                    break
                }
            }
            if (!done && gs.mode === 'play') {
                for (const p of activeFighters(gs)) {
                    // #12691: the cast fights its own level — a street blade
                    // never cuts a roof fight, and the magazine's y-law already
                    // spares the plane; the level gate makes it explicit.
                    if (p.inv <= 0 && p.z <= 6 && (pr.lvl || 0) === (p.lvl || 0) && Math.abs(pr.x - p.x) <= 10 && Math.abs(pr.y - p.y) <= 7) {
                        // #8969: the magazine skips the meter — the cabinet's
                        // instant death, gun or blade alike for the bank; thrown
                        // steel and hurled heavy take units of health instead.
                        if (pr.bullet) playerDies(gs, p)
                        else hitSeat(gs, p, pr.heavy ? CFG.seatMelee : CFG.seatBlade)
                        gs.events.push('blade_hit')
                        done = true
                        break
                    }
                }
            }
            if (!done && (pr.x < gs.camX - 24 || pr.x > gs.camX + W + 24)) done = true
        } else if (pr.heavy) {
            // #7775 gap 3: the player's heave — the mass laws on the lane. The
            // roll slides flat and fast; the crate arcs and hops, spent at the
            // third ground contact. Prop contact splinters the wood and spends
            // the heavy (the solidity law holds in the air); a thrown heavy is
            // spent at its first man, a kicked one runs over anyone in its
            // path (once each — the hits list keeps the law honest).
            pr.traveled += Math.abs(pr.vx)
            if (pr.law === 'bounce') {
                pr.z += pr.vz
                pr.vz -= CFG.propCrate.grav
                if (pr.z <= 0 && pr.vz < 0) {
                    pr.z = 0
                    pr.hops += 1
                    // #7775 gap 3: the carton is the crate's light cousin —
                    // two hops where the crate takes three (pr.hopsMax).
                    if (pr.hops >= (pr.hopsMax || CFG.propCrate.hops)) done = true   // the last contact spends it
                    else { pr.vz = -pr.vz * CFG.propCrate.bounce; pr.vx *= CFG.propCrate.slow; gs.events.push('prop_bounce') }
                }
            }
            if (!done) {
                for (const bar of gs.barrels) {
                    if (Math.abs(pr.x - bar.x) <= 10 && Math.abs(pr.y - bar.y) <= 11) {
                        hurtBarrel(gs, bar)
                        gs.events.push('blade_wood')
                        done = true
                        break
                    }
                }
            }
            if (!done) {
                for (const e of gs.enemies) {
                    if (e.state === 'dying' || e.state === 'down' || e.inv > 0) continue
                    if ((pr.lvl || 0) !== (e.lvl || 0)) continue   // #12691: the heave fights its own level
                    if (pr.hits.includes(e.id)) continue
                    if (Math.abs(pr.x - e.x) <= 10 && Math.abs(pr.y - e.y) <= 7) {
                        hurtEnemy(gs, e, pr.dmg, true, undefined, pr.side, 'prop')
                        pr.hits.push(e.id)
                        if (!pr.multi) done = true
                        break
                    }
                }
            }
            if (!done && (pr.x < 8 || pr.x > STAGE_W - 8 || pr.traveled > CFG.propRange)) done = true
        } else if (pr.kind === 'dynamite') {
            // #7775 gap 3: the powder walks the lane on its fuse — contact
            // with a man or the wood, the stage edge, or the fuse's end: it
            // blows. The blast rides the landing block (one landing law for
            // the whole lane), and the stick leaves nothing behind.
            pr.fuse -= 1
            for (const e of gs.enemies) {
                if (e.state === 'dying' || e.state === 'down' || e.inv > 0) continue
                if ((pr.lvl || 0) !== (e.lvl || 0)) continue   // #12691: the powder fights its own level
                if (Math.abs(pr.x - e.x) <= 10 && Math.abs(pr.y - e.y) <= 7) { done = true; break }
            }
            if (!done) {
                for (const bar of gs.barrels) {
                    if (Math.abs(pr.x - bar.x) <= 10 && Math.abs(pr.y - bar.y) <= 11) { done = true; break }
                }
            }
            if (!done && (pr.x < 8 || pr.x > STAGE_W - 8 || pr.fuse <= 0)) done = true
        } else {
            for (const e of gs.enemies) {
                if (e.state === 'dying' || e.state === 'down' || e.inv > 0) continue
                if ((pr.lvl || 0) !== (e.lvl || 0)) continue   // #12691: the blade fights its own level
                if (Math.abs(pr.x - e.x) <= 10 && Math.abs(pr.y - e.y) <= 7) {
                    hurtEnemy(gs, e, CFG.knifeDmg, true, undefined, pr.side)
                    gs.events.push(blue(pr.side, 'knife_hit'))
                    done = true
                    break
                }
            }
            if (!done && (pr.x < 8 || pr.x > STAGE_W - 8)) done = true
        }
        if (done) {
            gs.projectiles.splice(i, 1)
            // #2819 item 1: the cabinet sticks the blade in the dirt — it
            // quivers there for a beat before it becomes grabbable steel.
            // #7745: a round is not steel — the magazine's casing is nobody's
            // pickup; only thrown blades land as pickable weapons.
            // #7775: spent heavy shatters where it lands — a drum is not
            // steel either; the casing law, extended. #7775 gap 3: the
            // player's heave shatters the same way, and its shards fly.
            if (pr.heavy) {
                if (pr.side === 'goon') {
                    gs.events.push('roper_shatter')
                } else if (pr.kind === 'rock') {
                    gs.events.push('rock_spent')   // #7775 gap 3: the stone does not splinter — it lands with a thud
                } else if (pr.kind === 'carton') {
                    gs.events.push('carton_spent') // #7775 gap 3: the carton folds soft — cardboard is not wood
                } else {
                    gs.events.push('prop_shatter')
                    gs.fx = { x: clamp(pr.x, 8, STAGE_W - 8), y: pr.y }
                }
            } else if (pr.kind === 'dynamite') {
                dynamiteBlast(gs, pr)   // #7775 gap 3: the blast IS the landing — the stick leaves nothing behind
            } else if (!pr.bullet) {
                gs.pickups.push({ x: clamp(pr.x, 8, STAGE_W - 8), y: pr.y, kind: 'knife', bob: 0, stick: CFG.knifeStick })
                gs.events.push('blade_stick')
            }
        }
    }
    gs.barrels.forEach((bar) => { if (bar.shake > 0) bar.shake -= 1 })

    // wave cleared?
    if (gs.waveActive && gs.enemies.length === 0 && gs.mode === 'play') {
        gs.waveActive = false
        gs.camLock = false
        gs.waveIdx += 1
        if (gs.waveIdx >= wavesFor(gs).length) {
            if (gs.stage === 1 || gs.stage === 2 || gs.stage === 3) {
                gs.mode = 'clear'
                gs.banner = CFG.clearHold
                gs.bannerKind = gs.stage === 1 ? 'stage1' : gs.stage === 2 ? 'stage2' : 'stage3'
                gs.score += 500
                gs.hi = Math.max(gs.hi, gs.score)
                awardExtra(gs)   // #8994 gap 2: the clear bonus can buy the ladder's next life
                gs.events.push('clear')
            }
            // stage 4: the duel is won — the ropes are next (see rescue below)
        } else {
            // #9168 item 1: the breath between fights — the cabinet dropped food
            // in the wave gaps so a run arrived at the next fight with what it
            // kept, not with whatever the gauge happened to spare. One roast
            // bird per gap: ahead of the lead dragon, short of the next trigger
            // (a fight never opens on top of it), and only while the street
            // holds one — a skipped bird is not doubled. Original in-code prop
            // (docs/ART.md); the walk-over eat rides the steel loop in
            // updateFighter, capped at the cabinet's five (#8969), and never
            // scores — the unit bought back IS the reward.
            const nextWave = wavesFor(gs)[gs.waveIdx]
            if (nextWave && nextWave.triggerX - leadX >= 56 && !gs.pickups.some((q) => q.kind === 'chicken')) {
                const fx = clamp(leadX + 24 + Math.floor(rng(gs) * 41), gs.camX + 16, nextWave.triggerX - 24)
                const fy = DEEP_TOP + 10 + Math.floor(rng(gs) * (DEEP_BOT - DEEP_TOP - 18))
                gs.pickups.push({ x: clamp(fx, 8, STAGE_W - 8), y: fy, kind: 'chicken', bob: 0 })
            }
        }
    }

    // S3 the hideout — Marian. Ropes hold until the duel is answered; two
    // punches cut them. Then the cheer, and the yard sets the whole run free.
    // S4: either dragon's fists count — the rescue is a two-man job now.
    if (gs.marian) {
        const m = gs.marian
        if (m.cutT > 0) m.cutT -= 1
        if (!m.freed && rescueReady(gs)) {
            const punchers = [{ p: gs.billy, v: pad.punch }]
            if (gs.jimmy) punchers.push({ p: gs.jimmy, v: jpad && jpad.punch })
            const hit = punchers.find((c) => !c.p.out && c.p.state !== 'grabbed' && c.v &&
                Math.abs(c.p.x - m.x) <= CFG.rescueRange && Math.abs(c.p.y - m.y) <= 8)
            if (hit && m.cutT <= 0) {
                m.cuts += 1
                m.cutT = 10
                gs.events.push('rope')
                if (m.cuts >= CFG.rescueCuts) {
                    m.freed = true
                    gs.rescueT = CFG.rescueCheer
                    gs.score += CFG.rescueBonus
                    gs.hi = Math.max(gs.hi, gs.score)
                    gs.scoreFlash = { v: CFG.rescueBonus, t: 48 }
                    awardExtra(gs)   // #8994 gap 2: the rescue's 1000 can buy the ladder's next life
                    gs.events.push('rescue')
                }
            }
        }
        if (m.freed) {
            m.cheer += 1
            if (gs.rescueT > 0 && --gs.rescueT <= 0) {
                gs.mode = 'clear'
                gs.banner = CFG.clearHold
                gs.bannerKind = 'rescue'
                gs.events.push('clear')
            }
        }
    }
    return gs
}

// The honest-percept brain: reads the same truth the screen shows, for
// WHICHEVER dragon it drives. Powers the attract demo and the harness
// WINNABLE proof (Billy's seat), and Jimmy's CPU seat in co-op (#2807 S4) —
// both seats play by the same percept law, no cheat sheet.
export function dragonBrain(gs, b, ally = null) {
    const pad = { left: false, right: false, up: false, down: false, a: false, b: false, punch: false }
    const mate = ally && !ally.out && ally.state !== 'dying' && ally.state !== 'grabbed' ? ally : null
    if (gs.mode !== 'play' || b.state === 'grabbed') {
        if (b.state === 'grabbed' && gs.tick % 4 === 0) pad.b = true // mash free
        return pad
    }
    // #8288: the grip owns the seat — the brain works the sequence it landed:
    // a burst of knees (three of them), and the fourth press IS the shoulder.
    // The sequence fits inside the grip's 90-tick hold (~40 ticks), so the
    // slip-free never fires under the brain's own hand. The finishers commit;
    // no buttons ride a committed state.
    if (b.state === 'grab' || b.state === 'knee') {
        const g = { left: false, right: false, up: false, down: false, a: false, b: false, punch: false }
        if (gs.tick % 6 < 2) g.punch = true
        return g
    }
    if (b.state === 'shoulder' || b.state === 'uppercut' || b.state === 'elbow') return pad
    // #9355: the suplex is the seat's own commitment — the brain works the
    // knee sequence it landed and never interrupts a lift it did not start.
    if (b.state === 'suplex') return pad
    // S4: the duel is won and the ropes are waiting — walk to Marian and cut
    if (gs.stage === 4 && rescueReady(gs)) {
        const m = gs.marian
        // #2833: the ropes are no excuse to walk into steel. The duel's last
        // blades can still be in the air when the field empties (rescueReady
        // means no live goons — a cast knife outruns its thrower), so the
        // cutter answers flying steel before it walks to the post. A cocked
        // blade on the doorstep never gates here: rescueReady already proves
        // every goon is down — guard-holding lives in the waves, where the
        // hang-back law keeps the red seat circling in beside its brother.
        const fly = gs.projectiles.some((pr) => pr.side === 'goon' && Math.abs(pr.y - b.y) <= 9 &&
            ((pr.vx > 0 && pr.x < b.x + 8 && pr.x > b.x - 64) || (pr.vx < 0 && pr.x > b.x - 8 && pr.x < b.x + 64)))
        if (!fly) {
            const dxm = m.x - b.x; const dym = m.y - b.y
            if (Math.abs(dxm) > 14 || Math.abs(dym) > 3) {
                pad.right = dxm > 0; pad.left = dxm < 0
                if (Math.abs(dym) > 3) { pad.up = dym < 0; pad.down = dym > 0 }
                return laneChange(gs, b, pad)
            }
            if (gs.tick % 12 < 2) pad.punch = true
            return pad
        }
    }
    // S3: steel in the air is the first thing a fair player answers — slip off
    // the blade's lane before it arrives (the depth law, thrown edition)
    const blade = gs.projectiles.find((pr) => pr.side === 'goon' &&
        ((pr.vx > 0 && pr.x < b.x + 8) || (pr.vx < 0 && pr.x > b.x - 8)) &&
        Math.abs(pr.y - b.y) <= 9 && Math.abs(pr.x - b.x) < 64)
    if (blade && b.z === 0) {
        let dir = blade.y < b.y ? 1 : blade.y > b.y ? -1 : (b.y > (DEEP_TOP + DEEP_BOT) / 2 ? -1 : 1)
        // #7775: the wall lookahead is a 4px commitment, not a 14px veto — the
        // charge branch's own #7365 law. At 14px a brain near the near edge
        // flipped UP through the blade's own lane instead of slipping the last
        // few pixels clear (seed 6: the flip crossed the knife's lane and the
        // knife met it mid-crossing).
        if (b.y + dir * 4 < DEEP_TOP || b.y + dir * 4 > DEEP_BOT) dir = -dir
        // #7775: when the wall pins the feet ON the blade's own lane the slip
        // has no legs — the jump is the arcade's answer (the blade reads
        // z <= 6; a hopping body is above the steel). Seed 6 again: cornered
        // at DEEP_BOT on the knife's lane, the slip pressed the wall and the
        // knife found it. The jump only rides the true pin — a mid-lane slip
        // still slips.
        const pinned = (dir > 0 && b.y + 8 >= DEEP_BOT) || (dir < 0 && b.y - 8 <= DEEP_TOP)
        if (pinned) pad.a = true
        pad[dir > 0 ? 'down' : 'up'] = true
        return pad
    }
    // #2851 guardian law: a brother in a thug's grip outranks my own nearest
    // target — the ally seat sprints the holder and works him off (the arcade
    // freed you when the grabber took a hit; the seat's job is landing that
    // hit). Billy's solo autopilot passes no ally, so the attract demo and
    // the harness WINNABLE stream keep the old law and their hashes.
    let target = nearestEnemy(gs, b)
    if (ally && ally.state === 'grabbed') {
        const holder = gs.enemies.find((e) => e.state === 'grab' && e.tgt === ally.tag)
        if (holder) target = holder
    }
    if (!target) {
        pad.right = true
        // #2833: on the quiet street the red dragon falls in beside his
        // brother — match his depth, keep a shoulder's width behind him.
        if (mate) {
            const gy = mate.y - b.y
            if (Math.abs(gy) > 3) { pad.up = gy < 0; pad.down = gy > 0 }
            if (mate.x - b.x < 16) pad.right = false
        }
        return laneChange(gs, b, pad)
    }
    const dx = target.x - b.x
    const dy = target.y - b.y
    const adx = Math.abs(dx)
    // bail out of a windup about to land near us — Abobo's charge telegraph
    // reads from further off, so the sidestep window is wider (#2810 item 3);
    // an armed Williams' aim reads at cast range.
    const threat = gs.enemies.find((e) => (
        ((e.state === 'windup' || e.state === 'attack') && Math.abs(e.x - b.x) < 30 && Math.abs(e.y - b.y) <= 7)
        // #2944: the whip's windup is a wider read than a fist's — the snap
        // reaches a body-and-a-half, so the answer starts at its own range.
        || ((e.state === 'windup' || e.state === 'attack') && e.atkKind === 'whip' && Math.abs(e.x - b.x) <= CFG.whip.reach + 8 && Math.abs(e.y - b.y) <= CFG.whip.depth + 3)
        // #7775: the read covers the swing's own lock — a kick is a 19-tick
        // lock with no steering and a charging giant closes 2.8px a tick, so a
        // 60px read let the brain press a swing with a shoulder already inside
        // the lock's horizon (seed 1: a kick pressed at 88px, locked through
        // the charge's arrival, then slipped off the lane one pixel short).
        || ((e.state === 'chargewind' || e.state === 'charge') && Math.abs(e.x - b.x) < 96 && Math.abs(e.y - b.y) <= 14)
        || (e.state === 'aim' && Math.abs(e.x - b.x) < 140 && Math.abs(e.y - b.y) <= 12)
        // #7745: the gunner's cock reads from his whole magazine range, and the
        // volley itself keeps the brain off the lane until the last round walks.
        || ((e.state === 'aim' || e.state === 'burst') && e.kind === 'willy' && Math.abs(e.x - b.x) < 210 && Math.abs(e.y - b.y) <= 12)))
    if (threat && b.z === 0) {
        if (threat.state === 'chargewind' || threat.state === 'charge') {
            // a shouldering giant outruns boots — slip off the lane, don't flee down it.
            // The wall lookahead is a 4px commitment, not the dash's 16px veto — #7365's
            // law in its charge edition: at the old width a brain a breath under the
            // lane's far edge flipped every tick and danced inside the charge's depth
            // (#7775 seed 6 — Abobo's shoulder landed on a brain oscillating 147.4/148.3).
            let dir = b.y > threat.y ? 1 : b.y < threat.y ? -1 : 1
            if (b.y + dir * 4 < DEEP_TOP || b.y + dir * 4 > DEEP_BOT) dir = -dir
            pad[dir < 0 ? 'up' : 'down'] = true
            return pad
        }
        if (threat.state === 'aim' || threat.state === 'burst' || threat.atkKind === 'whip') {
            // the cast is aimed at THIS lane, and so is the snap — leave before
            // the blade or the leather answers (same depth law, thrown edition).
            // The wall lookahead is a 4px commitment, not a 14px veto: at the
            // old width the flee flipped every tick one pixel above the line
            // and danced in place inside the snap's depth (#7365 item 1,
            // seed 2 — the clamp at DEEP_BOT already holds max separation).
            let dir = b.y > threat.y ? 1 : b.y < threat.y ? -1 : (b.y > (DEEP_TOP + DEEP_BOT) / 2 ? -1 : 1)
            if (b.y + dir * 4 < DEEP_TOP || b.y + dir * 4 > DEEP_BOT) dir = -dir
            pad[dir > 0 ? 'down' : 'up'] = true
            return pad
        }
        // #7775: a jab is answered by backing off on x — but the arena wall
        // (or a crate) holds the feet, and the dance below shifts less than
        // the punch's own depth law. When x is pinned, commit off the lane
        // instead: the same answer the charge and cast branches give (seed 9
        // — a roper's jab landed on a brain cornered at camX+W-8).
        const away = threat.x > b.x ? -1 : 1
        const probeX = b.x + away * CFG.walkSpeed
        const pinned = probeX < gs.camX + 8 || probeX > gs.camX + W - 8 || blocked(gs, probeX, b.y)
        if (pinned) {
            let dir = b.y > threat.y ? 1 : b.y < threat.y ? -1 : (b.y > (DEEP_TOP + DEEP_BOT) / 2 ? -1 : 1)
            if (b.y + dir * 12 < DEEP_TOP || b.y + dir * 12 > DEEP_BOT) dir = -dir
            pad[dir < 0 ? 'up' : 'down'] = true
            return pad
        }
        if (gs.tick % 3 === 0) pad.up = gs.tick % 6 === 0
        pad.left = threat.x > b.x
        pad.right = threat.x < b.x
        return laneChange(gs, b, pad)
    }
    if (Math.abs(dy) > 3) { pad.up = dy < 0; pad.down = dy > 0 }
    // #2833: half a beat behind the first dragon — when the seatmate is
    // already locked onto MY closest goon and I'm still outside the scrap,
    // circle in beside him instead of piling in early.
    const mateFighting = mate && target.state !== 'dying' && target.state !== 'down' &&
        Math.abs(target.x - mate.x) <= 30 && Math.abs(target.y - mate.y) <= 12
    if (mateFighting && adx > 20) {
        const gy = mate.y - b.y
        if (Math.abs(gy) > 4) { pad.up = gy < 0; pad.down = gy > 0 }
        const sx = mate.x - 30
        pad.right = b.x < sx - 2; pad.left = b.x > sx + 8
        return laneChange(gs, b, pad)
    }
    // close BOTH axes: a target 20px deep across a crate is not in kick range —
    // mashing depth into wood is the stall the co-op seeds found. Walk to the
    // target's side of the prop, then the lane opens underneath you.
    // #7775 gap 3: the table's own verbs — a powder/stone/box in the hand is
    // spent down the lane (the delivery beat is the knife's), and the spent
    // heavy frees the hand for the street's own steel. The throw waits for the
    // face (the face law rides walk input) and an honest lane (the projectile
    // owns a 7px depth tolerance); beyond kick range the walk-in closes a gap
    // the throw crosses anyway, and the threat branches above already own the
    // press when a man is winding up close.
    const throwable = b.weapon === 'dynamite' || b.weapon === 'rock' || b.weapon === 'carton'
    if (throwable && target.inv <= 0 && target.state !== 'dying' && target.state !== 'down' &&
        target.state !== 'getup' && adx >= 20 && adx <= 130 && Math.abs(dy) <= 6 && Math.sign(dx) === b.face) {
        pad.punch = true
        return pad
    }
    if (adx > 16 || Math.abs(dy) > 10) { pad.right = dx > 0; pad.left = dx < 0 }
    else {
        // Face the mark before swinging: face only rides walk input, and the
        // attack branch never moved — a kick cycle aimed at a fallen corpse
        // while the live man winds up behind us is the trade that cost the
        // one-life seeds (#7365 item 1). Pressing into the mark also holds
        // the gap at kick range instead of drifting out of it. Inside 3px the
        // deadzone holds the face — at point-blank the mark's sub-pixel
        // position flips the press every tick and the face flickers away
        // from the swing (#7365 item 1, probe).
        if (adx >= 3) { pad.right = dx > 0; pad.left = dx < 0 }
        // Window law (#7365 item 1): a swing is a 19-tick lock with no
        // steering — never start one when the mark cannot be hit (rising
        // i-frames) or is already committed to its own attack. The windup
        // lands inside our lock and the flee press can't move a committed
        // body. Face stays on the mark; the honest window (walk/back/
        // stagger) opens by itself.
        const swingOk = target.inv <= 0 &&
            target.state !== 'getup' && target.state !== 'dying' &&
            target.state !== 'windup' && target.state !== 'attack' &&
            target.state !== 'aim' && target.state !== 'chargewind' && target.state !== 'charge'
        if (swingOk) {
            // #2833: the red seat goes for the showy spin a notch sooner than the
            // player's own brain would, and snaps it out faster — flamboyant, but
            // the heel still only boots when two are genuinely within reach.
            const surroundPad = ally ? 14 : 6
            const surrounded = gs.enemies.filter((e) => e.state !== 'dying' && e.state !== 'down' && Math.abs(e.x - b.x) <= CFG.spin.reach + surroundPad && Math.abs(e.y - b.y) <= 10).length >= 2
            // #7775 face law: face rides walk input, and the attack block runs
            // ahead of the walk block — a swing pressed on the same tick the
            // press flips is thrown with the YESTERDAY face (seed 6: a kick
            // swung away from Abobo mid threat-flicker, eaten by a straight
            // right inside the 19-tick lock). The heel counts radially, and the
            // close deadzone hides behind the swing's own 6px back-tolerance;
            // an aimed swing waits the beat the press above is already turning.
            const faceOk = surrounded || adx < 6 || Math.sign(dx) === b.face
            if (!surrounded && ally) {
                // #2851 technician's cadence: the arcade duo split by school —
                // Billy=power (the 9-beat hammer-kick), Jimmy=technique. The red
                // seat jabs-jabs-crosses on a 13-beat; 13 ⊥ 9, so the dragons
                // interleave instead of swinging the same bar in lockstep.
                if (faceOk) {
                    const ph = gs.tick % 13
                    if (ph < 2 || (ph >= 3 && ph < 5)) pad.punch = true
                    else if (ph >= 6 && ph < 8) pad.b = true
                }
            }
            else if (!surrounded && b.weapon === 'bat' && faceOk && gs.tick % 26 < 2) pad.punch = true // #7775 gap 3: the bat's own arc — the swing rides the window law like any swing (24-tick lock, the hand keeps the wood)
            else if (!surrounded && faceOk && gs.tick % 9 < 2) pad.b = true // kick (kicks knock down)
            else if (surrounded && gs.tick % (ally ? 5 : 7) < 2) pad.b = true // spin back-heel
        }
    }
    return laneChange(gs, b, pad)
}

// The two seats' default drivers: Billy's autopilot (attract demo + harness
// WINNABLE proof) and Jimmy's CPU seat (S4) — the same brain, different dragon.
export const autopilot = (gs) => dragonBrain(gs, gs.billy)
// #2833: the same brain, wearing an ally's manners — half a beat behind, a
// showier spin, a habit of drifting toward his brother (see dragonBrain ally).
export const jimmyBrain = (gs) => dragonBrain(gs, gs.jimmy || gs.billy, gs.jimmy ? gs.billy : null)

// The weapons wall final pass (#2807): if the direction being pressed runs
// into a barrel on our own lane, change lanes instead — solid props are
// part of the road.
function laneChange(gs, b, pad) {
    const pressX = pad.right ? 1 : pad.left ? -1 : 0
    if (!pressX || b.z !== 0 || pad.b) return pad
    const bar = gs.barrels.find((q) => Math.abs(q.y - b.y) <= 12 && (q.x - b.x) * pressX > 0 && Math.abs(q.x - b.x) < 24)
    if (!bar) return pad
    pad.right = pad.left = false
    let dir = b.y > bar.y ? 1 : b.y < bar.y ? -1 : (bar.y > (DEEP_TOP + DEEP_BOT) / 2 ? -1 : 1)
    if (b.y + dir * 14 < DEEP_TOP || b.y + dir * 14 > DEEP_BOT) dir = -dir
    if (dir < 0) pad.down = false
    else pad.up = false
    pad[dir < 0 ? 'up' : 'down'] = true
    return pad
}

export function rng(gs) {
    gs.rngState = (gs.rngState + 0x6D2B79F5) | 0
    let t = Math.imul(gs.rngState ^ (gs.rngState >>> 15), 1 | gs.rngState)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// #7775 gap 3: the table in the hand is the future — a dynamite and a knife
// at the same pixel differ in what comes next (the carry law, table edition:
// #2948's retrieval law's own sibling). Zero is the empty hand.
export const WEAPON_HASH = { knife: 1, whip: 2, stick: 3, bat: 4, dynamite: 5, rock: 6, carton: 7 }

export function stateHash(gs) {
    let h = 2166136261
    const mix = (v) => { h ^= Math.round(v * 1000) & 0xffffffff; h = Math.imul(h, 16777619) }
    mix(gs.tick)
    mix(gs.score)
    mix(gs.chain); mix(gs.chainT)   // #2882: the chain is sim truth
    mix(gs.nextExtra)   // #8994 gap 2: the life ladder's next rung is sim truth — two boards at one score differ in what comes next
    mix(gs.mode === 'play' ? 1 : gs.mode === 'clear' ? 2 : 3)
    mix(gs.camX)
    mix(gs.waveIdx)
    mix(gs.stage)
    mix(gs.timeLeft ?? CFG.timeLimit)   // #8994: the clock is sim truth — a run that diverges on the counter diverges here
    mix(gs.loop || 0)   // #8399: the lap is the future — lap two's street is not lap one's
    mix(gs.marian ? (gs.marian.freed ? 2 : 1) : 0)
    mix(gs.coop ? 1 : 0)
    const mixFighter = (p) => {
        mix(p.x); mix(p.y); mix(p.z); mix(p.lives); mix(p.hp)   // #8969: the meter is the future
        mix(p.state.length); mix(p.face); mix(p.out ? 1 : 0)
        // #12691: the level and the wood ride the hash — a man on the roof and
        // a man on the street at the same pixel differ in what comes next, and
        // so does a climber on the wood vs. a free man at the same foot.
        mix(p.lvl || 0); mix(p.onLadder ? 1 : 0)
        // #7775 gap 3: the table in the hand is the future — the bat and the
        // knife and the empty hand at the same pixel differ in what comes
        // next, and so does the throw's own kind mid-delivery.
        mix(p.weapon ? (WEAPON_HASH[p.weapon] || 0) : 0)
        mix(p.state === 'throw' && p.throwKind ? (WEAPON_HASH[p.throwKind] || 0) : 0)
        // #7775 gap 3: the carry is the future — a drum in the hand, a crate in
        // the hand and an empty hand at the same pixel differ in what comes
        // next (#7775's hoistTarget law, player edition).
        mix(p.hoist ? 1 : 0)
        mix(p.hoist && p.hoist.kind === 'crate' ? 1 : 0)
        // #8288: the grip is the future — the man in the hold, the knees
        // landed in this grip, and the hot punch chain (the uppercut's own
        // clock) differ in what comes next at the same pixel.
        mix(p.state === 'grab' || p.state === 'knee' || p.state === 'shoulder' ? 1 : 0)
        mix(p.knees || 0)
        mix(p.chain || 0); mix(p.chainT || 0)
        // #8314: the tail rides the hash — both new states are eight
        // characters (the length mix alone collides), so each carries its own
        // bit; the tap memory never rides it (the presses precedent).
        mix(p.state === 'spinkick' ? 1 : 0)
        mix(p.state === 'headbutt' ? 1 : 0)
        // #9355: the suplex carries its own bit too — the grip bit above is
        // the shoulder's family, and a man overhead at the same pixel as a
        // man in front differs in what comes next (the slam is committed).
        // The man's own render clock never rides it (the juice law).
        mix(p.state === 'suplex' ? 1 : 0)
        // #11139 item 1: the rag-doll states carry their own bits — 'tossed'
        // and 'tumble' are six characters each (the length mix alone collides
        // with 'grabbed'/'walk'), and the air and the sprawl differ in what
        // comes next at the same pixel.
        mix(p.state === 'tossed' ? 1 : p.state === 'tumble' ? 2 : 0)
    }
    mixFighter(gs.billy)
    mix(gs.jimmy ? 1 : 0)
    if (gs.jimmy) mixFighter(gs.jimmy)
    mix(gs.enemies.length)
    for (const e of gs.enemies) {
        mix(e.id); mix(e.x); mix(e.y); mix(e.hp); mix(e.state.length); mix(e.inv)
        // #12691: the climber's truth — the level, the wood, the bat in hand
        // and the height all differ in what comes next at the same pixel.
        mix(e.lvl || 0); mix(e.onLadder ? 1 : 0); mix(e.hasBat ? 1 : 0); mix(e.z || 0)
        mix(e.kb || 0)   // #2935: the slide's velocity is sim truth — same
                        // hash means the same future, kb held invisible would break that
        // #2944: what a goon carries and what its windup resolved to are sim
        // truth too — the whip man and the bare man at the same pixel must not
        // share a future under one hash.
        mix(e.hasStick && !e.stickDropped ? 1 : 0)
        mix(e.hasWhip ? 1 : 0)
        mix(e.hasKnife ? 1 : 0)
        // #2948: a thrower WITH a fetch history and a bare fist fight differ
        // in future even on the same pixel with the same empty hand.
        mix(e.knifeUser ? 1 : 0)
        // #7775: the committed hoist — the thrower with a drum in the hand
        // and the empty-handed thrower at the same pixel differ in future
        // (#2948's retrieval law, heavy edition).
        mix(e.hoistTarget ? 1 : 0)
        // #7775: the fury is the future — the survivor of a fallen twin and
        // the calm twin at the same pixel differ in what comes next.
        mix(e.fury || 0)
        mix(e.atkKind === 'whip' ? 1 : e.atkKind === 'stick' ? 2 : 0)
        // #8288: the flight's once-each law is truth — a thrown body that has
        // already crossed a man will not cross him again, and the same pixel
        // with a different flight history differs in future. (The hurl's
        // direction rides kb's own sign, mixed above.)
        mix((e.flightHits || []).reduce((s, id) => s + id, 0))
        // #11139 item 1: the giant's toss beats — 'tosswind' and 'toss' are
        // eight characters (the length mix alone collides with 'walk'/
        // 'grab'), and the wind-up and the release differ in what comes next.
        mix(e.state === 'tosswind' ? 1 : e.state === 'toss' ? 2 : 0)
    }
    // #7775: the rival's buffer is the future — the strike Jeff read, and how
    // long ago, differ in what he answers with (the windup's own law).
    mix(gs.lastStrike ? 1 : 0)
    if (gs.lastStrike) { mix(gs.lastStrike.kind === 'kick' ? 1 : 0); mix(gs.tick - gs.lastStrike.t) }
    return h >>> 0
}
