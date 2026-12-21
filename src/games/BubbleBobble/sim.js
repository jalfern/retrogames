// BUBBLE BOBBLE — pure simulation. step(gs, inputs) -> gs, zero Math.random():
// every layout, spawn and oscillation comes from levels.js data + the tick
// clock, so scripts/bobcheck.mjs can audit the rules and replay a pilot run
// hash-for-hash in plain Node.
//
// The load-bearing rules (the ones the harness pins):
//   - a bubble that touches a free enemy TRAPS it; the trapped bubble floats
//     up; touch it to pop: chain pay BASE_PAY[kind]×ladder and fruit/transform drops.
//   - a pop HATCHES the enemy's baby at the pop spot (#9484, the arcade's
//     signature loop): the baby is re-trappable, pays its own bounty plus a
//     guaranteed fruit, and never hatches a second stage. Flame and lightning
//     burn clean — no baby.
//   - an un-popped trap releases the enemy ANGRY after ESCAPE ticks and the
//     chain resets; max-size bubbles block walking; small ones pass through.
//   - letter bubbles carry E,X,T,E,N,D in order; all six = EXTEND = 1UP.
//   - water turns walkers into snails (slow, still deadly, still trappable) —
//     every kind but the gouyu, the water-fish homage that never slows (#8713);
//     blowing a bubble in the water makes it rise.
//   - chain 4..7 drops a transform (red fire / cyan double / green speed /
//     pink long); chain 9+ drops LIGHTNING, which zaps every free enemy on
//     screen into fruit. von Blubba is the one thing it does not touch.
//   - linger past lv.blubbaAt and BARON VON BLUBBA arrives — a HURRY UP!
//     warning leads him by hurryTicks. The linger clock — and everything
//     derived from it — pauses only while a chain is live, a trapped
//     bubble waiting for a pop: that is thinking, not stalling. He is
//     unkillable; the door is the only answer. His speed is a pinned
//     fairness law (#7275): walkSpd < blubbaSpd < fastSpd — faster than
//     any walk, so stalling still costs a life; slower than the green
//     power, so a thinking player answers the chase instead of fleeing it.
//     His chase is a pressure curve (#7382): speed climbs from blubbaSpd
//     toward blubbaRampCap — strictly under fastSpd, so the band holds at
//     EVERY tick — on the stall clock since arrival: stalling compounds,
//     thinking never feeds the ramp.
//     His timing is the measured law (#7288, levels.js workBudget): the
//     budget covers the cave's work (roster × worst cost-per-enemy × 1.5),
//     so HE lands after honest clearers finish, never mid-clear; and the
//     warn promises escape — hurryTicks ≥ worst door walk + slack, so
//     running at HURRY UP! always beats the arrival. Both halves pinned.
//   - the door opens when the roster is dead; walk in to take the level.
//     100 levels -> win. Bosses (every 20th) need three bubble hits.

import {
    CELL, COLS, ROWS, W, H, FIELD_Y0, FLOOR_ROW,
    genLevel, LEVEL_COUNT, chainPay, BASE_PAY, FRUITS, FRUIT_POINTS, fruitStage,
    LETTERS, POWERS, POWER_TICKS, BOSS_POINTS, LEVEL_BONUS,
} from './levels.js'

export { W, H, CELL, COLS, ROWS, FIELD_Y0, FLOOR_ROW }

export const CFG = {
    gravity: 0.22, jumpV: -4.4, walkSpd: 1.1, fastSpd: 1.55,
    terminal: 3.6,
    bubbleV: 1.6, bubbleGrow: 0.09, bubbleMax: 10, bubbleLife: 260,
    bubbleCool: 14, popR: 8,
    floatV: -0.42, escapeTicks: 300, angryMul: 1.6,
    // The rage burst (#7335): a freed enemy is angry for angryTicks, then
    // it cools. Permanent anger made every escape compound (escape → faster
    // → harder to re-trap → escape again): the trap-heavy caves ran the
    // budget past Blubba's arrival. A bounded burst keeps the freed enemy
    // the sharper threat and gives the pilot a re-trap window — the
    // cascade ends by law, not by luck.
    angryTicks: 180,
    flameV: 3, flameLife: 40, flamePts: 200,
    fruitLife: 540, letterLife: 420, powerLife: 600,
    respawn: 120, invuln: 150, clearPause: 150,
    // The shop (#7378 bullet 1) opens between caves and auto-advances after
    // shopPause ticks — buying is optional input, so the census pilot walks
    // through it idle and never stalls.
    shopPause: 300,
    // The chase law (#7275): walkSpd (1.1) < blubbaSpd < fastSpd (1.55).
    // 1.3 is strictly between — pinned by bobcheck's inequality check and
    // two step() replays. The old 2.05 outran EVERY player speed, which
    // made arrival a death sentence: it punished thinking, not stalling.
    blubbaSpd: 1.3,
    // The pressure curve (#7382): the chase is not a flat cruise. Speed
    // climbs from blubbaSpd toward blubbaRampCap on the STALL CLOCK since
    // arrival (lingerT - blubbaNext) — it freezes while a chain is live, so
    // thinking never feeds the ramp, only stalling does. The cap stays
    // strictly below fastSpd: the fairness band holds at EVERY tick of the
    // chase, so a green-power runner still answers the chase at peak
    // pressure. The window is the measured close-on geometry, not a guess:
    // the foot replay's noose closes (<30px) at 127t and the flat chase
    // caught at 251t — the ramp peaks where the flat law used to catch.
    blubbaRampCap: 1.45,
    blubbaRampTicks: 240,
    // Monsta (#7605): the original's colour-switcher. Cold (green) wanders
    // at walker speed; hot (red) closes on the player at 1.2 — strictly
    // between walkSpd (1.1) and blubbaSpd (1.3), the fairness band's
    // spirit (#7275): the hunt is pressure a thinking player answers,
    // never a death sentence. The toggle rides the CAVE clock (#7395's
    // law — same entry, same sweep), so a retried cave presents the same
    // flips, and it pauses for nothing: a trapped monsta is not hunting.
    monstaSpd: 1.2,
    monstaSwitch: 240,
    // The hatch (#9484): a popped adult leaves its baby — the re-trap
    // economy the arcade is built on (trap -> pop -> baby -> item). The
    // baby patrols quicker than the adult's stroll (0.85 vs 0.55) but
    // stays inside the fairness band: strictly under walkSpd (1.1, the
    // player answers it) and blubbaSpd (1.3, the chase still does). It
    // pays a fixed bounty and ALWAYS drops a fruit. Flame/lightning burn clean.
    babySpd: 0.85, babyPay: 200, babyGrace: 90,
    // The escape promise (#7288): the warn leads Blubba by hurryTicks, and
    // hurryTicks >= worst door walk (265t, the cave 45/51/78 floor corners)
    // + 30t reaction slack — run at HURRY UP! and the door is always beaten,
    // before Blubba can even spawn. Pinned in bobcheck by graph walk-times.
    hurryTicks: 300,
    extraLife: 20000, maxLives: 6,
    bossHp: 3, bossHitPts: 500, bossDiveSpd: 1.8,
    // The clock prices waiting (#7607): the linger clock punishes stalling —
    // and the pilot's own holds must carry the same price. progressT is the
    // cave clock of the last trap or pop; a cave silent for stallTicks is a
    // cave whose engage guards have limit-cycled into holding (the measured
    // wall: L7 held the corner 6300t after its opening pop — the same room
    // clears in 720t once the hunt commits). The planner's priced commit
    // reads this; thinking is never priced, because thinking traps.
    stallTicks: 600,
    // THE FINISHER CLOCK (#9484). A finisher-shaped roster — ≤ 3 free, no
    // boss — is a different cave: the hatch economy (#9484 item 1) means
    // every adult pop leaves a baby, the fire law (|dy| < 14) cannot reach
    // an out-of-band walker from any row it patrols, and the priced commit
    // (6a) is the only law that traps them — and the commit needs walking
    // runway to land. Measured L2 seed 0: the last pop at lt=6283, Blubba
    // on the budget at 6738 (sil 455), stallTicks armed the commit at 6883
    // — 23 ticks before the collection (Dblubba@6906 ×10, the census's
    // whole L2 line). The finisher clock bites at finisherTicks so the
    // commit lands inside the budget instead of after it.
    finisherTicks: 180,
}

