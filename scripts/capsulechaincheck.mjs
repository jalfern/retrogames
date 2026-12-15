// capsulechaincheck — CAPSULE CHAIN slice 2 (the side-scrolling flight body
// plus the escort-pod spring chain) audited in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no randomness, no DOM),
// so the speed bar's three notch rates, the capsule chain (gun → missile →
// pods, one capsule, one rung, one at a time), the escort pods' spring chain
// (rest formation in order, the exact cruise lag v·(D−K)/K per link, no pod
// ever passing the ship or the link ahead), the multiplied volley, the
// wayshrine's deterministic schedule (the "!" tell ALWAYS precedes its first
// shot, aimed volleys on a fixed clock), the contact/shot death and the
// chain-stripping respawn (pods lost at the moment of death), and the gate
// are all provable offline against the SAME code the tab runs. Expectations
// are LITERAL numbers, not the sim's own constants — a check that imports
// the number it audits cannot see the number change. The autopilot that
// drives the attract demo must clear the reach without a death and with the
// train intact, and every run must be hash-for-hash deterministic.

import {
    makeGame, step, stateHash, attachPods,
    W, H, STAGE_W, HUD_H, GOAL_X,
    SHIP_W, SHIP_H, SHIP_SPEED, FIRE_CD,
    CHAIN, WEAPON, NOTCHES, SCROLL,
    POD_COUNT, POD_TRAIL, POD_K, POD_D,
    CAPSULE_X, CAPSULE_Y, CAPSULE2_X, CAPSULE2_Y,
    CAPSULE3_X, CAPSULE3_Y, CAPSULE4_X, CAPSULE4_Y,
    BEAM_SPEED, BEAM_W, BEAM_H,
    BOMB_START, BOMB_INVULN, BOMB_FLASH, SHIELD_INVULN,
    CAPSULE_SCORE, SHRINE_X, SHRINE_HP, SHRINE_SCORE,
    TRIGGER_DX, TELL_TICKS, OPEN_TICKS, CLOSE_TICKS, SHOT_AT,
    MISSILE_HOME, GATE_BONUS, RESPAWN_INVULN, DEATH_TICKS,
} from '../src/games/CapsuleChain/sim.js'
import { plan } from '../src/games/CapsuleChain/planner.js'
import { SFX, SFX_IDS } from '../src/games/CapsuleChain/sounds.js'
import { MESSAGES, PRESS } from '../src/games/CapsuleChain/attract.js'
import { paintWorld, paintHud, drawShip, drawShrine, camXOf } from '../src/games/CapsuleChain/art.js'
import { scriptFor } from './lib/contractGames.mjs'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('capsulechaincheck')

// ---- helpers -----------------------------------------------------------
const drain = (gs) => { const ev = gs.events.map((e) => e.t); gs.events.length = 0; return ev }
const run = (gs, input, n) => { for (let i = 0; i < n; i++) step(gs, input); return drain(gs) }
// pin — freeze the camera and the ship every tick so a schedule test measures
// the shrine's clock, not the camera drift (the ship rides the screen window)
const pin = (gs, camX, px, py) => { gs.camX = camX; gs.player.x = px; gs.player.y = py; gs.player.invuln = 999999 }

// ---- the frame and the reach (literal) ----------------------------------
r.check('the frame is 256x240 with a 24px HUD strip, the reach is 3072px', W === 256 && H === 240 && HUD_H === 24 && STAGE_W === 3072, `${W}x${H} hud=${HUD_H} reach=${STAGE_W}`)
r.check('the gate stands at x3024, inside the last screen', GOAL_X === 3024 && GOAL_X < STAGE_W, `goal=${GOAL_X}`)
r.check('the ship is an 18x10 body flying at 2.0px/tick', SHIP_W === 18 && SHIP_H === 10 && SHIP_SPEED === 2.0, `${SHIP_W}x${SHIP_H} v=${SHIP_SPEED}`)
r.check('the guns fire every 8 ticks', FIRE_CD === 8, `cd=${FIRE_CD}`)

// ---- the laws, as data (literal) -----------------------------------------
r.check('the speed bar carries three notches, SLOW/CRUISE/FAST', NOTCHES.length === 3 && NOTCHES[0] === 'SLOW' && NOTCHES[1] === 'CRUISE' && NOTCHES[2] === 'FAST', NOTCHES.join('/'))
r.check('the notches scroll the world at 0.6 / 1.2 / 2.0 px per tick', SCROLL[0] === 0.6 && SCROLL[1] === 1.2 && SCROLL[2] === 2.0, SCROLL.join('/'))
r.check('the chain is gun → missile → pods → shield → beam, and the pods rung still flies the missile',
    CHAIN.length === 5 && CHAIN[0] === 'gun' && CHAIN[1] === 'missile' && CHAIN[2] === 'pods' && CHAIN[3] === 'shield' && CHAIN[4] === 'beam' &&
    WEAPON[0] === 'gun' && WEAPON[1] === 'missile' && WEAPON[2] === 'missile' && WEAPON[3] === 'missile' && WEAPON[4] === 'beam',
    CHAIN.join(' → '))
