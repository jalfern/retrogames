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
    hitstun: 14,          // enemy stagger on a non-knockdown hit
    downTime: 44,         // ticks flat on the street
    // #3005 idle seat (Jon's #2908/#2930 — "yes cpu takes over"): a human-
    // held blue seat whose P2 input goes silent for 5 s of world time hands
    // Jimmy back to dragonBrain; any later live pad2 re-seats the friend.
    seatIdle: 300,
    // #2935 weight-true knockback: a landed blow imparts velocity scaled by
    // the strike's weight and the man's mass, decaying with friction. x-only
    // (the depth axis stays the dodge answer); props hold (blocked(), no
    // k-slip — a shoved body never changes lanes). A bare jab travels about
    // what the old uniform shuffle did (5-6 px — law-neutral); the weight is
    // in the heavier strikes: kick, spin, and the down-slide (the grapple
    // family's own weights ride in their block below).
    knock: {
        punch: 0.75, kick: 2.25, spin: 1.8, whip: 0.85, stomp: 0, // the foot pinning a downed man holds him — it does not shove him
        prop: 2.4,      // #7775 gap 3: a heavy hurled at a man shoves like a kick's parent — heavier than the boot, lighter than the fall
        bat: 1.8,       // #7775 gap 3: the table's swing — a solid shove between the whip's snap and the prop's weight
        dynamite: 3.2,  // #7775 gap 3: the blast throws a man — harder than any kick's parent
        // #7775 gap 4: the grapple family's own weights. The knee rocks without
        // shoving (the body stays in the hands); the hair-throw is the heaviest
        // bare travel in the game; the uppercut rises with the fist; the elbow
        // and the spinning kick carry the turn's weight; the butt is a head's
        // worth of shove — short and sharp.
        knee: 0, hairthrow: 5.5, uppercut: 3.0, elbow: 3.0, spinkick: 2.4, headbutt: 2.0,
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
            // #7775 the rival: a fighter's weight — he rocks like the champion
            jeff: 1.2 },
    },
    getupTime: 22,        // then this many ticks of enemy i-frames
    respawnIFrames: 100,
    // #2874 first-timer readability: a life costs a VISIBLE beat — the seat
    // is knocked flat where it fell, then remounts at the usual spawn with
    // the old flicker. The HUD answers a loss with a blinking LIVES tag.
    respawnKnock: 36,
    livesFlash: 90,
    tipHold: 300,
    grabRange: 15,
    grabEscape: 3,        // presses to break free
    grabTimeout: 52,      // ticks held before the thug's knee lands (a life)
    attackersMax: 2,      // crowd law: never three at once
    lives: 3,
    clearHold: 150,       // STAGE CLEAR banner ticks before the loop re-runs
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
    // --- #7775 gap 4: the grapple family — the dragons' signature close play. ---
    // The arcade has NO grab button: you take the man by walking into him, and
    // the grip answers KICK with the knee (three and the body collapses — the
    // arcade's own limit, forced release) and PUNCH with the hair-throw (3 dmg,
    // knockdown, the thrower turns). The jump IS the windup for the air verbs:
    // air PUNCH is the elbow, air KICK the spinning jump kick — both reach
    // BEHIND the turn, both knock down, and the spin's landing flips the face.
    // Double-tap a direction is the head-butt: short reach, knockdown on the
    // meet, a long recover on the miss. The third rapid bare punch on a man
    // still rocking from two is the uppercut. The family law: the giants, the
    // twins and Linda's leather are never taken (grabbable() owns the list);
    // the rival and Willy answer on mercy's clock — once the pride / the
    // magazine runs low. The body slips free if the grip idles out
    // (holdTimeout).
    grapple: {
        grabRange: 14, grabDepth: 8,   // the walk-in ring — the grip's own reach
        holdOff: 11, holdTimeout: 110, // the body rides this far ahead; the grip's patience
        kneeMax: 3, kneeHit: 5, kneeTotal: 14, kneeDmg: 1,        // three knees and the collapse
        throwRelease: 8, throwTotal: 22, throwDmg: 3,             // the hair-throw's delivery beat
        chainWindow: 46, uppercutDmg: 3,                          // the uppercut chain's clock
        elbowHit: 4, elbowTotal: 20, elbowDmg: 3, elbowReach: 24, // the longest reach of the bare hand
        spinkickHit: 4, spinkickTotal: 22, spinkickDmg: 2, spinkickReach: 20,
        headbuttHit: 6, headbuttTotal: 24, headbuttDmg: 2, headbuttReach: 13, // the miss's own punish
        tapWindow: 13,                   // two presses of one direction inside this many ticks
    },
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
    // (men only — the dragons know where their own powder lands). The ROCK
    // rolls flat and fast ("barrels and rocks roll"), single-hit, spent at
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
        p.x = p.tag === 'billy' ? 40 : 24
        p.y = INTRO.walkY
        p.face = 1; p.z = 0; p.zv = 0
        p.state = 'idle'; p.stateT = 0; p.anim = 0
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
    // (the mirror law in 'walk'). He fights CLEAN — until the pride runs low:
    // the grab law takes him once hp <= 4 (mercy's clock, grabbable()'s own).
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
    { triggerX: 560, spawns: [{ kind: 'abobo', side: 'right' }, { kind: 'williams', side: 'left' }, { kind: 'williams', side: 'right', whip: true }] },
    // #7354: the arcade's stage-end shape — the crowd falls away and ONE named
    // man walks in alone. The champion closes Walnuts Street the way the
    // lieutenant closes the yard: solo, announced, held pose, then the duel.
    { triggerX: 720, spawns: [{ kind: 'chief', side: 'right', stick: true }] },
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
        x: tag === 'billy' ? 40 : 24, y: (DEEP_TOP + DEEP_BOT) / 2 | 0, face: 1,
        z: 0, zv: 0,
        state: 'idle',    // idle|walk|jump|punch|kick|spin|throw|whip|bat|hoist|carry|heave|kickprop|grabbed|dying
        stateT: 0, anim: 0,
        attackHit: null,  // set of enemy ids hit by the current swing
        inv: CFG.respawnIFrames, // merciful flicker at the start
        weapon: null,     // null | the table: 'stick' | 'knife' | 'whip' | 'bat' | 'dynamite' | 'rock' | 'carton' (#7775 gap 3)
        throwKind: null,  // #7775 gap 3: the table's delivery — the kind that left the hand on the throw beat
        // #7775 gap 3: the heavy in hand — a live prop object ({ id, kind, hp })
        // between hoist and release, null in every other truth. Sim truth like
        // every carry: it rides stateHash.
        hoist: null,
        // #7775 gap 4: the grapple family — the body in hand (enemy id, null in
        // every other truth), the knee count, the grip's own clock, the tick the
        // jump started on (the air verbs' window), the spin's landing flip, and
        // the double-tap's memory (last tap's tick + direction, previous pad
        // edges). Sim truth like every carry: the grip rides stateHash.
        holdId: null, knees: 0, holdT: 0, jumpT: -999, spinFlip: false,
        lastTapT: -999, lastTapDir: 0, prevLeft: false, prevRight: false,
        grabFrom: null,   // enemy id holding him
        presses: 0, pressCooldown: 0,
        lash: 0,          // #2819: white crack-flash ticks left on the whip
        lives: CFG.lives,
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
export const TIP_TOUCH = 'STICK WALKS  JUMP  KICK  PUNCH'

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
        cleared: false,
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
        duelIntro: 0,       // #2825: the lieutenant announces himself (banner + held pose)
        marian: null,           // set when stage 2 opens — tied at the yard's end
        rescueT: 0,             // cheer ticks after the ropes part
        scoreFlash: null, // { v, t } — HUD score delta on a KO/pickup (juice, not scored state)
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

