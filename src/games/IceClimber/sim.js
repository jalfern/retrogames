// ICE CLIMBER CO-OP — the simulation. No DOM, no React, no canvas, no RNG:
// the whole mountain is a pure function of (level, inputs-so-far), which is
// what lets `scripts/icecheck.mjs` import this file in plain Node and prove a
// mountain is boreable, stackable and revivable BEFORE a browser is opened.
//
// The two muscles the issue named are load-bearing by construction:
//
// - THE MUTABLE TILEMAP: the mountain is a solid ICE massif and the shaft is
//   not authored — it is CREATED by punching. A climber may only rise into a
//   cell that is no longer ICE, so every metre of the route is a `dig` event
//   and a tile that used to exist. Silence the dig switch and the solver
//   physically cannot leave the floor.
// - THE SECOND SIMULTANEOUS INPUT PATH: two climbers, two key sets, live in
//   the same tick. Summit 3's carrot shelf sits three cells above the highest
//   single jump (rise 2.1), so the only way up is the SHOULDER rule: one
//   climber stands still while the other lands on their head (feet +1.5) and
//   jumps again (1.5 + 2.1 ≥ 3). Silence shoulder support and the solver
//   loses — the co-op is geometry, not cosmetics.
//
// Geometry: cell units, y-down, row 0 at the top. A climber is feet at (x, y)
// with the head at y - 1.5. ROCK and ICE block sideways; snow PLAT shelves
// block only downward (jump or climb up through them, land on top); ICE also
// blocks upward until it is punched. Climbing is possible only while UP is
// held and the column still holds you: ice above the head (punched on a
// timer) or an ice flank at the shoulder — the same flank check is what ends
// the climb at the summit shelf with no special-casing.
//
// Condors patrol fixed bands (the BoulderDash firefly lesson: fixed, so a
// route can be timed against them and the audit can prove it). A touch downs
// a climber and spends one shared life; the partner must reach the body and
// touch it to revive. Solo, summit 3 is impossible — and the audit proves the
// revive is load-bearing.
//
// Ground beasts (#9465 scout): the original walks every stage with animals on
// the ground row. Same fixed-patrol idiom as the condors, but on the floor:
// a beast is 1.0 tall, so a full jump (rise 2.1) clears it in the open —
// under the massif the jump ceiling is 0.5 and a beast there would be a wall,
// which is why every band lives in the open approach (levels.js).
//
// The hammer (#9556): the original's iconic power-up — a pickup that swings
// itself. Here it pops the ice cell above the bearer's head in one blow (the
// bore law holds: dig off, nothing breaks) and, while carried, its reach
// stuns beasts a half body further than they can ever touch — the floor has
// counterplay beyond dodge. THE ROPE TWIST: a partner within arm's reach
// bores with you — and the stacked pair (the shoulder geometry) clears two
// cells per swing. The bearer who goes down drops it; the mountain returns
// it to its post.
//
// Falling icicles (#12901, the deep-gap bundle's first item): the original
// shakes icicles loose from the ceiling over the climb. This clone's ceiling
// over the climb is the corridor under the massif — row 29's underside — and
// an icicle hangs from it at head height. The law is the bear's, widened: a
// presence tell (the shake, 40 ticks), then a committed fall under the
// mountain's own gravity, then a hit that names its cause. Hang is inert —
// the spike is scenery until the mountain spends it — and the trigger is a
// body BELOW the ceiling line, so the shelf walks and the stack never trip
// one. No RNG anywhere: the same body in the same column always gets the
// same shake, so a route can be timed against it exactly like the condors
// and the beast bands.
//
// The nitpickers (#12901, deep-gap bundle item 2): the original's swooping
// small bird, and the first hazard that owns the AIR over the corridor
// instead of a shelf. The law is the condor's patrol widened into a SINE:
// x rides the same fixed triangle wave over the beast band, y rides one slow
// sine over the corridor — at its high phase it meets the hop arc's apex, at
// its low phase it kisses a standing head. No RNG, no state machine: y is a
// pure function of the tick clock, so a route can be timed against it exactly
// like the condors and the beast bands — and the hop gate's dry-run clones
// the whole world, so every proven hop is already dive-aware. The cry is
// declared by the sim at the apex's commit (the blizzard's own pattern): the
// shell speaks it.

export const W = 15
export const H = 34
export const CELL = 16
export const FIXED_DT = 1 / 60

export const EMPTY = 0
export const ICE = 1
export const ROCK = 2
export const PLAT = 3

export const CFG = {
    g: 0.0055,
    maxFall: 0.25,
    jumpV: 0.152,              // rise = jumpV²/2g ≈ 2.1 cells — under 3, so L3 needs the stack
    walk: 0.062,
    climb: 0.045,
    dive: 0.18,                // #3151 DOWN while climbing: let go and drop fast
    punch: 8,                  // ticks of held UP per punched ice cell
    h: 1.5,
    hw: 0.3,
    lives: 3,
    invuln: 90,
    // Engine switches — play never touches these; `icecheck --mutate` silences
    // exactly one at a time and the matching honest check MUST go red.
    dig: true,                 // punching removes ice (the mutable tilemap)
    down: true,                // #3151 the DOWN verb: dive, shelf drop-through, crouch
    shoulder: true,            // the partner's head is ground (the co-op)
    revive: true,              // touch revives a downed climber
    reviveKick: true,          // #9983 the get-up kick: a body revived in the band is set down outside the reach
    kickSpeed: 0.09,           // the stagger — faster than the 0.062 walk, slower than the 0.11 sweep
    downRespawn: true,         // the mountain gives them back: a body nobody reaches gets up at the floor
    downRespawnTicks: 300,     // ticks of stillness before the body gets up (5 s)
    beast: true,               // #9465 ground beasts down a climber on touch
    charge: true,              // #9962 the bear's sweep — committed only with grounded prey INSIDE the reach
    bearTell: 24,              // the crouch before the sweep: the player's 0.4 s read
    bearCharge: 40,            // ticks of sweep; the fence caps it, so a waiting body is never reached
    bearCool: 150,             // ticks of calm after a sweep before the next commit
    bearSpd: 0.11,             // sweep speed — the march is 0.025, so the sweep reads as a sweep
    shove: true,               // #12901 the bear's sweep CARRIES: displacement, not death
    shoveTicks: 24,            // ticks of carried stagger — input dead until set down
    shoveDist: 1.8,            // cells the carry throws the body (the band is 1.1 wide)
    icicle: true,              // #12901 the ceiling answers: falling icicles over the corridor
    icicleShake: 40,           // ticks of shake before the release — the player's 0.66 s read
    icicleTrig: 0.6,           // half-width of the trigger column under a hanging icicle
    icicleHit: 0.55,           // half-width of the FALLING icicle's hit column (the condor's own)
    icicleLen: 0.6,            // the spike's length in cells — hangs at head height in the 2-cell corridor
    nitpickers: true,          // #12901 the swooping nitpickers: the corridor's sine-swoop hazard
    slabs: true,               // #12901 item 4: the moving ice — slides and lifts are the floor's variety
    slabHold: 90,              // ticks a slab waits at each fence (1.5 s — the lift's boarding window)
    hammer: true,              // #9556 the hammer power-up
    steal: true,               // #9940 the thief condor: the carrot is CARGO until its dive resolves
    cornLife: true,            // #7294 scout r3: the original's corn buys a climber back (lives carry)
    stealWindow: 180,          // ticks the dive takes to land (3 s from the grab)
    stealImpact: 60,           // …it lands when the countdown reaches this (2 s of warning)
    stealHit: 0.45,            // half-width of the committed impact column
    shaftPen: true,            // #9993 the penetration law: a flank wall blocks only a move that deepens the hug overlap
    shaftFall: true,           // #9993 the shaft law: a fall down a bored column lands on its bottom, not the flank wall's face
    time: true,                // #9940 the stage clock — idle is not a strategy
    stageTime: 4500,           // ticks per mountain (75 s; the solve runs ~2.6x under it)
    blizzardAt: 900,           // ticks left when the summit blizzard starts howling (15 s)
    hammerTime: 600,           // ticks the carried hammer lasts (10 s)
    hammerSwing: 18,           // ticks between auto-swings
    hammerStun: 300,           // ticks a stunned beast sleeps (5 s)
    moveLeft: true, moveRight: true,
}