r.check('the pod spring: two pods, 14px links, K=0.12, critically damped D=2√K',
    POD_COUNT === 2 && POD_TRAIL === 14 && POD_K === 0.12 && Math.abs(POD_D - 2 * Math.sqrt(0.12)) < 1e-12,
    `n=${POD_COUNT} trail=${POD_TRAIL} K=${POD_K} D=${POD_D.toFixed(6)}`)
r.check('the capsules ride the reach at x896/2304/2560/2816, all past the wayshrine from cap 2 on',
    CAPSULE_X === 896 && CAPSULE_Y === 120 && CAPSULE2_X === 2304 && CAPSULE2_Y === 150 &&
    CAPSULE3_X === 2560 && CAPSULE3_Y === 120 && CAPSULE4_X === 2816 && CAPSULE4_Y === 150 &&
    CAPSULE2_X > SHRINE_X && CAPSULE4_X < GOAL_X,
    `cap=${CAPSULE_X}/${CAPSULE2_X}/${CAPSULE3_X}/${CAPSULE4_X} shrine=${SHRINE_X}`)
r.check('the wayshrine takes exactly three hits and pays 300', SHRINE_HP === 3 && SHRINE_SCORE === 300, `hp=${SHRINE_HP} pay=${SHRINE_SCORE}`)
r.check('the capsule pays 500, the gate pays 1000', CAPSULE_SCORE === 500 && GATE_BONUS === 1000, `${CAPSULE_SCORE}/${GATE_BONUS}`)
r.check('the wake clock: trigger 170px, tell 30, open 96, close 90, shots at elapsed 56/16', TRIGGER_DX === 170 && TELL_TICKS === 30 && OPEN_TICKS === 96 && CLOSE_TICKS === 90 && SHOT_AT[0] === 56 && SHOT_AT[1] === 16, `${TRIGGER_DX}/${TELL_TICKS}/${OPEN_TICKS}/${CLOSE_TICKS}/${SHOT_AT.join(',')}`)
r.check('the missile seeks within 300px, death runs 55 ticks, respawn is 90 ticks of mercy', MISSILE_HOME === 300 && DEATH_TICKS === 55 && RESPAWN_INVULN === 90, `${MISSILE_HOME}/${DEATH_TICKS}/${RESPAWN_INVULN}`)
r.check('the beam flies at 9px/tick as 10x2 twin bolts', BEAM_SPEED === 9.0 && BEAM_W === 10 && BEAM_H === 2, `${BEAM_SPEED} ${BEAM_W}x${BEAM_H}`)
r.check('the bomb is a fixed loadout of two — 120 ticks of mercy, 20 ticks of flash, 60 if the shield pops',
    BOMB_START === 2 && BOMB_INVULN === 120 && BOMB_FLASH === 20 && SHIELD_INVULN === 60,
    `bombs=${BOMB_START} inv=${BOMB_INVULN} flash=${BOMB_FLASH} shieldInv=${SHIELD_INVULN}`)

// ---- spawn ----------------------------------------------------------------
{
    const gs = makeGame()
    const p = gs.player
    r.check('the SKYLARK spawns at x40 y140 on the gun, mid notch, untouchable, trainless',
        gs.tick === 0 && gs.phase === 'play' && p.x === 40 && p.y === 140 &&
        p.chain === 0 && p.pods.length === 0 && p.invuln === RESPAWN_INVULN && gs.speedNotch === 1 && gs.camX === 0,
        `x=${p.x} y=${p.y} chain=${CHAIN[p.chain]} notch=${gs.speedNotch}`)
    r.check('all four capsules are whole and the wayshrine sleeps at full health',
        !gs.capsule.taken && !gs.capsule2.taken && !gs.capsule3.taken && !gs.capsule4.taken &&
        gs.shrine.alive && gs.shrine.hp === 3 && gs.shrine.state === 'closed' && gs.shield === false && gs.bombs === BOMB_START,
        `cap=${gs.capsule.taken}/${gs.capsule2.taken}/${gs.capsule3.taken}/${gs.capsule4.taken} shrine=${gs.shrine.state}:${gs.shrine.hp} bombs=${gs.bombs}`)
}

// ---- the speed bar: taps walk the notches, the scroll follows --------------
{
    const gs = makeGame()
    step(gs, { b: true })
    const ev = drain(gs)
    r.check('one tap walks the bar up a notch and chimes it', gs.speedNotch === 2 && ev.includes('speed'), `notch=${gs.speedNotch}`)
    step(gs, { b: true })
    drain(gs)
    r.check('holding the tap never walks it twice — the tap is the edge', gs.speedNotch === 2, `notch=${gs.speedNotch}`)
    step(gs, {})
    step(gs, { b: true })
    drain(gs)
    r.check('the bar wraps FAST → SLOW', gs.speedNotch === 0, `notch=${gs.speedNotch}`)
    const rates = []
    for (const notch of [0, 1, 2]) {
        const g = makeGame()
        g.speedNotch = notch
        const x0 = g.camX
        run(g, {}, 10)
        rates.push(+(g.camX - x0).toFixed(2))
    }
    r.check('ten ticks of scroll measure 6 / 12 / 20 px — the notch IS the rate', rates[0] === 6 && rates[1] === 12 && rates[2] === 20, rates.join('/'))
}

