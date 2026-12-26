// PLANNER — the autopilot. It walks a BFS route per macro-phase on the REAL
// grid (real pots, real blocks, real doors), fights by swinging at anything
// aligned within reach, tanks the boss room, and stops with a reason. plan()
// runs the real sim and records the tick stream; the attract demo replays it
// and scripts/zeldacheck.mjs re-runs it as the winnability proof (slack too).

import { makeGame, step, CFG } from './sim.js'
import { TILE, COLS, ROWS, PLAY_H, screenOf, at, isWall } from './world.js'

const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

// WALK-PAST set (11283): octoroks, blue octoroks and moblins are ranged —
// they patrol and fire aimed rocks/spears and never close to be duelled.
// Fighting one is standing in a firing line: the exact-window duel chases a
// target that never enters the blade arc, the close-combat fallback swings at
// air, and the rocks chip the hearts down (phase 8 SHOP YARD bled h=6 to 0
// against two octoroks; the death respawn broke the route). A player sidesteps
// the rocks — the dodge branch below owns that — and walks past; so does the
// planner. Aquamentus owns the boss room's middle band: the ph.boss branch
// runs it, and duelling it is suicide.
const SHOOTERS = new Set(['octorok', 'blueoc', 'aquamentus'])
const isShooter = (t) => SHOOTERS.has(t) || t.startsWith('mob')

function walkable(s, c, r) {
    const scr = screenOf(s.scr)
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false
    const ch = at(scr, c, r)
    if (ch === 'B' || ch === 'p') return false
    if (ch === 'T' && !s.flags.crack) return false
    if (isWall(ch, scr.kind)) return false
    if (s.pots.some((p) => p.c === c && p.r === r && !p.smashed)) return false
    return true
}

function bfs(s, tc, tr) {
    const seen = new Set(); const q = []
    let sc = Math.floor((s.px + 8) / TILE); const sr = Math.floor((s.py + 10) / TILE)
    if (!walkable(s, sc, sr)) {
        // the edge nudge can park the box against a wall tile; hop to the
        // nearest open tile rather than declaring the world unroutable
        const cand = [[sc - 1, sr], [sc + 1, sr], [sc, sr - 1], [sc, sr + 1]].find(([c, r]) => walkable(s, c, r))
        if (!cand) return null
        sc = cand[0]
    }
    q.push([sc, sr]); seen.add(sc + ',' + sr)
    const from = {}
    while (q.length) {
        const [c, r] = q.shift()
        if (c === tc && r === tr) {
            const path = []; let k = tc + ',' + tr
            while (k !== sc + ',' + sr) { path.unshift(k.split(',').map(Number)); k = from[k] }
            return path
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nc = c + dx; const nr = r + dy
            if (seen.has(nc + ',' + nr) || !walkable(s, nc, nr)) continue
            seen.add(nc + ',' + nr); from[nc + ',' + nr] = c + ',' + r
            q.push([nc, nr])
        }
    }
    return null
}