// #12901 item 5 — the bonus stage's own laws: the original's vegetable field
// between the peaks. A flat snowfield with two holes, the peak's vegetable
// scattered for the taking, and a condor whose claw pays 10x to a body in
// motion that reaches it. The round runs its own 2400-tick clock (40 s); the
// mountain's clock is frozen for it — the branch in step() runs BEFORE the
// stage clock, so timeLeft never ticks down in the field.
export const BONUS = {
    time: 2400,               // ticks of round (40 s — the original's bonus clock)
    warnAt: 600,              // the last 10 s announce themselves
    clawY: 28.7,              // the claw tip's altitude. The solo jump apex (head
                              // ≈28.4) and the stack rider's hop off the partner's
                              // head (≈28.85 on the jump tick) are both in band;
                              // a body planted on the snow (head 30.5) never is.
    clawBandY: 0.5,
    clawBandX: 0.6,
    condorY: 27.6,            // the body rides 1.1 above the claw tip
    condorSpd: 0.055,         // slower than the walk (0.062) — a tracking body can keep under it
    flipEvery: 96,            // the fixed flip clock (1.6 s); an edge turn resets it
    holes: [[4, 5], [9, 10]], // two-column gaps — never at the spawn columns
    // the scatter: three zones between the holes, the peak's own kind. The
    // trailhead (columns 2/3, spawn x 2.35/2.9) keeps its own clearance — no
    // vegetable sits in a spawn grab band, or the round would pay out on tick 1.
    vegX: [0, 1, 6, 7, 12, 13],
    points: { CARROT: 300, CORN: 500, EGGPLANT: 600 },
    clawMult: 10,             // the claw pays 10x the vegetable — and ends the round
}

const idx = (x, y) => y * W + x

// A ground beast: 1.0 tall (a full jump's rise of 2.1 clears it), patrol box
// in cell units, feet on whatever row it spawned on. Same fixed-triangle-wave
// idiom as the condors — deterministic, so a route can be timed and audited.
export const BEAST_H = 1.0
export const BEAST_HW = 0.45

// Two species on the floor (#9962 scout round 2): the topi marches the band as
// before; the BEAR patrols the same fence and then SWEEPS — the original's
// charging animal. The sweep commits only while a GROUNDED climber stands
// INSIDE the band's reach: a proven hop passes over it in air, a stun-walk
// passes a sleeping bear, the hop gate's waiting body holds outside the fence
// — so the sweep is the bear's and the planner's proof stays its own.
// The bear keeps its height (1.35) and its sweep; its reach joins the topi's
// (#12825: hw 0.45, reach 0.75) so ONE quiet window — min fence 3.7 minus
// 0.75 — hosts the side-by-side trailhead pair on every mountain. The sweep
// (0.11) still reads against the 0.025 march it did against the 0.035.
export const BEAST_KINDS = {
    topi: { h: 1.0, hw: 0.45 },
    bear: { h: 1.35, hw: 0.45 },
}

// The one place a beast is born: level data in, live entity out, feet default
// to the floor row (H-2 — the same row the climbers spawn on). Both makeGame
// and the planner's nextMountain call this, so a mountain change can never
// leave a stale beast behind.
export const mkBeasts = (level) =>
    (level.beasts || []).map((e, i) => {
        const k = BEAST_KINDS[e.kind || 'topi']
        return { id: i, kind: e.kind || 'topi', ...e, h: k.h, hw: k.hw, y: e.y ?? H - 2, dir: e.dir || 1, stun: 0, tell: 0, charge: 0, cool: 0, faceX: 0 }
    })

// Falling icicles (#12901): level data in, live entity out — the same shape
// as mkBeasts, so makeGame and the planner's nextMountain can never leave a
// stale spike behind. The default hang point is the corridor ceiling: the
// massif's underside (row 29), y = 30 — a level may hang one elsewhere with
// an explicit `y`. States: hang (inert) → shake (the tell, t counting down)
// → fall (y, vy under CFG.g) → gone (broken on a body or the floor).
export const ICICLE_CEIL_Y = 30

export const mkIcicles = (level) =>
    (level.icicles || []).map((e, i) => ({
        id: i, col: e.col, x: e.col + 0.5, y: e.y ?? ICICLE_CEIL_Y,
        state: 'hang', t: 0, vy: 0,
    }))

// The swooper's birth (#12901): level data in, live entity out. The defaults
// ARE the design, measured against the world's own geometry: baseY 30.2 with
// amp 1.7 puts the dip's low end at 31.9 — inside a standing body's span
// (feet 32, head 30.5) — and the sine's high end at 28.5, inside the hop
// arc's apex span. Period 320 (5⅓ s) against the x sweep's ~136-tick round
// trip means every pass over the band crosses at a different height: the
// dive is a clock to read, never a coin flip. Both makeGame and the
// planner's nextMountain call this, so a mountain change can never leave a
// stale swooper behind.
export const NITPICKER_HW = 0.3
export const mkNitpickers = (level) =>
    (level.nitpickers || []).map((b, i) => ({
        id: i, ...b, dir: b.dir || 1, hw: NITPICKER_HW, t: 0,
        baseY: b.baseY ?? 30.2, amp: b.amp ?? 1.7, period: b.period ?? 320, phase: b.phase ?? 0,
        y: (b.baseY ?? 30.2) + (b.amp ?? 1.7) * Math.sin(b.phase ?? 0),
    }))

// The moving ice (#12901 item 4): level data in, live entity out — the floor's
// variety, the same factory contract as the bands above. A slab is PLAT-law
// stage fabric: up-throughable, landable from above, never blocking sideways.
// 'slide' rides the triangle wave along x (the condor's own idiom); 'lift'
// rides it along y. holdTicks is the pause at each fence — a lift waits at the
// bottom long enough to be jumped onto and waits at the top long enough to be
// stepped off onto. y is the slab's TOP surface (the feet's landing row); the
// band is SLAB_H thick. Both makeGame and the planner's nextMountain call
// this, so a mountain change can never leave a stale slab behind.
export const SLAB_H = 0.25
export const mkSlabs = (level) =>
    (level.slabs || []).map((e, i) => {
        const lift = e.kind === 'lift'
        return {
            id: i, kind: e.kind || 'slide',
            x: lift ? e.x : e.min,          // a slide starts at its west fence…
            y: lift ? e.max : e.y,          // …a lift starts at its bottom fence
            min: e.min, max: e.max,
            spd: e.spd ?? 0.025, hw: e.hw ?? 1.0,
            dir: lift ? -1 : 1,             // a lift's first move after the hold is UP (y shrinks)
            hold: e.holdTicks ?? CFG.slabHold, holdTicks: e.holdTicks ?? CFG.slabHold,
            dx: 0, dy: 0,                   // this tick's displacement — the carry reads it
        }
    })

export function cellAt(g, cx, cy) {
    if (cx < 0 || cx >= W || cy < 0 || cy >= H) return ROCK   // world edges are rock
    return g.grid[idx(cx, cy)]
}

const blocksX = (t) => t === ROCK || t === ICE
const ceilBlock = (t) => t === ROCK || t === ICE

export const hash = (s) => {
    let h = 0x811c9dc5
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
    return (h >>> 0).toString(16)
}