// ---- the capsules: one rung, one at a time ----------------------------------
{
    const gs = makeGame()
    gs.camX = 760
    gs.player.x = 896; gs.player.y = 120
    step(gs, {})
    const ev = drain(gs)
    r.check('the first capsule turns the GUN into the MISSILE', gs.player.chain === 1 && gs.capsule.taken && ev.includes('upgrade') && gs.score === 500, `chain=${gs.player.chain} ev=${ev.join(',')}`)
    r.check('the missile rung carries no train yet', gs.player.pods.length === 0, `pods=${gs.player.pods.length}`)
    // the second capsule — past the wayshrine — deploys the escort pods
    gs.player.chain = 1
    gs.camX = 2200
    gs.player.x = CAPSULE2_X; gs.player.y = CAPSULE2_Y
    step(gs, {})
    const ev2 = drain(gs)
    r.check('the second capsule deploys the ESCORT PODS', gs.player.chain === 2 && gs.capsule2.taken && gs.player.pods.length === 2 && ev2.includes('upgrade'), `chain=${gs.player.chain} pods=${gs.player.pods.length} ev=${ev2.join(',')}`)
    // the third capsule raises the shield bubble; the fourth trades it for the beam
    gs.camX = 2460
    gs.player.x = CAPSULE3_X; gs.player.y = CAPSULE3_Y
    step(gs, {})
    const ev3 = drain(gs)
    r.check('the third capsule raises the SHIELD bubble', gs.player.chain === 3 && gs.capsule3.taken && gs.shield === true && ev3.includes('upgrade'), `chain=${gs.player.chain} shield=${gs.shield} ev=${ev3.join(',')}`)
    gs.camX = 2716
    gs.player.x = CAPSULE4_X; gs.player.y = CAPSULE4_Y
    step(gs, {})
    const ev4 = drain(gs)
    r.check('the fourth capsule trades the bubble for the BEAM', gs.player.chain === 4 && gs.capsule4.taken && gs.shield === false && ev4.includes('upgrade'), `chain=${gs.player.chain} shield=${gs.shield} ev=${ev4.join(',')}`)
    // the dud — a capsule at max chain pays, but the chain holds
    gs.capsule.taken = false
    gs.camX = 760
    gs.player.x = CAPSULE_X; gs.player.y = CAPSULE_Y
    step(gs, {})
    const ev5 = drain(gs)
    r.check('a capsule at max chain is a dud — the chain never jumps a rung, the train never doubles', gs.player.chain === 4 && ev5.includes('dud') && !ev5.includes('upgrade') && gs.player.pods.length === 2, `chain=${gs.player.chain} pods=${gs.player.pods.length} ev=${ev5.join(',')}`)
}