function spawnEnemy(gs, kind, side, stick) {
    const def = ENEMY_DEF[kind]
    const e = {
        id: gs.nextId++, kind,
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
        fury: 0,                           // #7775: the survivor's fury clock (only the twins' pair-law reads it)
        inv: 0, spinHit: false,
        lash: 0,                            // #2944: crack-flash ticks on a whip bite (juice)
        wob: 0,                             // #2857: stagger wobble juice (never hashed)
        kb: 0,                              // #2935: knockback velocity, px/t (sim truth)
        // #7775 gap 4: the uppercut chain — how many bare punches have landed on
        // this man and how long the window stays open. The third within the
        // window rises as the uppercut. Sim truth: it rides stateHash.
        punchHits: 0, punchChainT: 0,
    }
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

export function blocked(gs, x, y, radius = 0) {
    return gs.barrels.some((bar) => Math.abs(bar.x - x) <= 10 + radius && Math.abs(bar.y - y) <= 11 + radius)
}

// axis-separated move so a snagged x never eats the y (and vice versa).
// If a wanted x-step is denied by a prop, k-slip depth to the nearest open
// lane — real thugs walk AROUND the barrels, they do not lean on them.
function moveEntity(gs, ent, dx, dy, radius = 0) {
    let movedX = false
    if (dx && !blocked(gs, ent.x + dx, ent.y, radius)) { ent.x += dx; movedX = true }
    if (dy && !blocked(gs, ent.x, ent.y + dy, radius)) ent.y += dy
    if (dx && !movedX) {
        // k-slip: the wanted x was refused — open the depth axis toward the
        // direction the body ALREADY wanted (dy). Down-first k-slip fought
        // depthSlip's up-pull over a crate corner and froze both dragons and a
        // Williams in a tug-of-war for 57,000 ticks (the S4 co-op seed-2 stall).
        for (let k = 2; k <= 32; k++) {
            const dn = clamp(ent.y + k, DEEP_TOP, DEEP_BOT), up = clamp(ent.y - k, DEEP_TOP, DEEP_BOT)
            const first = dy < 0 ? [up, dn] : [dn, up]
            if (first[0] !== ent.y && !blocked(gs, ent.x, first[0], radius)) { ent.y = first[0]; return }
            if (first[1] !== ent.y && !blocked(gs, ent.x, first[1], radius)) { ent.y = first[1]; return }
        }
    }
}

// Corner deadlock: a body pressed into a footprint corner can have BOTH axes
// blocked (every single-step destination is still inside). Slide the depth
// axis outward to the nearest open lane — nobody freezes on a barrel.
function stuckFree(gs, ent, radius = 0) {
    if (!blocked(gs, ent.x, ent.y, radius)) return
    for (let k = 1; k <= 32; k++) {
        const dn = ent.y + k, up = ent.y - k
        if (dn <= DEEP_BOT && !blocked(gs, ent.x, dn, radius)) { ent.y = dn; return }
        if (up >= DEEP_TOP && !blocked(gs, ent.x, up, radius)) { ent.y = up; return }
    }
    ent.x += ent.x <= gs.camX + W / 2 ? -12 : 12
}

// The barrel-law shared by every walking branch: when a body wants to step
// but wood owns the destination, slide the DEPTH axis until the lane opens.
// Keep the chosen direction while the road stays shut (re-derived dirs
// ping-pong on the mid-line); flip when the clamp eats the step (the pocket
// at DEEP_BOT under barrel 3 — the Abobo freeze); k-slip out if ±0.9 can't
// clear the band at this x at all. Seeds 1..24 pin every shape of this.
function depthSlip(gs, ent, radius = 0) {
    if (gs.barrels.length === 0) return
    const bar = gs.barrels.reduce((a, q) => (Math.abs(q.x - ent.x) < Math.abs(a.x - ent.x) ? q : a), gs.barrels[0])
    let dir = ent.dodge || (ent.y >= bar.y ? CFG.deepSpeed : -CFG.deepSpeed)
    let ny = clamp(ent.y + dir, DEEP_TOP, DEEP_BOT)
    if (ny === ent.y || blocked(gs, ent.x, ny, radius)) {
        const f = -dir
        const fy = clamp(ent.y + f, DEEP_TOP, DEEP_BOT)
        if (fy !== ny && !blocked(gs, ent.x, fy, radius)) { dir = f; ny = fy }
    }
    ent.dodge = ny !== ent.y ? dir : 0
    if (ny !== ent.y && !blocked(gs, ent.x, ny, radius)) ent.y = ny
    if (ent.dodge === 0) {
        for (let k = 2; k <= 32; k++) {
            const dn = clamp(ent.y + k, DEEP_TOP, DEEP_BOT), up = clamp(ent.y - k, DEEP_TOP, DEEP_BOT)
            if (dn !== ent.y && !blocked(gs, ent.x, dn, radius)) { ent.y = dn; ent.dodge = CFG.deepSpeed; break }
            if (up !== ent.y && !blocked(gs, ent.x, up, radius)) { ent.y = up; ent.dodge = -CFG.deepSpeed; break }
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
    return base * mult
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

// #2833: the blue seat sounds blue. Seat-centric sounds take a `_b` suffix
// when Jimmy is the one swinging — the shell detunes them so the two dragons
// sit apart at an ear. Nothing here rides stateHash (events are juice).
const blue = (seat, ev) => (seat === 'jimmy' ? ev + '_b' : ev)

function throwKnife(gs, p) {
    gs.projectiles.push({ id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.knifeSpeed, spin: 0, side: p.tag })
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
    gs.projectiles.push({ id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.dynamite.speed, spin: 0, side: p.tag, kind: 'dynamite', fuse: CFG.dynamite.fuse })
    gs.events.push(blue(p.tag, 'throw'))
}
function throwRock(gs, p) {
    gs.projectiles.push({
        id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.rock.speed, spin: 0, side: p.tag,
        heavy: true, kind: 'rock', law: 'roll', mode: 'throw', dmg: CFG.rock.dmg,
        multi: false, hits: [], traveled: 0, z: 0, vz: 0, hops: 0, hopsMax: 0,
    })
    gs.events.push(blue(p.tag, 'prop_heave'))
}
function throwCarton(gs, p) {
    gs.projectiles.push({
        id: gs.nextId++, x: p.x + p.face * 10, y: p.y, vx: p.face * CFG.carton.speed, spin: 0, side: p.tag,
        heavy: true, kind: 'carton', law: 'bounce', mode: 'throw', dmg: CFG.carton.dmg,
        multi: false, hits: [], traveled: 0, z: 12, vz: CFG.carton.vz, hops: 0, hopsMax: CFG.carton.hops,
    })
    gs.events.push(blue(p.tag, 'prop_heave'))
}

// #7775 gap 3: the blast — every man inside the powder's radius goes down.
// The depth law holds (the blast is a lane event: wide in x, tight in y —
// the same law a cast's lane rides). Kills ride hurtEnemy's own law (KO,
// chain, the twins' fury). The stick itself is spent: powder is not steel,
// and the spent powder is nobody's pickup (#7745's casing law, extended).
function dynamiteBlast(gs, pr) {
    for (const e of gs.enemies) {
        if (e.state === 'dying' || e.state === 'down' || e.inv > 0) continue
        if (Math.abs(pr.x - e.x) <= CFG.dynamite.blast && Math.abs(pr.y - e.y) <= CFG.dynamite.blastDepth) {
            hurtEnemy(gs, e, CFG.dynamite.dmg, true, undefined, pr.side, 'dynamite')
        }
    }
    gs.events.push('dynamite_blast')
    gs.fx = { x: clamp(pr.x, 8, STAGE_W - 8), y: pr.y, blast: true }
}

// S3: a Williams lets one fly — flat down its own lane, the arcade's stage-2
// cast. The depth law is the only answer: same lane, it takes the life.
function goonCast(gs, e) {
    gs.projectiles.push({ id: gs.nextId++, x: e.x + e.face * 10, y: e.y, vx: e.face * CFG.goonKnife.speed, spin: 0, side: 'goon' })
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
    gs.projectiles.push({ id: gs.nextId++, x: e.x + e.face * 12, y: e.y, vx: e.face * CFG.roperThrow.speed, spin: 0, side: 'goon', heavy: true, kind: bar.kind })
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
        if (!blocked(gs, x, p.y)) {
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
        z: 0, vz: 0, hops: 0,
    }
    if (crate) { pr.z = mode === 'kick' ? 4 : 14; pr.vz = mode === 'kick' ? CFG.propCrate.kickVz : CFG.propCrate.vz }
    gs.projectiles.push(pr)
    gs.events.push(blue(p.tag, mode === 'kick' ? 'prop_roll' : 'prop_heave'))
}

// A seat takes a hit that costs a life. Arcade lethal stands for BOTH dragons;
// game over only when every pool is empty (S4: the partner carries on).
function playerDies(gs, p) {
    p.lives -= 1
    p.weapon = null
    p.throwKind = null   // #7775 gap 3: the delivery dies with the seat — no lingering kind
    dropProp(gs, p)   // #7775 gap 3: a life spent drops the load where it fell
    // #7775 gap 4: a life spent drops the BODY too — the grip does not outlive
    // the hand that took it (the drop law's own sibling, grapple edition). The
    // freed man reels where he stood; the brief stagger is the arcade's mercy
    // beat, not a punish.
    if (p.holdId != null) {
        const held = gs.enemies.find((e) => e.id === p.holdId)
        if (held && held.state === 'held') { held.state = 'stagger'; held.stateT = CFG.hitstun; held.kb = (Math.sign(held.x - p.x) || -p.face) * 1.2 }
        p.holdId = null; p.knees = 0; p.holdT = 0
    }
    // #2882: damage is the full stop — whoever eats the blow, the shared
    // score board cools its chain (the arcade rewards pressing on untouched).
    gs.chain = 0; gs.chainT = 0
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
    p.grabFrom = null
    gs.livesFx = { tag: p.tag, t: CFG.livesFlash }
    gs.enemies.forEach((e) => { if (e.state === 'grab' && e.tgt === p.tag) { e.state = 'stagger'; e.stateT = CFG.hitstun } })
}

// hit an enemy; returns true if it died
function hurtEnemy(gs, e, dmg, knockdown, onDowned, seat, kind) {
    if (e.inv > 0 || e.state === 'dying' || e.state === 'getup') return false
    if (e.state === 'down' && !onDowned) return false
    e.hp -= dmg
    // #2857 cadence readability: the blue seat's bare jab bites with its own
    // voice — a snap, not a slam — so technique reads apart from power at an
    // ear. Billy's sounds and every knockdown keep the shared hit/hit_hard.
    const jab = seat === 'jimmy' && kind === 'punch' && !knockdown
    gs.events.push(blue(seat, jab ? 'jab' : knockdown ? 'hit_hard' : 'hit'))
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
        return true
    }
    if (knockdown) { e.state = 'down'; e.stateT = 0 }
    else {
        e.state = 'stagger'; e.stateT = CFG.hitstun
        // #2857: the technician's jabs leave a wider wobble on the man they
        // rock — the blue seat's hits read bigger at a glance than the red's.
        e.wob = seat === 'jimmy' ? 7 : 4
    }
    e.flash = 6 // #2874: every landed blow lights the man white — hits SHOW
    return false
}

function fighterAttack(gs, p, kind) {
    if (p.state === 'punch' || p.state === 'kick' || p.state === 'spin' || p.state === 'throw' || p.state === 'whip'
        || p.state === 'bat' || p.state === 'hoist' || p.state === 'heave' || p.state === 'kickprop'
        // #7775 gap 4: the grapple family owns its own states — a press inside
        // a grip, a knee, a throw, an air special or a butt never re-triggers
        // the street's verbs (and never enters the rival's buffer: the specials
        // are not the bare strike Jeff copies — lastStrike stays punch/kick).
        || p.state === 'hold' || p.state === 'knee' || p.state === 'hairthrow'
        || p.state === 'elbow' || p.state === 'spinkick' || p.state === 'headbutt') return
    // #7775 gap 4: the air specials — the jump IS the windup (the arcade's air
    // verbs): air PUNCH is the elbow, air KICK the spinning jump kick. Both
    // reach BEHIND the turn (applyBehindHit's own law) and both drop the man
    // they meet; the spin's landing flips the face (the landing block's flip).
    // The grip outranks the air: a body in hand never leaves the hands for a
    // jump (the jump condition itself refuses the hold).
    if (p.z > 0 && !p.holdId) {
        if (kind === 'punch') { p.state = 'elbow'; p.stateT = 0; p.attackHit = new Set(); gs.events.push(blue(p.tag, 'elbow')); return }
        if (kind === 'kick') { p.state = 'spinkick'; p.stateT = 0; p.spinFlip = true; p.attackHit = new Set(); gs.events.push(blue(p.tag, 'spinkick')); return }
    }
    // #7775 gap 3: the heavy in hand answers the press first — PUNCH heaves it
    // overhead, KICK shoves it from the hands (the foot's own laws). The carry
    // outranks the spin: a load overhead is committed, and the surround heel is
    // an empty-hand trick.
    if (p.hoist) {
        if (kind === 'punch') { p.state = 'heave'; p.stateT = 0; return }
        if (kind === 'kick') { p.state = 'kickprop'; p.stateT = 0; return }
    }
    // the signature spin back-heel: a swing asked for while surrounded —
    // surround counts radially (the heel boots BOTH ways), unlike a aimed swing.
    // #7775 gap 4: a held body is not a surround's mark — the street passes
    // through the grip (applySwing's law, surround edition).
    const grounded = gs.enemies.filter((e) => e.state !== 'dying' && e.state !== 'down' && e.state !== 'held' && e.inv <= 0)
    const near = grounded.filter((e) => Math.abs(e.x - p.x) <= CFG.spin.reach + 6 && Math.abs(e.y - p.y) <= 10)
    if (p.z === 0 && near.length >= 2) {
        p.state = 'spin'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'whoosh'))
        return
    }
    // #7775 gap 3: the hoist — the quiet street's verb. Empty hands, no enemy
    // owning the punch lane, a live prop in the lean-in ring: the punch takes
    // the wood instead of splintering it. The steel law and the fight answer
    // first — a man in the lane, a weapon in hand or the spin's surround all
    // keep the press its own.
    if (kind === 'punch' && p.z === 0 && !p.weapon && !enemyInLane(gs, p, CFG.punch.reach, CFG.punch.depth + 2)) {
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
    if (kind === 'kick' && p.z === 0 && !enemyInLane(gs, p, CFG.kick.reach, CFG.punch.depth + 2)) {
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
    if (kind === 'punch' && p.z === 0 && (p.weapon === 'knife' || p.weapon === 'dynamite' || p.weapon === 'rock' || p.weapon === 'carton')) {
        p.throwKind = p.weapon
        p.weapon = null
        p.state = 'throw'; p.stateT = 0
        return
    }
    // #7775 gap 3: the bat is the melee answer — its own swing, not a throw.
    if (kind === 'punch' && p.z === 0 && p.weapon === 'bat') {
        p.state = 'bat'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'bat'))
        return
    }
    if (kind === 'punch' && p.z === 0 && p.weapon === 'whip') {
        p.state = 'whip'; p.stateT = 0; p.attackHit = new Set()
        gs.events.push(blue(p.tag, 'whip'))
        return
    }
    // #7775: the rival's buffer — the bare strike (GROUNDED; the air specials
    // returned above and never enter it) is the read Jeff copies. The prop
    // verbs, the spin and the steel returned above and never enter it; the
    // buffer is one strike deep.
    gs.lastStrike = { seat: p.tag, kind, t: gs.tick }
    p.state = kind
    p.stateT = 0
    p.attackHit = new Set()
    gs.events.push(blue(p.tag, 'whoosh'))
}

function reachFor(p, kind) {
    if (kind === 'whip') return CFG.whip.reach
    if (kind === 'bat') return CFG.bat.reach   // #7775 gap 3: the table's swing owns its own arc
    const stick = p.weapon === 'stick'
    if (kind === 'punch') return stick ? CFG.stickPunchReach : CFG.punch.reach
    return stick ? CFG.stickKickReach : CFG.kick.reach
}

function applySwing(gs, p) {
    const cfg = CFG[p.state]
    if (!cfg) return
    if (p.stateT < cfg.startup || p.stateT >= cfg.startup + cfg.active) return
    const reach = reachFor(p, p.state)
    const stick = p.weapon === 'stick'
    const dmg = stick ? CFG.stickDmg : p.state === 'whip' ? CFG.whip.dmg : cfg.dmg
    const down = p.state === 'kick' || stick || p.state === 'whip' || p.state === 'bat'
    const tol = p.state === 'whip' ? CFG.whip.depth : p.state === 'bat' ? CFG.bat.depth : CFG.punch.depth + 2
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id)) continue
        if (e.state === 'dying') continue
        if (e.state === 'down') continue   // standing swings do not stomp
        if (e.state === 'held') continue   // #7775 gap 4: a body in somebody's hands is not a swing's mark — the street passes through the grip
        const dx = (e.x - p.x) * p.face
        if (dx > -6 && dx <= reach && Math.abs(e.y - p.y) <= tol) {
            p.attackHit.add(e.id)
            // #7775 gap 4: the uppercut — the third rapid bare punch on a man
            // still rocking from the first two rises as the arcade's finisher
            // (3 dmg, knockdown), and the chain resets on the rise. Any other
            // blow (a kick, the spin, the steel) spends the chain; the window's
            // own clock cools it in updateEnemy. The chain is per-man sim
            // truth: it rides stateHash.
            const chained = p.state === 'punch' && !stick && (e.punchHits || 0) >= 2 && (e.punchChainT || 0) > 0
            if (chained) {
                e.punchHits = 0; e.punchChainT = 0
                hurtEnemy(gs, e, CFG.grapple.uppercutDmg, true, undefined, p.tag, 'uppercut')
                gs.events.push(blue(p.tag, 'uppercut'))
            } else {
                hurtEnemy(gs, e, dmg, down, undefined, p.tag, p.state)
                if (p.state === 'punch' && !stick) { e.punchHits = (e.punchHits || 0) + 1; e.punchChainT = CFG.grapple.chainWindow }
                else if (p.state !== 'punch') { e.punchHits = 0; e.punchChainT = 0 }
            }
            if (p.state === 'whip') p.lash = CFG.whipFlash   // #2819: crack on the bite tick
        }
    }
    // barrels take the blows too — that is how the steel comes out
    for (const bar of gs.barrels) {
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

function applySpin(gs, p) {
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down') continue
        if (e.state === 'held') continue   // #7775 gap 4: the grip owns the body — the heel passes through it
        const dx = Math.abs(e.x - p.x)
        if (dx <= CFG.spin.reach && Math.abs(e.y - p.y) <= 10) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, CFG.spin.dmg, true, undefined, p.tag, 'spin')
        }
    }
    for (const bar of gs.barrels) {
        const key = 'b' + bar.id
        if (p.attackHit.has(key)) continue
        if (Math.abs(bar.x - p.x) <= CFG.spin.reach && Math.abs(bar.y - p.y) <= 10) {
            p.attackHit.add(key)
            hurtBarrel(gs, bar)
        }
    }
}