// The shop catalog (#7378 bullet 1). Costs are tuned against the door grant
// (LEVEL_BONUS/100 = 2 x (level+1) coins): speed lands a couple of caves in,
// flame mid-run, the shield by late. Shield is its own slot and stacks with
// a power; speed and flame SHARE the p.power slot, so one pending power at
// a time (a second purchase is denied, never charged).
export const SHOP_ITEMS = [
    { id: 'speed', label: 'SPEED', cost: 3, desc: 'GREEN POWER - ONE CAVE' },
    { id: 'flame', label: 'FLAME', cost: 5, desc: 'RED POWER - ONE CAVE' },
    { id: 'shield', label: 'SHIELD', cost: 7, desc: 'ABSORBS ONE HIT' },
]

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const half = CELL / 2
const platTop = (row) => FIELD_Y0 + row * CELL

function fnv(str) {
    let h = 0x811c9dc5
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    return h.toString(16)
}

// ---------------------------------------------------------------- setup ----
function makePlayer(gs, idx) {
    const lv = gs.lv
    return {
        id: idx, x: (lv.entry.col * CELL + half), y: FIELD_Y0 + lv.entry.row * CELL + 8,
        vx: 0, vy: 0, dir: 1, onGround: false, dropT: 0,
        deadT: 0, invuln: 90, power: null, powerT: 0, cool: 0,
        moving: false, inWater: false, walkT: 0, shield: false,
    }
}

export function makeGame(seed = 0, { players = 1 } = {}) {
    const gs = {
        seed, playersN: Math.max(1, Math.min(2, players)),
        tick: 0, score: 0, lives: 3, level: 0, chain: 0, letterProg: 0,
        kills: 0, end: null, events: [], _nextId: 1, upTo: CFG.extraLife,
        levelPhase: 'play', phaseT: 0, levelT: 0, lingerT: 0, progressT: 0, blubbaWarned: false, blubbaHeated: false, bubbleSeq: 0,
        // The shop wallet (#7378 bullet 1): a SEPARATE currency from score,
        // paid on the door as a non-'score' event, so the run ledger's pins
        // never see it. The pending flags are the shop's order slip —
        // startLevel applies them to every player, the door reach wipes them.
        coins: 0, coinsEarned: 0, coinsSpent: 0,
        pendingPower: null, pendingShield: false,
        shopCursor: 0, shopPrevUp: false, shopPrevDown: false,
        blubbaNext: 0, players: [], bubbles: [], enemies: [], items: [], blubbas: [],
        door: { x: 0, y: 0, open: false },
    }
    startLevel(gs, 0)
    return gs
}

// Exported for the harness (#7290): the deep-cave pin must load a level the
// way the game does — a hand-rolled duplicate drifts (the win-path testbed's
// enemies=[] is exactly that drift, kept because it tests the door, not the
// cave).
export function startLevel(gs, level) {
    gs.level = level
    gs.lv = genLevel(level)
    gs.chain = 0
    gs.kills = 0
    gs.levelPhase = 'play'
    gs.phaseT = 0
    // The cave clock (#7395): the floater sweep and the burst deadline run on
    // LEVEL time, so every entry into a cave — and every retry after a death —
    // presents the same deterministic sweep. The arrival state no longer
    // depends on the global tick: the cave a player (or the census pilot)
    // walks into is the cave its tactics were proven against, every time.
    gs.levelT = 0
    gs.progressT = 0 // the clock prices waiting (#7607): every entry starts silent
    gs.lingerT = 0
    gs.levelFire = 0 // the per-level wobble index (#7607 stage 8): bubble flight is per-cave, never per-entry
    gs.bubbles = []
    gs.items = []
    gs.blubbas = []
    gs.blubbaWarned = false
    gs.blubbaHeated = false
    gs.blubbaNext = gs.lv.blubbaAt
    gs.door = { x: (gs.lv.door.col * CELL + half), y: platTop(gs.lv.door.row) - 12, open: false }
    gs.players = []
    for (let i = 0; i < gs.playersN; i++) {
        const p = makePlayer(gs, i)
        p.x += i * 14
        gs.players.push(p)
    }
    // Shop purchases apply here (#7378): EVERY entry into a cave — including
    // a death retry — carries the pending buffs, and the door reach wipes
    // them, so a bought buff lives exactly one cave (plus its retries).
    for (const p of gs.players) {
        if (gs.pendingPower) { p.power = gs.pendingPower; p.powerT = POWER_TICKS }
        if (gs.pendingShield) p.shield = true
    }
    gs.enemies = gs.lv.spawns.map((s, i) => spawnEnemy(gs, s, i))
    gs.events.push({ type: 'level', level: level + 1, name: gs.lv.name })
}