// Every observable the planner and the driver may depend on. Two identical
// input scripts MUST hash identical; one flipped input tick MUST NOT.
export function stateHash(g) {
    let s = `${g.tick}|${g.level}|${g.lives}|${g.score}|${g.end}`
    for (const c of g.climbers) s += `|${c.x.toFixed(4)},${c.y.toFixed(4)},${c.vy.toFixed(4)},${c.down ? 1 : 0}${c.climbing ? 'C' : ''}`
    for (const b of g.birds) s += `|b${b.x.toFixed(4)},${b.dir}`
    for (const e of g.beasts) s += `|e${e.x.toFixed(4)},${e.dir},${e.stun},${e.tell},${e.charge}`
    for (const ic of g.icicles || []) s += `|i${ic.col},${ic.y.toFixed(3)},${ic.state},${ic.t}`
    for (const b of g.nitpickers) s += `|n${b.x.toFixed(4)},${b.y.toFixed(4)},${b.dir}`
    for (const sl of g.slabs || []) s += `|S${sl.x.toFixed(4)},${sl.y.toFixed(4)},${sl.dir}`
    s += `|h${g.hammerTaken ? 1 : 0},${g.hammerWho},${g.hammerT},${g.swingT}`
    s += '|' + (g.carrot ? g.carrot.join(',') : '-') + (g.carrotTaken ? '!' : '')
    s += `|v${g.vegTally || 0}`
    s += '|' + (g.steal ? `s${g.steal.who},${g.steal.tx.toFixed(3)},${g.steal.t}` : '-')
    s += `|t${g.timeLeft ?? -1}`
    // #12901 item 5: the field is observable too — a clone that ignored the
    // bonus state would fork the round silently.
    if (g.bonus) {
        const B = g.bonus
        s += `|B${B.t},${B.condor.x.toFixed(3)},${B.condor.dir},${B.condor.flipT},${B.out[0] ? 1 : 0}${B.out[1] ? 1 : 0},${B.corn ? 1 : 0}`
        for (const v of B.veg) s += `|${v.taken ? 1 : 0}`
    } else s += '|B-'
    for (let i = 0; i < g.grid.length; i++) s += String.fromCharCode(48 + g.grid[i])
    return hash(s)
}

export function cloneGame(g) {
    return {
        ...g,
        grid: Uint8Array.from(g.grid),
        climbers: g.climbers.map(c => ({ ...c })),
        birds: g.birds.map(b => ({ ...b })),
        beasts: g.beasts.map(e => ({ ...e })),
        icicles: (g.icicles || []).map(i => ({ ...i })),
        nitpickers: g.nitpickers.map(b => ({ ...b })),
        slabs: (g.slabs || []).map(s => ({ ...s })),
        carrot: g.carrot ? [...g.carrot] : null,
        hammer: g.hammer ? [...g.hammer] : null,
        steal: g.steal ? { ...g.steal } : null,
        // #12901 item 5: the spread copies primitives; the field's mutable
        // body is copied by hand or the clone forks the round.
        bonus: g.bonus ? {
            ...g.bonus,
            condor: { ...g.bonus.condor },
            veg: g.bonus.veg.map(v => ({ ...v })),
            out: [...g.bonus.out],
        } : null,
        bonusPlayed: { ...g.bonusPlayed },
        events: [],
    }
}

// --------------------------------------------------------------- climbing ----
// The shoulder flank: an ICE cell beside the body. It grants upward purchase
// inside the shaft and it is the FIRST thing to vanish at the summit shelf —
// which is exactly what releases the climber onto the snow, no special case.
function shoulderICE(g, c) {
    const mid = Math.floor(c.y - CFG.h * 0.5)
    return cellAt(g, Math.floor(c.x - CFG.hw) - 1, mid) === ICE ||
        cellAt(g, Math.floor(c.x + CFG.hw) + 1, mid) === ICE
}

// The cell the head would move into on the next rise.
function aboveHead(g, c) {
    return cellAt(g, Math.floor(c.x), Math.floor(c.y - CFG.h) - 1)
}

// Grounded + UP grabs the column above: un-bored ICE anywhere, or a bored
// shaft — a deep air gap (≥8 cells) capped by the summit shelf. The depth
// bound is what keeps the carrot shelf of THE STACK from being a free pole:
// the gap under it is two cells, and the stack jump is the only way up.
function canGrab(g, c) {
    if (aboveHead(g, c) === ICE) return true
    const fx = Math.floor(c.x)
    for (let k = 2; k <= 26; k++) {
        const t = cellAt(g, fx, Math.floor(c.y - CFG.h) - k)
        if (t !== EMPTY) return t === ICE || (t === PLAT && k >= 8)
    }
    return false
}

function solidColsBlock(g, c, nx) {
    const x0 = Math.floor(nx - CFG.hw + 0.001), x1 = Math.floor(nx + CFG.hw - 0.001)
    // #9993 the penetration law: a solid column blocks a move only when the
    // move would DEEPEN the body's overlap with it. The shaft hug — a body
    // walked to the bore column's left edge rests with its flank inside the
    // pocket wall — is a tolerated rest state: moving away from that wall is
    // free, moving into it is blocked at the legal edge. The old rule blocked
    // every move that touched an already-overlapped column, and the dir>0
    // clamp (`hit - hw`) then teleported the body LEFT through the whole
    // massif — one solid column per tick — out of the shaft it was climbing.
    for (let cx = x0; cx <= x1; cx++) {
        for (let cy = Math.floor(c.y - CFG.h + 0.001); cy <= Math.floor(c.y - 0.001); cy++) {
            if (!blocksX(cellAt(g, cx, cy))) continue
            if (!CFG.shaftPen) return cx
            const ov0 = Math.min(c.x + CFG.hw, cx + 1) - Math.max(c.x - CFG.hw, cx)
            const ov1 = Math.min(nx + CFG.hw, cx + 1) - Math.max(nx - CFG.hw, cx)
            if (ov1 > ov0 + 1e-9) return cx
        }
    }
    return -1
}

// The hammer's swing (#9556): pops the ice cell above the bearer's head in
// one blow — and THE ROPE TWIST: a partner within arm's reach bores with you,
// so the stacked pair (the shoulder geometry) clears two cells per swing.
// The bore law holds — with dig off the swing breaks nothing. The stun is
// separate: the CARRIED hammer is a shield, any beast entering its arc
// sleeps the moment it arrives (counterplay every tick, not only on swing
// ticks — walking blind into the band between swings must not be a death).
function swingHammer(g, c) {
    let broke = 0
    if (CFG.dig) {
        const bx = Math.floor(c.x), by = Math.floor(c.y - CFG.h) - 1
        if (cellAt(g, bx, by) === ICE) { g.grid[idx(bx, by)] = EMPTY; broke++ }
        const p = g.climbers.find(o => o !== c && !o.down)
        if (p && Math.abs(p.x - c.x) < 1.0 && Math.abs(p.y - c.y) < 2.2) {
            const px = Math.floor(p.x), py = Math.floor(p.y - CFG.h) - 1
            if (cellAt(g, px, py) === ICE) { g.grid[idx(px, py)] = EMPTY; broke++ }
        }
    }
    return broke
}

function newClimber(x, y, id) {
    return { id, x, y, vy: 0, grounded: false, climbing: false, punchT: 0,
        down: false, invuln: 0, onPartner: false, onSlab: -1, jumps: 0, digs: 0, prevJ: false,
        prevD: false, pushT: 0, downT: 0, kickT: 0, kickTo: 0 }
}