function applyStomp(gs, p) {
    if (p.z > 0) return
    for (const e of gs.enemies) {
        if (e.state !== 'down' || p.attackHit.has(e.id)) continue
        if (Math.abs(e.x - p.x) <= reachFor(p, 'kick') && Math.abs(e.y - p.y) <= 9) {
            p.attackHit.add(e.id)
            e.inv = 0
            hurtEnemy(gs, e, 1, false, true, p.tag, 'stomp')
            if (e.hp > 0) { e.state = 'down'; e.stateT = Math.floor(CFG.downTime / 2) }
            gs.events.push('stomp')
        }
    }
}

// #7775 gap 4: the air specials' own reach law — the elbow and the spinning
// jump kick both strike BEHIND the turn: the body passed the mark, the limb
// answers the street it came from (dx = (e.x - p.x) * p.face in [-reach, -3]).
// Depth 8, one mark per special (attackHit), and both drop the man they meet
// (the knock table's own weights). The held body is not a mark — the street
// passes through the grip (applySwing's law, air edition).
function applyBehindHit(gs, p, kind, reach, dmg) {
    for (const e of gs.enemies) {
        if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down' || e.state === 'held') continue
        const dx = (e.x - p.x) * p.face
        if (dx >= -reach && dx <= -3 && Math.abs(e.y - p.y) <= 8) {
            p.attackHit.add(e.id)
            hurtEnemy(gs, e, dmg, true, undefined, p.tag, kind)
        }
    }
}