function spawnEnemy(gs, s, i) {
    let col = s.col
    // never materialise on top of the entry column — the classic spawns away
    if (s.kind === 'pulppul' && Math.abs(col - gs.lv.entry.col) <= 3) col = COLS - 1 - col
    const e = {
        id: gs._nextId++, kind: s.kind,
        x: (col * CELL + half), y: platTop(s.row) - 8,
        dir: (gs.seed + i) % 2 === 0 ? 1 : -1,
        state: s.kind === 'pulppul' ? 'float' : s.kind === 'boss' ? 'boss' : 'walk',
        trapT: 0, angry: false, angryUntil: 0, snail: false, hp: s.kind === 'boss' ? CFG.bossHp : 1,
        span: null, phase: i * 41, diveT: 0, hot: false, hotSince: 0,
        home: { x: (col * CELL + half), y: platTop(s.row) - 8 },
    }
    if (e.state === 'walk') {
        e.span = gs.lv.platforms.find((p) => p.row === s.row && s.col >= p.c0 && s.col <= p.c1) ||
            { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }
        e.y = platTop(e.span.row) - 8
        if (gs.lv.water && e.span.row >= FLOOR_ROW) e.y = H - 8
    }
    return e
}

// ---------------------------------------------------------------- score ----
function addScore(gs, pts, meta) {
    gs.score += pts
    if (gs.score >= gs.upTo) { gs.lives = Math.min(CFG.maxLives, gs.lives + 1); gs.upTo += CFG.extraLife; gs.events.push({ type: '1up' }) }
    if (pts > 0) gs.events.push({ type: 'score', pts, ...meta })
}

// ---------------------------------------------------------------- physics ----
function landSurface(gs, x, feetPrev, feetNew) {
    if (feetNew < feetPrev) return null
    let best = null
    const consider = (yTop) => {
        if (feetPrev <= yTop + 1 && feetNew >= yTop && (best === null || yTop < best)) best = yTop
    }
    for (const p of gs.lv.platforms) {
        if (x >= p.c0 * CELL - 2 && x <= (p.c1 + 1) * CELL + 2) consider(platTop(p.row))
    }
    consider(H) // floor
    return best
}

function updatePlayer(gs, p, inp) {
    if (p.deadT > 0) return
    const waterTop = gs.lv.water ? H - CELL : H + 1
    p.inWater = p.y + 8 > waterTop
    const left = !!inp.left, right = !!inp.right, up = !!inp.up, down = !!inp.down
    p.moving = false

    // no ladders (the arcade has none): the cave climbs by jumps through the
    // one-way platforms; `half` is the inner face of the thick side walls
    const spd = p.power === 'green' ? CFG.fastSpd : CFG.walkSpd
    if (left) { p.vx = -spd; p.dir = -1; p.moving = true }
    else if (right) { p.vx = spd; p.dir = 1; p.moving = true }
    else p.vx = 0
    const g = p.inWater ? CFG.gravity * 0.22 : CFG.gravity
    p.vy = Math.min(CFG.terminal * (p.inWater ? 0.35 : 1), p.vy + g)
    if (p.inWater && up) p.vy = -1.0
    if (p.onGround) {
        if (up) { p.vy = CFG.jumpV * (p.inWater ? 0.45 : 1); p.onGround = false }
        else if (down && p.dropT <= 0) { p.onGround = false; p.dropT = 14 }
    }
    const feetPrev = p.y + 8
    p.x = clamp(p.x + p.vx, half, W - half)
    p.y += p.vy
    if (p.dropT > 0) p.dropT--
    const surf = p.vy >= 0 && p.dropT <= 0 ? landSurface(gs, p.x, feetPrev, p.y + 8) : null
    if (surf !== null && p.vy >= 0) { p.y = surf - 8; p.vy = 0; p.onGround = true }
    else p.onGround = false
    p.y = clamp(p.y, FIELD_Y0 + 8, H - 8)
    if (p.y >= H - 8) p.onGround = true
    if (p.invuln > 0) p.invuln--
    if (p.cool > 0) p.cool--
    if (p.powerT > 0) { p.powerT--; if (p.powerT === 0) p.power = null }

    // ---- fire a bubble / flame
    if (inp.fire && p.cool <= 0) {
        const mine = gs.bubbles.filter((b) => b.owner === p.id).length
        if (p.power === 'red') {
            gs.bubbles.push({ id: gs._nextId++, kind: 'flame', owner: p.id, x: p.x + p.dir * 10, y: p.y, vx: p.dir * CFG.flameV, vy: 0, r: 7, max: CFG.bubbleMax, life: CFG.flameLife, letter: null, trapped: null, hitIds: [] })
            p.cool = 10
            gs.events.push({ type: 'flame', x: p.x, y: p.y })
        } else if (mine < (p.power === 'cyan' ? 2 : 1)) {
            const long = p.power === 'pink'
            const letterIdx = gs.bubbleSeq = (gs.bubbleSeq || 0) + 1
            const hasLetter = letterIdx % 7 === 3 && gs.letterProg < 6
            const wob = gs.levelFire = (gs.levelFire || 0) + 1
            gs.bubbles.push({
                id: gs._nextId++, kind: gs.lv.water && p.inWater ? 'water' : 'bubble', owner: p.id,
                x: p.x + p.dir * 10, y: p.y - 2, vx: p.dir * (long ? CFG.bubbleV * 1.7 : CFG.bubbleV), vy: gs.lv.water && p.inWater ? -0.8 : 0,
                r: 5, max: long ? 12 : CFG.bubbleMax, life: CFG.bubbleLife,
                letter: hasLetter ? LETTERS[gs.letterProg] : null, trapped: null, hitIds: null, wob,
            })
            p.cool = CFG.bubbleCool
            gs.events.push({ type: 'blow', x: p.x, y: p.y })
        }
    }
}