export function makePlanner(_opts = {}) {
    let phase = 0
    let path = null
    let stuck = 0
    const brain = makeBrain()
    const dist = (s, e) => Math.max(Math.abs(e.x - s.px), Math.abs(e.y - s.py))
    const SPAN = { up: [0, 15], down: [0, 15], left: [0, ROWS - 1], right: [0, ROWS - 1] }
    const edgeOf = (s) => {
        const scr = screenOf(s.scr)
        const near = (span, v) => v >= span[0] && v <= span[1]
        const cc = Math.floor((s.px + 8) / TILE); const cr = Math.floor((s.py + 10) / TILE)
        for (const d of ['up', 'down', 'left', 'right']) {
            const e = scr[d]
            if (!e) continue
            const span = e.cols || e.rows || SPAN[d]
            if (d === 'up' && cr <= 1 && near(span, cc)) return 'up'
            if (d === 'down' && cr >= ROWS - 2 && near(span, cc)) return 'down'
            if (d === 'left' && cc <= 1 && near(span, cr)) return 'left'
            if (d === 'right' && cc >= COLS - 2 && near(span, cr)) return 'right'
        }
        return null
    }
    let lastPx = 0; let lastPy = 0; let lastInp = null
    let winPx = 0; let winPy = 0; let winT = 0
    let lastScr = '1,1'
    let noExit = null
    let noExitT = 0
    let wig = 0
    let bombArmed = false
    let duelPress = -99 // tick of the last duel swing press (edge + cooldown)
    let crackWait = 0
    let fail = null
    const PH = [
        { at: '1,1', to: [12, 4] },
        { at: 'CAVE_SWORD', to: [6, 5], talk: 'sword' },
        { at: 'CAVE_SWORD', exit: true },
        { at: '1,1', to: [5, 8] },
        { at: '1,1', to: [14, 1] },
        { at: '1,1', to: [6, 10] },
        { at: '1,2', to: [6, 6] },
        { at: '1,2', to: [0, 6] },
        { at: '0,2', to: [8, 3] },
        { at: '0,2', to: [5, 1], buy: true },
        { at: 'SHOP', to: [6, 3], talk: 'buy' },
        { at: 'SHOP', exit: true },
        { at: '0,2', to: [15, 6], go: 'r' },
        { at: '1,2', to: [6, 0] },
        { at: '1,1', to: [3, 6] },
        { at: '1,1', to: [0, 6] },
        { at: '0,1', to: [4, 2], bomb: true },
        { at: '0,1', to: [4, 0], crack: true },
        { at: 'CAVE_BOMBS', to: [6, 3], talk: 'bombs' },
        { at: 'CAVE_BOMBS', exit: true },
        { at: '0,1', to: [8, 0] },
        { at: '0,0', to: [15, 5] },
        { at: '1,0', to: [7, 0] },
        { at: 'D0', to: [10, 5] },
        { at: 'D0', to: [8, 0] },
        { at: 'D1', to: [6, 6] },
        { at: 'D1', push: true },
        { at: 'D1', to: [15, 4] },
        // #11283: `to` is the afterlife of the dash — the boss branch owns the
        // room while the aquamentus lives (wait for the head, run the top row),
        // but the fight branch can kill it first, and a phase with no target
        // leaves the bot standing in the boss room while the triforce sits at
        // (4,2). Once the boss is down the walk branch inherits the pedestal.
        { at: 'D2', boss: true, to: [4, 2] },
    ]

    return {
        done: () => fail,
        dbg: () => ({ phase, path: path && path.slice(0, 3), stuck, wig }),
        decide(s) {
            const inp = this._decide(s)
            lastInp = inp.r ? 'r' : inp.l ? 'l' : inp.u ? 'u' : inp.d ? 'd' : null
            return inp
        },
        _decide(s) {
            const inp = { u: false, d: false, l: false, r: false, a: false, b: false }
            if (s.end || s.trans) return inp
            void 0
            if (s.scr !== PH[phase].at) {
                if (PH[phase + 1] && PH[phase + 1].at === s.scr) {
                    phase++; path = null
                    // A screen change is a teleport, and the detectors were blind
                    // through the wipe (and any talk/exit hold): the NET window's
                    // anchor is from the old screen, so a visit that ends where it
                    // started reads as "never moved" and fires a pointless escape
                    // dance — which can then walk the bot back through the door it
                    // just came out of (#11283: the shop exit placement landed
                    // inside the old window's 2 px and the dance re-entered the
                    // shop, killing the route at phase 12). Restart every piece of
                    // escape state fresh on the new screen; the edge guard below
                    // still owns noExit.
                    stuck = 0; wig = 0; winT = 0
                }
                else { fail = `phase ${phase} (${PH[phase].at}) saw ${s.scr}`; return inp }
            }
            const ph = PH[phase]

            // talk: mash A until the gift is booked
            if (ph.talk && s.talk) {
                if (ph.talk === 'buy' && !s.prevATalk && s.talk.i >= s.talk.lines.length - 1 && !s.flags.bought && s.rupees < s.price) {
                    fail = `BROKE: ${s.rupees}/${s.price} rupees`; return inp
                }
                s.prevATalk = !!inp.a
                inp.a = s.tick % 7 < 2; return inp
            }
            if (ph.talk && !s.talk) {
                const got = ph.talk === 'sword' ? s.flags.swordTaken : ph.talk === 'bombs' ? s.flags.bombsTaken : s.flags.bought
                if (got) { phase++; path = null; brain.reset(); s.prevATalk = false; return inp }
            }
            if (ph.exit) {
                // the shopkeeper re-offers as long as you stand in his range —
                // close the chat with A, then walk out of earshot
                if (s.talk) { inp.a = s.tick % 7 < 2; return inp }
                inp.d = true; return inp
            }
            if (ph.crack) {
                if (!s.flags.crack) { crackWait++; if (crackWait > 400) fail = 'crack never came' }
                // Walk to the cave mouth, don't just press u: the bomb's
                // knockback can leave the bot off-column, where u pins it
                // (#11283 — the run timed out here with the wall cracked).
                // The body's corner probes sit ±5 px from the center, so to
                // walk north into (4,0)='C' the whole body must fit inside
                // column 4: px in [61, 67). A center-column check alone lets
                // the bot sit at px=71 with its right corner probing the rock
                // at (5,0) — pinned forever under a wall it can already pass.
                const col = ph.to[0]
                if (s.px + 13 >= (col + 1) * TILE) { inp.l = true; return inp }
                if (s.px + 3 < col * TILE) { inp.r = true; return inp }
                inp.u = true
                return inp
            }

            // STUCK against last tick's motion request — measured per axis,
            // because a fight pocket at a boulder face wiggles px by ±1 and a
            // position-keyed detector resets itself on the boundary forever.
            const ddx = s.px - lastPx; const ddy = s.py - lastPy
            lastPx = s.px; lastPy = s.py
            // The escape dance is deliberate motion: counting it as "stuck"
            // makes the cure eat its own tail. The dance's blocked tail re-fires
            // stuck=13 before its 34 ticks finish (and the NET window sees the
            // closed loop's zero net), while wig > 0 decide() returns before
            // brain.tick — so the brain freezes and the pocket holds forever
            // (#11283: the graveyard tree pocket at (6,4) held the bot 28,000
            // ticks). Detectors pause for the dance; the window restarts when
            // the dance ends, so a re-plan that still cannot move gets caught
            // again — one that moved is measured on its own merits.
            if (wig === 0) {
                const wantX = lastInp === 'l' || lastInp === 'r'
                const wantY = lastInp === 'u' || lastInp === 'd'
                if ((wantX && Math.abs(ddx) < 0.4) || (wantY && Math.abs(ddy) < 0.4)) stuck++
                else stuck = 0
                // NET-displacement window: the per-axis detector above resets every
                // time a canceling shimmy swaps axes (d/u at a corner nets zero but
                // reads as "moved" per tick), so a stale-path pocket can hold the bot
                // frozen forever. Over any 24 ticks, a bot that has gained < 2px in
                // total is not going anywhere — force the stuck>12 escape below.
                if (winT === 0) { winT = s.tick; winPx = s.px; winPy = s.py }
                else if (s.tick - winT >= 24) {
                    if (Math.abs(s.px - winPx) + Math.abs(s.py - winPy) < 2) stuck = 13
                    winT = s.tick; winPx = s.px; winPy = s.py
                }
                if (stuck > 12) { stuck = 0; wig = 34; brain.drop(s); path = null }
            }

            // dodge: a projectile on a rail is a solved problem — step off the
            // rail, perpendicular to its travel. Predictive: every shot's
            // closest approach is computed; one landing inside the 10×12 hit
            // box pulls the bot to the side that clears it, and the step is
            // checked against the real collision box (±5 px corners, the same
            // probes tryMove uses) so a wall-blocked side flips to the open
            // one instead of pinning. Transition tiles (O/L/D/S/C) are refused
            // too: a sidestep must never trip a door. The old axis check read
            // a DIAGONAL shot's vertical proximity as a horizontal rail — in
            // D2 it stepped the bot UP into the wall above row 1 while
            // Aquamentus's aimed fan closed: pinned, point-blank, eaten
            // (#11283).
            const cx = s.px + 8; const cy = s.py + 10
            const scrD = screenOf(s.scr)
            // A step counts as open when the collision box stays off walls,
            // pots/blocks and transition tiles for the next 3 ticks. The
            // 3-tick horizon is the point: a one-tick check reads row 1 of D2
            // as open upward and the bot pins itself against the row-0 wall
            // (#11283's original death). Transition tiles (O/L doorways, C
            // cave, D door, S shop) are refused — a sidestep must never trip
            // a screen change.
            const stepOpen = (dx, dy) => {
                for (const t of [1, 3]) {
                    const x = cx + dx * CFG.spd * t; const y = cy + dy * CFG.spd * t
                    for (const [ox, oy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
                        const c = Math.floor((x + ox) / TILE); const r = Math.floor((y + oy) / TILE)
                        if (!walkable(s, c, r)) return false
                        const ch = at(scrD, c, r)
                        if (ch === 'O' || ch === 'L' || ch === 'D' || ch === 'S' || ch === 'C') return false
                        if (s.blocks.some((b) => b.c === c && b.r === r)) return false
                    }
                }
                return true
            }
            // The 1-tick sibling of stepOpen, for duel retreats: the dodge
            // needs a 3-tick horizon to clear a shot's path, but a retreat
            // only needs to not walk into a wall THIS tick. D1's tight 'xx'
            // corridors failed the 3-tick corner box in every direction and
            // the kiting retreat pinned — the bot stood point-blank and bled
            // on iframe contact hits (#11283). Same refusals (walls, blocks,
            // pots, doorways); only the horizon shrinks.
            const stepNow = (dx, dy) => {
                const x = cx + dx * CFG.spd; const y = cy + dy * CFG.spd
                for (const [ox, oy] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
                    const c = Math.floor((x + ox) / TILE); const r = Math.floor((y + oy) / TILE)
                    if (!walkable(s, c, r)) return false
                    const ch = at(scrD, c, r)
                    if (ch === 'O' || ch === 'L' || ch === 'D' || ch === 'S' || ch === 'C') return false
                    if (s.blocks.some((b) => b.c === c && b.r === r)) return false
                }
                return true
            }
            let dodgeDir = null; let dodgeScore = -Infinity
            for (const q of s.shots) {
                const vv = q.vx * q.vx + q.vy * q.vy
                if (!vv) continue
                const rx = q.x - cx; const ry = q.y - cy
                const ap = -(rx * q.vx + ry * q.vy) / vv // ticks until closest approach
                if (ap <= 0 || ap > 45) continue
                const ox = rx + q.vx * ap; const oy = ry + q.vy * ap
                // The sim hits only when BOTH axes are inside the box on the
                // same tick, so a shot missing EITHER axis at closest approach
                // is a pass-by — stepping for it is what made the bot dance at
                // harmless octorok rocks and stroll off its route (the && in
                // the first cut of this dodge). 1 px of slop covers the
                // discrete tick sampling around ap.
                if (Math.abs(ox) >= 11 || Math.abs(oy) >= 13) continue
                const m = CFG.spd * ap // px the bot covers by stepping now
                // perpendicular axis only — an along-rail step lets the shot
                // keep pace (or close head-on), so its clearance is a lie
                const horiz = Math.abs(q.vy) > Math.abs(q.vx)
                const need = horiz ? 10 : 12
                const cands = horiz
                    ? [['l', Math.abs(ox + m), -1, 0], ['r', Math.abs(ox - m), 1, 0]]
                    : [['u', Math.abs(oy + m), 0, -1], ['d', Math.abs(oy - m), 0, 1]]
                for (const [dir, clr, dx, dy] of cands) {
                    if (!stepOpen(dx, dy)) continue // a wall-side step pins; never choose it
                    const score = (clr >= need ? 1000 : 0) + clr
                    if (score > dodgeScore) { dodgeScore = score; dodgeDir = dir }
                }
            }
            if (dodgeDir) { inp[dodgeDir] = true; return inp }

            // fight: committed target, walked into real sword range.
            // Pinned (input demands motion, world says no) drops the fight and
            // wiggles free first - combat shoving the bot into a tree forever
            // is a planner bug, not a wall's fault.
            const edge = edgeOf(s)
            // wiggling "free" out of the edge you just walked through is just
            // a way to walk backwards onto the previous screen — but only
            // THAT edge. Guarding every edge killed the up-shimmy a boulder
            // corner needs, and the bot starved at range instead.
            const WDIR = { r: 'right', l: 'left', u: 'up', d: 'down' }
            if (s.scr !== lastScr) {
                const back = ['up', 'down', 'left', 'right'].find((d) => screenOf(s.scr)[d] && screenOf(s.scr)[d].to === lastScr)
                if (back) { noExit = back; noExitT = s.tick + 140 }
                lastScr = s.scr
            }
            const block = edge && edge === noExit && s.tick < noExitT ? edge : null
            if (wig > 0) {
                wig--
                // The dance is a closed loop by design — it shakes a fight grip,
                // it does not navigate. Restart the NET window when it ends so
                // the re-plan that follows is measured fresh; without this the
                // dance's zero net re-fires stuck=13 the tick the detectors
                // come back and the escape never completes (#11283).
                if (wig === 0) { winT = s.tick; winPx = s.px; winPy = s.py }
                const k = ['r', 'u', 'd', 'u'][(Math.floor(wig / 14)) % 4]
                if (WDIR[k] !== block) inp[k] = true
                return inp
            }
            const watch = new Set()
            if (path) for (const [c, r] of path.slice(0, 5)) watch.add(`${c},${r}`)
            const e = brain.tick(s, edge, dist, watch)
            // Kiting duel (#11283): the blade is only ACTIVE four ticks after
            // the press (swingDur 12, active while swing ∈ [4,8]) and a pure
            // chaser closes head-on at 1.8 px/tick — the old pulse grid fired
            // at window entry, so the arc came alive AFTER the enemy had
            // passed through the 12–30 px blade zone and sat inside the
            // contact box: D1's stalfos ate zero swings and the bot bled
            // h 8→0 on one contact hit per iframe cycle. It only ever worked
            // against enemies that did not close (the west-forest zol case).
            // The kite fixes the phase: press inside the 20–30 px band, keep
            // closing three ticks so the active frames land inside the arc,
            // then back out and re-open the gap. The gap never drops under
            // ~19 px (contact needs <12), so a duelling chaser lands nothing.
            const kite = (q) => {
                const dx = q.x - s.px; const dy = q.y - s.py
                // The sim's own boxes (swordBox/inBox): facing right hits when
                // the enemy core sits at dx in (5,31) with dy in (-12,15);
                // left mirrors x, down/up mirror y.
                const win =
                    dx > 5 && dx < 31 && dy > -12 && dy < 15 ? 'r' :
                    dx < -5 && dx > -31 && dy > -12 && dy < 15 ? 'l' :
                    dy > 5 && dy < 31 && dx > -12 && dx < 15 ? 'd' :
                    dy < -5 && dy > -31 && dx > -12 && dx < 15 ? 'u' : null
                const VEC = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }
                // The kite's oscillation is deliberate motion: every step it
                // produces restarts the NET window, so the stuck detector does
                // not read a healthy duel as a frozen pocket (#11283: the
                // 24-tick window fired mid-duel and the 34-tick escape dance
                // overrode the swings). A kite that produces NO motion lets
                // the window run — a genuinely pinned duel still gets the
                // dance.
                const step = (dir) => {
                    inp[dir] = true
                    winT = s.tick; winPx = s.px; winPy = s.py
                }
                if (win) {
                    const g = (win === 'r' || win === 'l') ? Math.abs(dx) : Math.abs(dy)
                    if (g >= 20) {
                        // press band: the step closes the gap AND sets the
                        // facing the press needs (the sim moves before it
                        // checks the sword); A is edge-triggered, so the
                        // 13-tick cooldown is one swing per arc, no more.
                        // A blocked approach does not push the wall — stand;
                        // the chaser closes on its own and the arc reopens
                        // in its own time.
                        const [vx, vy] = VEC[win]
                        if (stepNow(vx, vy)) {
                            step(win)
                            if (s.tick - duelPress >= 13) { inp.a = true; duelPress = s.tick }
                        }
                        return
                    }
                    // Under the band: the arc is armed (or busy) — back out
                    // and re-open the gap. The 1-tick check (stepNow): a
                    // retreat only needs to not walk into a wall THIS tick;
                    // the dodge's 3-tick corner box pinned every retreat in
                    // D1's tight corridors (#11283). Doorways stay refused —
                    // a retreat that trips the entry door loses the room and
                    // the phase with it.
                    const away = win === 'r' ? 'l' : win === 'l' ? 'r' : win === 'u' ? 'd' : 'u'
                    const perp = win === 'r' || win === 'l' ? ['u', 'd'] : ['l', 'r']
                    for (const dir of [away, ...perp]) {
                        const [vx, vy] = VEC[dir]
                        if (stepNow(vx, vy)) { step(dir); return }
                    }
                    return // truly pinned: stand — the iframe buys a re-plan
                }
                // Outside the arc: reposition toward the enemy on the
                // dominant axis — the step closes and sets a facing for the
                // next window entry. Inside the overlap dead cross (both
                // offsets under the windows) step vertically out instead:
                // the chaser follows, and a vertical window opens as it
                // closes.
                if (Math.abs(dx) > Math.abs(dy) && !(Math.abs(dx) <= 6 && Math.abs(dy) <= 14)) {
                    if (dx > 0) step('r'); else step('l')
                } else {
                    if (dy > 0) step('d'); else step('u')
                }
            }
            // SWARM RETREAT: two or more within howling range means the road,
            // not the duel. Kill nothing that is not already inside the sword
            // arc; a player backs out of a mob and picks them off after.
            // #11283: melee-only count — a patrolling shooter occupies space but
            // does not converge; counting it starved the duel against the one
            // stalfos that WAS closing (D1: the moblin held near2 at 2 while the
            // stalfos chipped h 8→0).
            const near2 = s.enemies.filter((q) => !isShooter(q.type) && dist(s, q) < 60).length
            if (e && s.flags.sword && near2 < 2 && !isShooter(e.type)) {
                brain.advanced()
                kite(e)
                return inp
            }
            // CLOSE-COMBAT FALLBACK (11283): ban-independent. The brain's 600-tick
            // drop() ban is for "I cannot REACH that one" — but a banned zol still
            // chases, and the walk branch below steps straight through it for a
            // contact hit per iframe cycle (WEST FOREST: the zol banned mid-duel
            // chip-killed the run, h 6→0, while the bot pinned at a corner). Any
            // melee enemy inside sword reach with line of sight gets kited and
            // swung at, target or not — a player cornered by a zol swings; a
            // bot that only fights its selected target eats free damage. Shooters
            // stay on the walk-past list above. Same phase-corrected arc as the
            // duel (the old tick%8 grid missed chasers exactly like the duel did).
            if (s.flags.sword) {
                for (const q of s.enemies) {
                    if (isShooter(q.type)) continue // walk past ranged (11283)
                    const d = dist(s, q)
                    if (d < 26 && los(s, q)) { kite(q); return inp }
                }
            }

            // Aquamentus (#11283): the bot enters D2 through D1's east door,
            // which spawns it at (13,4) — TWO TILES EAST of the boss's fixed
            // rail (x=176, hitP needs |ecx−pcx|<13 with ecx=184). The pedestal
            // F sits at (4,2), west of the rail. The run is a COMMITTED dash,
            // every time, at any head height: up column 13 (contact impossible
            // east of the rail), west along row 1, down column 4 onto the F.
            // Row 1 is contact-safe at every head height: pcy ≤ 32 and
            // ecy = e.y+8 ≥ 44, so the hit test |ecy−pcy|<14 needs the head
            // exactly at its apex (e.y ∈ [36,38)) with the bot at row 1's
            // bottom lip — and the crossing lands ~80+ ticks into the dash,
            // where the sine's worst phase still leaves ≥ 24 px of clearance.
            // The route never reverses, so the head's oscillation cannot flip
            // it mid-crossing. The old branch re-read the head's y every tick
            // and the sine flipped it: the y≤88 wait-post threshold collapsed
            // mid-dash and walked the bot DOWN the rail onto the rising head
            // (h 2→0, wakeAtHome, phase failed on '1,1'). No wait post, no
            // low-head window — the predictive dodge (above this branch) owns
            // the aimed volleys and the route self-corrects any knockback.
            // A dead boss falls through to the walk branch's (4,2) target.
            if (ph.boss) {
                const b = s.enemies.find((e) => e.type === 'aquamentus')
                if (b) {
                    const c = Math.floor((s.px + 8) / TILE); const r = Math.floor((s.py + 10) / TILE)
                    if (r !== 1) { inp.u = true; return inp }
                    if (c !== 4) { if (c > 4) inp.l = true; else inp.r = true; return inp }
                    if (r < 2) { inp.d = true; return inp }
                    if (r > 2) { inp.u = true; return inp }
                    // r === 2 && c === 4: the F tile — the sim ends the run.
                }
            }
            if (ph.push) {
                if (Math.abs(s.px - 6 * TILE) > 6) { if (s.px < 6 * TILE) inp.r = true; else inp.l = true; return inp }
                if (!s.flags.switch) { inp.u = true; return inp }
                phase++; path = null; return inp
            }
            if (ph.bomb) {
                if (s.flags.crack) { phase++; path = null; return inp }
                if (bombArmed && !s.bomb) bombArmed = false // fuse expired, missed — throw again
                if (bombArmed) {
                    // Fuse burning: back out of the blast and stand clear. The
                    // bomb lands 26 px up the facing and the blast radius is
                    // 26 px, so the thrower is exactly on the rim — the old
                    // branch kept pressing u and WALKED INTO the explosion
                    // (h 5→3 in WEST FOREST), and worse, this case fell
                    // through to the walk branch, which saw the bot on
                    // (4,2)=ph.to and advanced the phase mid-fuse: the crack
                    // phase then started with an uncracked wall (#11283).
                    if (s.py < 3 * TILE) inp.d = true
                    return inp
                }
                if (Math.abs(s.py - 2 * TILE) < 12 && Math.abs(s.px - 4 * TILE) < 10) {
                    // align to the crack's column first: the blast cross only
                    // touches (4,1) from column 4, and a column-3 throw that
                    // lands on row 0 misses the wall entirely
                    const cc = Math.floor((s.px + 8) / TILE)
                    if (cc !== 4) { inp[cc > 4 ? 'l' : 'r'] = true; return inp }
                    inp.u = true // face the wall so the bomb lands on its column
                    if (s.tick % 5 === 0) { inp.b = true; bombArmed = true }
                    return inp
                }
            }

            // walk the route
            if (!path || !path.length) {
                if (!ph.to) return inp
                if (Math.floor((s.px + 8) / TILE) === ph.to[0] && Math.floor((s.py + 10) / TILE) === ph.to[1]) {
                    phase++; path = null; brain.reset()
                    if (ph.go) inp[ph.go] = true // walk THROUGH the edge, don't stand on the tripwire
                    return inp
                }
                path = bfs(s, ph.to[0], ph.to[1])
                if (!path) { fail = `no route ${s.scr} → ${ph.to} (phase ${phase})`; return inp }
            }
            const [tc, tr] = path[0]
            const tx = tc * TILE + 8; const ty = tr * TILE + 10
            const dx = tx - (s.px + 8); const dy = ty - (s.py + 10)
            if (Math.abs(dx) < 2 && Math.abs(dy) < 2) { path.shift(); return inp }
            // A corridor along a boulder face only passes at one exact lane
            // (the hitbox straddles the next row's corners). If the lane axis
            // is refused, probe the other axis for a tick — a player shimmies;
            // a bot that just re-presses the wall starves under sniper fire.
            if (stuck > 5) {
                const wantV = Math.abs(dx) >= Math.abs(dy)
                if (wantV) { if ((s.tick % 4) < 2) inp.u = true; else inp.d = true; stuck = stuck > 26 ? (stuck = 0, 999) : stuck; return inp }
            }
            if (Math.abs(dx) >= Math.abs(dy)) { if (dx > 0) inp.r = true; else inp.l = true }
            else if (dy > 0) inp.d = true; else inp.u = true
            return inp
        },
    }
}