// ---- the spring chain: the pods' provable laws --------------------------------
{
    // rest formation — the ship pinned: the chain settles in order, pod0
    // first, pod1 answering later (the chain, not two twin springs)
    const gs = makeGame()
    gs.player.chain = 2
    attachPods(gs)
    let t0 = -1, t1 = -1
    for (let t = 1; t <= 60; t++) {
        pin(gs, 0, 100, 120)
        step(gs, {})
        const p = gs.player
        const e0 = Math.abs(p.pods[0].x - (p.x - 14)) + Math.abs(p.pods[0].y - p.y)
        const e1 = Math.abs(p.pods[1].x - (p.x - 28)) + Math.abs(p.pods[1].y - p.y)
        if (t0 < 0 && e0 < 0.5) t0 = t
        if (t1 < 0 && e1 < 0.5) t1 = t
    }
    r.check('the chain settles in order — pod0 first, pod1 always answers later', t0 > 0 && t1 > t0, `pod0@${t0} pod1@${t1}`)
    const p = gs.player
    r.check('the rest formation is exact — one 14px link per pod behind the ship',
        Math.abs(p.pods[0].x - (p.x - 14)) < 0.05 && Math.abs(p.pods[0].y - p.y) < 0.05 &&
        Math.abs(p.pods[1].x - (p.x - 28)) < 0.05 && Math.abs(p.pods[1].y - p.y) < 0.05,
        `d0=${(p.pods[0].x - p.x).toFixed(3)} d1=${(p.pods[1].x - p.x).toFixed(3)}`)

    // the cruise law — at steady scroll the train trails by v·(D−K)/K per
    // link: 1.2·(2√0.12−0.12)/0.12 = 5.7282px, so the link sits 19.7282px
    // behind its anchor. The speed bar physically stretches the chain.
    const g2 = makeGame()
    g2.player.chain = 2
    attachPods(g2)
    g2.camX = 1000
    g2.player.x = 1237            // the right edge — the clamp pins the ship to the scroll
    g2.player.y = 120
    for (let t = 0; t < 240; t++) {
        g2.player.invuln = 999999
        step(g2, { right: true })
        g2.events.length = 0
    }
    const q = g2.player
    r.check('the cruise stretches the chain by the exact spring law — 19.7282px per link at CRUISE',
        Math.abs((q.x - q.pods[0].x) - 19.7282032) < 0.01 &&
        Math.abs((q.pods[0].x - q.pods[1].x) - 19.7282032) < 0.01 &&
        Math.abs(q.pods[0].y - q.y) < 0.01 && Math.abs(q.pods[1].y - q.y) < 0.01,
        `trail0=${(q.x - q.pods[0].x).toFixed(4)} trail1=${(q.pods[0].x - q.pods[1].x).toFixed(4)}`)

    // the wander battery — 2000 ticks of hard direction changes: no pod ever
    // passes the ship, and no pod ever passes the link in front of it
    const g3 = makeGame()
    g3.player.chain = 2
    attachPods(g3)
    let worstPass0 = 0, worstPass1 = 0
    for (let t = 1; t <= 2000; t++) {
        g3.player.invuln = 999999
        const seg = Math.floor(t / 40) % 4
        const pad = seg === 0 ? { up: true } : seg === 1 ? { down: true } : seg === 2 ? { right: true } : { left: true }
        step(g3, pad)
        g3.events.length = 0
        const w = g3.player
        worstPass0 = Math.max(worstPass0, w.pods[0].x - w.x)
        worstPass1 = Math.max(worstPass1, w.pods[1].x - w.pods[0].x)
    }
    r.check('the wander battery: no pod ever passes the ship or the link ahead — 2000 ticks',
        worstPass0 <= 0 && worstPass1 <= 0, `pass0=${worstPass0.toFixed(4)} pass1=${worstPass1.toFixed(4)}`)

    // the multiplication — the pods ride the ship's trigger: one volley is
    // three missiles, each muzzle its own pod (far from the shrine here, so
    // nothing intercepts the count)
    const g4 = makeGame()
    g4.player.chain = 2
    attachPods(g4)
    for (let i = 0; i < 40; i++) { pin(g4, 600, 600, 140); step(g4, {}) }
    drain(g4)
    step(g4, { a: true })
    const ev4 = drain(g4)
    const m = g4.player
    r.check('the pods multiply the volley — three missiles, one per muzzle',
        g4.bolts.length === 3 && g4.bolts.every((b) => b.kind === 'missile') && ev4.includes('fire'),
        `bolts=${g4.bolts.length} kinds=${g4.bolts.map((b) => b.kind).join(',')}`)
    r.check('the pod bolts leave the pods — each muzzle 10.5px ahead of its pod (4px muzzle + one tick of flight)',
        Math.abs(g4.bolts[1].x - m.pods[0].x - 10.5) < 0.01 && Math.abs(g4.bolts[2].x - m.pods[1].x - 10.5) < 0.01,
        `b1=${g4.bolts[1].x.toFixed(2)} pod0=${m.pods[0].x.toFixed(2)}`)
    const g5 = makeGame()
    g5.player.chain = 2
    attachPods(g5)
    for (let i = 0; i < 40; i++) { pin(g5, 600, 600, 140); step(g5, {}) }
    drain(g5)
    for (let i = 0; i < 24; i++) { pin(g5, 600, 600, 140); step(g5, { a: true }); drain(g5) }
    r.check('the trigger is shared — 24 ticks of held fire fly 3 volleys × 3 = 9 bolts', g5.bolts.length === 9, `bolts=${g5.bolts.length}`)

    // the death law, extended — the pods are lost at the moment of death
    const g6 = makeGame()
    g6.player.chain = 2
    attachPods(g6)
    g6.player.invuln = 0
    g6.player.x = 300; g6.player.y = 120
    g6.camX = 200
    g6.capsule.taken = true
    g6.capsule2.taken = true
    g6.shots.push({ x: g6.player.x - 4, y: g6.player.y, vx: 2.2, vy: 0, life: 0 })
    step(g6, {})
    r.check('death strips the pods at the moment of death', g6.phase === 'dying' && g6.player.pods.length === 0, `phase=${g6.phase} pods=${g6.player.pods.length}`)
    run(g6, {}, DEATH_TICKS)
    r.check('the respawn is back to the gun — the chain stripped whole', g6.player.chain === 0 && g6.player.pods.length === 0, `chain=${g6.player.chain} pods=${g6.player.pods.length}`)
}