// The trailhead hosts TWO bodies side by side (#12825 — the original's
// start): one point reads as one figure, and the first frame of every run
// (and of the attract demo) must show two climbers. The quiet window is the
// hammer post's grab-zone edge (post col 1, zone reaches 2.3) to the beast
// band's reach (min fence 3.7; both species' 0.75 reach ends at 2.95) — each
// body sits 0.05 clear of both laws: P1 west at 2.35, P2 east at 2.9, 0.55
// apart, bodies nearly touching. An idle member of the pair is never touched
// and never auto-grabs the post; the gate's retreat still walks the band's
// dance west of the post exactly as it always did.
export const SPAWN_DX = [-0.15, 0.4]

function goDown(g, c, cause) {
    if (c.down) return
    c.down = true
    c.downT = 0
    c.climbing = false
    c.grounded = false
    c.onPartner = false
    c.onSlab = -1
    c.vy = 0
    g.lives--
    g.events.push({ type: 'down', who: c.id, cause })
    // the bearer who goes down drops the hammer — the mountain returns it to
    // its post, so a mistake costs the power-up, not the mechanic
    if (CFG.hammer && g.hammerWho === c.id) {
        g.hammerT = 0; g.swingT = 0; g.hammerWho = -1
        g.hammerTaken = false
        g.events.push({ type: 'hammerLost', who: c.id })
    }
    if (g.lives <= 0 || !g.climbers.some(o => !o.down)) {
        g.end = 'dead'
        g.events.push({ type: 'over' })
    }
}

// #9983 the get-up kick: the revive law and the band law fought with no exit
// between them — a body revived in the band was re-downed the moment its
// invulnerability expired, next to the awake animal that downed it: down,
// revive, down, revive, while the partner stood by. The mountain answers the
// way it answers the respawn reserve: it gives them ROOM. A body that gets up
// on the floor row, inside the whole reach of an awake beast's fence, is set
// down outside it — a short stagger away from the beast, to the clear ground
// on the same side (west: the spawn line the idle law already proves clear;
// east: past the fence's reach). The reviver keeps full control: walking into
// the band to revive is the co-op gamble, and the hop gate and the hammer are
// its answers. A sleeping beast owes nobody a stagger — the stun is already
// counterplay — and a body up high is untouched: the band is the floor's law.
function applyGetUpKick(g, c) {
    if (c.y < H - 4) return                        // not the floor band — a plain get-up
    for (const e of g.beasts) {
        if (e.stun > 0) continue                   // a sleeping beast owes nobody a stagger
        const reach = CFG.hw + e.hw
        if (c.x <= e.min - reach || c.x >= e.max + reach) continue   // already clear of this fence
        let dir = Math.sign(c.x - e.x)
        if (dir === 0) dir = c.x < (e.min + e.max) / 2 ? -1 : 1     // on top of it: away from the fence's heart
        const to = dir < 0 ? g.spawn.x : e.max + reach + 0.15
        c.kickTo = to
        c.kickT = Math.ceil(Math.abs(to - c.x) / CFG.kickSpeed) + 4
        g.events.push({ type: 'kick', who: c.id, x: c.x, y: c.y, dir })
        return
    }
}