// ---------------------------------------------------------------- bubbles ----
function popTrapped(gs, b, byFlame) {
    const e = gs.enemies.find((x) => x.id === b.trapped)
    b.dead = true
    if (!e || e.state !== 'trap') return
    gs.enemies = gs.enemies.filter((x) => x.id !== e.id)
    gs.kills++
    gs.progressT = gs.levelT // a pop is progress — the stall price resets (#7607)
    if (byFlame) {
        // flame burns clean: no hatch — the fire is the power fantasy
        addScore(gs, CFG.flamePts, { kind: 'flameKill' })
        gs.events.push({ type: 'flameKill', x: e.x, y: e.y, pts: CFG.flamePts })
        releaseDrop(gs, e.x, e.y, gs.chain, b.letter)
    } else if (e.baby) {
        // The baby's own pay (#9484): a fixed bounty that keeps the chain
        // running, plus the generous dropper — a baby pop ALWAYS pays a
        // fruit on top (a letter in the bubble still rides along).
        gs.chain++
        addScore(gs, CFG.babyPay, { kind: 'babyPop' })
        gs.events.push({ type: 'babyPop', chain: gs.chain, pts: CFG.babyPay, x: e.x, y: e.y, kind: e.kind })
        if (b.letter) gs.items.push({ id: gs._nextId++, kind: 'letter', ch: b.letter, x: e.x, y: e.y, vy: 0, life: CFG.letterLife, grounded: false })
        gs.items.push({ id: gs._nextId++, kind: 'fruit', fruit: (gs.kills + gs.seed) % FRUITS.length, x: e.x, y: e.y, vy: 0, life: CFG.fruitLife, grounded: false })
    } else {
        gs.chain++
        // per-enemy pay: the harder the family, the more the pop is worth
        const pts = chainPay(gs.chain - 1, BASE_PAY[e.kind] ?? BASE_PAY.zenchan)
        addScore(gs, pts, { kind: 'pop', chain: gs.chain })
        gs.events.push({ type: 'pop', chain: gs.chain, pts, x: e.x, y: e.y, kind: e.kind })
        releaseDrop(gs, e.x, e.y, gs.chain, b.letter)
        // The hatch (#9484): the arcade's signature loop — trap, pop, baby,
        // item. The baby is a NEW enemy (fresh id: the pop proof's "roster
        // lost it" law still holds), and it never hatches a second stage.
        hatchBaby(gs, e, b.x, b.y)
    }
}

// The hatch (#9484): popping a trapped adult leaves its baby at the pop
// spot. The baby is a fresh enemy — smaller, quicker, and never a second
// stage. Walkers fall from the pop point by the item's own gravity law
// (landSurface) and patrol the span they land on; floaters keep the sweep
// at a dampened reach. A baby trapped mid-fall keeps falling once the
// bubble lets it go — the fall flag outlives the trap state.
function hatchBaby(gs, e, x, y) {
    if (e.kind === 'boss' || e.baby) return
    const float = e.kind === 'pulppul'
    const bx = clamp(x, half, W - half)
    const by = clamp(y, FIELD_Y0 + 12, H - 12)
    const baby = {
        id: gs._nextId++, kind: e.kind,
        x: bx, y: by,
        dir: e.dir || 1, state: float ? 'float' : 'walk',
        trapT: 0, angry: false, angryUntil: 0, snail: false, hp: 1,
        // The landing span is priced at hatch (#9484): the fall is purely
        // vertical, so the platform below is knowable — the planner never
        // sees a spanless walker mid-air. Landing re-derives the same value.
        span: float ? null : predictLanding(gs, bx, by + 8),
        phase: (e.phase + 97) % 256, diveT: 0, hot: false, hotSince: 0,
        // home drives the escape restore (home ? walk : float): a walker
        // baby always has one, a floater never does
        home: float ? null : { x: bx, y: by },
        baby: true, falling: !float, vy: float ? 0 : -0.6,
        // The hatch grace (#9484): a baby that pops out AT the popper's own
        // position must not kill on the hatch tick — the same 90-tick
        // non-lethal window the player's spawn carries (invuln: 90), flashed
        // on screen so the window is visible, not hidden.
        grace: CFG.babyGrace,
    }
    gs.enemies.push(baby)
    gs.events.push({ type: 'hatch', id: baby.id, kind: e.kind, x: baby.x, y: baby.y })
}

// The landing span, priced from the hatch point (#9484): the fall is vertical
// (x never changes), so the surface the baby lands on is the highest platform
// top below its hatch feet — the same law landSurface enforces, predicted one
// step ahead so a falling baby is never a spanless walker to the planner.
function predictLanding(gs, x, feet0) {
    let surf = null
    for (const p of gs.lv.platforms) {
        if (x >= p.c0 * CELL - 2 && x <= (p.c1 + 1) * CELL + 2) {
            const top = platTop(p.row)
            if (top >= feet0 - 2 && (surf === null || top < surf)) surf = top
        }
    }
    if (surf === null) return { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }
    return gs.lv.platforms.find((p) => platTop(p.row) === surf &&
        x >= p.c0 * CELL - 2 && x <= (p.c1 + 1) * CELL + 2) || { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }
}

function releaseDrop(gs, x, y, chain, letter) {
    if (letter) gs.items.push({ id: gs._nextId++, kind: 'letter', ch: letter, x, y, vy: 0, life: CFG.letterLife, grounded: false })
    if (chain >= 9 && chain % 2 === 1) gs.items.push({ id: gs._nextId++, kind: 'lightning', x, y: y - 10, vy: 0, life: 420, grounded: false })
    else if (chain >= 4 && gs.kills % 2 === 0) {
        const pw = POWERS[Math.min(7, chain)]
        if (!gs.items.some((it) => it.kind === 'power' && it.power === pw)) {
            gs.items.push({ id: gs._nextId++, kind: 'power', power: pw, x, y: y - 10, vy: 0, life: CFG.powerLife, grounded: false })
        }
    } else {
        const fk = (gs.kills + gs.seed) % FRUITS.length
        gs.items.push({ id: gs._nextId++, kind: 'fruit', fruit: fk, x, y, vy: 0, life: CFG.fruitLife, grounded: false })
    }
}

function enemyTouch(gs, e, b) {
    return Math.abs(e.x - b.x) < b.r + 7 && Math.abs(e.y - b.y) < 14
}