// ---- the guns: the bolt flies straight, the missile seeks -------------------
{
    const gs = makeGame()
    gs.player.chain = 1
    pin(gs, 1600, 1600, 140)          // 192px from the shrine: outside the wake, inside the seeker
    step(gs, { a: true })
    drain(gs)
    const m = gs.bolts[0]
    r.check('the chain fires the missile, not the bolt', gs.bolts.length === 1 && m.kind === 'missile', `kind=${m && m.kind}`)
    let seeked = false
    for (let i = 0; i < 40 && gs.shrine.hp === 3; i++) {
        step(gs, {})
        if (gs.bolts.length && gs.bolts[0].vy !== 0) seeked = true
        pin(gs, 1600, 1600, 140)
        drain(gs)
    }
    r.check('the missile steers at the eye-lens and lands the hit', seeked && gs.shrine.hp === 2, `hp=${gs.shrine.hp} seeked=${seeked}`)
    // the gun, same setup: straight and flat — it flies past under the idol
    const g2 = makeGame()
    g2.player.chain = 0
    pin(g2, 1600, 1600, 140)
    step(g2, { a: true })
    drain(g2)
    const evG = []
    for (let i = 0; i < 60; i++) {
        step(g2, {})
        evG.push(...drain(g2))
        if (g2.bolts.length) { if (g2.bolts[0].vy !== 0) { evG.push('SEEKED'); break } }
        pin(g2, 1600, 1600, 140)
    }
    r.check('the gun bolt flies dead straight and never touches the idol', g2.shrine.hp === 3 && !evG.includes('shrine-hit') && !evG.includes('SEEKED'), `hp=${g2.shrine.hp}`)
}

// ---- the wayshrine's clock: the "!" always precedes the shot ----------------
{
    const gs = makeGame()
    pin(gs, 1600, 1623, 160)          // dx = 169 — one pixel inside the trigger
    const tellAt = [], openAt = [], shotAt = []
    let firstShot = null
    for (let i = 0; i < 240; i++) {
        step(gs, {})
        const t = gs.tick
        for (const e of gs.events) {
            if (e.t === 'tell') tellAt.push(t)
            else if (e.t === 'shrine-open') openAt.push(t)
            else if (e.t === 'shrine-shot') { shotAt.push(t); if (!firstShot) firstShot = gs.shots[gs.shots.length - 1] }
        }
        gs.events.length = 0
        pin(gs, 1600, 1623, 160)
    }
    r.check('the shrine wakes at 169px with the "!" tell', tellAt.length >= 1 && tellAt[0] === 1, `tell@${tellAt.join(',')}`)
    r.check('the tell holds 30 ticks before the lens opens', openAt.length >= 1 && openAt[0] - tellAt[0] === 30, `open@${openAt.join(',')} gap=${openAt[0] - tellAt[0]}`)
    r.check('the first shot lands 17 ticks after the open tick (elapsed 16), the second 40 later', shotAt.length >= 2 && shotAt[0] - openAt[0] === 17 && shotAt[1] - shotAt[0] === 40, `shots@${shotAt.join(',')}`)
    r.check('the tell ALWAYS precedes the first shot', shotAt[0] > tellAt[0], `tell=${tellAt[0]} shot=${shotAt[0]}`)
    r.check('the shot is aimed at the ship — left and down from the eye', firstShot && firstShot.vx < 0 && firstShot.vy > 0, firstShot ? `v=${firstShot.vx.toFixed(2)},${firstShot.vy.toFixed(2)}` : 'none')
    r.check('the volley closes and the shrine wakes again while the ship lingers', tellAt.length >= 2, `tells=${tellAt.length}`)
}

// ---- the trigger window is a window ------------------------------------------
{
    const cases = [[1622, false], [1623, true], [1831, true], [1833, false]]  // x for dx 170/169/-39/-41
    for (const [x, wakes] of cases) {
        const gs = makeGame()
        let woke = false
        for (let i = 0; i < 5; i++) {
            pin(gs, 1600, x, 160)     // re-pin every tick: the camera drift must not move the ship
            step(gs, {})
            if (gs.shrine.state !== 'closed') woke = true
        }
        r.check(`the shrine ${woke ? 'wakes' : 'sleeps'} at x${x} (dx ${1792 - x})`, woke === wakes, `state=${gs.shrine.state}`)
    }
}

// ---- contact and the shot are death --------------------------------------------
{
    const gs = makeGame()
    gs.camX = 1600
    gs.player.x = 1800; gs.player.y = 96; gs.player.invuln = 0
    step(gs, {})
    r.check('flying into the idol is death', gs.phase === 'dying' && gs.deaths === 1, `phase=${gs.phase}`)
    const g2 = makeGame()
    g2.player.invuln = 0
    g2.shots.push({ x: g2.player.x - 4, y: g2.player.y, vx: 2.2, vy: 0, life: 0 })
    step(g2, {})
    r.check('an aimed shot is death too', g2.phase === 'dying' && g2.deaths === 1, `phase=${g2.phase}`)
}