// ------------------------------------------------------------------- a body ----
function stepClimber(g, c, inp, partner) {
    const ev = g.events
    if (c.down) return
    if (c.invuln > 0) c.invuln--

    // ---- horizontal: walks on the ground, drifts along the flank while
    // climbing — that drift is what parks the climber against the far ice
    // wall so the punched column opens straight up onto the shelf ----
    let dir = 0
    if (c.kickT > 0) {
        // #9983 the get-up stagger: the mountain owns the feet until the body
        // is set down outside the reach — input answers again when it lands.
        const toward = Math.sign(c.kickTo - c.x)
        if (toward !== 0) {
            const nx = c.x + toward * CFG.kickSpeed
            const hit = solidColsBlock(g, c, nx)
            if (hit < 0) c.x = nx
            else c.x = toward > 0 ? hit - CFG.hw - 0.001 : hit + 1 + CFG.hw + 0.001
        }
        c.kickT--
        if (Math.abs(c.kickTo - c.x) <= CFG.kickSpeed) { c.x = c.kickTo; c.kickT = 0 }
        else if (c.kickT <= 0) c.kickT = 0
    } else {
        if (inp.r && CFG.moveRight) dir++
        if (inp.l && CFG.moveLeft) dir--
        if (dir !== 0) {
            const nx = c.x + dir * CFG.walk
            const hit = solidColsBlock(g, c, nx)
            if (hit < 0) c.x = nx
            else c.x = dir > 0 ? hit - CFG.hw - 0.001 : hit + 1 + CFG.hw + 0.001
        }
    }

    // ---- vertical ----
    if (c.climbing) {
        // #3151 DOWN while climbing cuts the grip and drops fast — a dive, not
        // a free pole. It still only passes EMPTY cells; the bore law holds.
        if (CFG.down && inp.d) {
            c.climbing = false; c.punchT = 0
            c.vy = Math.min(CFG.maxFall, Math.max(c.vy, 0) + CFG.dive)
            ev.push({ type: 'dive', who: c.id, x: Math.round(c.x), y: Math.round(c.y) })
        } else if (!inp.u) { c.climbing = false; c.vy = 0 }
        else {
            const above = aboveHead(g, c)
            if (above === ICE) {
                c.punchT++
                // #3151 the bore must ANSWER while it works, not only when the
                // cell finally pops: a chip of ice every 3 ticks of held UP.
                if (c.punchT % 3 === 1) ev.push({ type: 'punchTick', x: Math.floor(c.x), y: Math.floor(c.y - CFG.h) - 1 })
                if (CFG.dig && c.punchT >= CFG.punch) {
                    g.grid[idx(Math.floor(c.x), Math.floor(c.y - CFG.h) - 1)] = EMPTY
                    c.punchT = 0; c.digs++
                    ev.push({ type: 'dig', x: Math.round(c.x), y: Math.round(c.y) })
                }
            } else c.punchT = 0
            // Rise into anything that is not solid rock and not un-punched ice.
            // PLAT (a snow shelf) is up-throughable: punch through, then land
            // on it the instant the shoulder flank runs out.
            // Stay while the column still means "up": ice to punch (ICE), the
            // snow shelf you pass through (PLAT), an ice flank holding you, or
            // a DEEP bore — first solid ahead at least 8 cells up, which only
            // a bored shaft to the summit shelf is. The two-cell gap under
            // THE STACK's carrot shelf fails this scan: no free pole there.
            let stay = above === ICE || above === PLAT || shoulderICE(g, c)
            if (!stay && above === EMPTY) {
                const hh = Math.floor(c.y - CFG.h)
                for (let k = 2; k <= 26; k++) {
                    const t = cellAt(g, Math.floor(c.x), hh - k)
                    if (t !== EMPTY) { stay = t === ICE || (t === PLAT && k >= 8); break }
                }
            }
            if (above !== ICE && above !== ROCK) { c.y -= CFG.climb; c.onPartner = false }
            if (!stay) {
                c.climbing = false; c.vy = 0
                // The flank died at the shelf: if snow sits under the feet,
                // settle onto it — this snap is the climb-to-shelf exit.
                const cy = Math.floor(c.y + 0.001)
                let snap = false
                for (let cx = Math.floor(c.x - CFG.hw + 0.001); cx <= Math.floor(c.x + CFG.hw - 0.001); cx++) {
                    if (cellAt(g, cx, cy) !== EMPTY) { snap = true; break }
                }
                if (snap) {
                    c.y = cy; c.grounded = true
                    ev.push({ type: 'land', x: Math.round(c.x), y: Math.round(c.y) })
                }
            }
        }
    } else if (inp.u && c.grounded && canGrab(g, c)) {
        c.climbing = true; c.grounded = false; c.onPartner = false
        c.vy = 0; c.punchT = 0
        ev.push({ type: 'grab', x: Math.round(c.x), y: Math.round(c.y) })
    } else {
        // #3151 DOWN edge while not climbing — three honest outcomes: off the
        // partner's head, through the PLAT shelf you stand on (the classic
        // drop-through), or a crouch against solid ground. Solid rock stays
        // solid: gravity and the landing law below do all the falling.
        if (CFG.down && inp.d && !c.prevD && c.grounded) {
            if (c.onPartner) {
                c.onPartner = false; c.grounded = false
                ev.push({ type: 'drop', who: c.id, way: 'head', x: Math.round(c.x), y: Math.round(c.y) })
            } else if (c.onSlab >= 0) {
                // #12901 item 4: the classic drop-through — a slab answers DOWN
                // like the shelf does. The body is set below the band and falls
                // free; the landing law's prevY test then lets it pass.
                c.onSlab = -1; c.grounded = false
                c.y += SLAB_H + 0.05
                ev.push({ type: 'drop', who: c.id, way: 'slab', x: Math.round(c.x), y: Math.round(c.y) })
            } else {
                const sy = Math.floor(c.y + 0.001)
                let onShelf = false
                for (let cx = Math.floor(c.x - CFG.hw + 0.001); cx <= Math.floor(c.x + CFG.hw - 0.001); cx++) {
                    if (cellAt(g, cx, sy) === PLAT) onShelf = true
                }
                if (onShelf) {
                    c.y += CFG.h * 0.5 + 0.01
                    c.grounded = false; c.vy = 0
                    ev.push({ type: 'drop', who: c.id, way: 'shelf', x: Math.round(c.x), y: Math.round(c.y) })
                } else {
                    ev.push({ type: 'crouch', who: c.id, x: Math.round(c.x), y: Math.round(c.y) })
                }
            }
        }
        c.prevD = !!inp.d
        // #3151 UP into a wall that cannot be grabbed still grunts every few
        // ticks — shoulders against solid massif are an answered input too.
        if (inp.u && c.grounded) {
            c.pushT++
            if (c.pushT % 4 === 1) ev.push({ type: 'push', who: c.id, x: Math.round(c.x), y: Math.round(c.y - CFG.h) })
        } else if (!inp.u) c.pushT = 0
        if (inp.j && c.grounded && !c.prevJ) {
            c.vy = -CFG.jumpV
            c.grounded = false; c.onPartner = false; c.onSlab = -1; c.jumps++
            ev.push({ type: 'jump', x: Math.round(c.x), y: Math.round(c.y) })
        }
        c.prevJ = !!inp.j
        c.vy = Math.min(CFG.maxFall, c.vy + CFG.g)
        const prevY = c.y
        let ny = c.y + c.vy

        if (c.vy < 0) {
            const nr = Math.floor(ny - CFG.h)
            if (ceilBlock(cellAt(g, Math.floor(c.x), nr))) { ny = nr + 1 + CFG.h; c.vy = 0 }
        }

        let landed = false
        c.onSlab = -1   // the ground under the feet is re-earned every tick — slab, shelf, floor or head
        if (c.vy >= 0) {
            if (CFG.shoulder && partner && !partner.down && !partner.onPartner &&
                Math.abs(c.x - partner.x) < 0.55 && prevY <= partner.y - CFG.h + 0.05 && ny >= partner.y - CFG.h - 0.02) {
                ny = partner.y - CFG.h; landed = true; c.onPartner = true
            }
            // #12901 item 4: the slab catch — PLAT law in the landing law's own
            // voice. A body falling onto the slab's top surface lands; the band
            // is never a ceiling (the up-through pass lives in the jump branch
            // above, which only the grid can stop). The tolerance band is the
            // same shape the shoulder catch uses.
            if (!landed && CFG.slabs) {
                for (const s of g.slabs) {
                    if (prevY <= s.y + 0.05 && ny >= s.y - 0.02 && Math.abs(c.x - s.x) < s.hw + 0.1) {
                        ny = s.y; landed = true; c.onSlab = s.id; break
                    }
                }
            }
            if (!landed) {
                const prevRow = Math.floor(prevY - 0.001)
                const cy = Math.floor(ny - 0.001)
                if (cy >= prevRow) {
                    // #9993 the shaft law: inside a bored column the body's
                    // centre cell at the landing row is air with ice walls
                    // beside it — those walls are not ledges. A fall down the
                    // shaft passes them and lands on the shaft bottom instead
                    // of wedging in mid-air on the pocket wall's face. The
                    // shelf catch and the pocket stand keep their landing:
                    // there the centre cell is PLAT / ICE, never EMPTY.
                    const mid = cellAt(g, Math.floor(c.x), cy)
                    const cmid = Math.floor(c.x)
                    for (let cx = Math.floor(c.x - CFG.hw + 0.001); cx <= Math.floor(c.x + CFG.hw - 0.001); cx++) {
                        if (mid === EMPTY && cx !== cmid && CFG.shaftFall) continue
                        const t = cellAt(g, cx, cy)
                        if (t === ROCK || t === ICE || (t === PLAT && prevY <= cy + 0.001)) { ny = cy; landed = true; break }
                    }
                }
            }
        }
        c.grounded = landed
        if (landed) {
            if (c.vy > 0.08) ev.push({ type: 'land', x: Math.round(c.x), y: Math.round(c.y) })
            c.vy = 0
        }
        c.y = ny
        // standing on a partner is a state re-earned every tick — the moment
        // they walk away you fall
        if (c.grounded && c.onPartner &&
            !(partner && !partner.down && Math.abs(c.x - partner.x) < 0.55 &&
              Math.abs(c.y - (partner.y - CFG.h)) < 0.12)) {
            c.grounded = false; c.onPartner = false
        }
    }

    // ---- condors ----
    if (c.invuln <= 0 && !g.end) {
        for (const b of g.birds) {
            if (Math.abs(c.x - b.x) < 0.55 && Math.abs((c.y - CFG.h * 0.5) - b.y) < 0.8) {
                goDown(g, c, 'condor')
                return
            }
        }
        // ---- ground beasts (#9465): the animal owns the floor row. A full
        // jump (rise 2.1) clears its 1.0 height in the open; the band lives
        // where that jump exists, so the dodge is a skill, not a lottery.
        if (CFG.beast) {
            for (const e of g.beasts) {
                if (e.stun > 0) continue   // a sleeping beast cannot down anyone
                if (Math.abs(c.x - e.x) >= CFG.hw + e.hw) continue
                // #12901 the bear's committed SWEEP carries instead of downing:
                // the animal's violence is displacement. The sweep is e.charge
                // > 0 plus the tick it ends (both exits stamp cool at
                // bearCool). Its reach is the band's, extended 0.6 above the
                // top so a head-stack's feet (30.5) connect — the hop apex
                // (29.9) still clears it. A staggered body is OWNED: the bear
                // passes through, no re-shove, no down — the carry owns the
                // feet exactly like the get-up kick's does. A fresh grounded
                // body is CARRIED: kickT/kickTo reuse the stagger machinery.
                // ALL overlapping bodies are shoved — the sweep scatters the
                // wall, the pair is split, the stacker is carried off the
                // head. The march — and the cool after the sweep — still
                // downs a set-down body on touch: the shove is a reprieve
                // with a position cost, not immunity.
                const sweep = CFG.shove && e.kind === 'bear' &&
                    (e.charge > 0 || (e.charge === 0 && e.cool === CFG.bearCool))
                const level = c.y > e.y - e.h && c.y - CFG.h < e.y
                if (level && !sweep) {
                    if (CFG.shove && c.kickT > 0) continue   // owned — the carry owns the feet
                    goDown(g, c, 'beast')
                    return
                }
                if (!sweep) continue
                if (c.kickT > 0) continue                     // owned — the bear passes through
                if (c.grounded && c.y > e.y - e.h - 0.6 && c.y - CFG.h < e.y) {
                    c.kickT = CFG.shoveTicks
                    c.kickTo = c.x + e.dir * CFG.shoveDist
                    ev.push({ type: 'shove', who: c.id, x: c.x, y: c.y, dir: e.dir })
                }
            }
        }
        // ---- the nitpickers (#12901): the dive IS the law — no tell state,
        // no charge, no commit. A body at the dip's low end (31.9) is inside
        // the swoop's reach; the same body under the sine's high end is
        // under open sky. The hop gate's dry-run clones this exact check, so
        // every proven hop is dive-aware by construction: the dodge is a
        // read of the clock, not a lottery. The hammer does not sleep it —
        // the swooper is the clock's hazard, and the clock is the counterplay.
        if (CFG.nitpickers) {
            for (const b of g.nitpickers) {
                if (Math.abs(c.x - b.x) < CFG.hw + b.hw &&
                    c.y > b.y - 0.25 && c.y - CFG.h < b.y + 0.25) {
                    goDown(g, c, 'nitpicker')
                    return
                }
            }
        }
    }
    // ---- the hammer waits at its post (#9556): first body to reach it
    // carries it, and it swings on its own clock from the next tick ----
    if (CFG.hammer && !g.end && !g.hammerTaken && g.hammer) {
        const [hx, hy] = g.hammer
        if (Math.abs(c.x - (hx + 0.5)) < 0.5 + CFG.hw && c.y > hy && c.y - CFG.h < hy + 1) {
            g.hammerTaken = true
            g.hammerWho = c.id
            g.hammerT = CFG.hammerTime
            g.swingT = 0    // the first swing is instant
            g.events.push({ type: 'hammer', who: c.id, x: hx, y: hy })
        }
    }
    // ---- the carrot: the mountain's prize — and since #9940 a CONTESTED one.
    // With the thief switch on the grab banks the vegetable as CARGO: the
    // stage does not clear until the thief condor's committed dive resolves.
    // Out of the impact column at the landing, the vegetable is yours (+1000,
    // the tally grows); in it — or down when it lands — the condor takes it.
    // Switch off, the carrot is the instant clear it always was.
    if (!g.end && !g.carrotTaken && g.carrot) {
        const [kx, ky] = g.carrot
        if (Math.abs(c.x - (kx + 0.5)) < 0.5 + CFG.hw && c.y > ky && c.y - CFG.h < ky + 1) {
            g.carrotTaken = true
            // The condor's prize rotates per mountain (#7294 scout r3): the
            // ear of corn on CONDOR PASS buys a climber back — the original's
            // rule — and nextMountain carries the spent-run life forward.
            if (CFG.cornLife && g.veg === 'CORN') g.lives++
            g.events.push({ type: 'carrot', x: kx, y: ky, who: c.id, veg: g.veg })
            if (CFG.steal) {
                g.steal = { who: c.id, tx: c.x, ty: c.y, t: CFG.stealWindow, impact: CFG.stealImpact, resolved: false }
                g.events.push({ type: 'steal', x: kx, y: ky, who: c.id })
            } else {
                g.score += 1000
                g.end = 'clear'
            }
        }
    }
}