function updateBubbles(gs) {
    for (const b of gs.bubbles) {
        if (!b.trapped) b.life--
        if (b.kind === 'flame') {
            b.x += b.vx
            if (b.x < half || b.x > W - half) b.life = 0
            for (const e of gs.enemies) {
                if (e.state === 'trap' || b.hitIds.includes(e.id)) continue
                const hitR = e.kind === 'boss' ? 18 : 9
                if (Math.abs(e.x - b.x) < hitR + 5 && Math.abs(e.y - b.y) < 14) {
                    b.hitIds.push(e.id)
                    if (e.kind === 'boss') hitBoss(gs, e, 1)
                    else killByFlame(gs, e)
                }
            }
            for (const o of gs.bubbles) if (o !== b && o.trapped && !o.dead && Math.abs(o.x - b.x) < o.r + 6 && Math.abs(o.y - b.y) < 14) popTrapped(gs, o, true)
            continue
        }
        b.r = Math.min(b.max, b.r + CFG.bubbleGrow)
        if (b.trapped) {
            b.vy = CFG.floatV
            // The wobble rides the CAVE clock and the per-level fire index
            // (#7607 stage 8, completing #7395's law): every entry into a
            // cave — and every retry after a death — presents the same
            // flight. The global id only backs hand-laid bubbles (tests).
            b.vx = Math.sin((gs.levelT + (b.wob ?? b.id) * 31) / 34) * 0.28
            if (b.y < FIELD_Y0 + 18) { b.y = FIELD_Y0 + 18; b.vy = 0 }
            const e = gs.enemies.find((x) => x.id === b.trapped)
            if (!e) { b.dead = true; continue }
            e.x = b.x; e.y = b.y
            e.trapT++
            if (e.trapT >= CFG.escapeTicks) {
                b.dead = true
                e.state = e.home ? 'walk' : 'float'
                if (e.kind === 'pulppul') e.state = 'float'
                e.angry = true
                e.angryUntil = gs.levelT + CFG.angryTicks
                gs.chain = 0
                gs.events.push({ type: 'escape', id: e.id, x: e.x, y: e.y })
                continue
            }
        } else {
            if (b.life < 50) b.r = Math.max(0, b.r - CFG.bubbleGrow * 1.6)
        }
        b.x += b.vx
        b.y += b.vy
        // the cave is boxed in: thick side walls bounce bubbles back into the
        // field (damped), and the ceiling under the HUD does the same — a
        // trapped bubble at the ceiling so drifts along it, arcade style
        if (b.x < b.r + half) { b.x = b.r + half; if (b.vx < 0) b.vx = -b.vx * 0.5 }
        if (b.x > W - b.r - half) { b.x = W - b.r - half; if (b.vx > 0) b.vx = -b.vx * 0.5 }
        if (b.y < FIELD_Y0 + b.r) { b.y = FIELD_Y0 + b.r; if (b.vy < 0) b.vy = -b.vy * 0.3 }
        if (b.r <= 0) {
            b.dead = true
            if (b.letter) gs.items.push({ id: gs._nextId++, kind: 'letter', ch: b.letter, x: b.x, y: b.y, vy: 0, life: CFG.letterLife, grounded: false })
            if (b.trapped) {
                const e = gs.enemies.find((x) => x.id === b.trapped)
                if (e) {
                    e.state = e.kind === 'pulppul' ? 'float' : 'walk'
                    e.angry = true
                    e.angryUntil = gs.levelT + CFG.angryTicks
                    gs.chain = 0
                    gs.events.push({ type: 'escape', id: e.id, x: e.x, y: e.y })
                }
            }
            continue
        }
        // max-size bubbles block the players' walk
        if (b.r >= b.max - 0.5 && !b.trapped) {
            for (const p of gs.players) {
                if (p.deadT > 0) continue
                if (Math.abs(p.y - b.y) < 12 && Math.abs(p.x - b.x) < b.r + 7 && p.vx !== 0 && Math.sign(p.vx) === Math.sign(b.x - p.x)) {
                    p.x = clamp(b.x - Math.sign(b.x - p.x) * (b.r + 7), half, W - half)
                    p.vx = 0
                }
            }
        }
        // free enemy into a bubble
        if (!b.trapped) {
            const boss = gs.enemies.find((e) => e.kind === 'boss')
            if (boss && Math.abs(boss.x - b.x) < 18 + b.r && Math.abs(boss.y - b.y) < 18) {
                hitBoss(gs, boss, 1)
                b.dead = true
                continue
            }
            for (const e of gs.enemies) {
                if (e.state === 'trap' || e.kind === 'boss') continue
                if (enemyTouch(gs, e, b)) {
                    if (b.kind === 'water' || b.r >= b.max * 0.6) {
                        b.trapped = e.id
                        e.state = 'trap'
                        e.trapT = 0
                        e.angryPrev = e.angry
                        gs.progressT = gs.levelT // a trap is progress too (#7607)
                        gs.events.push({ type: 'trap', id: e.id, kind: e.kind, x: e.x, y: e.y })
                    }
                    break
                }
            }
        }
        // player pops (trapped = kill; free = harmless pop)
        if (!b.dead) {
            for (const p of gs.players) {
                if (p.deadT > 0) continue
                if (Math.abs(p.x - b.x) < b.r + CFG.popR - 4 && Math.abs(p.y - b.y) < 13) {
                if (b.trapped) { popTrapped(gs, b, false); break }
                b.dead = true
                if (b.letter) gs.items.push({ id: gs._nextId++, kind: 'letter', ch: b.letter, x: b.x, y: b.y, vy: 0, life: CFG.letterLife, grounded: false })
                gs.events.push({ type: 'popFree', x: b.x, y: b.y })
                break
                }
            }
        }
    }
    gs.bubbles = gs.bubbles.filter((b) => !b.dead && b.life > 0)
}

function killByFlame(gs, e) {
    gs.enemies = gs.enemies.filter((x) => x.id !== e.id)
    gs.kills++
    addScore(gs, CFG.flamePts, { kind: 'flameKill' })
    gs.events.push({ type: 'flameKill', x: e.x, y: e.y, pts: CFG.flamePts, kind: e.kind })
    releaseDrop(gs, e.x, e.y, 1, null)
}

function hitBoss(gs, e, n) {
    e.hp -= n
    addScore(gs, CFG.bossHitPts, { kind: 'bossHit' })
    gs.events.push({ type: 'bossHit', id: e.id, hp: e.hp, x: e.x, y: e.y })
    if (e.hp <= 0) {
        gs.enemies = gs.enemies.filter((x) => x.id !== e.id)
        gs.kills++
        addScore(gs, BOSS_POINTS, { kind: 'bossKill' })
        gs.events.push({ type: 'bossKill', x: e.x, y: e.y, pts: BOSS_POINTS })
        for (let i = 0; i < 6; i++) gs.items.push({ id: gs._nextId++, kind: 'fruit', fruit: i % FRUITS.length, x: clamp(e.x + (i - 3) * 14, half, W - half), y: e.y, vy: -1 - (i % 3) * 0.4, life: CFG.fruitLife, grounded: false })
    }
}