export function updateFighter(gs, p, pad) {
    // #2819: a bitten whip keeps its crack-flash a beat past the bite tick
    if (p.lash > 0) p.lash -= 1
    // #7775 gap 4: the double-tap edges — captured before ANY early return so
    // the tap memory never rots in a state the machine skips (dying, out,
    // knock). A rising edge is a fresh press of that direction this tick; the
    // memory itself (lastTapT/Dir) is juice-adjacent input state and never
    // rides stateHash (the presses/pressCooldown precedent).
    const tapLEdge = !!pad.left && !p.prevLeft
    const tapREdge = !!pad.right && !p.prevRight
    p.prevLeft = !!pad.left
    p.prevRight = !!pad.right
    if (p.out) { if (p.state === 'dying') p.stateT += 1; return }
    if (p.state === 'dying') { p.stateT += 1; return }
    // #2874 knockdown beat: flat on the boards, off the input stream, until
    // the beat ends — then the old spawn rule remounts the seat.
    if (p.knock > 0) {
        p.knock -= 1
        if (p.knock === 0) {
            p.state = 'idle'; p.stateT = 0
            p.x = clamp(gs.camX + (p.tag === 'billy' ? 30 : 44), 8, STAGE_W - 8)
            let nudge = 0
            while (blocked(gs, p.x, p.y) && nudge++ < 60) p.x = clamp(p.x + 8, 8, STAGE_W - 8)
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
    const px0 = p.x, py0 = p.y
    if (p.inv > 0) p.inv -= 1
    if (p.pressCooldown > 0) p.pressCooldown -= 1

    // #7775 gap 4: the grip reconciliation — the hold family's safety net. If
    // the grip broke outside its own branches (a state the machine left while
    // a body was still in hand), the held man comes loose on his own: the
    // street passes through the grip again. playerDies covers the lethal hit;
    // this catches every other path.
    if (p.holdId != null && p.state !== 'hold' && p.state !== 'knee' && p.state !== 'hairthrow') {
        const held = heldEnemy(gs, p)
        if (held && held.state === 'held') {
            held.state = 'walk'; held.stateT = 0; held.inv = 16; held.attackCooldown = 30
            held.kb = (Math.sign(held.x - p.x) || -p.face) * 1.2
        }
        p.holdId = null; p.knees = 0; p.holdT = 0
    }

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
            playerDies(gs, p)
        }
        return
    }

    // attack state machines
    if (p.state === 'punch' || p.state === 'kick' || p.state === 'whip' || p.state === 'bat') {
        p.stateT += 1
        const cfg = CFG[p.state]
        applySwing(gs, p)
        if (p.state !== 'whip' && p.state !== 'bat') applyStomp(gs, p)
        if (p.stateT >= cfg.startup + cfg.active + cfg.recover) { p.state = p.z > 0 ? 'jump' : 'idle'; p.stateT = 0 }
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
    } else if (p.state === 'hold') {
        // #7775 gap 4: the grip — the body rides ahead of the turn, facing the
        // dragon (the arcade's hold pose). PUNCH is the hair-throw, KICK the
        // knee; the grip's own clock (holdTimeout) is its patience. The presses
        // answer only after the grab's beat (pressCooldown) — the arcade's own
        // pause before a held button speaks.
        p.stateT += 1
        p.holdT += 1
        const held = heldEnemy(gs, p)
        if (!held || held.state !== 'held') { p.state = 'idle'; p.stateT = 0; p.holdId = null; p.knees = 0; p.holdT = 0 }
        else {
            held.x = clamp(p.x + p.face * CFG.grapple.holdOff, 8, STAGE_W - 8)
            held.y = p.y
            held.face = -p.face
            held.kb = 0
            if (p.holdT >= CFG.grapple.holdTimeout) {
                // the grip idles out — the body slips free with a shove (the
                // arcade's own patience: a hold that goes nowhere ends)
                held.state = 'walk'; held.stateT = 0; held.inv = 16; held.attackCooldown = 30
                held.kb = (Math.sign(held.x - p.x) || -p.face) * 1.2
                p.holdId = null; p.knees = 0; p.holdT = 0
                p.state = 'idle'; p.stateT = 0; p.pressCooldown = 8
                gs.events.push(blue(p.tag, 'escape'))
            } else if (p.pressCooldown <= 0 && (pad.b || pad.punch)) {
                if (pad.b) {
                    p.knees += 1
                    p.state = 'knee'; p.stateT = 0; p.pressCooldown = 8
                    gs.events.push(blue(p.tag, 'knee'))
                } else {
                    p.state = 'hairthrow'; p.stateT = 0; p.attackHit = new Set(); p.pressCooldown = 8
                    gs.events.push(blue(p.tag, 'hairthrow'))
                }
            }
        }
    } else if (p.state === 'knee') {
        // the knee lands on the delivery beat; the body STAYS in the hands
        // (K.knee = 0 — the knee rocks without shoving) unless it dies. Three
        // knees and the body collapses — the arcade's forced release.
        p.stateT += 1
        const held = heldEnemy(gs, p)
        if (p.stateT === CFG.grapple.kneeHit && held && held.state === 'held') {
            hurtEnemy(gs, held, CFG.grapple.kneeDmg, false, undefined, p.tag, 'knee')
            if (held.hp > 0) { if (held.state !== 'held') { held.state = 'held'; held.stateT = 0 } }
            else { p.holdId = null; p.knees = 0; p.holdT = 0; p.state = 'idle'; p.stateT = 0 }
        }
        if (p.state === 'knee' && p.stateT >= CFG.grapple.kneeTotal) {
            if (p.knees >= CFG.grapple.kneeMax && held && held.state === 'held') {
                held.state = 'down'; held.stateT = 0
                held.kb = (Math.sign(held.x - p.x) || p.face) * CFG.knock.kick / (CFG.knock.mass[held.kind] || 1)
                gs.events.push(blue(p.tag, 'hit_hard'))
                p.holdId = null; p.knees = 0; p.holdT = 0
                p.state = 'idle'
            } else {
                p.state = held && held.state === 'held' ? 'hold' : 'idle'
            }
            p.stateT = 0
        }
    } else if (p.state === 'hairthrow') {
        // the hair-throw — the release on the delivery beat (3 dmg, the
        // heaviest bare travel in the game), and the thrower TURNS (the
        // arcade's own read: the dragon faces the street the man went).
        p.stateT += 1
        if (p.stateT === CFG.grapple.throwRelease) {
            const held = heldEnemy(gs, p)
            if (held && held.state === 'held') hurtEnemy(gs, held, CFG.grapple.throwDmg, true, undefined, p.tag, 'hairthrow')
            p.face = -p.face
            p.holdId = null; p.knees = 0; p.holdT = 0
            gs.events.push(blue(p.tag, 'release'))
        }
        if (p.stateT >= CFG.grapple.throwTotal) { p.state = 'idle'; p.stateT = 0 }
    } else if (p.state === 'elbow' || p.state === 'spinkick') {
        // the air specials — the limb answers the street BEHIND the turn
        // (applyBehindHit's law) on the delivery beat; the spin's landing
        // flips the face (the landing block's spinFlip). A grounded special
        // (the landing came early) still runs its recover — no jump-cancel.
        p.stateT += 1
        if (p.stateT === (p.state === 'elbow' ? CFG.grapple.elbowHit : CFG.grapple.spinkickHit)) {
            applyBehindHit(gs, p, p.state, p.state === 'elbow' ? CFG.grapple.elbowReach : CFG.grapple.spinkickReach,
                p.state === 'elbow' ? CFG.grapple.elbowDmg : CFG.grapple.spinkickDmg)
        }
        if (p.stateT >= (p.state === 'elbow' ? CFG.grapple.elbowTotal : CFG.grapple.spinkickTotal)) { p.state = p.z > 0 ? 'jump' : 'idle'; p.stateT = 0 }
    } else if (p.state === 'headbutt') {
        // the head-butt — short reach, FORWARD only, knockdown on the meet;
        // the miss's own punish is the long recover (headbuttTotal).
        p.stateT += 1
        if (p.stateT === CFG.grapple.headbuttHit) {
            for (const e of gs.enemies) {
                if (p.attackHit.has(e.id) || e.state === 'dying' || e.state === 'down' || e.state === 'held') continue
                const dx = (e.x - p.x) * p.face
                if (dx >= 1 && dx <= CFG.grapple.headbuttReach && Math.abs(e.y - p.y) <= 8) {
                    p.attackHit.add(e.id)
                    hurtEnemy(gs, e, CFG.grapple.headbuttDmg, true, undefined, p.tag, 'headbutt')
                }
            }
        }
        if (p.stateT >= CFG.grapple.headbuttTotal) { p.state = 'idle'; p.stateT = 0 }
    }

    // new attack inputs
    if (pad.b) fighterAttack(gs, p, 'kick')
    else if (pad.punch) fighterAttack(gs, p, 'punch')

    // jump: the A verb (Space / pad.a). ArrowUp/Down are the DEPTH axis —
    // in a belt-scroller the stick walks the street, the buttons do the tricks.
    // #7775 gap 3: no jump under a load — the carry's own states hold the feet.
    // #7775 gap 4: no jump out of the grip (the hold family owns the feet) and
    // no jump-cancel of an air special's recover (a grounded elbow/spinkick
    // still runs its beat).
    if ((pad.a || pad.jump) && p.z === 0 && !p.hoist && p.holdId == null && p.state !== 'punch' && p.state !== 'kick' && p.state !== 'spin' && p.state !== 'throw' && p.state !== 'whip' && p.state !== 'bat'
        && p.state !== 'hold' && p.state !== 'knee' && p.state !== 'hairthrow' && p.state !== 'elbow' && p.state !== 'spinkick' && p.state !== 'headbutt') {
        p.z = 0.001; p.zv = CFG.jumpV
        p.state = 'jump'; p.stateT = 0
        gs.events.push(blue(p.tag, 'jump'))
    }
    if (p.z > 0 || p.zv > 0) {
        p.z += p.zv
        p.zv -= CFG.jumpG
        if (p.z <= 0) {
            p.z = 0; p.zv = 0
            if (p.state === 'jump') { p.state = 'idle'; p.stateT = 0 }
            // #7775 gap 4: the spinning jump kick's landing flips the face —
            // consumed here, whatever state the special left the seat in.
            if (p.spinFlip) { p.face = -p.face; p.spinFlip = false }
            gs.events.push(blue(p.tag, 'land'))
        }
    }

    // walking (locked out mid-swing on the ground; air keeps drift).
    // Barrels are solid to grounded bodies — walk round them, hop over them.
    let moving = false
    const canWalk = p.z > 0 || p.state === 'idle' || p.state === 'walk' || p.state === 'carry' // #7775 gap 3: the carry walks the lane
    const solid = p.z <= 8
    if (canWalk) {
        if (pad.left) { p.face = -1; if (!(solid && blocked(gs, p.x - CFG.walkSpeed, p.y))) { p.x -= CFG.walkSpeed; moving = true } }
        if (pad.right) { p.face = 1; if (!(solid && blocked(gs, p.x + CFG.walkSpeed, p.y))) { p.x += CFG.walkSpeed; moving = true } }
        if (pad.up && p.z === 0 && !(blocked(gs, p.x, p.y - CFG.deepSpeed))) { p.y -= CFG.deepSpeed; moving = true }
        if (pad.down && p.z === 0 && !(blocked(gs, p.x, p.y + CFG.deepSpeed))) { p.y += CFG.deepSpeed; moving = true }
    }
    p.x = clamp(p.x, 8, STAGE_W - 8)
    p.y = clamp(p.y, DEEP_TOP, DEEP_BOT)
    if (p.z <= 8) stuckFree(gs, p)
    if (p.z === 0) p.state = moving ? 'walk' : (p.state === 'walk' ? 'idle' : p.state)
    if (moving || p.state !== 'idle') p.anim += 1

    // #7775 gap 4: the walk-in grab — the arcade has NO grab button: you take
    // the man by walking into him. The grip answers from the walk itself (no
    // press), so the beat before it (pressCooldown) keeps a mash-walk-in from
    // becoming an instant hair-throw, and the target's own i-frames keep an
    // escaped body from being re-taken on the spot.
    if (moving && p.z === 0 && p.holdId == null && !p.hoist && !p.weapon && p.pressCooldown <= 0
        && gs.duelIntro <= 0 && (p.state === 'idle' || p.state === 'walk')) {
        for (const e of gs.enemies) {
            if (!grabbable(e) || e.inv > 0) continue
            if (Math.abs(e.x - p.x) <= CFG.grapple.grabRange && Math.abs(e.y - p.y) <= CFG.grapple.grabDepth) {
                e.state = 'held'; e.stateT = 0; e.face = -p.face; e.kb = 0
                e.attackCooldown = Math.max(e.attackCooldown || 0, 20)
                e.punchHits = 0; e.punchChainT = 0
                p.holdId = e.id; p.knees = 0; p.holdT = 0
                p.state = 'hold'; p.stateT = 0; p.pressCooldown = 8
                gs.events.push(blue(p.tag, 'grab'))
                break
            }
        }
    }

    // #7775 gap 4: the head-butt — double-tap a direction. The tap is recorded
    // only on the feet (idle/walk); the trigger spends the memory (lastTapT /
    // lastTapDir reset) so one double-tap is one butt, and the miss's own
    // punish is the long recover (headbuttTotal). The grip outranks the butt:
    // a walk-in grab on this same tick owns the seat first.
    const tapDir = tapLEdge ? -1 : tapREdge ? 1 : 0
    if (tapDir !== 0 && (p.state === 'idle' || p.state === 'walk')) {
        if (p.lastTapDir === tapDir && gs.tick - p.lastTapT <= CFG.grapple.tapWindow) {
            p.lastTapT = -999; p.lastTapDir = 0
            if (p.z === 0 && p.holdId == null && !p.hoist && !p.weapon && p.pressCooldown <= 0) {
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
        if (Math.abs(q.x - p.x) <= 10 && Math.abs(q.y - p.y) <= 8 && !p.weapon) {
            gs.pickups.splice(i, 1)
            p.weapon = q.kind
            gs.score += 100
            gs.scoreFlash = { v: 100, t: 48 }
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

// #7775 gap 4: the grab law — the arcade's close play has a family it never
// touches. The giants are too heavy to take (and the twins' hands are the
// family's hands); Linda's leather keeps her out of reach. The wounded are
// taken on mercy's clock: Jeff — the rival who fights CLEAN — once his pride
// is spent (hp <= 4), Willy once the magazine runs low (hp <= 6).
// A grabbable man is on his FEET or reelting — walk / enter / stagger / back;
// a man mid-swing, committed to a charge or already spent is nobody's grip.
const GRAB_IMMUNE = new Set(['abobo', 'mibobo', 'zack', 'jack', 'linda'])
export function grabbable(e) {
    if (e.kind === 'jeff') return e.hp <= 4
    if (e.kind === 'willy') return e.hp <= 6
    if (GRAB_IMMUNE.has(e.kind)) return false
    return e.state === 'walk' || e.state === 'enter' || e.state === 'stagger' || e.state === 'back'
}

// #7775 gap 4: the body in hand — the held enemy by id, or null in every other
// truth (the grip's read, the carry's hoist in enemy edition).
const heldEnemy = (gs, p) => (p.holdId == null ? null : gs.enemies.find((e) => e.id === p.holdId) || null)

function nearestEnemy(gs, self) {
    let best = null, bd = 1e9
    for (const e of gs.enemies) {
        // #7775: a downed man is not the mark — the brain that fixates on the
        // corpse kicks it through the window law's blind spot (down is not in
        // swingOk's exclusion list) and locks itself kick-deep while the real
        // threat casts (seed 2: a roper's body 2px off, a williams' knife 140px
        // off, the locked body ate the cast). Position against the standing.
        // #7775 gap 4: a held body is not the mark either — it is already in
        // somebody's hands (the grip's own branch in the brain owns it).
        if (e.state === 'dying' || e.state === 'enter' || e.state === 'down' || e.state === 'held') continue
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
    // Solidity is center-line: a body-radius INFLATES the footprint until the
    // pocket between barrel and street-edge has no open step — bodies re-pin
    // (seeds 7/8/10/19/21/23 all froze this way). Center-line + k-slip keeps
    // the street flowing; a few px of sprite overlap at the rim is the honest
    // arcade abstraction.
    const rad = e.kind === 'abobo' ? 8 : e.kind === 'mibobo' || e.kind === 'zack' || e.kind === 'jack' ? 7 : e.kind === 'roper' ? 6
        : e.kind === 'amon' || e.kind === 'duel' || e.kind === 'chief' || e.kind === 'foreman' ? 5 : 4
    if (e.inv > 0) e.inv -= 1
    e.anim += 1
    if (e.wob > 0) e.wob -= 1   // #2857: the stagger wobble settles as he recovers
    if (e.flash > 0) e.flash -= 1 // #2874: the hit-light fades fast — a flash, not a glow
    if (e.lash > 0) e.lash -= 1   // #2944: the whip's crack-flash decays (juice)
    if (e.fury > 0) e.fury -= 1   // #7775: the survivor's fury cools — the pair's answer has a clock
    if (e.punchChainT > 0) e.punchChainT -= 1   // #7775 gap 4: the uppercut chain's window cools on its own clock
    // #2944: the telegraph exists only while a swing is cooking — a staggered
    // or grounded thug starts its next turn bare again, and the hash says so.
    if (e.atkKind && e.state !== 'windup' && e.state !== 'attack') e.atkKind = null
    // #7775 gap 4: the held body — the grip owns it. No state machine, no
    // face-setting, no slide: the hold branch in updateFighter positions it
    // every tick (the arcade's held pose). kb is zeroed so a stale shove
    // never competes with the grip. The anim/wobble/flash decays above still
    // run — the held man's struggle wobble rides them.
    if (e.state === 'held') { e.kb = 0; return }

    // #2825 item 4: the duel intro — the lieutenant holds his pose at the
    // frame edge while the banner says his name. He marches IN (the arcade
    // entrance), but nothing else until the announce is done.
    if ((e.kind === 'duel' || e.kind === 'chief' || e.kind === 'foreman' || e.kind === 'willy') && gs.duelIntro > 0 && e.state !== 'enter' && e.state !== 'dying') {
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
        if (!blocked(gs, nx, e.y, rad)) e.x = nx
        e.kb *= (e.state === 'down' || e.state === 'dying') ? CFG.knock.downFriction : CFG.knock.friction
        if (Math.abs(e.kb) < CFG.knock.min) e.kb = 0
    }

    switch (e.state) {
    case 'enter': {
        // walk onto the street from the spawn side (#2810 item 5: the walk-in
        // runs deep into the frame — 70 px of visible march, not a edge-fade)
        const tx = e.x < b.x ? gs.camX + 26 : gs.camX + W - 26
        const dx = Math.sign(tx - e.x)
        const sp = def.speed + 0.5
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
            const bar = gs.barrels.reduce((a, q) => (Math.abs(q.x - e.x) < Math.abs(a.x - e.x) ? q : a), gs.barrels[0])
            let dir = e.dodge || (e.y >= bar.y ? CFG.deepSpeed : -CFG.deepSpeed)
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

        // Abobo's shoulder charge (#2810 item 3): from mid-distance the giant
        // telegraphs two beats of run-up, then body-checks the lane. Telegraph
        // first, depth still decides (a lane over, it whooses past).
        // #7775: the family move — the green giant charges the same way; his
        // speed is the only difference the law makes. The twins ride it too —
        // and the volley: a twin holds his run-up while his partner's charge
        // is live (the pair takes turns; never two shoulders at once).
        if ((e.kind === 'abobo' || e.kind === 'mibobo' || isTwin(e.kind)) && adx >= 40 && adx <= 150 && Math.abs(dy) <= 14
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
                const stepX = Math.abs(rx) > 2 ? clamp(rx, -def.speed, def.speed) : 0
                const stepY = Math.abs(ry) > 2 ? clamp(ry, -def.speed * 0.8, def.speed * 0.8) : 0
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
                    const stepX = Math.abs(rx) > 2 ? clamp(rx, -def.speed, def.speed) : 0
                    const stepY = Math.abs(ry) > 2 ? clamp(ry, -def.speed * 0.8, def.speed * 0.8) : 0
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
            && adx < CFG.goonKnife.keep && !(e.kind === 'amon' || e.kind === 'abobo')) {
            const retreat = -Math.sign(dx || 1)
            const nx = e.x + retreat * def.speed * 0.9
            if (nx >= gs.camX + 16 && nx <= gs.camX + W - 16 && !blocked(gs, nx, e.y, rad)) {
                const px = e.x, py = e.y
                const strafe = Math.abs(dy) > 3
                    ? clamp(dy, -def.speed * 0.5, def.speed * 0.5)
                    : (gs.tick % 60 < 30 ? CFG.deepSpeed : -CFG.deepSpeed)
                moveEntity(gs, e, retreat * def.speed * 0.9, strafe, rad)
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
        // He fights CLEAN — until the pride runs low (hp <= 4): then the grab
        // law takes him like any other man (grabbable()'s mercy clock), and a
        // held Jeff is out of the mirror game — the grip's own branch owns him.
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
        // #7775 gap 4: a dragon with a body of his own in hand is not free to
        // take — the grip outranks the grip (the player's hold family's law).
        const grabOk = (e.kind === 'amon' || e.kind === 'abobo' || e.kind === 'mibobo' || isTwin(e.kind))
        if (grabOk && b.z === 0 && b.inv <= 0 && b.holdId == null && b.state !== 'grabbed'
            && b.state !== 'dying' && adx <= CFG.grabRange && Math.abs(dy) <= 5 && e.attackCooldown <= 0
            && attackerCount(gs) < attackerCap(gs)) {
            e.state = 'grab'; e.stateT = 0
            b.state = 'grabbed'; b.stateT = 0; b.presses = 0; b.grabFrom = e.id
            gs.events.push('grabbed')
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
        // #7775: the fury — the survivor of a fallen twin walks faster (the
        // pair's answer has legs; the clock is the fury's own).
        const spd = e.fury > 0 ? def.speed + CFG.twinFury.speedAdd : def.speed
        const slot = gs.enemies.filter((o) => o !== e && o.state !== 'dying' && Math.sign(o.x - b.x) === Math.sign(e.x - b.x) && Math.abs(o.x - b.x) < 26).length
        const wantX = b.x - Math.sign(dx || 1) * (def.reach - 4 + slot * 14)
        const stepX = Math.abs(wantX - e.x) > 3 ? clamp(wantX - e.x, -spd, spd) : 0
        const stepY = Math.abs(dy) > 2 ? clamp(dy, -spd * 0.8, spd * 0.8) : 0
        const px = e.x, py = e.y
        moveEntity(gs, e, stepX, stepY, rad)
        if ((stepX !== 0 && e.x === px) || (stepY !== 0 && e.y === py)) depthSlip(gs, e, rad)
        else if (stepX !== 0) e.dodge = 0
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
        if (Math.abs(b.y - e.y) > 2) e.y += clamp(b.y - e.y, -def.speed * 0.6, def.speed * 0.6)
        e.y = clamp(e.y, DEEP_TOP, DEEP_BOT)
        stuckFree(gs, e, rad)
        // #7775: the fury shortens the read — the survivor's run-up is a snap
        // (the telegraph law stretched by anger, not skipped: the dip runs)
        if (e.stateT >= (e.fury > 0 ? CFG.twinFury.wind : 16)) { e.state = 'charge'; e.stateT = 0; gs.events.push('charge') }
        break
    }
    case 'charge': {
        e.stateT += 1
        const dash = e.face * 2.8
        if (blocked(gs, e.x + dash, e.y, rad)) {
            // the shoulder meets wood — Abobo splinters it (#2807 props law)
            const bar = gs.barrels.find((q) => Math.abs(q.x - (e.x + dash)) <= 10 + rad && Math.abs(q.y - e.y) <= 11 + rad)
            if (bar) hurtBarrel(gs, bar)
        } else e.x += dash
        if (e.stateT > 2) {
            const hit = b.z <= 6 && Math.abs(e.x - b.x) <= 16 && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
            if (hit && b.inv <= 0 && b.state !== 'dying' && gs.mode === 'play') {
                playerDies(gs, b)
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
            const stepY = clamp(b.y - e.y, -def.speed * 0.5, def.speed * 0.5)
            if (!blocked(gs, e.x, e.y + stepY, rad)) e.y += stepY
        }
        e.y = clamp(e.y, DEEP_TOP, DEEP_BOT)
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
            gs.projectiles.push({ id: gs.nextId++, x: e.x + e.face * 12, y: e.y, vx: e.face * CFG.willyBullet.speed, spin: 0, side: 'goon', bullet: true })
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
            const extra = (kind === 'stick' && e.hasStick && !e.stickDropped)
                ? b.z <= 8 && Math.abs(e.x - b.x) <= def.reach + 4 + CFG.enemyStick && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
                : kind === 'whip'
                    ? b.z <= 8 && Math.abs(e.x - b.x) <= CFG.whip.reach && Math.abs(e.y - b.y) <= CFG.whip.depth && b.state !== 'grabbed'
                    // #7745: the gun-butt — Willy's close answer carries the
                    // weapon's own length past the fist (the arcade's leader
                    // smacks you with the gun when you crowd him).
                    : e.kind === 'willy'
                        ? b.z <= 8 && Math.abs(e.x - b.x) <= def.reach + 8 && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
                        : false
            const hit = b.z <= 8 && Math.abs(e.x - b.x) <= def.reach + 4 && Math.abs(e.y - b.y) <= 8 && b.state !== 'grabbed'
            if ((hit || extra) && b.inv <= 0 && b.state !== 'dying' && gs.mode === 'play') {
                if (!hit && kind === 'whip') e.lash = CFG.whipFlash   // the crack lands WITH the bite
                playerDies(gs, b)
            }
        }
        if (e.stateT >= 14) { e.state = 'back'; e.stateT = 0; e.attackCooldown = 50 + Math.floor(rng(gs) * 50) }
        break
    }
    case 'back': {
        e.stateT += 1
        moveEntity(gs, e, -e.face * def.speed * 0.7, 0, rad)
        if (e.stateT >= 24) { e.state = 'walk'; e.stateT = 0 }
        break
    }
    case 'grab': {
        // holding Billy; the escape/timeout is resolved in updateBilly
        e.face = Math.sign(b.x - e.x) || e.face
        const drag = clamp(b.x - e.face * 10 - e.x, -1, 1)
        if (!blocked(gs, e.x + drag, e.y, rad)) e.x += drag
        break
    }
    case 'stagger': {
        e.stateT -= 1
        // #2935: the reel is the impulse (kb above), no longer a uniform
        // shuffle — a jab rocks, a kick drives, by weight.
        if (e.stateT <= 0) { e.state = 'walk'; e.stateT = 0 }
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
    e.y = clamp(e.y, DEEP_TOP, DEEP_BOT)
    if (e.state !== 'dying' && e.state !== 'down' && e.state !== 'getup') stuckFree(gs, e, rad)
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
    // S4 second wind: when the road opens a fresh stage, a drained seat
    // returns with one life — the dragons enter the next street together.
    // #2833: the return stamps `backAt` so the cabinet can blink the seat
    // home — a revived bank should read at a glance, not whisper.
    for (const p of fighters(gs)) {
        if (p.out) p.backAt = gs.tick
        p.out = false
        p.lives = Math.max(p.lives, 1)
        p.state = 'idle'; p.stateT = 0; p.z = 0; p.zv = 0
        p.knock = 0 // #2874: the second wind walks on immediately — no stale beat
        p.inv = CFG.respawnIFrames
        p.grabFrom = null
        p.x = p.tag === 'billy' ? 40 : 24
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
    gs.scoreFlash = null; gs.livesFx = null; gs.fx = null; gs.gripFx = null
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
    gs.stage = 1
    gs.marian = null
    gs.rescueT = 0
    gs.chain = 0; gs.chainT = 0   // #2882: the run carries the score, not the chain
    clearField(gs)
    gs.barrels = makeBarrels(1)
    gs.bannerKind = null
}

export function rescueReady(gs) {
    return gs.stage === 4 && gs.mode === 'play' && !!gs.marian && !gs.marian.freed &&
        gs.waveIdx >= WAVES_S3.length && gs.enemies.length === 0
}

export function step(gs, pad = {}, pad2 = {}) {
    gs.tick += 1
    if (gs.mode === 'play' && gs.banner > 0) gs.banner -= 1
    if (gs.duelIntro > 0) gs.duelIntro -= 1
    if (gs.scoreFlash && --gs.scoreFlash.t <= 0) gs.scoreFlash = null
    if (gs.livesFx && --gs.livesFx.t <= 0) gs.livesFx = null // #2874
    if (gs.tipT > 0 && !gs.intro && gs.mode === 'play') gs.tipT -= 1 // #2874
    if (gs.chainT > 0 && --gs.chainT <= 0) gs.chain = 0   // #2882: the window lapses, the chain cools

    // #2891: the movie owns the street — waves, physics and the collision laws
    // stay behind this gate until the curtain lifts (or a hand skips it).
    if (gs.intro) return stepIntro(gs, pad, pad2)

    if (gs.mode === 'clear') {
        gs.banner -= 1
        if (gs.banner <= 0) {
            if (gs.stage === 1) enterStage2(gs)          // the road runs on: the building site
            else if (gs.stage === 2) enterStage3(gs)     // the site clears: the factory floor
            else if (gs.stage === 3) enterStage4(gs)     // the factory clears: the hideout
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

    updateFighter(gs, gs.billy, pad)
    // #3005 the walked-away friend law (Jon's #2908/#2930): the blue seat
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
    // S4: the blue seat runs on its own honest-percept brain until a human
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
            // #2825 item 4: the boss wave announces itself — WILLIAMS rides the
            // banner while he holds his pose at the frame edge, then the duel.
            // #7354: the champion announces himself the same way on the street.
            if (s.kind === 'duel' || s.kind === 'chief' || s.kind === 'foreman' || s.kind === 'vance' || s.kind === 'willy') { gs.duelIntro = 90; gs.events.push('duel') }
        })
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
                    if (p.inv <= 0 && p.z <= 6 && Math.abs(pr.x - p.x) <= 10 && Math.abs(pr.y - p.y) <= 7) {
                        playerDies(gs, p)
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
                gs.events.push('clear')
            }
            // stage 4: the duel is won — the ropes are next (see rescue below)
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
    // #7775 gap 4: the brain's answer to a live grip — the hair-throw (the
    // shortest exposure: the body leaves the hands on the delivery beat). The
    // walk-in grab itself needs no pad answer (updateFighter owns it), so this
    // branch only fires once the grip is already live.
    if (b.holdId != null && b.state === 'hold') { pad.punch = true; return pad }
    // S4: the duel is won and the ropes are waiting — walk to Marian and cut
    if (gs.stage === 4 && rescueReady(gs)) {
        const m = gs.marian
        // #2833: the ropes are no excuse to walk into steel. The duel's last
        // blades can still be in the air when the field empties (rescueReady
        // means no live goons — a cast knife outruns its thrower), so the
        // cutter answers flying steel before it walks to the post. A cocked
        // blade on the doorstep never gates here: rescueReady already proves
        // every goon is down — guard-holding lives in the waves, where the
        // hang-back law keeps the blue seat circling in beside its brother.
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
        // #2833: on the quiet street the blue dragon falls in beside his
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
            // #7775: the 4px flip still pins the feet ON the lane's edge — one
            // pixel under the line the away direction IS the wall, the flip
            // re-dances every tick, and the charge's depth finds the feet
            // (seeds 1/3: the brain oscillated 135.7/136.6 under DEEP_TOP and
            // Abobo's shoulder landed). The blade branch's answer, same law:
            // when the away direction is the wall the feet cannot slip, so
            // leave the ground — the charge reads z <= 6, the hop IS the dodge,
            // and the slip returns the tick the wall lets go.
            const pinned = (dir > 0 && b.y + 8 >= DEEP_BOT) || (dir < 0 && b.y - 8 <= DEEP_TOP)
            if (pinned) { pad.a = true; return pad }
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
        // #7775 gap 4: the air specials ride these same cadences (jump+punch
        // is the elbow, jump+kick the spinning kick) — a brain mid-dodge-hop
        // that flung a cadence press would buy a 20-22-tick air lock and land
        // beside the next swing (seed 3: a kick fired at the hop's apex, the
        // spin kicked in on the roper's windup). The demo keeps its swings on
        // the feet; the air verbs belong to the hand, not the cadence.
        if (swingOk && b.z === 0) {
            // #2833: the blue seat goes for the showy spin a notch sooner than the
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
                // Billy=power (the 9-beat hammer-kick), Jimmy=technique. The blue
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
    mix(gs.mode === 'play' ? 1 : gs.mode === 'clear' ? 2 : 3)
    mix(gs.camX)
    mix(gs.waveIdx)
    mix(gs.stage)
    mix(gs.marian ? (gs.marian.freed ? 2 : 1) : 0)
    mix(gs.coop ? 1 : 0)
    const mixFighter = (p) => {
        mix(p.x); mix(p.y); mix(p.z); mix(p.lives)
        mix(p.state.length); mix(p.face); mix(p.out ? 1 : 0)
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
        // #7775 gap 4: the grip is the future — the body in hand, the knee
        // count and the grip's own clock differ in what comes next (the hold
        // family's sim truth), and so does the spin's pending face-flip.
        mix(p.holdId || 0)
        mix(p.knees || 0)
        mix(p.holdT || 0)
        mix(p.spinFlip ? 1 : 0)
    }
    mixFighter(gs.billy)
    mix(gs.jimmy ? 1 : 0)
    if (gs.jimmy) mixFighter(gs.jimmy)
    mix(gs.enemies.length)
    for (const e of gs.enemies) {
        mix(e.id); mix(e.x); mix(e.y); mix(e.hp); mix(e.state.length); mix(e.inv)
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
        // #7775 gap 4: the held body and the uppercut chain are sim truth —
        // the man in somebody's hands and the rocking man under a chain differ
        // in future at the same pixel.
        mix(e.state === 'held' ? 1 : 0)
        mix(e.punchHits || 0)
        mix(e.punchChainT || 0)
    }
    // #7775: the rival's buffer is the future — the strike Jeff read, and how
    // long ago, differ in what he answers with (the windup's own law).
    mix(gs.lastStrike ? 1 : 0)
    if (gs.lastStrike) { mix(gs.lastStrike.kind === 'kick' ? 1 : 0); mix(gs.tick - gs.lastStrike.t) }
    return h >>> 0
}