// ------------------------------------------------------------------- the tick ----
// inputs = {a: {l,r,j,u}, b: {l,r,j,u}} — one vector PER CLIMBER PER TICK.
// That pair-per-tick is the second-input-path contract: both key sets feed
// the same tick and neither queues the other.
export function step(g, inputs = { a: {}, b: {} }) {
    g.events.length = 0
    if (g.end) return g
    g.tick++

    // #12901 item 5 — the bonus field: the shell inserts the round at the
    // clear gate (never the planner, never the watch replay, never the
    // attract demo — both of those drive step() with their own contracts).
    // The branch sits BEFORE the stage clock on purpose: the mountain's
    // clock is frozen for the round and the field runs its own 2400 ticks.
    if (g.bonus) return stepBonus(g, inputs)

    // ---- the stage clock (#9940): the original's timer forces the climb —
    // idle is not a strategy. Zero spends the run and the blizzard closes the
    // pass; the shell leans the snow in as the countdown nears its end.
    if (CFG.time && --g.timeLeft <= 0) {
        g.timeLeft = 0
        g.end = 'dead'
        g.events.push({ type: 'over', cause: 'time' })
        return g
    }
    // #12842: the pass closing is declared by the SIM, not only drawn — the
    // moment the clock crosses into the blizzard window the shell answers
    // with a wind howl, the screen text and a shove, so the last quarter is
    // felt before the streaks ever land. The clock counts down through
    // blizzardAt exactly once per mountain (nextMountain resets it), so
    // this fires once per stage.
    if (CFG.time && g.timeLeft === CFG.blizzardAt) g.events.push({ type: 'blizzard' })

    for (const b of g.birds) {
        b.x += b.dir * b.spd
        if (b.x >= b.max) { b.x = b.max; b.dir = -1 }
        if (b.x <= b.min) { b.x = b.min; b.dir = 1 }
    }
    // ---- the nitpickers (#12901): the corridor's sine-swoop. x rides the
    // condor's triangle wave; y rides one slow sine — a pure function of the
    // tick clock, so the hash, the clone and the hop gate's dry-run all see
    // the same bird. The cry is declared at the APEX's commit (the crossing
    // of −0.95 on the way OUT of the top — the bird leaving its highest point
    // is the moment the swoop starts, and the cry is the player's read): the
    // shell speaks it, the sim owns the clock.
    for (const b of g.nitpickers) {
        b.x += b.dir * b.spd
        if (b.x >= b.max) { b.x = b.max; b.dir = -1 }
        if (b.x <= b.min) { b.x = b.min; b.dir = 1 }
        b.t++
        const ang = (2 * Math.PI * b.t) / b.period + b.phase
        b.y = b.baseY + b.amp * Math.sin(ang)
        if (Math.sin(ang) >= -0.95 && Math.sin(ang - (2 * Math.PI) / b.period) < -0.95) {
            g.events.push({ type: 'nitpick', who: b.id, x: b.x, y: b.y })
        }
    }
    for (const e of g.beasts) {
        if (e.stun > 0) { e.stun--; continue }   // a stunned beast sleeps — and cannot be touched
        if (e.kind === 'bear' && CFG.charge) {
            if (e.tell > 0) {
                // the crouch: body low, dust behind, eye wide — and the sweep's
                // lane is committed NOW, so the read is honest about where it lands
                e.tell--
                if (e.tell === 0) { e.charge = CFG.bearCharge; e.dir = Math.sign(e.faceX - e.x) || e.dir }
                continue
            }
            if (e.charge > 0) {
                e.charge--
                e.x += e.dir * CFG.bearSpd
                if (e.x <= e.min || e.x >= e.max) {
                    e.x = Math.max(e.min, Math.min(e.max, e.x))
                    e.charge = 0
                    e.cool = CFG.bearCool
                    e.dir = e.dir > 0 ? -1 : 1
                } else if (e.charge === 0) e.cool = CFG.bearCool
                continue
            }
            if (e.cool > 0) { e.cool--; continue }
            // the commit law: a GROUNDED body inside the reach is prey. Air is a
            // hop passing over, sleep is a stun-walk, and the gate's waiting body
            // holds outside the fence — none of the three is ever charged.
            const prey = g.climbers.find(c => !c.down && c.grounded &&
                c.x > e.min - 0.5 && c.x < e.max + 0.5 && Math.abs(c.y - e.y) < 1.6)
            if (prey) {
                e.tell = CFG.bearTell
                e.faceX = prey.x
                g.events.push({ type: 'bearTell', who: e.id, x: e.x, y: e.y })
                continue
            }
        }
        e.x += e.dir * e.spd
        if (e.x >= e.max) { e.x = e.max; e.dir = -1 }
        if (e.x <= e.min) { e.x = e.min; e.dir = 1 }
    }

    // ---- the hammer's own clock (#9556): it runs BEFORE the climbers step,
    // so a stun lands on the same tick the arc closes and the hazard check
    // below already sees the sleeping beast ----
    if (CFG.hammer && g.hammerT > 0 && g.hammerWho >= 0) {
        const bearer = g.climbers[g.hammerWho]
        if (bearer && !bearer.down) {
            if (--g.swingT <= 0) {
                g.swingT = CFG.hammerSwing
                const broke = swingHammer(g, bearer)
                g.events.push({ type: 'swing', who: bearer.id, x: Math.round(bearer.x), y: Math.round(bearer.y), broke })
            }
            // the carried hammer is a shield: the arc (1.2) sits a half body
            // further than the beasts' reach (0.75), so anything that enters
            // sleeps on arrival — before the hazard check below ever sees it
            for (const e of g.beasts) {
                if (e.stun <= 0 && Math.abs(e.x - bearer.x) < 1.2 && Math.abs(e.y - bearer.y) < 1.6) {
                    e.stun = CFG.hammerStun
                    g.events.push({ type: 'stun', who: e.id, x: e.x, y: e.y })
                }
            }
            if (--g.hammerT === 0) { g.hammerWho = -1; g.events.push({ type: 'hammerOut' }) }
        } else { g.hammerT = 0; g.swingT = 0; g.hammerWho = -1 }
    }

    // ---- the moving ice (#12901 item 4): the slabs ride the triangle wave
    // (the condor's own idiom, with a hold at each fence) and CARRY a grounded
    // rider — the same re-earned-per-tick contract the partner's head keeps.
    // The slab moves first, the carry snaps the body to the new position, and
    // the landing law inside stepClimber re-catches it every tick. solidCols-
    // Block is NOT consulted: a slab never blocks sideways, and the slab's own
    // sweep never enters a solid cell (the geometry pin proves it), so the
    // carry can never shove a body into a wall.
    if (CFG.slabs) {
        for (const s of g.slabs) {
            const ox = s.x, oy = s.y
            if (s.hold > 0) {
                s.hold--
            } else if (s.kind === 'lift') {
                s.y += s.dir * s.spd
                if (s.y >= s.max) { s.y = s.max; s.dir = -1; s.hold = s.holdTicks }
                else if (s.y <= s.min) { s.y = s.min; s.dir = 1; s.hold = s.holdTicks }
            } else {
                s.x += s.dir * s.spd
                if (s.x >= s.max) { s.x = s.max; s.dir = -1; s.hold = s.holdTicks }
                else if (s.x <= s.min) { s.x = s.min; s.dir = 1; s.hold = s.holdTicks }
            }
            s.dx = s.x - ox; s.dy = s.y - oy
            for (const c of g.climbers) {
                if (c.down || !c.grounded || c.onSlab !== s.id) continue
                if (Math.abs(c.x - s.x) >= s.hw + 0.1) { c.onSlab = -1; continue }
                c.x += s.dx; c.y = s.y; c.vy = 0
            }
        }
    }

    const [a, b] = g.climbers
    stepClimber(g, a, inputs.a || {}, b)
    stepClimber(g, b, inputs.b || {}, a)

    // ---- the ceiling answers (#12901): an icicle hangs inert until a body
    // is under it BELOW the ceiling line (the shelf walks and the stack never
    // trip one — their feet are above y=30), or until the tile it hangs from
    // is punched away. The shake is the tell; the fall commits; the hit names
    // its cause like every other hazard, and the floor takes the spike that
    // misses. One block AFTER the bodies move, so the hit reads the position
    // the tick actually ended at — the same contract the beast band keeps.
    if (CFG.icicle) {
        for (const ic of g.icicles) {
            if (ic.state === 'gone') continue
            if (ic.state === 'hang') {
                const loose = cellAt(g, ic.col, Math.floor(ic.y) - 1) !== ICE
                const under = !g.end && g.climbers.some(c => !c.down && c.invuln <= 0 &&
                    Math.abs(c.x - ic.x) < CFG.icicleTrig && c.y > ic.y)
                if (loose || under) {
                    ic.state = 'shake'; ic.t = CFG.icicleShake
                    g.events.push({ type: 'icicleTell', x: ic.col, y: ic.y })
                }
                continue
            }
            if (ic.state === 'shake') {
                if (--ic.t <= 0) {
                    ic.state = 'fall'; ic.vy = 0
                    g.events.push({ type: 'icicleCrack', x: ic.col, y: ic.y })
                }
                continue
            }
            ic.vy = Math.min(CFG.maxFall, ic.vy + CFG.g)
            ic.y += ic.vy
            let hit = false
            if (!g.end) {
                for (const c of g.climbers) {
                    if (c.down || c.invuln > 0) continue
                    if (Math.abs(c.x - ic.x) < CFG.icicleHit &&
                        ic.y + CFG.icicleLen > c.y - CFG.h && ic.y < c.y) {
                        goDown(g, c, 'icicle')
                        hit = true
                        break
                    }
                }
            }
            const tip = ic.y + CFG.icicleLen
            const tipTile = cellAt(g, ic.col, Math.floor(Math.min(tip, H - 0.001)))
            if (hit || tipTile === ROCK || tipTile === ICE || tipTile === PLAT) {
                ic.state = 'gone'
                g.events.push({ type: 'icicleBreak', x: ic.col, y: Math.min(tip, H - 1) })
            }
        }
    }

    // ---- the thief's dive (#9940): committed at the grab, landed on its own
    // clock. The column is the contract — step out of it and the vegetable is
    // banked; stand in it (or be down when it lands) and the condor takes it.
    // Either way the stage clears: the thief changes what the carrot is WORTH,
    // never whether the mountain ends.
    if (CFG.steal && g.steal && !g.steal.resolved && !g.end) {
        const s = g.steal
        if (--s.t <= s.impact) {
            s.resolved = true
            const c = g.climbers[s.who]
            if (!c.down && Math.abs(c.x - s.tx) < CFG.stealHit) {
                g.events.push({ type: 'vegStolen', x: Math.round(s.tx), y: Math.round(s.ty), who: s.who })
            } else {
                g.score += 1000
                g.vegTally++
                g.events.push({ type: 'vegSaved', x: Math.round(c.x), y: Math.round(c.y), who: s.who })
            }
            g.steal = null
            g.end = 'clear'
        }
    }

    // revive: a living climber who reaches the body and touches it
    if (CFG.revive) {
        for (const dn of g.climbers) {
            if (!dn.down) continue
            const other = g.climbers.find(o => o !== dn && !o.down)
            if (other && Math.abs(other.x - dn.x) < 0.7 && Math.abs(other.y - dn.y) < 1.4) {
                dn.down = false
                dn.invuln = CFG.invuln
                dn.downT = 0
                g.events.push({ type: 'revive', who: dn.id })
                if (CFG.reviveKick) applyGetUpKick(g, dn)
            }
        }
    }

    // ---- the mountain gives them back: a downed climber nobody reaches gets
    // up at the floor — the original's respawn rule, held in reserve. The life
    // was already spent at the down; this only returns the body, so a solo
    // climber (or a pair whose partner cannot make it) never soft-locks while
    // the clock runs out. The partner's touch above is strictly faster, so the
    // co-op revive race is untouched.
    if (CFG.downRespawn) {
        for (const dn of g.climbers) {
            if (!dn.down) continue
            if (++dn.downT >= CFG.downRespawnTicks) {
                dn.down = false
                dn.x = g.spawn.x; dn.y = g.spawn.y
                dn.vy = 0; dn.climbing = false; dn.grounded = false
                dn.onPartner = false; dn.onSlab = -1; dn.jumps = 0; dn.punchT = 0
                dn.invuln = CFG.invuln
                dn.downT = 0
                g.events.push({ type: 'respawn', who: dn.id })
            }
        }
    }

    for (const c of g.climbers) if (c.y > H - 1) { c.y = H - 1; c.vy = 0 }
    return g
}