// ---------------------------------------------------------------- enemies ----
function updateEnemies(gs) {
    for (const e of gs.enemies) {
        if (e.state === 'trap') continue
        // The hatch grace ticks down only while the baby is loose (#9484) —
        // a trapped baby keeps its window until the bubble lets it go.
        if (e.baby && e.grace > 0) e.grace--
        // The burst ends by law (#7335): one calm event at the deadline,
        // then the enemy moves and reads as the enemy it was before.
        // Hand-built enemies without a deadline keep the old permanent
        // anger (bobcheck rigs); the sim's own enemies always book one.
        if (e.angry && e.angryUntil && gs.levelT >= e.angryUntil) {
            e.angry = false
            gs.events.push({ type: 'calm', id: e.id, x: e.x, y: e.y })
        }
        const speedMul = e.angry ? CFG.angryMul : 1
        if (e.baby && e.falling) {
            // The hatch fall (#9484): gravity to the surface below — the
            // item's own law — then the landing span takes the patrol.
            e.vy = Math.min(2.4, e.vy + 0.18)
            const prevFeet = e.y + 8
            e.y += e.vy
            const surf = e.vy >= 0 ? landSurface(gs, e.x, prevFeet, e.y + 8) : null
            if (surf !== null || e.y >= H - 8) {
                e.y = (surf !== null ? surf : H) - 8
                e.vy = 0
                e.falling = false
                e.span = gs.lv.platforms.find((p) => surf !== null && platTop(p.row) === surf &&
                    e.x >= p.c0 * CELL - 2 && e.x <= (p.c1 + 1) * CELL + 2) || { row: FLOOR_ROW, c0: 0, c1: COLS - 1 }
            }
        } else if (e.state === 'float') {
            // the sweep rides the CAVE clock (#7395): same entry, same sweep;
            // a baby pulppul sweeps the same shape at a dampened reach (#9484)
            const damp = e.baby ? 0.6 : 1
            e.x += Math.cos((gs.levelT + e.phase) / (e.angry ? 46 : 64)) * (e.angry ? 1.3 : 0.75) * damp
            e.y += Math.sin((gs.levelT + e.phase) / (e.angry ? 30 : 52)) * (e.angry ? 0.85 : 0.55) * damp
            if (e.x < half) e.x = half
            if (e.x > W - half) e.x = W - half
            e.y = clamp(e.y, FIELD_Y0 + 12, H - 12)
        } else if (e.state === 'boss') {
            e.diveT++
            const dx = gs.players[0] && gs.players[0].deadT === 0 ? gs.players[0].x : W / 2
            e.x += clamp(dx - e.x, -1, 1) * 0.9
            const ty = platTop(3) - 8 + Math.sin(e.diveT / 47) * 30 + (Math.sin(e.diveT / 131) > 0.8 ? 60 : 0)
            e.y += clamp(ty - e.y, -CFG.bossDiveSpd, CFG.bossDiveSpd)
            e.x = clamp(e.x, 20, W - 20)
        } else {
            // walker / snail
            const waterTop = gs.lv.water ? H - CELL : H + 1
            const wasSnail = e.snail
            // The gouyu (#8713) is the snail rule's one named exception: the
            // water-fish homage walks the shallows at its full patrol speed
            // while every other walker wears the shell. Its 0.55 is the
            // ternary default at every planner projection site, so the
            // exception needs no planner edit — and it carries no charge, no
            // hunt and no pause, the three shapes #7738 proved are walls.
            e.snail = e.kind !== 'pulppul' && e.kind !== 'gouyu' && e.y + 8 > waterTop
            if (!wasSnail && e.snail) gs.events.push({ type: 'snail', id: e.id })
            // Monsta's switch (#7605): cold patrols, hot closes on the
            // player's column — still span-bound (walkers are pinned to
            // their row), so the hunt happens along its own floor. The
            // snail does not hunt: water slows it like everything else.
            let hunting = false
            if (e.kind === 'monsta' && !e.snail && !e.baby) {
                hunting = ((gs.levelT + e.phase) % (2 * CFG.monstaSwitch)) < CFG.monstaSwitch
                if (hunting !== e.hot) {
                    e.hot = hunting
                    e.hotSince = gs.levelT
                    gs.events.push({ type: 'monstaToggle', id: e.id, hot: hunting, x: e.x, y: e.y })
                }
            }
            let sp = e.baby ? CFG.babySpd : e.kind === 'tongling' ? 1.0 : hunting ? CFG.monstaSpd : 0.55
            if (e.snail) sp = 0.3
            sp *= speedMul
            if (e.kind === 'tongling' && !e.snail && !e.baby) {
                const p = nearestPlayer(gs, e)
                if (p && Math.abs(p.y - e.y) < 10 && Math.sign(p.x - e.x) === e.dir) sp = Math.max(sp, 1.7 * speedMul)
            }
            if (hunting) {
                const p = nearestPlayer(gs, e)
                if (p) e.dir = Math.sign(p.x - e.x) || e.dir
            }
            e.x += e.dir * sp
            const lo = e.span.c0 * CELL + half, hi = e.span.c1 * CELL + half
            if (e.x <= lo) { e.x = lo; e.dir = 1 }
            if (e.x >= hi) { e.x = hi; e.dir = -1 }
            e.y = e.snail ? H - 8 : platTop(e.span.row) - 8
            // walkers drop into the water line when the floor is water
            if (gs.lv.water && e.span.row >= FLOOR_ROW) e.y = H - 8
            // The baby hop (#9484): a small sim-owned bounce off the landing
            // surface — the frame draws what the sim moved, never a fake.
            if (e.baby && !e.snail) e.y -= Math.abs(Math.sin((gs.levelT + e.phase) / 8)) * 3
        }
        // deadly touch
        for (const p of gs.players) {
            if (p.deadT > 0 || p.invuln > 0) continue
            // a hatching baby is not yet deadly (#9484) — the window is
            // flashed on screen, and it matches the player's own spawn invuln
            if (e.baby && e.grace > 0) continue
            const hitR = e.kind === 'boss' ? 16 : 8
            if (Math.abs(p.x - e.x) < hitR + 6 && Math.abs(p.y - e.y) < 13) {
                killPlayer(gs, p, e.kind)
                return
            }
        }
    }
}

function nearestPlayer(gs, e) {
    let best = null, d = Infinity
    for (const p of gs.players) {
        if (p.deadT > 0) continue
        const dd = Math.hypot(p.x - e.x, p.y - e.y)
        if (dd < d) { d = dd; best = p }
    }
    return best
}