// ---- the shield law: one hit, the chain steps back, the ship lives ----------
{
    const gs = makeGame()
    gs.player.chain = 3
    gs.shield = true
    gs.player.invuln = 0
    gs.shots.push({ x: gs.player.x - 4, y: gs.player.y, vx: 2.2, vy: 0, life: 0 })
    step(gs, {})
    const evS = drain(gs)
    r.check('the shield takes the shot — no death, the chain steps back to the train',
        gs.phase === 'play' && gs.deaths === 0 && gs.shield === false && gs.player.chain === 2 && evS.includes('shieldPop'),
        `phase=${gs.phase} chain=${gs.player.chain} ev=${evS.join(',')}`)
    r.check('the pop buys exactly 60 ticks of mercy', gs.player.invuln === SHIELD_INVULN, `invuln=${gs.player.invuln}`)
    // the idol is solid too — the shield pops in its place
    const g2 = makeGame()
    g2.player.chain = 3
    g2.shield = true
    g2.camX = 1600
    g2.player.x = 1800; g2.player.y = 96; g2.player.invuln = 0
    step(g2, {})
    const ev2 = drain(g2)
    r.check('flying into the idol pops the shield instead of killing',
        g2.phase === 'play' && g2.deaths === 0 && g2.shield === false && g2.player.chain === 2 && ev2.includes('shieldPop'),
        `phase=${g2.phase} chain=${g2.player.chain} ev=${ev2.join(',')}`)
}

// ---- the beam law: two parallel bolts, faster, piercing ----------------------
{
    const gs = makeGame()
    gs.player.chain = 4
    pin(gs, 1600, 1600, 100)          // bolts at y 97/103 line up with the idol (73..119)
    step(gs, { a: true })
    drain(gs)
    r.check('the beam fires two parallel bolts, one above and one below the flight line',
        gs.bolts.length === 2 && gs.bolts[0].kind === 'beam' && gs.bolts[1].kind === 'beam' &&
        gs.bolts[0].y === 97 && gs.bolts[1].y === 103 && gs.bolts[0].vx === BEAM_SPEED && gs.bolts[1].vx === BEAM_SPEED,
        `n=${gs.bolts.length} ys=${gs.bolts.map((b) => b.y).join('/')} vx=${gs.bolts[0] && gs.bolts[0].vx}`)
    let hit = false
    for (let i = 0; i < 40 && !hit; i++) {
        step(gs, {})
        pin(gs, 1600, 1600, 100)
        drain(gs)
        if (gs.shrine.hp < 3) hit = true
    }
    r.check('the beam pierces: both bolts land, the idol takes exactly two hits, both keep flying',
        hit && gs.shrine.hp === 1 && gs.bolts.length === 2 && gs.bolts.every((b) => b.pierced),
        `hp=${gs.shrine.hp} bolts=${gs.bolts.length} pierced=${gs.bolts.map((b) => b.pierced).join(',')}`)
    // the pods multiply the beam too — three muzzles, six bolts
    const g2 = makeGame()
    g2.player.chain = 4
    g2.player.pods = [{ x: 30, y: 140, vx: 0, vy: 0 }, { x: 16, y: 140, vx: 0, vy: 0 }]
    g2.camX = 0
    g2.player.x = 40; g2.player.y = 140; g2.player.invuln = 0
    step(g2, { a: true })
    drain(g2)
    r.check('the beam rides the pods — three muzzles, six parallel bolts',
        g2.bolts.length === 6 && g2.bolts.every((b) => b.kind === 'beam'),
        `n=${g2.bolts.length}`)
}

// ---- the bomb law: two, fixed, no restock ------------------------------------
{
    const gs = makeGame()
    gs.shots.push({ x: 100, y: 60, vx: 2.2, vy: 0, life: 0 }, { x: 120, y: 80, vx: 2.2, vy: 0, life: 0 })
    step(gs, { c: true })
    const ev1 = drain(gs)
    r.check('a C-tap wipes every shot, spends a bomb, and announces itself',
        gs.bombs === 1 && gs.shots.length === 0 && ev1.includes('bomb'),
        `bombs=${gs.bombs} shots=${gs.shots.length} ev=${ev1.join(',')}`)
    r.check('the bomb buys 120 ticks of mercy and 20 of flash (the firing tick is the first)',
        gs.player.invuln === BOMB_INVULN - 1 && gs.bombFlash === BOMB_FLASH,
        `invuln=${gs.player.invuln} flash=${gs.bombFlash}`)
    step(gs, { c: true })               // held — the latch refuses a second spend
    r.check('holding C does not double-spend', gs.bombs === 1, `bombs=${gs.bombs}`)
    step(gs, {})
    step(gs, { c: true })
    drain(gs)
    r.check('release and tap again spends the last bomb', gs.bombs === 0, `bombs=${gs.bombs}`)
    step(gs, {})
    step(gs, { c: true })
    const ev2 = drain(gs)
    r.check('an empty magazine is silent — no bomb event on an empty tap', gs.bombs === 0 && !ev2.includes('bomb'), `ev=${ev2.join(',')}`)
    // death never restocks the loadout
    gs.player.invuln = 0
    gs.shots.push({ x: gs.player.x - 4, y: gs.player.y, vx: 2.2, vy: 0, life: 0 })
    step(gs, {})
    run(gs, {}, DEATH_TICKS)
    r.check('death never restocks the bombs', gs.bombs === 0 && gs.phase === 'play', `bombs=${gs.bombs} phase=${gs.phase}`)
}