// ------------------------------------------------------------- the field ----
// #12901 item 5 — the bonus stage: the original's vegetable field between the
// peaks. The shell owns the insertion (the clear gate in doSim); the sim owns
// the round. Laws, from the original: vegetables of the peak's own kind are
// worth 300/500/600 and the first CORN of the round buys a climber back; the
// condor flips on a fixed clock and its claw pays 10x to a body in motion —
// airborne, or hopping off the partner's head — whose head is in the band,
// and the grab ENDS the round; the round also ends on its 2400-tick clock or
// when both bodies are out. A fall through a hole costs NO life: the body is
// out for the round, the vegetables it already took still count. No enemies,
// no hammer, no bonus for unused time.
export function startBonus(g) {
    // the field: open sky over a two-row snow floor, two two-column holes —
    // never at the spawn columns, so the round is enterable, not a lottery
    g.grid.fill(EMPTY)
    for (let x = 0; x < W; x++)
        for (let y = 32; y < H; y++) g.grid[idx(x, y)] = ROCK
    for (const [hx] of BONUS.holes)
        for (let y = 32; y < H; y++) { g.grid[idx(hx, y)] = EMPTY; g.grid[idx(hx + 1, y)] = EMPTY }
    // the threats are gone: the field is a prize, not a fight
    g.birds = []; g.beasts = []; g.icicles = []; g.nitpickers = []; g.slabs = []
    g.hammer = null; g.carrot = null; g.steal = null
    // a carried hammer goes with the mountain — the field has none, and a
    // stale hammerWho would draw the carry pose over nothing
    g.hammerTaken = false; g.hammerWho = -1; g.hammerT = 0; g.swingT = 0
    // the climbers: set down on solid ground at the field's own trailhead —
    // columns 2/3 are solid by the field's law, never a hole's
    g.climbers.forEach((c, i) => Object.assign(c, {
        x: 2.5 + SPAWN_DX[i], y: H - 2, vy: 0, grounded: false, climbing: false,
        punchT: 0, down: false, downT: 0, invuln: 0, onPartner: false, onSlab: -1, jumps: 0, prevJ: false,
    }))
    g.bonus = {
        t: BONUS.time,
        condor: { x: 7.5, y: BONUS.condorY, dir: 1, flipT: 0 },
        veg: BONUS.vegX.map(vx => ({ x: vx, y: 31, taken: false })),
        out: [false, false],
        corn: false,
    }
    g.bonusPlayed[g.level] = true
    g.end = null
    g.events.push({ type: 'bonusStart', veg: g.veg })
    return g
}