// A threat list with memory. Recomputing "the nearest aligned enemy" every
// tick made the bot an infinite punching bag: it fought an octorok that stood
// IN its path, never closed because the octorok sidestepped at its turn
// interval, and let the route rot. So the brain commits to a target, walks
// INTO reach (the sword is ~22px, so anything that only demands alignment is
// a lie), refuses to fight across a screen edge it is about to cross, and
// abandons a target that will not die before the route matters again.
function los(s, e) {
    const x0 = s.px + 8; const y0 = s.py + 10; const x1 = e.x + 8; const y1 = e.y + 8
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 8)
    for (let k = 1; k < n; k++) {
        const x = x0 + (x1 - x0) * k / n; const y = y0 + (y1 - y0) * k / n
        if (!walkable(s, Math.floor(x / TILE), Math.floor(y / TILE))) return false
    }
    return true
}

function makeBrain() {
    let target = null
    let hunt = 0
    let cool = 0
    let banned = new Map()
    return {
        reset() { target = null; hunt = 0; cool = 60 },
        // "I cannot reach that one" must outlive the cooldown, or the next
        // target is the same octorok and the bot pins against the tree again
        drop(s) { if (target && s) banned.set(target, s.tick + 600); target = null; hunt = 0; cool = 30 },
        tick(s, edge, dist, watch) {
            if (cool > 0) { cool--; if (target && (dist(s, target) > 34 || (banned.get(target) || 0) > s.tick)) target = null; return null }
            for (const [e, until] of banned) if (until < s.tick && !s.enemies.includes(e)) banned.delete(e)
            if (target && ((banned.get(target) || 0) > s.tick || !s.enemies.includes(target))) target = null
            // #6946: the across-edge refusal must hold for a COMMITTED target,
            // not just at selection: a duel chase that walks the bot onto an
            // edge and presses through it ends the phase (the screen changes
            // under the planner). The moment the target is across the edge we
            // stand at, drop the fight and walk the route instead.
            if (target) { hunt++; if ((edge && hunt > 150 && dist(s, target) > 30) || hunt > 300 || (edge && acrossEdge(target, edge))) this.drop(s); return target }
            // TRANSIT policy: fight what can touch you or bar the route.
            // 110px was a bar-fight, 44px a sniping gallery you can never
            // dodge in a corridor. 78 with swarm-retreat + heart drops is
            // the pace of a player clearing a screen while crossing it.
            // #11283: the fight target is the thing that can TOUCH you. The
            // duel branch rejects shooters (walk-past owns them), so a brain
            // pick that lands on one is a fight decision made and lost in the
            // same tick: in D1 the patrolling moblin 11 px away stole the
            // target from the stalfos chasing at 28 px, the duel never fired,
            // and the route ate a dmgBig contact per iframe cycle to death.
            // Two passes: melee first (the real threat), shooters only when
            // no melee is in range — octorok screens are unchanged (every
            // candidate is a shooter, the closest still wins).
            let best = null; let bd = 0
            for (const wantShooter of [false, true]) {
                for (const e of s.enemies) {
                    if ((banned.get(e) || 0) > s.tick) continue
                    if (!los(s, e) || (edge && acrossEdge(e, edge))) continue
                    if (isShooter(e.type) !== wantShooter) continue
                    const d = dist(s, e)
                    const blocking = watch && watch.has(`${Math.floor((e.x + 8) / TILE)},${Math.floor((e.y + 8) / TILE)}`)
                    const score = blocking ? Math.min(d, 20) : d
                    if ((d < 78 || blocking) && score <= (bd || 1e9)) { bd = score; best = e }
                }
                if (best) break
            }
            target = best
            if (best) { hunt = 1 }
            return target
        },
        advanced() { hunt++ },
    }
}
// an enemy on the far side of the edge we are walking through is not a fight,
// it is a door: chasing it drags the bot back out of the screen it just entered
const acrossEdge = (e, edge) =>
    edge === 'right' ? e.x > 236 : edge === 'left' ? e.x < 20 :
    edge === 'down' ? e.y > PLAY_H - 24 : edge === 'up' ? e.y < 16 : false
export function plan(opts = {}) {
    const s = makeGame(opts)
    const pl = makePlanner(opts)
    const script = []
    for (let i = 0; i < 30000 && !s.end; i++) {
        const inp = pl.decide(s)
        script.push(inp)
        step(s, inp)
        if (pl.done() && !s.end) { return { result: 'fail: ' + pl.done(), ticks: i, script, state: s } }
    }
    return { result: s.end || 'timeout', ticks: script.length, script, state: s }
}