// ---- the death law: the chain strips, the reach goes on ---------------------------
{
    const gs = makeGame()
    gs.player.chain = 1
    gs.player.invuln = 0
    gs.player.x = 300; gs.player.y = 120
    gs.camX = 200
    gs.capsule.taken = true
    gs.shots.push({ x: gs.player.x - 4, y: gs.player.y, vx: 2.2, vy: 0, life: 0 })
    const dx = gs.player.x, dy = gs.player.y
    step(gs, {})
    r.check('death announces itself and the body is gone', gs.phase === 'dying' && gs.deaths === 1, `phase=${gs.phase}`)
    run(gs, {}, DEATH_TICKS)
    const p = gs.player
    r.check(`after ${DEATH_TICKS} ticks the ship respawns where it fell`, gs.phase === 'play' && p.x === dx && p.y === dy, `x=${p.x} y=${p.y} phase=${gs.phase}`)
    r.check('death strips the chain back to the GUN', p.chain === 0, `chain=${p.chain}`)
    r.check('the respawn is 90 ticks of mercy', p.invuln === RESPAWN_INVULN, `invuln=${p.invuln}`)
    r.check('the reach goes on — the capsule stays taken, the shrine stays as it was', gs.capsule.taken && gs.shrine.alive && gs.shrine.state === 'closed', `cap=${gs.capsule.taken} shrine=${gs.shrine.state}`)
}

// ---- the gate ------------------------------------------------------------------------
{
    const gs = makeGame()
    gs.camX = STAGE_W - W
    gs.player.x = GOAL_X - 1; gs.player.y = 120
    step(gs, {})
    r.check('one pixel short of the gate the reach is still on', gs.phase === 'play' && !gs.end, `phase=${gs.phase}`)
    gs.player.x = GOAL_X
    step(gs, {})
    const ev = drain(gs)
    r.check('the gate clears the stage — +1000 and the end', gs.phase === 'won' && gs.end && gs.end.reason === 'gate' && gs.score === GATE_BONUS && ev.includes('gate'), `score=${gs.score} end=${JSON.stringify(gs.end)}`)
    run(gs, { right: true }, 30)
    r.check('a cleared reach stays cleared', gs.phase === 'won', `phase=${gs.phase}`)
}

// ---- winnable: the autopilot clears the reach with the train intact --------------
{
    const gs = makeGame()
    let ticks = 0
    let podPassed = false
    while (gs.phase !== 'won' && ticks < 20000) {
        step(gs, plan(gs))
        gs.events.length = 0
        const p = gs.player
        for (const pod of p.pods) if (pod.x > p.x) podPassed = true
        ticks++
    }
    r.check('the attract autopilot clears the reach', gs.phase === 'won' && gs.end && gs.end.reason === 'gate', `ticks=${ticks} phase=${gs.phase}`)
    r.check('it clears WITHOUT a death — the reach is provably winnable', gs.deaths === 0, `deaths=${gs.deaths}`)
    r.check('the clear pays the whole ledger: two capsules 1000 + idol 300 + gate 1000', gs.score === 2300, `score=${gs.score}`)
    r.check('it flew the line: both capsules taken, idol rubble, the train intact at the gate', gs.capsule.taken && gs.capsule2.taken && !gs.shrine.alive && gs.player.pods.length === 2, `cap=${gs.capsule.taken}/${gs.capsule2.taken} pods=${gs.player.pods.length}`)
    r.check('no pod ever passed the ship across the whole run', !podPassed, `passed=${podPassed}`)
    r.check('the clear takes under 20000 ticks (under ~5.5 world-minutes)', ticks < 20000, `ticks=${ticks}`)
}

// ---- determinism -------------------------------------------------------------------------
{
    const fly = () => {
        const g = makeGame()
        let t = 0
        while (g.phase !== 'won' && t < 20000) { step(g, plan(g)); t++ }
        return stateHash(g)
    }
    const h1 = fly(), h2 = fly()
    r.check('the same pads fly the same run, hash-for-hash', h1 === h2 && /^[0-9a-f]+$/.test(h1), `${h1} vs ${h2}`)
    const idle = makeGame()
    run(idle, {}, 600)
    r.check('a different input stream is a different run', stateHash(idle) !== h1, `idle=${stateHash(idle)}`)
}

// ---- the contract wiring ------------------------------------------------------------------
{
    const script = scriptFor('capsule-chain')
    r.check('the soak driver exists and runs 600 honest ticks', Array.isArray(script) && script.length === 600 && script.every((p) => p && typeof p === 'object'), `${script && script.length}`)
}