// ---------------------------------------------------------------- items ----
function updateItems(gs) {
    for (const it of gs.items) {
        it.life--
        if (!it.grounded) {
            it.vy = Math.min(2, (it.vy || 0) + 0.12)
            const prevFeet = it.y + 6 - it.vy
            it.y += it.vy
            const surf = landSurface(gs, it.x, prevFeet, it.y + 6)
            if (surf !== null && it.vy >= 0) { it.y = surf - 6; it.vy = 0; it.grounded = true }
            if (it.y > H - 6) { it.y = H - 6; it.vy = 0; it.grounded = true }
        }
        for (const p of gs.players) {
            if (p.deadT > 0 || it.eaten) continue
            if (Math.abs(p.x - it.x) < 11 && Math.abs(p.y - it.y) < 13) {
                it.eaten = true
                if (it.kind === 'fruit') {
                    // The decay law (#7378 bullet 2): the bonus is no longer
                    // flat until the fruit is gone — the it.life-- above
                    // already drained one tick, so the stage reads the life
                    // at pickup: full / half / quarter at the two-thirds and
                    // one-third marks of fruitLife. A fruit left lying costs
                    // the player up to 75% of its face value; grabbing it
                    // early is the whole point.
                    const stage = fruitStage(it.life, CFG.fruitLife)
                    const pts = FRUIT_POINTS[it.fruit % FRUIT_POINTS.length] / (2 ** stage)
                    addScore(gs, pts, { kind: 'fruit', fruit: FRUITS[it.fruit % FRUITS.length], stage })
                    gs.events.push({ type: 'fruit', pts, fruit: FRUITS[it.fruit % FRUITS.length], stage, x: it.x, y: it.y })
                } else if (it.kind === 'letter') {
                    gs.letterProg++
                    gs.events.push({ type: 'letter', ch: it.ch, prog: gs.letterProg })
                    if (gs.letterProg >= LETTERS.length) {
                        gs.lives = Math.min(CFG.maxLives, gs.lives + 1)
                        gs.letterProg = 0
                        gs.events.push({ type: 'extend' })
                    }
                } else if (it.kind === 'power') {
                    p.power = it.power
                    p.powerT = POWER_TICKS
                    gs.events.push({ type: 'power', power: it.power })
                } else if (it.kind === 'lightning') {
                    gs.events.push({ type: 'lightning' })
                    zap(gs)
                }
                break
            }
        }
    }
    gs.items = gs.items.filter((it) => !it.eaten && it.life > 0)
}

export function zap(gs) {
    const zapped = gs.enemies.filter((e) => e.state !== 'trap')
    gs.enemies = gs.enemies.filter((e) => e.state === 'trap')
    for (const e of zapped) {
        if (e.kind === 'boss') hitBoss(gs, e, CFG.bossHp)
        else {
            gs.kills++
            addScore(gs, 100, { kind: 'zap' })
            gs.events.push({ type: 'zapKill', id: e.id, x: e.x, y: e.y })
            releaseDrop(gs, e.x, e.y, 1, null)
        }
    }
    // von Blubba is unkillable — the lightning passes right through him
}

// ---------------------------------------------------------------- blubba ----
function updateBlubba(gs) {
    if (gs.levelPhase !== 'play') return
    // The linger clock — and everything derived from it (the HURRY UP!
    // warning, the arrival, the chase) — runs against STALLING, not
    // thinking: a live chain — a trapped bubble waiting for a pop — is the
    // player working, so the clock pauses. A stale chain counter alone is
    // not a chain, and never pauses the rush: lingering with nothing in the
    // air IS the stall Blubba exists to punish. The clock resumes the
    // moment the last trap is resolved (popped or escaped).
    if (!gs.bubbles.some((b) => b.trapped)) {
        gs.lingerT++
        if (!gs.blubbaWarned && gs.lingerT >= gs.blubbaNext - CFG.hurryTicks) {
            gs.blubbaWarned = true
            gs.events.push({ type: 'blubbaWarn' })
        }
        if (!gs.blubbas.length && gs.lingerT >= gs.blubbaNext) {
            gs.blubbas.push({ id: gs._nextId++, x: -12, y: FIELD_Y0 + 24 })
            gs.events.push({ type: 'blubba' })
        }
    }
    for (const b of gs.blubbas) {
        const p = nearestPlayer(gs, b)
        if (!p) continue
        const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1
        // The pressure curve (#7382): climb toward the cap on the stall
        // clock since arrival — the clock pauses with a live chain, so the
        // ramp pauses with it. b.spd / b.dx / b.dy ride for the renderer's
        // tell (speed lines against the heading, the heated core); the sim
        // owns the number, the frame never fakes one.
        const chaseT = Math.max(0, gs.lingerT - gs.blubbaNext)
        const ramp = Math.min(1, chaseT / CFG.blubbaRampTicks)
        const spd = CFG.blubbaSpd + (CFG.blubbaRampCap - CFG.blubbaSpd) * ramp
        b.spd = spd
        b.dx = dx / d
        b.dy = dy / d
        if (!gs.blubbaHeated && ramp >= 0.5) {
            gs.blubbaHeated = true
            gs.events.push({ type: 'blubbaHeat' })
        }
        b.x += (dx / d) * spd
        b.y += (dy / d) * spd
        if (p.invuln <= 0 && d < 12) killPlayer(gs, p, 'blubba')
    }
}

// ---------------------------------------------------------------- shop ----
function shopBuy(gs) {
    const it = SHOP_ITEMS[gs.shopCursor]
    if (!it) return
    const power = it.id === 'speed' ? 'green' : it.id === 'flame' ? 'red' : null
    // one pending power at a time (they share the p.power slot); the shield
    // is its own slot. A blocked purchase is DENIED, never charged.
    const blocked = power ? !!gs.pendingPower : !!gs.pendingShield
    if (blocked || gs.coins < it.cost) {
        gs.events.push({ type: 'shopDeny', item: it.id })
        return
    }
    gs.coins -= it.cost
    gs.coinsSpent += it.cost
    if (power) gs.pendingPower = power
    else gs.pendingShield = true
    gs.events.push({ type: 'shopBuy', item: it.id, cost: it.cost })
}

// ---------------------------------------------------------------- death ----
function killPlayer(gs, p, how) {
    if (p.deadT > 0 || gs.end || gs.levelPhase !== 'play') return
    // The shop shield (#7378) absorbs one hit: no death, no life lost — the
    // deaths/lives conservation pins never see it — and the invuln window
    // keeps the next hit from chaining through the break.
    if (p.shield) {
        p.shield = false
        p.invuln = CFG.invuln
        gs.events.push({ type: 'shieldBreak', how })
        return
    }
    p.deadT = CFG.respawn
    gs.lives--
    gs.events.push({ type: 'death', how, lives: gs.lives })
}