function endBonus(g, way) {
    g.events.push({ type: 'bonusEnd', way })
    g.bonus = null
    g.end = 'clear'
}

function stepBonus(g, inputs) {
    const B = g.bonus
    const ev = g.events
    // the round's own clock — the mountain's is frozen (this branch runs
    // before the stage clock in step(), so timeLeft is never touched here)
    B.t--
    if (B.t === BONUS.warnAt) ev.push({ type: 'bonusWarn' })
    if (B.t <= 0) { endBonus(g, 'time'); return g }
    // the condor: a fixed-clock flipper; the claw rides 1.1 below the body
    const cd = B.condor
    cd.flipT++
    if (cd.flipT >= BONUS.flipEvery) { cd.flipT = 0; cd.dir *= -1 }
    cd.x += cd.dir * BONUS.condorSpd
    if (cd.x < 1.4) { cd.x = 1.4; cd.dir = 1; cd.flipT = 0 }
    else if (cd.x > W - 1.4) { cd.x = W - 1.4; cd.dir = -1; cd.flipT = 0 }
    // the bodies: the same physics as the mountain — the field is just flat
    const a = g.climbers[0], b = g.climbers[1]
    if (!B.out[0]) stepClimber(g, a, inputs.a || {}, b)
    if (!B.out[1]) stepClimber(g, b, inputs.b || {}, a)
    // ---- the vegetables: the mountain's carrot grab band, scattered. The
    // first CORN of the round buys a climber back — the original's rule.
    for (const v of B.veg) {
        if (v.taken) continue
        for (const c of g.climbers) {
            if (B.out[c.id] || c.down) continue
            if (Math.abs(c.x - (v.x + 0.5)) < 0.5 + CFG.hw && c.y > v.y && c.y - CFG.h < v.y + 1) {
                v.taken = true
                const pts = BONUS.points[g.veg]
                g.score += pts
                const life = g.veg === 'CORN' && !B.corn
                if (life) { B.corn = true; g.lives++ }
                ev.push({ type: 'bonusVeg', x: v.x, y: v.y, who: c.id, veg: g.veg, life, pts })
                break
            }
        }
    }
    // ---- the claw: a body RISING whose head is in the band under the
    // condor takes the prize — 10x the vegetable, and the round ENDS on the
    // grab. A body planted on the snow never reaches: the band lives where
    // the jump apex (and the stack rider's hop) exists, nowhere else. The
    // rise requirement also keeps a fall through a hole from "grabbing" on
    // the way down — a fall falls OUT, it does not collect.
    for (const c of g.climbers) {
        if (B.out[c.id] || c.down || c.grounded || c.vy >= 0) continue
        if (Math.abs((c.y - CFG.h) - BONUS.clawY) < BONUS.clawBandY &&
            Math.abs(c.x - cd.x) < BONUS.clawBandX) {
            const pts = BONUS.points[g.veg] * BONUS.clawMult
            g.score += pts
            ev.push({ type: 'bonusClaw', pts, x: cd.x, y: BONUS.clawY, who: c.id })
            endBonus(g, 'claw')
            return g
        }
    }
    // ---- the holes: the field has no bottom. A body that is not grounded
    // and has reached the clamp row is through the floor — out for the
    // round, NO life spent; the vegetables it took still count. The check
    // runs BEFORE the clamp, or the clamp's mercy hides the fall.
    for (const c of g.climbers) {
        if (B.out[c.id] || c.grounded || c.y <= H - 1 - 0.01) continue
        B.out[c.id] = true
        ev.push({ type: 'bonusOut', who: c.id })
    }
    for (const c of g.climbers) if (c.y > H - 1) { c.y = H - 1; c.vy = 0 }
    if (B.out[0] && B.out[1]) { endBonus(g, 'out'); return g }
    return g
}

export function makeGame(level) {
    return {
        level: level.idx,
        spawn: { x: level.spawn.x, y: level.spawn.y },
        grid: Uint8Array.from(level.grid),
        carrot: level.carrot ? [...level.carrot] : null,
        veg: level.veg || 'CARROT',
        carrotTaken: false,
        climbers: [
            newClimber(level.spawn.x + SPAWN_DX[0], level.spawn.y, 0),
            newClimber(level.spawn.x + SPAWN_DX[1], level.spawn.y, 1),
        ],
        birds: (level.birds || []).map((b, i) => ({ id: i, ...b, dir: b.dir || 1 })),
        beasts: mkBeasts(level),
        icicles: mkIcicles(level),
        nitpickers: mkNitpickers(level),
        slabs: mkSlabs(level),
        hammer: level.hammer ? [...level.hammer] : null,
        hammerTaken: false,
        hammerWho: -1,
        hammerT: 0,
        swingT: 0,
        lives: level.lives ?? CFG.lives,
        score: level.score || 0,
        vegTally: 0,
        steal: null,
        timeLeft: CFG.stageTime,
        tick: 0,
        end: null,
        // #12901 item 5: the field's round and its once-per-mountain marker.
        // bonus is null until the shell inserts the round at the clear gate;
        // bonusPlayed survives nextMountain in place (a fresh run rebuilds it).
        bonus: null,
        bonusPlayed: {},
        events: [],
    }
}