// ---- the paint survives a headless pass ----------------------------------------------------
{
    const stub = new Proxy({}, {
        get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
    })
    let threw = false
    try {
        const gs = makeGame()
        paintWorld(stub, gs)
        paintHud(stub, gs)
        // every pose the renderer can be asked for
        gs.shrine.state = 'tell'; paintWorld(stub, gs)
        gs.shrine.state = 'open'; gs.shrine.hitT = 4
        gs.shots.push({ x: 1797, y: 96, vx: -2.2, vy: 0.5, life: 3 })
        gs.bolts.push({ x: 500, y: 120, vx: 6.5, vy: -1.4, kind: 'missile', life: 2 })
        gs.bolts.push({ x: 520, y: 120, vx: 6, vy: 0, kind: 'gun', life: 2 })
        paintWorld(stub, gs); paintHud(stub, gs)
        gs.shrine.alive = false; gs.shrine.hp = 0
        gs.capsule.taken = true
        gs.capsule2.taken = true
        gs.player.chain = 2; gs.player.invuln = 30
        attachPods(gs)
        for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
        paintWorld(stub, gs)
        gs.phase = 'dying'; paintWorld(stub, gs); paintHud(stub, gs)
        gs.phase = 'won'; gs.score = 2300; gs.speedNotch = 2
        paintWorld(stub, gs); paintHud(stub, gs)
        drawShip(stub, { x: 10, y: 100 }, 3, 0)
        drawShip(stub, { x: 10, y: 100 }, 3, 1)
        for (const st of ['closed', 'tell', 'open']) drawShrine(stub, { x: 100, state: st, alive: true, hp: 3, hitT: 0 }, 0, 2)
        drawShrine(stub, { x: 100, state: 'open', alive: false, hp: 0, hitT: 0 }, 0, 2)
        camXOf(gs)
    } catch { threw = true }
    r.check('paintWorld, paintHud and the sprites survive a headless pass', !threw)
    r.check('the painters are module functions', typeof paintWorld === 'function' && typeof paintHud === 'function' && typeof drawShip === 'function' && typeof drawShrine === 'function')
}

// ---- the voice and the copy --------------------------------------------------------------------------------
{
    const ok = SFX_IDS.length >= 10 && SFX_IDS.every((id) =>
        Array.isArray(SFX[id]) && SFX[id].length > 0 &&
        SFX[id].every((v) => ['tone', 'sweep', 'noise', 'fanfare'].includes(v.k)))
    r.check('every action has a synthesized voice', ok, `${SFX_IDS.length} sfx`)
    r.check('the speed bar chimes in three pitches — one per notch', SFX.speed0 && SFX.speed1 && SFX.speed2 && SFX.speed0 !== SFX.speed1 && SFX.speed1 !== SFX.speed2)
    r.check('the pods ride a quiet hum — a bed under the fight, never a hit', SFX.podhum && SFX.podhum.every((v) => v.v <= 0.08), SFX.podhum ? `v=${SFX.podhum[0].v}` : 'missing')
    r.check('the attract copy cycles real lines', typeof PRESS === 'string' && PRESS.length > 0 && MESSAGES.length >= 6 && MESSAGES.every((m) => typeof m === 'string' && m.length > 0), `${MESSAGES.length} messages`)
}

// ---- mutants: prove the checks can fail --------------------------------------------------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/capsulechaincheck.mjs'
    const MUTANTS = [
        ['the capsule never upgrades the gun', 'src/games/CapsuleChain/sim.js', 'const next = Math.min(p.chain + 1, CHAIN.length - 1)', 'const next = p.chain'],
        ['death leaves the chain intact', 'src/games/CapsuleChain/sim.js', 'p.chain = 0', 'p.chain = p.chain'],
        ['the wayshrine fires before its tell', 'src/games/CapsuleChain/sim.js', 'export const TELL_TICKS = 30', 'export const TELL_TICKS = 1'],
        ['the speed bar ignores the notch', 'src/games/CapsuleChain/sim.js', 'export const SCROLL = [0.6, 1.2, 2.0]', 'export const SCROLL = [1.2, 1.2, 1.2]'],
        ['the gate pays nothing', 'src/games/CapsuleChain/sim.js', 'gs.score += GATE_BONUS', 'gs.score += 0'],
        // #7545: re-pinned to slice 3's muzzle spread (#7502 reworked the
        // volley — the old `for (const pod of p.pods)` anchor no longer exists);
        // the stale anchor redlined capsulechaincheck --mutate on nightly
        // 49438084324. `...[]` leaves the ship one muzzle: the volley checks
        // (3 missiles, 9 held-fire bolts, 6 beam bolts) all go red.
        ['the pods never multiply the shot', 'src/games/CapsuleChain/sim.js', '...p.pods.map((q) => ({ x: q.x + 4, y: q.y }))', '...[]'],
        ['death leaves the pods', 'src/games/CapsuleChain/sim.js', 'gs.player.pods = []', 'gs.player.pods = gs.player.pods'],
        ['the spring never pulls', 'src/games/CapsuleChain/sim.js', '(tx - pod.x) * POD_K', '(tx - pod.x) * 0'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()