function postUpdate(gs) {
    let anyAlive = false
    for (const p of gs.players) {
        if (p.deadT > 0) {
            p.deadT--
            if (p.deadT === 0) {
                if (gs.lives <= 0) { gs.end = 'over'; return }
                // the screen restarts (classic): enemies and board come back,
                // score and letters stay
                const keepScore = gs.score, keepLetters = gs.letterProg, keepLives = gs.lives
                startLevel(gs, gs.level)
                gs.score = keepScore; gs.letterProg = keepLetters; gs.lives = keepLives
                gs.events.push({ type: 'screenReset' })
                return
            }
        } else anyAlive = true
    }
    if (!anyAlive && gs.lives <= 0) gs.end = 'over'
}

// ---------------------------------------------------------------- step ----
export function step(gs, inputs) {
    gs.tick++
    if (gs.end) return gs
    const arr = Array.isArray(inputs) ? inputs : [inputs || {}]

    if (gs.levelPhase === 'clear') {
        gs.phaseT--
        if (gs.phaseT <= 0) {
            // The win check stays HERE: the last cave wins straight from the
            // countdown — the shop never opens on the final level.
            if (gs.level + 1 >= LEVEL_COUNT) { gs.end = 'win'; gs.events.push({ type: 'win' }); return gs }
            gs.levelPhase = 'shop'
            gs.phaseT = CFG.shopPause
            gs.shopCursor = 0
            gs.events.push({ type: 'shop', level: gs.level + 1 })
        }
        return gs
    }

    // The shop (#7378 bullet 1): spend the door's coins on buffs for the
    // next cave. The countdown auto-advances — buying is optional, never a
    // stall. Up/down are HELD keys in the shell, so the cursor rides its own
    // edge tracking; fire arrives edge-triggered from the shell (fEdge).
    if (gs.levelPhase === 'shop') {
        const inp = arr[0] || {}
        const upEdge = !!inp.up && !gs.shopPrevUp
        const downEdge = !!inp.down && !gs.shopPrevDown
        gs.shopPrevUp = !!inp.up
        gs.shopPrevDown = !!inp.down
        if (upEdge) gs.shopCursor = (gs.shopCursor + SHOP_ITEMS.length - 1) % SHOP_ITEMS.length
        if (downEdge) gs.shopCursor = (gs.shopCursor + 1) % SHOP_ITEMS.length
        if (inp.fire) shopBuy(gs)
        gs.phaseT--
        if (gs.phaseT <= 0) startLevel(gs, gs.level + 1)
        return gs
    }

    postUpdate(gs)
    if (gs.end) return gs
    // the cave clock advances only while the cave is simulated — and AFTER
    // postUpdate, so a screen-reset tick (startLevel re-laid the level,
    // levelT=0) moves the enemies at levelT=1 exactly like a fresh entry:
    // every entry into a cave, and every retry, presents the same sweep.
    gs.levelT++
    for (let i = 0; i < gs.players.length; i++) updatePlayer(gs, gs.players[i], arr[i] || {})
    updateBubbles(gs)
    updateEnemies(gs)
    if (gs.end) return gs
    updateItems(gs)
    updateBlubba(gs)

    // door
    const cleared = gs.enemies.length === 0
    if (cleared && !gs.door.open) {
        gs.door.open = true
        addScore(gs, LEVEL_BONUS(gs.level), { kind: 'levelBonus' })
        gs.events.push({ type: 'doorOpen', level: gs.level + 1, pts: LEVEL_BONUS(gs.level) })
        // The shop wallet pays on the door (#7378): LEVEL_BONUS/100 =
        // 2 x (level+1) coins, a non-'score' event the ledger pins never see.
        const coins = LEVEL_BONUS(gs.level) / 100
        gs.coins += coins
        gs.coinsEarned += coins
        gs.events.push({ type: 'coinsEarn', n: coins, level: gs.level + 1 })
    }
    if (gs.door.open) {
        for (const p of gs.players) {
            if (p.deadT > 0) continue
            if (Math.abs(p.x - gs.door.x) < 12 && Math.abs(p.y - gs.door.y) < 18) {
                gs.levelPhase = 'clear'
                gs.phaseT = CFG.clearPause
                // the buff lives the cave it was bought for (#7378): the door
                // wipes the pending flags, so the next shop starts clean
                gs.pendingPower = null
                gs.pendingShield = false
                gs.events.push({ type: 'levelClear', level: gs.level + 1 })
                break
            }
        }
    }
    return gs
}

// ---------------------------------------------------------------- hash ----
export function stateHash(gs) {
    const parts = [
        gs.tick, gs.level, gs.lives, gs.score, gs.chain, gs.letterProg, gs.kills, gs.end || '-', gs.levelPhase, gs.coins, gs.pendingPower || '', gs.pendingShield ? 'SHLD' : '',
        ...gs.players.map((p) => `${p.id}${p.x.toFixed(2)},${p.y.toFixed(2)}${p.onGround ? 'G' : ''}${p.power || ''}${p.shield ? 'S' : ''}${p.deadT}`),
        ...gs.bubbles.map((b) => `${b.id}${b.kind}${b.x.toFixed(1)},${b.y.toFixed(1)}r${b.r.toFixed(1)}t${b.trapped || 0}${b.letter || ''}`),
        ...gs.enemies.map((e) => `${e.id}${e.kind}${e.state}${e.x.toFixed(1)},${e.y.toFixed(1)}d${e.dir}${e.angry ? 'A' : ''}${e.snail ? 'S' : ''}${e.baby ? 'B' : ''}${e.falling ? 'F' : ''}${e.baby && e.grace > 0 ? 'g' : ''}h${e.hp}${e.trapT}`),
        ...gs.items.map((it) => `${it.id}${it.kind}${it.x.toFixed(1)},${it.y.toFixed(1)}l${it.life}`),
        ...gs.blubbas.map((b) => `${b.id}${b.x.toFixed(1)},${b.y.toFixed(1)}`),
        gs.door.open ? 'DOOR' : '-',
    ]
    return fnv(parts.join('|'))
}

export function clone(gs) {
    const c = JSON.parse(JSON.stringify(gs))
    if (c.lv) c.lv._g = null // the planner graph cache is a Map — rebuild, don't stringify
    return c
}
