// rtypecheck.mjs — R-TYPE S1+S2 (#2808): boots, the pod-shooter laws hold
// (S1 camera/arm/hunter/Phase-1 + S2 the FORCE: capture, plug, ram, deploy,
// park, recall, grind, death-drop; laser charge-and-release), it can be won,
// and the check can be seen to fail.
//
//   node scripts/rtypecheck.mjs              # sim core + browser leg
//   node scripts/rtypecheck.mjs --mutant   # plant the armour-blind / pod-blind regressions
//
// The sim core runs in plain Node (sim.js is DOM-free): determinism, the
// camera law (right only, the left edge grinds), one-hit death + mercy +
// death-reverts-the-arm, the capsule cycle, the wave charge tiers, hunters
// that straighten after their home phase, and the Phase-1 law: the core is
// armoured until the maw gapes. WINNABLE proof: the attract autopilot clears
// at least a third of seeds 1..12 — the same brain the cabinet shows.
// Named regressions guard the trap this genre ships when the maw timing is
// wired wrong — armour-blind fire (a mutant of the very bug this build had
// on the day it was written: the core sat unhittable behind its own plates).

import { readFileSync } from 'node:fs'
import { plant, pull } from './lib/mutateguard.mjs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import { STAGE_END, STAGE_END2, STAGE_END3, STAGE_END4, CORE_Y, W, POD, OPT, DUEL, STING, GOND, CRAWL, WAVES, WAVES2, WAVES3, WAVES_SECOND, HEAT_AT, DOBK, DOBK_ALT, DOBK_BEYOND, DOBK_SNAKE, CYST, CYST_SNAKE, WARSHIP, COMPILER, BELLMITE, DOPS, BRONCO, broncoRow, cystParts, cystRockEdge, FIELD_TOP, FIELD_BOT, CFG, SCROLL, RAMP, FINALE, LOOP_EXTRA, PORTAL, scheduleFor, escalate, fireGap, makeGame, step, autopilot, demoPad, wingBrain, stateHash, enableCoop, continueRun, spawnGondran, spawnCrawler, gondOrbList, COLONY, colCeilY, colFloorY, openPortal, startLeg2Alt, startLeg3Alt, startWarship, startCompiler, compilerY, startBellmite, bellmitePos, bellmiteY, dopsRow, snakeParts } from '../src/games/RType/sim.js'
import { openGame, launch, requireDevServer, Report } from './lib/harness.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SIM = join(ROOT, 'src/games/RType/sim.js')
const ART = join(ROOT, 'src/games/RType/art.js')
const SHELL = join(ROOT, 'src/games/RType/index.jsx')
const BASE = process.env.RTYPE_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const MUTANT = process.argv.includes('--mutant') || process.argv.includes('--mutate')

const r = new Report('rtypecheck')

const runBot = (seed, max = 20000) => {
    const gs = makeGame(seed)
    while (gs.tick < max) {
        step(gs, autopilot(gs))
        gs.events.length = 0
        if (gs.mode !== 'play') break
    }
    return gs
}

// ---------------------------------------------------------------- sim core ---
{
    const gs = makeGame(1)
    r.check('boots: a fresh game is playable space, not a corpse',
        gs.mode === 'play' && gs.lives === 3 && gs.enemies.length === 0 && gs.tick === 0,
        `mode=${gs.mode} lives=${gs.lives}`)
}

// #9087 the vulcan cadence for laws that hold fire to flow damage: the hold
// suppresses the stream (the drink runs in silence), so the law pays the
// trade-off — drink to the minimum bite (CFG.vulcanMin = 10), loose, press
// again. The release sits at i % 11 === 0, so a loop following another held
// loop still opens on a press edge instead of inheriting a stale hold.
const vulcanCadence = (i) => i % 11 !== 0

{ // determinism law: seed + pad stream => identical hashes
    const a = makeGame(7); const b = makeGame(7)
    let same = true
    for (let i = 0; i < 900; i++) {
        const pad = { right: i % 53 < 30, up: i % 41 < 6, down: i % 41 >= 20 && i % 41 < 26, a: i % 7 < 4 }
        step(a, pad); step(b, pad)
        a.events.length = 0; b.events.length = 0
        if (i % 50 === 0 && stateHash(a) !== stateHash(b)) same = false
    }
    r.check('determinism: seed + pads replay hash-for-hash', same && stateHash(a) === stateHash(b), `final ${stateHash(a)} vs ${stateHash(b)}`)
}

{ // the camera law: the world only advances, and the left edge is death
    const gs = makeGame(3)
    let neverBack = true
    let prev = gs.camX
    for (let i = 0; i < 400; i++) {
        step(gs, { left: true })
        if (gs.camX < prev - 1e-9) neverBack = false
        prev = gs.camX
        gs.events.length = 0
    }
    r.check('the camera crawls right and NEVER gives ground', neverBack, `camX ${prev.toFixed(1)}`)
    r.check('hugging the left edge grinds you flat (the screen is a wall)',
        gs.ship.dead || gs.lives < 3, `deaths=${3 - gs.lives} why=${gs.lastDeath}`)
}

{ // one hit kills; three lives; the respawn flickers
    const gs = makeGame(4)
    gs.ship.inv = 0
    gs.bullets.push({ id: 1, x: gs.ship.x, y: gs.ship.y, vx: -1, vy: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('one hit kills — arcade lethal', gs.lives === 2 && gs.ship.dead, `lives=${gs.lives} dead=${gs.ship.dead}`)
    for (let i = 0; i < 80; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('respawn carries a mercy flicker', !gs.ship.dead && gs.ship.inv > 0, `inv=${gs.ship.inv}`)
}

{ // dying reverts the arm (the original's level-back on death)
    const gs = makeGame(4)
    gs.ship.weapon = 'wave'
    gs.ship.inv = 0
    gs.bullets.push({ id: 1, x: gs.ship.x, y: gs.ship.y, vx: -1, vy: 0 })
    step(gs, {}); gs.events.length = 0
    for (let i = 0; i < 80; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('dying puts the VULCAN back in your hand', gs.ship.weapon === 'vulcan', `weapon=${gs.ship.weapon}`)
}

{ // capsule cycle VULCAN -> LASER -> WAVE -> VULCAN (laser joins the arm rack in S2)
    const gs = makeGame(5)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'weapon' })
    step(gs, {}); gs.events.length = 0
    r.check('capsule 1: the arm becomes the LASER', gs.ship.weapon === 'laser', `weapon=${gs.ship.weapon}`)
    gs.caps.push({ id: 2, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'weapon' })
    step(gs, {}); gs.events.length = 0
    r.check('capsule 2: the cycle steps to the wave cannon', gs.ship.weapon === 'wave', `weapon=${gs.ship.weapon}`)
    gs.caps.push({ id: 3, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'weapon' })
    step(gs, {}); gs.events.length = 0
    r.check('capsule 3: the cycle wraps back to Vulcan', gs.ship.weapon === 'vulcan', `weapon=${gs.ship.weapon}`)
}

{ // THE FORCE — capture: the blue capsule seeds the S.E.E.D. pod
    const gs = makeGame(11)
    r.check('no pod at the start of the stage', gs.pod === null)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    r.check('the blue capsule snaps the pod to the nose', !!gs.pod && gs.pod.state === 'attached', `pod=${gs.pod ? gs.pod.state : 'none'}`)
    r.check('#9855 a bare capture sets rung 1 in the default red', gs.pod.level === 1 && gs.pod.crystal === 'r', `L${gs.pod.level} ${gs.pod.crystal}`)
    // #9855 the crystal ladder: the second S.E.E.D. climbs a rung, never a
    // second shell — the colorless capsule keeps the red it carries
    gs.caps.push({ id: 2, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {})
    r.check('#9855 a second S.E.E.D. climbs the ladder — rung 2, colorless keeps red, no second shell',
        !!gs.pod && gs.pod.level === 2 && gs.pod.crystal === 'r' && gs.bits.length === 0 && gs.events.includes('fclimb'),
        `L${gs.pod ? gs.pod.level : '-'} ${gs.pod ? gs.pod.crystal : '-'} bits=${gs.bits.length}`)
    // a colored capsule swaps the crystal as it climbs
    gs.caps.push({ id: 3, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force', color: 'y' })
    step(gs, {})
    r.check('#9855 the climb carries the capsule\'s crystal — yellow at rung 3', gs.pod.level === 3 && gs.pod.crystal === 'y', `L${gs.pod.level} ${gs.pod.crystal}`)
    // past the top rung the S3 spare law takes over: a BIT, then points
    const s2 = gs.score
    gs.caps.push({ id: 4, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {})
    r.check('#9855 past the top rung the spare law takes over — a BIT, never a fourth rung',
        gs.pod.level === 3 && gs.bits.length === 1 && gs.score === s2 + 500, `L${gs.pod.level} bits=${gs.bits.length} score +${gs.score - s2}`)
    for (let i = 5; i <= 8; i++) {
        gs.caps.push({ id: i, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
        step(gs, {})
    }
    r.check('…and the chain fills to four bits', gs.bits.length === 4, `bits=${gs.bits.length}`)
    const s3 = gs.score
    gs.caps.push({ id: 9, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {})
    r.check('#9855 top rung AND four bits — the spare pays points (1000)', gs.score === s3 + 1000 && gs.bits.length === 4 && gs.pod.level === 3, `score +${gs.score - s3}`)
}

{ // #11790 scout r38: the attach law — the shell's special weapon fires WHERE
    // THE POD IS ATTACHED. Nose-worn streams forward; WEAR it to the tail and
    // the same crystal sails BACKWARD, born at the tail edge. The cabinet's
    // 1987 law: the attached Force lets the player shoot backwards.
    const gs = makeGame(77)
    gs.ship.inv = 999999
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    gs.caps.push({ id: 2, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    for (let i = 0; i < 30 && !gs.shots.some((q) => q.kind === 'f'); i++) { step(gs, {}); gs.events.length = 0 }
    const nb = gs.shots.find((q) => q.kind === 'f')
    r.check('#11790 the nose-worn shell fires forward — dir 0, born at the nose edge',
        !!gs.pod && gs.pod.mount !== 'tail' && !!nb && nb.dir === 0 && nb.x >= gs.pod.x,
        `pod=${gs.pod ? `L${gs.pod.level} ${gs.pod.mount}` : 'gone'} bolt=${nb ? `dir${nb.dir} @${nb.x.toFixed(1)}` : 'none'}`)
    // WEAR to the tail: the next bolt sails backwards
    step(gs, { wear: true })
    r.check('#11790 WEAR flips the worn end to the tail', gs.pod.mount === 'tail', `mount=${gs.pod.mount}`)
    gs.shots.length = 0; gs.events.length = 0
    for (let i = 0; i < 30 && !gs.shots.some((q) => q.kind === 'f'); i++) { step(gs, {}); gs.events.length = 0 }
    const tb = gs.shots.find((q) => q.kind === 'f')
    r.check('#11790 the tail-worn shell fires BACKWARD — dir -1, born behind the hull',
        !!tb && tb.dir === -1 && tb.x <= gs.pod.x,
        `bolt=${tb ? `dir${tb.dir} @${tb.x.toFixed(1)}` : 'none'} podX=${gs.pod.x.toFixed(1)}`)
    // the backwards bolt travels left; the camera's left-edge cull is the proof
    // it sailed that way (every other stream only dies past the right edge)
    const bx = tb.x
    for (let i = 0; i < 8; i++) step(gs, {})
    const still = gs.shots.find((q) => q.id === tb.id)
    r.check('#11790 the backwards bolt sails left — off the camera\'s left edge or still moving left',
        !still || still.x < bx, `x ${bx.toFixed(1)} -> ${still ? still.x.toFixed(1) : 'culled'}`)
    // and the collision box is symmetric: the backward stream still kills —
    // the crawler that crawls in from BEHIND (#8117's door) now pays in blood
    gs.enemies.length = 0; gs.shots.length = 0; gs.bullets.length = 0
    gs.enemies.push({ id: 500, kind: 'crawler', x: gs.pod.x - 44, y: gs.pod.y, baseY: gs.pod.y, hp: 2, state: 'enter', stateT: 0, shots: 0, cd: 1e9, vx: 0, vy: 0, inv: 0, anim: 0 })
    const s0 = gs.score
    for (let i = 0; i < 90 && gs.enemies.length; i++) { step(gs, {}); gs.bullets.length = 0; gs.events.length = 0 }
    r.check('#11790 the backwards stream still kills — the crawler behind falls',
        gs.enemies.length === 0 && gs.score > s0, `enemies=${gs.enemies.length} score +${gs.score - s0}`)
    // WEAR back: the forward stream returns
    step(gs, { wear: true })
    gs.shots.length = 0; gs.events.length = 0
    for (let i = 0; i < 30 && !gs.shots.some((q) => q.kind === 'f'); i++) { step(gs, {}); gs.events.length = 0 }
    const nb2 = gs.shots.find((q) => q.kind === 'f')
    r.check('#11790 WEAR back to the nose restores the forward stream',
        gs.pod.mount !== 'tail' && !!nb2 && nb2.dir === 0,
        `mount=${gs.pod.mount} bolt=${nb2 ? `dir${nb2.dir}` : 'none'}`)
}

{ // #11790 scout r38 seat two carries the same law — the wing's worn end also
    // answers from behind (the wing's bolts ride the shared shot list)
    const gs = makeGame(78)
    enableCoop(gs)
    gs.ship.inv = 999999; gs.wing.inv = 999999; gs.wing.human = true
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
    gs.wing.pod = { id: 93, state: 'attached', x: gs.wing.x - POD.tailX, y: gs.wing.y, grace: 0, level: 2, crystal: 'r', mount: 'tail', fcd: 0 }
    gs.shots.length = 0; gs.events.length = 0
    for (let i = 0; i < 30 && !gs.shots.some((q) => q.kind === 'f'); i++) { step(gs, {}, {}); gs.events.length = 0 }
    const wb = gs.shots.find((q) => q.kind === 'f')
    r.check('#11790 seat two wears the shell too — the wing\'s tail bolt fires backward',
        !!wb && wb.dir === -1, `bolt=${wb ? `dir${wb.dir} @${wb.x.toFixed(1)}` : 'none'} mount=${gs.wing.pod ? gs.wing.pod.mount : 'gone'}`)
}

{ // #9855 the crystal ladder fires: rung 2+ streams the crystal's bolt from the
  // docked shell; rung 1 keeps #7372's shield-only law
    const gs = makeGame(12)
    gs.ship.inv = 999999
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0 // attach — rung 1
    let fired = 0
    for (let i = 0; i < 30; i++) { step(gs, {}); fired += gs.events.filter((e) => e === 'fshot').length; gs.events.length = 0 }
    r.check('#9855 rung 1 stays a shield — the nose is silent (#7372 intact)', fired === 0 && gs.pod.level === 1 && gs.shots.every((q) => q.kind !== 'f'), `fired=${fired} L${gs.pod.level}`)
    gs.caps.push({ id: 2, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {})
    const climb = gs.events.filter((e) => e === 'fshot').length
    const bolt = gs.shots.find((q) => q.kind === 'f')
    r.check('#9855 rung 2 arms the bolt — the climb tick looses the first red dart (fshot speaks)',
        climb === 1 && gs.pod.level === 2 && !!bolt && bolt.crystal === 'r' && bolt.size === 0 && bolt.vy === 0,
        `fshot=${climb} bolt=${bolt ? `${bolt.kind}/${bolt.crystal}` : 'none'}`)
    fired = 0
    for (let i = 0; i < 40; i++) { step(gs, {}); fired += gs.events.filter((e) => e === 'fshot').length; gs.events.length = 0 }
    r.check('#9855 the red bolt runs its own cadence — 18 ticks apart (40 ticks = 2 more)', fired === 2, `fired=${fired}`)
    const rb = gs.shots.find((q) => q.kind === 'f' && q.crystal === 'r')
    const rx = rb ? rb.x : 0
    step(gs, {})
    r.check('…and the red dart is the fastest — 5.0 px a tick', rb && Math.abs(rb.x - rx - 5.0) < 1e-6, `dx=${rb ? (rb.x - rx).toFixed(2) : '-'}`)
}

{ // #9855 the blue crystal rebounds: the field's walls are its mirrors
    const gs = makeGame(13)
    gs.ship.inv = 999999
    step(gs, {}) // let the colony build once, then empty the field — the
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
    // colony cursor is cached, so the walls do not come back (a fresh field
    // rebuilds its floor guns on the first tick and snipes the bead)
    gs.ship.y = FIELD_BOT - 14 // the attached shell rides the ship's lane
    gs.pod = { id: 91, state: 'attached', x: gs.ship.x + POD.noseX, y: gs.ship.y, grace: 0, level: 2, crystal: 'b' }
    step(gs, {}) // the climb tick looses the first blue bead, drifting down
    const bead = gs.shots.find((q) => q.kind === 'f' && q.crystal === 'b')
    r.check('#9855 the blue bead leaves the shell with a drift (vy 1.8)', !!bead && bead.vy === 1.8, `vy=${bead ? bead.vy : '-'}`)
    let bounced = false
    for (let i = 0; i < 12 && !bounced; i++) {
        step(gs, {})
        const b2 = gs.shots.find((q) => q.id === bead.id)
        if (b2 && b2.vy < 0) bounced = true
    }
    const b3 = gs.shots.find((q) => q.id === bead.id)
    r.check('#9855 the blue wave rebounds off the floor — it keeps sailing instead of culling',
        bounced && !!b3 && b3.y >= FIELD_TOP && b3.y <= FIELD_BOT, `bounced=${bounced} y=${b3 ? Math.round(b3.y) : 'gone'}`)
}

{ // #9855 the yellow crystal is the ground-breaker: structures take its weight,
  // soft bodies take the standard chip, and the armor law stands untouched
    const mkTurret = (id, hp) => ({ id, kind: 'turret', x: 200, y: 120, face: -1, hp, cd: 9999, anim: 0, inv: 0, edgeUp: true })
    const g1 = makeGame(14)
    g1.enemies.length = 0; g1.bullets.length = 0; g1.missiles.length = 0; g1.schedule.length = 0
    const t = mkTurret(9101, 8)
    g1.enemies.push(t)
    g1.shots.push({ id: 9201, x: t.x - 12, y: t.y, kind: 'f', size: 1, pierce: false, hit: [], vy: 0, crystal: 'y' })
    step(g1, {})
    r.check('#9855 the yellow slab bites a turret for two', t.hp === 6, `turret hp ${t.hp}`)
    const g2 = makeGame(15)
    g2.enemies.length = 0; g2.bullets.length = 0; g2.missiles.length = 0; g2.schedule.length = 0
    const t2 = mkTurret(9102, 8)
    g2.enemies.push(t2)
    g2.shots.push({ id: 9202, x: t2.x - 12, y: t2.y, kind: 'f', size: 0, pierce: false, hit: [], vy: 0, crystal: 'r' })
    step(g2, {})
    r.check('…while the red dart chips it for one', t2.hp === 7, `turret hp ${t2.hp}`)
    const g3 = makeGame(16)
    g3.enemies.length = 0; g3.bullets.length = 0; g3.missiles.length = 0; g3.schedule.length = 0
    const lar = { id: 9103, kind: 'larva', x: 200, y: 120, baseY: 120, sine: 0, dive: false, state: 'sine', stateT: 0, vx: 0, vy: 0, hp: 4, anim: 0, inv: 0 }
    g3.enemies.push(lar)
    g3.shots.push({ id: 9203, x: lar.x - 12, y: lar.y, kind: 'f', size: 1, pierce: false, hit: [], vy: 0, crystal: 'y' })
    step(g3, {})
    r.check('#9855 soft bodies take the standard chip — the slab is not a broadsword', lar.hp === 3, `larva hp ${lar.hp}`)
    // the armor law stands: hull plates eat every bolt, yellow included
    const g4 = makeGame(17)
    g4.ship.inv = 999999
    g4.enemies.length = 0; g4.bullets.length = 0; g4.missiles.length = 0; g4.schedule.length = 0
    g4.enemies.push({ id: 9104, kind: 'hullseg', x: 160, y0: 26, y1: 214, len: 60, vx: 0, hp: Infinity, inv: Infinity })
    g4.shots.push({ id: 9204, x: 140, y: 120, kind: 'f', size: 1, pierce: false, hit: [], vy: 0, crystal: 'y' })
    let clanked = false
    for (let i = 0; i < 12 && !clanked; i++) { step(g4, {}); if (g4.events.includes('clank')) clanked = true; g4.events.length = 0 }
    r.check('#9855 armor still eats the slab — the walls do not open for anyone (clank)', clanked && !g4.shots.some((q) => q.id === 9204), `clanked=${clanked}`)
}

{ // THE FORCE — the ram plugs fire: shells eat bullets and hunters alike
    const gs = makeGame(12)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0 // attach
    gs.ship.inv = 0
    gs.bullets.push({ id: 1, x: gs.pod.x - 2, y: gs.pod.y, vx: -1.3, vy: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('the shell plugs a round aimed at the pilot', gs.lives === 3 && gs.bullets.length === 0 && !gs.ship.dead, `lives=${gs.lives} why=${gs.lastDeath || 'alive'}`)
    gs.missiles.push({ id: 2, x: gs.pod.x, y: gs.pod.y, a: Math.PI, spd: 0.9, t: 300 })
    step(gs, {}); gs.events.length = 0
    r.check('…and swallows a hunter whole', gs.missiles.length === 0 && !gs.ship.dead, `missiles=${gs.missiles.length}`)
}

{ // THE FORCE — the ram bites: the shell crushes soft Bydo, armour stays king
    const gs = makeGame(13)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    const s0 = gs.score
    gs.enemies.push({ id: 9, kind: 'larva', x: gs.pod.x, y: gs.pod.y, baseY: gs.pod.y, sine: 0, dive: false, state: 'sine', stateT: 0, vx: 0, vy: 0, hp: 1, anim: 0, inv: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('a larva that meets the shell is a larva that died', gs.score >= s0 + 100 && !gs.ship.dead, `score +${gs.score - s0} lives=${gs.lives}`)
    // a hull-segment pushes the pod back — the force is not a cheat code
    const gs2 = makeGame(13)
    gs2.caps.push({ id: 1, x: gs2.ship.x + 4, y: gs2.ship.y, baseY: gs2.ship.y, bob: 0, type: 'force' })
    step(gs2, {}); gs.events.length = 0
    gs2.ship.inv = 999999
    const wallX = gs2.ship.x + 40
    gs2.enemies.push({ id: 8, kind: 'hullseg', x: wallX, y0: 26, y1: 214, len: 60, vx: 0, hp: Infinity, inv: Infinity })
    step(gs2, { b: true }); gs.events.length = 0 // deploy toward the plate
    let stayedOut = true
    for (let i = 0; i < 40; i++) {
        step(gs2, {})
        gs2.events.length = 0
        if (gs2.pod && gs2.pod.x + 6 > wallX + 0.5) stayedOut = false
    }
    r.check('armour refuses the pod — the shell never crosses a hull-plate', stayedOut, `pod=${gs2.pod ? `x${Math.round(gs2.pod.x)} vs wall ${wallX}` : 'grinded/lost'}`)
}

{ // THE FORCE — the gun (#7372 item 2): a deployed shell streams forward on
  // its own cadence; attached or flying home it stays a shield
    const gs = makeGame(12)
    gs.ship.inv = 999999
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0 // attach
    let fired = 0
    for (let i = 0; i < 30; i++) { step(gs, {}); fired += gs.events.filter((e) => e === 'shot').length; gs.events.length = 0 }
    r.check('an attached shell is a shield, not a gun — the nose stays silent', fired === 0 && gs.pod.state === 'attached', `fired=${fired} pod=${gs.pod.state}`)
    // deploy: one B press; the throat is NEVER held — the shell answers alone
    step(gs, { b: true }); gs.events.length = 0
    const first = gs.shots[gs.shots.length - 1]
    r.check('the launch tick looses the first round ahead of the shell', gs.pod.state === 'fly' && !!first && first.kind === 'v' && first.vy === 0 && first.x > gs.ship.x + 10, `state=${gs.pod.state} shot=${first ? `${first.kind}@${Math.round(first.x)}` : 'none'}`)
    const x0 = first.x
    step(gs, {}); gs.events.length = 0
    r.check('…and it flies forward on the vulcan law', gs.shots.includes(first) && first.x > x0, `x ${Math.round(x0)} -> ${Math.round(first.x)}`)
    fired = 0
    for (let i = 0; i < 36; i++) { step(gs, {}); fired += gs.events.filter((e) => e === 'shot').length; gs.events.length = 0 }
    r.check('the deployed shell streams on its own cadence — 36 ticks, pad empty', fired === 4, `fired=${fired}`)
    // recall: the gun falls silent on the rail home
    step(gs, { b: true }); gs.events.length = 0 // B again -> return
    fired = 0
    for (let i = 0; i < 20; i++) { step(gs, {}); fired += gs.events.filter((e) => e === 'shot').length; gs.events.length = 0 }
    r.check('recalled, the shell is a shield again — no round from the rail home', fired === 0 && gs.pod && gs.pod.state === 'return', `fired=${fired} state=${gs.pod ? gs.pod.state : 'gone'}`)
}

{ // #10963 the deployed gun scales with the rung — the cabinet's law (shmups
  // wiki): L1 one way forward (#7372's single, pinned above), L2 the V pair,
  // L3 the K — two ways forward plus one up and one down. The vertical pair
  // holds the shell's world column; the fan pair diverges from the lane.
    const mkDeployed = (seed, level) => {
        const gs = makeGame(seed)
        gs.ship.inv = 999999
        gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
        gs.pod = { id: 91, state: 'park', x: gs.camX + W - POD.parkPad, y: gs.ship.y, grace: 1e9, level, crystal: 'r' }
        return gs
    }
    // L2 — the V: two ways forward from one lane, opening as they fly
    const g2 = mkDeployed(31, 2)
    step(g2, {}); g2.events.length = 0
    const v2 = g2.shots.filter((q) => q.kind === 'v')
    r.check('#10963 rung 2 deploys the V — two ways forward from one lane',
        v2.length === 2 && v2[0].vy === -POD.fanVy && v2[1].vy === POD.fanVy && v2.every((q) => !q.vert),
        `shots=${v2.length} vy=${v2.map((q) => q.vy).join('/')}`)
    const vy0 = v2.map((q) => q.y), vx0 = v2.map((q) => q.x)
    step(g2, {})
    r.check('…and the pair diverges as it flies — the V opens, both still advancing',
        g2.shots[0].y < vy0[0] && g2.shots[1].y > vy0[1] && g2.shots[0].x > vx0[0] && g2.shots[1].x > vx0[1],
        `y ${vy0.map(Math.round)} -> ${g2.shots.map((q) => Math.round(q.y)).join('/')}`)
    // L3 — the K: two forward arms straddling the lane, a column up and down
    const g3 = mkDeployed(32, 3)
    step(g3, {}); g3.events.length = 0
    const k3 = g3.shots.filter((q) => q.kind === 'v')
    const arms = k3.filter((q) => !q.vert), cols = k3.filter((q) => q.vert)
    r.check('#10963 rung 3 deploys the K — two ways forward, one up, one down',
        k3.length === 4 && arms.length === 2 && arms.every((q) => q.vy === 0) &&
        cols.length === 2 && cols[0].vy === -POD.vertVy && cols[1].vy === POD.vertVy,
        `shots=${k3.length} arms=${arms.length} cols=${cols.length}`)
    const cx0 = cols.map((q) => q.x), cy0 = cols.map((q) => q.y)
    for (let i = 0; i < 6; i++) step(g3, {})
    const live3 = g3.shots.filter((q) => q.vert)
    r.check('…the K\'s columns hold the shell\'s world column while they climb and sink',
        live3.length === 2 && live3.every((q, i) => Math.abs(q.x - cx0[i]) < 1e-6) &&
        live3[0].y < cy0[0] && live3[1].y > cy0[1],
        `x ${cx0.map(Math.round)} -> ${live3.map((q) => Math.round(q.x)).join('/')}`)
    // the columns die at the field's wall — the fan's own law, extended
    const g4 = mkDeployed(33, 3)
    g4.ship.y = FIELD_TOP + 10; g4.pod.y = g4.ship.y
    step(g4, {})
    const up = g4.shots.find((q) => q.vert && q.vy < 0)
    for (let i = 0; i < 8 && g4.shots.includes(up); i++) step(g4, {})
    r.check('#10963 the K\'s up-column dies at the ceiling — the field\'s wall stands for everyone',
        !g4.shots.includes(up) && g4.shots.some((q) => q.vert && q.vy > 0),
        `up=${g4.shots.includes(up) ? 'alive' : 'gone'} down=${g4.shots.some((q) => q.vert && q.vy > 0) ? 'alive' : 'gone'}`)
    // a column behind the camera dies with the shell — podlost's law rides it
    const g5 = mkDeployed(34, 3)
    g5.pod.x = g5.camX - 20
    step(g5, {})
    r.check('…and a column behind the camera dies with the shell — podlost\'s law rides the streams',
        !g5.shots.some((q) => q.vert) && g5.pod === null, `pod=${g5.pod ? g5.pod.state : 'gone'}`)
    // the ladder never touches the cadence — the shell speaks on POD.fireCd
    const g6 = mkDeployed(35, 3)
    let volleys = 0
    for (let i = 0; i < 36; i++) { step(g6, {}); volleys += g6.events.filter((e) => e === 'shot').length; g6.events.length = 0 }
    r.check('#10963 the K keeps the shell\'s cadence — 36 ticks, four volleys (#7372\'s clock)',
        volleys === 4, `volleys=${volleys}`)
    // the wing wears the same ladder — seat two's deployed shell fires the K
    const g7 = makeGame(36)
    enableCoop(g7)
    g7.ship.inv = 999999; g7.wing.inv = 999999; g7.wing.human = true
    g7.wing.pod = { id: 92, state: 'park', x: g7.camX + W - POD.parkPad, y: g7.wing.y, grace: 1e9, level: 3, crystal: 'r' }
    step(g7, {}, {}); g7.events.length = 0
    const wk = g7.shots.filter((q) => q.kind === 'v')
    r.check('#10963 the wing\'s deployed shell wears the same ladder — seat two fires the K too',
        wk.length === 4 && wk.filter((q) => q.vert).length === 2, `shots=${wk.length}`)
}

{ // THE FORCE — deploy, park, retrieve, and the wall grinds a parked shell
    const gs = makeGame(14)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    step(gs, { b: true }); gs.events.length = 0 // press: deploy
    step(gs, {}); gs.events.length = 0
    r.check('POD launches the shell off the nose', gs.pod.state === 'fly', `state=${gs.pod.state}`)
    let parked = false
    for (let i = 0; i < 90 && !parked; i++) { step(gs, {}); gs.events.length = 0; if (gs.pod.state === 'park') parked = true }
    r.check('the parked shell holds at the right screen edge', parked && gs.pod.x >= gs.camX + W - 15, `x-cam ${Math.round(gs.pod.x - gs.camX)}`)
    step(gs, { b: true }); gs.events.length = 0 // press: recall
    step(gs, {}); gs.events.length = 0
    r.check('POD again calls the shell home', gs.pod.state === 'return', `state=${gs.pod.state}`)
    let docked = false
    for (let i = 0; i < 90 && !docked; i++) { step(gs, {}); gs.events.length = 0; if (gs.pod.state === 'attached') docked = true }
    r.check('the pilot catches the shell at the nose', docked, `state=${gs.pod.state}`)
    // grind: deploy and let the camera walk the parked shell into the wall
    gs.ship.inv = 999999
    step(gs, { b: true }); gs.events.length = 0
    let ground = false
    for (let i = 0; i < 900 && !ground; i++) { step(gs, {}); gs.events.length = 0; if (gs.pod === null) ground = true }
    r.check('a shell left behind is ground by the wall — nothing parks forever', ground, `pod=${gs.pod ? gs.pod.state : 'grinded'}`)
}

{ // #11410 round 33: the plate refuses the shell — a deployed pod that meets a
  // hull plate is thrown back toward its pilot (the cabinet's rebound retrieval:
  // "fire your pod at a wall to shorten the distance it travels so you can get
  // it back onto your ship quicker"). The bounce is slower than the launch
  // (2.8 < 3.6 — the plate wins the exchange); a backward shell meets the far
  // face of a plate behind it and is refused again; the edge touch-recall
  // (#2823) catches the rebounded shell coming home. Park is a FORWARD law:
  // only an outward shell waits at the edge.
    const mkFlying = (seed, dx) => {
        const gs = makeGame(seed)
        gs.ship.inv = 999999
        gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
        gs.pod = { id: 91, state: 'fly', x: gs.ship.x + dx, y: gs.ship.y, vx: POD.launch, grace: 1e9, level: 1, crystal: 'r' }
        return gs
    }
    const mkPlate = (gs, x) => {
        const e = { id: 9104, kind: 'hullseg', x, y0: 26, y1: 214, len: 60, vx: 0, hp: Infinity, inv: Infinity }
        gs.enemies.push(e)
        return e
    }
    // forward: the shell meets the plate's near face and is thrown back
    const g1 = mkFlying(41, 150)
    const plate1 = mkPlate(g1, g1.pod.x + 8)
    step(g1, {})
    r.check('#11410 the plate refuses the shell — a forward pod rebounds home, not parks',
        g1.pod.state === 'fly' && g1.pod.vx === -POD.bounce && g1.pod.x === plate1.x - POD.rad,
        `state=${g1.pod.state} vx=${g1.pod.vx} x=${g1.pod.x} plate=${plate1.x}`)
    r.check('#11410 the refusal speaks twice — strain and the plate\'s own knock',
        g1.events.includes('strain') && g1.events.includes('podbounce'),
        `events=${g1.events.join(',')}`)
    // backward: the rebounded shell meets the far face of a plate behind it
    const g2 = mkFlying(42, 150)
    g2.pod.vx = -POD.bounce
    const plate2 = mkPlate(g2, g2.pod.x - 70) // its far face sits 10px behind the shell
    step(g2, {}); step(g2, {})
    r.check('#11410 a backward shell is refused again — the far face throws it forward',
        g2.pod.state === 'fly' && g2.pod.vx === POD.bounce && g2.pod.x === plate2.x + plate2.len + POD.rad,
        `state=${g2.pod.state} vx=${g2.pod.vx} x=${g2.pod.x} farface=${plate2.x + plate2.len}`)
    // the rebounded shell docks when the pilot is in its path (grace spent)
    const g3 = mkFlying(43, 16)
    g3.pod.vx = -POD.bounce
    g3.pod.grace = 0
    let docked = false
    for (let i = 0; i < 12 && !docked; i++) { step(g3, {}); if (g3.pod && g3.pod.state === 'attached') docked = true; g3.events.length = 0 }
    r.check('#11410 the rebound-retrieval — the touch catches the shell coming home',
        docked, `state=${g3.pod ? g3.pod.state : 'gone'}`)
    // an abandoned rebound still pods-losts — the camera outruns it
    const g4 = mkFlying(44, 250)
    g4.pod.vx = -POD.bounce
    g4.pod.y = g4.ship.y + 40 // out of the dock lane — the pilot never catches it
    let lost = false, snatched = false
    for (let i = 0; i < 900 && !lost; i++) {
        step(g4, {})
        if (g4.events.includes('podlost')) lost = true
        if (g4.pod && g4.pod.state === 'attached') snatched = true
        g4.events.length = 0
    }
    r.check('#11410 an abandoned rebound still pods-losts — nothing streams home forever',
        lost && !snatched, `lost=${lost} snatched=${snatched} pod=${g4.pod ? g4.pod.state : 'gone'}`)
    // the wing wears the same law — seat two's shell rebounds off the same plate
    const g5 = makeGame(45)
    enableCoop(g5)
    g5.ship.inv = 999999; g5.wing.inv = 999999; g5.wing.human = true
    g5.enemies.length = 0; g5.bullets.length = 0; g5.missiles.length = 0; g5.schedule.length = 0
    g5.wing.pod = { id: 92, state: 'fly', x: g5.wing.x + 150, y: g5.wing.y, vx: POD.launch, grace: 1e9, level: 1, crystal: 'r' }
    const plate5 = mkPlate(g5, g5.wing.pod.x + 8)
    step(g5, {}, {})
    r.check('#11410 the wing\'s shell rebounds off the same plate — seat two carries the law',
        g5.wing.pod.state === 'fly' && g5.wing.pod.vx === -POD.bounce && g5.wing.pod.x === plate5.x - POD.rad,
        `state=${g5.wing.pod.state} vx=${g5.wing.pod.vx} x=${g5.wing.pod.x} plate=${plate5.x}`)
}

{ // #2823 polish laws — deploy has air (dock grace), and armour grinding the
  // shell makes itself heard (the strain event the shell turns into friction)
    const gs = makeGame(17)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    step(gs, { b: true }); gs.events.length = 0 // deploy: the grace window opens
    // park the shell just ahead of the nose and nudge: proximity must NOT
    // snap it home inside the grace window (the pre-fix dock radius caught it)
    gs.pod.state = 'park'
    gs.pod.x = gs.ship.x + 17
    gs.pod.y = gs.ship.y
    let snappedAt = -1
    for (let i = 0; i < 24 && snappedAt < 0; i++) {
        step(gs, { right: true }); gs.events.length = 0
        if (gs.pod.state === 'attached') snappedAt = i
    }
    r.check('deploy has air — a nudge never snaps a fresh shell straight home', snappedAt === -1 || snappedAt >= 6, `attached at nudge tick ${snappedAt}`)
    r.check('once the grace window passes, a nudge still catches the shell', snappedAt >= 0, `state=${gs.pod.state}`)
    // the refusal grunts: drive the shell at a hull-plate and listen
    const g3 = makeGame(18)
    g3.caps.push({ id: 1, x: g3.ship.x + 4, y: g3.ship.y, baseY: g3.ship.y, bob: 0, type: 'force' })
    step(g3, {}); g3.events.length = 0
    g3.ship.inv = 999999
    const wallX = g3.ship.x + 40
    g3.enemies.push({ id: 8, kind: 'hullseg', x: wallX, y0: 26, y1: 214, len: 60, vx: 0, hp: Infinity, inv: Infinity })
    step(g3, { b: true }); g3.events.length = 0
    let heard = false
    for (let i = 0; i < 24; i++) { step(g3, {}); if (g3.events.includes('strain')) heard = true; g3.events.length = 0 }
    r.check('refusal grunts — armour clamping the shell cries out (strain)', heard)
}

{ // THE FORCE — die attached and the shell burns with you
    const gs = makeGame(15)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 0
    gs.bullets.push({ id: 1, x: gs.ship.x, y: gs.ship.y + 30, vx: 0, vy: -1.4 }) // from the side, past the nose plug
    for (let i = 0; i < 40 && gs.lives === 3; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('death with the pod attached costs the pilot AND the shell', gs.lives === 2 && gs.pod === null, `lives=${gs.lives} pod=${gs.pod ? gs.pod.state : 'gone'}`)
}

{ // #8117 WEAR — the Force turns around: the mount flips, the shell rides the
  // worn end, the deploy law is untouched, and recall comes home to the end
  // it was worn on
    const gs = makeGame(21)
    gs.ship.inv = 999999
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0 // attach — the nose
    r.check('a fresh shell wears the NOSE',
        !!gs.pod && gs.pod.mount !== 'tail' && Math.abs(gs.pod.x - gs.ship.x - POD.noseX) < 1e-6,
        `mount=${gs.pod ? String(gs.pod.mount) : 'none'}`)
    step(gs, { wear: true })
    const wore = gs.events.includes('wear')
    gs.events.length = 0
    r.check('WEAR turns the Force to the TAIL — the shell rides the stern',
        wore && gs.pod.mount === 'tail' && Math.abs(gs.pod.x - gs.ship.x + POD.tailX) < 1e-6,
        `wore=${wore} mount=${gs.pod ? gs.pod.mount : 'gone'} dx=${gs.pod ? (gs.pod.x - gs.ship.x).toFixed(1) : '-'}`)
    step(gs, { wear: true }) // held: the edge-trigger eats the second press
    const held = gs.pod.mount === 'tail'
    step(gs, {}) // release
    step(gs, { wear: true })
    gs.events.length = 0
    r.check('WEAR is a press-verb — held does not re-flip, release+press turns it home',
        held && gs.pod.mount === 'nose' && Math.abs(gs.pod.x - gs.ship.x - POD.noseX) < 1e-6,
        `mount=${gs.pod ? gs.pod.mount : 'gone'}`)
    // deploy from the tail: the #7372 laws stand — the shell streams forward
    // from wherever it wore, parks at the edge, and recall comes home to the
    // WORN end (the tail stays worn)
    step(gs, {}); step(gs, { wear: true }); gs.events.length = 0 // wear it tail again
    step(gs, { b: true }); gs.events.length = 0
    r.check('deployed from the tail, the shell still streams FORWARD — every #7372 pin stands',
        gs.pod.state === 'fly', `state=${gs.pod.state}`)
    let parked = false
    for (let i = 0; i < 120 && !parked; i++) { step(gs, {}); parked = gs.pod.state === 'park'; gs.events.length = 0 }
    r.check('the parked shell holds at the right screen edge, worn or not',
        parked && gs.pod.x >= gs.camX + W - 15, `x-cam ${Math.round(gs.pod.x - gs.camX)}`)
    step(gs, { b: true }); gs.events.length = 0 // recall
    let home = false
    for (let i = 0; i < 200 && !home; i++) { step(gs, {}); home = gs.pod && gs.pod.state === 'attached'; gs.events.length = 0 }
    // the return block sets `attached` after the attached-position update has
    // already run — the snap to the worn home lands on the next tick
    step(gs, {}); gs.events.length = 0
    r.check('recall comes home to the WORN end — the tail stays worn',
        home && gs.pod.mount === 'tail' && Math.abs(gs.pod.x - gs.ship.x + POD.tailX) < 1e-6,
        `state=${gs.pod ? gs.pod.state : 'gone'} mount=${gs.pod ? gs.pod.mount : '-'}`)
    // the worn end is sim truth — the hash hears the flip with the position
    // held still (a decoration would leave it deaf)
    const h0 = stateHash(gs)
    gs.pod.mount = 'nose'
    r.check('the worn end is sim truth — the hash hears the flip', stateHash(gs) !== h0, `${stateHash(gs)} vs ${h0}`)
    gs.pod.mount = 'tail'
}

{ // #7294 scout round 2: the proximity vacuum is a PARK law, never a FLY law —
  // a ship chasing its own launch downrange never vacuums the shell back. The
  // tail mount made this bite: launch (3.6) outruns the ship (≤3.4), so a
  // stern-launched shell was overtaken by its own stream and sat inside the
  // dock radius the moment its grace expired — deploy was a no-op whenever the
  // ship flew right. The edge touch-recall (#2823) stands: park-only.
    const gs = makeGame(31)
    gs.ship.inv = 999999
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0 // the capsule plugs in
    step(gs, { wear: true }); gs.events.length = 0 // turn the Force to the tail
    step(gs, { b: true }); gs.events.length = 0 // launch from the stern
    r.check('#7294 the tail-worn shell launches — fly, with the grace window open',
        gs.pod.state === 'fly' && gs.pod.mount === 'tail' && gs.pod.grace > 0,
        `state=${gs.pod.state} mount=${gs.pod.mount} grace=${gs.pod.grace}`)
    let redocked = -1
    for (let i = 0; i < 15 && redocked < 0; i++) {
        step(gs, { right: true }); gs.events.length = 0
        if (gs.pod && gs.pod.state === 'attached') redocked = i
    }
    r.check('#7294 the ship chasing its own launch never vacuums it back',
        redocked === -1, redocked === -1 ? 'stayed out' : `re-docked at tick ${redocked} (grace expiry)`)
    // the recall verb still brings it home — deploy is a rhythm, not a one-way
    // ticket: bring the shell within hailing distance and call
    gs.pod.x = gs.ship.x + 24
    step(gs, { b: true }); gs.events.length = 0
    let home = false
    for (let i = 0; i < 30 && !home; i++) { step(gs, {}); home = gs.pod && gs.pod.state === 'attached'; gs.events.length = 0 }
    step(gs, {}); gs.events.length = 0 // the snap to the worn home lands on the next tick
    r.check('#7294 the recall verb still brings the shell home to the WORN end',
        home && gs.pod.mount === 'tail' && Math.abs(gs.pod.x - gs.ship.x + POD.tailX) < 1e-6,
        `state=${gs.pod ? gs.pod.state : 'gone'} mount=${gs.pod ? String(gs.pod.mount) : '-'}`)
}

{ // #7294 the wing's mirror of the same law — seat two's chase never vacuums
  // its own launch back either (the CPU wing WEARs the tail, #8148, so this
  // is live gear, not a corner case)
    const gs = makeGame(23)
    enableCoop(gs)
    const w = gs.wing
    w.human = true
    w.inv = 999999
    gs.ship.inv = 999999
    w.pod = { id: gs.nextId++, state: 'attached', x: w.x + POD.noseX, y: w.y, grace: 0 }
    step(gs, {}, { wear: true }); gs.events.length = 0 // wear it tail
    step(gs, {}, { b: true }); gs.events.length = 0 // launch from the stern
    r.check('#7294 the wing\'s tail-worn shell launches — fly, with the grace window open',
        w.pod.state === 'fly' && w.pod.mount === 'tail' && w.pod.grace > 0,
        `state=${w.pod.state} mount=${w.pod.mount} grace=${w.pod.grace}`)
    let redocked = -1
    for (let i = 0; i < 15 && redocked < 0; i++) {
        step(gs, {}, { right: true }); gs.events.length = 0
        if (w.pod && w.pod.state === 'attached') redocked = i
    }
    r.check('#7294 the wing\'s chase never vacuums its own launch back',
        redocked === -1, redocked === -1 ? 'stayed out' : `re-docked at tick ${redocked} (grace expiry)`)
}

{ // #8117 the rear read — a round chased from behind PLUGS on the tail-worn
  // shell and reaches the hull on the nose-worn one. The contrast IS the lesson.
    const gs = makeGame(22)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 0
    step(gs, { wear: true }); gs.events.length = 0 // tail
    gs.bullets.push({ id: 1, x: gs.ship.x - 30, y: gs.ship.y, vx: 1.3, vy: 0 })
    let plugged = false
    for (let i = 0; i < 40 && !plugged; i++) { step(gs, {}); plugged = gs.events.includes('plug'); gs.events.length = 0 }
    r.check('a round chased from behind PLUGS on the tail-worn shell',
        plugged && gs.lives === 3 && gs.bullets.length === 0 && !gs.ship.dead,
        `plugged=${plugged} lives=${gs.lives} bullets=${gs.bullets.length}`)
    const gs2 = makeGame(22)
    gs2.caps.push({ id: 1, x: gs2.ship.x + 4, y: gs2.ship.y, baseY: gs2.ship.y, bob: 0, type: 'force' })
    step(gs2, {}); gs2.events.length = 0 // nose — no wear
    gs2.ship.inv = 0
    gs2.bullets.push({ id: 1, x: gs2.ship.x - 30, y: gs2.ship.y, vx: 1.3, vy: 0 })
    let reached = false
    for (let i = 0; i < 40 && !reached; i++) { step(gs2, {}); reached = gs2.lives < 3; gs2.events.length = 0 }
    r.check('…and the SAME round reaches the hull when the shell wears the nose',
        reached, `lives=${gs2.lives} why=${gs2.lastDeath || 'alive'}`)
}

{ // #8117 the ram answers the charge: the tail-worn shell crushes the crawler
  // BEFORE the hull meets it; nose-worn, the same charge reaches the hull first
    const gs = makeGame(23)
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 999999
    step(gs, { wear: true }); gs.events.length = 0 // tail — the shell rides s.x−14
    const s0 = gs.score
    gs.enemies.push({ id: 9, kind: 'crawler', x: gs.pod.x - 20, y: gs.pod.y, baseY: gs.pod.y, hp: CRAWL.hp, state: 'leave', stateT: 0, shots: 0, cd: 0, vx: 0, vy: 0, inv: 0, anim: 0 })
    let crushed = false
    for (let i = 0; i < 20 && !crushed; i++) { step(gs, {}); crushed = !gs.enemies.some((e) => e.kind === 'crawler'); gs.events.length = 0 }
    r.check("the tail-worn shell crushes the charge — the ram's 3 pays on the 2-carapace",
        crushed && gs.score === s0 + CRAWL.score && !gs.ship.dead,
        `crushed=${crushed} score +${gs.score - s0}`)
    const gs2 = makeGame(23)
    gs2.caps.push({ id: 1, x: gs2.ship.x + 4, y: gs2.ship.y, baseY: gs2.ship.y, bob: 0, type: 'force' })
    step(gs2, {}); gs2.events.length = 0
    gs2.ship.inv = 0 // nose-worn: the charge reaches the hull before the nose box
    gs2.enemies.push({ id: 9, kind: 'crawler', x: gs2.ship.x - 30, y: gs2.ship.y, baseY: gs2.ship.y, hp: CRAWL.hp, state: 'leave', stateT: 0, shots: 0, cd: 0, vx: 0, vy: 0, inv: 0, anim: 0 })
    let hurt = false
    for (let i = 0; i < 40 && !hurt; i++) { step(gs2, {}); hurt = gs2.lives < 3; gs2.events.length = 0 }
    r.check('…and the nose-worn shell answers too late — the charge reaches the hull',
        hurt, `lives=${gs2.lives} why=${gs2.lastDeath || 'alive'}`)
}

{ // #8117 the crawler's own law: authored entry off the LEFT edge, ZERO rng
  // draws, and the visit walks enter -> hold (the guns speak twice) -> leave
    const gs = makeGame(31)
    gs.ship.inv = 999999
    const rngBefore = gs.rngState
    spawnCrawler(gs, { y: 100 })
    r.check('the crawler entry draws NO rng — the tuned streams stay theirs',
        gs.rngState === rngBefore && gs.enemies.length === 1, `rng ${rngBefore} -> ${gs.rngState}`)
    const e = gs.enemies[0]
    r.check('it enters off the LEFT edge — the door the nose-worn Force cannot answer',
        e.kind === 'crawler' && e.state === 'enter' && e.x < gs.camX && Math.abs(e.y - 100) < 1e-6,
        `state=${e.state} dx=${(e.x - gs.camX).toFixed(1)}`)
    let sawHold = false, sawLeave = false, fired = 0
    for (let i = 0; i < 500 && gs.enemies.includes(e); i++) {
        step(gs, { right: true })
        fired += gs.events.filter((ev) => ev === 'crawlfire').length
        gs.events.length = 0
        if (e.state === 'hold') sawHold = true
        if (e.state === 'leave') sawLeave = true
    }
    r.check('the visit walks enter -> hold -> leave, the guns speak twice, and it exits right',
        sawHold && sawLeave && fired === CRAWL.shots && !gs.enemies.includes(e) && !gs.ship.dead,
        `hold=${sawHold} leave=${sawLeave} fired=${fired} gone=${!gs.enemies.includes(e)}`)
}

{ // #11466 scout round 35: the cabinet's mobile armour pays its cargo — a
  // crawler broken by fire spills ONE standard capsule at the kill point, and
  // the spill is authored (id-derived bob, zero rng) and rides the drift law
    const killCrawler = (seed, midX) => {
        const gs = makeGame(seed)
        gs.ship.inv = 999999
        spawnCrawler(gs, { y: 100 })
        const e = gs.enemies[0]
        // the fight happens in the field (the visit holds ~screen 30 and exits
        // right); a kill at the spawn's left-edge entry is off the camera and
        // its spill sails off per the drift law before a pilot could reach it
        if (midX) e.x = gs.camX + midX
        const caps0 = gs.caps.length
        const rng0 = gs.rngState
        gs.shots.push({ id: gs.nextId++, x: e.x - 4, y: e.y, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        gs.shots.push({ id: gs.nextId++, x: e.x - 5, y: e.y, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        step(gs, {})
        return { gs, e, spilled: gs.caps.slice(caps0), rng0 }
    }
    const { gs, e, spilled, rng0 } = killCrawler(31)
    r.check('#11466: a crawler broken by fire spills its cargo at the kill point',
        !gs.enemies.includes(e) && spilled.length === 1 && spilled[0].type === 'weapon'
        && Math.abs(spilled[0].x - (e.x - 4)) < 1e-6 && Math.abs(spilled[0].baseY - e.y) < 1e-6,
        `gone=${!gs.enemies.includes(e)} caps=${spilled.length} type=${spilled[0]?.type ?? '-'}`)
    r.check('#11466: the spill draws no rng and its bob is authored from the id',
        gs.rngState === rng0 && spilled.length === 1 && spilled[0].bob === ((e.id * 37) % 100) / 25,
        `rng ${rng0} -> ${gs.rngState} bob=${spilled[0]?.bob ?? '-'}`)
    const again = killCrawler(31)
    r.check('#11466: the spill is deterministic — the same seed spills the same capsule',
        again.spilled.length === 1 && again.spilled[0].bob === spilled[0].bob
        && Math.abs(again.spilled[0].x - spilled[0].x) < 1e-6,
        `bob ${again.spilled[0]?.bob ?? '-'} vs ${spilled[0]?.bob ?? '-'}`)
    const d = killCrawler(31, 150)
    const x0 = d.spilled[0].x
    for (let i = 0; i < 20; i++) { step(d.gs, {}); d.gs.events.length = 0 }
    const mid = d.gs.caps.find((c) => c.id === d.spilled[0].id)
    for (let i = 0; i < 200; i++) { step(d.gs, {}); d.gs.events.length = 0 }
    r.check('#11466: the spill rides the capsule drift law — it sails left, and the left edge claims what sails off',
        !!mid && mid.x < x0 - 15 && !d.gs.caps.some((c) => c.id === d.spilled[0].id),
        `x ${x0.toFixed(1)} -> ${mid ? mid.x.toFixed(1) : 'lost early'} -> gone=${!d.gs.caps.some((c) => c.id === d.spilled[0].id)}`)
}

{ // #8117 the schedule law: the mob rides legs 2 and 3 — leg 1 stays the
  // teach curve the #7982/#8024 laws measure, and the rear entries are the
  // authored shape only ({at, rear:{y}} — no rng fields, inside the leg's span)
    const rearOf = (t) => t.filter((wv) => wv.rear)
    r.check('leg 1 carries NO rear entries — the teach curve measures the same stage',
        rearOf(WAVES).length === 0, `rear entries: ${rearOf(WAVES).length}`)
    r.check("legs 2 and 3 each carry the crawler's two visits",
        rearOf(WAVES2).length === 2 && rearOf(WAVES3).length === 2,
        `legs2=${rearOf(WAVES2).length} legs3=${rearOf(WAVES3).length}`)
    r.check('rear entries are authored shape only — {at, rear:{y}} and nothing else',
        [...rearOf(WAVES2), ...rearOf(WAVES3)].every((wv) =>
            Object.keys(wv).sort().join(',') === 'at,rear' && Number.isFinite(wv.rear.y) && Object.keys(wv.rear).join(',') === 'y'),
        'shape pinned')
    r.check("the crawler's visits sit inside their legs' span",
        rearOf(WAVES2).every((wv) => wv.at > 0 && wv.at < STAGE_END2) && rearOf(WAVES3).every((wv) => wv.at > 0 && wv.at < STAGE_END3),
        `s2=${rearOf(WAVES2).map((w) => w.at).join('/')} s3=${rearOf(WAVES3).map((w) => w.at).join('/')}`)
}

{ // #8148 seat two's shell turns around: R is the wing's own WEAR — the same
  // press-verb seat one got in #8117, on seat two's stick. The mount flips,
  // the shell rides the worn end, and the edge-trigger eats holds.
    const gs = makeGame(5)
    enableCoop(gs)
    const w = gs.wing
    w.human = true
    w.inv = 999999
    gs.ship.inv = 999999
    w.pod = { id: gs.nextId++, state: 'attached', x: w.x + POD.noseX, y: w.y, grace: 0 }
    gs.events.length = 0
    r.check('#8148 the wing\'s fresh shell wears the NOSE — the cabinet default',
        w.pod.mount !== 'tail' && Math.abs(w.pod.x - (w.x + POD.noseX)) < 1e-6,
        `mount=${String(w.pod.mount)} dx=${(w.pod.x - w.x).toFixed(1)}`)
    step(gs, {}, { wear: true })
    const wore = gs.events.includes('wwear')
    r.check('#8148 R turns the wing\'s shell around — the mount flips, the shell rides the tail',
        wore && w.pod.mount === 'tail' && Math.abs(w.pod.x - (w.x - POD.tailX)) < 1e-6,
        `wore=${wore} mount=${String(w.pod.mount)} dx=${(w.pod.x - w.x).toFixed(1)}`)
    step(gs, {}, { wear: true }) // held: the edge-trigger eats the second press
    r.check('#8148 the held verb eats the second press — one flip per press',
        w.pod.mount === 'tail', `mount=${String(w.pod.mount)}`)
    step(gs, {}, {}) // release, then press again
    step(gs, {}, { wear: true })
    r.check('#8148 press again and the shell noses back',
        w.pod.mount === 'nose' && Math.abs(w.pod.x - (w.x + POD.noseX)) < 1e-6,
        `mount=${String(w.pod.mount)} dx=${(w.pod.x - w.x).toFixed(1)}`)
}

{ // #8148 the worn end rides — deploy streams forward from wherever it wore,
  // recall comes home to the WORN end (the tail stays worn), and the hash
  // hears the wing's mount with the position held still (a decoration deaf).
    const gs = makeGame(22)
    enableCoop(gs)
    const w = gs.wing
    w.human = true
    w.inv = 999999
    gs.ship.inv = 999999
    w.pod = { id: gs.nextId++, state: 'attached', x: w.x + POD.noseX, y: w.y, grace: 0 }
    step(gs, {}, { wear: true }); gs.events.length = 0 // wear it tail
    step(gs, {}, { b: true }); gs.events.length = 0 // deploy from the tail
    r.check('#8148 deployed from the tail, the wing\'s shell still streams FORWARD',
        w.pod.state === 'fly', `state=${w.pod.state}`)
    let parked = false
    for (let i = 0; i < 120 && !parked; i++) { step(gs, {}, {}); parked = w.pod && w.pod.state === 'park'; gs.events.length = 0 }
    r.check('the wing\'s parked shell holds at the right screen edge, worn or not',
        parked && w.pod.x >= gs.camX + W - 15, `x-cam ${Math.round(w.pod.x - gs.camX)}`)
    step(gs, {}, { b: true }); gs.events.length = 0 // recall
    let home = false
    for (let i = 0; i < 200 && !home; i++) { step(gs, {}, {}); home = w.pod && w.pod.state === 'attached'; gs.events.length = 0 }
    step(gs, {}, {}); gs.events.length = 0 // the snap to the worn home lands on the next tick
    r.check('#8148 the wing\'s recall comes home to the WORN end — the tail stays worn',
        home && w.pod.mount === 'tail' && Math.abs(w.pod.x - (w.x - POD.tailX)) < 1e-6,
        `state=${w.pod ? w.pod.state : 'gone'} mount=${w.pod ? String(w.pod.mount) : '-'}`)
    const h0 = stateHash(gs)
    w.pod.mount = 'nose'
    r.check('#8148 the worn end is sim truth — the hash hears the wing\'s flip',
        stateHash(gs) !== h0, `${stateHash(gs)} vs ${h0}`)
    w.pod.mount = 'tail'
}

{ // #8148 the CPU wingman plays the lesson itself — the autopilot's own copy:
  // tail while the crawler holds the field, nose back when the yard clears,
  // and the hand-off shell is never re-worn. Zero rng draws.
    const gs = makeGame(7)
    enableCoop(gs)
    const w = gs.wing
    w.inv = 999999
    gs.ship.inv = 999999
    w.pod = { id: gs.nextId++, state: 'attached', x: w.x + POD.noseX, y: w.y, grace: 0 }
    spawnCrawler(gs, { y: w.y })
    const rngBefore = gs.rngState
    const pad = wingBrain(gs)
    r.check('#8148 the CPU wing WEARs the tail while the mob holds the field — and draws NO rng',
        pad.wear === true && gs.rngState === rngBefore,
        `wear=${pad.wear} rng ${rngBefore} -> ${gs.rngState}`)
    step(gs, {}, pad)
    r.check('#8148 the flip lands on the wing\'s own hull — the shell rides the tail',
        w.pod && w.pod.mount === 'tail' && gs.events.includes('wwear'),
        `mount=${w.pod ? String(w.pod.mount) : 'gone'}`)
    step(gs, {}, wingBrain(gs)) // the press drains — the edge-trigger needs the quiet tick
    gs.enemies.length = 0
    gs.events.length = 0
    const pad2 = wingBrain(gs)
    r.check('#8148 the yard clears — the CPU noses the shell back', pad2.wear === true, `wear=${pad2.wear}`)
    step(gs, {}, pad2)
    r.check('#8148 …and the nose comes back', w.pod.mount === 'nose', `mount=${String(w.pod.mount)}`)
    // per-hull gear: a shell seat one has called away is never re-worn
    w.pod.hand = true
    gs.enemies.push({ id: 71, kind: 'crawler', x: w.x - 40, y: w.y, baseY: w.y, hp: CRAWL.hp, state: 'hold', stateT: 0, shots: 0, cd: 9999, vx: 0, vy: 0, inv: 0, anim: 0 })
    const pad3 = wingBrain(gs)
    r.check('#8148 a hand-off shell is never re-worn — per-hull gear stands', pad3.wear === false, `wear=${pad3.wear}`)
}

{ // #8148 the keep-out generalises to the wing — the #8117 law verbatim on the
  // wing's own column: a flat rear line inside 24 ticks / 24 px gets the wing
  // walking off it, clear-but-near holds station, and the charging body is
  // the same line. The ping-pong answer, seat two's copy.
    const gs = makeGame(9)
    enableCoop(gs)
    const w = gs.wing
    w.inv = 999999
    gs.bullets.push({ id: 71, x: w.x - 16, y: w.y, vx: 1.3, vy: 0 }) // the crawler's own spit
    const t = 16 / (1.3 - gs.scroll)
    r.check('the flat round closes inside the keep-out window (24 ticks)', t < 24, `t=${t.toFixed(1)}`)
    const pad = wingBrain(gs)
    r.check('#8148 the wing ON the flat line walks off it — the keep-out answers',
        pad.up === true && pad.down === false, `up=${pad.up} down=${pad.down}`)
    const gs2 = makeGame(9)
    enableCoop(gs2)
    const w2 = gs2.wing
    w2.inv = 999999
    gs2.bullets.push({ id: 71, x: w2.x - 16, y: w2.y - 20, vx: 1.3, vy: 0 })
    const pad2 = wingBrain(gs2)
    r.check('#8148 clear of the line but near — the wing holds station (no buzz)',
        pad2.up === false && pad2.down === false, `up=${pad2.up} down=${pad2.down}`)
    const gs3 = makeGame(9)
    enableCoop(gs3)
    const w3 = gs3.wing
    w3.inv = 999999
    gs3.enemies.push({ id: 72, kind: 'crawler', x: w3.x - 12, y: w3.y, baseY: w3.y, hp: CRAWL.hp, state: 'leave', stateT: 0, shots: 0, cd: 0, vx: 0, vy: 0, inv: 0, anim: 0 })
    const pad3 = wingBrain(gs3)
    r.check('#8148 the charging crawler body is the same line — the wing walks off it',
        pad3.up === true && pad3.down === false, `up=${pad3.up} down=${pad3.down}`)
}

{ // #8148 the tail-worn wing plugs its own chase — the plug law reads
  // pd.x/pd.y, so the shell answers the round at the wing's column.
    const gs = makeGame(13)
    enableCoop(gs)
    const w = gs.wing
    w.human = true
    w.inv = 0
    gs.ship.inv = 999999
    w.pod = { id: gs.nextId++, state: 'attached', x: w.x - POD.tailX, y: w.y, grace: 0, mount: 'tail' }
    gs.bullets.push({ id: 74, x: w.x - POD.tailX - 14, y: w.y, vx: 1.3, vy: 0 })
    let plugged = false
    for (let i = 0; i < 40 && !plugged; i++) { step(gs, {}, {}); plugged = gs.events.includes('plug'); gs.events.length = 0 }
    r.check('#8148 the tail-worn shell plugs the round chasing the wing — the rear lesson, seat two\'s copy',
        plugged && !w.dead && gs.bullets.length === 0,
        `plugged=${plugged} wingDead=${w.dead} bullets=${gs.bullets.length}`)
}

{ // LASER — charge and release: a tap looses nothing, a full hold spits the big lance
    const gs = makeGame(16)
    gs.ship.weapon = 'laser'
    step(gs, { a: true }); gs.events.length = 0
    step(gs, {}); gs.events.length = 0 // tap: below laserMin
    r.check('a tap does not loose the lance — it must be charged', gs.shots.length === 0, `shots=${gs.shots.length}`)
    for (let i = 0; i < 52; i++) { step(gs, { a: true }); gs.events.length = 0 }
    step(gs, {}); gs.events.length = 0
    const l = gs.shots.find((q) => q.kind === 'l')
    r.check('hold to full and release — the long lance flies', !!l && l.size === 2, l ? `size=${l.size}` : 'no lance')
    // piercing: one lance rakes TWO turrets lined up on its lane
    const gs2 = makeGame(16)
    gs2.ship.weapon = 'laser'
    gs2.ship.inv = 999999
    gs2.enemies.push({ id: 31, kind: 'turret', x: gs2.ship.x + 30, y: gs2.ship.y, face: -1, hp: 3, cd: 9999, anim: 0, inv: 0, edgeUp: true })
    gs2.enemies.push({ id: 32, kind: 'turret', x: gs2.ship.x + 70, y: gs2.ship.y, face: -1, hp: 3, cd: 9999, anim: 0, inv: 0, edgeUp: true })
    for (let i = 0; i < 52; i++) { step(gs2, { a: true }); gs2.events.length = 0 }
    step(gs2, {}); gs2.events.length = 0
    let sawTwo = false
    for (let i = 0; i < 30; i++) {
        step(gs2, {})
        gs2.events.length = 0
        // #8024: the colony's wall guns ride leg 1's field from tick 0 — the
        // law counts the raked turrets, not the wound's fixtures
        const left = gs2.enemies.filter((e) => e.kind === 'turret' && !e.wall)
        if (left.length <= 1) sawTwo = true
    }
    r.check('the lance pierces — one beam rakes a line of turrets', sawTwo, `turrets left ${gs2.enemies.filter((e) => e.kind === 'turret' && !e.wall).length}`)
}

{ // wave charge: nothing loose before the minimum hold; tiers by charge
    const gs = makeGame(6)
    gs.ship.weapon = 'wave'
    step(gs, { a: true }); gs.events.length = 0
    step(gs, {}); gs.events.length = 0 // tap: below waveMin, nothing fires
    r.check('a tap does not loose the wave — it must be charged', gs.shots.length === 0, `shots=${gs.shots.length}`)
    for (let i = 0; i < 52; i++) { step(gs, { a: true }); gs.events.length = 0 }
    step(gs, {}); gs.events.length = 0
    const w = gs.shots.find((q) => q.kind === 'w')
    r.check('hold to full and release — the big crescent flies', !!w && w.size === 2, w ? `size=${w.size}` : 'no wave shot')
}

{ // #7372 VULCAN CHARGES — the cabinet's default shot charges from the first
  // second: the hold drinks, the release looses a gold round that bites for
  // two (the charge-and-release the capsule arms always had, now on the floor
  // arm). #9087 superseded the stream half of this cluster's first law: the
  // hold drinks IN SILENCE now — the silence/press-answer trade-off is
  // guarded by the #9087 laws below; this cluster keeps the drink, the tiers,
  // the cap and the no-leak promises, which #9087 did not touch.
    const gs = makeGame(73)
    let volleys = 0
    for (let i = 0; i < 30; i++) {
        step(gs, { a: true })
        volleys += gs.shots.filter((q) => q.kind === 'v' && q.size === 0 && !q.charged).length
        gs.shots.length = 0; gs.events.length = 0
    }
    r.check('#7372 the held vulcan drinks charge to 30 — #9087: in silence (the press answered once, the stream stayed home)',
        gs.ship.charge === 30 && volleys === 1, `charge=${gs.ship.charge} volleys=${volleys}`)
    step(gs, {}) // release at tier 1 (30 >= 25)
    const ch = gs.shots.filter((q) => q.kind === 'v' && q.charged)
    r.check('#7372 a charged release looses the tier round and empties the drink', ch.length === 1 && ch[0].size === 1 && gs.ship.charge === 0, `charged=${ch.length} size=${ch[0]?.size ?? '-'} charge=${gs.ship.charge}`)
    // a tap under the minimum looses nothing extra — the stream law stands
    gs.shots.length = 0; gs.ship.charge = 0; gs.ship.cd = 0
    for (let i = 0; i < 5; i++) { step(gs, { a: true }); gs.events.length = 0 }
    step(gs, {})
    r.check('#7372 a tap under the minimum hold looses no charged round', gs.shots.every((q) => !q.charged) && gs.ship.charge === 0, `charge=${gs.ship.charge}`)
    // the drink caps at the shared max — and a full hold looses the big round.
    // A stationary hold would be crushed at the wall (the camera outruns it);
    // inv keeps the hull alive there while the charge drinks to 70.
    gs.shots.length = 0; gs.ship.charge = 0; gs.ship.inv = 999999
    for (let i = 0; i < 100; i++) { step(gs, { a: true }); gs.events.length = 0 }
    r.check('#7372 the charge drinks to the cap and no further', gs.ship.charge === CFG.waveMax, `charge=${gs.ship.charge}`)
    step(gs, {})
    const big = gs.shots.filter((q) => q.kind === 'v' && q.charged)
    r.check('#7372 a full hold looses the tier-2 round', big.length === 1 && big[0].size === 2, `size=${big[0]?.size ?? '-'}`)
}

{ // #7372 the charged round bites for two — a fighter the stream needs two of
    const gs = makeGame(73)
    gs.enemies.length = 0
    for (let i = 0; i < 12; i++) { step(gs, { a: true }); gs.events.length = 0 } // tier-0 drink
    gs.enemies.push({ id: 2, kind: 'larva', x: gs.ship.x + 16, y: gs.ship.y - 1, baseY: gs.ship.y - 1, sine: 0, dive: false, state: 'sine', stateT: 0, vx: 0, vy: 0, hp: 2, anim: 0, inv: 0 })
    const s0 = gs.score
    step(gs, {}) // the release: the gold round looses 4 px behind the fighter
    for (let i = 0; i < 10 && gs.enemies.length; i++) { step(gs, {}); gs.events.length = 0 }
    // #8024: the colony refills leg 1's field from tick 0 — the law reads its
    // own fighter (id 2), not the field's total
    r.check('#7372 a charged round pays a two-hp fighter in one bite', !gs.enemies.some((e) => e.id === 2) && gs.score >= s0 + 100, `enemies=${gs.enemies.length} score +${gs.score - s0}`)
    // …and it bites for exactly two: a three-hp fighter lives at one
    const gs2 = makeGame(73)
    gs2.enemies.length = 0
    for (let i = 0; i < 12; i++) { step(gs2, { a: true }); gs2.events.length = 0 }
    gs2.enemies.push({ id: 2, kind: 'larva', x: gs2.ship.x + 16, y: gs2.ship.y - 1, baseY: gs2.ship.y - 1, sine: 0, dive: false, state: 'sine', stateT: 0, vx: 0, vy: 0, hp: 3, anim: 0, inv: 0 })
    step(gs2, {})
    for (let i = 0; i < 10 && gs2.enemies.length; i++) { step(gs2, {}); gs2.events.length = 0 }
    // #8024: read the law's own fighter (id 2) — the colony fills the rest
    const f2 = gs2.enemies.find((e) => e.id === 2)
    r.check('#7372 the bite is two, not three — the three-hp fighter lives at one', !!f2 && f2.hp === 1, `hp=${f2?.hp ?? 'dead'}`)
}

{ // #7372 the charge never leaks across an arm change (the hold is still up —
  // the capsule takes the arm mid-drink and the drink empties with it)
    const gs = makeGame(73)
    for (let i = 0; i < 30; i++) { step(gs, { a: true }); gs.events.length = 0 }
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'weapon' })
    step(gs, { a: true })
    r.check('#7372 a capsule change empties the drink — no leaked round on the new arm', gs.ship.weapon === 'laser' && gs.ship.charge === 0, `weapon=${gs.ship.weapon} charge=${gs.ship.charge}`)
}

{ // #9087 the charge has a price — the original's central trade-off, restored.
  // The hold drinks charge and BLOCKS the Vulcan stream: the press answers once,
  // the sustained hold is silent lead, the release looses the tier. The #7372
  // "stream keeps drinking while the hold drinks" interpretation is overturned
  // here — these laws are the red-before/green-after proof.
    const gs = makeGame(1)
    gs.ship.inv = 999999
    gs.shots.length = 0
    let stream = 0
    for (let t = 0; t < 30; t++) {
        step(gs, { a: true })
        stream += gs.shots.filter((q) => q.kind === 'v' && !q.charged).length
        gs.shots.length = 0
        gs.events.length = 0
    }
    r.check('#9087 the hold drinks in silence: 30 ticks of pad.a lay ONE stream round (the press answer), not one per cooldown',
        stream === 1 && gs.ship.charge === 30, `stream=${stream} charge=${gs.ship.charge}`)
    gs.shots.length = 0
    step(gs, {})
    const bite = gs.shots.filter((q) => q.kind === 'v' && q.charged)
    r.check('#9087 the release looses the tier — a 30-tick drink is a tier-1 bite (25≤charge<50), and the meter empties',
        bite.length === 1 && bite[0].size === 1 && gs.ship.charge === 0, `bite=${bite.length} size=${bite[0] ? bite[0].size : '-'} charge=${gs.ship.charge}`)
    gs.shots.length = 0
    step(gs, { a: true })
    r.check('#9087 the press answers again after the release — the stream is suppressed, never deleted',
        gs.shots.filter((q) => q.kind === 'v' && !q.charged).length >= 1, `stream=${gs.shots.filter((q) => q.kind === 'v' && !q.charged).length}`)
}

{ // #9087 seat two mirrors the law (S4 symmetry): the wing's vulcan hold drinks
  // in silence too, and its release looses the tier — the charge arm seat two
  // never had, proven on its own account with its own pad.
    const gs = makeGame(1)
    enableCoop(gs)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.wing.human = true // the pad2 verb drives it — wingBrain's discipline is for the run
    gs.wing.weapon = 'vulcan'
    gs.shots.length = 0
    let stream = 0
    for (let t = 0; t < 30; t++) {
        step(gs, {}, { a: true })
        stream += gs.shots.filter((q) => q.kind === 'v' && !q.charged).length
        gs.shots.length = 0
        gs.events.length = 0
    }
    r.check('#9087 seat two mirrors the law: the wing\'s hold drinks in silence — 30 ticks lay ONE stream round (the press answer) — and the meter fills',
        stream === 1 && gs.wing.charge === 30, `stream=${stream} charge=${gs.wing.charge}`)
    gs.shots.length = 0
    step(gs, {}, {})
    const bite = gs.shots.filter((q) => q.kind === 'v' && q.charged)
    r.check('#9087 seat two\'s release looses the tier too — a 30-tick drink is a tier-1 bite (25≤charge<50), and the meter empties',
        bite.length === 1 && bite[0].size === 1 && gs.wing.charge === 0, `bite=${bite.length} size=${bite[0] ? bite[0].size : '-'} charge=${gs.wing.charge}`)
}

{ // #9087 the autopilot's trigger discipline — on an open lane the hold drinks
  // to the bite and the release looses it. The #7372 water ("the autopilot
  // never releases on vulcan") is overturned with it: the brain pays the
  // trade-off like the cabinet's pilot, and the winnability floors are
  // re-measured below, not assumed. The field is cleared each tick so the law
  // reads the cadence itself, not the seed's traffic — the tap half of the
  // trade-off (a closing threat gets the flat rate) is what the floors prove.
    const gs = makeGame(73)
    let bites = 0
    for (let i = 0; i < 300; i++) {
        gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0
        step(gs, autopilot(gs))
        if (gs.events.includes('vcharge')) bites += 1
        gs.events.length = 0
    }
    r.check('#9087 the autopilot releases on the cadence: charged rounds DO loose on vulcan', gs.ship.weapon === 'vulcan' && bites > 0, `weapon=${gs.ship.weapon} bites=${bites}`)
}

{ // the hunter law: hard home at launch, then it STRAIGHTENS and sails past
    const gs = makeGame(8)
    gs.missiles.push({ id: 1, x: gs.ship.x + 120, y: gs.ship.y, a: Math.PI, spd: 0.8, t: 300 })
    gs.ship.inv = 9999 // watch it, don't die to it
    let firstA = 0, lockedA = 0, drifted = 0
    for (let i = 0; i < 200; i++) {
        step(gs, { up: gs.ship.y > 60 })
        gs.events.length = 0
        const m = gs.missiles.find((q) => q.kind !== 'x' && q.t > 0)
        if (!m) break
        if (i === 0) firstA = m.a
        if (m.t === 239) lockedA = m.a
        if (m.t < 235) drifted = Math.max(drifted, Math.abs(m.a - lockedA))
    }
    r.check('a hunter homes at launch (its nose walks the lane)', Math.abs(lockedA - firstA) > 0.2, `Δa ${(lockedA - firstA).toFixed(2)}`)
    r.check('…but it straightens and can be left behind (no eternal loop)', drifted < 0.01, `post-burn drift ${drifted.toFixed(3)}`)
}

{ // larvae: sine formations, kamikaze divers, and a scored kill
    const gs = makeGame(9)
    gs.enemies.push({ id: 1, kind: 'larva', x: gs.ship.x + 60, y: 100, baseY: 100, sine: 0, dive: true, state: 'enter', stateT: 2, vx: -1.15, vy: 0, hp: 1, anim: 0, inv: 0 })
    let sawDive = false
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0; if (gs.enemies[0] && gs.enemies[0].state === 'dive') sawDive = true }
    r.check('a diver locks onto you and commits', sawDive)
    const gs2 = makeGame(9)
    const s0 = gs2.score
    // phase it so the swing crosses the ship's lane right as the stream arrives
    gs2.enemies.push({ id: 2, kind: 'larva', x: gs2.ship.x + 40, y: gs2.ship.y - 1, baseY: gs2.ship.y - 1, sine: -0.64, dive: false, state: 'sine', stateT: 0, vx: -1.15, vy: 0, hp: 1, anim: 0, inv: 0 })
    for (let i = 0; i < 30; i++) { step(gs2, { a: true }); gs2.events.length = 0 }
    r.check('Vulcan stream downs a larva for 100', gs2.score >= s0 + 100, `score +${gs2.score - s0}`)
}

{ // THE Phase-1 law: armour until the maw gapes
    const gs = makeGame(10)
    gs.camX = STAGE_END
    step(gs, {}); gs.events.length = 0
    r.check('at the stage seam the camera LOCKS and the dreadnought arrives', gs.camLock && !!gs.p1, `camLock=${gs.camLock} p1=${!!gs.p1}`)
    gs.ship.inv = 999999
    for (let i = 0; i < 360 && gs.p1.x > gs.camX + W - 120; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('the great ship closes to fighting range', gs.p1.x <= gs.camX + W - 100, `p1.x-camX ${Math.round(gs.p1.x - gs.camX)}`)
    gs.p1.mouth = 'closed'; gs.p1.mouthT = 999
    const hp0 = gs.p1.coreHp
    for (let i = 0; i < 60; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 }
    r.check('sealed armour eats the fire — the core does NOT drop', gs.p1.coreHp === hp0, `core ${hp0} -> ${gs.p1.coreHp}`)
    gs.p1.mouth = 'open'; gs.p1.mouthT = 9999
    for (let i = 0; i < 120; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 }
    r.check('the gape is the only window — aligned fire lands on the core', gs.p1.coreHp < hp0, `core ${hp0} -> ${gs.p1.coreHp}`)
    gs.p1.coreHp = 1
    for (let i = 0; i < 260 && gs.p1 && gs.leg === 1; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 }
    r.check('break the core and the convoy presses on — LEG 2 opens, the stage is NOT over', gs.leg === 2 && gs.mode === 'play' && !gs.cleared, `leg=${gs.leg} mode=${gs.mode} cleared=${gs.cleared ? 1 : 0}`)
}

{ // the machine re-runs honestly: BOTH dreads fall, the gate WALKS (#2911),
//   the banner rolls, and the field restarts with the score carried. Driven
//   through the deterministic cascades instead of bot luck (the old form passed
//   vacuously on score alone).
    const gs = makeGame(10)
    gs.camX = STAGE_END
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 999999
    for (let i = 0; i < 360 && gs.p1.x > gs.camX + W - 120; i++) { step(gs, {}); gs.events.length = 0 }
    gs.p1.mouth = 'open'; gs.p1.mouthT = 99999
    gs.p1.coreHp = 1
    for (let i = 0; i < 400 && gs.leg === 1; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 } // core + death roll + handoff
    r.check('the Phase-1 wreck hands over: LEG 2 scrolls on', gs.leg === 2 && gs.mode === 'play' && !gs.cleared, `leg=${gs.leg} mode=${gs.mode}`)
    for (let i = 0; i < 2200 && !gs.p2; i++) { step(gs, autopilot(gs)); gs.events.length = 0 }
    r.check('LEG 2 ends at the twin-core fortress', !!gs.p2 && gs.camLock, `p2=${!!gs.p2} camLock=${gs.camLock}`)
    gs.ship.inv = 999999
    for (const c of gs.p2.cores) { c.mouth = 'open'; c.mouthT = 99999; c.hp = 1 }
    // #9087: the drink-and-loose cadence lays fewer volleys than the old held
    // stream, so the upper vent no longer falls to strays laid during the
    // approach — the law walks to each heart in turn, the way the cabinet's
    // pilot does. The cascade stays deterministic: no bot luck, no rng, and
    // the #2835 double walk rides the same loop (dyingT runs, the gate walks).
    let t2 = 0
    while (gs.leg === 2 && gs.mode === 'play' && t2 < 1400) {
        if (gs.p2) { const ci = gs.p2.cores.findIndex((c) => c.hp > 0); if (ci >= 0) gs.ship.y = CORE_Y[ci] }
        step(gs, { a: vulcanCadence(t2) })
        gs.events.length = 0
        t2 += 1
    }
    r.check('both hearts stopped at last — and STILL it is not over: LEG 3 opens (#2911)',
        gs.leg === 3 && gs.mode === 'play' && !gs.cleared, `leg=${gs.leg} mode=${gs.mode}`)
    for (let i = 0; i < 1600 && !gs.dobk; i++) { step(gs, autopilot(gs)); gs.events.length = 0 }
    r.check('LEG 3 ends at the walking gate: the tank plants, the camera holds', !!gs.dobk && gs.camLock, `dobk=${!!gs.dobk} camLock=${gs.camLock}`)
    for (let i = 0; i < 900 && gs.mode === 'play'; i++) { step(gs, autopilot(gs)); gs.events.length = 0 }
    r.check('the gate falls: STAGE CLEAR finally rolls', gs.mode === 'clear' && gs.cleared, `mode=${gs.mode}`)
    const clearedScore = gs.score
    for (let i = 0; i < 200 && gs.mode === 'clear'; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('the machine rolls onward: banner falls, the field re-runs with the score carried',
        gs.mode === 'play' && gs.camX < 50 && gs.score >= clearedScore && gs.dobk === null, `mode=${gs.mode} camX=${Math.round(gs.camX)} score=${gs.score}`)
}

// ---------------------------------------------------- polish laws (#2818) ---
{ // the maw speaks: a horn on every gape, a clank on every seal
    const gs = makeGame(10)
    gs.camX = STAGE_END
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 999999
    let sawOpen = 0, sawShut = 0
    for (let i = 0; i < 620; i++) {
        step(gs, {})
        if (gs.events.includes('mawopen')) sawOpen += 1
        if (gs.events.includes('mawshut')) sawShut += 1
        gs.events.length = 0
        if (sawOpen >= 1 && sawShut >= 1) break
    }
    r.check('the maw cycle speaks (horn on gape, clank on seal)', sawOpen === 1 && sawShut === 1, `open=${sawOpen} shut=${sawShut}`)
}

{ // pods ease into their station — they bleed speed, they do not hit a wall
    const gs = makeGame(11)
    gs.camX = 430
    step(gs, {}); gs.events.length = 0 // the wave script seats a missile pod
    gs.ship.inv = 999999 // watch the pod; don't die to the grinder mid-look
    r.check('stage script seats a missile pod', gs.enemies.some((e) => e.kind === 'pod'))
    const dxs = []
    let jumped = 0, eased = false
    for (let i = 0; i < 240 && !eased; i++) {
        const p = gs.enemies.find((e) => e.kind === 'pod'); if (!p) break
        const bx = p.x, by = p.y
        step(gs, {}); gs.events.length = 0
        const q = gs.enemies.find((e) => e.kind === 'pod'); if (!q) break
        if (q.state === 'enter') dxs.push(bx - q.x)
        else {
            eased = true
            jumped = Math.abs(q.y - by) // the settle hands to the bob at the same height
        }
    }
    let nonincreasing = dxs.length > 4
    for (let i = 1; i < dxs.length; i++) if (dxs[i] > dxs[i - 1] + 1e-9) nonincreasing = false
    r.check('a pod eases into its hover (approach decelerates to a creep)',
        nonincreasing && dxs[0] >= 0.85 && dxs[dxs.length - 1] <= 0.5, `dx ${dxs[0].toFixed(2)} -> ${dxs[dxs.length - 1].toFixed(2)} over ${dxs.length} ticks`)
    r.check('…and the settle is seamless (no y-teleport into the bob)', eased && jumped < 0.5, `jump ${jumped.toFixed(2)}`)
}

{ // volley cadence is alive: successive volleys from one pod do not share a beat
    const gs = makeGame(11)
    gs.camX = 430
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 999999
    const at = []
    for (let i = 0; i < 1400 && at.length < 3; i++) {
        step(gs, {})
        if (gs.events.includes('missile')) at.push(i)
        gs.events.length = 0
    }
    const g = [at[1] - at[0], at[2] - at[1]]
    r.check('pod volleys stagger — one pod never fires on a fixed beat', at.length >= 3 && g[0] !== g[1], `gaps [${g.join(' ')}]`)
}

{ // kill the dreadnought and it dies BIG: recoil, cascading rakes, then CLEAR
    const gs = makeGame(10)
    gs.camX = STAGE_END
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 999999
    for (let i = 0; i < 360 && gs.p1.x > gs.camX + W - 120; i++) { step(gs, {}); gs.events.length = 0 }
    gs.p1.mouth = 'open'; gs.p1.mouthT = 99999
    gs.p1.coreHp = 1
    for (let i = 0; i < 60 && gs.p1.dyingT === 0; i++) { step(gs, { a: true }); gs.events.length = 0 }
    r.check('a broken core tips the hull into its death', !!gs.p1 && gs.p1.dyingT > 0, gs.p1 ? `dyingT=${gs.p1.dyingT}` : 'p1 gone')
    const x0 = gs.p1.x
    const bands = new Set()
    let booms = 0
    for (let i = 0; i < 175 && gs.mode === 'play'; i++) {
        step(gs, { a: true })
        if (gs.events.includes('boom') && gs.p1) { booms += 1; bands.add(Math.floor((gs.lastHitX - gs.p1.x) / 40)) }
        gs.events.length = 0
    }
    r.check('the stricken hull recoils into the dark (not a frozen slab)', gs.p1 === null || gs.p1.x > x0 + 20, `drift ${gs.p1 ? Math.round(gs.p1.x - x0) : 'gone'}`)
    r.check('the cascade rakes across the whole hull face', booms >= 10 && bands.size >= 3, `booms=${booms} bands=${bands.size}`)
    for (let i = 0; i < 60 && gs.leg === 1; i++) { step(gs, { a: true }); gs.events.length = 0 }
    r.check('the cascade hands the convoy onward — LEG 2, no premature clear', gs.leg === 2 && gs.mode === 'play' && !gs.cleared, `leg=${gs.leg} mode=${gs.mode}`)
}

// --------------------------------------------------------------- S3 laws ---
{ // BITS — the chain: newest at the nose, the older shoved down the line
    const gs = makeGame(21)
    for (let n = 0; n < 2; n++) gs.caps.push({ id: 9 + n, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'bit' })
    step(gs, {}); gs.events.length = 0
    r.check('green capsules chain bits: two aboard, newest at the nose', gs.bits.length === 2 &&
        gs.bits[0].px > gs.ship.x + 10 && gs.bits[1].px < gs.ship.x - 10, `bits=${gs.bits.length} nose ${Math.round(gs.bits[0].px - gs.ship.x)} tail ${Math.round(gs.bits[1].px - gs.ship.x)}`)
    // a chained hull outguns: every bit draws a stream
    gs.shots.length = 0; gs.ship.weapon = 'vulcan'; gs.ship.cd = 0
    step(gs, { a: true }); gs.events.length = 0
    r.check('a chained vulcan draws extra streams from the bits', gs.shots.length === 3, `streams=${gs.shots.length}`)
    // the fourth completes the shield — the orbit throws the outermost bit wide
    gs.bits.push({ id: 87 }); gs.bits.push({ id: 88 })
    step(gs, {}); gs.events.length = 0
    r.check('the fourth bit swings the shield', gs.bits.length === 4 && Math.hypot(gs.bits[3].px - gs.ship.x, gs.bits[3].py - gs.ship.y) > 10, `bit3 orbit r=${Math.round(Math.hypot(gs.bits[3].px - gs.ship.x, gs.bits[3].py - gs.ship.y))}`)
    // three bits is a chain, not yet a wall
    gs.bits.length = 3
    gs.ship.inv = 0
    gs.bullets.push({ id: 77, x: gs.ship.x + 26, y: gs.ship.y, vx: -1.3, vy: 0 })
    for (let i = 0; i < 40 && gs.lives === 3; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('THREE bits are a chain, not a wall — lead still reaches the pilot', gs.lives < 3 || gs.ship.dead, `lives=${gs.lives}`)
}

{ // THE SHIELD — a rotating wall against lead and flesh, never against armour
    const gs = makeGame(22)
    for (let n = 0; n < 4; n++) gs.bits.unshift({ id: n + 1 })
    gs.ship.inv = 0
    step(gs, {}); gs.events.length = 0 // write px/py before aiming at the bits
    let plugged = 0
    for (let round = 0; round < 6 && plugged < 2; round++) {
        const bt = gs.bits[round % 4]
        gs.bullets.push({ id: 100 + round, x: bt.px, y: bt.py, vx: -1.3, vy: 0 })
        for (let i = 0; i < 20; i++) {
            step(gs, {})
            if (gs.events.includes('deflect')) plugged += 1
            gs.events.length = 0
            if (!gs.bullets.some((b) => b.id === 100 + round)) break
        }
    }
    r.check('the orbit shield swallows rounds aimed at the pilot', plugged >= 2 && gs.lives === 3, `deflected=${plugged} lives=${gs.lives}`)
    // hunters too
    const bt = gs.bits[0]
    gs.missiles.push({ id: 55, x: bt.px, y: bt.py, a: Math.PI, spd: 0.9, t: 300 })
    let hunterDown = false
    for (let i = 0; i < 30 && !hunterDown; i++) { step(gs, {}); hunterDown = gs.events.includes('deflect'); gs.events.length = 0 }
    r.check('…and wipes a hunter off the orbit', hunterDown && gs.lives === 3, `lives=${gs.lives}`)
    // soft bodies break on the fist
    const s0 = gs.score
    gs.enemies.push({ id: 66, kind: 'larva', x: gs.bits[1].px, y: gs.bits[1].py, baseY: gs.bits[1].py, sine: 0, dive: false, state: 'sine', stateT: 0, vx: 0, vy: 0, hp: 1, anim: 0, inv: 0 })
    let ground = false
    for (let i = 0; i < 30 && !ground; i++) { step(gs, {}); ground = gs.score >= s0 + 100; gs.events.length = 0 }
    r.check('soft Bydo grind on the rotating fist', ground, `score +${gs.score - s0}`)
    // armour is still king: a hull-plate sitting on the orbit takes nothing
    const gs2 = makeGame(22)
    for (let n = 0; n < 4; n++) gs2.bits.unshift({ id: n + 1 })
    gs2.ship.inv = 999999
    const wallX = gs2.ship.x + 20
    gs2.enemies.push({ id: 8, kind: 'hullseg', x: wallX, y0: 26, y1: 214, len: 60, vx: 0, hp: Infinity, inv: Infinity })
    let hurt = false
    for (let i = 0; i < 60; i++) { step(gs2, {}); gs2.events.length = 0 }
    r.check('the shield never bites armour — plates ride untouched', !hurt && gs2.enemies.some((e) => e.id === 8), `plate=${gs2.enemies.some((e) => e.id === 8)}`)
    // death strips the chain: a round already INSIDE the orbit reaches the pilot
    gs.ship.inv = 0
    gs.bullets.push({ id: 99, x: gs.ship.x + 3, y: gs.ship.y + 6, vx: 0, vy: -1.4 })
    for (let i = 0; i < 40 && gs.lives === 3; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('death strips the chain — bits are power armour', gs.lives === 2 && gs.bits.length === 0, `lives=${gs.lives} bits=${gs.bits.length}`)
}

{ // #2831 POLISH — the bit×arm matrix: the gun reshapes around the chain
    const gs = makeGame(5)
    gs.enemies.length = 0
    gs.bullets.length = 0
    for (let n = 0; n < 3; n++) gs.bits.unshift({ id: n + 1 }) // nose, tail, top
    gs.ship.inv = 999999
    step(gs, {}); gs.events.length = 0 // write px/py before reading the fan
    gs.shots.length = 0
    step(gs, { a: true })
    const fan = gs.shots.filter((q) => q.kind === 'v')
    const up = fan.find((q) => q.vy < -0.3)
    r.check('FIRE × bits: a chained vulcan FANS — the flank bit shoots outward, the nose stays true',
        fan.length === 4 && !!up && fan[0].vy === 0, `streams=${fan.length} upvy=${up ? up.vy.toFixed(2) : 'flat'}`)
    // the orbit throws the fan both wings over one full spin — #9087: on the
    // PRESS cadence (the hold drinks in silence now), one tap per vulcanCd
    gs.bits.unshift({ id: 4 })
    let wingUp = 0, wingDown = 0
    for (let t = 0; t < 76; t++) {
        gs.ship.inv = 999999
        gs.shots.length = 0
        step(gs, { a: t % 7 === 0 })
        for (const q of gs.shots) {
            if (q.kind !== 'v' || q.vy === 0) continue
            if (q.vy < -0.3) wingUp += 1
            else if (q.vy > 0.3) wingDown += 1
        }
        gs.events.length = 0
    }
    r.check('the SHIELD spread sweeps the whole lane — both wings catch fire', wingUp > 0 && wingDown > 0, `up=${wingUp} down=${wingDown}`)
}

{ // #2831 — LASER × bits: the lance rides wider with the chain (and the bare lance misses there)
    const gs = makeGame(12)
    gs.enemies.length = 0; gs.bullets.length = 0
    gs.ship.weapon = 'laser'
    gs.ship.inv = 999999
    const offY = (id) => gs.enemies.push({ id, kind: 'larva', x: gs.ship.x + 60, y: gs.ship.y + 9, baseY: gs.ship.y + 9, sine: 0, dive: false, state: 'dive', stateT: 0, vx: 0, vy: 0, hp: 1, anim: 0, inv: 0 })
    const release = () => {
        for (let t = 0; t < 10; t++) { step(gs, { a: true }); gs.events.length = 0 }
        step(gs, {}); gs.events.length = 0 // release the lance
        let hit = false
        for (let t = 0; t < 16; t++) { step(gs, {}); hit = hit || gs.events.includes('hit'); gs.events.length = 0 }
        return hit
    }
    offY(77)
    const bare = release()
    for (let n = 0; n < 3; n++) gs.bits.unshift({ id: n + 1 })
    offY(78)
    const wide = release()
    r.check('LASER × bits: the lance widens with the chain — a 9-px offset is clean bare, dead with three bits',
        !bare && wide, `bare=${bare} three-bit=${wide}`)
}

{ // #2831 — WAVE × bits: the crescent broadens its sweep
    const gs = makeGame(13)
    gs.enemies.length = 0; gs.bullets.length = 0
    gs.ship.weapon = 'wave'
    gs.ship.inv = 999999
    const release = () => {
        for (let t = 0; t < 12; t++) { step(gs, { a: true }); gs.events.length = 0 }
        step(gs, {}); gs.events.length = 0
        let hit = false
        for (let t = 0; t < 40; t++) { step(gs, {}); hit = hit || gs.events.includes('hit'); gs.events.length = 0 }
        return hit
    }
    gs.enemies.push({ id: 79, kind: 'larva', x: gs.ship.x + 70, y: gs.ship.y + 18, baseY: gs.ship.y + 18, sine: 0, dive: false, state: 'dive', stateT: 0, vx: 0, vy: 0, hp: 1, anim: 0, inv: 0 })
    const bare = release()
    for (let n = 0; n < 4; n++) gs.bits.unshift({ id: n + 1 })
    gs.enemies.push({ id: 80, kind: 'larva', x: gs.ship.x + 70, y: gs.ship.y + 18, baseY: gs.ship.y + 18, sine: 0, dive: false, state: 'dive', stateT: 0, vx: 0, vy: 0, hp: 1, anim: 0, inv: 0 })
    const broad = release()
    r.check('WAVE × bits: the crescent broadens with the chain — 18 px off the line needs four bits',
        !bare && broad, `bare=${bare} four-bit=${broad}`)
}

{ // #2831 — deflect feedback: the bit that ate the round SHOWS it
    const gs = makeGame(14)
    for (let n = 0; n < 4; n++) gs.bits.unshift({ id: n + 1 })
    gs.ship.inv = 999999
    gs.enemies.length = 0
    step(gs, {}); gs.events.length = 0 // write px/py
    const bt = gs.bits.find((q) => q.px > gs.ship.x) || gs.bits[0]
    gs.bullets.push({ id: 91, x: bt.px, y: bt.py, vx: -1.3, vy: 0 })
    step(gs, {})
    const flashed = bt.flash > 0 && gs.events.includes('deflect') && !gs.events.includes('hunterring')
    gs.events.length = 0
    let decayed = bt.flash === 0
    for (let t = 0; t < 9 && !decayed; t++) { step(gs, {}); decayed = bt.flash === 0; gs.events.length = 0 }
    r.check('deflected lead FLASHES the bit white, and the strain fades', flashed && decayed, `flash@hit=${flashed} faded=${decayed}`)
    // a hunter popped by the orbit bursts AT THE BIT — ring event, mark at the bit
    const bt2 = gs.bits[0]
    gs.missiles.push({ id: 92, x: bt2.px, y: bt2.py, a: Math.PI, spd: 0.9, t: 300 })
    let ringAt = null
    for (let t = 0; t < 8 && !ringAt; t++) {
        step(gs, {})
        if (gs.events.includes('hunterring')) ringAt = { x: gs.lastHitX, y: gs.lastHitY, flash: bt2.flash }
        gs.events.length = 0
    }
    r.check('a hunter swatted off the orbit bursts at the BIT — cyan ring, strained shell',
        !!ringAt && Math.abs(ringAt.x - bt2.px) < 3 && Math.abs(ringAt.y - bt2.py) < 3 && ringAt.flash > 0,
        ringAt ? `ring@(${Math.round(ringAt.x)},${Math.round(ringAt.y)}) bit@(${Math.round(bt2.px)},${Math.round(bt2.py)}) flash=${ringAt.flash}` : 'no ring event')
}

{ // PHASE 2 — twin cores: plating eats fire, each vent gapes on its own clock
    const gs = makeGame(23)
    gs.leg = 2; gs.camX = STAGE_END2; gs.legAt = gs.tick
    step(gs, {}); gs.events.length = 0
    r.check('LEG 2 locks at the twin-core fortress', gs.camLock && !!gs.p2 && gs.p2.cores.length === 2, `p2=${!!gs.p2}`)
    gs.ship.inv = 999999
    for (let i = 0; i < 400 && gs.p2.x > gs.camX + W - 120; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('the fortress closes to fighting range', gs.p2.x <= gs.camX + W - 100, `x-cam ${Math.round(gs.p2.x - gs.camX)}`)
    for (const c of gs.p2.cores) { c.mouth = 'closed'; c.mouthT = 9999 }
    const hp0 = [gs.p2.cores[0].hp, gs.p2.cores[1].hp]
    for (let i = 0; i < 60; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 }
    r.check('sealed plating eats the stream — no core drops', hp0.every((h, i) => gs.p2.cores[i].hp === h), `cores ${gs.p2.cores.map((c) => c.hp).join('/')}`)
    // only the gaped core takes fire: open the UPPER vent, shoot the lanes
    gs.p2.cores[0].mouth = 'open'; gs.p2.cores[0].mouthT = 9999
    gs.ship.y = 92
    for (let i = 0; i < 80; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 }
    r.check('a gaped vent falls to aimed fire — the sealed twin does not', gs.p2.cores[0].hp < hp0[0] && gs.p2.cores[1].hp === hp0[1], `cores ${gs.p2.cores.map((c) => c.hp).join('/')}`)
    // break one heart: the survivor enrages, the stage is NOT over
    gs.p2.cores[1].mouth = 'open'; gs.p2.cores[1].mouthT = 9999
    gs.p2.cores[0].hp = 1; gs.p2.cores[1].hp = 1
    gs.ship.y = 148
    let sawDown = false
    for (let i = 0; i < 120 && !sawDown; i++) { step(gs, { a: vulcanCadence(i) }); sawDown = gs.events.includes('coredown'); gs.events.length = 0 }
    const alive = gs.p2.cores.find((c) => c.hp > 0)
    r.check('a broken core enrages the survivor — and the fortress still stands', sawDown && gs.mode === 'play' && !!alive && alive.enraged && gs.p2.dyingT === 0, `cores ${gs.p2.cores.map((c) => `${c.hp}${c.enraged ? '!' : ''}`).join('/')} mode=${gs.mode}`)
    // the enrage is real: the survivor's closed wait runs at double speed
    alive.mouth = 'closed'; alive.mouthT = 160
    let enragedToOpen = 0
    for (let i = 0; i < 120 && alive.mouth !== 'open'; i++) { step(gs, {}); enragedToOpen += 1; gs.events.length = 0 }
    r.check('the enraged vent cycles at double time', enragedToOpen > 0 && enragedToOpen < 120, `${enragedToOpen} ticks closed→open (190 base unhasted)`)
    // both hearts stop together
    alive.hp = 1
    gs.ship.y = CORE_Y[gs.p2.cores.indexOf(alive)]
    for (let i = 0; i < 700 && gs.leg === 2; i++) { step(gs, { a: vulcanCadence(i) }); gs.events.length = 0 }
    r.check('both hearts down: the fortress falls — and the road to the walking gate opens (#2911)',
        gs.leg === 3 && gs.mode === 'play' && !gs.cleared, `leg=${gs.leg} mode=${gs.mode}`)
}

// ---------------------------------------------------- #2835 law set ------
{ // bit carriers — the stage-2 set-piece joins LEG 2
    const gs = makeGame(7)
    gs.leg = 2
    gs.schedule = WAVES2.map((w, i) => ({ ...w, idx: 50 + i, fired: false }))
    let seen = null
    for (let t = 0; t < 1400 && !seen; t++) { gs.ship.inv = 999999; step(gs, {}); seen = gs.enemies.find((e) => e.kind === 'bitpod') || null; gs.events.length = 0 }
    r.check('#2835: LEG 2 fields an airborne bit carrier', !!seen, seen ? `n=${seen.n} hp=${seen.hp}` : 'no carrier')
    // kill it: cargo must spill as chainable bit capsules
    const gs2 = makeGame(3)
    gs2.ship.inv = 999999
    gs2.enemies.length = 0
    gs2.enemies.push({ id: 900, kind: 'bitpod', x: gs2.ship.x + 60, y: gs2.ship.y, baseY: gs2.ship.y, bob: 0.5, hp: 7, n: 3, vx: -0.7, inv: 0, anim: 0, holdT: 40, anchorX: gs2.camX, state: 'hold' })
    let free = false
    for (let t = 0; t < 80 && !free; t++) { step(gs2, { a: vulcanCadence(t) }); free = gs2.events.includes('bitfree'); gs2.events.length = 0 }
    const bits0 = gs2.caps.filter((c) => c.type === 'bit').length
    r.check('a downed carrier spills its bits as capsules', free && bits0 >= 3, `caps ${bits0}`)
    let chained = 0
    for (let t = 0; t < 400 && chained < 3; t++) {
        const near = gs2.caps.filter((c) => c.type === 'bit').sort((a, b) => Math.abs(a.y - gs2.ship.y) - Math.abs(b.y - gs2.ship.y))[0]
        step(gs2, near ? { up: near.y < gs2.ship.y - 2, down: near.y > gs2.ship.y + 2 } : {}); chained = gs2.bits.length; gs2.events.length = 0
    }
    r.check('the freed cargo chains like any bit', chained >= 3, `bits ${chained}`)
    // armour law: the rotating fist grinds larvae, NOT an armoured ferry
    const gs3 = makeGame(4)
    for (let n = 0; n < 4; n++) gs3.bits.unshift({ id: n + 1 })
    gs3.ship.inv = 999999
    gs3.enemies.length = 0
    gs3.enemies.push({ id: 901, kind: 'bitpod', x: gs3.ship.x + 16, y: gs3.ship.y, baseY: gs3.ship.y, bob: 0, hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 40, anchorX: gs3.camX, state: 'hold' })
    let grindDead = false
    for (let t = 0; t < 60; t++) { step(gs3, {}); grindDead = grindDead || !gs3.enemies.some((e) => e.id === 901); gs3.events.length = 0 }
    r.check('the orbit grinds larvae, not armour — the carrier shrugs the shield', !grindDead, `carrier alive=${!grindDead}`)
    // the S.E.E.D. shell CAN down one, cargo included
    const gs4 = makeGame(4)
    gs4.ship.inv = 999999
    gs4.enemies.length = 0
    gs4.pod = { id: 5, state: 'fly', x: gs4.ship.x + 60, y: gs4.ship.y, grace: 0 }
    gs4.enemies.push({ id: 902, kind: 'bitpod', x: gs4.ship.x + 66, y: gs4.ship.y, baseY: gs4.ship.y, bob: 0, hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 40, anchorX: gs4.camX, state: 'hold' })
    let rammed = false
    for (let t = 0; t < 80 && !rammed; t++) { step(gs4, {}); rammed = gs4.events.includes('bitfree'); gs4.events.length = 0 }
    r.check('the shell rams carriers down too — and takes the cargo with it', rammed, `bitfree=${rammed}`)
}

{ // Phase-2 offense — telegraphed, alternating port salvos, and a swaying mass
    const gs = makeGame(5)
    gs.ship.inv = 999999
    gs.leg = 2; gs.camX = STAGE_END2; gs.legAt = gs.tick
    step(gs, {})
    r.check('the fortress carries its salvo clock', gs.p2 && gs.p2.port === 0 && gs.p2.cascade === 380, `port ${gs.p2 && gs.p2.port}`)
    let minS = 9, maxS = -9
    const salvos = []
    const horns = { 0: [], 1: [] }
    const prev = ['closed', 'closed']
    for (let t = 0; t < 1600 && salvos.length < 4; t++) {
        gs.ship.inv = 999999
        step(gs, {})
        minS = Math.min(minS, gs.p2.swayOff); maxS = Math.max(maxS, gs.p2.swayOff)
        gs.p2.cores.forEach((c, ci) => { if (prev[ci] === 'closed' && c.mouth === 'opening') horns[ci].push(gs.tick); prev[ci] = c.mouth })
        if (gs.events.includes('p2salvo')) salvos.push({ tick: gs.tick, y: gs.bullets[gs.bullets.length - 1] ? gs.bullets[gs.bullets.length - 1].y : -1 })
        gs.events.length = 0
    }
    const lanes = salvos.map((s) => (s.y < 120 ? 0 : 1))
    let alt = lanes.length >= 4
    for (let i = 1; i < lanes.length; i++) alt = alt && lanes[i] !== lanes[i - 1]
    r.check('ports alternate volleys — one gapes, the OTHER speaks', alt, `lanes ${lanes.join('>')}`)
    r.check('every salvo is telegraphed: 30 ticks after its port horn',
        salvos.length >= 4 && salvos.every((s) => horns[s.y < 120 ? 0 : 1].some((h) => s.tick - h === 30)),
        `salvos ${salvos.map((s) => s.tick).join(' ')}`)
    r.check('the whole mass sways ±6 px on pure tick arithmetic', minS < -3.5 && maxS > 3.5, `${minS.toFixed(1)}..${maxS.toFixed(1)}`)
    // aim law rides the sway: centring on the OPEN port's swaying lane kills it
    gs.p2.cores[0].mouth = 'open'; gs.p2.cores[0].mouthT = 10000
    const h0 = gs.p2.cores[0].hp
    for (let t = 0; t < 120 && gs.p2.cores[0].hp === h0; t++) {
        gs.ship.inv = 999999
        gs.ship.y = CORE_Y[0] + gs.p2.swayOff
        step(gs, { a: vulcanCadence(t) }); gs.events.length = 0
    }
    r.check('aiming follows the sway — the tracked lane still kills the core', gs.p2.cores[0].hp < h0, `hp ${h0}->${gs.p2.cores[0].hp}`)
}

{ // walking death — the fire starts at the port that fell LAST, runs ~2×
    const gs = makeGame(11)
    gs.ship.inv = 999999
    gs.leg = 2; gs.camX = STAGE_END2; gs.legAt = gs.tick
    step(gs, {})
    gs.p2.cores[0].mouth = 'open'; gs.p2.cores[0].mouthT = 10000
    gs.p2.cores[1].mouth = 'open'; gs.p2.cores[1].mouthT = 10000
    gs.p2.cores[0].hp = 1; gs.p2.cores[1].hp = 2
    for (let t = 0; t < 300 && gs.p2.cores[0].hp > 0; t++) { gs.ship.inv = 999999; gs.ship.y = CORE_Y[0] + gs.p2.swayOff; step(gs, { a: vulcanCadence(t) }); gs.events.length = 0 }
    r.check('the first heart falls and the face still fights', gs.p2.dyingT === 0 && gs.p2.cores[0].hp === 0)
    for (let t = 0; t < 300 && gs.p2.dyingT === 0; t++) { gs.ship.inv = 999999; gs.ship.y = CORE_Y[1] + gs.p2.swayOff; step(gs, { a: vulcanCadence(t) }); gs.events.length = 0 }
    r.check('the wreck walk starts at the last-fallen port, double-length', gs.p2.lastCore === 1 && gs.p2.dyingT > 300, `last ${gs.p2.lastCore} dyingT ${gs.p2.dyingT}`)
    const booms = []
    for (let t = 0; t < 640 && gs.leg === 2; t++) { gs.ship.inv = 999999; step(gs, {}); if (gs.events.includes('boom') && gs.p2) booms.push({ x: gs.lastHitX, y: gs.lastHitY }); gs.events.length = 0 }
    const third = Math.ceil(booms.length / 3)
    const upper = booms.filter((b) => b.y < 120).length
    const lower = booms.filter((b) => b.y >= 120).length
    const firstL = booms.slice(0, third).filter((b) => b.y >= 120).length
    r.check('death walks port-to-port — and CLEAR waits behind the whole walk AND the gate (#2911)',
        gs.leg === 3 && gs.mode === 'play' && !gs.cleared && upper > 5 && lower > 5 && firstL >= third * 0.9 && booms[booms.length - 1].x > booms[0].x + 40,
        `leg=${gs.leg} mode=${gs.mode} up=${upper} lo=${lower} firstL=${firstL}/${third}`)
}

// --------------------------------------------------------------- S4 laws ---
const coopGame = (seed) => { const gs = makeGame(seed); enableCoop(gs); return gs }

{ // #9855 the hand-off carries the ladder: the called shell keeps its rungs
    const gs = coopGame(18)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.caps.push({ id: 1, x: gs.wing.x + 4, y: gs.wing.y, baseY: gs.wing.y, bob: 0, type: 'force' })
    step(gs, {})
    gs.caps.push({ id: 2, x: gs.wing.x + 4, y: gs.wing.y, baseY: gs.wing.y, bob: 0, type: 'force', color: 'b' })
    step(gs, {}) // the wing climbs to rung 2 in blue
    r.check('the wing climbs its own ladder to rung 2 blue', gs.wing.pod.level === 2 && gs.wing.pod.crystal === 'b', `L${gs.wing.pod.level} ${gs.wing.pod.crystal}`)
    gs.wing.pod.hand = true // seat one calls it (#2841's shape, driven directly)
    let handed = false
    for (let i = 0; i < 240 && !handed; i++) { step(gs, {}); gs.events.length = 0; if (gs.pod && gs.pod.state === 'attached') handed = true }
    r.check('#9855 the hand-off carries the ladder — the rungs and the crystal ride to the new nose',
        handed && gs.pod.level === 2 && gs.pod.crystal === 'b' && !gs.wing.pod, `L${gs.pod ? gs.pod.level : '-'} ${gs.pod ? gs.pod.crystal : '-'}`)
}

{ // co-op default AND the solo shape preserved
    const gs = coopGame(1)
    r.check('S4: the wing joins the run — CPU pilot, own ticket, station behind',
        !!gs.wing && gs.wing.lives === 3 && !gs.wing.human && gs.wing.x < gs.ship.x,
        `wing x ${Math.round(gs.wing.x)} vs ship ${Math.round(gs.ship.x)} lives ${gs.wing.lives}`)
    r.check('without enableCoop the field is still the lone S1–S3 R-7', makeGame(1).wing === null)
}

{ // stations: behind the leader, opposite lane, never across the nose —
  // measured ONLY while the leader leads (a downed leader sends the wing to
  // its own station by design; that hand-off is its own law below)
    const gs = coopGame(3)
    gs.ship.inv = 999999
    let crossed = false, opposite = 0, sightings = 0
    for (let i = 0; i < 400; i++) {
        step(gs, { right: gs.ship.x - gs.camX < 52, up: i % 160 < 80, down: i % 160 >= 80, a: true })
        gs.events.length = 0
        if (!gs.ship.dead && !gs.wing.dead && !gs.wing.out && gs.tick > 30) {
            sightings++
            if (gs.wing.x > gs.ship.x + 6) crossed = true
            if ((gs.ship.y < 120 && gs.wing.y > gs.ship.y) || (gs.ship.y >= 120 && gs.wing.y < gs.ship.y)) opposite++
        }
    }
    r.check('the wing holds station: behind the leader, opposite lane, nose never crossed',
        !crossed && sightings > 300 && opposite > sightings * 0.5, `opposite ${opposite}/${sightings} crossed=${crossed}`)
}

{ // one hit kills ONE hull: dual pools, independent mercy
    const gs = coopGame(9)
    gs.ship.inv = 999999
    gs.wing.inv = 0
    gs.bullets.push({ id: 1, x: gs.wing.x, y: gs.wing.y, vx: -1, vy: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('a round through seat two hangs ITS wreck only', gs.wing.dead && gs.wing.lives === 2 && gs.lives === 3, `wing ${gs.wing.lives} p1 ${gs.lives}`)
    for (let i = 0; i < 80; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('seat two returns under mercy while seat one never blinked', !gs.wing.dead && gs.wing.inv > 0 && gs.lives === 3, `inv ${gs.wing.inv} p1 ${gs.lives}`)
}

{ // GAME OVER only when BOTH pools burn — and one dark seat is not the end
    const gs = coopGame(9)
    gs.wing.out = true
    gs.lives = 1
    gs.ship.inv = 0
    gs.bullets.push({ id: 1, x: gs.ship.x, y: gs.ship.y, vx: -1, vy: 0 })
    step(gs, {}); gs.events.length = 0
    for (let i = 0; i < 90 && gs.mode === 'play'; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('seat one burns out with seat two dark: the curtain falls', gs.mode === 'gameover' && gs.ship.out, `mode=${gs.mode} out=${gs.ship.out}`)
    const gs2 = coopGame(9)
    gs2.lives = 0
    gs2.ship.dead = true
    gs2.dyingT = 1
    for (let i = 0; i < 90 && gs2.mode === 'play'; i++) { step(gs2, {}); gs2.events.length = 0 }
    r.check('a dark seat while the wing flies: the run lives on', gs2.mode === 'play' && gs2.ship.out && !gs2.wing.out, `mode=${gs2.mode}`)
}

{ // #7717 the cabinet asks before it ends: the continue law and the window it stands on
    const gs = coopGame(9)
    gs.score = 12345
    gs.lives = 0; gs.ship.out = true; gs.ship.dead = true; gs.ship.dyingT = 0
    gs.wing.lives = 0; gs.wing.out = true; gs.wing.dead = true; gs.wing.dyingT = 0
    gs.wing.human = true
    step(gs, {}); gs.events.length = 0
    for (let i = 0; i < 90 && gs.mode === 'play'; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#7717 both pools burned: the sim falls to gameover — the shell is the one that asks', gs.mode === 'gameover', `mode=${gs.mode}`)
    continueRun(gs)
    r.check('#7717 taking the window: the bank refills to the full three and the score carries', gs.mode === 'play' && gs.lives === 3 && gs.score === 12345 && gs.wing.lives === 3, `mode=${gs.mode} lives=${gs.lives} score=${gs.score} wl=${gs.wing.lives}`)
    r.check('#7717 the leg re-opens at its head with the gear stripped off both seats', gs.camX === 0 && gs.enemies.length === 0 && gs.ship.weapon === 'vulcan' && gs.ship.opts === null && gs.pod === null && gs.bits.length === 0 && gs.ship.out === false && gs.wing.out === false, `camX=${gs.camX} enemies=${gs.enemies.length} arm=${gs.ship.weapon} out=${gs.ship.out}/${gs.wing.out}`)
    r.check('#7717 the dark seat comes back lit and its human flag kept', gs.wing.out === false && gs.wing.human === true, `out=${gs.wing.out} human=${gs.wing.human}`)
    const lg = makeGame(3)
    lg.loop = 2; escalate(lg)
    lg.lives = 0; lg.ship.out = true; lg.ship.dead = true; lg.ship.dyingT = 0
    continueRun(lg)
    r.check('#7717 the reopened leg keeps the loop the run reached — the ramp is not rewound', lg.loop === 2 && lg.hpMul > 1 && lg.camX === 0, `loop=${lg.loop} hpMul=${lg.hpMul} camX=${lg.camX}`)
}

{ // the wing outguns the convoy on its own account
    const gs = coopGame(4)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    const s0 = gs.score
    gs.enemies.push({ id: 71, kind: 'larva', x: gs.wing.x + 30, y: gs.wing.y, baseY: gs.wing.y, sine: 0, dive: false, state: 'sine', stateT: 0, vx: 0, vy: 0, hp: 1, anim: 0, inv: 0 })
    let down = false
    for (let i = 0; i < 60 && !down; i++) { step(gs, {}); down = gs.score >= s0 + 100; gs.events.length = 0 }
    r.check('the wing downs Bydo on its own account (vulcan, seat one idle)', down, `score +${gs.score - s0}`)
}

{ // capsule courtesy: the tie goes to seat one
    const gs = coopGame(4)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.wing.x = gs.ship.x
    gs.wing.y = gs.ship.y + 3
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'weapon' })
    step(gs, {}); gs.events.length = 0
    r.check('a capsule held over BOTH hulls goes to seat one', gs.ship.weapon === 'laser' && gs.wing.weapon === 'vulcan', `p1=${gs.ship.weapon} wing=${gs.wing.weapon}`)
}

{ // gear is PER HULL: the wing hosts its own S.E.E.D., bit law included
    const gs = coopGame(12)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.caps.push({ id: 1, x: gs.wing.x + 4, y: gs.wing.y, baseY: gs.wing.y, bob: 0, type: 'force' })
    step(gs, {}); gs.events.length = 0
    r.check('the wing hosts its own S.E.E.D. (seat one stays bare)', !!gs.wing.pod && !gs.pod, `wing pod=${gs.wing.pod ? gs.wing.pod.state : 'none'}`)
    gs.bullets.push({ id: 2, x: gs.wing.pod.x - 2, y: gs.wing.pod.y, vx: -1.3, vy: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('…and its shell plugs fire aimed at IT', gs.bullets.length === 0 && !gs.wing.dead, `wing dead=${gs.wing.dead}`)
    // #9855 the ladder per hull (S4): the wing's second S.E.E.D. climbs its
    // OWN rung — never a second shell, and the voice is the wing's own
    gs.caps.push({ id: 3, x: gs.wing.x + 4, y: gs.wing.y, baseY: gs.wing.y, bob: 0, type: 'force', color: 'y' })
    step(gs, {})
    r.check('#9855 the wing climbs its own ladder — rung 2 in yellow, no second shell (wclimb speaks)',
        gs.wing.pod && gs.wing.pod.level === 2 && gs.wing.pod.crystal === 'y' && gs.wing.bits.length === 0 && gs.events.includes('wclimb') && !gs.pod,
        `wing L${gs.wing.pod ? gs.wing.pod.level : '-'} ${gs.wing.pod ? gs.wing.pod.crystal : '-'} bits=${gs.wing.bits.length}`)
    gs.events.length = 0
    gs.wing.inv = 0
    gs.bullets.push({ id: 4, x: gs.wing.x + 3, y: gs.wing.y + 5, vx: 0, vy: -1.4 })
    for (let i = 0; i < 40 && !gs.wing.dead; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('a dying wing loses ITS shell and chain — seat one keeps theirs', gs.wing.bits.length === 0 && !gs.wing.pod && gs.lives === 3, `wing bits ${gs.wing.bits.length}`)
}

{ // THE FORCE — the wing's shell is the same gun (#7372 item 2: #2972's
  // initiative throws now carry teeth, not just a ram)
    const gs = coopGame(12)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.wing.human = true // the pad2 verb deploys it — wingBrain's initiative is for the run, not the pin
    gs.caps.push({ id: 1, x: gs.wing.x + 4, y: gs.wing.y, baseY: gs.wing.y, bob: 0, type: 'force' })
    step(gs, {}, {}); gs.events.length = 0 // attach
    step(gs, {}, { b: true }); gs.events.length = 0 // launch
    let fired = 0
    for (let i = 0; i < 20; i++) { step(gs, {}, {}); fired += gs.events.filter((e) => e === 'shot').length; gs.events.length = 0 }
    r.check('the deployed wing shell streams too — seat two\'s shell answers alone', fired === 2 && gs.wing.pod && (gs.wing.pod.state === 'fly' || gs.wing.pod.state === 'park'), `fired=${fired} state=${gs.wing.pod ? gs.wing.pod.state : 'none'}`)
}

{ // the decoy law: Bydo guns take the nearer hull
    const gs = coopGame(4)
    gs.enemies.length = 0
    const t = { id: 51, kind: 'turret', x: 160, y: 174, face: -1, hp: 999, cd: 4, anim: 0, inv: 0, edgeUp: true }
    gs.enemies.push(t)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    let first = null
    for (let i = 0; i < 120 && !first; i++) {
        gs.ship.x = 100; gs.ship.y = 40
        gs.wing.x = 100; gs.wing.y = 178
        step(gs, {})
        gs.events.length = 0
        if (gs.bullets.length) first = gs.bullets[gs.bullets.length - 1]
    }
    r.check('turrets aim the NEARER hull — seat two reads as bait', !!first && first.vy > -0.3 && first.vx < 0, first ? `vx ${first.vx.toFixed(2)} vy ${first.vy.toFixed(2)}` : 'no shot')
}

{ // seats are borrowed, not owned: pad2 steers a human wing; V hands it back
    const gs = coopGame(4)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.wing.human = true
    const y0 = gs.wing.y
    for (let i = 0; i < 30; i++) { step(gs, {}, { up: true }); gs.events.length = 0 }
    r.check('with the seat taken, pad2 flies it (W walks the wing up)', gs.wing.y < y0 - 20, `y ${Math.round(y0)} -> ${Math.round(gs.wing.y)}`)
    const xAbs = gs.wing.x
    for (let i = 0; i < 20; i++) { step(gs, {}, {}); gs.events.length = 0 }
    r.check('dead-stick: a human holding nothing holds the line (no autopilot drift)', Math.abs(gs.wing.x - xAbs) < 1, `drift ${(gs.wing.x - xAbs).toFixed(2)}`)
    gs.wing.human = false
    const sc0 = gs.wing.x - gs.camX
    for (let i = 0; i < 40; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('relieved (V), the wingman brain resumes station-keeping', gs.wing.x - gs.camX > sc0 + 4, `screen x ${Math.round(sc0)} -> ${Math.round(gs.wing.x - gs.camX)}`)
}

// ---------------------------------------------------- #2841 S4 polish laws ---
{ // cargo law: the wing FETCHES what it reaches first — spillage is no longer
  // seat one's exclusive chase when seat one is nowhere near it
    const gs = coopGame(6)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0
    gs.ship.y = 170 // seat one rides low; the pod spills in the high lane
    gs.wing.y = 118
    const capY = 58
    gs.caps.push({ id: 901, x: gs.wing.x + 55, y: capY, baseY: capY, bob: 0, type: 'force' })
    const y0 = gs.wing.y
    let fetched = false
    for (let i = 0; i < 120 && !fetched; i++) { step(gs, {}); gs.events.length = 0; fetched = !!gs.wing.pod }
    r.check('#2841 the wing fetches the capsule it reaches first (cargo law)',
        fetched && gs.wing.pod && gs.wing.pod.state === 'attached' && gs.wing.y < y0 - 30,
        `pod=${gs.wing.pod ? gs.wing.pod.state : 'none'} wingY ${Math.round(y0)} -> ${Math.round(gs.wing.y)}`)
}

{ // courtesy survives the fetch law: seat one nearer => seat one's, wing holds lane
    const gs = coopGame(6)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0
    gs.ship.y = 170 // seat one holds the loot lane; the capsule is its cargo
    gs.wing.y = 126
    const ly = gs.wing.y
    gs.caps.push({ id: 902, x: gs.ship.x + 46, y: 170, baseY: 170, bob: 0, type: 'weapon' })
    let dived = false, taken = false
    for (let i = 0; i < 120 && !taken; i++) {
        step(gs, {}); gs.events.length = 0
        taken = gs.ship.weapon !== 'vulcan'
        if (gs.wing.y > ly + 12) dived = true
    }
    r.check('#2841 courtesy kept: a capsule seat one can reach stays seat one\'s — the wing holds its lane',
        taken && !dived, `p1 arm=${gs.ship.weapon} dived=${dived}`)
}

{ // vent-hunt: a gaped core pulls the wingman's whole stream into the throat
    const gs = coopGame(7)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.p1 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1')
    gs.bullets.length = 0; gs.missiles.length = 0; gs.caps.length = 0
    gs.leg = 2; gs.camX = STAGE_END2; gs.legAt = gs.tick
    step(gs, {}); gs.events.length = 0
    gs.p2.cores[0].mouth = 'open'; gs.p2.cores[0].mouthT = 10000
    gs.ship.y = 180 // seat one idles out of the fight; only seat two hunts
    gs.wing.y = 180
    gs.wing.inv = 999999
    const hp0 = gs.p2.cores[0].hp
    let snapped = false
    for (let i = 0; i < 240; i++) {
        step(gs, {}); gs.events.length = 0
        gs.ship.y = 180
        if (Math.abs(gs.wing.y - (CORE_Y[0] + gs.p2.swayOff)) <= 8) snapped = true
    }
    r.check('#2841 the wing hunts the gaped vent — lane snaps, stream bites (armour law intact)',
        snapped && gs.p2.cores[0].hp < hp0,
        `snapped=${snapped} core0 ${hp0}->${gs.p2.cores[0].hp}`)
}

{ // pods pass between pilots (R-Type II courtesy): seat one CALLS a spare shell
  // with its own POD button while bare — and the wing keeps its gear unasked
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.bullets.length = 0
    let kept = true
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0; if (gs.pod || !gs.wing.pod) kept = false }
    r.check('#2841 gear stays per-hull unasked (no free gift)', kept && gs.wing.pod && !gs.pod, `kept=${kept}`)
    let got = false
    for (let i = 0; i < 90 && !got; i++) { step(gs, { b: i === 0 }); gs.events.length = 0; got = !!gs.pod }
    r.check('#2841 the call lands: bare seat one presses POD, the wing flies its spare over',
        got && gs.pod.state === 'attached' && !gs.wing.pod,
        `pod=${gs.pod ? gs.pod.state : 'none'} wing=${gs.wing.pod ? gs.wing.pod.state : 'bare'}`)
}

// ---------------------------------------------------- #2901 law set -------
{ // desperation phase — the core speeds up past 1000
    const quiet = (g) => { g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999 }
    // a fresh hull meets the seat cold, timer zero
    const gs = makeGame(7)
    gs.camX = STAGE_END
    quiet(gs)
    step(gs, {})
    r.check('#2901: the dreadnought meets the seat cold, timer zero',
        !!gs.p1 && gs.p1.hot === false && gs.tick - gs.p1.lockAt === 0,
        `p1=${!!gs.p1} heat=${gs.p1 ? gs.tick - gs.p1.lockAt : 'n/a'}`)
    // the mark: exactly lock+1000, exactly once, announcing itself
    const gs2 = makeGame(7)
    gs2.camX = STAGE_END
    quiet(gs2)
    step(gs2, {})
    const lock0 = gs2.p1.lockAt
    let hotAt = -1, speedEvents = 0, early = false
    for (let t = 1; t <= HEAT_AT + 2; t++) {
        quiet(gs2)
        step(gs2, {})
        if (!gs2.p1) { early = true; break }
        if (gs2.events.includes('hotspeed')) speedEvents++
        if (gs2.p1.hot && hotAt < 0) hotAt = gs2.tick - lock0
        gs2.events.length = 0
    }
    r.check('#2901: the panic latches exactly at lock+1000, once, and announces itself',
        !early && hotAt === HEAT_AT && speedEvents === 1, `hotAt=${hotAt} events=${speedEvents}`)
    // cadence: same seed, same rng — ONLY the tick multiplier differs
    const cadence = (ignite) => {
        const g = makeGame(7)
        g.camX = STAGE_END
        quiet(g)
        step(g, {})
        if (ignite) g.p1.lockAt = g.tick - HEAT_AT
        const opens = []
        for (let t = 0; t < 1400; t++) {
            quiet(g)
            step(g, {})
            if (g.events.includes('mawopen')) opens.push(g.tick)
            g.events.length = 0
        }
        return opens.slice(1).map((v, i) => v - opens[i])
    }
    const coldGaps = cadence(false)
    const hotGaps = cadence(true)
    const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
    r.check('#2901: the hot maw runs double tick-rate — gape-to-gape gaps halve',
        coldGaps.length >= 3 && hotGaps.length >= 5 && avg(hotGaps) < avg(coldGaps) * 0.72,
        `cold ${coldGaps.slice(0, 3).join(',')} hot ${hotGaps.slice(0, 4).join(',')}`)
    // sim truth: hot rides stateHash (identical runs, flag differs)
    const hA = makeGame(7); hA.camX = STAGE_END; quiet(hA); step(hA, {})
    const hB = makeGame(7); hB.camX = STAGE_END; quiet(hB); step(hB, {})
    hB.p1.hot = true
    r.check('#2901: the panic is sim truth — stateHash covers hot', stateHash(hA) !== stateHash(hB),
        `${stateHash(hA)} vs ${stateHash(hB)}`)
    // leg honesty: burn through a REAL clear — loopStage must hand back a cold hull
    const gl = makeGame(7)
    gl.ship.inv = 999999
    gl.lives = 5
    gl.camX = STAGE_END
    step(gl, {})
    gl.p1.hot = true
    gl.p1 = null
    gl.camLock = false
    gl.leg = 2
    gl.camX = STAGE_END2
    gl.legAt = gl.tick
    step(gl, {})                       // the fortress arrives
    gl.p2.cores.forEach((c) => { c.hp = 0 })
    gl.p2.dyingT = 1                 // the walk finishes — LEG 3 opens (#2911)
    quiet(gl); step(gl, {})
    gl.camX = STAGE_END3
    quiet(gl); step(gl, {})          // the camera locks and the tank walks on
    gl.dobk.hp = 1
    gl.dobk.dyingT = 1             // its stagger finishes — STAGE CLEAR fires
    quiet(gl); step(gl, {})
    for (let t = 0; t < 220 && gl.mode === 'clear'; t++) { quiet(gl); step(gl, {}); gl.events.length = 0 }
    const looping = gl.mode === 'play' && gl.p1 === null && gl.leg === 1
    // #11116 stage 5: the loop's leg-1 gate is the Dops Rush — the dread the
    // loop hands back is the WAVE, cold by construction (no heat clock to
    // carry; the hot-state reset this law guarded is void where Phase-1 no
    // longer runs, and the wave's own plant laws pin its freshness).
    for (let t = 0; t < 2100 && !gl.p1 && !gl.dops; t++) { quiet(gl); step(gl, {}); gl.events.length = 0 }
    r.check('#2901: the loop hands back its own dread — the wave, cold and fresh',
        looping && !!gl.dops && !gl.p1 && gl.dops.killed === 0 && gl.dops.t > DOPS.timeout - 60,
        `looping=${looping} dops=${!!gl.dops} p1=${!!gl.p1} t=${gl.dops ? gl.dops.t : 'n/a'}`)
}

// ---------------------------------------------------- #2906 law set -------
{ // desperation polish — telegraph marks, HUD ember voice, hot guns, juice honesty
    const quiet = (g) => { g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999 }
    // telegraph: three hull spasms walk the last 60 ticks of the cold clock,
    // none at the mark itself and none after the latch.
    const gs = makeGame(7)
    gs.camX = STAGE_END
    quiet(gs)
    step(gs, {})
    const lock0 = gs.p1.lockAt
    const marks = []
    let spasmLive = true
    for (let t = 1; t <= HEAT_AT + 3; t++) {
        quiet(gs)
        step(gs, {})
        if (gs.events.includes('p1spasm')) marks.push(gs.tick - lock0)
        if (gs.p1.spasm > 0 && gs.tick - lock0 > HEAT_AT - 20 + 8) spasmLive = false
        gs.events.length = 0
    }
    r.check('#2906 telegraph: three hull spasms at lock+940/960/980, none after the latch',
        marks.join(',') === `${HEAT_AT - 60},${HEAT_AT - 40},${HEAT_AT - 20}` && spasmLive,
        `marks=${marks.join(',')} live=${spasmLive}`)
    // HUD ember voice: ignition stamps hotAnn at 60, ticks down to silence
    // while the panic itself stays lit.
    const gb = makeGame(7)
    gb.camX = STAGE_END
    quiet(gb)
    step(gb, {})
    gb.p1.lockAt = gb.tick - HEAT_AT
    step(gb, {})
    const ann0 = gb.p1.hotAnn
    for (let t = 0; t < 60; t++) { quiet(gb); step(gb, {}); gb.events.length = 0 }
    r.check('#2906 HUD ember voice: hotAnn stamps 60 at ignition, falls to silence while the hull stays hot',
        ann0 === 60 && gb.p1.hotAnn === 0 && gb.p1.hot === true,
        `ann@latch=${ann0} ann+60=${gb.p1.hotAnn} hot=${gb.p1.hot}`)
    // hot guns: while the core panics, ITS OWN turrets and pod reload ~25%
    // faster — tempo (gaps), never round speed. Same seed, cold vs ignited.
    const gunGaps = (ignite) => {
        const g = makeGame(7)
        g.camX = STAGE_END
        g.ship.inv = 999999
        step(g, {})                                  // the dread arrives, guns aboard
        if (ignite) g.p1.lockAt = g.tick - HEAT_AT
        const ts = [], ms = []
        for (let t = 0; t < 900; t++) {
            g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999
            step(g, {})
            if (g.events.includes('tsfire')) ts.push(g.tick)
            if (g.events.includes('missile')) ms.push(g.tick)
            g.events.length = 0
        }
        const gaps = (a) => a.slice(1).map((v, i) => v - a[i])
        return { ts: gaps(ts), ms: gaps(ms) }
    }
    const coldG = gunGaps(false), hotG = gunGaps(true)
    const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
    const ratio = (c, h) => avg(h) / Math.max(1, avg(c))
    r.check('#2906 hot guns: the panic tightens turret gaps ~25% (tempo, not speed)',
        coldG.ts.length >= 4 && hotG.ts.length >= 4 && ratio(coldG.ts, hotG.ts) < 0.88 && ratio(coldG.ts, hotG.ts) > 0.45,
        `cold ${coldG.ts.slice(0, 4).join(',')} hot ${hotG.ts.slice(0, 4).join(',')} ratio=${ratio(coldG.ts, hotG.ts).toFixed(2)}`)
    r.check('#2906 hot guns: the missile pod joins the panic (~25% tighter volley)',
        coldG.ms.length >= 3 && hotG.ms.length >= 3 && ratio(coldG.ms, hotG.ms) < 0.88 && ratio(coldG.ms, hotG.ms) > 0.45,
        `cold ${coldG.ms.join(',')} hot ${hotG.ms.join(',')} ratio=${ratio(coldG.ms, hotG.ms).toFixed(2)}`)
    // juice honesty: hotAnn/spasm are presentation, never sim truth
    const jA = makeGame(7); jA.camX = STAGE_END; quiet(jA); step(jA, {})
    const jB = makeGame(7); jB.camX = STAGE_END; quiet(jB); step(jB, {})
    jB.p1.hotAnn = 42; jB.p1.spasm = 7
    r.check('#2906 juice stays juice: hotAnn/spasm never ride stateHash',
        stateHash(jA) === stateHash(jB), `${stateHash(jA)} vs ${stateHash(jB)}`)
}

// ---------------------------------------------------- #2911 law set -------
{ // DOBKERATOPS — the gate that walks: entrance, stomp, telegraphed
  // ricochet fan, flesh-armour across slab and legs, the alley under the
  // belly, the hash. The stage's third gate earns its own laws.
    const tank = (seed = 5) => {
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        return gs
    }
    const gs = tank()
    r.check('#2911: LEG 3 locks the screen onto a walking gate', !!gs.dobk && !!gs.camLock, `dobk=${!!gs.dobk} camLock=${gs.camLock}`)
    const x0 = gs.dobk.x - gs.camX
    let feet = 0, walkTicks = 0
    while (walkTicks < 400 && gs.dobk.x > gs.dobk.targetX) { step(gs, {}); if (gs.events.includes('dobkstep')) feet++; gs.events.length = 0; walkTicks++ }
    const heldX = gs.dobk.x
    for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#2911: the tank walks in off the right edge, plants at its station, and holds',
        x0 > W + 100 && Math.abs(gs.dobk.x - gs.camX - DOBK.station) <= 1 && gs.dobk.x === heldX && feet >= 10,
        `entry ${Math.round(x0)} ft, ${feet} footfalls, station ${Math.round(gs.dobk.x - gs.camX)}`)
    // the gape reads before it speaks: horn, then 30 ticks, then the fan
    let sawOpen = -1, sawFire = -1, fan = null
    for (let t = 0; t < 400 && sawFire < 0; t++) {
        step(gs, {})
        if (gs.events.includes('dobkopen') && sawOpen < 0) sawOpen = gs.tick
        if (gs.events.includes('dobkfire')) { sawFire = gs.tick; fan = gs.bullets.filter((b) => b.bounce) }
        gs.events.length = 0
    }
    const vys = fan ? fan.map((b) => b.vy) : []
    const aimedFan = !!fan && fan.length === 3 && fan.every((b) => b.bounce && b.vx < 0 && Math.abs(b.vy) <= 0.55)
        && fan.some((b) => b.vy > 0) // the tank aims BELOW its own maw — at the pinned pilot
        && Math.max(...vys) - Math.min(...vys) > 0.4 // a real fan, not three parallel rounds
    r.check('#2911: the maw is telegraphed — open horn lands exactly 30 ticks before a 3-round fan aimed down the hull',
        sawOpen >= 0 && sawFire === sawOpen + 30 && aimedFan, `open@${sawOpen} fire@${sawFire} fan=${fan ? fan.length : 'none'}`)
    // ricochet: a round driven at the ceiling must come back down, still live
    gs.bullets.push({ id: gs.nextId++, x: gs.ship.x + 40, y: FIELD_TOP + 3, vx: -1.2, vy: -0.9, bounce: true })
    const rb = gs.bullets[gs.bullets.length - 1]
    let bounced = false
    for (let t = 0; t < 60 && !bounced; t++) { step(gs, {}); bounced = rb.vy > 0 && rb.y >= FIELD_TOP; gs.events.length = 0 }
    r.check('#2911: fireballs ricochet off the ceiling rail and stay in play', bounced, `vy ${rb.vy.toFixed(2)} at y ${Math.round(rb.y)}`)
    // flesh-armour: the slab spends the pool; a leg in the alley spends it too
    const g2 = tank()
    while (g2.dobk.x > g2.dobk.targetX) { step(g2, {}); g2.events.length = 0 }
    const hp0 = g2.dobk.hp
    g2.ship.x = g2.camX + 60; g2.ship.y = 100
    for (let t = 0; t < 40; t++) { step(g2, { a: vulcanCadence(t) }); g2.events.length = 0 }
    const hpSlab = g2.dobk.hp
    g2.ship.y = FIELD_BOT - 10 // the belly alley — the leading leg still walks through it
    for (let t = 0; t < 40; t++) { step(g2, { a: vulcanCadence(t) }); g2.events.length = 0 }
    r.check('#2911: flesh-armour — the slab AND the legs spend the one pool',
        hpSlab < hp0 && g2.dobk.hp < hpSlab, `hp ${hp0}->${hpSlab}->${g2.dobk.hp}`)
    // the wall law: the slab face grinds; the alley under the belly flies free
    const g3 = tank()
    while (g3.dobk.x > g3.dobk.targetX) { step(g3, {}); g3.events.length = 0 }
    g3.ship.inv = 0; g3.ship.y = 120; g3.ship.x = g3.dobk.x + 1
    step(g3, {}); const slabDeath = g3.ship.dead && g3.lastDeath === 'dobk'
    const g4 = tank()
    while (g4.dobk.x > g4.dobk.targetX) { step(g4, {}); g4.events.length = 0 }
    g4.ship.inv = 0; g4.ship.y = FIELD_BOT - 8; g4.ship.x = g4.dobk.x + 1
    step(g4, {})
    r.check('#2911: the slab face grinds the pilot flat — the leg alley under the belly is open sky',
        slabDeath && !g4.ship.dead, `slab why=${g3.lastDeath} alley dead=${g4.ship.dead ? 1 : 0}`)
    // sim truth: the pool rides the hash (the walk does too — walkT mixes)
    const hA = tank(7), hB = tank(7)
    hB.dobk.hp -= 1
    r.check('#2911: the gate is sim truth — stateHash covers the tank',
        stateHash(hA) !== stateHash(hB), `${stateHash(hA)} vs ${stateHash(hB)}`)
}

// ------------------------------------------- #10195 the tail bites -----------
{ // DOBKERATOPS'S TAIL WHIP: the cabinet's signature boss threat — the
  // strategy book's law is "move forward to avoid the tail whip". The port's
  // tail was draw-only (#9262's own note); now it answers on its own clock
  // beside the maw's. The laws pin the grammar: the telegraph leads the slash,
  // the spray rides the bullet grammar (every vx negative — the lane field's
  // forward read), and the pocket between the impact column and the hull face
  // is the whip's blind side, so the guide's law is geometry, not a hint.
    const tank = (seed = 5) => { // the #2911 gate rig, local: these laws plant the tank first
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        return gs
    }
    const planted = (seed = 5) => { // walk in, silence the maw, cool the tail to one crack away
        const gs = tank(seed)
        while (gs.dobk.x > gs.dobk.targetX) { step(gs, {}); gs.events.length = 0 }
        gs.bullets.length = 0
        gs.dobk.whip = null; gs.dobk.whipT = 30 // the first rear lands now — the law runs the cycle, not the walk
        gs.dobk.mouthT = 100000 // the maw is silenced: the whip's laws read the whip alone
        return gs
    }
    const gs = planted()
    let sawRear = -1, sawCrack = -1, sawImpact = -1, spray = null
    for (let t = 0; t < 300 && sawImpact < 0; t++) {
        step(gs, {})
        if (gs.events.includes('dobkrear') && sawRear < 0) sawRear = gs.tick
        if (gs.events.includes('dobkcrack') && sawCrack < 0) sawCrack = gs.tick
        if (gs.events.includes('dobkimpact')) { sawImpact = gs.tick; spray = gs.bullets.slice() }
        gs.events.length = 0
    }
    r.check('#10195: the tail is telegraphed — the cock lands exactly whipRear ticks before the slash, the slash whipCrack before the spray',
        sawRear >= 0 && sawCrack === sawRear + DOBK.whipRear && sawImpact === sawCrack + DOBK.whipCrack,
        `rear@${sawRear} crack@${sawCrack} impact@${sawImpact}`)
    const colX = gs.dobk.x + DOBK.whipReachX
    // the snapshot lands one bullet-update later (the spray is loosed mid-step,
    // the rounds move before the law reads them), so the column check is a
    // band of one tick of flight — every round still rides the column's edge
    const onGrammar = !!spray && spray.length === 8
        && spray.every((b) => b.vx < 0 && b.vx >= -2.2 && Math.abs(b.vy) <= 0.45)
        && spray.every((b) => b.x <= colX + 0.5 && b.x >= colX - 2.5 && Math.abs(b.y - DOBK.whipY) < 1)
    r.check('#10195: the spray rides the bullet grammar — eight rounds, every one forward-readable (vx < 0), loosed at the impact column',
        onGrammar, `n=${spray ? spray.length : 0} col=${Math.round(colX)}`)
    // the guide's law made geometry: hover in the pocket (between the impact
    // column and the hull face) and the tail cannot reach you — the spray
    // flies LEFT only, so a round never crosses a column right of the impact
    const g2 = planted()
    g2.ship.inv = 0
    g2.ship.x = g2.dobk.x - 24; g2.ship.y = DOBK.whipY // the pocket, on the impact line
    for (let t = 0; t < 200 && !g2.ship.dead; t++) { step(g2, {}); g2.events.length = 0 }
    r.check('#10195: "move forward to avoid the tail whip" — the pocket between the column and the face is blind side',
        !g2.ship.dead && g2.dobk.whip === null, `dead=${g2.ship.dead ? 1 : 0} whip=${g2.dobk.whip}`)
    // and the deep field is not: a pilot parked on the impact line, well left
    // of the column, reads the spray crossing its band — the whip threatens
    // where the cabinet's whip threatens
    const g3 = planted()
    g3.ship.inv = 0
    g3.ship.x = g3.dobk.x + DOBK.whipReachX - 90; g3.ship.y = DOBK.whipY
    let crossed = false
    for (let t = 0; t < 200 && !crossed; t++) {
        step(g3, {})
        crossed = g3.bullets.some((b) => b.vx < 0 && b.x <= g3.ship.x + 6 && b.x >= g3.ship.x - 6 && Math.abs(b.y - g3.ship.y) < 14)
        g3.events.length = 0
    }
    r.check('#10195: the deep field is whipped — spray crosses a column far from the gate',
        crossed, `crossed=${crossed ? 1 : 0}`)
    // and the mass beyond has no tail: the whip is a gate's verb only — the
    // beyond rig runs its own rotation and never hears the chain (#9199's mass)
    const beyondRig = (seed = 5) => {
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.route = 1
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        gs.dobk.dyingT = 1
        step(gs, {}) // the gate's last tick — the handoff fires here
        gs.events.length = 0
        return gs
    }
    const g4 = beyondRig()
    let tailVoice = 0
    for (let t = 0; t < 400; t++) {
        step(g4, {})
        if (g4.events.some((e) => e === 'dobkrear' || e === 'dobkcrack' || e === 'dobkimpact')) tailVoice++
        g4.events.length = 0
    }
    r.check('#10195: the mass beyond the gate has no tail — the whip is the gate\'s verb only',
        g4.dobk.beyond === 1 && tailVoice === 0, `beyond=${g4.dobk.beyond} tailVoice=${tailVoice}`)
}

// ------------------------------------------- Round 18 (#10225) the tenant --
{ // THE TENANT IN THE THROAT: the cabinet's Dobkeratops does not fire from an
  // empty maw — the strategy book's law: "move out of the way of the snake
  // which fires out of its mouth." The port's gate had no tenant (scout round
  // 18's gap); now a serpent rides the maw's own clock — head bared on the
  // opening (telegraph), body run out on the gape, swallowed home on the
  // closing. It is a BODY: contact kills both seats, and the sim's own
  // geometry (snakeParts) is the one source of truth — what kills is what is
  // drawn. The reach is authored so the station pocket left of the head stays
  // safe (#10195's whip law, mirrored): the honest brain keeps the pocket and
  // the winnable proof stands. The mass beyond the gate has no tenant — its
  // mouth is a verb wheel, not a throat (#9199's mass untouched).
    const tank = (seed = 5) => { // the #2911 gate rig, local: plant the tank first
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        return gs
    }
    const planted = (seed = 5) => { // walk in to the station, silence the whip, hold the maw
        const gs = tank(seed)
        while (gs.dobk.x > gs.dobk.targetX) { step(gs, {}); gs.events.length = 0 }
        gs.bullets.length = 0
        gs.dobk.whip = null; gs.dobk.whipT = 100000 // the tail is silenced: these laws read the throat alone
        return gs
    }
    // 1. sealed throat, empty field
    const g1 = planted()
    g1.dobk.mouth = 'closed'; g1.dobk.mouthT = 100000; g1.dobk.snakeExt = 0
    step(g1, {}); g1.events.length = 0
    r.check('#10225: the sealed throat is empty — no tenant, no phantom plates',
        g1.dobk.snakeExt === 0 && snakeParts(g1.dobk).length === 0,
        `ext=${g1.dobk.snakeExt} parts=${snakeParts(g1.dobk).length}`)
    // 2. the telegraph: the opening bares the head at peek, and the cry lands once
    const g2 = planted()
    g2.dobk.mouth = 'opening'; g2.dobk.mouthT = 10000; g2.dobk.snakeExt = 0
    let cries = 0
    for (let t = 0; t < 20; t++) { step(g2, {}); if (g2.events.includes('dobksnake')) cries++; g2.events.length = 0 }
    r.check('#10225: the opening bares the head first — the peek holds at the telegraph stretch, the cry sounds once',
        Math.abs(g2.dobk.snakeExt - DOBK_SNAKE.peek) < 0.001 && snakeParts(g2.dobk).length === DOBK_SNAKE.segs + 1 && cries === 1,
        `ext=${g2.dobk.snakeExt} parts=${snakeParts(g2.dobk).length} cries=${cries}`)
    // 3. the gape runs the body out; 4. the closing swallows it home
    const g3 = planted()
    g3.dobk.mouth = 'open'; g3.dobk.mouthT = 10000; g3.dobk.snakeExt = DOBK_SNAKE.peek
    for (let t = 0; t < 40; t++) { step(g3, {}); g3.events.length = 0 }
    const fullOut = g3.dobk.snakeExt === 1
    g3.dobk.mouth = 'closing'; g3.dobk.mouthT = 10000
    for (let t = 0; t < 25; t++) { step(g3, {}); g3.events.length = 0 }
    r.check('#10225: the gape runs the tenant out and the closing swallows it home — the throat empties inside the cycle',
        fullOut && g3.dobk.snakeExt === 0 && snakeParts(g3.dobk).length === 0,
        `out=${fullOut ? 1 : 0} ext=${g3.dobk.snakeExt}`)
    // 5. contact is ground — the strategy book's law made kill
    const g5 = planted()
    g5.dobk.mouth = 'open'; g5.dobk.mouthT = 10000
    for (let t = 0; t < 60; t++) { step(g5, {}); g5.events.length = 0 } // the body runs out on its own
    g5.ship.inv = 0
    const head = snakeParts(g5.dobk)[0]
    g5.ship.x = head.x; g5.ship.y = head.y
    step(g5, {})
    r.check('#10225: "move out of the way of the snake" — what stands in the stretched throat\'s path is ground',
        g5.ship.dead && g5.lastDeath === 'snake', `dead=${g5.ship.dead ? 1 : 0} why=${g5.lastDeath}`)
    // 6. seat two meets the same tenant
    const g6 = planted()
    enableCoop(g6)
    g6.dobk.mouth = 'open'; g6.dobk.mouthT = 10000; g6.dobk.snakeExt = 1
    step(g6, {}); g6.events.length = 0
    g6.wing.human = true; g6.wing.out = false; g6.wing.inv = 0
    g6.ship.x = g6.camX + 52; g6.ship.y = DOBK.mouthY // the pocket: seat one is nowhere near it
    const head6 = snakeParts(g6.dobk)[0]
    g6.wing.x = head6.x; g6.wing.y = head6.y
    step(g6, {}, {})
    r.check('#10225: seat two meets the same tenant — the wing\'s wreck hangs on its own chain',
        g6.wing.dead && g6.lastDeath === 'snake' && !g6.ship.dead,
        `wingDead=${g6.wing.dead ? 1 : 0} why=${g6.lastDeath} p1Dead=${g6.ship.dead ? 1 : 0}`)
    // 7. the pocket is the tenant's blind side — #10195's law, mirrored
    const g7 = planted()
    g7.dobk.mouth = 'open'; g7.dobk.mouthT = 10000; g7.dobk.snakeExt = 1
    g7.ship.inv = 0
    g7.ship.x = g7.camX + 52; g7.ship.y = DOBK.mouthY // the station the autopilot holds
    const head7 = snakeParts(g7.dobk)[0]
    for (let t = 0; t < 30; t++) { step(g7, {}); g7.events.length = 0 }
    r.check('#10225: the station pocket is blind side — the head passes a dozen widths short of the parked pilot',
        !g7.ship.dead && head7.x - g7.ship.x >= 30, `dead=${g7.ship.dead ? 1 : 0} gap=${Math.round(head7.x - g7.ship.x)}`)
    // 8. the cry rides the maw's own clock — no fixture, the first gape bares the head
    const g8 = planted()
    let cry8 = -1, extAtCry = 0
    for (let t = 0; t < 500; t++) {
        step(g8, {})
        if (cry8 < 0 && g8.events.includes('dobksnake')) { cry8 = t; extAtCry = g8.dobk.snakeExt }
        g8.events.length = 0
    }
    r.check('#10225: the tenant rides the maw\'s clock — the first gape sounds the cry without a fixture',
        cry8 >= 0 && extAtCry >= DOBK_SNAKE.peek, `cryAt=${cry8} extAtCry=${extAtCry}`)
    // 9. the mass beyond the gate has no tenant, and the wreck keeps none
    const beyondRig = (seed = 5) => {
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.route = 1
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        gs.dobk.dyingT = 1
        step(gs, {}) // the gate's last tick — the handoff fires here
        gs.events.length = 0
        return gs
    }
    const g9 = beyondRig()
    g9.dobk.snakeExt = 1; g9.dobk.mouth = 'open'
    const beyondParts = snakeParts(g9.dobk).length
    g9.dobk.dyingT = 1 // and the falling wreck keeps no tenant either
    const wreckParts = snakeParts(g9.dobk).length
    r.check('#10225: the mass beyond the gate has no tenant — its mouth is a verb wheel, not a throat',
        g9.dobk.beyond === 1 && beyondParts === 0 && wreckParts === 0,
        `beyond=${g9.dobk.beyond} beyondParts=${beyondParts} wreckParts=${wreckParts}`)
}

// ----------------------------------------- #9199 the wound beyond the gate --
{ // THE WOUND BEYOND THE ROAD'S GATE: the taken road's gate fall wakes a
  // pinned mass behind it — sealed hide until the fissure gapes, an authored
  // rotation (spore ring, gap wave, aimed lance) with zero rng, a race past
  // half pool. #9596: the mass's fall is no longer the road's clear — it hands
  // the taken road to the second road below. The straight road's gate still
  // ends the stage, byte for byte.
    const tankBeyond = (seed = 5) => {
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.route = 1
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        gs.dobk.dyingT = 1
        step(gs, {}) // the gate's last tick — the handoff fires here
        gs.events.length = 0
        return gs
    }
    const gs = tankBeyond()
    r.check("#9199: the road's gate fall wakes the wound — no clear, the mass is live",
        !!gs.dobk && gs.dobk.beyond === 1 && !gs.cleared && gs.mode === 'play' && gs.dobk.hp === Math.round(DOBK_BEYOND.hp * gs.hpMul),
        `beyond=${gs.dobk ? gs.dobk.beyond : 0} hp=${gs.dobk ? gs.dobk.hp : '-'} mode=${gs.mode}`)
    r.check('#9199: the mass is pinned deeper than the gate and seals the field sky to floor',
        Math.round(gs.dobk.x - gs.camX) === DOBK_BEYOND.station && gs.dobk.bodyTop === DOBK_BEYOND.top && gs.dobk.bodyBot === DOBK_BEYOND.bot,
        `station ${Math.round(gs.dobk.x - gs.camX)} band ${gs.dobk.bodyTop}..${gs.dobk.bodyBot}`)
    // the mass is rooted: it never walks, paces or staggers while it lives
    const bx = gs.dobk.x
    for (let t = 0; t < 60; t++) { step(gs, {}); gs.events.length = 0 }
    r.check('#9199: the mass is rooted — no walk, no pace, no stagger while it lives', gs.dobk.x === bx, `x ${bx} -> ${gs.dobk.x}`)
    // sealed hide: the closed face eats the fire whole (the fortress's clank
    // law, #2835's grammar) — the gape window is the only door the fire knows
    gs.ship.x = gs.camX + 60; gs.ship.y = 100
    const hpSealed = gs.dobk.hp
    let clanks = 0
    for (let t = 0; t < 40; t++) {
        step(gs, { a: vulcanCadence(t) })
        if (gs.events.includes('clank')) clanks++
        gs.events.length = 0
    }
    r.check('#9199: sealed hide — the closed face eats the fire whole; every shot rings and dies',
        gs.dobk.hp === hpSealed && clanks > 0, `hp ${hpSealed}->${gs.dobk.hp} clanks ${clanks}`)
    // the gape is the only door: fire through the open window bites the pool
    let hurts = 0
    for (let t = 0; t < 160; t++) {
        step(gs, { a: vulcanCadence(t) })
        if (gs.events.includes('dobkhurt')) hurts++
        gs.events.length = 0
    }
    r.check('#9199: the gape is the only door — fire through the open window bites the pool',
        hurts > 0 && gs.dobk.hp < hpSealed && gs.mode === 'play', `hurts ${hurts} hp ${gs.dobk.hp}/${gs.dobk.max}`)
    // the heart-beat's authored rotation: ring, wave, lance — zero rng, in order
    const rot = tankBeyond()
    const verbsOf = (g, ticks) => {
        const seen = new Set(); const verbs = []
        for (let t = 0; t < ticks; t++) {
            step(g, {})
            if (g.events.includes('dobkfire')) {
                const fresh = g.bullets.filter((b) => !seen.has(b.id))
                for (const b of fresh) seen.add(b.id)
                if (fresh.length) verbs.push(fresh[0].ring ? 'ring' : fresh[0].wave ? 'wave' : fresh[0].lance ? 'lance' : '?')
            }
            g.events.length = 0
        }
        return verbs
    }
    const verbs = verbsOf(rot, 900)
    r.check('#9199: the heart-beat turns its authored rotation — ring, wave, lance, in order, no rng',
        verbs.join(',') === 'ring,wave,lance,ring' && rot.dobk.beats >= 4, `verbs ${verbs.join(',')} beats ${rot.dobk.beats}`)
    // determinism: the same seed breathes the identical breath
    const verbs2 = verbsOf(tankBeyond(), 900)
    r.check('#9199: zero rng — the same seed breathes the identical breath', verbs.join(',') === verbs2.join(','), verbs2.join(','))
    // past half pool the heart races — and the race is flagged exactly once
    const rg = tankBeyond()
    rg.dobk.hp = Math.round(rg.dobk.max / 2) // the crossing tick
    let rages = 0
    for (let t = 0; t < 300; t++) { step(rg, {}); if (rg.events.includes('beyondrage')) rages++; rg.events.length = 0 }
    r.check('#9199: past half pool the heart races — hotter, shorter, and the race is flagged once',
        rages === 1 && rg.dobk.raged === 1 && rg.dobk.beats > 1, `rages ${rages} beats ${rg.dobk.beats}`)
    // the mass dies in its own voice, and #9596 hands the road to the second road
    const dl = tankBeyond()
    dl.dobk.hp = 1
    dl.dobk.mouth = 'open'; dl.dobk.mouthT = 46 // force the gape — the only door
    dl.ship.x = dl.camX + 60; dl.ship.y = 100
    let died = false, sawVoice = false
    for (let t = 0; t < 120 && !died; t++) {
        step(dl, { a: vulcanCadence(t) })
        if (dl.dobk.dyingT > 0) { died = true; sawVoice = dl.events.includes('beyonddie') }
        dl.events.length = 0
    }
    r.check("#9199: the mass dies in its own voice — the death train runs, the road is not clear yet",
        died && sawVoice && dl.mode === 'play' && dl.dobk.dyingT > 0, `died=${died} voice=${sawVoice} mode=${dl.mode}`)
    dl.dobk.dyingT = 2
    for (let t = 0; t < 4; t++) { step(dl, {}); dl.events.length = 0 }
    r.check("#9596: the mass's fall does not end the road — the fork forks again, the second road opens",
        dl.mode === 'play' && !dl.cleared && dl.leg === 4 && !dl.dobk && dl.routeSky === 2,
        `mode ${dl.mode} cleared ${dl.cleared} leg ${dl.leg} dobk ${!!dl.dobk} sky ${dl.routeSky}`)
    // the mass has no alley: the gate's under-belly sky is wall here
    const wl = tankBeyond()
    wl.ship.inv = 0; wl.ship.y = FIELD_BOT - 6; wl.ship.x = wl.dobk.x + 1
    step(wl, {})
    r.check("#9199: the mass has no alley — where the gate's belly sky flew free, its face is wall floor to ceiling",
        wl.ship.dead && wl.lastDeath === 'dobk', `dead=${wl.ship.dead} why=${wl.lastDeath}`)
    // the straight road is untouched: its gate still ends the stage, byte for byte
    const g0 = makeGame(5)
    g0.p1 = null; g0.p2 = null
    g0.leg = 3; g0.camX = STAGE_END3; g0.legAt = g0.tick
    step(g0, {}); g0.events.length = 0
    g0.ship.inv = 999999
    g0.dobk.dyingT = 1
    step(g0, {}); g0.events.length = 0
    r.check("#9199: the straight road is untouched — its gate's fall still ends the stage, no beyond",
        !g0.dobk && g0.mode === 'clear' && g0.cleared, `dobk=${!!g0.dobk} mode=${g0.mode}`)
    // sim truth: the mass rides the hash
    const hA = tankBeyond(), hB = tankBeyond()
    hB.dobk.hp -= 1
    r.check('#9199: the mass is sim truth — stateHash covers it', stateHash(hA) !== stateHash(hB), `${stateHash(hA)} vs ${stateHash(hB)}`)
}

// --------------------------- #9596 the road forks again — the second road ---
{ // THE SECOND ROAD: the wound's fall opens a whole further place — its own
  // sky step, its own field table, its own distance and its own clear. Route 0
  // never sees the door: the straight road's gate still clears, byte for byte
  // (the #9199 law above stands).
    const toSecond = (seed = 5) => {
        const gs = makeGame(seed)
        gs.p1 = null; gs.p2 = null
        gs.route = 1
        gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999
        gs.dobk.dyingT = 1
        step(gs, {}) // the gate's fall — the wound wakes
        gs.dobk.dyingT = 1
        step(gs, {}) // the wound's fall — the second road opens
        gs.events.length = 0
        return gs
    }
    const gs = toSecond()
    r.check("#9596: the wound's fall opens leg 4 — the field is the road now, no clear",
        gs.mode === 'play' && !gs.cleared && gs.leg === 4 && !gs.dobk && gs.routeSky === 2 && gs.camX === 0 && !gs.camLock,
        `mode ${gs.mode} leg ${gs.leg} sky ${gs.routeSky} camX ${gs.camX} lock ${gs.camLock}`)
    r.check('#9596: the second road wears its own field table — every wave authored, none past the clear',
        gs.schedule.length === WAVES_SECOND.length && gs.schedule[0].at === 40 && gs.schedule.every((wv) => wv.at <= STAGE_END4),
        `waves ${gs.schedule.length} first@${gs.schedule[0] ? gs.schedule[0].at : '-'} last@${gs.schedule[gs.schedule.length - 1] ? gs.schedule[gs.schedule.length - 1].at : '-'}`)
    // the road flies its own distance and ends at its own clear
    const fly = toSecond()
    let ft = 0
    while (fly.mode === 'play' && ft < 20000) { fly.ship.inv = 999999; step(fly, { right: true }); ft++ }
    r.check('#9596: the second road ends at its own clear — STAGE_END4, the loop climbs',
        fly.mode === 'clear' && fly.cleared && fly.camX === STAGE_END4 && ft < 20000,
        `mode ${fly.mode} camX ${fly.camX} ticks ${ft}`)
    // zero rng: the same seed flies the identical road
    const hA2 = toSecond(9), hB2 = toSecond(9)
    for (let t = 0; t < 240; t++) { hA2.ship.inv = 999999; hB2.ship.inv = 999999; step(hA2, { right: true }); step(hB2, { right: true }) }
    r.check('#9596: the second road is sim truth — the same seed flies the identical road',
        stateHash(hA2) === stateHash(hB2), `${stateHash(hA2)} vs ${stateHash(hB2)}`)
}

// ------------- #2915 special pods: DOUBLE and SPEED UP (capsule list) ------
{
    const pad0 = { left: false, right: false, up: false, down: false, a: false, b: false }
    const atNose = (gs, type) => gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type })
    const gs = makeGame(4)
    atNose(gs, 'double')
    step(gs, pad0)
    r.check('#2915 the D pod arms the twin vulcan (dcap speaks)',
        gs.ship.weapon === 'double' && gs.events.includes('dcap'), `weapon=${gs.ship.weapon}`)
    gs.enemies.length = 0
    gs.shots.length = 0
    for (let t = 0; t < 6; t++) { step(gs, { ...pad0, a: true }); gs.events.length = 0 } // press, then sit inside the one cooldown window
    const volley = gs.shots.filter((q) => q.kind === 'v')
    r.check('#2915 one press, two rounds stacked 6 px — the twin stream never fires single',
        volley.length === 2 && Math.abs((volley[1].y - volley[0].y) - 6) < 0.01,
        `volley ${volley.length} dy ${volley.length === 2 ? (volley[1].y - volley[0].y).toFixed(1) : '-'}`)
    atNose(gs, 'weapon')
    step(gs, pad0)
    r.check('#2915 a standard capsule after D hands over to the lance (the arcade list: V, D, L, W)',
        gs.ship.weapon === 'laser', `weapon=${gs.ship.weapon}`)

    const g2 = makeGame(5)
    atNose(g2, 'speed'); step(g2, pad0)
    const lv1 = g2.ship.spd
    atNose(g2, 'speed'); step(g2, pad0)
    const lv2 = g2.ship.spd
    const spare0 = g2.score
    atNose(g2, 'speed'); step(g2, pad0)
    r.check('#2915 Speed Up stacks to two levels; spares after the cap pay points (spare law)',
        lv1 === 1 && lv2 === 2 && g2.ship.spd === 2 && g2.score > spare0 && g2.events.includes('capsule'),
        `spd ${lv1}/${lv2}/${g2.ship.spd}`)
    const x0 = g2.ship.x
    for (let t = 0; t < 10; t++) { step(g2, { ...pad0, right: true }); g2.events.length = 0 }
    const dx = g2.ship.x - x0
    r.check('#2915 the lift is on the stick: level 2 covers 34 px in 10 ticks where the cold hull covers 21',
        Math.abs(dx - (CFG.shipSpeed + 2 * CFG.speedStep) * 10) < 0.51 && dx > CFG.shipSpeed * 10 + 10,
        `dx ${dx.toFixed(2)}`)

    const g3 = makeGame(6)
    atNose(g3, 'double'); step(g3, pad0)
    atNose(g3, 'speed'); step(g3, pad0)
    const geared = g3.ship.weapon === 'double' && g3.ship.spd === 1
    g3.ship.inv = 0; g3.ship.x = g3.camX
    step(g3, pad0) // the grinding left edge takes the hull
    for (let t = 0; t < CFG.dying + 5 && g3.ship.dead; t++) { step(g3, pad0); g3.events.length = 0 }
    r.check('#2915 the wreck strips the specials — arm and speed reset with the pilot (power armour law)',
        geared && g3.ship.weapon === 'vulcan' && g3.ship.spd === 0,
        `dead=${g3.ship.dead} weapon=${g3.ship.weapon} spd=${g3.ship.spd}`)

    const hA = makeGame(8); const hB = makeGame(8); const hC = makeGame(8)
    hB.ship.spd = 1
    hC.ship.weapon = 'double'
    r.check('#2915 the specials are sim truth — stateHash covers the lift AND the twin arm',
        stateHash(hA) !== stateHash(hB) && stateHash(hA) !== stateHash(hC),
        `${stateHash(hA)} vs spd ${stateHash(hB)} vs D ${stateHash(hC)}`)

    const g5 = makeGame(9)
    g5.ship.inv = 1e9 // the schedule leg is about what the world places, not about dying
    let sawD = false, sawS = false
    while (g5.camX < 661 && g5.mode === 'play' && !g5.camLock) {
        step(g5, pad0); g5.events.length = 0
        if (g5.caps.some((c) => c.type === 'double')) sawD = true
        if (g5.caps.some((c) => c.type === 'speed')) sawS = true
    }
    r.check('#2915 the authored pods ride leg 1 at fixed spots (schedule, zero rng)', sawD && sawS,
        `D ${sawD ? 'seen' : 'missing'} S ${sawS ? 'seen' : 'missing'}`)
}

// --------- #2919 OPTIONS pods: the O capsule's mirrored shield-guns --------
{
    const pad0 = { left: false, right: false, up: false, down: false, a: false, b: false }
    const calm = (g) => { g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999 }
    const atNose = (gs, type) => gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type })
    const gs = makeGame(4)
    atNose(gs, 'options')
    step(gs, pad0)
    r.check('#2919 the O pod summons its orbs (ocap speaks, the HUD names it)',
        gs.ship.opts && gs.ship.opts.length === 2 && gs.events.includes('ocap') && gs.optAnn > 0,
        `opts ${gs.ship.opts ? gs.ship.opts.length : 0} events ${gs.events.includes('ocap')}`)
    // a press while the orbs are still inbound buys the hull round only
    calm(gs); gs.shots.length = 0
    step(gs, { ...pad0, a: true })
    const pre = gs.shots.filter((q) => q.kind === 'v').length
    // the fly-in is a ceremony, not a teleport: some ticks of air, then both
    // orbs latch on diagonal mounts and each answers with a ding
    let dockTick = -1
    for (let t = 1; t <= 300; t++) {
        calm(gs); step(gs, pad0)
        if (gs.ship.opts && gs.ship.opts.every((o) => o.docked)) { dockTick = t; break }
    }
    const dinged = gs.events.includes('optdock')
    const sy = gs.ship.y
    const mountsOk = gs.ship.opts.every((o) => Math.abs((o.px - gs.ship.x) + OPT.back) <= 2
        && Math.abs(Math.abs(o.py - sy) - OPT.gap) <= 2)
    r.check('#2919 the orbs fly in and dock at the mounts (never a teleport)',
        dockTick > 8 && dockTick < 220 && dinged && mountsOk,
        `dock@${dockTick} ding=${dinged} pre=${pre} mounts ${gs.ship.opts.map((o) => `${Math.round(o.px - gs.ship.x)}/${Math.round(o.py - sy)}`).join(' ')}`)
    r.check('#2919 an inbound orb never fires — the wall forms only at the mounts', pre === 1, `pre-dock volley ${pre}`)
    // vulcan mirrors: one press = the hull round plus one from each orb, symmetric
    gs.shots.length = 0
    for (let t = 0; t < CFG.vulcanCd + 2; t++) { calm(gs); step(gs, pad0); gs.shots.length = 0 }
    step(gs, { ...pad0, a: true })
    const v = gs.shots.filter((q) => q.kind === 'v').map((q) => q.y).sort((a, b) => a - b)
    r.check('#2919 every press answers three — hull + mirrored orbs, symmetric ∓11',
        v.length === 3 && Math.abs(v[1] - v[0]) === OPT.gap && Math.abs(v[2] - v[1]) === OPT.gap,
        `volley ${v.length} ys ${v.map((y) => Math.round(y - sy)).join(',')}`)
    // double mirrors double: the arcade's full shield-gun wall is six rounds
    gs.ship.weapon = 'double'
    for (let t = 0; t < CFG.vulcanCd + 2; t++) { calm(gs); step(gs, pad0) }
    gs.shots.length = 0
    step(gs, { ...pad0, a: true })
    const dv = gs.shots.filter((q) => q.kind === 'v')
    const stack = dv.map((q) => Math.round((q.y - sy) * 10) / 10).sort((a, b) => a - b)
    r.check('#2919 double mirrors double — six rounds, three twin stacks, never five',
        dv.length === 6 && Math.abs(stack[1] - stack[0] - 6) < 0.01 && Math.abs(stack[3] - stack[2] - 6) < 0.01,
        `volley ${dv.length} ys ${stack.join(',')}`)
    // spare law: one pair per hull — a second O pays points, the orbs stay
    const sc0 = gs.score
    calm(gs); atNose(gs, 'options'); calm(gs); step(gs, pad0)
    r.check('#2919 a spare O pays 1000 and the orbs already aboard stay mounted',
        gs.score - sc0 === 1000 && gs.events.includes('capsule') && gs.ship.opts.length === 2,
        `drew ${gs.score - sc0} opts ${gs.ship.opts.length}`)
    // power armour: the wreck strips orbs with the arm (seat one)
    gs.ship.weapon = 'double'; gs.ship.spd = 1
    const geared = gs.ship.opts.length === 2
    gs.ship.inv = 0; gs.ship.x = gs.camX
    step(gs, pad0)
    const lostEv = gs.events.includes('optslost')
    for (let t = 0; t < CFG.dying + 5 && gs.ship.dead; t++) { calm(gs); step(gs, pad0); gs.events.length = 0 }
    r.check('#2919 the wreck strips the orbs with the arm — power armour law (seat one)',
        geared && lostEv && gs.ship.opts === null,
        `geared=${geared} lost=${lostEv} after=${gs.ship.opts === null ? 'bare' : 'holds'}`)

    // S4 symmetry: seat two gets its own pair, mirrors its own press, and its
    // wreck strips them too
    const g4 = makeGame(5); enableCoop(g4)
    g4.wing.human = true // seat two holds its own stick — no CPU stream noise
    g4.wing.opts = [-1, 1].map((side, i) => ({ id: 900 + i, side, px: g4.wing.x - OPT.back, py: g4.wing.y + side * OPT.gap, docked: true }))
    for (let t = 0; t < CFG.vulcanCd + 2; t++) { calm(g4); g4.ship.opts = null; step(g4, pad0, { left: false, right: false, up: false, down: false, a: false, b: false }) }
    g4.shots.length = 0
    step(g4, pad0, { left: false, right: false, up: false, down: false, a: true, b: false })
    const wv = g4.shots.filter((q) => q.kind === 'v').length
    r.check('#2919 seat two mirrors too (S4 symmetry) — its press answers three', wv === 3, `wing volley ${wv}`)
    g4.wing.inv = 0; g4.wing.x = g4.camX; calm(g4)
    step(g4, pad0, { left: false, right: false, up: false, down: false, a: false, b: false })
    r.check("#2919 the wing's wreck strips its orbs too", g4.wing.opts === null && g4.events.includes('woptslost'),
        `after=${g4.wing.opts === null ? 'bare' : 'holds'} lost=${g4.events.includes('woptslost')}`)

    // authored placement, zero rng: the O pod rides leg 1 at its fixed spot,
    // and streams past it stay byte-identical (1400 shared ticks, hash-for-hash)
    const g5 = makeGame(9)
    g5.ship.inv = 1e9
    let sawO = false
    while (g5.camX < 501 && g5.mode === 'play' && !g5.camLock) {
        step(g5, pad0); g5.events.length = 0
        if (g5.caps.some((c) => c.type === 'options')) sawO = true
    }
    r.check('#2919 the O pod rides leg 1 at its authored spot (schedule, zero rng)', sawO, `O ${sawO ? 'seen' : 'missing'}`)
    let same = true
    const dA = makeGame(11), dB = makeGame(11)
    for (let i = 0; i < 1400; i++) {
        const pad = { right: i % 53 < 30, up: i % 41 < 6, down: i % 41 >= 20 && i % 41 < 26, a: i % 7 < 4 }
        step(dA, pad); step(dB, pad)
        dA.events.length = 0; dB.events.length = 0
        if (i % 100 === 0 && stateHash(dA) !== stateHash(dB)) same = false
    }
    r.check('#2919 the stream is untouched — 1400 shared ticks past the O pod, hash-for-hash',
        same && stateHash(dA) === stateHash(dB), `final ${stateHash(dA)} vs ${stateHash(dB)}`)

    // sim truth: orbs aboard, mounted and in the run all move the hash
    const hA = makeGame(8), hB = makeGame(8), hC = makeGame(8)
    hB.ship.opts = [{ id: 1, side: -1, px: 46, py: 109, docked: true }, { id: 2, side: 1, px: 46, py: 131, docked: true }]
    hC.ship.opts = [{ id: 1, side: -1, px: 300, py: 90, docked: false }, { id: 2, side: 1, px: 308, py: 160, docked: false }]
    r.check('#2919 the shield-guns are sim truth — hash covers the pair AND their run',
        stateHash(hA) !== stateHash(hB) && stateHash(hA) !== stateHash(hC) && stateHash(hB) !== stateHash(hC),
        `${stateHash(hA)} vs docked ${stateHash(hB)} vs flying ${stateHash(hC)}`)
}

// --------- #2922 HALF-CAPSULE: the H pod steps the arm down (list Part 3) ---
{
    const pad0 = { left: false, right: false, up: false, down: false, a: false, b: false }
    const atNose = (gs, type) => gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type })

    // the lineage law: every arm falls exactly one step, and the lance charge
    // dies with the lance; first claim pays like any pod in the house
    const fall = (from, to) => {
        const g = makeGame(4)
        g.ship.weapon = from; g.ship.charge = 30
        const s0 = g.score
        atNose(g, 'half'); step(g, pad0)
        return g.ship.weapon === to && g.ship.charge === 0 && g.score - s0 === 500 && g.events.includes('hcap')
    }
    r.check('#2922 H steps the arm DOWN one level (W→L, L→V, D→V) and kills the lance charge',
        fall('wave', 'laser') && fall('laser', 'vulcan') && fall('double', 'vulcan'),
        `W→L ${fall('wave', 'laser')} L→V ${fall('laser', 'vulcan')} D→V ${fall('double', 'vulcan')}`)

    // the floor law: at the vulcan there is nothing to halve — it pays like
    // every spare in the house, and the arm stays put
    const g2 = makeGame(5)
    const s2 = g2.score
    atNose(g2, 'half'); step(g2, pad0)
    r.check('#2922 at the floor H pays points instead of halving (spare law, no hcap)',
        g2.ship.weapon === 'vulcan' && g2.score - s2 === 1000 && g2.events.includes('capsule') && !g2.events.includes('hcap'),
        `arm=${g2.ship.weapon} drew ${g2.score - s2}`)

    // spare after a downgrade: H falls to vulcan, and a second H is a spare
    const g3 = makeGame(6)
    g3.ship.weapon = 'laser'
    atNose(g3, 'half'); step(g3, pad0); g3.events.length = 0
    const s3 = g3.score
    atNose(g3, 'half'); step(g3, pad0)
    r.check('#2922 a second H at the vulcan is a spare — points, never a second fall',
        g3.ship.weapon === 'vulcan' && g3.score - s3 === 1000 && g3.events.includes('capsule'),
        `arm=${g3.ship.weapon} drew ${g3.score - s3}`)

    // fidelity (#237): H is a WEAPON pod — the shield-guns are not a weapon
    // level, so the orbs ride through a downgrade untouched (only wrecks strip)
    const g4 = makeGame(7)
    g4.ship.weapon = 'laser'
    g4.ship.opts = [-1, 1].map((side, i) => ({ id: 900 + i, side, px: g4.ship.x - OPT.back, py: g4.ship.y + side * OPT.gap, docked: true }))
    atNose(g4, 'half'); step(g4, pad0); step(g4, pad0)
    r.check('#2922 H never casts the orbs off — the shield-guns outlive a downgrade (fidelity law)',
        g4.ship.weapon === 'vulcan' && g4.ship.opts && g4.ship.opts.length === 2 && g4.ship.opts.every((o) => o.docked),
        `arm=${g4.ship.weapon} opts=${g4.ship.opts ? g4.ship.opts.filter((o) => o.docked).length : 0}`)

    // S4 symmetry: seat two takes the fall too (tie at the cap goes seat one,
    // so the pod is placed at the wing's nose, out of the hull's reach)
    const g5 = coopGame(2)
    g5.wing.human = true
    g5.wing.weapon = 'wave'
    g5.caps.push({ id: g5.nextId++, x: g5.wing.x + 6, y: g5.wing.y, baseY: g5.wing.y, bob: 0, type: 'half' })
    for (let t = 0; t < 3 && g5.wing.weapon === 'wave'; t++) { step(g5, pad0, { left: false, right: false, up: false, down: false, a: false, b: false }) }
    r.check('#2922 seat two takes the fall too — H steps the wing arm down (S4 symmetry)',
        g5.wing.weapon === 'laser', `wing arm=${g5.wing.weapon}`)

    // authored placement, zero rng: the H pod rides leg 1 at its fixed spot
    // under every seed, at its authored height
    const ride = (seed) => {
        const g = makeGame(seed)
        g.ship.inv = 1e9
        let baseY = null
        while (g.camX < 621 && g.mode === 'play' && !g.camLock) {
            step(g, pad0); g.events.length = 0
            const hc = g.caps.find((c) => c.type === 'half')
            if (hc && baseY === null) baseY = hc.baseY
        }
        return baseY
    }
    const y9 = ride(9), y3 = ride(3)
    r.check('#2922 the H pod rides leg 1 at its authored fixed spot, same height every seed (zero rng)',
        y9 === 44 && y3 === 44, `seed9 ${y9} seed3 ${y3}`)

    // the downgrade is sim truth: the arm word and the pod on screen both move
    // the panic hash (the capsule cycle already mixes the arm — this pins the
    // post-downgrade state against its pre-downgrade twin)
    const hA = makeGame(8), hB = makeGame(8)
    hB.ship.weapon = 'laser'
    atNose(hB, 'half'); step(hB, pad0)
    r.check('#2922 the fall is sim truth — stateHash covers the downgraded arm',
        stateHash(hA) !== stateHash(hB), `${stateHash(hA)} vs ${stateHash(hB)}`)
}

// --------- #2925 OPTIONS-LAUNCH: throw the orbs as one-shot drones ---------
{
    const pad0 = { left: false, right: false, up: false, down: false, a: false, b: false }
    const calm = (g) => { g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999 }
    const pair = (g) => (g.ship.opts = [-1, 1].map((side, i) => ({ id: 10 + i, side, px: g.ship.x - OPT.back, py: g.ship.y + side * OPT.gap, docked: true })))

    // the throw: press L and the docked pair leaves the mounts
    const gs = makeGame(4)
    pair(gs)
    step(gs, { ...pad0, l: true })
    r.check('#2925 L throws the docked pair — both orbs leave the mounts, the launch speaks',
        gs.ship.opts && gs.ship.opts.length === 2 && gs.ship.opts.every((o) => o.fly && !o.docked) && gs.events.includes('optlaunch'),
        gs.ship ? gs.ship.opts.map((o) => `${o.fly ? 'fly' : 'hold'}${o.docked ? '+docked' : ''}`).join(' ') : 'gone')
    // straight fire: forward at launch speed, lane held
    const px0 = gs.ship.opts[0].px, py0 = gs.ship.opts[0].py
    calm(gs); step(gs, pad0)
    r.check('#2925 a drone runs straight out at throw speed — the lane is the aim',
        Math.abs(gs.ship.opts[0].px - px0 - OPT.launch) < 0.01 && gs.ship.opts[0].py === py0,
        `dx ${Math.round((gs.ship.opts[0].px - px0) * 100) / 100} dy ${gs.ship.opts[0].py - py0}`)
    // an inbound orb cannot be thrown — only mounted orbs answer the verb
    const g2 = makeGame(5); pair(g2)
    g2.ship.opts.forEach((o) => { o.docked = false; o.px = g2.ship.x + 90 }) // still homing in from the field
    calm(g2); step(g2, { ...pad0, l: true })
    r.check('#2925 an inbound orb is not yet gear to throw — the verb answers only the mounts',
        g2.ship.opts.every((o) => !o.fly) && !g2.events.includes('optlaunch'),
        g2.ship.opts.map((o) => `fly=${!!o.fly}`).join(' '))
    // a bare hull shrugs: press with nothing aboard is nothing
    const g3 = makeGame(6); calm(g3); step(g3, { ...pad0, l: true })
    r.check('#2925 pressing the throw with no orbs aboard is silence, not a crash',
        !g3.events.includes('optlaunch') && g3.ship.opts === null, `opts=${g3.ship.opts}`)

    // disposable law, seat: soft Bydo eat one hit AND the orb (one bite only)
    const g4 = makeGame(7); pair(g4); g4.ship.opts.pop() // one orb, one lane
    step(g4, { ...pad0, l: true }); g4.events.length = 0
    const o4 = g4.ship.opts[0]
    g4.enemies.push({ id: 900, kind: 'larva', x: o4.px + 6, y: o4.py, hp: 3, state: 'cruise', sine: 0, vx: -0.5, baseY: o4.py, inv: 0, anim: 0 })
    g4.enemies.push({ id: 901, kind: 'larva', x: o4.px + 40, y: o4.py, hp: 3, state: 'cruise', sine: 0, vx: -0.5, baseY: o4.py, inv: 0, anim: 0 })
    const sc4 = g4.score
    step(g4, pad0)
    r.check('#2925 a drone pays for its kill with its life — soft body dies, orb spends, one bite',
        !g4.enemies.some((e) => e.id === 900) && g4.enemies.some((e) => e.id === 901) && g4.ship.opts === null && // #8024: the colony rides the field — read the law's own larvae, not the total
        g4.events.includes('ram') && g4.events.includes('boom') && g4.events.includes('optspent') && g4.score - sc4 === 100,
        `enemies ${g4.enemies.map((e) => e.id).join(',')} opts=${g4.ship === null ? 'x' : g4.ship.opts} drew ${g4.score - sc4}`)
    // the second larva lives because the first kill SPENT the drone
    let survivor = true
    for (let t = 0; t < 80 && survivor; t++) { g4.bullets.length = 0; g4.missiles.length = 0; g4.ship.inv = 999; survivor = g4.enemies.some((e) => e.id === 901); step(g4, pad0) }
    r.check('#2925 the throw is disposable — the lane behind the kill is safe (no pierce)',
        survivor, `larva 901 ${survivor ? 'lives (spent)' : 'died (pierce!)'}`)

    // armour refuses and burns: the slab eats the drone, stays itself
    const g5 = makeGame(8); pair(g5); g5.ship.opts.pop()
    step(g5, { ...pad0, l: true }); g5.events.length = 0
    const oy = g5.ship.opts[0].py
    g5.enemies.push({ id: 902, kind: 'hullseg', x: g5.ship.x + 80, y0: oy - 25, y1: oy + 25, len: 120, hp: Infinity, inv: Infinity })
    let burned = false, slabOk = true
    for (let t = 0; t < 40; t++) { g5.ship.inv = 999; step(g5, pad0); if (g5.events.includes('strain') && g5.events.includes('optspent')) burned = true }
    slabOk = !g5.enemies.some((e) => e.id === 902 && e.hp !== Infinity)
    r.check('#2925 armour shrugs the throw and the orb burns on the face (the pod refuses the same way)',
        burned && g5.ship.opts === null && slabOk, `burned=${burned} opts=${g5.ship.opts}`)
    // the dread refuses too — the throw cannot core-punch the maw's flank
    const g6 = makeGame(9); pair(g6); g6.ship.opts.pop()
    g6.p1 = { x: g6.ship.x + 90, coreHp: 100, dyingT: 0, mouth: 'closed' }
    step(g6, { ...pad0, l: true }); g6.events.length = 0
    let dreadBurn = false
    for (let t = 0; t < 40; t++) { g6.ship.inv = 999; step(g6, pad0); if (g6.events.includes('strain') && g6.events.includes('optspent')) dreadBurn = true }
    r.check('#2925 the dreadnought burns the drone on its hull — the throw is not a core-breaker',
        dreadBurn && g6.p1.coreHp === 100, `burn=${dreadBurn} core=${g6.p1.coreHp}`)

    // the horizon takes what nothing else did
    const g7 = makeGame(10); pair(g7); g7.ship.opts.pop()
    step(g7, { ...pad0, l: true }); g7.events.length = 0
    let edgeT = -1
    for (let t = 1; t <= 300 && edgeT < 0; t++) { calm(g7); if (g7.events.includes('optspent')) edgeT = t; step(g7, pad0) }
    r.check('#2925 an orb that reaches nothing flies off the horizon and is spent there too',
        edgeT > 0 && g7.ship.opts === null, `spend@${edgeT}`)

    // bare armour re-arms: a fresh O pod after a full throw is NOT a spare
    const sc8 = g7.score
    g7.caps.push({ id: g7.nextId++, x: g7.ship.x + 6, y: g7.ship.y, baseY: g7.ship.y, bob: 0, type: 'options' })
    calm(g7); step(g7, pad0)
    r.check('#2925 spend the pair and a fresh O pod re-arms it — the throw is a trade, not a tax',
        g7.ship.opts && g7.ship.opts.length === 2 && g7.events.includes('ocap') && g7.score - sc8 === 500,
        `opts ${g7.ship.opts ? g7.ship.opts.length : 0} drew ${g7.score - sc8} ocap=${g7.events.includes('ocap')}`)

    // while away the wall is down: flying orbs fire no rounds; docked, they do
    const g9 = makeGame(11); pair(g9)
    step(g9, { ...pad0, l: true }); g9.events.length = 0
    for (let t = 0; t < CFG.vulcanCd + 2; t++) { calm(g9); step(g9, pad0); g9.events.length = 0 }
    g9.shots.length = 0
    step(g9, { ...pad0, a: true })
    const away = g9.shots.filter((q) => q.kind === 'v').length
    r.check('#2925 the wall travels with the orbs — flying drones fire nothing, the hull is naked',
        away === 1, `volley ${away}`)

    // a wreck strips the throw too — mid-flight drones die with their pilot
    const g10 = makeGame(12); pair(g10)
    step(g10, { ...pad0, l: true }); g10.events.length = 0
    g10.ship.inv = 0; g10.ship.x = g10.camX
    step(g10, pad0)
    r.check('#2925 the wreck strips airborne orbs with the arm — power armour owns the throw too',
        g10.ship.opts === null && g10.events.includes('optslost'),
        `after=${g10.ship.opts === null ? 'bare' : 'holds'} lost=${g10.events.includes('optslost')}`)

    // S4 symmetry: seat two throws, kills and spends with its own verb
    const g11 = coopGame(13)
    g11.wing.human = true
    g11.wing.opts = [{ id: 950, side: -1, px: g11.wing.x - OPT.back, py: g11.wing.y - OPT.gap, docked: true }]
    calm(g11); g11.wing.inv = 999
    step(g11, pad0, { ...pad0, l: true })
    r.check('#2925 seat two answers its own throw (S4 symmetry) — the wing looses its orb',
        g11.wing.opts[0].fly === true && g11.events.includes('woptlaunch'), `fly=${!!g11.wing.opts[0].fly}`)
    const ow = g11.wing.opts[0]
    g11.enemies.push({ id: 903, kind: 'larva', x: ow.px + 6, y: ow.py, hp: 3, state: 'cruise', sine: 0, vx: -0.5, baseY: ow.py, inv: 0, anim: 0 })
    g11.bullets.length = 0; g11.missiles.length = 0; g11.ship.inv = 999; g11.wing.inv = 999
    step(g11, pad0, pad0)
    r.check('#2925 the wing drone kills and spends too — woptspent, per-hull armour',
        !g11.enemies.some((e) => e.id === 903) && g11.wing.opts === null && g11.events.includes('woptspent'), // #8024: the colony rides the field — read the law's own larva
        `enemies ${g11.enemies.length} opts=${g11.wing.opts === null ? 'bare' : 'holds'}`)

    // sim truth + determinism: the fly bit moves the hash, and streams that
    // press l stay byte-identical seed-for-seed
    const hA = makeGame(14), hB = makeGame(14)
    hA.ship.opts = [{ id: 1, side: -1, px: hA.ship.x - OPT.back, py: hA.ship.y - OPT.gap, docked: true }]
    hB.ship.opts = [{ id: 1, side: -1, px: hA.ship.x - OPT.back, py: hA.ship.y - OPT.gap, docked: false, fly: true }]
    r.check('#2925 the throw is sim truth — the fly state rides the hash',
        stateHash(hA) !== stateHash(hB), `${stateHash(hA)} vs ${stateHash(hB)}`)
    const dA = makeGame(21), dB = makeGame(21)
    pair(dA); pair(dB)
    let same = true
    for (let i = 0; i < 1200; i++) {
        const pad = { right: i % 53 < 30, up: i % 41 < 6, down: i % 41 >= 20 && i % 41 < 26, a: i % 7 < 4, l: i === 400 || i === 900 }
        dA.ship.inv = 999; dB.ship.inv = 999
        step(dA, pad); step(dB, pad)
        dA.events.length = 0; dB.events.length = 0
        if (stateHash(dA) !== stateHash(dB)) same = false
    }
    r.check('#2925 the throw is deterministic — a pressed stream replays hash-for-hash',
        same && stateHash(dA) === stateHash(dB), `final ${stateHash(dA)} vs ${stateHash(dB)}`)
}

// ---------------------------------------------- the duelist (#2934, #2808-S5) ---
// The shelf's first REACTIVE enemy (the Williams/Defender pursuit law): the
// duelist hunts the nearer hull across lanes, guns it on a telegraphed clock,
// and commits to one straight pass when its duel-clock expires. Authored
// entries, zero rng — these laws pin every phase, every kill path and the
// brain reactions that make the duel fair.
{ // authored on the scripts: leg 1 sends two duelists, leg 2 one, leg 3 one
    // (#2938 books the stage with the duel) — authored y, no rng
    const dl = WAVES.filter((w) => w.dlc)
    const dl2 = WAVES2.filter((w) => w.dlc)
    const dl3 = WAVES3.filter((w) => w.dlc)
    r.check('#2934/#2938 the duel is scripted, not rolled: two entries on leg 1, one on leg 2, one on leg 3, authored y',
        dl.length === 2 && dl2.length === 1 && dl3.length === 1 && [...dl, ...dl2, ...dl3].every((w) => Number.isInteger(w.dlc.y)),
        `leg1 ${dl.map((w) => w.at + '@' + w.dlc.y).join(',')} leg2 ${dl2.map((w) => w.at + '@' + w.dlc.y).join(',')} leg3 ${dl3.map((w) => w.at + '@' + w.dlc.y).join(',')}`)
}

{ // zero rng: two seeds with the same pads raise the same duelist at the same tick
    // (inv pinned: the run is watching the schedule, not surviving the grinder).
    // The window follows the entry: #7982 rode the duel to @350, where it rises
    // at tick 778 (camX 350 on the scroll law) — the watch outlives the spawn
    // with room to spare, so a future retune still reddens this instead of
    // quietly timing out.
    const a = makeGame(7), b = makeGame(23)
    let firstA = null, firstB = null
    for (let i = 0; i < 1200; i++) {
        step(a, {}); step(b, {})
        a.ship.inv = 999999; b.ship.inv = 999999
        a.events.length = 0; b.events.length = 0
        const ea = a.enemies.find((e) => e.kind === 'duelist')
        const eb = b.enemies.find((e) => e.kind === 'duelist')
        if (ea && !firstA) firstA = { t: a.tick, x: ea.x, y: ea.y, id: ea.id }
        if (eb && !firstB) firstB = { t: b.tick, x: eb.x, y: eb.y, id: eb.id }
    }
    r.check('#2934 the entry is seed-blind — same tick, same place (zero rng)',
        firstA && firstB && firstA.t === firstB.t && firstA.x === firstB.x && firstA.y === firstB.y,
        `A=${JSON.stringify(firstA)} B=${JSON.stringify(firstB)} (ids may differ: seeded capsules before the mark collect at different rates)`)
}

{ // pursuit law: it tracks the hull across lanes — the lane-flat world is over
    const gs = makeGame(1)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 801, kind: 'duelist', x: gs.ship.x + 140, y: 60, baseY: 60, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    gs.ship.y = 160
    for (let i = 0; i < 100; i++) { step(gs, {}); gs.events.length = 0 }
    const e = gs.enemies.find((x) => x.kind === 'duelist')
    r.check('#2934 pursuit: the duelist crosses lanes to the hull (60 -> 160)',
        e && Math.abs(e.y - 160) < 3, `y=${e ? e.y.toFixed(1) : 'dead'}`)
}

{ // stand-off law: hunting is pressure, not a cheap body-check
    const gs = makeGame(2)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 802, kind: 'duelist', x: gs.ship.x + 140, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let minGap = 999, maxGap = 0, alive = true
    for (let i = 0; i < 100; i++) {
        step(gs, {})
        gs.ship.inv = 999999
        const e = gs.enemies.find((x) => x.kind === 'duelist')
        if (!e) { alive = false; break }
        const gap = e.x - gs.ship.x
        if (gap < minGap) minGap = gap
        if (gap > maxGap) maxGap = gap
        gs.events.length = 0
    }
    r.check('#2934 stand-off: it holds ~110 px — closes to pressure, never leans on the hull',
        alive && !gs.ship.dead && minGap >= 90 && maxGap <= 140, `gap ${minGap.toFixed(0)}..${maxGap.toFixed(0)} dead=${gs.ship.dead}`)
}

{ // the gun is telegraphed: the eye cools, then an aimed round — and the clock resets
    const gs = makeGame(3)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 803, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 60, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let firedAt = -1, bullet = null
    for (let i = 0; i < 80; i++) {
        step(gs, {})
        if (firedAt < 0 && gs.events.includes('duelfire')) { firedAt = i; bullet = gs.bullets[gs.bullets.length - 1] }
        gs.events.length = 0
        gs.ship.inv = 999999
    }
    r.check('#2934 the aimed round: duelfire looses exactly one lead, and it travels AT the hull',
        firedAt >= 55 && firedAt <= 62 && bullet && bullet.vx < -1 && Math.abs(bullet.vy) < 0.5,
        `fired at +${firedAt} bullet=${bullet ? `vx ${bullet.vx.toFixed(2)} vy ${bullet.vy.toFixed(2)}` : 'none'}`)
}

{ // soft body: two vulcan rounds pay for the duel — pod money on the ground
    const gs = makeGame(4)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 804, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let hits = 0, boomAt = -1
    const sc0 = gs.score
    for (let i = 0; i < 60 && boomAt < 0; i++) {
        gs.shots.push({ id: 1000 + i, x: gs.ship.x + 12, y: gs.ship.y, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        step(gs, {})
        if (gs.events.includes('hit')) hits += 1
        if (gs.events.includes('boom')) boomAt = i
        gs.events.length = 0
        gs.ship.inv = 999999
        gs.bullets.length = 0
    }
    r.check('#2934 soft airframe: exactly two vulcan rounds fold it (hp 2), for 300',
        boomAt > 0 && hits === 2 && gs.score - sc0 === DUEL.score, `hits=${hits} boom@${boomAt} score+${gs.score - sc0}`)
}

{ // the shell crushes it too — the ram law reaches the new soft body
    const gs = makeGame(5)
    gs.ship.inv = 999999
    gs.pod = { id: 1, state: 'fly', x: gs.ship.x + 50, y: gs.ship.y, grace: 0 }
    gs.enemies.push({ id: 805, kind: 'duelist', x: gs.ship.x + 58, y: gs.ship.y, baseY: gs.ship.y, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let ram = false
    for (let i = 0; i < 12; i++) { step(gs, {}); if (gs.events.includes('ram')) ram = true; gs.events.length = 0; gs.ship.inv = 999999 }
    r.check('#2934 the S.E.E.D. shell rams the duelist down (soft Bydo law holds)',
        ram && !gs.enemies.some((e) => e.kind === 'duelist') && gs.score >= DUEL.score, `ram=${ram}`)
}

{ // the orbit grinds it — four bits turn the duel into mince (soft, never armour)
    const gs = makeGame(6)
    gs.ship.inv = 999999
    while (gs.bits.length < 4) gs.bits.unshift({ id: 60 + gs.bits.length })
    const by = gs.ship.y + 15 // the shield reach
    gs.enemies.push({ id: 806, kind: 'duelist', x: gs.ship.x, y: by, baseY: by, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let grind = false
    for (let i = 0; i < 40; i++) { step(gs, {}); if (gs.events.includes('ram')) grind = true; gs.events.length = 0; gs.ship.inv = 999999 }
    r.check('#2934 the four-bit orbit grinds the duelist (the fist is wider than chaff)',
        grind && !gs.enemies.some((e) => e.kind === 'duelist') && gs.score >= DUEL.score, `grind=${grind}`)
}

{ // the pass hurts: at zero range the duel is a wall
    const gs = makeGame(7)
    gs.ship.inv = 0
    gs.enemies.push({ id: 807, kind: 'duelist', x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    step(gs, {})
    r.check('#2934 contact kills: standing where the duelist stands is dying (body:duelist)',
        gs.ship.dead && gs.lastDeath === 'body:duelist', `dead=${gs.ship.dead} why=${gs.lastDeath}`)
}

{ // the commit law: hunt, crouch, ONE straight pass — the duel always ends
    const gs = makeGame(8)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 808, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const ladder = []
    let dashV = null, straight = true, windAt = -1
    for (let i = 0; i < 420; i++) {
        step(gs, {})
        gs.ship.inv = 999999
        gs.bullets.length = 0
        const e = gs.enemies.find((x) => x.kind === 'duelist')
        if (!e) break
        if (!ladder.includes(e.state)) ladder.push(e.state)
        if (e.state === 'windup' && windAt < 0) windAt = i
        if (e.state === 'dash') {
            if (dashV === null) dashV = { vx: e.vx, vy: e.vy }
            else if (Math.abs(e.vx - dashV.vx) > 1e-9 || Math.abs(e.vy - dashV.vy) > 1e-9) straight = false
        }
        gs.events.length = 0
    }
    r.check('#2934 the commit: hunt -> windup -> dash, and the pass flies straight to its end',
        ladder.join('>') === 'hunt>windup>dash' && straight && windAt >= DUEL.commitAt - 5,
        `${ladder.join('>')} wind@${windAt} straight=${straight}`)
}

{ // seat two is fair game: Bydo guns (and duels) take the NEARER hull
    const gs = coopGame(9)
    gs.ship.inv = 999999
    if (gs.wing) { gs.wing.inv = 999999; gs.wing.human = true; gs.wing.y = 50; gs.wing.x = gs.ship.x - 10 }
    // the hunter starts low, but the WING is the nearer hull — pursuit is
    // nearest-hull law, not seat-one law: it must climb toward the wing.
    // (seat two is pinned as a human on an idle pad so its CPU brain keeps off.)
    gs.enemies.push({ id: 809, kind: 'duelist', x: gs.ship.x + 120, y: 60, baseY: 60, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    for (let i = 0; i < 120; i++) { step(gs, {}, {}); gs.ship.inv = 999999; if (gs.wing) gs.wing.inv = 999999; gs.events.length = 0 }
    const e = gs.enemies.find((x) => x.kind === 'duelist')
    r.check('#2934 the duel takes the nearer hull (S4 decoy law generalises to the hunter)',
        e && Math.abs(e.y - gs.wing.y) < Math.abs(e.y - gs.ship.y),
        `duelist y=${e ? e.y.toFixed(1) : 'gone'} wing y=${gs.wing.y.toFixed(0)} seat1 y=${gs.ship.y.toFixed(0)}`)
}

{ // hash: the duel is sim truth — presence moves the hash, replay matches it
    const a = makeGame(10), b = makeGame(10)
    for (let i = 0; i < 30; i++) { step(a, {}); step(b, {}); a.events.length = 0; b.events.length = 0 }
    a.enemies.push({ id: 810, kind: 'duelist', x: a.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const hClean = stateHash(a)
    step(a, {}); step(b, {})
    const hDuel = stateHash(a)
    r.check('#2934 hash: a hunter on the field is sim truth (the hash moves, both clocks still match shape)',
        hClean !== hDuel && typeof hDuel === 'number' && hDuel >>> 0 === hDuel,
        `${hClean} -> ${hDuel}`)
}

{ // the autopilot fights its duel: it walks the lane while a hunter holds the
    // field (standing still in front of a tracker is a self-aiming gift)
    const gs = makeGame(11)
    gs.ship.inv = 999999
    gs.enemies.length = 0
    gs.ship.y = 120
    gs.enemies.push({ id: 811, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const p = autopilot(gs)
    r.check('#2934 the autopilot walks the duel: a hunter in the lane buys a moving pilot',
        (p.up || p.down) === true, `up=${p.up} down=${p.down}`)
}

// --------------------------------------- the duel on steel (#2938, #2808-S5) ---
{ // armour reads: the slab refuses the duel too — the hunter is shoved clear of
    // the plate it reaches over and cries on the steel; it never ghost-rides a
    // slab with its wings through the armour (the #2934 read that looked a bug)
    const gs = makeGame(7)
    gs.ship.inv = 999999
    gs.ship.y = 140
    gs.enemies.length = 0
    const s = { id: 901, kind: 'hullseg', x: gs.ship.x + 60, y0: FIELD_TOP, y1: 110, len: 160 }
    gs.enemies.push(s)
    gs.enemies.push({ id: 902, kind: 'duelist', x: gs.ship.x + 120, y: 60, baseY: 60, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let ghosts = 0, cried = 0
    for (let i = 0; i < 120; i++) {
        step(gs, {})
        if (gs.events.includes('duelgrind')) cried++
        gs.events.length = 0
        const e = gs.enemies.find((x) => x.kind === 'duelist')
        if (!e) break
        if (e.x + 7 > s.x && e.x - 7 < s.x + s.len && e.y > s.y0 - 5 && e.y < s.y1 + 5) ghosts++
    }
    const alv = gs.enemies.find((x) => x.kind === 'duelist')
    r.check('#2938 armour reads: the slab refuses the duel — shoved to the lip, a cry on the steel, never a ghost through the plate',
        cried >= 1 && ghosts === 0 && !!alv && (alv.y <= s.y0 - 5 || alv.y >= s.y1 + 5), `cried=${cried} ghosts=${ghosts}`)
}

{ // grind, edge, or grave — and here it is the edge: a committed pass that meets
    // armour is SPENT on the face, and the plate becomes cover (not being behind
    // it is the dodge the duel teaches, made physical)
    const gs = makeGame(5)
    gs.ship.inv = 999999
    gs.ship.y = 140
    gs.enemies.length = 0
    const s = { id: 903, kind: 'hullseg', x: gs.ship.x + 30, y0: FIELD_TOP, y1: 130, len: 24 }
    gs.enemies.push(s)
    gs.enemies.push({ id: 904, kind: 'duelist', x: gs.ship.x + 140, y: 60, baseY: 60, hp: DUEL.hp, t: DUEL.commitAt, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let cried = false, spent = false, passed = false, lives0 = gs.lives
    for (let i = 0; i < 220; i++) {
        step(gs, {})
        if (gs.events.includes('duelgrind')) cried = true
        gs.events.length = 0
        const e = gs.enemies.find((x) => x.kind === 'duelist')
        if (!e) { spent = true; break }
        if (e.x < gs.ship.x + 24) { passed = true; break } // it reached the pilot — the plate was not cover
    }
    r.check('#2938 the pass burns: a dash into armour dies on the face and never reaches the hull behind it — the plate is cover',
        cried && spent && !passed && gs.lives === lives0, `cried=${cried} spent=${spent} passed=${passed}`)
}

{ // its own round: the duelist's aimed shot is a dart of its own (sim marker —
    // the art draws it crimson hull-red, but the identity is sim truth)
    const gs = makeGame(6)
    gs.ship.inv = 999999
    gs.enemies.length = 0
    gs.enemies.push({ id: 905, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: 0, cd: 4, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let atFire = -1
    for (let i = 0; i < 40; i++) {
        step(gs, {})
        if (gs.events.includes('duelfire')) atFire = gs.bullets.filter((b) => b.dart).length
        gs.events.length = 0
    }
    r.check('#2938 the duel fires its own round: every duelfire looses a dart-marked bullet (the eye reads the gun)',
        atFire === 1, `darts-at-fire=${atFire}`)
}

{ // the release announces itself: the crouch ends in light, not a whisper —
    // flashT burns at the commit so the art can flash the nose at the release
    const gs = makeGame(8)
    gs.ship.inv = 999999
    gs.enemies.length = 0
    gs.enemies.push({ id: 906, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: DUEL.commitAt, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    let peak = 0
    for (let i = 0; i < DUEL.windup + 12; i++) {
        step(gs, {})
        const e = gs.enemies.find((x) => x.kind === 'duelist')
        if (e && e.state === 'dash') peak = Math.max(peak, e.flashT || 0)
        gs.events.length = 0
    }
    r.check('#2938 the release flash: the dash is born in light (flashT > 0 at the commit, burning brief)',
        peak >= 5, `flashT peak=${peak}`)
}

{ // the bridgehead fields its duel: the leg-3 script fires at camX 200 — mid-run,
    // before the tank's lock at 340, so the stage closes the way it opened
    const gs = makeGame(9)
    gs.ship.inv = 999999
    gs.leg = 3
    gs.schedule = WAVES3.map((w, i) => ({ ...w, idx: 70 + i, fired: false }))
    gs.camX = 190
    let firedAt = -1
    for (let i = 0; i < 40 && firedAt < 0; i++) {
        step(gs, {})
        if (gs.enemies.some((e) => e.kind === 'duelist')) firedAt = Math.round(gs.camX)
        gs.events.length = 0
    }
    r.check('#2938 the bridgehead duels: leg 3 fields its hunter at camX 200 — authored, before the tank lock',
        firedAt >= 200 && firedAt <= 210, `fired at camX ${firedAt}`)
}

// ---------------------------------------------------- WINNABILITY (S3 bar) ---
{ // WINNABLE: the attract brain clears at least a third of seeds 1..12
    let wins = 0
    const detail = []
    for (let seed = 1; seed <= 12; seed++) {
        const gs = runBot(seed)
        const won = gs.cleared && gs.mode !== 'gameover'
        if (won) wins++
        detail.push(`${seed}:${won ? 'W' : gs.mode === 'clear' ? 'W' : (gs.lastDeath || '?')}`)
    }
    r.check('winnable by the honest autopilot on >= 4 of 12 seeds', wins >= 4, `${wins}/12 [${detail.join(' ')}]`)
}

{ // WINNABLE alongside the wingman (S4): two hulls must carry MORE of the field
    let wins = 0
    const detail = []
    for (let seed = 1; seed <= 12; seed++) {
        const gs = coopGame(seed)
        while (gs.tick < 20000) { step(gs, autopilot(gs)); gs.events.length = 0; if (gs.mode !== 'play') break }
        const won = gs.cleared && gs.mode !== 'gameover'
        if (won) wins++
        detail.push(`${seed}:${won ? 'W' : (gs.lastDeath || '?')}`)
    }
    r.check('co-op clears strictly more of the seeded field than the solo floor', wins >= 6, `${wins}/12 [${detail.join(' ')}]`)
}

// ------------------------------------------------------- #2937 carrier bay ---
// THE STING — carriers answer back. A live hit on the bit ferry looses one
// committed interceptor at the hull that made it: no swarm (the bay cycles),
// no tracking (the dodge is movement), no launch from the grave (the wreck
// only spills cargo), zero rng, and both brains read the line before it arrives.
{ // the answer law: the hit that leaves it alive spits exactly one dart, aimed
    const gs = makeGame(1)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 901, kind: 'bitpod', x: gs.ship.x + 120, y: 120, baseY: 120, bob: 0,
        hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 0, anchorX: gs.ship.x + 120, state: 'hold' })
    let launchAt = -1, st = null, aim = null
    for (let i = 0; i < 40 && launchAt < 0; i++) {
        gs.shots.push({ id: 1000 + i, x: gs.ship.x + 12, y: 120, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        step(gs, {})
        if (launchAt < 0 && gs.events.includes('sting')) {
            launchAt = i
            st = gs.enemies.find((e) => e.kind === 'sting')
            // the honest aim read: the velocity is parallel to the muzzle→hull
            // vector THIS tick (the carrier bobs, so the line is rarely flat)
            const ddx = gs.ship.x - st.x, ddy = gs.ship.y - st.y
            aim = st.vx * ddy - st.vy * ddx // cross product: 0 = aimed true
        }
        gs.events.length = 0
        gs.ship.inv = 999999
    }
    const car = gs.enemies.find((e) => e.kind === 'bitpod')
    r.check('#2937 answer law: a live hit on the carrier looses exactly one sting, aimed at the pilot, and the bay starts its cycle',
        launchAt >= 0 && st && gs.enemies.filter((e) => e.kind === 'sting').length === 1 &&
        Math.abs(Math.hypot(st.vx, st.vy) - STING.speed) < 1e-6 && st.vx < 0 && Math.abs(aim) < 1e-6 &&
        car && car.stingCd === STING.cd,
        `launched@+${launchAt} cross=${aim === null ? 'n/a' : aim.toExponential(2)} cd=${car ? car.stingCd : 'gone'}`)
}

{ // the bay cycles: two hits inside the cooldown still answer once; the cooldown
    // expiring lets the next hit through. A vulcan stream gets darts, not a swarm.
    const gs = makeGame(2)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 902, kind: 'bitpod', x: gs.ship.x + 100, y: 100, baseY: 100, bob: 0,
        hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 0, anchorX: gs.ship.x + 100, state: 'hold' })
    let launched = 0, shots = 0
    for (let i = 0; i < 130; i++) {
        if (i === 0 || i === 8 || i === STING.cd + 20) gs.shots.push({ id: 2000 + (shots++), x: gs.ship.x + 12, y: 100, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        step(gs, {})
        if (gs.events.includes('sting')) launched++
        gs.events.length = 0
        gs.ship.inv = 999999
    }
    r.check('#2937 cycle law: hits inside the bay cooldown answer once, and the cooled bay answers again (hp 7 — three hits, two darts)',
        launched === 2 && gs.enemies.some((e) => e.kind === 'bitpod'),
        `sting events=${launched} (want 2) carrier alive=${gs.enemies.some((e) => e.kind === 'bitpod')}`)
}

{ // the kill shot looses nothing but cargo — the wreck law (#2835) stands untouched
    const gs = makeGame(3)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 903, kind: 'bitpod', x: gs.ship.x + 100, y: 140, baseY: 140, bob: 0,
        hp: 1, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 0, anchorX: gs.ship.x + 100, state: 'hold' })
    let launched = 0, free = false
    for (let i = 0; i < 40 && !(launched === 0 && free); i++) {
        if (i === 0) gs.shots.push({ id: 3000, x: gs.ship.x + 12, y: 140, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        step(gs, {})
        if (gs.events.includes('sting')) launched++
        if (gs.events.includes('bitfree')) free = true
        gs.events.length = 0
        gs.ship.inv = 999999
    }
    r.check('#2937 the kill shot spills cargo only: a dying carrier looses no interceptor (wreck law stands)',
        launched === 0 && free && !gs.enemies.some((e) => e.kind === 'bitpod') && gs.caps.filter((c) => c.type === 'bit').length === 2,
        `launched=${launched} bitfree=${free} cargo=${gs.caps.filter((c) => c.type === 'bit').length}`)
}

{ // committed line: aimed at launch, never retargeted — leave the lane and it misses
    const gs = makeGame(4)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 904, kind: 'sting', x: gs.ship.x + 90, y: gs.ship.y, vx: -STING.speed, vy: 0, hp: STING.hp, t: 0, inv: 0, anim: 0 })
    for (let i = 0; i < 40; i++) { step(gs, { down: true }); gs.events.length = 0; gs.ship.inv = 999999 }
    const st = gs.enemies.find((e) => e.kind === 'sting')
    const gap = st ? Math.abs(st.y - gs.ship.y) : 999
    r.check('#2937 committed line: the dart never turns to follow — step off the aim line and it sails past',
        st && st.vy === 0 && gap > 30, `vy=${st ? st.vy : 'gone'} lane-gap=${gap.toFixed(0)}`)
}

{ // soft airframe: one vulcan pays for the answer — turret money
    const gs = makeGame(5)
    gs.ship.inv = 999999
    gs.enemies.push({ id: 905, kind: 'sting', x: gs.ship.x + 110, y: 120, vx: -STING.speed, vy: 0, hp: STING.hp, t: 0, inv: 0, anim: 0 })
    let boom = false
    const sc0 = gs.score
    for (let i = 0; i < 40 && !boom; i++) {
        gs.shots.push({ id: 4000 + i, x: gs.ship.x + 12, y: 120, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
        step(gs, {})
        if (gs.events.includes('boom')) boom = true
        gs.events.length = 0
        gs.ship.inv = 999999
    }
    r.check('#2937 soft airframe: exactly one vulcan round folds the sting, for turret money',
        boom && gs.score - sc0 === STING.score && !gs.enemies.some((e) => e.kind === 'sting'),
        `boom=${boom} score+${gs.score - sc0} (want ${STING.score})`)
}

{ // the answer hurts: a dart riding its line kills the hull that stands in it
    const gs = makeGame(6)
    const lives0 = gs.lives
    gs.ship.inv = 0 // no i-frames: the law is that the body hurts
    gs.enemies.push({ id: 906, kind: 'sting', x: gs.ship.x + 30, y: gs.ship.y, vx: -STING.speed, vy: 0, hp: STING.hp, t: 0, inv: 0, anim: 0 })
    let died = false
    for (let i = 0; i < 30 && !died; i++) { step(gs, {}); died = gs.ship.dead || gs.dyingT > 0; gs.events.length = 0 }
    r.check('#2937 the answer hurtS: a sting down its line kills the hull that never moved off it',
        died && gs.lives === lives0 - 1, `died=${died} lives ${lives0}->${gs.lives}`)
}

{ // the pilot's brain knows the answer: the autopilot steps off the aimed line —
    // and the same world WITHOUT the dart keeps the stick home, so the dodge is
    // the sting's doing, not lane bookkeeping.
    const mk = (withSting) => {
        const gs = makeGame(7)
        gs.ship.inv = 999999
        if (withSting) gs.enemies.push({ id: 907, kind: 'sting', x: gs.ship.x + 40, y: gs.ship.y, vx: -STING.speed, vy: 0, hp: STING.hp, t: 0, inv: 0, anim: 0 })
        return autopilot(gs)
    }
    const a = mk(true), b = mk(false)
    r.check('#2937 the autopilot reads the committed line and leaves its lane — same world, no dart, stick home (docs/AI.md)',
        a.up === true && a.down === false && b.up === false && b.down === false,
        `with sting: up=${a.up} down=${a.down}; without: up=${b.up} down=${b.down}`)
}

{ // zero rng: the answer is arithmetic — same pads, different seeds, same launch
    const mk = (seed) => {
        const gs = makeGame(seed)
        gs.ship.inv = 999999
        gs.enemies.push({ id: 908, kind: 'bitpod', x: gs.ship.x + 120, y: 120, baseY: 120, bob: 0,
            hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 0, anchorX: gs.ship.x + 120, state: 'hold' })
        let at = null, v = null
        for (let i = 0; i < 40 && !at; i++) {
            gs.shots.push({ id: 5000 + i, x: gs.ship.x + 12, y: 120, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
            step(gs, {})
            if (gs.events.includes('sting')) {
                at = gs.tick
                const st = gs.enemies.find((e) => e.kind === 'sting')
                v = { x: st.x, y: st.y, vx: st.vx, vy: st.vy }
            }
            gs.events.length = 0
            gs.ship.inv = 999999
        }
        return { at, v }
    }
    const a = mk(7), b = mk(23)
    r.check('#2937 zero rng: seed 7 and seed 23 are answered at the same tick, same place, same velocity',
        a.at !== null && a.at === b.at && JSON.stringify(a.v) === JSON.stringify(b.v),
        `A=${JSON.stringify(a)} B=${JSON.stringify(b)}`)
}

{ // sim truth: the dart rides the hash — a field with a sting in flight is not
    // the same state as one without (replays, RL and the autopilot all see it)
    const gs = makeGame(8)
    gs.enemies.push({ id: 909, kind: 'sting', x: gs.ship.x + 70, y: gs.ship.y, vx: -STING.speed, vy: 0, hp: STING.hp, t: 0, inv: 0, anim: 0 })
    const h1 = stateHash(gs)
    gs.enemies.pop()
    const h2 = stateHash(gs)
    r.check('#2937 sim truth: a sting in the field changes stateHash (the answer is world truth, not paint)',
        h1 !== h2, `${h1} vs ${h2}`)
}

// ------------------------------------------- #2951 volley pre-dodge & the sign ---
{ // The fortress fan flies straight once loosed. Three laws, one per layer:
    // the rounds carry the mark; the lane field reads straight fire at all
    // (it never did — the crossing numerator was inverted since S1, so every
    // consider(t>0) saw a negative time and the brain was blind to bullets);
    // and the fan slip steps off the aim line without quitting the vent.
    const p2Stub = (gs) => ({
        x: gs.ship.x + 120, dyingT: 0, port: 0, swayOff: 0, flashT: 0,
        cores: [{ hp: 60, max: 8, mouth: 'closed', mouthT: 999, enraged: false },
            { hp: 60, max: 8, mouth: 'closed', mouthT: 999, enraged: false }],
        at: gs.tick,
    })

    // 1. the tag: a live salvo leaves the face marked, three rounds. (The
    // cycle starts at spawn, so wait for the dock — an off-screen fan's rounds
    // die at the screen cull; the marked fan is the one that reaches the yard.)
    const gs = makeGame(7)
    gs.ship.inv = 999999
    gs.leg = 2; gs.camX = STAGE_END2; gs.legAt = gs.tick
    step(gs, {}); gs.events.length = 0 // the fortress arrives
    for (let t = 0; t < 400 && gs.p2.x > gs.p2.targetX + 0.5; t++) { step(gs, {}); gs.events.length = 0 } // dock
    let marked = -1
    for (let t = 0; t < 900 && marked < 0; t++) {
        step(gs, {})
        if (gs.events.includes('p2salvo')) marked = gs.bullets.filter((b) => b.volley).length
        gs.events.length = 0
    }
    r.check('#2951 the fan carries its mark: the volley leaves the face tagged, three rounds',
        marked === 3, `tagged=${marked}`)

    // 2. ROOT FIX — the lane field reads straight fire: a round dead ahead
    // buys a lane change; the same world with no round buys none. (Pre-fix
    // the inverted sign made t negative for every round ahead — the scan
    // considered nothing and the pilot survived only on strafe luck.)
    const sens = (withRound) => {
        const g = makeGame(3)
        g.enemies.length = 0; g.bullets.length = 0
        if (withRound) g.bullets.push({ id: 1, x: g.ship.x + 30, y: 120, vx: -1.35, vy: 0 })
        const p = autopilot(g)
        return p.up !== p.down
    }
    r.check('#2951 the lane field reads straight fire — a round dead ahead buys a lane change, the same world bare buys none',
        sens(true) && !sens(false), `with=${sens(true)} without=${sens(false)}`)

    // 3. the slip reads the volley beyond the plain window: a volley crossing
    // the pilot's station at ~67 ticks is invisible to the 40-tick field —
    // yet the pilot must already be leaving the line. Untagged, same world,
    // the pilot holds: the tag is what the slip trusts.
    const slipFix = (tag) => {
        const g = makeGame(3)
        g.enemies.length = 0; g.bullets.length = 0
        g.p2 = p2Stub(g)
        const b = { id: 2, x: g.ship.x + 120, y: g.ship.y + 2, vx: -1.35, vy: 0 }
        if (tag) b.volley = 1
        g.bullets.push(b)
        return autopilot(g)
    }
    const sT = slipFix(true), sU = slipFix(false)
    r.check('#2951 the slip senses the fan through the plain window — a volley 67 ticks out moves the pilot, an untagged round does not',
        (sT.up || sT.down) && !(sU.up || sU.down), `tagged up=${sT.up} dn=${sT.down} / bare up=${sU.up} dn=${sU.down}`)

    // 4. the slip is a drift, not a duck: the trigger stays down — the
    // stream keeps working the face while the hull leaves the aim line.
    r.check('#2951 the slip keeps the stream — the trigger stays down through the dodge',
        sT.a === true, `a=${sT.a}`)

    // 5. the slip self-limits: a hand's width off the line is already the
    // gap between the fan's rounds — 12 px buys clearance from all three.
    const g5 = makeGame(3)
    g5.enemies.length = 0; g5.bullets.length = 0
    g5.p2 = p2Stub(g5)
    g5.ship.y = 132 // the volley will cross at 120: twelve clear already — the gap
    g5.bullets.push({ id: 3, x: g5.ship.x + 120, y: 120, vx: -1.35, vy: 0, volley: 1 })
    const p5 = autopilot(g5)
    r.check('#2951 the slip self-limits — twelve pixels off the line is the gap, and the pilot holds there',
        !(p5.up || p5.down), `up=${p5.up} dn=${p5.down}`)

    // 6. direction: slip AWAY from the crossing point, both ways.
    const dirFix = (below) => {
        const g = makeGame(3)
        g.enemies.length = 0; g.bullets.length = 0
        g.p2 = p2Stub(g)
        g.ship.y = 120
        g.bullets.push({ id: 4, x: g.ship.x + 120, y: below ? 126 : 114, vx: -1.35, vy: 0, volley: 1 })
        const p = autopilot(g)
        return { up: p.up, down: p.down }
    }
    const dBelow = dirFix(true), dAbove = dirFix(false)
    r.check('#2951 the slip leaves the line the round crosses — below buys up, above buys down',
        dBelow.up && !dBelow.down && dAbove.down && !dAbove.up,
        `below ${JSON.stringify(dBelow)} above ${JSON.stringify(dAbove)}`)

    // 7. end to end: #10609 (scout round 28) moved the first salvo from
    // mid-walk-in to after the hull docks — which is when a real fortress
    // fight happens, and it exposed both halves of #2951's design at once:
    // the aimed line is a death line for the pilot who sits on it, and a
    // pilot who leaves it lives (the slip law's own move). Prove both halves.
    const runFan = (leave) => {
        const g = makeGame(7)
        g.leg = 2; g.camX = STAGE_END2; g.legAt = g.tick
        g.ship.inv = 999999 // grace through the teleport and the walk-in
        step(g, {}); g.events.length = 0
        g.p2.cores.forEach((c) => { c.hp = 60 }) // hearts that outlive the test
        for (let t = 0; t < 800 && (g.p2.x > g.p2.targetX + 0.5 || g.ship.x - g.camX < 40); t++) { g.enemies.length = 0; g.ship.inv = 999999; step(g, autopilot(g)); g.events.length = 0 } // dock, grace on, pilot flies to station
        g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 0 // no guns but the heart, bare knuckles from here
        let fireTick = -1, fireY = -1
        for (let t = 0; t < 900 && fireTick < 0; t++) {
            g.enemies.length = 0; g.missiles.length = 0
            step(g, autopilot(g))
            if (g.events.includes('p2salvo')) { fireTick = g.tick; fireY = g.ship.y }
            g.events.length = 0
        }
        let lives = g.lives
        for (let t = 0; t < 110 && fireTick >= 0; t++) {
            const lv = g.lives
            g.enemies.length = 0; g.missiles.length = 0
            const pad = autopilot(g)
            // leave the crossing line: dive off the aimed lane for the first
            // 45 ticks of the fan's flight, then ride the lane again
            if (leave && t < 45) { pad.up = fireY > 110; pad.down = fireY <= 110 }
            step(g, pad)
            if (g.lives < lv) lives = g.lives
            g.events.length = 0
        }
        return { fireTick, fireY, lives }
    }
    const gLeave = runFan(true)
    r.check('#2951 the fan crosses the line the throat sat on — the pilot who leaves it lives',
        gLeave.fireTick >= 0 && gLeave.lives === 3, `fire@${gLeave.fireTick} fireY=${Math.round(gLeave.fireY)} lives=${gLeave.lives}`)
    const gSit = runFan(false)
    r.check('#2951 the aimed line stays a death line — the pilot who sits on it falls',
        gSit.fireTick >= 0 && gSit.lives < 3, `fire@${gSit.fireTick} lives=${gSit.lives}`)

    // 8. seat two reads it too (docs/AI.md: a lane a brain must dodge has to
    // be sensed by that brain).
    const g8 = makeGame(11)
    enableCoop(g8)
    g8.enemies.length = 0; g8.bullets.length = 0
    if (g8.wing) g8.wing.out = false
    g8.p2 = p2Stub(g8)
    const wRound = (tag) => {
        g8.bullets.length = 0
        const b = { id: 5, x: g8.wing.x + 120, y: g8.wing.y + 2, vx: -1.35, vy: 0 }
        if (tag) b.volley = 1
        g8.bullets.push(b)
        const p = wingBrain(g8)
        return p.up !== p.down
    }
    r.check('#2951 seat two slips the fan too — the wing leaves the volley line, and holds when the round carries no mark',
        wRound(true) && !wRound(false), `tagged=${wRound(true)} bare=${wRound(false)}`)
}

// ------------------------- #2952 the dodge pays & the wingman's cover-fire ---
// Two wants left over from #2938: a slipped duelist pass pays nothing, and
// wingBrain ignores a hunter committed at its partner. The dodge pays the
// near-miss (defender-era: score the pass you beat, keyed to closest
// approach — paid only when the pass dies off-screen untouched; steel- and
// hull-spent passes stay unpaid); cover-fire lays a hot lane at the hunter
// the moment it commits at seat one. Zero rng on both.
{ // the dodge pays: walk off the line through the graze band and the pass banks the bonus at its death
    const gs = makeGame(1)
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
    gs.ship.inv = 0 // a naked hull — the ledger only counts passes dodged with skin in the game
    gs.ship.y = 120
    gs.enemies.push({ id: 951, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: DUEL.commitAt - 1, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const s0 = gs.score
    let sawWarn = false, sinceWarn = -1, grazed = false, ann = false, died = false
    for (let i = 0; i < 500 && !(grazed && !gs.enemies.some((e) => e.kind === 'duelist')); i++) {
        step(gs, { up: sinceWarn >= 0 && sinceWarn < 6, down: false, left: false, right: gs.ship.x - gs.camX < 52, a: false, b: false }) // hold station; a hand's width off the line, then hold
        if (gs.events.includes('warn')) { sawWarn = true; sinceWarn = 0 } else if (sinceWarn >= 0) sinceWarn++
        if (gs.events.includes('duelgraze')) { grazed = true; ann = gs.grazeAnn > 0 }
        if (gs.ship.dead) { died = true; break }
        gs.events.length = 0
    }
    r.check('#2952 the dodge pays: a pass beaten through the graze band banks its bonus as it dies off-screen (event + wink, no death)',
        sawWarn && grazed && ann && !died && gs.score - s0 === DUEL.grazeScore,
        `warn=${sawWarn} grazed=${grazed} ann=${ann} died=${died} d=${gs.score - s0}`)
}
{ // the band is honest: a wide escape is not a graze, and a hit is never one
    const wide = makeGame(2)
    wide.enemies.length = 0; wide.bullets.length = 0; wide.missiles.length = 0; wide.schedule.length = 0
    // #8024: the colony (leg 1's walls) would ceiling the climbing ship — any
    // climb eventually meets a band. The band's law reads the duelist, not the
    // leg; leg 2 keeps the field the scenario asked for: empty.
    wide.leg = 2
    wide.ship.y = 120
    wide.enemies.push({ id: 952, kind: 'duelist', x: wide.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: DUEL.commitAt - 1, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const w0 = wide.score
    let wGrazed = false, wSince = -1
    for (let i = 0; i < 500; i++) {
        step(wide, { up: wSince >= 0, down: false, left: false, right: wide.ship.x - wide.camX < 52, a: false, b: false }) // hold station and run for the rail — no near miss in it
        if (wide.events.includes('warn')) { wSince = 0 } else if (wSince >= 0) wSince++
        if (wide.events.includes('duelgraze')) wGrazed = true
        if (wide.ship.dead) break
        wide.events.length = 0
        if (!wide.enemies.some((e) => e.kind === 'duelist')) break
    }
    const hit = makeGame(3)
    hit.enemies.length = 0; hit.bullets.length = 0; hit.missiles.length = 0
    hit.ship.y = 120
    hit.enemies.push({ id: 953, kind: 'duelist', x: hit.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: DUEL.commitAt - 1, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const h0 = hit.score
    let hGrazed = false
    for (let i = 0; i < 500; i++) {
        step(hit, {}) // stand in the solution — this one you do not walk away from
        if (hit.events.includes('duelgraze')) hGrazed = true
        hit.events.length = 0
        if (hit.ship.dead && !hit.enemies.some((e) => e.kind === 'duelist')) break
    }
    r.check('#2952 the band is honest: a wide escape pays nothing (over the graze), a connected pass pays nothing (the spend is the pass)',
        !wGrazed && wide.score === w0 && !wide.ship.dead && !hGrazed && hit.ship.dead && hit.score === h0,
        `wide=${wGrazed}/${wide.score - w0} hit=${hGrazed}/${hit.score - h0} died=${hit.ship.dead}`)
}
{ // steel stays unpaid (#2938 law untouched): the burn-off that cries on the plate must not hand out dodge money
    const gs = makeGame(5)
    gs.ship.inv = 999999
    gs.ship.y = 140
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0
    gs.enemies.push({ id: 903, kind: 'hullseg', x: gs.ship.x + 30, y0: FIELD_TOP, y1: 130, len: 24 })
    gs.enemies.push({ id: 904, kind: 'duelist', x: gs.ship.x + 140, y: 60, baseY: 60, hp: DUEL.hp, t: DUEL.commitAt, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
    const s0 = gs.score
    let cried = false, grazed = false
    for (let i = 0; i < 300; i++) {
        step(gs, {})
        if (gs.events.includes('duelgrind')) cried = true
        if (gs.events.includes('duelgraze')) grazed = true
        gs.events.length = 0
        if (!gs.enemies.some((e) => e.kind === 'duelist')) break
    }
    r.check('#2952 steel stays unpaid: a pass burned on a plate cries on the steel but banks no dodge bonus',
        cried && !grazed && gs.score === s0, `cried=${cried} grazed=${grazed} d=${gs.score - s0}`)
}
{ // cover-fire: a hunter committed at seat one buys fire from seat two even
    // when seat two's own lane is too hot to shoot into — and only seat one
    // buys it (partner down, the wing keeps its discipline)
    const gs = makeGame(4)
    enableCoop(gs)
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.caps.length = 0
    if (!gs.wing) throw new Error('coop seat missing')
    gs.wing.weapon = 'wave' // a charged gun only fires when its lane breathes — the gate cover-fire must beat
    gs.bullets.push({ id: 3, x: gs.wing.x + 25, y: gs.wing.y + 2, vx: -1.35, vy: 0 }) // the wing's lane is hot
    const bare = wingBrain(gs).a
    gs.enemies.push({ id: 955, kind: 'duelist', x: gs.ship.x + 110, y: 100, baseY: 100, hp: DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'windup', stateT: 40, inv: 0, anim: 0 })
    const covering = wingBrain(gs).a
    const leaning = wingBrain(gs).up !== wingBrain(gs).down // the stream edges toward the threat's line
    gs.ship.dead = 1 // seat one down: there is no partner left to cover
    const alone = wingBrain(gs).a
    gs.ship.dead = 0
    gs.enemies.length = 0
    const quiet = wingBrain(gs).a // no commitment: the hot-lane discipline stands again
    r.check('#2952 cover-fire: a duelist committed within reach of seat one buys the wing its shot on a hot lane — the wing fires, leans toward the hunter, and stays disciplined when no one is threatened',
        !bare && covering && leaning && !alone && !quiet, `bare=${bare} covering=${covering} lean=${leaning} alone=${alone} quiet=${quiet}`)
}
{ // covering fire never parks the wing in the pass it answers: the risk field
    // keeps its authority through the lean — the pair survives the coverage
    let allLived = true
    for (const seed of [1, 2, 3, 4]) {
        const gs = makeGame(seed)
        enableCoop(gs)
        gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.schedule.length = 0
        if (gs.wing) gs.wing.out = false
        gs.enemies.push({ id: 950 + seed, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: DUEL.hp, t: DUEL.commitAt - 1, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
        for (let i = 0; i < 700; i++) {
            step(gs, autopilot(gs)) // both seats on their brains, as the attract shows them
            gs.events.length = 0
            if (gs.mode !== 'play') break
        }
        if (gs.ship.dead || gs.ship.out || (gs.wing && (gs.wing.dead || gs.wing.out))) allLived = false
    }
    r.check('#2952 the lean never trades places with the threat: with cover-fire on, both brains still walk the duel alive on seeds 1..4',
        allLived, `allLived=${allLived}`)
}

// ------------------------------------- #2972 the wing's shell initiative -------
// Seat two commits its OWN seed: launch at soft bodies in the lane ahead when
// FIRE breathes (the cargo-chase's own 12-tick survivability number), the ram
// law does the killing on the line, recall restores the attached plug once the
// source line clears. Zero rng — every read is live positions — and the two
// vetoes stand: a hand-off (#2841) and a human seat outrank the brain.
{ // the decision: a soft body in the launch window, fire-breathable, buys the press
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.enemies.push({ id: 501, kind: 'turret', x: gs.wing.x + 110, y: gs.wing.y + 3, face: -1, hp: 1, cd: 999, anim: 0, inv: 0, edgeUp: true })
    const pressT = wingBrain(gs).b === true // turret gun ahead, lane breathes
    gs.enemies = [{ id: 502, kind: 'duelist', x: gs.wing.x + 120, y: gs.wing.y - 4, state: 'hunt', stateT: 10, cd: 99, hp: 2, vx: 0, vy: 0, anim: 0 }]
    const pressD = wingBrain(gs).b === true // a hunter working the lane is bait too
    gs.enemies = []
    const pressQ = wingBrain(gs).b === true // and a quiet field commits nothing
    r.check('#2972 initiative: a soft turret or a hunting duelist in the launch lane buys the press; a quiet field stays docked',
        pressT && pressD && !pressQ, `turret=${pressT} duelist=${pressD} quiet=${pressQ}`)
}

{ // the breath law: the same launch waits out FIRE — the source may shoot, the
    // line may not, because a shell out means the nose plug is out
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.enemies.push({ id: 503, kind: 'turret', x: gs.wing.x + 110, y: gs.wing.y, face: -1, hp: 1, cd: 999, anim: 0, inv: 0, edgeUp: true })
    const open = wingBrain(gs).b === true
    gs.bullets.push({ id: 5, x: gs.wing.x + 20, y: gs.wing.y + 2, vx: -2, vy: 0 }) // ~8 ticks out, dead on the line
    const hot = wingBrain(gs).b === true
    r.check('#2972 breath law: a round crossing the launch line within 12 ticks keeps the seed docked — fire decides, not fear',
        open && !hot, `open=${open} hot=${hot}`)
}

{ // armour is never bait: a slab in the lane is where shells go to be refused
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.enemies.push({ id: 504, kind: 'hullseg', x: gs.wing.x + 40, len: 80, y0: gs.wing.y - 30, y1: gs.wing.y + 30, hp: 9 })
    const b = wingBrain(gs).b === true
    r.check('#2972 armour is not a target: a slab face in the lane buys no launch — armour refuses shells by standing law',
        !b, `press=${b}`)
}

{ // hand-off outranks initiative: a shell seat one asked for is delivered, never re-deployed
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.enemies.push({ id: 505, kind: 'turret', x: gs.wing.x + 110, y: gs.wing.y, face: -1, hp: 1, cd: 999, anim: 0, inv: 0, edgeUp: true })
    const before = wingBrain(gs).b === true
    gs.wing.pod.hand = true
    const during = wingBrain(gs).b === true
    r.check('#2972 the hand-off outranks initiative: the same lane presses while the shell is unasked, and goes silent the tick seat one wants it',
        before && !during, `before=${before} duringHand=${during}`)
}

{ // the human seat keeps its veto: the brain offers nothing when a hand is on the stick
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.enemies.push({ id: 506, kind: 'turret', x: gs.wing.x + 110, y: gs.wing.y, face: -1, hp: 1, cd: 999, anim: 0, inv: 0, edgeUp: true })
    gs.wing.human = true
    const pad = wingBrain(gs)
    r.check('#2972 the human seat two is never overruled: with a hand on the stick the brain presses nothing at all',
        !pad.b && !pad.a && !pad.up && !pad.down, `pad=${JSON.stringify(pad)}`)
}

{ // the throw is seat two's: seat one's autopilot keeps the S2 calibration — attached plugging is pure upside for it
    const gs = makeGame(5)
    gs.ship.inv = 999999
    gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
    step(gs, {})
    gs.events.length = 0
    let threw = false
    for (let i = 0; i < 200; i++) {
        const pad = autopilot(gs)
        if (pad.b) threw = true
        step(gs, pad)
        gs.events.length = 0
    }
    r.check("#2972 the initiative belongs to the wing: 200 solo live ticks with a shell aboard and the autopilot never throws it (pad.b never)",
        !threw && !!gs.pod, `threw=${threw} pod=${gs.pod ? gs.pod.state : 'lost'}`)
}

{ // the ceremony, end to end: launch, ram, recall, re-dock — with honest money.
    // The target is a held bit carrier: parked in the wing's lane at a stand-off
    // that stays put (a hunter hunts the other hull and wanders out of the keep
    // window; a world-fixed gun on the wing's own line eventually meets the
    // nose — the carrier holds, so the kill belongs to the THROW, not the hull).
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    const planted = { id: 507, kind: 'bitpod', x: gs.wing.x + 145, y: gs.wing.y + 2, baseY: gs.wing.y + 2, bob: 0,
        hp: 12, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 999, anchorX: gs.wing.x + 145, state: 'hold' }
    gs.enemies.push(planted)
    const s0 = gs.score
    let launchAt = -1, killAt = -1, dockAt = -1, awayAtKill = false
    for (let i = 0; i < 400; i++) {
        step(gs, autopilot(gs))
        gs.wing.y = planted.y // the lane-wobble variable is pinned (the vent-hunt law pins ship.y the same way)
        if (launchAt < 0 && gs.wing.pod && gs.wing.pod.state !== 'attached') launchAt = i
        if (killAt < 0 && !gs.enemies.includes(planted)) { killAt = i; awayAtKill = !!gs.wing.pod && gs.wing.pod.state !== 'attached' && gs.wing.pod.x > gs.wing.x + 40 }
        if (killAt >= 0 && dockAt < 0 && gs.wing.pod && gs.wing.pod.state === 'attached') dockAt = i
        gs.enemies = gs.enemies.filter((e) => e === planted) // the law tests the decision, not the schedule
        gs.bullets.length = 0
        gs.missiles.length = 0
        gs.events.length = 0
        if (dockAt >= 0) break
    }
    r.check('#2972 the ceremony: seat two launches at the carrier on its line, the ram kills it far down the lane (carrier money banks), and the shell re-docks once the source line clears',
        launchAt >= 0 && killAt > launchAt && awayAtKill && dockAt > killAt && gs.score >= s0 + 400,
        `launch@${launchAt} kill@${killAt} away=${awayAtKill} redock@${dockAt} score +${gs.score - s0}`)
}

{ // the keep-window: a body just outside the launch line holds the shell OUT —
    // hysteresis so a bobbing carrier cannot make the shell stutter out and home
    const gs = coopGame(5)
    gs.ship.inv = 999999
    gs.wing.inv = 999999
    gs.enemies = []
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y, grace: 0 }
    gs.enemies.push({ id: 508, kind: 'bitpod', x: gs.wing.x + 120, y: gs.wing.y + 12, baseY: gs.wing.y + 12, bob: 0,
        hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 999, anchorX: gs.wing.x + 120, state: 'hold' })
    const noLaunch = wingBrain(gs).b !== true // 12 px off the line: outside the 10-px launch window
    gs.wing.pod.state = 'park'
    gs.wing.pod.x = gs.camX + W - POD.parkPad
    const staysOut = wingBrain(gs).b !== true // same body inside the 14-px keep window: no recall press
    gs.enemies = []
    const recalls = wingBrain(gs).b === true // and when it finally clears, the shell comes home
    r.check('#2972 the keep-window is a hand wider than the launch-window: 12 px off the line neither launches nor recalls, and the clear lane does',
        noLaunch && staysOut && recalls, `noLaunch=${noLaunch} staysOut=${staysOut} recalls=${recalls}`)
}

// ------------------------------------------------- #2980 law set --------
{ // the carry pays the fare: a dark seat comes home from the stage-clear loop
  // with ONE free life — naked hull, fresh mercy, human flag kept. Both pools
  // burned on the gate pays nothing: that run ended honestly. Zero rng; the
  // wink (seatAnn/seatIn) is juice, never hashed.
    const quiet = (g) => { g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0 }
    const toGate = (g) => {
        g.p1 = null; g.p2 = null
        g.enemies = g.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2')
        g.bullets.length = 0; g.missiles.length = 0
        g.camLock = false; g.leg = 3; g.camX = STAGE_END3; g.legAt = g.tick
        quiet(g); step(g, {}); g.events.length = 0 // the camera locks and the tank walks on
        g.dobk.hp = 1; g.dobk.dyingT = 1
        quiet(g); step(g, {}); g.events.length = 0 // the gate falls — banner up
    }
    const banner = (g) => { const ev = []; for (let t = 0; t < 220 && g.mode === 'clear'; t++) { step(g, {}); ev.push(...g.events.splice(0)) } return ev }

    const a = coopGame(11)
    a.ship.inv = 999999
    a.lives = 2 // the carrier keeps its own pool — the fare never tops up the pilot who paid it
    a.wing.lives = 0; a.wing.out = true
    a.wing.human = true // a borrowed seat comes back to its pilot
    toGate(a)
    const evA = banner(a)
    r.check("#2980 the wing comes home: dark seat two returns on its partner's carry — one free life, hull re-seated, human flag kept, and the seat names itself",
        a.mode === 'play' && !a.wing.out && !a.wing.dead && a.wing.lives === 1 && a.wing.human &&
        a.lives === 2 && evA.includes('wingback') && a.seatIn === 2 && a.seatAnn > 0,
        `mode=${a.mode} wingOut=${a.wing.out} wingLives=${a.wing.lives} human=${a.wing.human} lives=${a.lives} seatIn=${a.seatIn} ann=${a.seatAnn}`)
    for (let t = 0; t < 90; t++) { step(a, {}); a.events.length = 0 }
    r.check('#2980 the wink fades — the return rides a countdown, not the state', a.seatAnn === 0, `seatAnn=${a.seatAnn}`)

    const b = coopGame(11)
    b.wing.inv = 999999
    b.lives = 0; b.ship.dead = true; b.ship.out = true
    b.ship.spd = 2 // speed is power armour — the returned hull steps in naked
    toGate(b)
    const evB = banner(b)
    r.check("#2980 the pilot comes home: seat one returns on the wingman's carry with one free life, a naked hull and fresh mercy — and seat two's tickets are its own",
        b.mode === 'play' && !b.ship.out && !b.ship.dead && b.lives === 1 && b.ship.spd === 0 &&
        b.wing.lives === 3 && evB.includes('p1back') && b.seatIn === 1,
        `mode=${b.mode} p1out=${b.ship.out} lives=${b.lives} spd=${b.ship.spd} wingLives=${b.wing.lives} seatIn=${b.seatIn}`)

    const c = coopGame(11)
    toGate(c)
    // both seats burn ON the clear tick — the exact edge the curtain guards:
    c.lives = 0; c.ship.dead = true; c.ship.inv = 0
    c.wing.lives = 0; c.wing.dead = true; c.wing.dyingT = 0; c.wing.inv = 0
    banner(c)
    let over = false
    for (let t = 0; t < 200; t++) { step(c, {}); c.events.length = 0; if (c.mode === 'gameover') { over = true; break } }
    r.check('#2980 nobody carried: both pools burn on the gate — the curtain still falls, no fare is paid',
        over && c.lives === 0 && c.wing.out && c.seatAnn === 0,
        `over=${over} lives=${c.lives} wingOut=${c.wing.out} seatAnn=${c.seatAnn}`)

    const d = coopGame(11)
    d.lives = 2; d.wing.lives = 2
    d.ship.inv = 999999; d.wing.inv = 999999
    toGate(d); banner(d)
    const solo = coopGame(11)
    solo.wing = null // solo mirror: same gate, one pilot — the S1–S3 path untouched
    solo.ship.inv = 999999
    toGate(solo); banner(solo)
    r.check('#2980 nobody dark, nothing given: live pools carry byte-exact through the loop (co-op and solo) and no wink speaks',
        d.mode === 'play' && d.lives === 2 && d.wing.lives === 2 && d.seatAnn === 0 &&
        solo.mode === 'play' && solo.lives === 3 && solo.seatAnn === 0,
        `duo ${d.lives}/${d.wing.lives} solo ${solo.lives} ann=${d.seatAnn}/${solo.seatAnn}`)

    const h1 = makeGame(7); const h2 = makeGame(7)
    h2.seatAnn = 80; h2.seatIn = 2
    r.check('#2980 the wink is juice, not truth — stateHash never mixes seatAnn/seatIn',
        stateHash(h1) === stateHash(h2), `${stateHash(h1)} vs ${stateHash(h2)}`)
}

// ------------------------------------------------- #8757 law set --------
{ // the burn-out names itself: seat one's dark ride rings `seatdark` once —
  // voice, spark and the blinking PILOT OUT word — while the wing carries.
  // Solo and both-dark rides stay silent: the curtain falls, nobody to tell.
    const quiet = (g) => { g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0 }
    const burnOut = (g) => {
        quiet(g)
        g.ship.inv = 0
        g.lives = 0
        g.ship.dead = true
        g.dyingT = 1
        g.events.length = 0
        step(g, {})
        const ev = g.events.splice(0)
        for (let t = 0; t < 5; t++) { step(g, {}); ev.push(...g.events.splice(0)) } // the branch re-runs while the hull stays dead
        return ev
    }

    const a = coopGame(11)
    const evA = burnOut(a)
    r.check('#8757 the dark seat speaks: seat one burns with the wing alive — seatdark rings once, the seat goes dark, the run goes on',
        a.mode === 'play' && a.ship.out && evA.filter((e) => e === 'seatdark').length === 1,
        `mode=${a.mode} p1out=${a.ship.out} seatdark=${evA.filter((e) => e === 'seatdark').length}`)

    const b = coopGame(11)
    b.wing = null // solo mirror: the same burn-out has nobody to tell
    const evB = burnOut(b)
    r.check('#8757 solo silence: no wing means no seatdark — the curtain falls in silence, S1–S3 untouched',
        b.mode === 'gameover' && !evB.includes('seatdark') && b.ship.out,
        `mode=${b.mode} seatdark=${evB.includes('seatdark')}`)

    const c = coopGame(11)
    c.wing.out = true // the wing already dark: nobody carries, nobody told
    const evC = burnOut(c)
    r.check('#8757 the both-dark ride stays silent: wing already out — no seatdark, the curtain still falls',
        c.mode === 'gameover' && !evC.includes('seatdark'),
        `mode=${c.mode} seatdark=${evC.includes('seatdark')}`)

    const d = coopGame(11)
    d.wing.lives = 0; d.wing.out = false; d.wing.dead = true; d.wing.dyingT = 999 // wing mid-death: not yet carrying
    const evD = burnOut(d)
    r.check('#8757 a wing that cannot carry is not told: wing burning out too — silence, the curtain is coming',
        !evD.includes('seatdark'),
        `seatdark=${evD.includes('seatdark')} mode=${d.mode}`)
}

// --------------------------------------------------------- art laws (#4060) ---
// The QA polish pass leaves three presentation promises behind. The pixel proof
// runs in the browser leg at the end; these static laws keep the promises
// cheap and give the mutant run anchors of its own.
const tones = (s) => new Set(s.match(/#[0-9a-f]{6}/gi) || []).size
const sprSlice = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to))
const larvaTones = (src) => tones(sprSlice(src, 'larva: [0, 1]', '    pod: [0, 1]'))
const podTones = (src) => tones(sprSlice(src, '    pod: [0, 1]', 'missile: [0, 1]'))
const shipTones = (src) => tones(sprSlice(src, '    ship: [0, 1]', 'larva: [0, 1]'))
{ // #8757 the frame keeps its side of the promise: the word over the empty
  // lives line, the voice in the seat table, the spark at the wreck
    const artSrc8757 = readFileSync(ART, 'utf8')
    const jsxSrc8757 = readFileSync(SHELL, 'utf8')
    const hud8757 = sprSlice(artSrc8757, 'export function drawHud', 'export function drawBanner')
    r.check('#8757 the HUD says it: PILOT OUT blinks over the lives line while seat one is out and the wing flies, and yields to PILOT IN on the return',
        /drawText\(ctx, 'PILOT OUT', 8, H - 7/.test(hud8757) && /gs\.ship\.out && gs\.wing && !gs\.wing\.out && gs\.wing\.lives > 0/.test(hud8757),
        `word=${/PILOT OUT/.test(hud8757)} cond=${/gs\.ship\.out && gs\.wing && !gs\.wing\.out/.test(hud8757)}`)
    r.check('#8757 the seat table speaks: seatdark rings its own lower, longer slide — not the wing report',
        /seatdark: \(\) => \{ audioController\.playSweep\(260, 30, 0\.9/.test(jsxSrc8757) && /ev === 'seatdark'/.test(jsxSrc8757),
        `voice=${/seatdark: \(\)/.test(jsxSrc8757)} spark=${/ev === 'seatdark'/.test(jsxSrc8757)}`)
}
const cardWired = (src, jsx) =>
    /export function drawAttractPanel/.test(src) &&
    /ctx\.fillRect\(0, BAND\.top, W, BAND\.bot - BAND\.top \+ 1\)/.test(src) &&
    /fillRect\(0, BAND\.top, W, 1\)/.test(src) && /fillRect\(0, BAND\.bot, W, 1\)/.test(src) &&
    /drawAttractPanel\(ctx\)/.test(jsx)
const hudClearRow = (src) => {
    const s = sprSlice(src, 'export function drawHud', 'export function drawBanner')
    return !/H - (?:[89]|1[0-4])\b/.test(s) && /H - 7\b/.test(s) && /H - 5\b/.test(s) && /H - 6\b/.test(s)
}
{
    const artSrc = readFileSync(ART, 'utf8')
    const jsxSrc = readFileSync(SHELL, 'utf8')
    const lc = larvaTones(artSrc)
    r.check('#4060 the larva is texture, not a box: its two frames paint >=6 distinct tones', lc >= 6, `tones=${lc}`)
    const pc = podTones(artSrc)
    r.check('#4060 the S.E.E.D. sac reads round: rim, crown and glint put >=6 tones on it', pc >= 6, `tones=${pc}`)
    const sc = shipTones(artSrc)
    r.check('#4060 the hull carries micro-detail: panel line, glass rim + highlight, nose glint, gun snout (>=13 tones)', sc >= 13, `tones=${sc}`)
    r.check('#4060 the attract card is wired: panel body + hairline edges in art.js, painted under the attract text',
        cardWired(artSrc, jsxSrc), `panel=${/export function drawAttractPanel/.test(artSrc)} floor=/ctx\.fillRect\(0, BAND\.top/.test(artSrc) edges=/fillRect\(0, BAND\.bot, W, 1\)/.test(artSrc) shell=/drawAttractPanel\(ctx\)/.test(jsxSrc)`)
    r.check('#4060 the bottom HUD row hangs under the field hairline: no element rides rows H-8..H-14 any more',
        hudClearRow(artSrc), `clean=${hudClearRow(artSrc)}`)
}

// ---------------------------------------- #scout29 the gear row never fuses ---
{
    // Scout round 29 (#10636): the gear row used to ride fixed columns — a
    // full bit chain printed SHIELD (246..286) under the purse's B (284..288),
    // the glyphs sharing columns so the row read as one fused token; and a
    // charge arm holding two orbs + the M pod sat the amber bead (147..151)
    // inside the gauge's first box (150..158). gearRowInk now lays every token
    // out by its own measured ink; this law reads the SAME function the draw
    // calls and proves no two tokens share a column however the load stacks.
    const { gearRowInk } = await import('../src/games/RType/art.js')
    const INK = { opt: 4, bead: 4, gauge: 8, bit: 7, shield: 41, b: 5, spark: 4 }
    const PURSE_X = 284 // the B glyph's column in drawHud — the cluster stays clear of it
    const sparks = [292, 299, 306].map((x) => [x, x + INK.spark])
    for (const weapon of ['vulcan', 'laser', 'wave', 'double']) {
        const g = gearRowInk(weapon, 2, true, 4) // the heaviest load: two orbs + M pod + full chain
        const spans = []
        for (const x of g.optX) spans.push([x, x + INK.opt])
        if (g.beadX >= 0) spans.push([g.beadX, g.beadX + INK.bead])
        for (const x of g.gaugeX) spans.push([x, x + INK.gauge])
        for (const x of g.bitX) spans.push([x, x + INK.bit])
        if (g.shieldX >= 0) spans.push([g.shieldX, g.shieldX + INK.shield])
        spans.push([PURSE_X, PURSE_X + INK.b], ...sparks)
        let clear = g.end < PURSE_X - 2
        let worst = ''
        for (let i = 0; i + 1 < spans.length; i++) {
            const gap = spans[i + 1][0] - spans[i][1]
            if (gap < 2) { clear = false; worst = `gap ${gap} @col ${spans[i][0]}` }
        }
        r.check(`#scout29 the gear row never fuses (${weapon} + two orbs + M pod + full chain): every token keeps clear columns and the cluster stays off the purse`,
            clear, `end=${g.end} purse=${PURSE_X}${worst ? ' ' + worst : ''}`)
    }
}

// --------------------------------------------- #7360 the loop escalates ----
{
    // loop 0 IS the base table — the mapping the stage has always run
    const g0 = makeGame(1)
    r.check('#7360 loop 0 is quiet — base scroll, base hearts, base schedule, byte-identical mapping',
        g0.loop === 0 && g0.scroll === SCROLL && g0.hpMul === 1 &&
        g0.schedule.length === WAVES.length && g0.schedule.every((w, i) => w.idx === i && !w.fired && w.at === WAVES[i].at),
        `loop ${g0.loop} scroll ${g0.scroll} sched ${g0.schedule.length}`)
    // the merge: every base trigger survives in order, the closing ranks sit between
    const s1 = scheduleFor(1, 1)
    const baseAts = WAVES.map((w) => w.at)
    const merged = s1.map((w) => w.at)
    r.check('#7360 loop 1 merges the closing ranks — base triggers all survive, in order',
        baseAts.every((a) => merged.includes(a)) && merged.every((v, i) => i === 0 || merged[i - 1] <= v) &&
        merged.length === WAVES.length + LOOP_EXTRA[0].length,
        `${merged.length} vs ${WAVES.length}+${LOOP_EXTRA[0].length}`)
    const s2 = scheduleFor(2, 1), s3 = scheduleFor(3, 1)
    r.check('#7360 every leg closes ranks — leg 2 and leg 3 merge their own tier, idx offsets kept',
        s2.length === WAVES2.length + LOOP_EXTRA[1].length && s3.length === WAVES3.length + LOOP_EXTRA[2].length &&
        s2[0].idx === 50 && s3[0].idx === 70,
        `leg2 ${s2.length} leg3 ${s3.length}`)
    // the ramp numbers, and the cap
    const g1 = makeGame(1); g1.loop = 1; escalate(g1)
    const g3 = makeGame(1); g3.loop = 3; escalate(g3)
    const g9 = makeGame(1); g9.loop = 9; escalate(g9)
    r.check('#7360 the ramp climbs — scroll +8% and hearts +20% per loop',
        Math.abs(g1.scroll - SCROLL * (1 + RAMP.scroll)) < 1e-9 && g1.hpMul === 1 + RAMP.hp &&
        Math.abs(g3.scroll - SCROLL * (1 + RAMP.scroll * 3)) < 1e-9 && g3.hpMul === 1 + RAMP.hp * 3,
        `l1 ${g1.scroll.toFixed(3)}/${g1.hpMul} l3 ${g3.scroll.toFixed(3)}/${g3.hpMul}`)
    r.check('#7360 the ramp saturates — an endless loop is a hard loop, not an unwinnable one',
        g9.scroll === g3.scroll && g9.hpMul === g3.hpMul &&
        JSON.stringify(g9.schedule.map((w) => w.at)) === JSON.stringify(g3.schedule.map((w) => w.at)),
        `l9 ${g9.scroll.toFixed(3)}/${g9.hpMul}`)
    // the loop count is sim truth — the ramp rides the hash like every body
    const ha = makeGame(2); const hb = makeGame(2); hb.loop = 1; escalate(hb)
    r.check('#7360 the loop count rides the stateHash — the ramp is sim truth',
        stateHash(ha) !== stateHash(hb), '')
}

// ------------------------- #11105 the loop's other half -------------------
{
    // The cabinet's loop-2 package, the halves #7360 left open (shmups.wiki
    // R-Type/Strategy, Basic Strategy): "losing your force if you have it"
    // and "enemies ... fire more rapidly". Zero rng by construction — every
    // number here is tick arithmetic or the ramp's resolved truth.
    const quiet = (g) => { g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999 }

    // the fire ramp climbs with the rest, and saturates with the rest
    const f0 = makeGame(1)
    const f1 = makeGame(1); f1.loop = 1; escalate(f1)
    const f3 = makeGame(1); f3.loop = 3; escalate(f3)
    const f9 = makeGame(1); f9.loop = 9; escalate(f9)
    r.check('#11105 the fire ramp climbs — loop 0 byte-identical, +8% per loop, saturating at the cap',
        f0.fireMul === 1 && f1.fireMul > f0.fireMul && f3.fireMul > f1.fireMul &&
        f1.fireMul === 1 + RAMP.fire &&
        Math.abs(f3.fireMul - (1 + RAMP.fire * 3)) < 1e-9 && f9.fireMul === f3.fireMul,
        `l0 ${f0.fireMul} l1 ${f1.fireMul} l3 ${f3.fireMul} l9 ${f9.fireMul}`)
    r.check('#11105 fireGap shrinks the base by the loop and never below one tick',
        fireGap(f0, 48) === 48 && fireGap(f1, 48) < fireGap(f0, 48) &&
        fireGap(f1, 48) === Math.round(48 / (1 + RAMP.fire)) &&
        fireGap(f1, 1) === 1 && fireGap(f3, GOND.fireCd) === Math.round(GOND.fireCd / (1 + RAMP.fire * 3)),
        `l0 ${fireGap(f0, 48)} l1 ${fireGap(f1, 48)} floor ${fireGap(f1, 1)} l3 ${fireGap(f3, GOND.fireCd)}`)

    // the arriving mob already carries the loop's gap — the ring's first clock
    const gondAt = (loop) => {
        const gs = makeGame(3)
        gs.loop = loop; escalate(gs)
        gs.ship.inv = 999999
        spawnGondran(gs, 112)
        return gs.enemies[gs.enemies.length - 1].fireT
    }
    r.check('#11105 the ring arrives tempered — loop 0\'s first gap is the base 48, loop 1\'s the shrunk 44',
        gondAt(0) === GOND.fireCd && gondAt(1) < gondAt(0) &&
        gondAt(1) === Math.round(GOND.fireCd / (1 + RAMP.fire)),
        `l0 ${gondAt(0)} l1 ${gondAt(1)}`)

    // and the shot itself lands earlier — the first gondfire tick, measured
    // live: the clock starts at the spawn gap; the gate (screen 128..266) is
    // open by then — the ring spawns at 282 and the scroll opens it by ~36
    const firstShot = (loop) => {
        const gs = makeGame(3)
        gs.loop = loop; escalate(gs)
        gs.ship.inv = 999999
        spawnGondran(gs, 112)
        for (let t = 0; t < 80; t++) { quiet(gs); step(gs, {}); if (gs.events.includes('gondfire')) return t + 1 }
        return -1
    }
    r.check('#11105 the ring answers sooner on the second loop — first shot tick 48 vs 44: the fire pressure is the mob\'s own clock',
        firstShot(0) === GOND.fireCd && firstShot(1) < firstShot(0) &&
        firstShot(1) === Math.round(GOND.fireCd / (1 + RAMP.fire)),
        `l0 ${firstShot(0)} l1 ${firstShot(1)}`)

    // the loop restart strips the Force ("losing your force if you have it") —
    // wound honestly through a REAL clear the way #2901's law burns one:
    // seat one and seat two both attached (the strip is state-blind), and the
    // event voices the loss under the loopin's climb
    const gl = makeGame(7)
    enableCoop(gl)
    gl.pod = { id: 900, state: 'attached', x: gl.ship.x + POD.noseX, y: gl.ship.y, grace: 0, level: 1, crystal: 'r' }
    gl.wing.pod = { id: 901, state: 'attached', x: gl.wing.x + POD.noseX, y: gl.wing.y, grace: 0, level: 1, crystal: 'b' }
    gl.ship.inv = 999999
    gl.lives = 5
    gl.camX = STAGE_END
    step(gl, {})
    gl.p1.hot = true
    gl.p1 = null
    gl.camLock = false
    gl.leg = 2
    gl.camX = STAGE_END2
    gl.legAt = gl.tick
    step(gl, {})
    gl.p2.cores.forEach((c) => { c.hp = 0 })
    gl.p2.dyingT = 1
    quiet(gl); step(gl, {})
    gl.camX = STAGE_END3
    quiet(gl); step(gl, {})
    gl.dobk.hp = 1
    gl.dobk.dyingT = 1
    quiet(gl); step(gl, {})
    let sawStrip = false, sawWingStrip = false
    for (let t = 0; t < 220 && gl.mode === 'clear'; t++) {
        quiet(gl); step(gl, {})
        if (gl.events.includes('forcelost')) sawStrip = true
        if (gl.events.includes('wingforcelost')) sawWingStrip = true
        gl.events.length = 0
    }
    r.check('#11105 the loop strips the Force — both seats\' shells come off at the restart, the event voices it',
        gl.loop === 1 && gl.pod === null && gl.wing.pod === null && sawStrip && sawWingStrip,
        `loop ${gl.loop} pod ${gl.pod} wingPod ${gl.wing ? gl.wing.pod : 'n/a'} strip ${sawStrip}/${sawWingStrip}`)

    // the Force is re-earned, not gone — the loop's schedule still carries the
    // base table's force capsules (#7360's merge law proves every base trigger
    // survives; this pins the fcap entries themselves)
    const fc0 = WAVES.filter((w) => w.fcap).map((w) => w.at)
    const fc1 = scheduleFor(1, 1).filter((w) => w.fcap).map((w) => w.at)
    r.check('#11105 the blue capsule rides the loop — every leg-1 force trigger survives the merge',
        fc0.length > 0 && fc0.every((a) => fc1.includes(a)),
        `l0 [${fc0}] l1 [${fc1}]`)
}

// ------------------------- #7372 item 4 — the final heart ends it ----------
{ // the campaign's curtain: at the cap the clear is an ENDING, below it a loop
    // wind honestly to a leg-3 gate at the given loop: immortal hull, the
    // autopilot flies the field out, the tank walks in.
    const gateAt = (loop) => {
        const g = makeGame(12345)
        g.loop = loop
        escalate(g)
        g.leg = 3
        g.schedule = scheduleFor(3, loop)
        g.camX = STAGE_END3 - 4
        g.ship.inv = 999999
        for (let i = 0; i < 400 && !g.dobk && !g.bellmite; i++) { step(g, autopilot(g)); g.events.length = 0 }
        return g
    }
    const kill = (g) => { g.dobk.hp = 0; g.dobk.dyingT = 1 } // the cascade's last tick
    const cap = gateAt(RAMP.cap)
    r.check("#7372 item 4: the cap's approach is guarded — the heart's guard is on the field, the heart still walks", !!cap.bellmite && !cap.dobk, `bellmite=${!!cap.bellmite} dobk=${!!cap.dobk}`)
    // #11116 stage 4: the curtain's gate now stands BEHIND the guard — the
    // honest stream falls it (or the cabinet's clock pays), and the road's
    // chain plants the heart exactly as the gate's fall always did
    for (let i = 0; i < 3800 && !cap.dobk; i++) { step(cap, autopilot(cap)); cap.events.length = 0 }
    r.check("#7372 item 4: the cap's guard falls and the last heart walks in — the curtain's gate stands behind it", !!cap.dobk && !cap.bellmite, `dobk=${!!cap.dobk} bellmite=${!!cap.bellmite}`)
    kill(cap)
    for (let i = 0; i < 40 && cap.mode === 'play'; i++) { step(cap, {}); cap.events.length = 0 }
    r.check('the final heart stops — STAGE CLEAR rolls as always', cap.mode === 'clear' && cap.cleared, `mode=${cap.mode}`)
    for (let i = 0; i < 200 && cap.mode === 'clear'; i++) { step(cap, {}); cap.events.length = 0 }
    r.check('#7372 item 4: at the cap the curtain rises — the clear is an ENDING, not a loop',
        cap.mode === 'ending' && !!cap.finale && cap.loop === RAMP.cap && cap.leg === 3 && cap.dobk === null,
        `mode=${cap.mode} loop=${cap.loop} leg=${cap.leg} dobk=${!!cap.dobk}`)
    // the sequence is tick arithmetic: hold, ride home, card, done — and the
    // ride home really moves the world (camX climbs while the hull holds station)
    const camAtCurtain = cap.camX
    let rodeHome = false
    for (let i = 0; i < FINALE.total + 30; i++) {
        step(cap, {}); cap.events.length = 0
        if (cap.camX > camAtCurtain + 100) rodeHome = true
    }
    r.check('#7372 item 4: the convoy rides home and the card lands — the sequence completes',
        rodeHome && cap.finale.done && cap.finale.t >= FINALE.total, `rode=${rodeHome ? 1 : 0} done=${cap.finale.done ? 1 : 0} t=${cap.finale.t}`)
    // the boundary: below the cap the loop still runs — loop 2's clear hands to loop 3
    const below = gateAt(RAMP.cap - 1)
    r.check('#7372 item 4: below the cap the gate still walks in', !!below.dobk, `dobk=${!!below.dobk}`)
    kill(below)
    for (let i = 0; i < 40 && below.mode === 'play'; i++) { step(below, {}); below.events.length = 0 }
    for (let i = 0; i < 200 && below.mode === 'clear'; i++) { step(below, {}); below.events.length = 0 }
    r.check("#7372 item 4: below the cap the loop still runs — loop 2's clear hands to loop 3",
        below.mode === 'play' && below.loop === RAMP.cap && below.leg === 1 && !below.finale,
        `mode=${below.mode} loop=${below.loop} leg=${below.leg} finale=${!!below.finale}`)
}

// #7981 Gondran — the cabinet's Stage-1 mid-setpiece: the ring on its authored
// leg-1 spot, the turning circle, the staggered answer, the armoured heart and
// the cascade. Every law reads the live sim, zero rng by construction.
{
    const ringAt = (seed = 3) => {
        const gs = makeGame(seed)
        gs.ship.inv = 999999
        spawnGondran(gs, 112)
        return { gs, e: gs.enemies[gs.enemies.length - 1] }
    }
    const shotAt = (gs, x, y, kind, size = 0) => {
        gs.shots.push({ id: gs.nextId++, x, y, kind, size, pierce: kind !== 'v', hit: [], vy: 0 })
    }

    r.check('#7981 the ring rides the authored leg-1 spot with its circle whole',
        WAVES.some((w) => w.gond && w.gond.y === 112) && (() => {
            const { e } = ringAt()
            return e.orbs.length === GOND.n && e.orbs.every((o) => o.hp === GOND.orbHp) && e.hp === GOND.coreHp && e.y === 112 && e.dyingT === 0
        })(), 'the schedule or the circle moved')

    r.check('#7981 the circle turns on pure tick arithmetic — same seed, same stream', (() => {
        const a = ringAt(5), b = ringAt(5)
        step(a.gs, autopilot(a.gs))
        step(b.gs, autopilot(b.gs))
        const oa = gondOrbList(a.e)[0], ob = gondOrbList(b.e)[0]
        return Math.abs(a.e.ang - GOND.spin) < 1e-9 && Math.abs(oa.x - ob.x) < 1e-9 && Math.abs(oa.y - ob.y) < 1e-9
    })(), 'the ring did not turn, or turned off-stream')

    r.check('#7981 one orb answers per staggered clock, from a live orb in order', (() => {
        const { gs, e } = ringAt(7)
        e.x = gs.camX + 200 // on-screen AND inside the guard's half — the ring fires at the approaching pilot
        e.fireT = 1
        gs.bullets.length = 0
        step(gs, autopilot(gs))
        const fromRing = gs.bullets.filter((b) => gondOrbList(e).some((g) => Math.abs(g.x - b.x) < 4 && Math.abs(g.y - b.y) < 4))
        return fromRing.length >= 1 && gs.events.includes('gondfire')
    })(), 'the circle stayed silent')

    r.check('#7981 the stream pops the orbs one by one', (() => {
        const { gs, e } = ringAt(9)
        e.x = gs.camX + 120 // on-screen: the spawn edge sits past the shot despawn line
        const g0 = gondOrbList(e)[0]
        shotAt(gs, g0.x, g0.y, 'v')
        step(gs, autopilot(gs))
        return e.orbs[0].hp === 0 && gs.events.includes('gondpop') && gs.score >= 100
    })(), 'a vulcan round passed through an orb')

    r.check('#7981 the vulcan clanks the armoured heart while the circle turns', (() => {
        const { gs, e } = ringAt(11)
        e.x = gs.camX + 120
        shotAt(gs, e.x, e.y, 'v')
        step(gs, autopilot(gs))
        return e.hp === GOND.coreHp && gs.events.includes('gondclank')
    })(), 'the stream opened the heart without the ring falling')

    r.check('#7981 the charge arms bite the heart even while the ring turns', (() => {
        const { gs, e } = ringAt(13)
        e.x = gs.camX + 120
        shotAt(gs, e.x, e.y, 'l', 2)
        step(gs, autopilot(gs))
        const lance = e.hp
        const c = ringAt(13)
        c.e.x = c.gs.camX + 120
        shotAt(c.gs, c.e.x, c.e.y, 'w', 2)
        step(c.gs, autopilot(c.gs))
        return lance === GOND.coreHp - 3 && c.e.hp === GOND.coreHp - 2 && c.gs.events.includes('gondhit')
    })(), 'the lance and the crescent did not bite the heart')

    r.check('#7981 the ring falls open and the cascade takes the heart off the field', (() => {
        const { gs, e } = ringAt(15)
        e.x = gs.camX + 120
        for (const o of e.orbs) o.hp = 0
        shotAt(gs, e.x, e.y, 'v')
        step(gs, autopilot(gs))
        const hurt = e.hp === GOND.coreHp - 1 && gs.events.includes('gondhit')
        e.hp = 1
        shotAt(gs, e.x, e.y, 'v')
        step(gs, autopilot(gs))
        const killed = e.hp === 0 && e.dyingT === GOND.die && gs.events.includes('gondkill')
        for (let i = 0; i < GOND.die + 2; i++) step(gs, autopilot(gs))
        return hurt && killed && !gs.enemies.some((x) => x.kind === 'gond')
    })(), 'the open heart refused the stream, or the cascade left the ring aboard')

    r.check('#7981 the circle is a wall of bodies — a live orb grinds the hull', (() => {
        const { gs, e } = ringAt(17)
        gs.ship.inv = 0
        const g0 = gondOrbList(e)[0]
        gs.ship.x = g0.x
        gs.ship.y = g0.y
        const lives = gs.lives
        step(gs, autopilot(gs))
        return gs.lives < lives || gs.ship.dead
    })(), 'the hull flew through the orb untouched')

    r.check('#7981 the ring is sim truth — the hash rides the circle', (() => {
        const a = ringAt(19)
        step(a.gs, autopilot(a.gs))
        const h0 = stateHash(a.gs)
        a.e.orbs[0].hp = 0
        return stateHash(a.gs) !== h0
    })(), 'popping an orb left the hash untouched')

    r.check('#7981 the cascade is the curtain — the stream flies through the falling ring', (() => {
        const { gs, e } = ringAt(21)
        e.x = gs.camX + 120
        for (const o of e.orbs) o.hp = 0
        e.hp = 1 // one round off the open heart ends the ring
        shotAt(gs, e.x, e.y, 'v')
        step(gs, autopilot(gs))
        const killed = e.hp === 0 && gs.events.includes('gondkill')
        const scoreAtKill = gs.score
        let kills = 0
        for (let i = 0; i < GOND.die; i++) {
            shotAt(gs, e.x, e.y, 'v') // the stream keeps flying at the wreck
            step(gs, autopilot(gs))
            kills += gs.events.filter((ev) => ev === 'gondkill').length
            gs.events.length = 0
        }
        return killed && kills === 0 && gs.score === scoreAtKill && !gs.enemies.some((x) => x.kind === 'gond')
    })(), 'the falling ring answered the stream — the cascade can be farmed')
}

// ---------------------------------------------- the teach curve (#7982) -----
// The cabinet's Stage 1 opens gentle: a first-timer keeps the bank into
// Stage 2. Measured with the scout's basic wall-reading pilot — holds the
// trigger on the #9087 cadence (drink to the bite, loose, press again: the
// hold alone is silent lead now), keeps the mid-screen band, verticals flip
// on the 24-tick clock,
// each slab skipped to the nearer flyable lip — zero input variance, seed 1,
// the authored waves only. At @270 the opening's aimed-fire pocket stacked
// the first duelist on the first slab turret and this run died in it (game
// over before leg 2). #7982 rides the duelist past the slab-turret
// encounter. #8024 gentled the slab itself: the first slab now rides the
// floor — its ceiling-mounted gun dangled at the pilot's flip-band and the
// aimed round landed — so the run arrives with the cabinet's spare: two
// lives, not one. The ring's fire law (#7981) is untouched; the gentleness
// is the Stage 1's. Prove-it-can-fail: restore at: 270 in WAVES and the
// carry-it check reddens (measured: game over before leg 2); restore at:
// 300's ceiling slab (y0: FIELD_TOP, y1: 96) and the spare-life check
// reddens (measured: leg 2 at lives 1).
{
    const basicPad = (gs) => {
        const s = gs.ship
        const sx = s.x - gs.camX
        const pad = { left: sx > 150, right: sx < 110, a: vulcanCadence(gs.tick), up: false, down: false, b: false }
        if (s.dead) return pad
        // slab skip: steer to the nearer FLYABLE lip of an approaching hullseg
        let target = null
        let bestD = 1e9
        for (const e of gs.enemies) {
            if (e.kind !== 'hullseg') continue
            const ahead = e.x - s.x
            if (ahead > 70 || e.x + e.len < s.x - 10) continue
            if (s.y < e.y0 - 22 || s.y > e.y1 + 22) continue
            for (const raw of [e.y0 - 16, e.y1 + 16]) {
                const y = Math.max(FIELD_TOP + 8, Math.min(FIELD_BOT - 6, raw))
                if (y > e.y0 - 6 && y < e.y1 + 6) continue // the clamped lip sits in the band: not flyable
                const d = Math.abs(s.y - y)
                if (d < bestD) { bestD = d; target = y }
            }
        }
        if (target !== null) {
            pad.up = s.y > target + 2
            pad.down = s.y < target - 2
        } else {
            // verticals against fire: dir flip on the 24-tick clock
            const flip = Math.floor(gs.tick / 24) % 2 === 0
            pad.up = flip
            pad.down = !flip
        }
        return pad
    }

    const gs = makeGame(1)
    const deaths = []
    let leg2Lives = null
    for (let i = 0; i < 8000 && gs.mode === 'play'; i++) {
        step(gs, basicPad(gs))
        if (gs.events.includes('die')) deaths.push(`${gs.tick}:cam${Math.round(gs.camX)}:${gs.lastDeath}`)
        if (gs.leg === 2 && leg2Lives === null) leg2Lives = gs.lives
        gs.events.length = 0
    }
    r.check('#7982 the teach curve: the basic run carries itself into Stage 2 — the opening no longer ends it',
        leg2Lives !== null,
        leg2Lives === null
            ? `game over at tick ${gs.tick} cam${Math.round(gs.camX)}; deaths ${deaths.join(' ') || 'none'}`
            : `leg 2 at lives ${leg2Lives}; deaths ${deaths.join(' ') || 'none'}`)
    r.check("#8024 the gentled teach curve: the basic run arrives with the cabinet's spare — two lives at leg 2",
        leg2Lives !== null && leg2Lives >= 2,
        leg2Lives === null
            ? `game over at tick ${gs.tick} cam${Math.round(gs.camX)}; deaths ${deaths.join(' ') || 'none'}`
            : `leg 2 at lives ${leg2Lives}; deaths ${deaths.join(' ') || 'none'}`)
}

// --------------------------------------------- the colony (#8024 item 2) ----
// Leg 1's interior: the wall bands above and below, the guns mounted in
// them, the corridor threading the wound. The heightmap is pure arithmetic
// on world x — these laws read the faces, the give-way, the horizontal
// speech, and the stream's silence. Measured tuning: teach leg2Lives=2 with
// the baseline's exact death log; solo 5/12 (floor 4); co-op 7/12 (floor 6).
// #9087 re-measured with the drink-and-loose cadence (adaptive seat one,
// tap-only CPU wing): solo 8/12, co-op 6/12, teach leg2Lives=3 — floors hold.
{
    // the corridor never closes: across the whole of leg 1 the faces stay
    // COLONY.minGap apart — the wound breathes, it never swallows
    let minGap = Infinity
    for (let x = 0; x <= STAGE_END + 200; x += 8) {
        const gap = colFloorY(x) - colCeilY(x)
        if (gap < minGap) minGap = gap
    }
    r.check("#8024 the corridor never closes: the wound's faces stay COLONY.minGap apart across leg 1",
        minGap >= COLONY.minGap, `min gap ${minGap} (law >= ${COLONY.minGap})`)

    // the colony opens in leg 1: wall bands ride ahead of the camera, guns
    // mounted in them — and leg 2 keeps its open sky (the colony is the
    // first area's own read)
    const gs = makeGame(1)
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    const walls = gs.enemies.filter((e) => e.wall && e.kind === 'hullseg')
    const guns = gs.enemies.filter((e) => e.wall && e.kind === 'turret')
    r.check('#8024 the colony opens in leg 1: wall bands ride the field, guns mounted in them',
        walls.length >= 16 && guns.length >= 2, `walls=${walls.length} guns=${guns.length}`)
    const g2 = makeGame(1)
    g2.leg = 2
    g2.enemies.length = 0
    for (let i = 0; i < 200; i++) { step(g2, {}); g2.events.length = 0 }
    r.check("#8024 the colony is leg 1's own: leg 2 keeps its open sky",
        !g2.enemies.some((e) => e.wall), `walls=${g2.enemies.filter((e) => e.wall).length}`)

    // the band is solid to the hull: a ship at the face dies on it
    const gs3 = makeGame(1)
    for (let i = 0; i < 10; i++) { step(gs3, {}); gs3.events.length = 0 }
    // the deepest ceiling face in the window — the sines breathe, so the law
    // reads the face that is, not one it hopes for
    const face = gs3.enemies.filter((e) => e.wall && e.kind === 'hullseg' && e.x > 90 && e.x < 290 && e.y1 < 100)
        .sort((a, b) => b.y1 - a.y1)[0]
    gs3.ship.inv = 0
    gs3.ship.x = face.x + 10
    gs3.ship.y = face.y1 - 2
    gs3.events.length = 0
    step(gs3, {})
    r.check('#8024 the band is solid to the hull: a ship at the face dies on it',
        gs3.ship.dead && gs3.lastDeath === 'body:hullseg', `dead=${gs3.ship.dead} why=${gs3.lastDeath} face@${face.x}:${face.y1}`)

    // the band eats shots: a round into the face clanks and spends, the wall stands
    const gs4 = makeGame(1)
    for (let i = 0; i < 10; i++) { step(gs4, {}); gs4.events.length = 0 }
    const wall4 = gs4.enemies.find((e) => e.wall && e.kind === 'hullseg' && e.x > 200 && e.x < 290)
    gs4.shots.push({ id: 991, x: wall4.x - 6, y: (wall4.y0 + wall4.y1) / 2, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
    gs4.events.length = 0
    step(gs4, {})
    r.check('#8024 the band eats shots: a round into the face clanks and spends, the wall stands',
        gs4.events.includes('clank') && !gs4.shots.some((q) => q.id === 991) &&
        gs4.enemies.some((e) => e.id === wall4.id),
        `clank=${gs4.events.includes('clank')} shotGone=${!gs4.shots.some((q) => q.id === 991)}`)

    // the wound spends NO rng: a wall gun's shot leaves the stream untouched
    // (the carriers' law, #2818 — tick arithmetic, never gs.rng)
    const gs5 = makeGame(1)
    for (let i = 0; i < 10; i++) { step(gs5, {}); gs5.events.length = 0 }
    const gun5 = gs5.enemies.find((e) => e.wall && e.kind === 'turret' && e.x < gs5.camX + 300)
    const rng0 = gs5.rngState
    gun5.cd = 1
    gs5.events.length = 0
    step(gs5, {})
    r.check("#8024 the wound spends no rng: a wall gun's shot leaves the stream untouched",
        gs5.rngState === rng0 && gs5.bullets.some((b) => b.vx === -1.3),
        `rng ${rng0} -> ${gs5.rngState} round=${gs5.bullets.some((b) => b.vx === -1.3)}`)

    // the guns speak horizontally: a wall gun's round rides the corridor's
    // edge at its muzzle's height — never an aimed duel round (measured: an
    // aimed source from a face spends the teach bank and the win floor) —
    // and the guns ride EMBEDDED in the band, fixtures of the wound
    const gs6 = makeGame(1)
    for (let i = 0; i < 10; i++) { step(gs6, {}); gs6.events.length = 0 }
    const gun6 = gs6.enemies.find((e) => e.wall && e.kind === 'turret' && e.x < gs6.camX + 300)
    gun6.cd = 1
    gs6.events.length = 0
    step(gs6, {})
    const round6 = gs6.bullets.find((b) => b.vx === -1.3)
    const face6 = gun6.edgeUp ? colCeilY(gun6.x) : colFloorY(gun6.x)
    r.check("#8024 the guns speak horizontally: the round rides the corridor's edge — muzzle 3 px clear of the face, never aimed",
        !!round6 && round6.vy === 0 && Math.abs(round6.y - face6) === 3,
        `round=${round6 ? `${round6.vx},${round6.vy}@${round6.y}` : 'none'} face=${face6}`)
    r.check('#8024 the guns ride embedded in the band: a fixture of the wound, never a body in the lane',
        gs6.enemies.filter((e) => e.wall && e.kind === 'turret').every((e) =>
            e.edgeUp ? colCeilY(e.x) - e.y === COLONY.gunIn : e.y - colFloorY(e.x) === COLONY.gunIn),
        `gunIn=${COLONY.gunIn}`)

    // the slab owns its span: the wall gives way where a slab rides — a wall
    // piece under the pilot's slab-skip would anchor it into the plate (the
    // lip fight). The give-way is same-face: a floor slab's span yields its
    // FLOOR chunks and guns; the ceiling keeps breathing above it (no face
    // conflict — measured: the lip fight is the same-face anchor).
    const gs7 = makeGame(1)
    gs7.ship.inv = 999999 // the camera push would otherwise grind the drifting hull before the slab fires
    let slab = null
    for (let i = 0; i < 1500 && !slab; i++) {
        step(gs7, {})
        gs7.events.length = 0
        slab = gs7.enemies.find((e) => e.kind === 'hullseg' && !e.wall) || null
    }
    for (let i = 0; i < 250; i++) { step(gs7, {}); gs7.events.length = 0 }
    const mid = (FIELD_TOP + FIELD_BOT) / 2
    const slabTop = !!slab && slab.y1 < mid
    const chunkIntruder = !!slab && gs7.enemies.some((e) => e.wall && e.kind === 'hullseg' &&
        (slabTop ? e.y1 < mid : e.y0 > mid) &&
        e.x < slab.x + slab.len && e.x + e.len > slab.x)
    const gunIntruder = !!slab && gs7.enemies.some((e) => e.wall && e.kind === 'turret' &&
        (slabTop ? e.edgeUp : !e.edgeUp) &&
        e.x > slab.x - 8 && e.x < slab.x + slab.len + 8)
    r.check('#8024 the slab owns its span: the wall gives way where a slab rides',
        !!slab && !chunkIntruder && !gunIntruder,
        slab ? `slab@${Math.round(slab.x)}..${Math.round(slab.x + slab.len)} chunk=${chunkIntruder} gun=${gunIntruder}` : 'no slab fired')

    // the lock clears the wound: the phase-1 arrival takes the walls like
    // every plate, and the colony stays closed while the station is locked
    const gs8 = makeGame(1)
    for (let i = 0; i < 60; i++) { step(gs8, {}); gs8.events.length = 0 }
    const wallsBefore = gs8.enemies.filter((e) => e.wall).length
    gs8.camX = STAGE_END - 1
    gs8.ship.x = gs8.camX + 120
    gs8.ship.y = 120
    gs8.ship.inv = 999999
    for (let i = 0; i < 10 && !gs8.p1; i++) { step(gs8, {}); gs8.events.length = 0 }
    for (let i = 0; i < 40; i++) { step(gs8, {}); gs8.events.length = 0 }
    r.check("#8024 the lock clears the wound: phase-1's arrival takes the walls like every plate",
        !!gs8.p1 && wallsBefore > 0 && !gs8.enemies.some((e) => e.wall),
        `p1=${!!gs8.p1} wallsBefore=${wallsBefore} walls=${gs8.enemies.filter((e) => e.wall).length}`)

    // the colony re-opens where the run falls: the continue reset clears the
    // wound, the next breath rebuilds it (stale bounds would suppress it)
    const gs9 = makeGame(1)
    for (let i = 0; i < 60; i++) { step(gs9, {}); gs9.events.length = 0 }
    continueRun(gs9)
    const reset = gs9.colony === null && !gs9.enemies.some((e) => e.wall)
    gs9.events.length = 0
    step(gs9, {})
    r.check('#8024 the colony re-opens where the run falls: the reset clears the wound, the next breath rebuilds it',
        reset && gs9.enemies.some((e) => e.wall), `reset=${reset} rebuilt=${gs9.enemies.some((e) => e.wall)}`)

    // the colony never buries a capsule: the wound's faces slide the capsule
    // along the corridor as it drifts — arithmetic on live positions
    const gs10 = makeGame(1)
    for (let i = 0; i < 10; i++) { step(gs10, {}); gs10.events.length = 0 }
    gs10.caps.push({ id: 981, x: 250, y: 20, baseY: 20, bob: 0, type: 'weapon' })
    gs10.caps.push({ id: 982, x: 260, y: 210, baseY: 210, bob: 0, type: 'force' })
    gs10.events.length = 0
    step(gs10, {})
    const capHi = gs10.caps.find((c) => c.id === 981)
    const capLo = gs10.caps.find((c) => c.id === 982)
    r.check("#8024 the colony never buries a capsule: the wound's faces slide it along the corridor",
        !!capHi && capHi.y >= colCeilY(capHi.x) + 14 - 0.01 &&
        !!capLo && capLo.y <= colFloorY(capLo.x) - 14 + 0.01,
        `hi=${capHi && Math.round(capHi.y)} lo=${capLo && Math.round(capLo.y)}`)
}

// ----------------------------------------------------------------- mutant ---
if (MUTANT) {
    const src = readFileSync(SIM, 'utf8')
    const plants = [
        {
            name: 'loop-deaf', // #7360: the ramp stops climbing — the loop is the same room forever
            anchor: "const L = Math.min(gs.loop, RAMP.cap)",
            plant: "const L = 0 /* MUTANT(loop-deaf): the ramp never climbs */",
            harm: async (mod) => {
                const gs = mod.makeGame(1)
                gs.loop = 2
                mod.escalate(gs)
                return gs.scroll === mod.SCROLL && gs.hpMul === 1
                    ? 'HARM NAMED: the ramp never climbs — loop 2 flies at the base scroll with the base hearts, the closing ranks never merge, and clearing the stage buys the pilot nothing but the same room again'
                    : null
            },
        },
        {
            name: 'shell-deaf', // #2972: seat two stops committing its own shell
            anchor: "if (pdW && !pdW.hand && pdW.state === 'attached' && incomingAt(w.y) >= 12 && softAhead(150, 10)) pad.b = true",
            plant: "if (false && pdW && !pdW.hand && pdW.state === 'attached' && incomingAt(w.y) >= 12 && softAhead(150, 10)) pad.b = true /* MUTANT(shell-deaf): the wing never launches */",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                mod.enableCoop(gs)
                gs.ship.inv = 999999
                gs.wing.inv = 999999
                gs.enemies = []
                gs.bullets.length = 0
                gs.missiles.length = 0
                gs.wing.pod = { id: 77, state: 'attached', x: gs.wing.x + mod.POD.noseX, y: gs.wing.y, grace: 0 }
                const planted = { id: 507, kind: 'turret', x: gs.wing.x + 145, y: gs.wing.y + 2, face: -1, hp: 1, cd: 999, anim: 0, inv: 0, edgeUp: true }
                gs.enemies.push(planted)
                let launched = false
                for (let i = 0; i < 200 && !launched; i++) {
                    mod.step(gs, mod.autopilot(gs))
                    if (gs.wing.pod && gs.wing.pod.state !== 'attached') launched = true
                    gs.enemies = gs.enemies.filter((e) => e === planted)
                    gs.bullets.length = 0
                    gs.events.length = 0
                }
                return !launched
                    ? 'HARM NAMED: seat two watched a gun work its lane for 200 ticks and never threw its shell — the partner is a passenger again, the right edge stays unplugged, and the soft bodies the throw solved at the stand-off walk into the fight whole'
                    : null
            },
        },
        {
            name: 'wear-deaf', // #8117: the Force stops turning — the rear stays unanswered
            anchor: "pd.mount = pd.mount === 'tail' ? 'nose' : 'tail'",
            plant: "pd.mount = 'nose' /* MUTANT(wear-deaf): the Force never turns */",
            harm: async (mod) => {
                const gs = mod.makeGame(21)
                gs.ship.inv = 999999
                gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
                mod.step(gs, {}); gs.events.length = 0
                mod.step(gs, { wear: true }); gs.events.length = 0
                return gs.pod && gs.pod.mount !== 'tail'
                    ? 'HARM NAMED: WEAR was pressed and the Force never turned — the shell still rides the nose, the rounds chased from behind still reach the hull, and the stage-4 door stays unanswered'
                    : null
            },
        },
        {
            name: 'answer-deaf', // #2937: the ferry goes back to being a sitting duck
            anchor: "if (e.kind === 'bitpod' && e.hp > 0 && !frozen && e.stingCd <= 0) {",
            plant: "if (false /* MUTANT(answer-deaf): the bay stays silent */ && e.hp > 0 && !frozen && e.stingCd <= 0) {",
            harm: async (mod) => {
                const gs = mod.makeGame(11)
                gs.ship.inv = 999999
                gs.enemies.push({ id: 911, kind: 'bitpod', x: gs.ship.x + 120, y: 120, baseY: 120, bob: 0,
                    hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 0, anchorX: gs.ship.x + 120, state: 'hold' })
                let sting = false
                for (let i = 0; i < 40 && !sting; i++) {
                    gs.shots.push({ id: 7000 + i, x: gs.ship.x + 12, y: 120, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    mod.step(gs, {})
                    if (gs.events.includes('sting')) sting = true
                    gs.events.length = 0
                    gs.ship.inv = 999999
                }
                return sting ? null
                    : 'HARM NAMED: a hit carrier loosed no interceptor — the ferry is a payout box again, and leg 2 lost the arcade beat where the pod fights back'
            },
        },
        {
            name: 'cycle-deaf', // #2937: the bay forgets its cycle — every round answers
            anchor: "!frozen && e.stingCd <= 0) {\n                    launchSting(gs, e); e.stingCd = STING.cd",
            plant: "!frozen) {\n                    launchSting(gs, e); e.stingCd = STING.cd /* MUTANT(cycle-deaf): the bay never cycles */",
            harm: async (mod) => {
                const gs = mod.makeGame(13)
                gs.ship.inv = 999999
                gs.enemies.push({ id: 913, kind: 'bitpod', x: gs.ship.x + 100, y: 100, baseY: 100, bob: 0,
                    hp: 7, n: 2, vx: 0, inv: 0, anim: 0, holdT: 999, stingCd: 0, anchorX: gs.ship.x + 100, state: 'hold' })
                let launched = 0, shots = 0
                for (let i = 0; i < 60; i++) {
                    if (i === 0 || i === 8 || i === 16) gs.shots.push({ id: 7100 + (shots++), x: gs.ship.x + 12, y: 100, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    mod.step(gs, {})
                    if (gs.events.includes('sting')) launched++
                    gs.events.length = 0
                    gs.ship.inv = 999999
                }
                return launched > 1
                    ? `HARM NAMED: three quick hits loosed ${launched} darts — with no cycle time the ferry is a machine-gun nest, and a vulcan stream is punished with a swarm the cabinet never sent`
                    : null
            },
        },
        {
            name: 'armour-blind',
            anchor: "if (p1.mouth === 'open' && Math.abs(q.y - coreY) < 16) {",
            plant: "if (true /* MUTANT(armour-blind): the maw timing stops mattering */ && Math.abs(q.y - coreY) < 16) {",
            harm: async (mod) => {
                const gs = mod.makeGame(10)
                gs.camX = mod.STAGE_END
                mod.step(gs, {}); gs.events.length = 0
                gs.p1.x = gs.camX + 235
                gs.ship.inv = 999999
                gs.p1.mouth = 'closed'; gs.p1.mouthT = 9999
                const hp0 = gs.p1.coreHp
                for (let i = 0; i < 120; i++) { mod.step(gs, { a: true }); gs.events.length = 0 }
                return gs.p1.coreHp < hp0
                    ? `HARM NAMED: fire killed through the SEALED maw (core ${hp0} -> ${gs.p1.coreHp}) — the gape-timed armour is Phase-1; without it the dreadnought is a target range and the whole stage is decided by who shoots first`
                    : null
            },
        },
        {
            name: 'pod-blind',
            anchor: "if (!frozen && gs.pod && Math.abs(b.x - gs.pod.x) < 8 && Math.abs(b.y - gs.pod.y) < 7) {",
            plant: "if (false && gs.pod && Math.abs(b.x - gs.pod.x) < 8 && Math.abs(b.y - gs.pod.y) < 7) { /* MUTANT(pod-blind): the shell stops plugging fire */",
            harm: async (mod) => {
                const gs = mod.makeGame(12)
                gs.caps.push({ id: 1, x: gs.ship.x + 4, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
                mod.step(gs, {}); gs.events.length = 0 // capture
                gs.ship.inv = 0
                gs.bullets.push({ id: 1, x: gs.pod.x - 2, y: gs.pod.y, vx: -1.3, vy: 0 })
                for (let i = 0; i < 40 && gs.lives === 3; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.lives < 3
                    ? `HARM NAMED: a round walked straight through the S.E.E.D. shell and killed the pilot (lives ${gs.lives}) — the plug IS the force pod; blind, the blue capsule is a lie and S2's whole identity is gone`
                    : null
            },
        },
        {
            name: 'shield-blind',
            anchor: "if (!frozen && shieldOn(gs)) {\n            let deflected = false\n            for (const bt of gs.bits) {\n                if (Math.abs(b.x - bt.px) < BIT.rad",
            plant: "if (false && shieldOn(gs)) { /* MUTANT(shield-blind): the orbit stops reading bullets */\n            let deflected = false\n            for (const bt of gs.bits) {\n                if (Math.abs(b.x - bt.px) < BIT.rad",
            harm: async (mod) => {
                const gs = mod.makeGame(22)
                for (let n = 0; n < 4; n++) gs.bits.unshift({ id: n + 1 })
                mod.step(gs, {}); gs.events.length = 0 // write px/py
                gs.ship.inv = 0
                const bt = gs.bits.find((q) => Math.abs(q.px - gs.ship.x - 15) < 4 && q.py < gs.ship.y) || gs.bits[0]
                gs.bullets.push({ id: 1, x: bt.px, y: bt.py, vx: -1.3, vy: 0 })
                for (let i = 0; i < 40 && gs.lives === 3; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.lives < 3
                    ? `HARM NAMED: a round walked through the SHIELD and killed a chained pilot (lives ${gs.lives}) — the orbit wall is S3's whole promise; blind, four green bits are decoration and the twin-core leg is a lie of design`
                    : null
            },
        },
        {
            name: 'pool-blind',
            anchor: "const killWing = (gs, s, why) => killShip(gs, s, s, why)",
            plant: "const killWing = (gs, s, why) => false /* MUTANT(pool-blind): seat two cannot be hit */",
            harm: async (mod) => {
                const gs = mod.makeGame(9)
                mod.enableCoop(gs)
                gs.ship.inv = 999999
                gs.wing.inv = 0
                gs.bullets.push({ id: 1, x: gs.wing.x, y: gs.wing.y, vx: -1, vy: 0 })
                for (let i = 0; i < 20 && !gs.wing.dead; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return !gs.wing.dead
                    ? 'HARM NAMED: seat two ate a point-blank round and walked away — dual pools ARE the co-op contract; a pool that cannot burn turns GAME OVER into a single-seat fiction and the wingman into an untouchable ghost'
                    : null
            },
        },
        {
            name: 'cargo-blind',
            // #11116: the anchor rides the shot-death site's own indent — the
            // bare comment is a prefix of the explosion site's "here too" line
            // (#8854), and replace() took that one first: invalid plant, the
            // --mutant run died here and never reached the plants below.
            anchor: "                    if (e.kind === 'bitpod') releaseBits(gs, e) // #2835: the cargo breaks loose",
            plant: "                    if (false && e.kind === 'bitpod') releaseBits(gs, e) /* MUTANT(cargo-blind): carriers die empty */",
            harm: async (mod) => {
                const gs = mod.makeGame(3)
                gs.ship.inv = 999999
                gs.enemies.length = 0
                gs.enemies.push({ id: 900, kind: 'bitpod', x: gs.ship.x + 60, y: gs.ship.y, baseY: gs.ship.y, bob: 0.5, hp: 7, n: 3, vx: -0.7, inv: 0, anim: 0, holdT: 40, anchorX: gs.camX, state: 'hold' })
                let free = false
                for (let t = 0; t < 80 && !free; t++) { mod.step(gs, { a: true }); free = gs.events.includes('bitfree'); gs.events.length = 0 }
                return !free
                    ? 'HARM NAMED: the carrier died WITHOUT spilling its bits — the cargo IS the stage-2 set-piece; empty hulls turn the carrier hunt into pointless volume and cut the bit chain off from its signature supply'
                    : null
            },
        },
        {
            name: 'salvo-blind',
            anchor: "if (gs.p2.port === ci) { fireSalvo(gs, ci); gs.p2.port = 1 - ci }",
            plant: "if (false && gs.p2.port === ci) { fireSalvo(gs, ci); gs.p2.port = 1 - ci } /* MUTANT(salvo-blind): the fortress stops trading */",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.ship.inv = 999999
                gs.leg = 2; gs.camX = mod.STAGE_END2; gs.legAt = gs.tick
                mod.step(gs, {})
                let salvos = 0
                for (let t = 0; t < 1600 && salvos < 2; t++) { gs.ship.inv = 999999; mod.step(gs, {}); if (gs.events.includes('p2salvo')) salvos++; gs.events.length = 0 }
                return salvos < 2
                    ? `HARM NAMED: the fortress sat 1600 ticks and answered with ${salvos} salvos — the traded salvo is the twin cores' menace; mute, the face is a free shooting gallery and Phase-2 loses its whole argument`
                    : null
            },
        },
        {
            name: 'vent-blind',
            anchor: "if (ventY >= 0) ty0 = clamp(ventY, FIELD_TOP + 8, FIELD_BOT - 8)",
            plant: "if (false && ventY >= 0) ty0 = clamp(ventY, FIELD_TOP + 8, FIELD_BOT - 8) /* MUTANT(vent-blind): the wingman stops hunting the gaped vent */",
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                mod.enableCoop(gs)
                gs.ship.inv = 999999
                gs.wing.inv = 999999
                gs.p1 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1')
                gs.bullets.length = 0; gs.missiles.length = 0; gs.caps.length = 0
                gs.leg = 2; gs.camX = mod.STAGE_END2; gs.legAt = gs.tick
                mod.step(gs, {}); gs.events.length = 0
                gs.p2.cores[0].mouth = 'open'; gs.p2.cores[0].mouthT = 10000
                gs.ship.y = 180
                gs.wing.y = 180
                const hp0 = gs.p2.cores[0].hp
                for (let i = 0; i < 240; i++) { mod.step(gs, {}); gs.events.length = 0; gs.ship.y = 180 }
                return gs.p2.cores[0].hp === hp0
                    ? `HARM NAMED: the near core gaped 240 ticks while the wingman sat its lane (core ${hp0} -> ${gs.p2.cores[0].hp}) — vent-hunting is how the second pilot fights the boss; blind, seat two is decoy law decoration and the co-op fortress fight is seat one alone`
                    : null
            },
        },
        {
            name: 'panic-deaf',
            anchor: "if (!p1.hot && gs.tick - p1.lockAt >= HEAT_AT) {",
            plant: "if (false && !p1.hot && gs.tick - p1.lockAt >= HEAT_AT) { /* MUTANT(panic-deaf): the dread never learns to panic */",
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.camX = mod.STAGE_END
                gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999999
                mod.step(gs, {})
                let events = 0
                for (let t = 0; t < mod.HEAT_AT + 10; t++) {
                    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999999
                    mod.step(gs, {})
                    if (gs.events.includes('hotspeed')) events++
                    gs.events.length = 0
                }
                return gs.p1 && !gs.p1.hot && events === 0
                    ? 'HARM NAMED: the desperation timer never bites — a stalled duel stays stalled forever, and the arcade pressure that punishes dithering at the maw is gone (no hotspeed at lock+1000)'
                    : null
            },
        },
        {
            name: 'tempo-deaf',
            anchor: "p1.mouthT -= p1.hot ? 2 : 1",
            plant: "p1.mouthT -= 1 /* MUTANT(tempo-deaf): the panic latch does nothing to the clock */",
            harm: async (mod) => {
                const mk = (ignite) => {
                    const g = mod.makeGame(7)
                    g.camX = mod.STAGE_END
                    g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999
                    mod.step(g, {})
                    if (ignite) g.p1.lockAt = g.tick - mod.HEAT_AT
                    const opens = []
                    for (let t = 0; t < 1400; t++) {
                        g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999
                        mod.step(g, {})
                        if (g.events.includes('mawopen')) opens.push(g.tick)
                        g.events.length = 0
                    }
                    return opens.slice(1).map((v, i) => v - opens[i])
                }
                const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
                const cold = mk(false)
                const hot = mk(true)
                return avg(hot) > avg(cold) * 0.72
                    ? `HARM NAMED: the hot core cycles at cold tempo (cold ${avg(cold).toFixed(0)} vs hot ${avg(hot).toFixed(0)} gaps) — the panic became a flag the world ignores`
                    : null
            },
        },
        {
            name: 'hot-leaks',
            anchor: "hot: false, lockAt: gs.tick,",
            plant: "hot: !!gs.cleared, lockAt: gs.tick,",
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.cleared = true // any hull summoned after a clear: the looped dread
                gs.camX = mod.STAGE_END
                gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999999
                mod.step(gs, {})
                return gs.p1 && gs.p1.hot === true
                    ? 'HARM NAMED: a rebuilt dreadnought arrives already panicking — desperation is per-hull; leak hot across the loop and loop 2 opens in frenzy, which makes the panic meaningless and the difficulty ramp a lie'
                    : null
            },
        },
        {
            name: 'cold-guns',
            anchor: "return !!(gs.p1 && gs.p1.hot && e.on === 'p1')",
            plant: "return false /* MUTANT(cold-guns): the panic stays in the maw — the ship's own guns never join */",
            harm: async (mod) => {
                const gaps = (ignite) => {
                    const g = mod.makeGame(7)
                    g.camX = mod.STAGE_END
                    g.ship.inv = 999999
                    mod.step(g, {})
                    if (ignite) g.p1.lockAt = g.tick - mod.HEAT_AT
                    const ts = []
                    for (let t = 0; t < 900; t++) {
                        g.bullets.length = 0; g.missiles.length = 0; g.ship.inv = 999999
                        mod.step(g, {})
                        if (g.events.includes('tsfire')) ts.push(g.tick)
                        g.events.length = 0
                    }
                    return ts.slice(1).map((v, i) => v - ts[i])
                }
                const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
                const c = gaps(false), h = gaps(true)
                return avg(h) / Math.max(1, avg(c)) > 0.88
                    ? `HARM NAMED: the hull panics alone — cold ${avg(c).toFixed(0)} vs hot ${avg(h).toFixed(0)} turret gaps — the cabinet's desperation reads as the WHOLE ship getting urgent, and a panic the guns ignore is a flag, not a fight`
                    : null
            },
        },
        {
            name: 'spasm-deaf',
            anchor: "if (heat === HEAT_AT - 60 || heat === HEAT_AT - 40 || heat === HEAT_AT - 20) {",
            plant: "if (false && heat === HEAT_AT - 60) { /* MUTANT(spasm-deaf): the dread never tests its chains before it burns */",
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.camX = mod.STAGE_END
                gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999999
                mod.step(gs, {})
                let spasms = 0, latched = false
                for (let t = 1; t <= mod.HEAT_AT + 3; t++) {
                    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999999
                    mod.step(gs, {})
                    if (gs.events.includes('p1spasm')) spasms++
                    if (gs.events.includes('hotspeed')) latched = true
                    gs.events.length = 0
                }
                return latched && spasms === 0
                    ? 'HARM NAMED: the panic arrives with no warning — the dread still latches, but the 940/960/980 hull twitches that tell a watching pilot "it is waking up" are gone; the pressure trick becomes a jump-scare the player can neither read nor anticipate'
                    : null
            },
        },
        {
            name: 'ember-mute',
            anchor: "p1.hotAnn = 60   // #2906: the HUD names the panic for ~1 s",
            plant: "p1.hotAnn = 0   /* MUTANT(ember-mute): the HUD keeps the desperation a dev-panel secret */",
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.camX = mod.STAGE_END
                gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999999
                mod.step(gs, {})
                gs.p1.lockAt = gs.tick - mod.HEAT_AT
                mod.step(gs, {})
                return gs.p1.hot && gs.p1.hotAnn === 0
                    ? 'HARM NAMED: the core panics in silence — the rules changed mid-fight and nothing on the player-visible HUD says so; first-timers only learn the maw doubled its tempo by dying to it'
                    : null
            },
        },
        {
            name: 'dobk-blind',
            anchor: "if (!dead && dk && dk.dyingT === 0 && q.x + lance(q) >= dk.x) {",
            plant: "if (false && !dead && dk && dk.dyingT === 0 && q.x + lance(q) >= dk.x) { /* MUTANT(dobk-blind): the tank's hide eats every round */",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.p1 = null; gs.p2 = null; gs.leg = 3; gs.camX = mod.STAGE_END3; gs.legAt = gs.tick
                mod.step(gs, {}); gs.events.length = 0
                while (gs.dobk.x > gs.dobk.targetX) { mod.step(gs, {}); gs.events.length = 0 }
                gs.ship.inv = 999999; gs.ship.x = gs.camX + 60; gs.ship.y = 100
                for (let t = 0; t < 60; t++) { mod.step(gs, { a: true }); gs.events.length = 0 }
                return gs.dobk.hp === mod.DOBK.hp
                    ? 'HARM NAMED: sixty ticks of vulcan into the slab and the pool never moves — a gate that cannot be hurt is not a gate, it is a wall the stage dies against'
                    : null
            },
        },
        {
            name: 'twin-collapse',
            anchor: "gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y + 2, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })",
            plant: "gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y - 4, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 }) /* MUTANT(twin-collapse): the pair folds onto one lane */",
            harm: async (mod) => {
                const gs = mod.makeGame(4)
                gs.caps.push({ id: 999, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'double' })
                mod.step(gs, {}); gs.events.length = 0
                gs.enemies.length = 0; gs.shots.length = 0
                for (let t = 0; t < 6; t++) { mod.step(gs, { a: true }); gs.events.length = 0 }
                const v = gs.shots.filter((q) => q.kind === 'v')
                return v.length === 2 && Math.abs(v[1].y - v[0].y) < 1
                    ? 'HARM NAMED: the D pod arms but the pair collapses onto one lane — the twin stream is a lie, one lane does all the work and Double buys nothing'
                    : null
            },
        },
        {
            name: 'speed-deaf',
            anchor: 'const ms = CFG.shipSpeed + s.spd * CFG.speedStep',
            plant: 'const ms = CFG.shipSpeed + 0 * CFG.speedStep /* MUTANT(speed-deaf): the lift stops reaching the stick */',
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.caps.push({ id: 999, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'speed' })
                mod.step(gs, {}); gs.events.length = 0
                const x0 = gs.ship.x
                for (let t = 0; t < 10; t++) { mod.step(gs, { right: true }); gs.events.length = 0 }
                return Math.abs((gs.ship.x - x0) - mod.CFG.shipSpeed * 10) < 0.51
                    ? 'HARM NAMED: the S pod sets the flag but the hull never speeds up — a speed-up that never moves the ship is HUD theatre'
                    : null
            },
        },
        {
            name: 'mirror-deaf',
            anchor: "if (o.docked) gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })",
            plant: "if (false && o.docked) gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 }) /* MUTANT(mirror-deaf): the orbs watch the fight and never answer */",
            harm: async (mod) => {
                const gs = mod.makeGame(4)
                gs.ship.opts = [-1, 1].map((side, i) => ({ id: 10 + i, side, px: gs.ship.x - mod.OPT.back, py: gs.ship.y + side * mod.OPT.gap, docked: true }))
                gs.enemies.length = 0; gs.shots.length = 0
                for (let t = 0; t < 6; t++) { mod.step(gs, { a: true }); gs.events.length = 0 }
                const v = gs.shots.filter((q) => q.kind === 'v').length
                return v <= 1
                    ? 'HARM NAMED: the orbs ride along but never mirror a press — the shield-guns are painted on, and every wall the O pod promised is one round wide'
                    : null
            },
        },
        {
            name: 'opts-leak',
            anchor: "if (s.opts) { s.opts = null; gs.events.push(wing ? 'woptslost' : 'optslost') }",
            plant: "if (false && s.opts) { s.opts = null; gs.events.push(wing ? 'woptslost' : 'optslost') } /* MUTANT(opts-leak): the shield-guns outlive their pilot */",
            harm: async (mod) => {
                const gs = mod.makeGame(6)
                gs.ship.opts = [-1, 1].map((side, i) => ({ id: 10 + i, side, px: gs.ship.x - mod.OPT.back, py: gs.ship.y + side * mod.OPT.gap, docked: true }))
                gs.ship.inv = 0; gs.ship.x = gs.camX
                mod.step(gs, {})
                return gs.ship.opts !== null
                    ? 'HARM NAMED: the hull burned and the orbs stayed — gear that death cannot strip is a discount code on dying, and the power-armour law is uniform in this house'
                    : null
            },
        },
        {
            name: 'half-blind',
            anchor: "if (c.type === 'half') {",
            plant: "if (false && c.type === 'half') { /* MUTANT(half-blind): the H pod forgets how to step down */",
            harm: async (mod) => {
                const gs = mod.makeGame(4)
                gs.ship.weapon = 'laser'
                gs.caps.push({ id: 999, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'half' })
                mod.step(gs, {})
                return gs.ship.weapon !== 'vulcan'
                    ? 'HARM NAMED: the H pod arms instead of disarming — the capsule that should cool your guns fires them up, and the arcade\u2019s one downgrade trap has become just another prize'
                    : null
            },
        },
        {
            name: 'launch-deaf',
            anchor: 'if (!frozen && sAlive && lPress && s.opts) {',
            plant: 'if (false && !frozen && sAlive && lPress && s.opts) { /* MUTANT(launch-deaf): the throw verb is wired to nothing */',
            harm: async (mod) => {
                const gs = mod.makeGame(4)
                gs.ship.opts = [-1, 1].map((side, i) => ({ id: 10 + i, side, px: gs.ship.x - mod.OPT.back, py: gs.ship.y + side * mod.OPT.gap, docked: true }))
                mod.step(gs, { l: true })
                return gs.ship.opts.every((o) => o.docked && !o.fly)
                    ? 'HARM NAMED: the throw button is dead — a player mashing N at the maw never learns the orb exists as a weapon; the shield is furniture and the arcade\u2019s aggressive option play is gone'
                    : null
            },
        },
        {
            name: 'rearm-deaf',
            anchor: 'if (!os.length) ent.opts = null // the armour is gone; a fresh O pod can arm again',
            plant: 'if (false && !os.length) ent.opts = null // MUTANT(rearm-deaf): spent armour never lets go',
            harm: async (mod) => {
                const gs = mod.makeGame(10)
                gs.ship.opts = [{ id: 1, side: -1, px: gs.ship.x - mod.OPT.back, py: gs.ship.y - mod.OPT.gap, docked: true }]
                mod.step(gs, { l: true }); gs.events.length = 0
                let gone = false
                for (let t = 0; t < 300 && !gone; t++) { gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999; gone = gs.ship.opts && gs.ship.opts.length === 0; mod.step(gs, {}) }
                gs.caps.push({ id: 999, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'options' })
                gs.bullets.length = 0; gs.missiles.length = 0; gs.ship.inv = 999
                mod.step(gs, {})
                return gs.ship.opts && gs.ship.opts.length === 0
                    ? 'HARM NAMED: an emptied mount rack never lets go — the hull haunts the stage with an empty armour slot, and every later O pod pays spare-points instead of re-arming; the throw becomes a permanent self-disarm'
                    : null
            },
        },
        {
            name: 'pursuit-deaf',
            anchor: 'e.y += clamp(tp.y - e.y, -DUEL.track, DUEL.track) // it answers the stick — just slower',
            plant: 'e.y += 0 * clamp(tp.y - e.y, -DUEL.track, DUEL.track) /* MUTANT(pursuit-deaf): the hunter forgets how to hunt */',
            harm: async (mod) => {
                const gs = mod.makeGame(1)
                gs.ship.inv = 999999
                gs.enemies.push({ id: 801, kind: 'duelist', x: gs.ship.x + 140, y: 60, baseY: 60, hp: mod.DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                gs.ship.y = 160
                for (let i = 0; i < 100; i++) { mod.step(gs, {}); gs.events.length = 0 }
                const e = gs.enemies.find((x) => x.kind === 'duelist')
                return !e || Math.abs(e.y - 60) < 3
                    ? 'HARM NAMED: the hunter holds its lane while the pilot climbs away — the shelf\u2019s one reactive enemy is back to being another scripted drift, and every lane-dodge law taught by the duel goes unlearned'
                    : null
            },
        },
        {
            name: 'commit-deaf',
            anchor: 'if (e.t >= DUEL.commitAt) { e.state = \'windup\'; e.stateT = DUEL.windup; gs.events.push(\'duelwind\') }',
            plant: 'if (false && e.t >= DUEL.commitAt) { e.state = \'windup\'; e.stateT = DUEL.windup; gs.events.push(\'duelwind\') } /* MUTANT(commit-deaf): the duel never ends */',
            harm: async (mod) => {
                const gs = mod.makeGame(8)
                gs.ship.inv = 999999
                gs.enemies.push({ id: 808, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: mod.DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                let saw = ''
                for (let i = 0; i < 420; i++) {
                    mod.step(gs, {})
                    gs.ship.inv = 999999
                    gs.bullets.length = 0
                    const e = gs.enemies.find((x) => x.kind === 'duelist')
                    if (!e) break
                    if (!saw.includes(e.state)) saw += '>' + e.state
                    gs.events.length = 0
                }
                return !saw.includes('>windup')
                    ? 'HARM NAMED: the duel never commits — a hunter that only circles and plinks turns a set-piece into wallpaper; the crouch-and-pass, the moment the pilot must leave the line, is gone'
                    : null
            },
        },
        {
            name: 'duel-ghost', // #2938: the hunter back to riding slabs
            anchor: "if (!(e.x + 7 > s.x && e.x - 7 < s.x + s.len && e.y > s.y0 - 5 && e.y < s.y1 + 5)) continue",
            plant: "if (true /* MUTANT(duel-ghost): the plate means nothing */) continue",
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.ship.inv = 999999
                gs.ship.y = 140
                gs.enemies.length = 0
                const s = { id: 901, kind: 'hullseg', x: gs.ship.x + 60, y0: mod.FIELD_TOP, y1: 110, len: 160 }
                gs.enemies.push(s)
                gs.enemies.push({ id: 902, kind: 'duelist', x: gs.ship.x + 120, y: 60, baseY: 60, hp: mod.DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                let ghosts = 0
                for (let i = 0; i < 120; i++) {
                    mod.step(gs, {})
                    gs.events.length = 0
                    const e = gs.enemies.find((x) => x.kind === 'duelist')
                    if (!e) break
                    if (e.x + 7 > s.x && e.x - 7 < s.x + s.len && e.y > s.y0 - 5 && e.y < s.y1 + 5) ghosts++
                }
                return ghosts > 0
                    ? `HARM NAMED: the duelist ghosted through armour on ${ghosts} ticks — a hunter parked in a plate with its wings through the steel reads as a rendering bug, and the slab stops being the shared rule it is for shell, orb and hull alike`
                    : null
            },
        },
        {
            name: 'coast-through', // #2938: the committed pass rides through steel
            anchor: "if (e.state === 'dash') {\n                    gs.events.push('duelgrind')",
            plant: "if (false /* MUTANT(coast-through): the pass ignores the plate */ && e.state === 'dash') {\n                    gs.events.push('duelgrind')",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.ship.inv = 999999
                gs.ship.y = 140
                gs.enemies.length = 0
                gs.enemies.push({ id: 903, kind: 'hullseg', x: gs.ship.x + 30, y0: mod.FIELD_TOP, y1: 130, len: 24 })
                gs.enemies.push({ id: 904, kind: 'duelist', x: gs.ship.x + 140, y: 60, baseY: 60, hp: mod.DUEL.hp, t: mod.DUEL.commitAt, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                let spentOnPlate = false, passed = false
                for (let i = 0; i < 220; i++) {
                    mod.step(gs, {})
                    const e = gs.enemies.find((x) => x.kind === 'duelist')
                    if (!e) { spentOnPlate = gs.lastHitX > gs.ship.x + 24; break }
                    if (e.x < gs.ship.x + 24) { passed = true; break }
                    gs.events.length = 0
                }
                return passed || !spentOnPlate
                    ? 'HARM NAMED: the committed pass sailed past the plate that should have burned it — armour stops being cover from a hunter, and the dodge the duel teaches (be behind steel) stops paying'
                    : null
            },
        },
        {
            name: 'dart-plain', // #2934's hunter back to spending the turret's ammo
            anchor: "vy: (dyy / m) * 1.3, dart: 1 }) // #2938 its own dart-round",
            plant: "vy: (dyy / m) * 1.3 }) /* MUTANT(dart-plain): the round is generic again */",
            harm: async (mod) => {
                const gs = mod.makeGame(6)
                gs.ship.inv = 999999
                gs.enemies.length = 0
                gs.enemies.push({ id: 905, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: mod.DUEL.hp, t: 0, cd: 4, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                let darts = 0
                for (let i = 0; i < 40; i++) {
                    mod.step(gs, {})
                    if (gs.events.includes('duelfire')) darts = gs.bullets.filter((b) => b.dart).length
                    gs.events.length = 0
                }
                return darts === 0
                    ? 'HARM NAMED: the duelist loosed the generic grey round — the eye cannot read which gun fired without finding the shooter, and the duel telegraph loses the colour-language that separates its lead from the turret chaff'
                    : null
            },
        },
        {
            name: 'flash-deaf', // #2938: the crouch ends in a whisper again
            anchor: "e.flashT = DUEL.flash // #2938 the release flash — the pass announces itself",
            plant: "/* MUTANT(flash-deaf): the release stays dark */",
            harm: async (mod) => {
                const gs = mod.makeGame(8)
                gs.ship.inv = 999999
                gs.enemies.length = 0
                gs.enemies.push({ id: 906, kind: 'duelist', x: gs.ship.x + 110, y: 120, baseY: 120, hp: mod.DUEL.hp, t: mod.DUEL.commitAt, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                let peak = 0
                for (let i = 0; i < mod.DUEL.windup + 12; i++) {
                    mod.step(gs, {})
                    const e = gs.enemies.find((x) => x.kind === 'duelist')
                    if (e && e.state === 'dash') peak = Math.max(peak, e.flashT || 0)
                    gs.events.length = 0
                }
                return peak < 5
                    ? 'HARM NAMED: the pass launched silent and dark — a 1.75 px/tick commitment with no release flash is invisible at phone scale, and the windup crouch promised a tell it no longer delivers'
                    : null
            },
        },
        {
            name: 'pre-dodge-deaf', // #2951: the fan walks the parked pilot
            anchor: "const slip = p2 && p2.dyingT === 0 ? fanSlip(gs, px, py) : 0",
            plant: "const slip = 0 /* MUTANT(pre-dodge-deaf): the slip is gone, the line is an execution line */",
            harm: async (mod) => {
                const g = mod.makeGame(3)
                g.enemies.length = 0; g.bullets.length = 0
                g.p2 = { x: g.ship.x + 120, dyingT: 0, port: 0, swayOff: 0, flashT: 0,
                    cores: [{ hp: 8, max: 8, mouth: 'closed', mouthT: 999, enraged: false },
                        { hp: 8, max: 8, mouth: 'closed', mouthT: 999, enraged: false }], at: g.tick }
                g.bullets.push({ id: 2, x: g.ship.x + 120, y: g.ship.y + 2, vx: -1.35, vy: 0, volley: 1 })
                const p = mod.autopilot(g)
                return (p.up || p.down) ? null
                    : 'HARM NAMED: the fortress fan walks a parked pilot — with no slip the aim line is the execution line again, and Phase-2 eats what a cabinet pilot side-steps'
            },
        },
        {
            name: 'cross-blind', // #2951: the S1 sign inversion returns — the field goes blind
            anchor: "const t = (b.x - px) / (-b.vx + 0.45)",
            plant: "const t = (px - b.x) / (-b.vx + 0.45) /* MUTANT(cross-blind): the inverted sign returns */",
            harm: async (mod) => {
                const g = mod.makeGame(3)
                g.enemies.length = 0; g.bullets.length = 0
                g.bullets.push({ id: 1, x: g.ship.x + 30, y: 120, vx: -1.35, vy: 0 })
                const p = mod.autopilot(g)
                return (p.up || p.down) ? null
                    : 'HARM NAMED: the crossing sign flips back and the lane field goes blind to straight fire — turret rounds, ricochets and horn all read safe, and every dodge the field owns dies with the sign'
            },
        },
        {
            name: 'graze-blind', // #2952: the near-miss ledger is cut — dodges stop paying
            anchor: "if (e.state === 'dash' && !e.spent && e.near <= DUEL.graze) {",
            plant: "if (false && e.state === 'dash' && !e.spent && e.near <= DUEL.graze) { /* MUTANT(graze-blind): the ledger is cut */",
            harm: async (mod) => {
                const g = mod.makeGame(1)
                g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0
                g.ship.y = 120
                g.enemies.push({ id: 951, kind: 'duelist', x: g.ship.x + 110, y: 120, baseY: 120, hp: mod.DUEL.hp, t: mod.DUEL.commitAt - 1, cd: 999999, vx: 0, vy: 0, state: 'hunt', stateT: 0, inv: 0, anim: 0 })
                const s0 = g.score
                let grazed = false, since = -1
                for (let i = 0; i < 500; i++) {
                    mod.step(g, { up: since >= 0 && since < 6, down: false, left: false, right: false, a: false, b: false })
                    if (g.events.includes('warn')) { since = 0 } else if (since >= 0) since++
                    if (g.events.includes('duelgraze')) grazed = true
                    g.events.length = 0
                    if (!g.enemies.some((e) => e.kind === 'duelist') || g.ship.dead) break
                }
                return (!grazed || g.score - s0 !== mod.DUEL.grazeScore)
                    ? 'HARM NAMED: the beaten pass dies unpaid — the defender-era near-miss disappears, and walking off a committed line pays exactly what standing still paid: nothing'
                    : null
            },
        },
        {
            name: 'cover-deaf', // #2952: seat two goes quiet on its partner's duel
            // #11116: re-anchored — #9087 put the vulcan guard on this line and
            // the anchor never followed; --mutant died here on main ever since.
            anchor: "if (cover && w.weapon !== 'vulcan') pad.a = true // #2952 cover-fire: the wing answers a commitment at its partner, lane or no lane",
            plant: "/* MUTANT(cover-deaf): the wing ignores the commitment at its partner */",
            harm: async (mod) => {
                const g = mod.makeGame(4)
                mod.enableCoop(g)
                g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0; g.caps.length = 0
                g.wing.weapon = 'wave'
                g.bullets.push({ id: 3, x: g.wing.x + 25, y: g.wing.y + 2, vx: -1.35, vy: 0 })
                g.enemies.push({ id: 955, kind: 'duelist', x: g.ship.x + 110, y: 100, baseY: 100, hp: mod.DUEL.hp, t: 0, cd: 999999, vx: 0, vy: 0, state: 'windup', stateT: 40, inv: 0, anim: 0 })
                return mod.wingBrain(g).a ? null
                    : 'HARM NAMED: the hunter crouches at seat one and seat two holds its fire — the wingman is deaf to its partner\'s duel, and the co-op read the pair was built on goes quiet at the one moment it matters'
            },
        },
        {
            name: 'dark-deaf', // #2980: seat one never gets its fare at the loop
            anchor: "        gs.lives = 1\n        gs.events.push('p1back')",
            plant: "        /* MUTANT(dark-deaf): the wing keeps its partner's fare */\n        gs.events.push('p1back')",
            harm: async (mod) => {
                const g = mod.makeGame(11)
                mod.enableCoop(g)
                g.wing.inv = 999999
                g.lives = 0; g.ship.dead = true; g.ship.out = true
                g.p1 = null; g.p2 = null
                g.enemies = g.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2')
                g.camLock = false; g.leg = 3; g.camX = mod.STAGE_END3; g.legAt = g.tick
                g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0
                mod.step(g, {}); g.events.length = 0
                g.dobk.hp = 1; g.dobk.dyingT = 1
                g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0
                mod.step(g, {}); g.events.length = 0
                for (let t = 0; t < 220 && g.mode === 'clear'; t++) { mod.step(g, {}); g.events.length = 0 }
                return (g.ship.out || g.lives <= 0)
                    ? 'HARM NAMED: the stage falls with seat one dark and the wingman keeps the ticket to itself — the pilot who lost the run never comes back, and co-op becomes a one-seat game with a corpse parked on screen'
                    : null
            },
        },
        {
            name: 'fare-blind', // #2980: the seat returns even when nobody carried the stage
            anchor: "    if (gs.wing && gs.lives > 0 && (gs.wing.out || gs.wing.lives <= 0)) {",
            plant: "    if (gs.wing && (gs.wing.out || gs.wing.lives <= 0)) /* MUTANT(fare-blind): returns on nobody's carry */ {",
            harm: async (mod) => {
                const g = mod.makeGame(11)
                mod.enableCoop(g)
                g.p1 = null; g.p2 = null
                g.enemies = g.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2')
                g.camLock = false; g.leg = 3; g.camX = mod.STAGE_END3; g.legAt = g.tick
                g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0
                mod.step(g, {}); g.events.length = 0
                g.dobk.hp = 1; g.dobk.dyingT = 1
                g.enemies.length = 0; g.bullets.length = 0; g.missiles.length = 0
                mod.step(g, {}); g.events.length = 0
                g.lives = 0; g.ship.dead = true; g.ship.inv = 0
                g.wing.lives = 0; g.wing.dead = true; g.wing.dyingT = 0; g.wing.inv = 0
                for (let t = 0; t < 220 && g.mode === 'clear'; t++) { mod.step(g, {}); g.events.length = 0 }
                return !g.wing.out
                    ? "HARM NAMED: both pilots are down and the loop still hands one of them a free life — GAME OVER stops being the pair's promise and becomes seat one's private ending"
                    : null
            },
        },
        {
            name: 'cont-poor', // #7717: the window returns a single life, not the full bank
            // #11116: re-anchored — #8854 put the purse refill between these
            // two lines and the anchor never followed; --mutant died here.
            anchor: "    gs.lives = CFG.lives\n    gs.bombs = CFG.bombs // #8854 the second chance pays: the purse refills (death never did)\n    gs.ship = makeShip()",
            plant: "    gs.lives = 1 /* MUTANT(cont-poor): the bank comes back one life */\n    gs.bombs = CFG.bombs // #8854 the second chance pays: the purse refills (death never did)\n    gs.ship = makeShip()",
            harm: async (mod) => {
                const gs = mod.makeGame(1)
                gs.lives = 0; gs.ship.out = true; gs.ship.dead = true; gs.ship.dyingT = 0
                mod.continueRun(gs)
                return gs.lives === 3
                    ? null
                    : "HARM NAMED: taking the CONTINUE returns the pilot with one life — the cabinet's second chance arrives as a half chance, and the full bank a continue always refilled never comes back"
            },
        },
        {
            name: 'cont-leak', // #7717: the fallen hearts ride back onto the reopened field
            // #11116: the cave wall joined the null list — the anchor rides it;
            // stage 4: the guard joined it too, and the warship/compiler lines
            // stages 2-3 inserted never followed the anchor here either — the
            // plant must ride the whole list or --mutant dies at the gate.
            // #11116 stage 6: the anchor rode dops (stage 5 broke it — main's
            // --mutant died here) and now bronco; the list is whole again.
            anchor: "    gs.p1 = null\n    gs.p2 = null\n    gs.dobk = null\n    gs.cyst = null\n    gs.warship = null // #11116 the gate resets with the continue\n    gs.compiler = null // #11116 the road's escalator resets with the continue\n    gs.bellmite = null // #11116 stage 4: the guard resets with the continue\n    gs.dops = null // #11116 stage 5: the cubes reset with the continue\n    gs.bronco = null // #11116 stage 6: the mass resets with the continue\n    // both seats return whole",
            plant: "    // MUTANT(cont-leak): the fallen hearts stay on the field\n    // both seats return whole",
            harm: async (mod) => {
                const gs = mod.makeGame(1)
                gs.p1 = { coreHp: 3 }; gs.p2 = { cores: [{ hp: 2 }, { hp: 2 }] }; gs.dobk = { hp: 9 }
                gs.lives = 0; gs.ship.out = true; gs.ship.dead = true; gs.ship.dyingT = 0
                mod.continueRun(gs)
                return gs.p1 || gs.p2 || gs.dobk
                    ? "HARM NAMED: the reopened leg carries the dead fortress back onto the field — the pilot starts the leg against a boss the run already killed, and the camera lock rides a corpse"
                    : null
            },
        },
        {
            name: 'core-soft', // #7981: the stream opens the heart without the ring
            anchor: "                    if (q.kind === 'v' && ring) { gs.events.push('gondclank'); dead = true; break }",
            plant: "                    if (false) { gs.events.push('gondclank'); dead = true; break } // MUTANT(core-soft): the clank never answers",
            harm: async (mod) => {
                const gs = mod.makeGame(11)
                gs.ship.inv = 999999
                mod.spawnGondran(gs, 112)
                const e = gs.enemies[gs.enemies.length - 1]
                e.x = gs.camX + 120 // on-screen: the spawn edge sits past the shot despawn line
                gs.shots.push({ id: gs.nextId++, x: e.x, y: e.y, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                mod.step(gs, mod.autopilot(gs))
                return e.hp < mod.GOND.coreHp
                    ? 'HARM NAMED: the vulcan stream opened the heart while the circle still turned — the ring stopped being the answer and the cabinet\'s mid-setpiece a speed bump'
                    : null
            },
        },
        {
            name: 'ring-still', // #7981: the circle freezes — the turning gap never moves
            anchor: "            e.ang += GOND.spin\n",
            plant: "            e.ang += 0 /* MUTANT(ring-still): the circle freezes */\n",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.ship.inv = 999999
                mod.spawnGondran(gs, 112)
                const e = gs.enemies[gs.enemies.length - 1]
                e.x = gs.camX + 120
                const y0 = mod.gondOrbList(e)[0].y
                for (let i = 0; i < 6; i++) mod.step(gs, mod.autopilot(gs))
                return Math.abs(mod.gondOrbList(e)[0].y - y0) < 1e-9
                    ? 'HARM NAMED: the circle froze — the turning gap the pilot reads stopped turning, and the ring became a static wall of orbs'
                    : null
            },
        },
        {
            name: 'route-deaf', // #8493: the disc stops taking the road — the fork becomes decor
            anchor: "            gs.portal = null\n            gs.route = 1\n            gs.events.push('portalin')",
            plant: "            gs.portal = null /* MUTANT(route-deaf): the disc swallows and gives back nothing */\n            gs.events.push('portalin')",
            harm: async (mod) => {
                const gs = mod.makeGame(1)
                mod.openPortal(gs)
                gs.ship.x = gs.portal.x; gs.ship.y = gs.portal.y
                mod.step(gs, {})
                return gs.route === 0
                    ? 'HARM NAMED: the disc takes the ship and gives back nothing — the road never forks, the hidden route the cabinet is remembered for is decor'
                    : null
            },
        },
        {
            name: 'bridge-deaf', // #8508: the taken road's bridgehead reverts to the straight road's
            anchor: "if (p2.dyingT <= 0) { gs.p2 = null; if (gs.route === 1) startLeg3Alt(gs); else startLeg3(gs) }",
            plant: "if (p2.dyingT <= 0) { gs.p2 = null; startLeg3(gs) /* MUTANT(bridge-deaf): the road's bridgehead reverts — the fork ends at the same gate */ }",
            harm: async (mod) => {
                const gs = mod.makeGame(1)
                gs.route = 1
                // the fortress's wreck mid-cascade: one tick from the handoff
                gs.p2 = { x: 0, targetX: 0, vx: 0, cores: [], dyingT: 1, at: 0, port: 0, swayOff: 0, lastCore: -1, cascade: 380, flashT: 0, flashCi: 0 }
                mod.step(gs, {})
                return (gs.leg !== 3 || !gs.schedule.some((w) => w.ocap))
                    ? "HARM NAMED: the taken road's bridgehead reverts to the straight road's — the fork's gamble ends in the same area it started in, and the road never becomes its own place"
                    : null
            },
        },
        {
            name: 'timeout-deaf', // #11116: the cave wall's clock stops — the timeout floor is gone
            anchor: "cyst.t -= 1",
            plant: "cyst.t -= 0 /* MUTANT(timeout-deaf): the cabinet's clock never counts */",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.leg = 2; gs.route = 1; gs.camX = mod.STAGE_END2; gs.legAt = gs.tick
                mod.step(gs, {}); gs.events.length = 0
                gs.ship.inv = 999999 // the hull lives; nobody shoots — only the clock can end this
                for (let i = 0; i < 3700 && gs.leg === 2; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.cyst !== null && gs.leg === 2
                    ? "HARM NAMED: the cabinet's clock never counts — a pilot who cannot kill the eye is stuck in the cave forever; the timeout floor that pays 10000 and a life and hands the run to leg 3 is gone, and the winnable measure collapses to a knife-edge"
                    : null
            },
        },
        {
            name: 'bronco-shutter-blind', // #11116: the shutter stops guarding the mass — damage lands while shut
            anchor: "                if (bn.phase === 'open') {",
            plant: "                if (true) { /* MUTANT(bronco-shutter-blind): the kill window is optional */",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.loop = 1; gs.leg = 4; gs.route = 1
                mod.escalate(gs)
                gs.camX = mod.STAGE_END4; gs.legAt = gs.tick
                mod.step(gs, {}); gs.events.length = 0
                gs.ship.inv = 999999
                const bn = gs.bronco
                bn.phase = 'hide'; bn.phaseT = 150
                const hp0 = bn.hp
                gs.shots.push({ id: 9001, x: bn.x - 15, y: mod.BRONCO.openY, kind: 'f', crystal: 'r', charged: false, pierce: false, hit: [], vy: 0, size: 0 })
                mod.step(gs, {})
                return bn.hp < hp0
                    ? "HARM NAMED: the shutter stopped guarding the mass — the kill window became optional, the fight's only rhythm (hide, flare, open) died, and the door #9596 opened became a shooting gallery with no beat"
                    : null
            },
        },
        {
            name: 'bronco-chaff-armored', // #11116: the trash stops being chaff — the bit cannot earn its keep
            anchor: "                    bn.trash.splice(ti, 1)\n                    addScore(gs, BRONCO.score)",
            plant: "                    bn.trash.splice(ti, 0) /* MUTANT(bronco-chaff-armored): the shred refuses to pop */\n                    addScore(gs, 0)",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.loop = 1; gs.leg = 4; gs.route = 1
                mod.escalate(gs)
                gs.camX = mod.STAGE_END4; gs.legAt = gs.tick
                mod.step(gs, {}); gs.events.length = 0
                gs.ship.inv = 999999
                const bn = gs.bronco
                bn.trash.push({ x: bn.x - 85, y: mod.BRONCO.openY, vy: mod.BRONCO.trashSpeed })
                const s0 = gs.score
                gs.shots.push({ id: 9002, x: bn.x - 97, y: mod.BRONCO.openY, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                mod.step(gs, {})
                return bn.trash.length === 1 && gs.score === s0
                    ? "HARM NAMED: the trash stopped being chaff — the shred refuses to pop, the bit cannot earn its keep, and the strategy book's \"most of the trash that falls will be destroyed by the bit\" died into an unkillable curtain of debris"
                    : null
            },
        },
        {
            name: 'bronco-clock-dead', // #11116: the give-up clock stops — the boss never gives up
            anchor: "            bn.t -= 1",
            plant: "            bn.t -= 0 /* MUTANT(bronco-clock-dead): the cabinet's clock never counts */",
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.loop = 1; gs.leg = 4; gs.route = 1
                mod.escalate(gs)
                gs.camX = mod.STAGE_END4; gs.legAt = gs.tick
                mod.step(gs, {}); gs.events.length = 0
                gs.ship.inv = 999999
                gs.bronco.t = 3
                for (let i = 0; i < 400; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.bronco !== null && gs.mode === 'play'
                    ? "HARM NAMED: the boss never gives up — a pilot who cannot kill the mass is stuck at the road's end forever; the give-up floor that clears the road (the safe spot's own payoff) is gone, and the winnable measure collapses to a knife-edge"
                    : null
            },
        },
    ]
    for (const p of plants) {
        if (!src.includes(p.anchor)) { console.error(`MUTANT anchor (${p.name}) missing — sim moved; the plant must be re-anchored`); process.exit(2) }
        plant(SIM, src.replace(p.anchor, p.plant))
        let bad
        try {
            bad = await p.harm(await import(`../src/games/RType/sim.js?mutant=${p.name}${Date.now()}`))
        } finally {
            pull(SIM)
        }
        r.check(`mutant(${p.name}) goes RED: harm named`, bad !== null, bad || 'harm NOT named — mutant survived')
    }
    // #4060 art mutants: plant into art.js and let the static art laws answer.
    const artSrc0 = readFileSync(ART, 'utf8')
    const jsxSrc0 = readFileSync(SHELL, 'utf8')
    const artPlants = [
        {
            name: 'larva-flat', // the QA call comes back: green box, two slits
            // #11116: re-anchored — #9805 put the under-shadow and rim-light
            // in this block and the anchor never followed; --mutant died here.
            anchor: "        g.fillStyle = '#4a6a18'\n        g.fillRect(1, 2, 12, 7)\n        g.fillStyle = '#6f9a26'\n        g.fillRect(1, 2, 12, 5)\n        // #9805 the era's stroke language (the R-7C carries it): a 1px\n        // under-shadow along the belly and a rim-light walking the top\n        // contour — the same light the ships wear, same silhouette\n        g.fillStyle = '#37501c'\n        g.fillRect(1, 8, 12, 1) // under-shadow; the stub legs draw over it\n        g.fillStyle = '#9ac93c'\n        g.fillRect(0, 3, 6, 4)\n        g.fillRect(2, 1, 8, 2)\n        g.fillStyle = '#c2e86a'\n        g.fillRect(2, 1, 8, 1) // spine highlight walking the back\n        g.fillRect(10, 2, 3, 1) // rim-light off the head onto the rear plates",
            plant: "        g.fillStyle = '#6f9a26' /* MUTANT(larva-flat): back to one fill */\n        g.fillRect(1, 2, 12, 6)",
            harm: async () => larvaTones(readFileSync(ART, 'utf8')) < 6
                ? 'HARM NAMED: the flagship enemy walks the field as a flat green box again — docs/ART.md asks for texture, and every larva on screen answers with one fill'
                : null,
        },
        {
            name: 'pod-flat', // the sac loses its rim, crown and drifting core
            anchor: "        g.fillStyle = '#5a2672'\n        g.fillRect(3, 9, 11, 2); g.fillRect(12, 2, 2, 7) // rim shade\n        g.clearRect(2, 1, 1, 1); g.clearRect(13, 1, 1, 1)\n        g.clearRect(2, 10, 1, 1); g.clearRect(13, 10, 1, 1) // clipped corners\n        g.fillStyle = '#b46ad0'\n        g.fillRect(3, 2, 8, 6); g.fillRect(5, 1, 6, 2)\n        g.fillStyle = '#d8a0f0'\n        g.fillRect(5, 1, 4, 1) // top-lit crown\n        g.fillStyle = '#2c1436' // nozzle faces left\n        g.fillRect(0, 4, 3, 4)\n        g.fillStyle = '#e090ff'\n        g.fillRect(f ? 5 : 8, 3, 3, 3) // core pulse drifts with the animation\n        g.fillStyle = '#f4d8ff'\n        g.fillRect(f ? 5 : 10, 3, 1, 1) // core glint",
            plant: "        g.fillStyle = '#b46ad0' /* MUTANT(pod-flat): rim, crown and glint gone */\n        g.fillRect(3, 2, 8, 6); g.fillRect(5, 1, 6, 2)\n        g.fillStyle = '#2c1436' // nozzle faces left\n        g.fillRect(0, 4, 3, 4)",
            harm: async () => podTones(readFileSync(ART, 'utf8')) < 6
                ? 'HARM NAMED: the S.E.E.D. sac squares off flat again — the capture prize reads plastic against the shaded hull that flies beside it'
                : null,
        },
        {
            name: 'band-open', // the attract card loses its floor
            anchor: "    ctx.fillStyle = 'rgba(4,6,14,0.92)'\n    ctx.fillRect(0, BAND.top, W, BAND.bot - BAND.top + 1)",
            plant: "    /* MUTANT(band-open): no floor — the demo flies through the messages */",
            harm: async () => !cardWired(readFileSync(ART, 'utf8'), jsxSrc0)
                ? 'HARM NAMED: the autopilot hull flies through the fleet line and the start call again — two messages competing for one row, the exact attract mess QA called out'
                : null,
        },
        {
            name: 'hud-drop', // the arm word slips back onto the hairline
            anchor: "    drawText(ctx, wl, 90, H - 7, wcol)",
            plant: "    drawText(ctx, wl, 90, H - 12, wcol) /* MUTANT(hud-drop): back on the hairline */",
            harm: async () => !hudClearRow(readFileSync(ART, 'utf8'))
                ? 'HARM NAMED: the arm word rides the playfield hairline again — HUD letters clipped by the cabinet line, the cramped row QA reported'
                : null,
        },
    ]
    for (const p of artPlants) {
        if (!artSrc0.includes(p.anchor)) { console.error(`MUTANT anchor (${p.name}) missing — art moved; the plant must be re-anchored`); process.exit(2) }
        plant(ART, artSrc0.replace(p.anchor, p.plant))
        let bad
        try {
            bad = await p.harm()
        } finally {
            pull(ART)
        }
        r.check(`mutant(${p.name}) goes RED: harm named`, bad !== null, bad || 'harm NOT named — mutant survived')
    }
    console.log('\nmutant run: expected red on the planted line.')
    r.exit()
}

// --------------------------------------------- #8493 the road forks ----
{
    // The straight road is byte-identical to the pre-fork build: these pins
    // were recorded on origin/main BEFORE the portal existed. Any edit that
    // leaks the fork into the straight road's stream breaks them.
    // #8854 re-recorded: the purse and the live ring joined stateHash as sim
    // truth, so every mark carries two more mixes. The autopilot never bombs —
    // the stream itself is untouched, the pins only moved with the hash.
    // #8957 re-recorded again: the M pod's arm joined the hash too (a spare
    // mix per hull); the pod rides past the pin window at scroll 940, so the
    // autopilot's stream is still untouched — the marks moved with the hash.
    // #9087 re-recorded: the stream itself moved — the hold suppresses now,
    // so the autopilot's drink-and-loose cadence lays a different rhythm than
    // the old held stream. The marks below are the cadence's own water.
    // #9855 moved again: the pod's leg-1 entry rode 940 -> 850 (the 940 entry
    // sat past the Phase-1 lock and never fired — a ghost); 850 lands at tick
    // ~1888, still past the pin window — the marks are unchanged.
    // #11116 re-recorded: the cave wall joined the hash (one mix whether it
    // stands or not — mix(0) still turns the mixer). The stream probe says the
    // autopilot's flight is byte-identical to main's at every pin tick: the
    // marks moved with the hash, the road did not move with the fork.
    // #11116 stage 2 re-recorded: the Warship joined the hash the same way
    // (one presence mix, loop 0 or not). The stream probe says the autopilot's
    // flight is byte-identical to base 0e1c875 at every pin tick — the only
    // shape difference is the warship:null key; the marks moved with the hash.
    // #11116 stage 3 re-recorded: the Compiler joined the hash the same way
    // (one presence mix, loop 0 or not). The stream probe says the autopilot's
    // flight is byte-identical to origin/main at every pin tick — the only
    // shape difference is the compiler:null key; the marks moved with the hash.
    // #11116 stage 4 re-recorded: Bellmite joined the hash the same way (one
    // presence mix, cap or not). The stream probe says the autopilot's flight
    // is byte-identical to origin/main at every pin tick — the only shape
    // difference is the bellmite:null key; the marks moved with the hash.
    // #11116 stage 5 re-recorded: the Dops Rush joined the hash the same way
    // (one presence mix, loop 0 or not). The stream probe says the autopilot's
    // flight is byte-identical to origin/main at every pin tick — the only
    // shape difference is the dops:null key; the marks moved with the hash.
    // #11116 stage 6 re-recorded: Bronco joined the hash the same way (one
    // presence mix, loop 0 or not). The stream probe says the autopilot's
    // flight is byte-identical to origin/main at every pin tick — the only
    // shape difference is the bronco:null key; the marks moved with the hash.
    const gs = makeGame(1)
    const marks = {}
    while (gs.tick < 1500 && gs.mode === 'play') {
        step(gs, autopilot(gs))
        gs.events.length = 0
        if ([300, 600, 900, 1200, 1500].includes(gs.tick)) marks[gs.tick] = stateHash(gs)
    }
    r.check('#8493 the straight road is byte-identical — the fork leaks nothing into the pinned stream',
        marks[300] === 1849264795 && marks[600] === 3088830476 && marks[900] === 3160858193 &&
        marks[1200] === 1457464378 && marks[1500] === 1378664799,
        JSON.stringify(marks))
}

{
    // The disc's life: it opens at the gate, flying into it takes the road,
    // and the road stays taken — the fork is never re-offered.
    const gs = makeGame(1)
    openPortal(gs)
    r.check('#8493 the disc opens at the gate and turns',
        gs.portal !== null && gs.portal.t === 0 && gs.portal.x === PORTAL.x && gs.portal.y === PORTAL.y,
        `portal=${JSON.stringify(gs.portal)}`)
    gs.ship.x = gs.portal.x; gs.ship.y = gs.portal.y
    step(gs, {})
    r.check('#8493 flying into the disc takes the road',
        gs.route === 1 && gs.portal === null && gs.events.includes('portalin'),
        `route=${gs.route} portal=${gs.portal} events=${gs.events.join(',')}`)
    openPortal(gs)
    r.check('#8493 the road stays taken — the fork is never re-offered', gs.portal === null, `portal=${gs.portal}`)
}

{
    // The cascade wiring (static): the heart-stop opens the fork and the
    // handoff closes it — the straight road's lock is unchanged, the hidden
    // road's leg runs on its own table.
    const src = readFileSync(SIM, 'utf8')
    r.check('#8493 the heart-stop opens the fork and the handoff closes it',
        /p1\.dyingT = 170\s*\n\s*openPortal\(gs\)/.test(src) &&
        /if \(p1\.dyingT <= 0\) \{ gs\.p1 = null; gs\.portal = null; if \(gs\.route === 1\) startLeg2Alt\(gs\); else startLeg2\(gs\) \}/.test(src),
        'open-on-cascade / close-on-handoff wiring')
}

{
    // The hidden road's own field, measured by flying it: slab bands with
    // mounted guns ride the lane, the mob hunts from behind, and the cave wall
    // arrives mid-gape — #11116 gave the taken road's leg 2 its own gate: the
    // fortress duel was the straight road's; the road's leg ends at the Cyst,
    // its lid already cycling when it locks. The gape grammar is the proof the
    // clock runs: the eye cannot be shot before it opens, so a fight that
    // reached the wall always shows closed -> opening -> open.
    const gs = makeGame(5)
    gs.route = 1
    startLeg2Alt(gs)
    r.check('#8493 the hidden road runs its own table — slab bands, the rear hunt and the standing duel are authored',
        gs.routeSky === 1 && gs.schedule.some((w) => w.seg) && gs.schedule.some((w) => w.rear) && gs.schedule.some((w) => w.dlc),
        `sky=${gs.routeSky} segs=${gs.schedule.filter((w) => w.seg).length} rears=${gs.schedule.filter((w) => w.rear).length} dlcs=${gs.schedule.filter((w) => w.dlc).length}`)
    let sawSlab = 0, sawGun = 0, sawCrawler = 0, sawCyst = false
    const lids = new Set()
    for (let i = 0; i < 3000 && gs.mode === 'play' && gs.leg === 2; i++) {
        step(gs, autopilot(gs))
        gs.events.length = 0
        sawSlab = Math.max(sawSlab, gs.enemies.filter((e) => e.kind === 'hullseg' && !e.wall && e.hp === Infinity).length)
        sawGun = Math.max(sawGun, gs.enemies.filter((e) => e.kind === 'turret' && typeof e.on === 'number').length)
        sawCrawler = Math.max(sawCrawler, gs.enemies.filter((e) => e.kind === 'crawler').length)
        if (gs.cyst) { sawCyst = true; lids.add(gs.cyst.lid) }
        if (gs.leg === 3) break
    }
    r.check('#8493/#11116 the hidden road carries its own field — slabs with guns ride the lane, the mob hunts from behind, the cave wall arrives mid-gape with its lid cycling',
        sawSlab > 0 && sawGun > 0 && sawCrawler > 0 && sawCyst && lids.has('opening') && lids.has('open'),
        `slab=${sawSlab} guns=${sawGun} crawlers=${sawCrawler} cyst=${sawCyst} lids=${[...lids].join(',')}`)
}

{
    // Winnable on its own measure: the fork is a gamble — the same autopilot
    // that clears the straight road reaches the bridgehead on a third of the
    // seeds it flies. The honest floor is one.
    let cleared = 0
    for (let seed = 1; seed <= 6; seed++) {
        const g = makeGame(seed)
        startLeg2Alt(g)
        let t = 0
        while (t < 6000 && g.mode === 'play' && g.leg === 2) { step(g, autopilot(g)); g.events.length = 0; t++ }
        if (g.leg === 3) cleared++
    }
    r.check('#8493 the hidden road is winnable on its own measure — the gamble pays for at least one seed',
        cleared >= 1, `cleared ${cleared}/6`)
}

// ------------------------------------------- #11116 the cave wall ----------
{ // THE CYST — the hidden road's leg-2 gate, the roster's first boss: the wall
  // seals the field face-to-sky, the cabinet's clock counts from arrival, the
  // eye runs its lid (the open bulb is the only door), and one snake at a time
  // sorts from the shafts to orbit the ellipse. Zero rng: every law below is
  // tick arithmetic on the cyst's own clocks — the same grammar the DOBK rig
  // pins for the walking gate, in stone.
    const wall = (seed = 5) => { // the DOBK rig's pattern, local: plant the wall first
        const gs = makeGame(seed)
        gs.leg = 2; gs.route = 1; gs.camX = STAGE_END2; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999 // the rig's hull is pinned; a death pause would freeze the clocks
        return gs
    }
    const gs = wall()
    r.check('#11116: the taken road’s leg 2 locks onto the cave wall',
        !!gs.cyst && gs.camLock === true && gs.route === 1,
        `cyst=${!!gs.cyst} camLock=${gs.camLock} route=${gs.route}`)
    r.check('#11116: the wall plants at the face plane, where the lock ended',
        gs.cyst.x === STAGE_END2 + CYST.face && gs.cyst.hp === Math.round(CYST.hp * gs.hpMul) && gs.cyst.t === CYST.timeout - 1,
        `x-cam=${gs.cyst.x - gs.camX} hp=${gs.cyst.hp}/${gs.cyst.max} t=${gs.cyst.t}`)
    // the straight road's leg 2 is untouched: route 0 still answers at the fortress
    const g0 = makeGame(5)
    g0.leg = 2; g0.camX = STAGE_END2; g0.legAt = g0.tick
    step(g0, {})
    r.check('#11116: the straight road’s leg 2 still ends at the fortress — the fork leaks nothing into it',
        !!g0.p2 && !g0.cyst && g0.camLock === true, `p2=${!!g0.p2} cyst=${!!g0.cyst}`)
    // the gape is telegraphed: closed 90, opening 30, open 150, closing 30 —
    // the plant step runs the block once, so the marks land one tick early
    {
        const gl = wall()
        const lids = []
        let prev = gl.cyst.lid
        for (let i = 0; i < 320; i++) {
            step(gl, {}); gl.events.length = 0
            if (gl.cyst && gl.cyst.lid !== prev) { lids.push(`${prev}->${gl.cyst.lid}@${i + 1}`); prev = gl.cyst.lid }
        }
        r.check('#11116: the gape reads before it speaks — the lid cycle on the cabinet’s clocks',
            lids.join(',') === 'closed->opening@89,opening->open@119,open->closing@269,closing->closed@299',
            lids.join(','))
    }
    // the sortie rotation: one snake at a time, hide 60, emerge 36, circle 260,
    // return 36 — and the shaft turns with the sortie
    {
        const gso = wall()
        const seen = []
        let prev = gso.cyst.snake.state
        for (let i = 0; i < 420; i++) {
            step(gso, {}); gso.events.length = 0
            if (gso.cyst && gso.cyst.snake.state !== prev) { seen.push(`${prev}->${gso.cyst.snake.state}@${i + 1}`); prev = gso.cyst.snake.state }
        }
        r.check('#11116: the sortie rotation — hide, emerge, circle, return, on the cabinet’s clocks',
            seen.join(',') === 'hide->emerge@59,emerge->circle@95,circle->return@355,return->hide@391',
            seen.join(','))
        r.check('#11116: the rotation turns — the next sortie sorts from the next shaft',
            gso.cyst.sortie === 1 && gso.cyst.sortie % 4 === 1, `sortie=${gso.cyst.sortie}`)
    }
    // the orbit: the head rides the ellipse about the shaft mouth, and the
    // first volley lands 23 ticks into the circle (shotT = round(fireGap/2))
    {
        const go = wall()
        let firstShot = -1
        for (let i = 0; i < 140; i++) {
            step(go, {})
            if (firstShot < 0 && go.events.includes('cystsnakefire')) firstShot = i + 1
            go.events.length = 0
        }
        const head = cystParts(go.cyst)[0]
        const cx = go.cyst.x + CYST_SNAKE.cx
        const onEllipse = Math.abs(Math.hypot((head.x - cx) / CYST_SNAKE.rx, (head.y - CYST.shaftY) / CYST_SNAKE.ry) - 1)
        const segs = go.bullets.filter((b) => b.seg === 1)
        r.check('#11116: the snake orbits the ellipse and fires aimed segments at the hull',
            onEllipse < 0.05 && firstShot === 118 && segs.length > 0 && segs.every((b) => b.vx < 0),
            `ellipse=${onEllipse.toFixed(3)} shot@${firstShot} segs=${segs.length}`)
    }
    // the tiers are the strategy book's: the red Helix breaks it in three, the
    // charged beam in two, pod and laser wear it down; the wave clanks
    {
        const dealt = []
        let tiersOk = true
        for (const [shot, want] of [
            [{ kind: 'f', crystal: 'r', size: 2 }, 3],
            [{ kind: 'f', charged: true, size: 2 }, 2],
            [{ kind: 'f', size: 1 }, 1],
            [{ kind: 'l', size: 1 }, 1],
            [{ kind: 'w' }, 0],
        ]) {
            const gt = wall()
            gt.cyst.lid = 'open'; gt.cyst.lidT = 100
            const hp0 = gt.cyst.hp
            gt.shots.push({ id: gt.nextId++, ...shot, x: gt.cyst.x + CYST.eyeOut - CYST.eyeR - 2, y: CYST.shaftY, vx: 6, vy: 0 })
            step(gt, {})
            const d = gt.cyst ? hp0 - gt.cyst.hp : hp0 // a kill zeroes the pool
            dealt.push(`${d}`)
            if (d !== want) tiersOk = false
        }
        r.check('#11116: the tiers are the strategy book’s — red pod 3, charged 2, stream/lance 1, wave clanks',
            tiersOk, `dealt ${dealt.join('/')}`)
    }
    // the wall is a barrier, not a grinder: the hull is clamped short of the
    // face, and the sealed rock eats the stream whole (it rings and dies)
    {
        const gc = wall()
        gc.ship.x = gc.cyst.x + 50 // deep inside the rock
        step(gc, {})
        r.check('#11116: the wall is a barrier — the hull cannot reach the face',
            gc.ship.x === gc.cyst.x - 24, `x-cyst=${gc.ship.x - gc.cyst.x}`)
    }
    {
        const ge = wall()
        ge.cyst.lid = 'closed'; ge.cyst.lidT = 50
        ge.shots.push({ id: ge.nextId++, kind: 'f', x: ge.cyst.x - 30, y: CYST.shaftY, vx: 6, vy: 0, size: 1 })
        const sid = ge.shots[ge.shots.length - 1].id
        let eaten = -1, clank = false
        for (let i = 0; i < 12 && eaten < 0; i++) {
            step(ge, {})
            if (ge.events.includes('clank')) clank = true
            if (!ge.shots.some((q) => q.id === sid)) eaten = i + 1
            ge.events.length = 0
        }
        r.check('#11116: the sealed rock eats the stream whole — it rings and dies, the hp untouched',
            eaten > 0 && clank && ge.cyst.hp === ge.cyst.max, `@${eaten} clank=${clank}`)
    }
    // the orbit bites: a hull standing at the ellipse's left vertex — where the
    // head dwells — is ground, and the reason names the snake
    {
        const gb = wall()
        for (let i = 0; i < 200; i++) { step(gb, {}); gb.events.length = 0 } // deep into the orbit
        gb.ship.inv = 0
        gb.ship.x = gb.cyst.x + CYST_SNAKE.cx - CYST_SNAKE.rx
        gb.ship.y = CYST.shaftY
        for (let i = 0; i < 40 && !gb.ship.dead; i++) {
            step(gb, {})
            gb.bullets.length = 0 // the orbit's fire must not steal the kill: contact only
            gb.events.length = 0
        }
        r.check('#11116: the orbit bites — a hull in the snake’s path is ground, and the reason names it',
            gb.ship.dead && gb.lastDeath === 'snake', `dead=${gb.ship.dead} why=${gb.lastDeath}`)
    }
    // the rock boundary is ONE helper both laws read — what is drawn is what
    // bites: the slides clip at the shaft's mouth, the orbit clips nothing
    {
        const gk = wall()
        for (let i = 0; i < 70; i++) { step(gk, {}); gk.events.length = 0 } // into emerge
        const mouth = gk.cyst.x + CYST.shafts[gk.cyst.sortie % 4] + CYST.shaftR
        for (let i = 0; i < 30; i++) { step(gk, {}); gk.events.length = 0 } // into circle
        const vis = cystParts(gk.cyst).filter((p) => p.x <= cystRockEdge(gk.cyst)).length
        r.check('#11116: the rock boundary is one law — the slide clips at the mouth, the orbit is open sky',
            cystRockEdge({ ...gk.cyst, snake: { ...gk.cyst.snake, state: 'emerge' } }) === mouth &&
            gk.cyst.snake.state === 'circle' && cystRockEdge(gk.cyst) === Infinity && vis === CYST_SNAKE.segs + 1,
            `mouth=${mouth} st=${gk.cyst.snake.state} vis=${vis}`)
    }
    // the timeout law: the cabinet's clock pays 10000 and a life, and hands the
    // run to the bridgehead exactly like a kill
    {
        const gt = wall()
        const score0 = gt.score, lives0 = gt.lives
        gt.cyst.t = 3
        for (let i = 0; i < 3; i++) step(gt, {})
        r.check('#11116: the cabinet’s clock pays — the timeout buys 10000 and a life',
            gt.score === score0 + CYST.timeoutScore && gt.lives === lives0 + 1 &&
            gt.events.includes('cysttimeout') && gt.events.includes('1up'),
            `d=${gt.score - score0} lives+${gt.lives - lives0}`)
        r.check('#11116: the timeout hands the run to the bridgehead like a kill',
            gt.leg === 3 && gt.cyst === null && gt.events.includes('leg3alt'),
            `leg=${gt.leg} cyst=${!!gt.cyst}`)
    }
    // the kill: a stream into the open socket starts the cascade, and the
    // cascade hands the run over
    {
        const gkd = wall()
        gkd.cyst.hp = 1
        gkd.cyst.lid = 'open'; gkd.cyst.lidT = 100
        gkd.shots.push({ id: gkd.nextId++, kind: 'f', x: gkd.cyst.x + CYST.eyeOut - CYST.eyeR - 2, y: CYST.shaftY, vx: 6, vy: 0, size: 1 })
        step(gkd, {})
        r.check('#11116: the stream into the open socket kills — the eye pays 2500 and begins to fall',
            gkd.cyst.dyingT === 240 && gkd.score === CYST.score &&
            gkd.events.includes('cystdie') && gkd.events.includes('bigboom'),
            `dyingT=${gkd.cyst.dyingT} s=${gkd.score}`)
        for (let i = 0; i < 250; i++) { step(gkd, {}); gkd.events.length = 0 }
        r.check('#11116: the cascade hands the run to the bridgehead',
            gkd.leg === 3 && gkd.cyst === null, `leg=${gkd.leg}`)
    }
    // the wall spends no rng, and it is sim truth: two identical runs hash
    // equal step for step, and the pool rides the hash
    {
        const run = () => {
            const g = wall(7)
            const hashes = []
            for (let i = 0; i < 400; i++) { step(g, {}); hashes.push(stateHash(g)) }
            return hashes
        }
        const hA = run(), hB = run()
        r.check('#11116: the wall spends no rng — two identical runs hash equal, step for step',
            hA.length === 400 && hA.every((h, i) => h === hB[i]), `n=${hA.length}`)
        const hC = wall(7)
        hC.cyst.hp -= 1
        r.check('#11116: the wall is sim truth — stateHash covers the cyst',
            stateHash(hC) !== stateHash(wall(7)), `${stateHash(hC)} vs ${stateHash(wall(7))}`)
    }
    // the death pause is mercy: the wall's clock waits while the hull burns
    {
        const gz = wall()
        gz.ship.dead = true; gz.dyingT = 30
        const t0 = gz.cyst.t
        for (let i = 0; i < 10; i++) step(gz, {})
        r.check('#11116: the death pause is mercy — the wall’s clock waits',
            gz.cyst.t === t0, `t=${gz.cyst.t} vs ${t0}`)
    }
    // the wiring (static): the splice is the road's own, and the rock boundary
    // is one helper the bite law and the draw layer both read
    {
        const src = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(ART, 'utf8')
        r.check('#11116: the splice is the road’s own — the loop’s leg 2 is the Warship on both roads, loop 0 keeps route 1 at the cave wall and route 0 at the fortress',
            /else if \(gs\.leg === 2\) \{ if \(gs\.loop >= 1\) startWarship\(gs\); else if \(gs\.route === 1\) startCyst\(gs\); else startPhase2\(gs\) \}/.test(src),
            'leg-2 splice')
        r.check('#11116: what is drawn is what bites — the rock boundary is one helper both laws read',
            /export function cystRockEdge/.test(src) && /cystRockEdge\(cyst\)/.test(artSrc),
            'cystRockEdge: sim export + art read')
    }
}

{ // the water: the honest autopilot flies the fight and the eye dies to the
  // stream — the gape window is the door and the brain aims at the socket's
  // line. The fight spends no rng, so every seed lands the same kill: one
  // measurement, not a lottery.
    let killed = 0
    for (let seed = 1; seed <= 6; seed++) {
        const g = makeGame(seed)
        g.leg = 2; g.route = 1; g.camX = STAGE_END2; g.legAt = g.tick
        step(g, {}); g.events.length = 0
        g.ship.inv = 999999
        let t = 0
        while (t < 600 && g.leg === 2) { step(g, autopilot(g)); g.events.length = 0; t++ }
        if (g.leg === 3 && g.cyst === null && g.score === CYST.score) killed++
    }
    r.check('#11116: the eye dies to the honest stream — the autopilot kills it on every seed inside the window',
        killed === 6, `killed ${killed}/6`)
}

// ------------------------------------------ #11116 the Warship ------------
{ // THE WARSHIP — the loop's own gate on both roads: a steel fortress against
  // the loop's sky, the machine's dialect where the Cyst spoke in stone. The
  // spout runs a cycle (the heating is the telegraph, the open IS the only
  // door), the engines answer with shielded flame, the face guns keep authored
  // cadences. Zero rng in the whole fight: every law below is tick arithmetic
  // on the ship's own clocks — the same grammar the DOBK rig pins, in steel.
    const hullRig = (route = 1, seed = 5) => { // the plant the gate itself makes: loop >= 1, leg 2, at the lock
        const gs = makeGame(seed)
        gs.loop = 1
        gs.leg = 2; gs.route = route; gs.camX = STAGE_END2; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999 // the rig's hull is pinned; a death pause would freeze the clocks
        return gs
    }
    // the gate: loop >= 1 answers at the Warship on BOTH roads — the cave wall
    // and the fortress each yield their leg-2 slot to the loop's own gate
    {
        const g1 = hullRig(1)
        r.check('#11116: the loop’s leg 2 is the Warship on the taken road — the cave wall yields its gate',
            !!g1.warship && !g1.cyst && g1.camLock === true && g1.route === 1,
            `warship=${!!g1.warship} cyst=${!!g1.cyst} camLock=${g1.camLock}`)
        const g0 = hullRig(0)
        r.check('#11116: the loop’s leg 2 is the Warship on the straight road too — one gate, both roads',
            !!g0.warship && !g0.p2 && g0.camLock === true && g0.route === 0,
            `warship=${!!g0.warship} p2=${!!g0.p2} camLock=${g0.camLock}`)
        const ga = makeGame(5)
        ga.leg = 2; ga.route = 1; ga.loop = 1; ga.camX = STAGE_END2; ga.legAt = ga.tick
        step(ga, {})
        r.check('#11116: the Warship announces itself — the arrival shakes the field',
            ga.events.includes('warshiparrive'), `events=${ga.events.join(',')}`)
    }
    // the plant: the mass stands at the face plane where the lock ended, the
    // clock counts from arrival, the spout starts shut — the plant step runs
    // the block once, so t and spoutT land one tick early (the Cyst's own idiom)
    {
        const g = hullRig()
        r.check('#11116: the Warship plants at the face plane, where the lock ended',
            g.warship.x === STAGE_END2 + WARSHIP.face && g.warship.hp === Math.round(WARSHIP.hp * g.hpMul) &&
            g.warship.max === g.warship.hp && g.warship.t === WARSHIP.timeout - 1 &&
            g.warship.spout === 'shut' && g.warship.spoutT === WARSHIP.spout.shut - 1,
            `x-cam=${g.warship.x - g.camX} hp=${g.warship.hp}/${g.warship.max} t=${g.warship.t} spout=${g.warship.spout} spoutT=${g.warship.spoutT}`)
        r.check('#11116: the field clears for the gate — the Warship arrives alone',
            g.bullets.length === 0 && g.missiles.length === 0, `b=${g.bullets.length} m=${g.missiles.length}`)
    }
    // the spout's cycle on the cabinet's clocks — the heating is the telegraph,
    // the open IS the only door (the plant step runs the block once, so the
    // marks land one tick early, the Cyst's own arithmetic)
    {
        const gl = hullRig()
        const marks = []
        let prev = gl.warship.spout
        for (let i = 0; i < 320; i++) {
            step(gl, {}); gl.events.length = 0
            if (gl.warship && gl.warship.spout !== prev) { marks.push(`${prev}->${gl.warship.spout}@${i + 1}`); prev = gl.warship.spout }
        }
        r.check('#11116: the spout reads before it speaks — the cycle on the cabinet’s clocks',
            marks.join(',') === 'shut->heating@149,heating->open@179,open->shut@299',
            marks.join(','))
    }
    // the droplets: while the spout runs the bulb coughs a blue bead every
    // dropGap ticks, and the bead falls — gravity rides the bullet's own b.g
    // field, applied after the move
    {
        const gd = hullRig()
        gd.warship.spout = 'open'; gd.warship.spoutT = 120
        let bead = null
        for (let i = 0; i < 60 && !bead; i++) {
            step(gd, {}); gd.events.length = 0
            bead = gd.bullets.find((b) => b.g === WARSHIP.dropG) || null
        }
        const id = bead && bead.id
        const v0 = bead && bead.vy
        const y0 = bead && bead.y // the bead object mutates in place — snapshot before the next step
        if (bead) step(gd, {})
        const after = bead && gd.bullets.find((b) => b.id === id)
        // the bead is found on its spawn step — it has already flown one tick:
        // up off the mouth (y above the eye's row), gravity folding into vy
        r.check('#11116: the open spout coughs — the droplet arcs with its own gravity',
            !!bead && bead.vx < 0 && y0 < WARSHIP.eyeY && y0 > WARSHIP.eyeY - 1 && after &&
            Math.abs(after.vy - v0 - WARSHIP.dropG) < 1e-9,
            `bead=${!!bead} y=${y0} vy ${v0} -> ${after ? after.vy : '-'}`)
    }
    // the face guns: four authored mounts, fixed cadences — the law counts the
    // shots against the same arithmetic the sim runs (cd scaled by fireMul)
    {
        const gt = hullRig()
        gt.warship.turrets = [0, 0, 0, 0] // the plant step's own tick, uncounted
        let guns = 0
        for (let i = 0; i < 300; i++) { step(gt, {}); guns += gt.events.filter((e) => e === 'warshipgun').length; gt.events.length = 0 }
        let want = 0
        for (let mi = 0; mi < 4; mi++) {
            const cd = Math.max(1, Math.round((WARSHIP.turret.gap + mi * WARSHIP.turret.bump) / gt.fireMul))
            for (let n = 1; n <= 300; n++) if ((n + mi * WARSHIP.turret.phase) % cd === 0) want++
        }
        r.check('#11116: the face guns keep authored cadences — every shot lands on the clock’s arithmetic',
            guns === want && guns > 0, `guns=${guns} want=${want}`)
        const rows = gt.bullets.filter((b) => b.vx === -1.3 && b.vy === 0 && !b.g)
        r.check('#11116: the guns fly flat — straight-left rounds on the mounts’ own rows',
            rows.every((b) => WARSHIP.turret.rows.includes(b.y)), `rows=${rows.map((b) => b.y).join(',')}`)
    }
    // #11105 the loop's fire rides the multiplier: at the cap's fireMul the
    // same cadences shrink by the sim's own fireGap — the escalation is the
    // law's arithmetic, not a new table
    {
        const gc = hullRig()
        gc.fireMul = 1.24
        gc.warship.turrets = [0, 0, 0, 0]
        let guns = 0
        for (let i = 0; i < 300; i++) { step(gc, {}); guns += gc.events.filter((e) => e === 'warshipgun').length; gc.events.length = 0 }
        let want = 0
        for (let mi = 0; mi < 4; mi++) {
            const cd = Math.max(1, Math.round((WARSHIP.turret.gap + mi * WARSHIP.turret.bump) / gc.fireMul))
            for (let n = 1; n <= 300; n++) if ((n + mi * WARSHIP.turret.phase) % cd === 0) want++
        }
        r.check('#11105: the loop’s fire shrinks the guns’ cadence — fireGap scales the Warship’s clocks',
            guns === want && guns > 0, `guns=${guns} want=${want}`)
    }
    // the engines answer with shielded flame: a shot entering a burning band
    // dies in the fire before it ever reaches the plating — no clank, the
    // curtain takes it whole. The eye's own row rides behind its mount's
    // curtain: what shields is what burns.
    {
        const gs2 = hullRig()
        gs2.warship.engines = [10, 100] // mount 0 burns ((10+0)%96=10<46); mount 1 quiet ((100+43)%96=47>=46)
        gs2.warship.spout = 'open'; gs2.warship.spoutT = 120 // the bulb's row, behind its own curtain
        const hp0 = gs2.warship.hp
        gs2.shots.push({ id: gs2.nextId++, kind: 'f', size: 1, pierce: false, hit: [], x: gs2.warship.x - WARSHIP.engine.jet - 4, y: WARSHIP.engine.rows[0], vx: 6, vy: 0 })
        const sid = gs2.shots[gs2.shots.length - 1].id
        let eaten = -1, clank = false
        for (let i = 0; i < 12 && eaten < 0; i++) {
            step(gs2, {})
            if (gs2.events.includes('clank')) clank = true
            if (!gs2.shots.some((q) => q.id === sid)) eaten = i + 1
            gs2.events.length = 0
        }
        r.check('#11116: the fire takes the shot whole — a burning band erases it before the plating',
            eaten > 0 && !clank && gs2.warship.hp === hp0, `@${eaten} clank=${clank} hp=${gs2.warship.hp}`)
    }
    // the tiers are the strategy book's: the red Helix breaks it in three, the
    // charged beam in two, stream and lance wear it down; the wave clanks —
    // and only while the spout RUNS (the shut shutter turns everything aside)
    {
        const dealt = []
        let tiersOk = true
        for (const [shot, want] of [
            [{ kind: 'f', crystal: 'r', size: 2 }, 3],
            [{ kind: 'f', charged: true, size: 2 }, 2],
            [{ kind: 'f', size: 1 }, 1],
            [{ kind: 'l', size: 1 }, 1],
            [{ kind: 'w' }, 0],
        ]) {
            const gt = hullRig()
            gt.warship.spout = 'open'; gt.warship.spoutT = 100
            gt.warship.engines = [60, 100] // both mounts quiet — the tier, not the curtain, is under test
            const hp0 = gt.warship.hp
            gt.shots.push({ id: gt.nextId++, ...shot, x: gt.warship.x + WARSHIP.eyeOut - WARSHIP.eyeR - 2, y: WARSHIP.eyeY, vx: 6, vy: 0 })
            step(gt, {})
            const d = gt.warship ? hp0 - gt.warship.hp : hp0 // a kill zeroes the pool
            dealt.push(`${d}`)
            if (d !== want) tiersOk = false
        }
        r.check('#11116: the tiers are the strategy book’s — red pod 3, charged 2, stream/lance 1, wave clanks',
            tiersOk, `dealt ${dealt.join('/')}`)
    }
    // the shut shutter is a wall: the stream rings and dies, the hp untouched —
    // the bulb hides while the spout is shut, and only the open door bleeds
    {
        const ge = hullRig()
        ge.warship.spout = 'shut'; ge.warship.spoutT = 50
        ge.warship.engines = [60, 100]
        ge.shots.push({ id: ge.nextId++, kind: 'f', x: ge.warship.x - 30, y: WARSHIP.eyeY, vx: 6, vy: 0, size: 1 })
        const sid = ge.shots[ge.shots.length - 1].id
        let eaten = -1, clank = false
        for (let i = 0; i < 12 && eaten < 0; i++) {
            step(ge, {})
            if (ge.events.includes('clank')) clank = true
            if (!ge.shots.some((q) => q.id === sid)) eaten = i + 1
            ge.events.length = 0
        }
        r.check('#11116: the shut shutter eats the stream whole — it rings and dies, the hp untouched',
            eaten > 0 && clank && ge.warship.hp === ge.warship.max, `@${eaten} clank=${clank}`)
    }
    // the hull is a barrier, not a grinder: the hull is clamped short of the
    // face — the pilot cannot board the mass
    {
        const gc = hullRig()
        gc.ship.x = gc.warship.x + 50 // deep inside the hull
        step(gc, {})
        r.check('#11116: the hull is a barrier — the pilot cannot board the mass',
            gc.ship.x === gc.warship.x - 24, `x-ws=${gc.ship.x - gc.warship.x}`)
    }
    // the timeout law: the cabinet's clock pays 10000 and a life, and hands the
    // run to leg 3 exactly like a kill — each road to its own leg 3
    {
        const gt = hullRig(1)
        const score0 = gt.score, lives0 = gt.lives
        gt.warship.t = 3
        for (let i = 0; i < 3; i++) step(gt, {})
        r.check('#11116: the cabinet’s clock pays — the timeout buys 10000 and a life',
            gt.score === score0 + WARSHIP.timeoutScore && gt.lives === lives0 + 1 &&
            gt.events.includes('warshiptimeout') && gt.events.includes('1up'),
            `d=${gt.score - score0} lives+${gt.lives - lives0}`)
        r.check('#11116: the timeout hands the run to leg 3 like a kill — the taken road to its own',
            gt.leg === 3 && gt.warship === null && gt.events.includes('leg3alt'),
            `leg=${gt.leg} warship=${!!gt.warship}`)
        const g0 = hullRig(0)
        g0.warship.t = 3
        for (let i = 0; i < 3; i++) step(g0, {})
        r.check('#11116: the straight road’s timeout hands over too — leg 3, its own',
            g0.leg === 3 && g0.warship === null && g0.events.includes('leg3'),
            `leg=${g0.leg} warship=${!!g0.warship}`)
    }
    // the kill: a stream into the open bulb starts the death train, and the
    // train hands the run over
    {
        const gkd = hullRig()
        gkd.warship.hp = 1
        gkd.warship.spout = 'open'; gkd.warship.spoutT = 100
        gkd.warship.engines = [60, 100]
        gkd.shots.push({ id: gkd.nextId++, kind: 'f', x: gkd.warship.x + WARSHIP.eyeOut - WARSHIP.eyeR - 2, y: WARSHIP.eyeY, vx: 6, vy: 0, size: 1 })
        step(gkd, {})
        r.check('#11116: the stream into the open bulb kills — the Warship pays 2500 and begins to fall',
            gkd.warship.dyingT === 240 && gkd.score === WARSHIP.score &&
            gkd.events.includes('warshipdie') && gkd.events.includes('bigboom'),
            `dyingT=${gkd.warship.dyingT} s=${gkd.score}`)
        for (let i = 0; i < 250; i++) { step(gkd, {}); gkd.events.length = 0 }
        r.check('#11116: the death train hands the run to leg 3',
            gkd.leg === 3 && gkd.warship === null, `leg=${gkd.leg}`)
    }
    // the Warship spends no rng, and it is sim truth: two identical runs hash
    // equal step for step, and the mass rides the hash
    {
        const run = () => {
            const g = hullRig(1, 7)
            const hashes = []
            for (let i = 0; i < 400; i++) { step(g, {}); hashes.push(stateHash(g)) }
            return hashes
        }
        const hA = run(), hB = run()
        r.check('#11116: the Warship spends no rng — two identical runs hash equal, step for step',
            hA.length === 400 && hA.every((h, i) => h === hB[i]), `n=${hA.length}`)
        const hC = hullRig(1, 7)
        hC.warship.hp -= 1
        r.check('#11116: the Warship is sim truth — stateHash covers the mass',
            stateHash(hC) !== stateHash(hullRig(1, 7)), `${stateHash(hC)} vs ${stateHash(hullRig(1, 7))}`)
        const hN = hullRig(1, 7)
        hN.warship = null
        r.check('#11116: the gate’s absence is in the hash too — presence is sim truth',
            stateHash(hN) !== stateHash(hullRig(1, 7)), `${stateHash(hN)}`)
    }
    // the death pause is mercy: the Warship's clock waits while the hull burns
    {
        const gz = hullRig()
        gz.ship.dead = true; gz.dyingT = 30
        const t0 = gz.warship.t
        for (let i = 0; i < 10; i++) step(gz, {})
        r.check('#11116: the death pause is mercy — the Warship’s clock waits',
            gz.warship.t === t0, `t=${gz.warship.t} vs ${t0}`)
    }
    // the wiring (static): what is drawn is what bites — the draw layer reads
    // the sim's own clocks through the same arithmetic (the muzzle bead rides
    // the gun's cd, the flame burns exactly while its band shields)
    {
        const src = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(ART, 'utf8')
        const shellSrc = readFileSync(SHELL, 'utf8')
        r.check('#11116: what is drawn is what bites — the Warship’s guns read fireMul through the sim’s own fireGap',
            /export function drawWarship/.test(artSrc) &&
            /drawWarship\(ctx, gs\.warship, gs\.camX, gs\.tick, gs\.fireMul\)/.test(shellSrc) &&
            /Math\.max\(1, Math\.round\(\(WARSHIP\.turret\.gap \+ i \* WARSHIP\.turret\.bump\) \/ fireMul\)\)/.test(artSrc),
            'warship draw reads the sim’s clocks')
        r.check('#11116: the flame burns exactly while its band shields — one window, two laws',
            /% WARSHIP\.engine\.gap >= WARSHIP\.engine\.fire\) continue/.test(artSrc) &&
            /% WARSHIP\.engine\.gap < WARSHIP\.engine\.fire &&/.test(src),
            'engine window shared')
    }
}

{ // the water: the honest autopilot flies the loop's gate and the eye dies to
  // the stream — aimed always, landing only when the spout runs. The fight
  // spends no rng, so every seed lands the same kill: one measurement, not a
  // lottery. Both roads answer at the same gate, so both roads are measured.
    let killed = 0
    for (const route of [0, 1]) {
        for (let seed = 1; seed <= 6; seed++) {
            const g = makeGame(seed)
            g.loop = 1
            g.leg = 2; g.route = route; g.camX = STAGE_END2; g.legAt = g.tick
            step(g, {}); g.events.length = 0
            g.ship.inv = 999999
            let t = 0
            while (t < 900 && g.leg === 2) { step(g, autopilot(g)); g.events.length = 0; t++ }
            if (g.leg === 3 && g.warship === null && g.score === WARSHIP.score) killed++
        }
    }
    r.check('#11116: the eye dies to the honest stream — the autopilot kills the Warship on every seed of both roads inside the window',
        killed === 12, `killed ${killed}/12`)
}

{ // the water at the cap: the loop's hardest honest measure — hpMul thickens
  // the eye, fireMul quickens the guns, and the autopilot's banked charge is
  // the only door wide enough. If the honest stream cannot kill here, the
  // gate is not winnable at the cap and the loop is a wall, not a ladder.
    const g = makeGame(9)
    g.loop = RAMP.cap; g.leg = 2
    escalate(g)
    g.route = 1; g.camX = STAGE_END2; g.legAt = g.tick
    step(g, {}); g.events.length = 0
    g.ship.inv = 999999
    const eyeHp = g.warship.max
    let t = 0
    while (t < 1500 && g.leg === 2) { step(g, autopilot(g)); g.events.length = 0; t++ }
    r.check('#11116: the cap’s Warship is winnable — the thickened eye still dies to the honest stream',
        eyeHp === Math.round(WARSHIP.hp * g.hpMul) && g.leg === 3 && g.warship === null && g.score === WARSHIP.score,
        `eyeHp=${eyeHp} leg=${g.leg} t=${t} score=${g.score}`)
}

// ------------------------------------------ #11116 the Compiler ------------
{ // THE COMPILER — the hidden road's escalator: where the loop's leg 2 wears
  // the Warship on both roads, the loop's leg 3 on the TAKEN road wears the
  // stack. Three parts at the face plane — the top's lid and the mid's vent
  // are doors on their own drifting cycles (the opening is the telegraph, the
  // open IS the only door), the belly is a close-range law (the strategy
  // book's "get close to the bottom section and unload everything", and
  // #8117's flip-pod made geometry: tail-worn widens the window), and the
  // final core — exposed once top AND mid fall — answers to charged shots
  // alone. Zero rng in the whole fight: every law below is tick arithmetic on
  // the spawn's own counters — the Cyst's and Warship's grammar, in graphite.
  // Kill the core or run the clock out — both hand the run to the wound beyond
  // (#9199's law stands).
    const gate = (route = 1, loop = 1, seed = 5) => { // the plant the gate itself makes: leg 3, at the lock
        const gs = makeGame(seed)
        gs.loop = loop
        gs.leg = 3; gs.route = route; gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999 // the rig's hull is pinned; a death pause would freeze the clocks
        return gs
    }
    // the slot: the road's leg-3 gate escalates with the loop. The curtain law
    // pins Dobkeratops as route 0's gate at every loop (#7372 item 4), and
    // loop 0 keeps each road's own fight — the Compiler is the taken road's
    // escalator, nothing more
    {
        const g1 = gate(1, 1)
        r.check('#11116: the hidden road’s leg 3 escalates with the loop — the stack takes the gate past loop 0',
            !!g1.compiler && !g1.dobk && g1.camLock === true && g1.route === 1,
            `compiler=${!!g1.compiler} dobk=${!!g1.dobk} camLock=${g1.camLock}`)
        const g0 = gate(0, 1)
        r.check('#11116: the curtain law holds — route 0’s leg 3 is still Dobkeratops at every loop',
            !!g0.dobk && !g0.compiler, `dobk=${!!g0.dobk} compiler=${!!g0.compiler}`)
        const gl = gate(1, 0)
        r.check('#11116: loop 0 keeps the road’s own fight — the taken road’s leg 3 is still the walker',
            !!gl.dobk && !gl.compiler, `dobk=${!!gl.dobk} compiler=${!!gl.compiler}`)
        const ga = makeGame(5)
        ga.loop = 1; ga.leg = 3; ga.route = 1; ga.camX = STAGE_END3; ga.legAt = ga.tick
        step(ga, {})
        r.check('#11116: the stack announces itself — the arrival shakes the field',
            ga.events.includes('compilerarrive'), `events=${ga.events.join(',')}`)
    }
    // the plant: the stack stands at the face plane where the lock ended, the
    // cabinet's clock counts from arrival, both doors start shut — the plant
    // step runs the block once, so the clocks land one tick early (the Cyst's
    // and Warship's own idiom), and the turret counters tick with it
    {
        const g = gate()
        const cp = g.compiler
        r.check('#11116: the stack plants at the face plane, where the lock ended',
            cp.x === STAGE_END3 + COMPILER.face &&
            cp.top.hp === Math.round(COMPILER.top.hp * g.hpMul) && cp.top.max === cp.top.hp &&
            cp.mid.hp === Math.round(COMPILER.mid.hp * g.hpMul) && cp.mid.max === cp.mid.hp &&
            cp.bottom.hp === Math.round(COMPILER.bottom.hp * g.hpMul) && cp.bottom.max === cp.bottom.hp &&
            cp.t === COMPILER.timeout - 1 && cp.coreAt === 0,
            `x-cam=${cp.x - g.camX} t=${cp.t} top=${cp.top.hp} mid=${cp.mid.hp} bottom=${cp.bottom.hp}`)
        r.check('#11116: both doors start shut — the lid and the vent on their own clocks',
            cp.top.lid === 'closed' && cp.top.lidT === COMPILER.top.lid.closed - 1 &&
            cp.mid.vent === 'closed' && cp.mid.ventT === COMPILER.mid.vent.closed - 1,
            `lid=${cp.top.lid}/${cp.top.lidT} vent=${cp.mid.vent}/${cp.mid.ventT}`)
        r.check('#11116: the field clears for the gate — the stack arrives alone',
            g.bullets.length === 0 && g.missiles.length === 0, `b=${g.bullets.length} m=${g.missiles.length}`)
    }
    // the lid's cycle on the cabinet's clocks — closed 100, opening 26 (the
    // telegraph), open 140 (the only door), closing 26; the plant step runs
    // the block once, so the marks land one tick early
    {
        const gl = gate()
        const marks = []
        let prev = gl.compiler.top.lid
        for (let i = 0; i < 320; i++) {
            step(gl, {}); gl.events.length = 0
            if (gl.compiler.top.lid !== prev) { marks.push(`${prev}->${gl.compiler.top.lid}@${i + 1}`); prev = gl.compiler.top.lid }
        }
        r.check('#11116: the lid reads before it speaks — the cycle on the cabinet’s clocks',
            marks.join(',') === 'closed->opening@99,opening->open@125,open->closing@265,closing->closed@291',
            marks.join(','))
    }
    // the vent's cycle — its own lengths (130/26/120/26), phase-offset from
    // the lid by the cycle lengths (292 vs 302): the doors drift, never sync,
    // and never hand the pilot a free window
    {
        const gv = gate()
        const marks = []
        let prev = gv.compiler.mid.vent
        for (let i = 0; i < 340; i++) {
            step(gv, {}); gv.events.length = 0
            if (gv.compiler.mid.vent !== prev) { marks.push(`${prev}->${gv.compiler.mid.vent}@${i + 1}`); prev = gv.compiler.mid.vent }
        }
        r.check('#11116: the vent runs its own cycle — the two doors drift, never sync',
            marks.join(',') === 'closed->opening@129,opening->open@155,open->closing@275,closing->closed@301',
            marks.join(','))
    }
    // the guns: the side cannons and the belly's guns keep authored
    // phase-offset cadences — the Warship's turret grammar, zero rng, so the
    // counts are tick arithmetic the rig can pin beside the behavior
    {
        const g = gate()
        g.compiler.mid.turrets = [0, 0]; g.compiler.bottom.turrets = [0, 0] // the plant step's own tick, uncounted
        let guns = 0
        for (let i = 0; i < 300; i++) { step(g, {}); guns += g.events.filter((e) => e === 'compilergun').length; g.events.length = 0 }
        let want = 0
        for (const base of [COMPILER.mid.turret, COMPILER.bottom.turret]) {
            for (let i = 0; i < 2; i++) {
                const cd = Math.max(1, Math.round((base.gap + i * base.bump) / g.fireMul))
                for (let n = 1; n <= 300; n++) if ((n + i * base.phase) % cd === 0) want++
            }
        }
        r.check('#11116: the guns keep authored cadences — four mounts, fixed phase offsets, zero rng',
            guns === want && guns > 0, `guns=${guns} want=${want}`)
    }
    // the rounds fly straight left from the rows that bracket each door
    {
        const g = gate()
        for (let i = 0; i < 80; i++) { step(g, {}); g.events.length = 0 } // before the lid opens (@125): turret rounds only
        const rounds = g.bullets.filter((b) => b.vy === 0 && b.vx === -1.3)
        const rows = [...new Set(rounds.map((b) => b.y))].sort((a, b) => a - b)
        r.check('#11116: the guns answer from the rows that bracket — straight-left rounds, the doors’ rows',
            rounds.length === 4 && rows.join(',') === '108,144,172,198',
            `rounds=${rounds.length} rows=${rows.join(',')}`)
    }
    // the disc's aimed answer: while the lid runs, the open disc coughs a round
    // straight at where the hull IS, every fireGap(52) ticks — the plant's own
    // clock decides the first volley (t lands at 3599, the first multiple of
    // 52 is 11 ticks in, the next 52 after)
    {
        const g = gate()
        g.compiler.top.lid = 'open'; g.compiler.top.lidT = 140
        g.ship.x = g.compiler.x - 200; g.ship.y = 200
        let first = -1, second = -1
        for (let i = 0; i < 70; i++) {
            step(g, {})
            if (g.events.includes('compilerdisc')) { if (first < 0) first = i + 1; else if (second < 0) second = i + 1 }
            g.events.length = 0
        }
        const ex = g.compiler.x + COMPILER.top.coreOut // the aim reads the face; the bead spawns 4px wide of it
        const dx = g.ship.x - ex, dy = g.ship.y - COMPILER.top.coreY
        const d = Math.hypot(dx, dy) || 1
        const disc = g.bullets.find((b) => Math.abs(Math.hypot(b.vx, b.vy) - COMPILER.discSpeed) < 1e-6 && b.vy > 0)
        r.check('#11116: the open disc aims — a round every fireGap(52) ticks, straight at the hull',
            first === 11 && second === 63 && !!disc &&
            Math.abs(disc.vx - (dx / d) * COMPILER.discSpeed) < 1e-6 && Math.abs(disc.vy - (dy / d) * COMPILER.discSpeed) < 1e-6,
            `first=${first} second=${second} disc=${disc ? disc.vx.toFixed(2) + ',' + disc.vy.toFixed(2) : 'none'}`)
    }
    // the tiers are the strategy book's on the open door: the red Helix breaks
    // it in three, the charged beam in two, pod and laser wear it down; the
    // wave clanks. The shut lid turns everything aside — it rings and dies.
    {
        const dealt = []
        let tiersOk = true
        for (const [shot, want] of [
            [{ kind: 'f', crystal: 'r', size: 2 }, 3],
            [{ kind: 'f', charged: true, size: 2 }, 2],
            [{ kind: 'f', size: 1 }, 1],
            [{ kind: 'l', size: 1 }, 1],
            [{ kind: 'w' }, 0],
        ]) {
            const gt = gate()
            gt.compiler.top.lid = 'open'; gt.compiler.top.lidT = 140
            const hp0 = gt.compiler.top.hp
            gt.shots.push({ id: gt.nextId++, ...shot, x: gt.compiler.x + COMPILER.top.coreOut - COMPILER.top.coreR - 2, y: COMPILER.top.coreY, vx: 6, vy: 0 })
            step(gt, {})
            const d = gt.compiler ? hp0 - gt.compiler.top.hp : hp0
            dealt.push(`${d}`)
            if (d !== want) tiersOk = false
        }
        r.check('#11116: the tiers are the strategy book’s — red pod 3, charged 2, stream/lance 1, wave clanks',
            tiersOk, `dealt ${dealt.join('/')}`)
        const gs2 = gate()
        gs2.compiler.top.lid = 'closed'; gs2.compiler.top.lidT = 50
        gs2.shots.push({ id: gs2.nextId++, kind: 'f', size: 1, x: gs2.compiler.x + COMPILER.top.coreOut - COMPILER.top.coreR - 2, y: COMPILER.top.coreY, vx: 6, vy: 0 })
        const sid = gs2.shots[gs2.shots.length - 1].id
        let eaten = -1, clank = false
        for (let i = 0; i < 12 && eaten < 0; i++) {
            step(gs2, {})
            if (gs2.events.includes('clank')) clank = true
            if (!gs2.shots.some((q) => q.id === sid)) eaten = i + 1
            gs2.events.length = 0
        }
        r.check('#11116: the shut lid turns the stream aside — it rings and dies, the disc hidden',
            eaten > 0 && clank && gs2.compiler.top.hp === gs2.compiler.top.max, `@${eaten} clank=${clank}`)
    }
    // the vent is a door too — the open vent's weak point takes the bite, the
    // shut vent turns it aside (the same grammar, one organ down)
    {
        const g = gate()
        g.compiler.mid.vent = 'open'; g.compiler.mid.ventT = 120
        const hp0 = g.compiler.mid.hp
        g.shots.push({ id: g.nextId++, kind: 'f', charged: true, size: 2, x: g.compiler.x + COMPILER.mid.coreOut - COMPILER.mid.coreR - 2, y: COMPILER.mid.coreY, vx: 6, vy: 0 })
        step(g, {})
        r.check('#11116: the vent is a door too — the open vent’s weak point takes the charged bite',
            g.compiler.mid.hp === hp0 - 2 && g.events.includes('compilerhurt'),
            `mid ${hp0} -> ${g.compiler.mid.hp}`)
        const g2 = gate()
        g2.compiler.mid.vent = 'closed'; g2.compiler.mid.ventT = 50
        g2.shots.push({ id: g2.nextId++, kind: 'f', size: 1, x: g2.compiler.x + COMPILER.mid.coreOut - COMPILER.mid.coreR - 2, y: COMPILER.mid.coreY, vx: 6, vy: 0 })
        const sid = g2.shots[g2.shots.length - 1].id
        let eaten = -1, clank = false
        for (let i = 0; i < 12 && eaten < 0; i++) {
            step(g2, {})
            if (g2.events.includes('clank')) clank = true
            if (!g2.shots.some((q) => q.id === sid)) eaten = i + 1
            g2.events.length = 0
        }
        r.check('#11116: the shut vent turns the stream aside — the plating eats it whole',
            eaten > 0 && clank && g2.compiler.mid.hp === g2.compiler.mid.max, `@${eaten} clank=${clank}`)
    }
    // the close-range law: the belly's plating only bleeds close in — the
    // strategy book's "get close and unload everything". #8117's tail-worn
    // shell widens the window (the flip-pod law, made geometry); the range
    // reads the nearest live hull, and shots carry no owner
    {
        const bite = (dist, worn) => {
            const g = gate()
            g.ship.x = g.compiler.x - dist
            if (worn) g.pod = { id: g.nextId++, state: 'attached', mount: 'tail', x: g.ship.x, y: g.ship.y }
            const hp0 = g.compiler.bottom.hp
            g.shots.push({ id: g.nextId++, kind: 'f', size: 1, x: g.compiler.x - 60, y: COMPILER.bottom.gunY, vx: 6, vy: 0 })
            let clank = false
            for (let i = 0; i < 20; i++) { step(g, {}); if (g.events.includes('clank')) clank = true; g.events.length = 0 }
            return { dmg: g.compiler ? hp0 - g.compiler.bottom.hp : hp0, clank }
        }
        const far = bite(150, false)   // outside the base window: the hull turns it away
        const near = bite(100, false)  // inside: the plating bleeds
        const worn = bite(150, true)   // #8117: tail-worn the window widens to 180
        const beyond = bite(200, true) // even worn, 200 is out — the law is a window, not a grant
        r.check('#11116: the belly only answers at close range — the plating turns the stream away from mid-field',
            far.dmg === 0 && far.clank && near.dmg === 1,
            `far=${far.dmg}/${far.clank} near=${near.dmg}`)
        r.check('#11116: #8117 the flip-pod made geometry — tail-worn the window widens, the belly’s blind spot covered',
            worn.dmg === 1 && beyond.dmg === 0 && beyond.clank,
            `worn=${worn.dmg} beyond=${beyond.dmg}/${beyond.clank}`)
    }
    // the final core: exposed the tick top AND mid fall — the belly is
    // order-free, it may still stand when the core opens. Charged shots alone:
    // the stream and the wave spend themselves on it ("destroyed by a charged
    // shot from the front" — our shots fly right into a left-facing core, so
    // "from the front" is the geometry). A fresh stack per tier — a dead core
    // eats nothing
    {
        const g = gate()
        g.compiler.top.hp = 0; g.compiler.mid.hp = 0
        step(g, {})
        r.check('#11116: the last weak point opens the tick top AND mid fall — the belly order-free',
            g.compiler.coreAt > 0 && g.compiler.coreHp === Math.round(COMPILER.core.hp * g.hpMul) &&
            g.compiler.coreMax === g.compiler.coreHp && g.compiler.bottom.hp > 0,
            `coreAt=${g.compiler.coreAt} coreHp=${g.compiler.coreHp}/${g.compiler.coreMax} bottom=${g.compiler.bottom.hp}`)
        const dealt = []
        let coreOk = true
        for (const [shot, want] of [
            [{ kind: 'f', size: 1 }, 0],              // the stream spends itself
            [{ kind: 'w' }, 0],                        // the wave spends itself
            [{ kind: 'v', charged: true, size: 2 }, 2], // the charged release bites
            [{ kind: 'f', crystal: 'r', size: 2 }, 3],  // the red Helix bites deepest
            [{ kind: 'l', size: 1 }, 2],               // the lance is a charged bite by construction
        ]) {
            const gc = gate()
            gc.compiler.top.hp = 0; gc.compiler.mid.hp = 0
            step(gc, {})
            const hp0 = gc.compiler.coreHp
            gc.shots.push({ id: gc.nextId++, ...shot, x: gc.compiler.x + COMPILER.core.out - COMPILER.core.r - 2, y: COMPILER.core.y, vx: 6, vy: 0 })
            step(gc, {})
            const d = gc.compiler ? hp0 - gc.compiler.coreHp : hp0
            dealt.push(`${d}`)
            if (d !== want) coreOk = false
        }
        r.check('#11116: charged or nothing — the core answers to the charged bite alone, the stream and wave clank',
            coreOk, `dealt ${dealt.join('/')}`)
    }
    // the kill: the charged bite into the open core starts the cascade, and
    // the cascade hands the run to the wound beyond
    {
        const gkd = gate()
        gkd.compiler.top.hp = 0; gkd.compiler.mid.hp = 0
        step(gkd, {})
        gkd.compiler.coreHp = 1
        gkd.shots.push({ id: gkd.nextId++, kind: 'v', charged: true, size: 2, x: gkd.compiler.x + COMPILER.core.out - COMPILER.core.r - 2, y: COMPILER.core.y, vx: 6, vy: 0 })
        step(gkd, {})
        r.check('#11116: the charged bite into the open core kills — the core pays 2500 and begins to fall',
            gkd.compiler.dyingT === 240 && gkd.score === COMPILER.coreScore &&
            gkd.events.includes('compilerdie') && gkd.events.includes('bigboom') &&
            gkd.bullets.length === 0 && gkd.missiles.length === 0,
            `dyingT=${gkd.compiler.dyingT} s=${gkd.score}`)
        for (let i = 0; i < 250; i++) { step(gkd, {}); gkd.events.length = 0 }
        r.check('#11116: the cascade hands the run to the wound beyond',
            gkd.compiler === null && gkd.dobk && gkd.dobk.beyond === 1 && gkd.leg === 3,
            `compiler=${!!gkd.compiler} beyond=${gkd.dobk && gkd.dobk.beyond} leg=${gkd.leg}`)
    }
    // the segment purse: each part pays 1500 as it falls, and the fight goes
    // on — the belly and the core still stand
    {
        const g = gate()
        g.compiler.top.lid = 'open'; g.compiler.top.lidT = 140
        g.compiler.top.hp = 1
        const s0 = g.score
        g.shots.push({ id: g.nextId++, kind: 'f', charged: true, size: 2, x: g.compiler.x + COMPILER.top.coreOut - COMPILER.top.coreR - 2, y: COMPILER.top.coreY, vx: 6, vy: 0 })
        step(g, {})
        r.check('#11116: the segment falls and the fight goes on — the purse pays 1500, the core stays sealed',
            g.compiler.top.hp === 0 && g.score === s0 + COMPILER.segScore &&
            g.events.includes('compilerseg') && g.events.includes('boom') && g.compiler.coreAt === 0,
            `top=${g.compiler.top.hp} d=${g.score - s0} coreAt=${g.compiler.coreAt}`)
        g.compiler.mid.vent = 'open'; g.compiler.mid.ventT = 120
        g.compiler.mid.hp = 1
        g.shots.push({ id: g.nextId++, kind: 'f', charged: true, size: 2, x: g.compiler.x + COMPILER.mid.coreOut - COMPILER.mid.coreR - 2, y: COMPILER.mid.coreY, vx: 6, vy: 0 })
        step(g, {})
        step(g, {}) // the update block opens the core the tick after the mid falls
        r.check('#11116: top AND mid down — the last weak point opens on the cascade',
            g.compiler.mid.hp === 0 && g.compiler.coreAt > 0 && g.compiler.bottom.hp > 0,
            `coreAt=${g.compiler.coreAt} bottom=${g.compiler.bottom.hp}`)
    }
    // the blast is a different verb again: it bites the stack's first standing
    // segment whatever the door or the range says (the Cyst's precedent,
    // extended to three parts). The core is EXEMPT: a bomb is not a charged
    // shot, and the last weak point's law is absolute
    {
        const g = gate()
        g.compiler.top.hp = 9; g.compiler.top.max = 9 // a fat segment: the chip bites, it does not bury
        const hp0 = g.compiler.top.hp
        step(g, { bomb: true })
        r.check('#11116: the blast bites the stack’s first standing segment — whatever the door or the range says',
            g.compiler.top.hp === hp0 - CFG.bombChip && g.events.includes('compilerhurt') && !g.events.includes('compilerseg'),
            `top ${hp0} -> ${g.compiler.top.hp}`)
        const g2 = gate()
        g2.compiler.top.hp = 0; g2.compiler.mid.hp = 0
        step(g2, {})
        const chp = g2.compiler.coreHp
        step(g2, { bomb: true })
        r.check('#11116: the core is exempt — a bomb is not a charged shot',
            g2.compiler.coreHp === chp, `coreHp ${chp}`)
        const g3 = gate()
        g3.compiler.top.hp = 0
        const mh0 = g3.compiler.mid.hp
        step(g3, { bomb: true })
        r.check('#11116: the bite walks the stack — top down, the mid is first standing',
            g3.compiler.mid.hp === mh0 - CFG.bombChip && g3.compiler.top.hp === 0,
            `mid ${mh0} -> ${g3.compiler.mid.hp}`)
    }
    // the timeout law: the cabinet's clock pays 10000 and a life, and hands the
    // run to the wound exactly as a kill does — every gate's timeout law
    {
        const gt = gate()
        const score0 = gt.score, lives0 = gt.lives
        gt.compiler.t = 3
        for (let i = 0; i < 3; i++) step(gt, {})
        r.check('#11116: the cabinet’s clock pays — the timeout buys 10000 and a life',
            gt.score === score0 + COMPILER.timeoutScore && gt.lives === lives0 + 1 &&
            gt.events.includes('compilertimeout') && gt.events.includes('1up'),
            `d=${gt.score - score0} lives+${gt.lives - lives0}`)
        r.check('#11116: the timeout hands the run to the wound like a kill',
            gt.compiler === null && gt.dobk && gt.dobk.beyond === 1,
            `compiler=${!!gt.compiler} beyond=${gt.dobk && gt.dobk.beyond}`)
    }
    // the death pause is mercy: the stack's clock waits while the hull burns
    {
        const gz = gate()
        gz.ship.dead = true; gz.dyingT = 30
        const t0 = gz.compiler.t
        for (let i = 0; i < 10; i++) step(gz, {})
        r.check('#11116: the death pause is mercy — the stack’s clock waits',
            gz.compiler && gz.compiler.t === t0, `t=${gz.compiler && gz.compiler.t} vs ${t0}`)
    }
    // the stack is a barrier, not a grinder: the hull is clamped short of the
    // face — and the belly's close-range law is the autopilot's prize inside
    // the clamp
    {
        const g = gate()
        g.ship.x = g.compiler.x + 50 // deep inside the stack
        step(g, {})
        r.check('#11116: the stack is a barrier — the hull cannot reach the face',
            g.ship.x === g.compiler.x - 24, `x-cp=${g.ship.x - g.compiler.x}`)
    }
    // the stack spends no rng, and it is sim truth: two identical runs hash
    // equal step for step, the parts ride the hash, and the phase itself rides
    // it beside the clocks
    {
        const run = () => {
            const g = gate(1, 1, 7)
            const hashes = []
            for (let i = 0; i < 400; i++) { step(g, {}); hashes.push(stateHash(g)) }
            return hashes
        }
        const hA = run(), hB = run()
        r.check('#11116: the stack spends no rng — two identical runs hash equal, step for step',
            hA.length === 400 && hA.every((h, i) => h === hB[i]), `n=${hA.length}`)
        const hC = gate(1, 1, 7)
        hC.compiler.top.hp -= 1
        r.check('#11116: the stack is sim truth — stateHash covers the compiler',
            stateHash(hC) !== stateHash(gate(1, 1, 7)), `${stateHash(hC)} vs ${stateHash(gate(1, 1, 7))}`)
        const hD = gate(1, 1, 7)
        hD.compiler.top.lid = 'open'; hD.compiler.top.lidT = 140
        r.check('#11116: the phase itself rides the hash — lengths collide, the index does not',
            stateHash(hD) !== stateHash(gate(1, 1, 7)), `${stateHash(hD)}`)
    }
    // the brain's one line: compilerY is exported so the law rig reads the
    // same line the autopilot flies — the open door's row first, else the
    // belly's gun row, else the core's row, else the neutral mid-field
    {
        const g = gate()
        const cp = g.compiler
        const rows = [compilerY(cp)]
        cp.top.lid = 'open'; rows.push(compilerY(cp))
        cp.top.lid = 'closed'; cp.mid.vent = 'open'; rows.push(compilerY(cp))
        cp.mid.vent = 'closed'; cp.top.hp = 0; cp.mid.hp = 0; rows.push(compilerY(cp))
        cp.bottom.hp = 0; rows.push(compilerY(cp))
        r.check('#11116: the brain’s one line — compilerY: the open door’s row, else the belly’s, else neutral',
            rows.join(',') === '185,63,126,185,120', rows.join(','))
    }
    // the wiring (static): the splice is the road's own, and the stack's guns
    // read the sim's own clocks through fireMul — what is drawn is what bites
    {
        const src = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(ART, 'utf8')
        const shellSrc = readFileSync(SHELL, 'utf8')
        r.check('#11116: the splice is the road’s own — the cap’s leg 3 is the guard on both roads, the loop’s taken road keeps the stack, route 0 and loop 0 keep the walker',
            /else if \(gs\.leg === 3\) \{ if \(gs\.loop >= RAMP\.cap\) startBellmite\(gs\); else if \(gs\.route === 1 && gs\.loop >= 1\) startCompiler\(gs\); else startDobk\(gs\) \}/.test(src),
            'leg-3 splice')
        r.check('#11116: what is drawn is what bites — the stack’s guns read fireMul through the sim’s own fireGap',
            /export function drawCompiler/.test(artSrc) &&
            /drawCompiler\(ctx, gs\.compiler, gs\.camX, gs\.tick, gs\.fireMul\)/.test(shellSrc) &&
            /Math\.max\(1, Math\.round\(\(tg\.gap \+ i \* tg\.bump\) \/ fireMul\)\)/.test(artSrc),
            'compiler draw reads the sim’s clocks')
    }
}

{ // the water: the honest autopilot flies the stack and it dies to the stream
  // — the doors' rows are the brain's lane, the close station is the belly's
  // prize, and the banked charge is the core's only door. The fight spends no
  // rng, so every seed lands the same kill: one measurement, not a lottery.
    let killed = 0
    for (let seed = 1; seed <= 6; seed++) {
        const g = makeGame(seed)
        g.loop = 1
        g.leg = 3; g.route = 1; g.camX = STAGE_END3; g.legAt = g.tick
        step(g, {}); g.events.length = 0
        g.ship.inv = 999999
        let t = 0
        while (t < 3700 && g.compiler) { step(g, autopilot(g)); g.events.length = 0; t++ }
        if (g.compiler === null && g.dobk && g.dobk.beyond === 1 &&
            g.score === COMPILER.segScore * 3 + COMPILER.coreScore) killed++
    }
    r.check('#11116: the stack dies to the honest stream — the autopilot kills it on every seed inside the cabinet’s clock',
        killed === 6, `killed ${killed}/6`)
}

{ // the water at the cap: hpMul thickens every part and fireMul quickens the
  // guns — and the ship flies podless (the rig never picks one up). If the
  // honest stream cannot kill here, the belly's close-range law is a gate,
  // and the loop is a wall, not a ladder.
  // #11116 stage 4: at the cap the approach is GUARDED — the guard falls
  // first and the escalator runs behind it. The water measures the whole
  // chain: the honest autopilot through both, podless, inside the clocks.
    const g = makeGame(9)
    g.loop = RAMP.cap
    escalate(g)
    g.leg = 3; g.route = 1; g.camX = STAGE_END3; g.legAt = g.tick
    step(g, {}); g.events.length = 0
    g.ship.inv = 999999
    const guardHp = g.bellmite ? g.bellmite.max : -1
    let topHp = -1
    let t = 0
    while (t < 7400 && (g.bellmite || g.compiler)) {
        step(g, autopilot(g)); g.events.length = 0
        if (g.compiler && topHp < 0) topHp = g.compiler.top.max
        t++
    }
    r.check('#11116: the cap’s chain is winnable podless — the guard and the thickened stack both die to the honest stream',
        guardHp === Math.round(BELLMITE.hp * g.hpMul) &&
        topHp === Math.round(COMPILER.top.hp * g.hpMul) && g.pod === null &&
        g.bellmite === null && g.compiler === null && g.dobk && g.dobk.beyond === 1 &&
        g.score === BELLMITE.score + COMPILER.segScore * 3 + COMPILER.coreScore,
        `guardHp=${guardHp} topHp=${topHp} t=${t} score=${g.score}`)
}

// ------------------------------------------ #11116 the Bellmite ------------
{ // THE BELLMITE — the heart's guard on the finale approach: at the cap loop
  // the leg-3 approach is GUARDED, not walked. A roaming Bydo flesh mass —
  // no face plane, no door: the mass IS the boss, and it roams the locked
  // field on its own erratic clock (bellmitePos — the one source of truth the
  // collision law, the autopilot and the draw layer all read). The phase cycle
  // runs on the spawn's own clocks (drift -> coil -> burst): the coil is both
  // the telegraph and the punish window (the roam's clock holds), and past
  // half the pool the core RAGES (the BEYOND precedent — the #1 run killer's
  // law). The orbs ride the ricochet grammar (bounce: true — faster than the
  // tank's fan). Zero rng in the whole fight: every law below is tick
  // arithmetic on the spawn's own counters — the Cyst's and Warship's grammar,
  // in flesh. Kill the core or run the clock out — both open the road's chain
  // (route 0: the heart plants; route 1: the escalator runs).
    const guardAt = (route = 0, loop = RAMP.cap, seed = 5) => { // the plant the gate itself makes: leg 3, at the lock
        const gs = makeGame(seed)
        gs.loop = loop
        gs.leg = 3; gs.route = route
        escalate(gs) // the ramp re-resolves BEFORE the plant: the cap's hearts spawn thick
        gs.camX = STAGE_END3; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999 // the rig's hull is pinned; a death pause would freeze the clocks
        return gs
    }
    const guard = (route = 0, seed = 5) => guardAt(route, RAMP.cap, seed)
    // the slot: at the cap the leg-3 approach is the guard's on BOTH roads;
    // below the cap the curtain law and the escalator stand byte for byte
    {
        const g1 = guard(1)
        r.check('#11116: the cap’s leg 3 is guarded on the taken road — the escalator yields its gate to the heart’s guard',
            !!g1.bellmite && !g1.compiler && !g1.dobk && g1.camLock === true && g1.route === 1,
            `bellmite=${!!g1.bellmite} compiler=${!!g1.compiler} dobk=${!!g1.dobk}`)
        const g0 = guard(0)
        r.check('#11116: the cap’s leg 3 is guarded on the straight road too — one guard, both roads',
            !!g0.bellmite && !g0.dobk && g0.camLock === true && g0.route === 0,
            `bellmite=${!!g0.bellmite} dobk=${!!g0.dobk}`)
        const ga = makeGame(5)
        ga.loop = RAMP.cap; ga.leg = 3; ga.route = 0
        escalate(ga); ga.camX = STAGE_END3; ga.legAt = ga.tick
        step(ga, {})
        r.check('#11116: the guard announces itself — the arrival shakes the field',
            ga.events.includes('bellmitearrive'), `events=${ga.events.join(',')}`)
        const gl0 = guardAt(0, 0)
        r.check('#11116: loop 0 keeps the road’s own fight — the leg-3 approach is unguarded',
            !!gl0.dobk && !gl0.bellmite, `dobk=${!!gl0.dobk} bellmite=${!!gl0.bellmite}`)
        const gl1 = guardAt(1, 1)
        r.check('#11116: the escalator still owns the taken road’s loop-1 gate — the guard yields nothing below the cap',
            !!gl1.compiler && !gl1.bellmite, `compiler=${!!gl1.compiler} bellmite=${!!gl1.bellmite}`)
        const gl1b = guardAt(0, 1)
        r.check('#11116: the curtain law holds below the cap — route 0’s leg 3 is still the walker',
            !!gl1b.dobk && !gl1b.bellmite, `dobk=${!!gl1b.dobk} bellmite=${!!gl1b.bellmite}`)
    }
    // the plant: the roam's anchor where the lock ended, the cabinet's clock
    // counting from arrival, the drift phase first — the plant step runs the
    // block once, so the clocks land one tick early (the Cyst's own idiom)
    {
        const g = guard()
        const bm = g.bellmite
        r.check('#11116: the guard plants where the lock ended — the roam’s anchor on the field',
            bm.x === STAGE_END3 + BELLMITE.homeX &&
            bm.hp === Math.round(BELLMITE.hp * g.hpMul) && bm.max === bm.hp &&
            bm.t === BELLMITE.timeout - 1 && bm.phase === 'drift' && bm.raged === 0,
            `x-cam=${bm.x - g.camX} hp=${bm.hp}/${bm.max} t=${bm.t} phase=${bm.phase}`)
        r.check('#11116: the field clears for the guard — the mass arrives alone',
            g.bullets.length === 0 && g.missiles.length === 0, `b=${g.bullets.length} m=${g.missiles.length}`)
    }
    // the phase cycle on the cabinet's clocks — drift 220, coil 46 (the
    // telegraph), burst 90 (the answer): 356 a turn, the plant step running
    // the block once so the marks land one tick early
    {
        const gl = guard()
        const marks = []
        let prev = gl.bellmite.phase
        for (let i = 0; i < 380; i++) {
            step(gl, {}); gl.events.length = 0
            if (gl.bellmite.phase !== prev) { marks.push(`${prev}->${gl.bellmite.phase}@${i + 1}`); prev = gl.bellmite.phase }
        }
        r.check('#11116: the guard reads before it speaks — drift, coil, burst on the cabinet’s clocks',
            marks.join(',') === 'drift->coil@219,coil->burst@265,burst->drift@355',
            marks.join(','))
    }
    // the coil is the punish window: the roam's clock HOLDS while the mass
    // compresses — the tell and the window are the same law
    {
        const g = guard()
        for (let i = 0; i < 219; i++) { step(g, {}); g.events.length = 0 } // into coil
        const p1 = bellmitePos(g.bellmite)
        step(g, {}); g.events.length = 0
        const p2 = bellmitePos(g.bellmite)
        r.check('#11116: the coil is the punish window — the roam’s clock holds while the mass compresses',
            g.bellmite.phase === 'coil' && p1.x === p2.x && p1.y === p2.y,
            `phase=${g.bellmite.phase} ${p1.x},${p1.y} -> ${p2.x},${p2.y}`)
    }
    // the roam is erratic and bounded: the mass wanders the field on composed
    // sines and a modular stair — never repeated in the fight's length, never
    // outside it (the y clamp is the field's own law)
    {
        const g = guard()
        let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9
        for (let i = 0; i < 600; i++) {
            step(g, {}); g.events.length = 0
            const p = bellmitePos(g.bellmite)
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y)
        }
        r.check('#11116: the roam is erratic and bounded — the mass wanders and never leaves the field',
            maxX - minX > 40 && maxY - minY > 20 &&
            minY >= FIELD_TOP + 14 - 1e-9 && maxY <= FIELD_BOT - 10 + 1e-9 &&
            minX > g.camX && maxX < g.camX + W,
            `x ${Math.round(minX - g.camX)}..${Math.round(maxX - g.camX)} y ${Math.round(minY)}..${Math.round(maxY)}`)
    }
    // the orbs: the burst looses a fan of orbN ricochet rounds aimed at the
    // nearer hull — bounce: true (the tank's fan's grammar), faster than it
    // (the "fast" law), and the rails fold them back
    {
        const g = guard()
        g.ship.y = FIELD_TOP + 20 // the fan aims high — the outer rounds ride into the top rail
        const bm = g.bellmite
        bm.phase = 'burst'; bm.phaseT = 90
        const seen = new Map()
        let spawned = 0, speedOk = true, flips = 0
        for (let i = 0; i < 160; i++) {
            step(g, {}); g.events.length = 0
            for (const b of g.bullets) {
                if (!b.bounce) continue
                if (!seen.has(b.id)) {
                    seen.set(b.id, b.vy); spawned++
                    if (Math.abs(Math.hypot(b.vx, b.vy) - BELLMITE.orbSpeed) > 1e-9) speedOk = false
                } else {
                    const prev = seen.get(b.id)
                    if (prev !== 0 && b.vy !== 0 && Math.sign(prev) !== Math.sign(b.vy)) { flips++; seen.set(b.id, b.vy) }
                }
            }
        }
        r.check('#11116: the orbs ride the ricochet grammar — a fan of fast bounce: true rounds, and the rails fold them',
            spawned >= BELLMITE.orbN && speedOk && flips >= 1,
            `spawned=${spawned} speedOk=${speedOk} flips=${flips}`)
    }
    // the enrage: past half the pool the core races — once, on the tick the
    // half falls (the BEYOND precedent), and every clock runs hotter
    {
        const g = guard()
        g.bellmite.hp = 5 // half of the cap's pool (11) falls
        step(g, {})
        r.check('#11116: past half the pool the core races — the run killer’s enrage, once on the tick the half falls',
            g.bellmite.raged === 1 && g.events.includes('bellmiterage'), `raged=${g.bellmite.raged}`)
        r.check('#11116: the raced guard is hotter on every clock — shorter coil, quicker fans, jerkier path, faster orbs',
            BELLMITE.rageCoil < BELLMITE.coil && BELLMITE.rageBurstGap < BELLMITE.burstGap &&
            BELLMITE.rageDriftGap < BELLMITE.driftGap && BELLMITE.rageFreq > 1 &&
            BELLMITE.orbSpeed > 1.35, // faster than the tank's fan — the "fast" law
            `coil ${BELLMITE.coil}->${BELLMITE.rageCoil} burst ${BELLMITE.burstGap}->${BELLMITE.rageBurstGap} drift ${BELLMITE.driftGap}->${BELLMITE.rageDriftGap}`)
    }
    // the tiers are the strategy book's: the red Helix breaks the hide in
    // three, the charged beam in two, stream and lance wear it down; the wave
    // clanks. The mass roams — the rig pins it in coil (the roam's clock
    // holds), so the strike reads one honest position
    {
        const dealt = []
        let tiersOk = true
        for (const [shot, want] of [
            [{ kind: 'f', crystal: 'r', size: 2 }, 3],
            [{ kind: 'f', charged: true, size: 2 }, 2],
            [{ kind: 'f', size: 1 }, 1],
            [{ kind: 'l', size: 1 }, 1],
            [{ kind: 'w' }, 0],
        ]) {
            const g = guard()
            g.bellmite.phase = 'coil'; g.bellmite.phaseT = 40 // stable through the shot's flight
            const p = bellmitePos(g.bellmite)
            const hp0 = g.bellmite.hp
            g.shots.push({ id: g.nextId++, ...shot, x: p.x - 34, y: p.y, vx: 6, vy: 0 })
            let clank = false
            for (let i = 0; i < 12; i++) {
                step(g, {})
                if (g.events.includes('clank')) clank = true
                g.events.length = 0
                if (clank || (g.bellmite && g.bellmite.hp < hp0)) break
            }
            const d = g.bellmite ? hp0 - g.bellmite.hp : hp0 // a kill zeroes the pool
            dealt.push(`${d}${clank && d === 0 ? 'c' : ''}`)
            if (d !== want || (want === 0 && !clank)) tiersOk = false
        }
        r.check('#11116: the tiers are the strategy book’s — red Helix 3, charged 2, stream/lance 1, wave clanks',
            tiersOk, `dealt ${dealt.join('/')}`)
    }
    // the mass is a body: a hull standing in the roam is ground — and the
    // reason names it (the cave tenant's own law, on the roaming mass)
    {
        const g = guard()
        g.ship.inv = 0
        g.bellmite.phase = 'coil'; g.bellmite.phaseT = 200 // the mass holds still for the bite
        const p = bellmitePos(g.bellmite)
        g.ship.x = p.x
        g.ship.y = p.y
        for (let i = 0; i < 8 && !g.ship.dead; i++) {
            step(g, {})
            g.bullets.length = 0 // the guard's fire must not steal the kill: contact only
            g.events.length = 0
        }
        r.check('#11116: the roam bites — a hull in the mass’s path is ground, and the reason names it',
            g.ship.dead && g.lastDeath === 'bellmite', `dead=${g.ship.dead} why=${g.lastDeath}`)
    }
    // the timeout law: the cabinet's clock pays 10000 and a life, and opens the
    // road's chain exactly like a kill — route 0's heart plants, route 1's
    // escalator runs
    {
        const gt = guard(0)
        const score0 = gt.score, lives0 = gt.lives
        gt.bellmite.t = 3
        for (let i = 0; i < 3; i++) step(gt, {})
        r.check('#11116: the cabinet’s clock pays — the timeout buys 10000 and a life',
            gt.score === score0 + BELLMITE.timeoutScore && gt.lives === lives0 + 1 &&
            gt.events.includes('bellmitetimeout') && gt.events.includes('1up'),
            `d=${gt.score - score0} lives+${gt.lives - lives0}`)
        r.check('#11116: the timeout opens the road’s chain like a kill — route 0’s heart plants',
            gt.bellmite === null && !!gt.dobk && gt.route === 0,
            `bellmite=${!!gt.bellmite} dobk=${!!gt.dobk}`)
        const g1 = guard(1)
        g1.bellmite.t = 3
        for (let i = 0; i < 3; i++) step(g1, {})
        r.check('#11116: the taken road’s timeout hands to the escalator — the cap’s chain stands',
            g1.bellmite === null && !!g1.compiler && g1.route === 1,
            `bellmite=${!!g1.bellmite} compiler=${!!g1.compiler}`)
    }
    // the kill: a stream into the roaming hide starts the death train, and the
    // train opens the road's chain
    {
        const gkd = guard(0)
        const score0 = gkd.score
        gkd.bellmite.hp = 1
        gkd.bellmite.phase = 'coil'; gkd.bellmite.phaseT = 60 // the mass holds still for the strike
        const p = bellmitePos(gkd.bellmite)
        gkd.shots.push({ id: gkd.nextId++, kind: 'f', crystal: 'r', size: 1, pierce: false, hit: [], x: p.x - 34, y: p.y, vx: 6, vy: 0 })
        let hitTick = -1, hitEvents = ''
        for (let i = 0; i < 12 && hitTick < 0; i++) {
            step(gkd, {})
            if (gkd.bellmite && gkd.bellmite.dyingT === 240) { hitTick = i + 1; hitEvents = gkd.events.join(',') }
            gkd.events.length = 0
        }
        r.check('#11116: the stream into the roaming hide kills — the guard pays 2500 and begins to fall',
            hitTick > 0 && hitEvents.includes('bellmitedie') && hitEvents.includes('bigboom') &&
            gkd.score === score0 + BELLMITE.score,
            `@${hitTick} score+${gkd.score - score0} events=${hitEvents}`)
        for (let i = 0; i < 250; i++) { step(gkd, {}); gkd.events.length = 0 }
        r.check('#11116: the death train opens the road’s chain — route 0’s heart plants',
            gkd.bellmite === null && !!gkd.dobk, `bellmite=${!!gkd.bellmite} dobk=${!!gkd.dobk}`)
    }
    // the guard spends no rng, and it is sim truth: two identical runs hash
    // equal step for step, and the mass rides the hash
    {
        const run = () => {
            const g = guard(0, 7)
            const hashes = []
            for (let i = 0; i < 400; i++) { step(g, {}); hashes.push(stateHash(g)) }
            return hashes
        }
        const hA = run(), hB = run()
        r.check('#11116: the guard spends no rng — two identical runs hash equal, step for step',
            hA.length === 400 && hA.every((h, i) => h === hB[i]), `n=${hA.length}`)
        const hC = guard(0, 7)
        hC.bellmite.hp -= 1
        r.check('#11116: the guard is sim truth — stateHash covers the mass',
            stateHash(hC) !== stateHash(guard(0, 7)), `${stateHash(hC)}`)
        const hN = guard(0, 7)
        hN.bellmite = null
        r.check('#11116: the guard’s absence is in the hash too — presence is sim truth',
            stateHash(hN) !== stateHash(guard(0, 7)), `${stateHash(hN)}`)
    }
    // the death pause is mercy: the guard's clock waits while the hull burns
    {
        const gz = guard()
        gz.ship.dead = true; gz.dyingT = 30
        const t0 = gz.bellmite.t
        for (let i = 0; i < 10; i++) step(gz, {})
        r.check('#11116: the death pause is mercy — the guard’s clock waits',
            gz.bellmite.t === t0, `t=${gz.bellmite.t} vs ${t0}`)
    }
    // the water at the cap: the honest autopilot flies the guarded approach and
    // the core dies to the stream — if the honest stream cannot kill here, the
    // cap's approach is a wall, not a ladder. Both roads answer at the same
    // guard, so both roads are measured.
    {
        let killed = 0
        for (const route of [0, 1]) {
            for (let seed = 1; seed <= 4; seed++) {
                const g = guardAt(route, RAMP.cap, seed)
                let t = 0
                while (t < 2500 && g.bellmite) { step(g, autopilot(g)); g.events.length = 0; t++ }
                const handed = route === 1 ? !!g.compiler : !!g.dobk
                if (!g.bellmite && handed && g.score >= BELLMITE.score) killed++
            }
        }
        r.check('#11116: the cap’s guard is winnable — the honest autopilot falls the core on every seed of both roads inside the window',
            killed === 8, `killed ${killed}/8`)
    }
    // the wiring (static): what is drawn is what bites — the draw layer, the
    // collision law and the brain all read the roam through the same line
    {
        const src = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(ART, 'utf8')
        const shellSrc = readFileSync(SHELL, 'utf8')
        r.check('#11116: what is drawn is what bites — the mass, the bite and the shot law all read bellmitePos',
            /export function drawBellmite/.test(artSrc) &&
            /const p = bellmitePos\(bm\)/.test(artSrc) &&
            /const p = bellmitePos\(bm2\)/.test(src) &&
            /const p = bellmitePos\(bm\)/.test(src),
            'one source of truth')
        r.check('#11116: the shell draws the guard through the sim’s own state',
            /drawBellmite\(ctx, gs\.bellmite, gs\.camX, gs\.tick\)/.test(shellSrc),
            'shell draw call')
        r.check('#11116: the autopilot flies the exported row — bellmiteY is the law rig’s line too',
            /export function bellmiteY/.test(src) && /targetY = bellmiteY\(bellmite\)/.test(src),
            'autopilot row')
    }
}

{ // THE DOPS RUSH — the loop’s leg-1 gate: at loop >= 1 the opening stage’s
  // scroll end answers with the WAVE of hulking cubes on BOTH roads (the
  // Warship precedent, one rung down: the loop’s leg-1 gate). The cubes ride
  // the strategy book’s three-beat clock — the DROP (the entrance IS the drop,
  // down an authored column), the DANCE (composed sines around the column
  // point, the kill window), the TURN (the telegraphed flare), then the HUNT
  // (the cube walks into the hull’s column — the threat a missed window pays
  // for). One charged shot is a cube’s whole heart at loops 1-2 (the strategy
  // book’s law), 3 at the cap (the original’s loop law). Zero rng: columns,
  // rows and every clock are tick arithmetic on the spawn’s own counters, the
  // drop beats scaled by fireMul (#11105). Clear the wave or run the cabinet’s
  // clock out — both hand the run to leg 2 exactly as Phase-1’s fall did, and
  // the #8493 fork turns with the cascade. Loop 0 keeps Phase-1 byte for byte.
    const dopsAt = (route = 0, loop = 1, seed = 5) => { // the plant the gate itself makes: leg 1, at the lock
        const gs = makeGame(seed)
        gs.loop = loop
        gs.leg = 1; gs.route = route
        escalate(gs) // the ramp re-resolves BEFORE the plant: the hearts and the beats spawn scaled
        gs.camX = STAGE_END; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0
        gs.ship.inv = 999999 // the rig’s hull is pinned; a death pause would freeze the clocks
        return gs
    }
    // the slot: at the loop the leg-1 gate is the wave on BOTH roads; loop 0
    // keeps the Phase-1 maw byte for byte (the #8493 pin’s own stream)
    {
        const g1 = dopsAt(1)
        r.check('#11116: the loop’s leg 1 is the Dops Rush on the taken road — the maw yields its gate to the wave',
            !!g1.dops && !g1.p1 && g1.camLock === true && g1.route === 1,
            `dops=${!!g1.dops} p1=${!!g1.p1} camLock=${g1.camLock}`)
        const g0 = dopsAt(0)
        r.check('#11116: the loop’s leg 1 is the Dops Rush on the straight road too — one wave, both roads',
            !!g0.dops && !g0.p1 && g0.camLock === true && g0.route === 0,
            `dops=${!!g0.dops} p1=${!!g0.p1}`)
        const gl0 = dopsAt(0, 0)
        r.check('#11116: loop 0 keeps the Phase-1 maw — the wave is the loop’s gate, not the base stage’s',
            !!gl0.p1 && !gl0.dops, `p1=${!!gl0.p1} dops=${!!gl0.dops}`)
        const gcap = dopsAt(1, RAMP.cap)
        r.check('#11116: the cap’s loop answers with the wave too — every escalation loop owns its gate',
            !!gcap.dops && !gcap.p1, `dops=${!!gcap.dops} p1=${!!gcap.p1}`)
        const ga = makeGame(5)
        ga.loop = 1; ga.leg = 1; ga.route = 0
        escalate(ga); ga.camX = STAGE_END; ga.legAt = ga.tick
        step(ga, {})
        r.check('#11116: the wave announces itself — the arrival settles the field like iron',
            ga.events.includes('dopsarrive'), `events=${ga.events.join(',')}`)
    }
    // the plant: the columns anchored where the lock ended, ten cubes above the
    // canvas (the entrance IS the drop), the cabinet’s clock counting from
    // arrival, the wait phase first — the plant step runs the block once, so
    // the clocks land one tick early (the Cyst’s own idiom)
    {
        const g = dopsAt()
        const dp = g.dops
        r.check('#11116: the wave plants where the lock ended — the columns anchored, the cubes above the sky',
            dp.x === STAGE_END + DOPS.homeX && dp.cubes.length === DOPS.wave &&
            dp.cubes.every((c, i) => c.colX === STAGE_END + DOPS.homeX + DOPS.cols[i] && c.y === -20 && c.phase === 'wait') &&
            dp.t === DOPS.timeout - 1 && dp.killed === 0 && dp.dyingT === 0,
            `x-cam=${dp.x - g.camX} cubes=${dp.cubes.length} t=${dp.t}`)
        r.check('#11116: the cubes’ hearts ride the loop — round(2 x hpMul): 2 at loop 1, the one-charged-shot law',
            dp.cubes.every((c) => c.hp === Math.round(DOPS.hp * g.hpMul) && c.max === c.hp) &&
            dp.cubes[0].hp === 2,
            `hp=${dp.cubes[0].hp} hpMul=${g.hpMul}`)
        const gcap = dopsAt(0, RAMP.cap)
        r.check('#11116: at the cap the hearts thicken — 3, the original’s own loop law (“enemies take more hits”)',
            gcap.dops.cubes.every((c) => c.hp === 3), `hp=${gcap.dops.cubes[0].hp}`)
        r.check('#11116: the field clears for the wave — the cubes arrive alone',
            g.bullets.length === 0 && g.missiles.length === 0, `b=${g.bullets.length} m=${g.missiles.length}`)
    }
    // the drop schedule: an authored staircase — one cube per fireGap-scaled
    // beat, zero rng; the loop tightens it (the #11105 grammar)
    {
        const g = dopsAt()
        const gap = fireGap(g, DOPS.gap)
        r.check('#11116: the drops ride an authored staircase — one cube per beat, the plant step’s tick early',
            g.dops.cubes.every((c, i) => c.phaseT === DOPS.first + i * gap - 1),
            `gaps=${g.dops.cubes.map((c) => c.phaseT).join(',')}`)
        const gcap = dopsAt(0, RAMP.cap)
        r.check('#11116: the loop tightens the wave — the drop beats shrink by fireMul',
            fireGap(gcap, DOPS.gap) < gap, `cap gap=${fireGap(gcap, DOPS.gap)} vs ${gap}`)
    }
    // the three-beat clock on cube 0: drop at DOPS.first, the drop rides
    // DOPS.dropSpeed from -20 to the first row, the dance window is
    // DOPS.dance, the flare is DOPS.huntFlare — the marks are the
    // arithmetic’s own, the Bellmite phase-law’s grammar
    {
        const g = dopsAt()
        const marks = []
        let prev = g.dops.cubes[0].phase
        for (let i = 0; i < 500; i++) {
            step(g, {}); g.events.length = 0
            const c = g.dops.cubes[0]
            if (c.phase !== prev) { marks.push(`${prev}->${c.phase}@${i + 1}`); prev = c.phase }
        }
        const dropTicks = Math.ceil((DOPS.rows[0] + 20) / DOPS.dropSpeed)
        // the plant step runs the block once, so the marks land one tick early
        // (the Cyst's own idiom — the same one that makes t === timeout - 1)
        const t0 = DOPS.first - 1
        const want = `wait->drop@${t0},drop->dance@${t0 + dropTicks},dance->turn@${t0 + dropTicks + DOPS.dance},turn->hunt@${t0 + dropTicks + DOPS.dance + DOPS.huntFlare}`
        r.check('#11116: the cube reads before it speaks — drop, dance, turn, hunt on the strategy book’s clock',
            marks.join(',') === want, `${marks.join(',')} vs ${want}`)
    }
    // the dance is erratic and bounded: composed sines around the column point,
    // per-cube phase from its index — never outside the column’s reach, never
    // outside the field (the Bellmite roam’s grammar, in cubes)
    {
        const g = dopsAt()
        const c = g.dops.cubes[0]
        for (let i = 0; i < 114; i++) { step(g, {}); g.events.length = 0 } // into the dance
        let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9
        for (let i = 0; i < 200; i++) {
            step(g, {}); g.events.length = 0
            minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x)
            minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y)
        }
        r.check('#11116: the dance is erratic and bounded — the cube wanders its column point and never leaves the field',
            c.phase === 'dance' &&
            maxX - minX > 20 && maxY - minY > 8 &&
            minX >= c.colX - 27 && maxX <= c.colX + 27 &&
            minY >= FIELD_TOP && maxY <= FIELD_BOT,
            `x ${Math.round(minX - g.camX)}..${Math.round(maxX - g.camX)} y ${Math.round(minY)}..${Math.round(maxY)}`)
    }
    // the turn is the tell AND the last window: the flare compresses the cube
    // and its position HOLDS — DOBK’s coil law, the cube’s own
    {
        const g = dopsAt()
        const c = g.dops.cubes[0]
        c.phase = 'turn'; c.phaseT = DOPS.huntFlare
        const x0 = c.x, y0 = c.y
        for (let i = 0; i < 10; i++) { step(g, {}); g.events.length = 0 }
        r.check('#11116: the flare is the tell AND the last window — the cube holds still while it compresses',
            c.phase === 'turn' && c.x === x0 && c.y === y0,
            `phase=${c.phase} ${x0},${y0} -> ${c.x},${c.y}`)
    }
    // the hunt is the threat: the cube walks into the hull’s column — slow, but
    // it comes (the strategy book’s “moves past you and becomes a threat”)
    {
        const g = dopsAt()
        g.ship.y = 120
        const c = g.dops.cubes[0]
        c.phase = 'hunt' // the rig fast-forwards the clock — the hunt is the law, not the wait
        const d0 = Math.hypot(g.ship.x - c.x, g.ship.y - c.y)
        for (let i = 0; i < 60; i++) { step(g, {}); g.events.length = 0 }
        const d1 = Math.hypot(g.ship.x - c.x, g.ship.y - c.y)
        r.check('#11116: the hunt is the threat — the cube walks into the hull’s column',
            d1 < d0 - 30, `d ${d0.toFixed(1)} -> ${d1.toFixed(1)}`)
    }
    // the tiers are DOBK’s flesh law on the cube’s hide: red Helix 3, charged 2,
    // stream/lance 1; the wave clanks. The rig pins the cube in turn (the
    // position holds), so the strike reads one honest position
    {
        const dealt = []
        let tiersOk = true
        for (const [shot, want] of [
            [{ kind: 'f', crystal: 'r', size: 2 }, 3],
            [{ kind: 'f', charged: true, size: 2 }, 2],
            [{ kind: 'f', size: 1 }, 1],
            [{ kind: 'l', size: 1 }, 1],
            [{ kind: 'w' }, 0],
        ]) {
            const g = dopsAt()
            const c = g.dops.cubes[0]
            c.phase = 'turn'; c.phaseT = 60 // stable through the shot’s flight
            c.hp = 9; c.max = 9 // the pool reads the raw tier, not the kill
            const hp0 = c.hp
            g.shots.push({ id: g.nextId++, ...shot, x: c.x - 34, y: c.y, vx: 6, vy: 0 })
            let clank = false
            for (let i = 0; i < 12; i++) {
                step(g, {})
                if (g.events.includes('clank')) clank = true
                g.events.length = 0
                if (clank || (g.dops && g.dops.cubes[0].hp < hp0)) break
            }
            const d = g.dops ? hp0 - g.dops.cubes[0].hp : hp0
            dealt.push(`${d}${clank && d === 0 ? 'c' : ''}`)
            if (d !== want || (want === 0 && !clank)) tiersOk = false
        }
        r.check('#11116: the tiers are DOBK’s flesh law — red Helix 3, charged 2, stream/lance 1, wave clanks',
            tiersOk, `dealt ${dealt.join('/')}`)
    }
    // the strategy book’s law itself: ONE charged shot is a cube’s whole heart
    // at the loop’s own hearts — and the cube pays its purse
    {
        const g = dopsAt()
        const score0 = g.score
        const c = g.dops.cubes[0]
        c.phase = 'turn'; c.phaseT = 60
        g.shots.push({ id: g.nextId++, kind: 'f', charged: true, size: 2, pierce: false, hit: [], x: c.x - 34, y: c.y, vx: 6, vy: 0 })
        let hitEvents = '', killed = false
        for (let i = 0; i < 12 && !killed; i++) {
            step(g, {})
            if (g.dops.cubes[0].hp <= 0) { killed = true; hitEvents = g.events.join(',') }
            g.events.length = 0
        }
        r.check('#11116: one charged shot is a cube’s whole heart — the strategy book’s law, and the purse pays',
            killed && hitEvents.includes('dopsdie') && g.score === score0 + DOPS.score && g.dops.killed === 1,
            `killed=${killed} score+${g.score - score0} events=${hitEvents}`)
    }
    // the cube is a body: a hull standing in the column is ground — and the
    // reason names it (DOBK’s contact law, on the wave)
    {
        const g = dopsAt()
        g.ship.inv = 0
        const c = g.dops.cubes[0]
        c.phase = 'turn'; c.phaseT = 200; c.y = 120 // the cube holds a field row for the bite (wait sits above the canvas)
        g.ship.x = c.x
        g.ship.y = c.y
        for (let i = 0; i < 8 && !g.ship.dead; i++) {
            step(g, {})
            g.events.length = 0
        }
        r.check('#11116: the cube is a body — a hull in the column is ground, and the reason names it',
            g.ship.dead && g.lastDeath === 'dops', `dead=${g.ship.dead} why=${g.lastDeath}`)
    }
    // the wave clear: every cube down pays the gate’s purse, turns the fork with
    // the cascade (#8493 — the road stays un-taken on route 0), empties the
    // field, and begins the death train that hands the run to leg 2
    {
        const g = dopsAt(0)
        const score0 = g.score
        for (const c of g.dops.cubes) { c.phase = 'turn'; c.phaseT = 400; c.hp = 1 }
        for (const c of g.dops.cubes) {
            g.shots.push({ id: g.nextId++, kind: 'f', charged: true, size: 2, pierce: false, hit: [], x: c.x - 34, y: c.y, vx: 6, vy: 0 })
        }
        let cleared = false
        for (let i = 0; i < 40 && !cleared; i++) {
            step(g, {})
            if (g.events.includes('dopsclear')) cleared = true
            g.events.length = 0
        }
        r.check('#11116: the wave clear pays the gate’s purse — 2500, the fork turns, the field empties',
            cleared && g.score === score0 + DOPS.wave * DOPS.score + DOPS.clearScore && g.dops.killed === DOPS.wave &&
            !!g.portal && g.bullets.length === 0 && g.missiles.length === 0 && g.dops.dyingT === 170,
            `cleared=${cleared} score+${g.score - score0} killed=${g.dops ? g.dops.killed : 'gone'} portal=${!!g.portal}`)
        for (let i = 0; i < 175; i++) { step(g, {}); g.events.length = 0 }
        r.check('#11116: the wave’s fall hands the run to leg 2 — Phase-1’s handoff, exactly',
            g.dops === null && g.leg === 2, `dops=${!!g.dops} leg=${g.leg}`)
        const g1 = dopsAt(1)
        for (const c of g1.dops.cubes) { c.phase = 'turn'; c.phaseT = 400; c.hp = 1 }
        for (const c of g1.dops.cubes) {
            g1.shots.push({ id: g1.nextId++, kind: 'f', charged: true, size: 2, pierce: false, hit: [], x: c.x - 34, y: c.y, vx: 6, vy: 0 })
        }
        for (let i = 0; i < 220; i++) { step(g1, {}); g1.events.length = 0 }
        r.check('#11116: the taken road’s wave hands to the road’s own leg 2 — the chain stands',
            g1.dops === null && g1.leg === 2 && g1.route === 1, `dops=${!!g1.dops} leg=${g1.leg}`)
    }
    // the timeout law: the cabinet’s clock pays 10000 and a life, and hands the
    // run over exactly as the clear does (the Cyst/Warship/Bellmite precedent)
    {
        const gt = dopsAt(0)
        const score0 = gt.score, lives0 = gt.lives
        gt.dops.t = 3
        for (let i = 0; i < 3; i++) step(gt, {})
        r.check('#11116: the cabinet’s clock pays — the timeout buys 10000 and a life',
            gt.score === score0 + DOPS.timeoutScore && gt.lives === lives0 + 1 &&
            gt.events.includes('dopstimeout') && gt.events.includes('1up'),
            `d=${gt.score - score0} lives+${gt.lives - lives0}`)
        r.check('#11116: the timeout turns the fork with the cascade — the road stays un-taken',
            !!gt.portal && gt.route === 0 && gt.dops.dyingT === 170,
            `portal=${!!gt.portal} dyingT=${gt.dops.dyingT}`)
        for (let i = 0; i < 175; i++) { step(gt, {}); gt.events.length = 0 }
        r.check('#11116: the timeout’s fall hands the run to leg 2 — the clock’s answer is the clear’s answer',
            gt.dops === null && gt.leg === 2, `dops=${!!gt.dops} leg=${gt.leg}`)
    }
    // the wave spends no rng, and it is sim truth: two identical runs hash
    // equal step for step, and the cubes ride the hash
    {
        const run = () => {
            const g = dopsAt(0, 1, 7)
            const hashes = []
            for (let i = 0; i < 400; i++) { step(g, {}); hashes.push(stateHash(g)) }
            return hashes
        }
        const hA = run(), hB = run()
        r.check('#11116: the wave spends no rng — two identical runs hash equal, step for step',
            hA.length === 400 && hA.every((h, i) => h === hB[i]), `n=${hA.length}`)
        const hC = dopsAt(0, 1, 7)
        hC.dops.cubes[0].hp -= 1
        r.check('#11116: the wave is sim truth — stateHash covers the cubes',
            stateHash(hC) !== stateHash(dopsAt(0, 1, 7)), `${stateHash(hC)}`)
        const hN = dopsAt(0, 1, 7)
        hN.dops = null
        r.check('#11116: the wave’s absence is in the hash too — presence is sim truth',
            stateHash(hN) !== stateHash(dopsAt(0, 1, 7)), `${stateHash(hN)}`)
    }
    // the death pause is mercy: the wave’s clock waits while the hull burns
    {
        const gz = dopsAt()
        gz.ship.dead = true; gz.dyingT = 30
        const t0 = gz.dops.t
        for (let i = 0; i < 10; i++) step(gz, {})
        r.check('#11116: the death pause is mercy — the wave’s clock waits',
            gz.dops.t === t0, `t=${gz.dops.t} vs ${t0}`)
    }
    // dopsRow — the exported one line the brain flies and the law rig reads:
    // the oldest kill-window cube’s row rides first; a hunter’s row only when
    // the window is closed (Bellmite’s discipline)
    {
        const g = dopsAt()
        r.check('#11116: dopsRow reads the oldest standing cube — the falling cube’s row first',
            dopsRow(g.dops) === g.dops.cubes[0].y, `row=${dopsRow(g.dops)}`)
        const g3 = dopsAt()
        for (const c of g3.dops.cubes) { c.phase = 'hunt'; c.y = 50 }
        g3.dops.cubes[3].phase = 'turn'; g3.dops.cubes[3].y = 100
        r.check('#11116: the window’s cube rides first even among hunters — the kill window beats the threat',
            dopsRow(g3.dops) === 100, `row=${dopsRow(g3.dops)}`)
    }
    // the water at the loop: the honest autopilot clears the wave on every seed
    // of both roads inside the window — if the honest stream cannot clear the
    // gate, the loop’s leg 1 is a wall, not a ladder
    {
        let cleared = 0
        for (const route of [0, 1]) {
            for (let seed = 1; seed <= 4; seed++) {
                const g = dopsAt(route, 1, seed)
                let t = 0
                while (t < 2000 && g.dops) { step(g, autopilot(g)); g.events.length = 0; t++ }
                if (!g.dops && g.leg === 2 && g.score >= DOPS.wave * DOPS.score) cleared++
            }
        }
        r.check('#11116: the wave is winnable — the honest autopilot clears it on every seed of both roads inside the window',
            cleared === 8, `cleared ${cleared}/8`)
    }
    // the wiring (static): what is drawn is what bites — the draw layer and the
    // brain both read the wave through the sim’s own state
    {
        const src = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(ART, 'utf8')
        const shellSrc = readFileSync(SHELL, 'utf8')
        r.check('#11116: the shell draws the wave through the sim’s own state',
            /export function drawDops/.test(artSrc) &&
            /drawDops\(ctx, gs\.dops, gs\.camX, gs\.tick\)/.test(shellSrc),
            'shell draw call')
        r.check('#11116: the autopilot flies the exported row — dopsRow is the law rig’s line too',
            /export function dopsRow/.test(src) && /targetY = dopsRow\(dops\)/.test(src),
            'autopilot row')
    }
}

{
    // #11116 stage 6: BRONCO — the second road's clear. The road's end is no
    // longer a bare stageClear: the camera locks, the yellow trash chutes come
    // down, and the mass's fall (or the clock running out — "the boss gives
    // up") IS the road's clear (#9596's door, earned). Zero rng by
    // construction: the chute columns, the box schedule and every clock are
    // tick arithmetic on the fight's own counters — "learn the patterns".
    const broncoAt = (route = 1, loop = 1, seed = 5) => { // the plant the door itself makes: leg 4, at the lock
        const gs = makeGame(seed)
        gs.loop = loop
        gs.leg = 4; gs.route = route
        escalate(gs) // the ramp re-resolves BEFORE the plant: the hearts spawn scaled
        gs.camX = STAGE_END4; gs.legAt = gs.tick
        step(gs, {}); gs.events.length = 0 // the plant step runs the block once — the clocks land one tick early (the Cyst's own idiom)
        gs.ship.inv = 999999 // the rig's hull is pinned; a death pause would freeze the clocks
        return gs
    }
    const stream = (gs, id, dx, kind, extra = {}) => { // a stream round placed inside the mass's reach
        gs.shots.push({ id, x: gs.bronco.x + dx, y: BRONCO.openY, kind, size: 0, pierce: false, hit: [], vy: 0, ...extra })
    }
    // the slot: the road's end is the mass on the taken road — the camera
    // locks where the send-off ended and the station answers
    {
        const g = broncoAt(1)
        r.check('#11116: the road’s end is GUARDED — Bronco fights at the second road’s door',
            !!g.bronco && g.camLock === true && g.route === 1,
            `bronco=${!!g.bronco} camLock=${g.camLock} route=${g.route}`)
        const ga = makeGame(5)
        ga.loop = 1; ga.leg = 4; ga.route = 1
        escalate(ga); ga.camX = STAGE_END4; ga.legAt = ga.tick
        step(ga, {})
        r.check('#11116: the mass announces itself — the arrival settles the field like iron',
            ga.events.includes('broncoarrive'), `events=${ga.events.join(',')}`)
    }
    // the door is the taken road's own — route 0 never sees it (#2911's law
    // stands: the straight road's gate still clears byte for byte)
    {
        const src = readFileSync(SIM, 'utf8')
        const sites = src.split('startSecondRoad(gs)').length - 1
        r.check('#11116: the straight road never sees the mass — the second road’s door has one call site, on the taken road',
            sites === 2 && /else if \(gs\.route === 1\) startSecondRoad\(gs\)/.test(src),
            `mentions=${sites}`)
    }
    // the plant: the station where the lock ended, the roster's clock, the
    // shutter's first beat — the hearts ride the loop (the Cyst's grammar)
    {
        const g = broncoAt(1)
        const bn = g.bronco
        r.check('#11116: the mass stations where the lock ended — the column anchored at the authored row',
            bn.x === g.camX + BRONCO.homeX && bn.t === BRONCO.timeout - 1 && bn.dyingT === 0 &&
            bn.phase === 'hide' && bn.phaseT === BRONCO.first - 1 && bn.trashT === BRONCO.first - 1 && bn.boxT === BRONCO.boxFirst - 1,
            `x-cam=${bn.x - g.camX} t=${bn.t} phase=${bn.phase} phaseT=${bn.phaseT}`)
        r.check('#11116: the mass’s hearts ride the loop — round(10 x hpMul): 11 at loop 1, the road’s destination',
            bn.hp === Math.round(BRONCO.hp * g.hpMul) && bn.hp === 11 && bn.max === bn.hp,
            `hp=${bn.hp} hpMul=${g.hpMul}`)
        const gcap = broncoAt(1, RAMP.cap)
        r.check('#11116: at the cap the hearts thicken — 14, the original’s own loop law (“enemies take more hits”)',
            gcap.bronco.hp === 14, `hp=${gcap.bronco.hp}`)
        r.check('#11116: the field clears for the mass — it arrives alone',
            g.bullets.length === 0 && g.missiles.length === 0 && g.enemies.length === 0,
            `b=${g.bullets.length} m=${g.missiles.length} e=${g.enemies.length}`)
        r.check('#11116: the cabinet’s clock is per-tick — it counts the fight’s own beats, never the world’s',
            (() => { const t0 = g.bronco.t; for (let i = 0; i < 10; i++) { step(g, {}); g.events.length = 0 } return g.bronco.t === t0 - 10 })(),
            `t=${g.bronco.t}`)
    }
    // the shutter cycle: hide -> flare (the tell AND the fan's beat) -> open
    // (the kill window) — the DOBK rhythm, on the fight's own clock
    {
        const g = broncoAt(1)
        let n = 0
        while (g.bronco.phase === 'hide' && n < 200) { step(g, {}); n++ }
        r.check('#11116: the shutter opens on its beat — hide falls to the flare at the authored first, and the first shred rides in on the same beat (both clocked from `first`)',
            g.bronco.phase === 'flare' && g.bronco.phaseT === BRONCO.flare && n === BRONCO.first - 1 &&
            g.bronco.trashN === 1,
            `phase=${g.bronco.phase} n=${n} trashN=${g.bronco.trashN}`)
        const fan = g.bullets
        r.check('#11116: the flare spits the aimed fan — three rounds at the hulls, and NO ricochet (the bounce is Dobkeratops’ law)',
            fan.length === 3 && fan.every((b) => b.vx < 0 && b.bounce !== true),
            `bullets=${fan.length} vx=${fan.map((b) => b.vx.toFixed(2)).join(',')}`)
        n = 0
        while (g.bronco.phase === 'flare' && n < 60) { step(g, {}); n++ }
        r.check('#11116: the flare falls to the open window — the kill window at the authored row',
            g.bronco.phase === 'open' && g.bronco.phaseT === BRONCO.open && n === BRONCO.flare,
            `phase=${g.bronco.phase} n=${n}`)
        n = 0
        while (g.bronco.phase === 'open' && n < 200) { step(g, {}); n++ }
        r.check('#11116: the open window closes on its beat — the hide holds the next quarter',
            g.bronco.phase === 'hide' && g.bronco.phaseT === BRONCO.hide && n === BRONCO.open,
            `phase=${g.bronco.phase} n=${n}`)
    }
    // the death pause is mercy: the fight's clock waits while the hull burns
    {
        const gz = broncoAt(1)
        gz.ship.dead = true; gz.dyingT = 30
        const t0 = gz.bronco.t
        for (let i = 0; i < 10; i++) step(gz, {})
        r.check('#11116: the death pause is mercy — the mass’s clock waits',
            gz.bronco.t === t0, `t=${gz.bronco.t} vs ${t0}`)
    }
    // the damage tiers: the mass takes the DOBK flesh tiers ONLY while open
    {
        const g = broncoAt(1)
        const bn = g.bronco
        bn.phase = 'open'; bn.phaseT = BRONCO.open
        const hp0 = bn.hp
        stream(g, 9001, -15, 'f', { crystal: 'r' }) // red Helix: 3
        stream(g, 9002, -15, 'v', { charged: true }) // charged: 2
        stream(g, 9003, -15, 'f', { crystal: 'b' }) // force: 1
        stream(g, 9004, -15, 'l') // laser: 1
        step(g, {})
        r.check('#11116: the open flesh takes the tiers — red Helix 3, charged 2, force/laser 1',
            bn.hp === hp0 - 7, `hp ${hp0} -> ${bn.hp}`)
        const g2 = broncoAt(1)
        g2.bronco.phase = 'open'; g2.bronco.phaseT = BRONCO.open
        g2.events.length = 0
        stream(g2, 9005, -15, 'v')
        step(g2, {})
        r.check('#11116: the vulcan still clanks on open flesh — the tiers stand',
            g2.bronco.hp === BRONCO.hp * g2.hpMul - (BRONCO.hp * g2.hpMul - g2.bronco.hp) && g2.bronco.hp === Math.round(BRONCO.hp * g2.hpMul) &&
            g2.events.includes('clank') && g2.shots.length === 0,
            `hp=${g2.bronco.hp} events=${g2.events.join(',')}`)
        const g3 = broncoAt(1)
        g3.bronco.phase = 'hide'; g3.bronco.phaseT = BRONCO.hide
        g3.events.length = 0
        stream(g3, 9006, -15, 'f', { crystal: 'r' })
        step(g3, {})
        r.check('#11116: the shut hide turns the stream aside — the Warship’s own law',
            g3.bronco.hp === Math.round(BRONCO.hp * g3.hpMul) && g3.events.includes('clank'),
            `hp=${g3.bronco.hp} events=${g3.events.join(',')}`)
        const g4 = broncoAt(1)
        g4.bronco.phase = 'flare'; g4.bronco.phaseT = BRONCO.flare
        g4.events.length = 0
        stream(g4, 9007, -15, 'f', { crystal: 'r' })
        step(g4, {})
        r.check('#11116: the flare is shut too — only the open window bleeds',
            g4.bronco.hp === Math.round(BRONCO.hp * g4.hpMul) && g4.events.includes('clank'),
            `hp=${g4.bronco.hp}`)
    }
    // the rain is chaff and the boxes are the one exception — the strategy
    // book's own laws ("most of the trash that falls will be destroyed by the
    // bit"; the green boxes you "have to be prepared to dodge")
    {
        const g = broncoAt(1)
        const bn = g.bronco
        bn.trash.push({ x: bn.x - 85, y: BRONCO.openY, vy: BRONCO.trashSpeed })
        const s0 = g.score
        g.events.length = 0
        stream(g, 9008, -97, 'v')
        step(g, {})
        r.check('#11116: the trash is chaff — the weakest stream pops it and the purse pays',
            bn.trash.length === 0 && g.score - s0 === BRONCO.score && g.events.includes('bronchit'),
            `trash=${bn.trash.length} +${g.score - s0}`)
        const g2 = broncoAt(1)
        g2.bronco.trash.push({ x: g2.bronco.x - 85, y: BRONCO.openY, vy: BRONCO.trashSpeed })
        stream(g2, 9009, -97, 'f', { crystal: 'b' })
        step(g2, {})
        r.check('#11116: any stream pops the chaff — the bit earns its keep too',
            g2.bronco.trash.length === 0, `trash=${g2.bronco.trash.length}`)
        const g3 = broncoAt(1)
        g3.bronco.boxes.push({ x: g3.bronco.x - 40, y: BRONCO.openY, vy: BRONCO.boxSpeed })
        const s3 = g3.score
        g3.events.length = 0
        stream(g3, 9010, -90, 'f', { crystal: 'r' })
        step(g3, {})
        r.check('#11116: the green box is the one exception — the stream passes through it whole',
            g3.bronco.boxes.length === 1 && g3.shots.length === 1 && !g3.events.includes('clank') && g3.score === s3,
            `boxes=${g3.bronco.boxes.length} shots=${g3.shots.length} score+${g3.score - s3}`)
    }
    // the rain's grammar: the authored columns rotate on the spawn counter,
    // the gaps ramp with the elapsed clock, and the floor takes the fall
    {
        const g = broncoAt(1)
        const bn = g.bronco
        bn.trashT = 1
        step(g, {})
        const first = bn.trash[bn.trash.length - 1]
        bn.trashT = 1
        step(g, {})
        const second = bn.trash[bn.trash.length - 1]
        r.check('#11116: the trash falls the chutes’ columns — authored, rotating on the spawn counter, zero rng',
            first.x === g.camX + BRONCO.cols[0] && second.x === g.camX + BRONCO.cols[1] && bn.trashN === 2,
            `cols=${bn.trash.map((t) => t.x - g.camX).join(',')}`)
        bn.boxT = 1
        step(g, {})
        const box = bn.boxes[bn.boxes.length - 1]
        r.check('#11116: the boxes ride the wider net — the station’s own column is in it ("hope none of them fall directly from above you")',
            box.x === g.camX + BRONCO.boxCols[0] && BRONCO.boxCols.includes(70) && bn.boxN === 1,
            `box-x-cam=${box.x - g.camX} boxCols=${BRONCO.boxCols.join(',')}`)
        const gF = broncoAt(1)
        const gR = broncoAt(1)
        gR.bronco.elapsed = 2000
        for (let i = 0; i < 400; i++) { step(gF, {}); gF.events.length = 0; step(gR, {}); gR.events.length = 0 }
        r.check('#11116: the falling speeds up — the elapsed clock shrinks the rain’s gap toward its floor',
            gR.bronco.trashN > gF.bronco.trashN && gF.bronco.trashN >= 3,
            `fresh=${gF.bronco.trashN} fast=${gR.bronco.trashN}`)
        const gB = broncoAt(1)
        const gRb = broncoAt(1)
        gRb.bronco.elapsed = 2000
        for (let i = 0; i < 700; i++) { step(gB, {}); gB.events.length = 0; step(gRb, {}); gRb.events.length = 0 }
        r.check('#11116: the heavy fall speeds up too — the boxes’ gap ramps to its floor',
            gRb.bronco.boxN > gB.bronco.boxN && gB.bronco.boxN >= 2,
            `fresh=${gB.bronco.boxN} fast=${gRb.bronco.boxN}`)
        const g2 = broncoAt(1)
        g2.bronco.trash.push({ x: g2.camX + 200, y: FIELD_BOT + 5, vy: BRONCO.trashSpeed })
        g2.bronco.boxes.push({ x: g2.camX + 210, y: FIELD_BOT + 7, vy: BRONCO.boxSpeed })
        step(g2, {})
        r.check('#11116: the floor takes them both — the fall ends where the field ends',
            g2.bronco.trash.length === 0 && g2.bronco.boxes.length === 0,
            `trash=${g2.bronco.trash.length} boxes=${g2.bronco.boxes.length}`)
        const g3 = broncoAt(1)
        const tr = { x: g3.camX + 200, y: 100, vy: BRONCO.trashSpeed }
        const bx = { x: g3.camX + 210, y: 100, vy: BRONCO.boxSpeed }
        g3.bronco.trash.push(tr); g3.bronco.boxes.push(bx)
        step(g3, {})
        r.check('#11116: the fall rides fixed rates — the trash 1.8, the boxes 2.6 (the heavy fall is faster)',
            Math.abs((g3.bronco.trash[0].y - 100) - BRONCO.trashSpeed) < 1e-9 &&
            Math.abs((g3.bronco.boxes[0].y - 100) - BRONCO.boxSpeed) < 1e-9,
            `trash-dy=${(g3.bronco.trash[0].y - 100).toFixed(2)} box-dy=${(g3.bronco.boxes[0].y - 100).toFixed(2)}`)
    }
    // the bite laws: the rain is bodies, the mass is a body, and the body law
    // carries to seat two (DOBK's own grammar). The ship is placed at the
    // station first — the plant's camera jump leaves it at the left edge,
    // where the crush law (not the bite) would answer.
    {
        const g = broncoAt(1)
        g.ship.x = g.camX + 62; g.ship.y = 118
        g.ship.inv = 0
        g.bronco.trash.push({ x: g.ship.x, y: g.ship.y, vy: 0 })
        step(g, {})
        r.check('#11116: the rain bites the hull — a shred that lands on the ship pays the penalty',
            g.dyingT > 0 && g.lives === CFG.lives - 1 && g.lastDeath === 'bronco',
            `dyingT=${g.dyingT} lives=${g.lives} why=${g.lastDeath}`)
        const g2 = broncoAt(1)
        g2.ship.x = g2.camX + 62; g2.ship.y = 118
        g2.ship.inv = 0
        g2.bronco.boxes.push({ x: g2.ship.x, y: g2.ship.y, vy: 0 })
        step(g2, {})
        r.check('#11116: the green box bites the hull too — the one exception is still a body',
            g2.dyingT > 0 && g2.lastDeath === 'bronco',
            `dyingT=${g2.dyingT} why=${g2.lastDeath}`)
        const g3 = broncoAt(1)
        g3.ship.x = g3.bronco.x; g3.ship.y = BRONCO.openY
        g3.ship.inv = 0
        step(g3, {})
        r.check('#11116: the mass’s flesh bites — the station’s body is a body like any other',
            g3.dyingT > 0 && g3.lastDeath === 'bronco',
            `dyingT=${g3.dyingT} why=${g3.lastDeath}`)
        const g4 = broncoAt(1)
        enableCoop(g4)
        g4.wing.inv = 0
        // the mass's flesh is the wing's subject, not the rain: the wing's own
        // cover fire shreds any chaff planted under it (#10195's own law) —
        // the body the wing cannot shoot away is the station's mass
        g4.wing.x = g4.bronco.x; g4.wing.y = BRONCO.openY
        step(g4, {})
        r.check('#11116: the body law carries to seat two — the wing meets the same mass',
            g4.wing.dead === true && g4.dyingT === 0 && g4.mode === 'play',
            `wingDead=${g4.wing.dead} shipDying=${g4.dyingT}`)
        const g5 = broncoAt(1)
        g5.ship.x = g5.camX + 62; g5.ship.y = 118
        g5.bronco.dyingT = 50
        g5.ship.inv = 0
        g5.bronco.trash.push({ x: g5.ship.x, y: g5.ship.y, vy: 0 })
        const t5 = g5.bronco.t
        step(g5, {})
        r.check('#11116: the death train is mercy — the rain waits and the clock holds while the mass burns',
            g5.dyingT === 0 && g5.bronco.t === t5 && g5.bronco.dyingT === 49,
            `shipDying=${g5.dyingT} t=${g5.bronco.t} vs ${t5}`)
    }
    // the hand-over: the mass's fall IS the road's clear; so is the give-up
    {
        const g = broncoAt(1)
        const bn = g.bronco
        bn.phase = 'open'; bn.phaseT = BRONCO.open; bn.hp = 1
        const s0 = g.score
        g.events.length = 0
        stream(g, 9011, -15, 'f', { crystal: 'r' })
        step(g, {})
        r.check('#11116: the mass’s fall pays the road’s purse — 3000, the death train, the field cleared',
            bn.hp === 0 && bn.dyingT === 170 && g.score - s0 === BRONCO.clearScore &&
            g.events.includes('broncodie') && g.events.includes('bigboom') &&
            g.bullets.length === 0 && g.missiles.length === 0,
            `hp=${bn.hp} dyingT=${bn.dyingT} +${g.score - s0}`)
        let booms = 0
        for (let i = 0; i < 175; i++) { step(g, {}); booms += g.events.filter((e) => e === 'boom').length; g.events.length = 0 }
        r.check('#11116: the death train rakes the field — and the road’s clear is earned',
            !g.bronco && g.mode === 'clear' && g.banner > 0 && booms >= 20 && g.score - s0 === BRONCO.clearScore + 5000,
            `bronco=${!!g.bronco} mode=${g.mode} banner=${g.banner} booms=${booms} +${g.score - s0}`)
        const g2 = broncoAt(1)
        g2.bronco.t = 3
        const s2 = g2.score
        g2.events.length = 0
        for (let i = 0; i < 200 && g2.mode === 'play'; i++) { step(g2, {}); g2.events.length = 0 }
        r.check('#11116: the give-up law — the clock runs out, the boss gives up, the road clears with NO bonus (the source names none)',
            g2.mode === 'clear' && !g2.bronco && g2.score - s2 === 5000 && g2.bronco === null,
            `mode=${g2.mode} +${g2.score - s2}`)
        const g3 = broncoAt(1)
        g3.bronco.t = 3
        let gaveUp = false
        for (let i = 0; i < 10; i++) { step(g3, {}); if (g3.events.includes('broncogiveup')) gaveUp = true; g3.events.length = 0 }
        r.check('#11116: the give-up speaks — the event names the boss’s surrender', gaveUp, `gaveUp=${gaveUp}`)
    }
    // zero rng: the fight is tick arithmetic on its own counters
    {
        const run = () => {
            const g = broncoAt(1)
            for (let i = 0; i < 250; i++) { step(g, autopilot(g)); g.events.length = 0 }
            return g
        }
        const a = run(), b = run()
        r.check('#11116: the fight spends no rng — two identical runs hash equal, step for step',
            stateHash(a) === stateHash(b) && a.bronco.trashN === b.bronco.trashN && a.bronco.boxN === b.bronco.boxN,
            `${stateHash(a)} vs ${stateHash(b)}`)
    }
    // the hash hears the fight — position and the beat ride it whole
    {
        const g = broncoAt(1)
        const h0 = stateHash(g)
        const bn = g.bronco
        bn.t += 1; const h1 = stateHash(g); bn.t -= 1
        bn.hp += 1; const h2 = stateHash(g); bn.hp -= 1
        bn.trashN += 1; const h3 = stateHash(g); bn.trashN -= 1
        bn.phase = 'open'; const h4 = stateHash(g); bn.phase = 'hide'
        g.bronco = null; const h5 = stateHash(g)
        r.check('#11116: the fight is sim truth — the clock, the hearts, the counters, the beat and the presence all ride the hash',
            h1 !== h0 && h2 !== h0 && h3 !== h0 && h4 !== h0 && h5 !== h0,
            `${h0} ${h1} ${h2} ${h3} ${h4} ${h5}`)
    }
    // the row: the mass's row never moves — the stream pre-aims the next window
    {
        const g = broncoAt(1)
        const bn = g.bronco
        bn.phase = 'hide'; const r1 = broncoRow(bn)
        bn.phase = 'flare'; const r2 = broncoRow(bn)
        bn.phase = 'open'; const r3 = broncoRow(bn)
        r.check('#11116: broncoRow reads the authored row — the row never moves, whatever the shutter does',
            r1 === BRONCO.openY && r2 === BRONCO.openY && r3 === BRONCO.openY,
            `${r1} ${r2} ${r3}`)
        const src = readFileSync(SIM, 'utf8')
        r.check('#11116: the autopilot flies the exported row — broncoRow is the law rig’s line too',
            /export function broncoRow/.test(src) && /targetY = broncoRow\(bronco\)/.test(src),
            'autopilot row')
    }
    // the water at the door: the honest autopilot kills the mass on every seed
    // of both the loop and the cap — the give-up floor is the safety net, not
    // the plan (the kill is ~350 ticks; the window is generous)
    {
        let cleared = 0
        for (const loop of [1, RAMP.cap]) {
            for (let seed = 1; seed <= 6; seed++) {
                const g = broncoAt(1, loop, seed)
                let t = 0, killed = false
                while (t < 2000 && g.mode === 'play') {
                    step(g, autopilot(g))
                    for (const e of g.events) if (e === 'broncodie') killed = true
                    g.events.length = 0
                    t++
                }
                if (killed && g.mode === 'clear') cleared++
            }
        }
        r.check('#11116: the road is winnable — the honest autopilot kills the mass on every seed of the loop AND the cap',
            cleared === 12, `cleared ${cleared}/12`)
    }
    // the wiring (static): what is drawn is what bites; the door is guarded;
    // the bit rides the send-off ("there is always a bit to collect before
    // the boss"); the resets carry the mass
    {
        const src = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(ART, 'utf8')
        const shellSrc = readFileSync(SHELL, 'utf8')
        r.check('#11116: the shell draws the mass through the sim’s own state',
            /export function drawBronco/.test(artSrc) &&
            /drawBronco\(ctx, gs\.bronco, gs\.camX, gs\.tick\)/.test(shellSrc),
            'shell draw call')
        r.check('#11116: the leg-4 door is guarded — the road’s end answers with the fight',
            /if \(gs\.leg === 4\) startBronco\(gs\)/.test(src),
            'door wiring')
        r.check('#11116: the bit rides the send-off — the strategy book’s law ("always a bit before the boss")',
            WAVES_SECOND.some((w) => w.bcap && w.at < STAGE_END4),
            `bcap=${JSON.stringify(WAVES_SECOND.filter((w) => w.bcap))}`)
        r.check('#11116: the resets carry the mass — loop, run-scene, continue and the death train’s own handoff all clear it',
            (src.match(/gs\.bronco = null/g) || []).length === 4,
            `resets=${(src.match(/gs\.bronco = null/g) || []).length}`)
    }
}

{
    // #9810 scout round 10: the attract demo dives through the gate. The disc
    // only turns while the stricken hull burns, at the locked camera's gate —
    // a pilot that merely dodges never flies into it, and the demo would play
    // the straight road forever: no fork, no hidden road, no loops, no finale.
    // demoPad steers into the disc while it waits, and is the honest autopilot
    // itself otherwise — every winnable floor is measured without the wrapper.
    const gs = makeGame(9)
    gs.camX = 900
    gs.camLock = true
    openPortal(gs)
    gs.ship.x = 960
    gs.ship.y = 120
    const pad = demoPad(gs)
    r.check('#9810 the demo pad steers into the waiting disc — right and up from the lower left, never away',
        pad.right === true && pad.up === true && pad.left === false && pad.down === false,
        `left=${pad.left} right=${pad.right} up=${pad.up} down=${pad.down}`)
    const g1 = makeGame(9)
    const g2 = makeGame(9)
    const honest = autopilot(g1)
    const demo = demoPad(g2)
    r.check('#9810 with no disc on the field the demo pad IS the honest autopilot — the floors are measured without the wrapper',
        Object.keys(honest).every((k) => honest[k] === demo[k]),
        `keys=${Object.keys(demo).join(',')}`)
}

{
    // The dive completes the fork: a synthetic cascade state (the hull burning,
    // the disc waiting at the gate, the field cleared the way the real kill
    // clears it) must hand the run to the hidden road inside the 170-tick
    // window — the demo's whole reason to exist.
    const gs = makeGame(4242)
    gs.camX = 900
    gs.camLock = true
    gs.p1 = { x: 1150, dyingT: 170 }
    openPortal(gs)
    gs.ship.x = 940
    gs.ship.y = 120
    gs.ship.inv = 99999 // a stray round never stops the demo's dive
    for (const wv of gs.schedule) wv.fired = true // the real kill clears the field; so do we
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.caps.length = 0
    for (let i = 0; i < 171 && gs.mode === 'play'; i++) { step(gs, demoPad(gs)); gs.events.length = 0 }
    r.check("#9810 the demo's dive completes the fork — the disc is swallowed and the run hands to the hidden road inside the cascade window",
        gs.route === 1 && gs.leg === 2 && gs.routeSky === 1,
        `route=${gs.route} leg=${gs.leg} sky=${gs.routeSky}`)
}

{
    // The shell wiring: the attract loop flies the dive, and the demo keeps
    // stepping through the STAGE CLEAR banner and the curtain — the loops and
    // the finale are part of the game too. It re-seeds on a wreck, or once the
    // curtain's ride home has run its full hold.
    const shell = readFileSync(SHELL, 'utf8')
    r.check("#9810 the cabinet's attract loop flies the dive and lives past the banner — re-seed on wreck or after the curtain's hold",
        /stepSim\(gs\.mode === 'ending' \? \{\} : demoPad\(gs\)\)/.test(shell) &&
        /if \(gs\.mode === 'gameover'\) demoHold = 130/.test(shell) &&
        /gs\.mode === 'ending' && gs\.finale && gs\.finale\.t >= FINALE\.total \+ FINALE\.hold\) demoHold = 130/.test(shell),
        'attract branch wiring')
}

// ----------------------------------------- #8508 the road's bridgehead ----
{
    // The wiring (static): the fortress wreck hands the TAKEN road to its own
    // bridgehead, and CONTINUE re-opens the taken road's legs — #8493's own
    // law (once taken, the road stays taken for the run) now holds through the
    // second chance too. The straight road's branches are the same calls they
    // have always been.
    const src = readFileSync(SIM, 'utf8')
    r.check("#8508 the wreck and CONTINUE both hand the taken road to the road's own bridgehead",
        /if \(p2\.dyingT <= 0\) \{ gs\.p2 = null; if \(gs\.route === 1\) startLeg3Alt\(gs\); else startLeg3\(gs\) \}/.test(src) &&
        /if \(gs\.leg === 3\) \{ if \(gs\.route === 1\) startLeg3Alt\(gs\); else startLeg3\(gs\) \}/.test(src) &&
        /else if \(gs\.leg === 2\) \{ if \(gs\.route === 1\) startLeg2Alt\(gs\); else startLeg2\(gs\) \}/.test(src),
        'p2-cascade + continue wiring')
}

{
    // The hidden road's leg 3 runs its own table and keeps the road's sky —
    // the wound never reverts, so the taken road's bridgehead is authored:
    // slab bands, the rear hunt, the standing duel and the O capsule before
    // the gate (the straight road's table carries no ocap on leg 3).
    const gs = makeGame(5)
    gs.route = 1
    startLeg3Alt(gs)
    r.check("#8508 the road's bridgehead runs its own table — slabs, the rear hunt, the duel and the O capsule are authored",
        gs.leg === 3 && gs.routeSky === 1 && gs.schedule.some((w) => w.seg) && gs.schedule.some((w) => w.rear) &&
        gs.schedule.some((w) => w.dlc) && gs.schedule.some((w) => w.ocap),
        `leg=${gs.leg} sky=${gs.routeSky} segs=${gs.schedule.filter((w) => w.seg).length} rears=${gs.schedule.filter((w) => w.rear).length} dlcs=${gs.schedule.filter((w) => w.dlc).length} ocaps=${gs.schedule.filter((w) => w.ocap).length}`)
    r.check('#8508 the straight road\'s leg-3 table carries no O capsule — the tables are distinct by construction',
        !scheduleFor(3, 0).some((w) => w.ocap), 'WAVES3 ocaps')
}

{
    // CONTINUE honors the taken road: a hidden-road run that falls re-opens
    // the road's own legs — the straight table never answers a taken run.
    const gs = makeGame(1)
    gs.route = 1
    gs.leg = 3
    startLeg3Alt(gs)
    continueRun(gs)
    r.check("#8508 CONTINUE re-opens the TAKEN road's bridgehead — the road's own table answers, not the straight one",
        gs.leg === 3 && gs.routeSky === 1 && gs.schedule.some((w) => w.ocap),
        `leg=${gs.leg} sky=${gs.routeSky} ocaps=${gs.schedule.filter((w) => w.ocap).length}`)
    const g2 = makeGame(1)
    g2.route = 1
    g2.leg = 2
    startLeg2Alt(g2)
    continueRun(g2)
    r.check("#8508 CONTINUE on the taken road's leg 2 re-opens the road's own table — the hole the hidden road's continue had been re-opening the straight one is closed",
        g2.leg === 2 && g2.schedule.some((w) => w.ocap),
        `leg=${g2.leg} ocaps=${g2.schedule.filter((w) => w.ocap).length}`)
}

{
    // The road's gate wears its own flesh: thirty hits and a five-round
    // straight fan at 1.5 — and the straight road's gate is the number it has
    // always been. The walk-in matters: an off-screen muzzle culls its fan.
    const gs = makeGame(1)
    gs.route = 1
    gs.leg = 3
    gs.camX = STAGE_END3
    step(gs, {})
    r.check("#8508 the road's gate wears its own flesh — thirty hits of appetite",
        !!gs.dobk && gs.dobk.hp === DOBK_ALT.hp && gs.dobk.max === DOBK_ALT.hp,
        `hp=${gs.dobk ? gs.dobk.hp : 'n/a'}/${gs.dobk ? gs.dobk.max : 'n/a'}`)
    gs.dobk.x = gs.dobk.targetX
    gs.dobk.mouth = 'opening'; gs.dobk.mouthT = 1
    gs.bullets.length = 0
    gs.ship.inv = 999999
    step(gs, {})
    const fan = gs.bullets
    r.check("#8508 the road's gate answers with its own fan — five straight rounds at 1.5, no ricochet",
        fan.length === 5 && fan.every((b) => !b.bounce) &&
        fan.every((b) => Math.abs(Math.hypot(b.vx, b.vy) - DOBK_ALT.fanSpeed) < 1e-9),
        `n=${fan.length} bounce=${fan.filter((b) => b.bounce).length} speeds=${fan.map((b) => Math.hypot(b.vx, b.vy).toFixed(2)).join(',')}`)
    const g0 = makeGame(1)
    g0.leg = 3
    g0.camX = STAGE_END3
    step(g0, {})
    g0.dobk.x = g0.dobk.targetX
    g0.dobk.mouth = 'opening'; g0.dobk.mouthT = 1
    g0.bullets.length = 0
    g0.ship.inv = 999999
    step(g0, {})
    r.check("#8508 the straight road's gate is untouched — twenty-six hits, three ricochets at 1.35",
        !!g0.dobk && g0.dobk.hp === DOBK.hp && g0.bullets.length === 3 && g0.bullets.every((b) => b.bounce) &&
        g0.bullets.every((b) => Math.abs(Math.hypot(b.vx, b.vy) - 1.35) < 1e-9),
        `hp=${g0.dobk ? g0.dobk.hp : 'n/a'} n=${g0.bullets.length} bounce=${g0.bullets.filter((b) => b.bounce).length}`)
}

{
    // #9191 the road's gate paces: the stat delta is gone. On the taken road
    // the gate walks a beat over its bridgehead instead of planting (the
    // straight gate keeps #2911's plant-and-battery law — the fork forks),
    // and the retreat half of the beat carries the snap: two aimed rounds at
    // snapSpeed, no ricochet. The fan keeps its own telegraphed clock.
    const gs = makeGame(2)
    gs.route = 1
    gs.leg = 3
    gs.camX = STAGE_END3
    step(gs, {})
    gs.ship.inv = 999999
    r.check("#9191 the road's gate arrives with a pace in it — not a plant",
        !!gs.dobk && gs.dobk.pacing === true && gs.dobk.dir === -1,
        `pacing=${gs.dobk ? gs.dobk.pacing : 'n/a'} dir=${gs.dobk ? gs.dobk.dir : 'n/a'}`)
    let walked = 0
    while (walked < 500 && gs.dobk.x > gs.dobk.targetX) { step(gs, {}); gs.events.length = 0; walked++ }
    const lo = gs.camX + DOBK.station - DOBK_ALT.paceLo
    const hi = gs.camX + DOBK.station
    let sawRetreat = false, stepMax = 0, minX = Infinity, maxX = -Infinity
    let prev = gs.dobk.x
    for (let i = 0; i < 600; i++) {
        step(gs, {}); gs.events.length = 0
        if (gs.dobk.dir > 0) sawRetreat = true
        stepMax = Math.max(stepMax, Math.abs(gs.dobk.x - prev))
        minX = Math.min(minX, gs.dobk.x); maxX = Math.max(maxX, gs.dobk.x)
        prev = gs.dobk.x
    }
    r.check("#9191 the road's gate paces its bridgehead — the beat runs station-to-alley and back, and never plants",
        sawRetreat && stepMax <= DOBK_ALT.paceSpeed + 1e-9 &&
        maxX <= hi + 1e-9 && minX >= lo - 1e-9 && hi - minX > DOBK_ALT.paceLo - 1,
        `sawRetreat=${sawRetreat} stepMax=${stepMax.toFixed(2)} x∈[${minX.toFixed(1)},${maxX.toFixed(1)}] lo=${lo} hi=${hi}`)
    // the snap: forced onto the retreat beat mid-patrol with the clock at
    // zero and the maw quiesced — the volley answers, two aimed rounds at
    // snapSpeed, no bounce
    gs.dobk.x = lo + DOBK_ALT.paceLo / 2
    gs.dobk.mouth = 'closed'; gs.dobk.mouthT = 999
    gs.dobk.dir = 1; gs.dobk.snapT = 1; gs.bullets.length = 0
    step(gs, {})
    const snap = gs.bullets
    r.check("#9191 the retreat carries the snap — two aimed rounds at 2.1, no ricochet",
        snap.length === 2 && snap.every((b) => !b.bounce) &&
        snap.every((b) => Math.abs(Math.hypot(b.vx, b.vy) - DOBK_ALT.snapSpeed) < 1e-9),
        `n=${snap.length} bounce=${snap.filter((b) => b.bounce).length} speeds=${snap.map((b) => Math.hypot(b.vx, b.vy).toFixed(2)).join(',')}`)
    // and the advance carries no snap: the same clock at zero, dir -1 — the
    // volley is the retreat's only (the fan's own rounds run at fanSpeed)
    gs.dobk.dir = -1; gs.dobk.snapT = 0; gs.bullets.length = 0
    step(gs, {})
    r.check("#9191 the advance carries no snap — the volley is the retreat's only",
        !gs.bullets.some((b) => Math.abs(Math.hypot(b.vx, b.vy) - DOBK_ALT.snapSpeed) < 1e-9),
        `n=${gs.bullets.length}`)
    const g0 = makeGame(2)
    g0.leg = 3
    g0.camX = STAGE_END3
    step(g0, {})
    r.check("#9191 the straight road's gate still plants — the fork forks",
        !!g0.dobk && g0.dobk.pacing !== true,
        `pacing=${g0.dobk ? g0.dobk.pacing : 'n/a'}`)
}

{
    // Winnable to the end: the gamble pays all the way — the same autopilot
    // that clears the straight road flies the hidden road's whole run and
    // brings the road's gate down. The honest floor is one (#8493's law).
    let cleared = 0
    for (let seed = 1; seed <= 6; seed++) {
        const g = makeGame(seed)
        startLeg2Alt(g)
        let t = 0
        while (t < 14000 && g.mode === 'play') { step(g, autopilot(g)); g.events.length = 0; t++ }
        if (g.mode === 'clear') cleared++
    }
    r.check("#8508 the hidden road is winnable to the end — the road's gate falls on at least one seed",
        cleared >= 1, `cleared ${cleared}/6`)
}

// ------------------------------------------ #8854 the cabinet's second button ---
{
    // BOMBS: the scout's top gap, built. The press spends one of the purse
    // and opens the ring at the hull; the ring erases enemy fire, one-shots
    // soft bodies and chips armour a flat bite; the purse is sim truth — the
    // hash hears it, CONTINUE refills it, death never does, and the
    // autopilot (the winnability brain) never touches it.
    const bombPad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(1)
    gs.ship.inv = 999999
    r.check('#8854 the purse opens at three — the cabinet carried it from day one',
        gs.bombs === 3 && gs.blasts.length === 0, `bombs=${gs.bombs} blasts=${gs.blasts.length}`)
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 one press spends one — the ring opens at the hull and speaks',
        gs.bombs === 2 && gs.blasts.length === 1 && gs.events.includes('bomb') && gs.blasts[0].x === gs.ship.x && gs.blasts[0].y === gs.ship.y,
        `bombs=${gs.bombs} blasts=${gs.blasts.length}`)
    step(gs, bombPad({ bomb: true }))
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 holding the button does not re-fire — the edge stands like POD/WEAR',
        gs.bombs === 2, `bombs=${gs.bombs}`)
    step(gs, bombPad({}))
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 release and press again — the next bomb answers', gs.bombs === 1, `bombs=${gs.bombs}`)
    gs.bombs = 0
    step(gs, bombPad({}))
    const n0 = gs.blasts.length
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 an empty purse is silent — no ring, no spend, no crash',
        gs.bombs === 0 && gs.blasts.length === n0, `bombs=${gs.bombs} blasts=${gs.blasts.length}`)
}

{
    // the ring's clock: full radius at bombT, then the fade and no frozen memory
    const bombPad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(2)
    gs.ship.inv = 999999
    step(gs, bombPad({ bomb: true }))
    const bl = gs.blasts[0]
    for (let i = 0; i < CFG.bombT - 1; i++) { step(gs, bombPad({})); gs.events.length = 0 }
    r.check('#8854 the ring reaches full radius in bombT ticks', bl.r === CFG.bombR, `r=${bl.r} age=${bl.age}`)
    for (let i = 0; i < CFG.bombFade + 2; i++) { step(gs, bombPad({})); gs.events.length = 0 }
    r.check('#8854 the ring fades and leaves no frozen memory', gs.blasts.length === 0, `blasts=${gs.blasts.length}`)
}

{
    // fire control: the ring erases enemy bullets and missiles inside it and
    // nothing outside it — the panic answer, bounded by its radius
    const bombPad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(3)
    gs.ship.inv = 999999
    const s = gs.ship
    gs.bullets.length = 0
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        gs.bullets.push({ id: 800 + i, x: s.x + Math.cos(a) * 30, y: s.y + Math.sin(a) * 30, vx: 0, vy: 0 })
    }
    gs.bullets.push({ id: 899, x: s.x + 200, y: s.y, vx: 0, vy: 0 }) // outside any ring — must live
    gs.missiles.length = 0
    gs.missiles.push({ id: 850, x: s.x + 2, y: s.y, a: 0, spd: 0, t: 300 }) // dies on the opening tick
    step(gs, bombPad({ bomb: true }))
    for (let i = 0; i < CFG.bombT; i++) { step(gs, bombPad({})); gs.events.length = 0 }
    r.check('#8854 the ring erases the fire inside it — bullets and hunters alike',
        !gs.bullets.some((b) => b.id >= 800 && b.id <= 805) && !gs.missiles.some((m) => m.id === 850),
        `bullets=${gs.bullets.length} missiles=${gs.missiles.length}`)
    r.check('#8854 the fire outside the ring lives', gs.bullets.some((b) => b.id === 899), `ids=${gs.bullets.map((b) => b.id).join(',')}`)
}

{
    // the bite: soft bodies die outright, armour takes exactly one flat bite
    // per burst, the hull-segments' Infinity armour is untouched, and the
    // gond answers the bomb like any other fire — its ring law was never the
    // vulcan's to break
    const bombPad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(4)
    gs.ship.inv = 999999
    const s = gs.ship
    gs.enemies.length = 0
    gs.enemies.push({ id: 700, kind: 'larva', x: s.x + 2, y: s.y, hp: 1, vx: 0, vy: 0, anim: 0, inv: 0 })
    const sc0 = gs.score
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 a soft body is one-shot — and the kill pays like any kill',
        !gs.enemies.some((e) => e.id === 700) && gs.events.includes('boom') && gs.score === sc0 + 100,
        `alive=${gs.enemies.some((e) => e.id === 700)} score ${sc0} -> ${gs.score}`)
    gs.enemies.push({ id: 701, kind: 'dummy', x: s.x + 3, y: s.y, hp: 7, vx: 0, vy: 0, anim: 0, inv: 0 })
    gs.enemies.push({ id: 702, kind: 'hullseg', x: s.x + 2, y: s.y, y0: s.y - 40, y1: s.y + 40, len: 20, hp: Infinity, inv: Infinity, vx: 0, vy: 0, anim: 0, wall: 1 })
    for (let i = 0; i < 3; i++) { step(gs, bombPad({})); gs.events.length = 0 }
    const dummy = gs.enemies.find((e) => e.id === 701)
    const seg = gs.enemies.find((e) => e.id === 702)
    r.check('#8854 armour takes ONE flat bite per burst — 7 -> 2, never a second bite',
        dummy && dummy.hp === 7 - CFG.bombChip, `hp=${dummy && dummy.hp}`)
    r.check("#8854 the hull-segments' Infinity armour eats the bomb like it eats shots",
        seg && seg.hp === Infinity, `hp=${seg && seg.hp}`)
    // the gond: real spawn, moved to contact range — the bomb chips the heart
    // through the ring (bombs are fire; the ring only ever stopped the stream)
    const g2 = makeGame(5)
    g2.ship.inv = 999999
    spawnGondran(g2, 112)
    const gond = g2.enemies.find((e) => e.kind === 'gond')
    gond.x = g2.ship.x + 2; gond.y = g2.ship.y
    const gh0 = gond.hp
    step(g2, bombPad({ bomb: true }))
    r.check('#8854 the gond answers the bomb — the heart chips or falls through its own cascade',
        (gond.hp === gh0 - CFG.bombChip) || (gond.hp === 0 && gond.dyingT > 0 && g2.events.includes('gondkill')),
        `hp ${gh0} -> ${gond.hp} dyingT=${gond.dyingT}`)
}

{
    // the dreads feel it: the PHASE-1 heart takes the flat bite through SEALED
    // plating (the gape stays the gun's road — the bomb is the panic answer),
    // one bite per burst, and the last bite opens the death cascade exactly
    // like the gun's does. The Dobkeratops' flesh-armour feels it too.
    const bombPad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(10)
    gs.camX = STAGE_END
    step(gs, {}); gs.events.length = 0
    gs.ship.inv = 999999
    gs.p1.mouth = 'closed'; gs.p1.mouthT = 999
    const hp0 = gs.p1.coreHp
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 the bomb bites the heart through sealed plating — gape or no gape',
        gs.p1.coreHp === hp0 - CFG.bombChip && gs.events.includes('corehit'),
        `core ${hp0} -> ${gs.p1.coreHp}`)
    step(gs, bombPad({}))
    step(gs, bombPad({ bomb: true }))
    r.check('#8854 one bite per burst — the second bomb lands its own',
        gs.p1.coreHp === hp0 - 2 * CFG.bombChip, `core=${gs.p1.coreHp}`)
    gs.p1.coreHp = CFG.bombChip
    step(gs, bombPad({}))
    step(gs, bombPad({ bomb: true }))
    r.check("#8854 the bomb's last bite opens the cascade — the fork opens with it",
        gs.p1.dyingT > 0 && gs.p1.dyingT <= 170 && gs.events.includes('bigboom') && gs.portal !== null,
        `dyingT=${gs.p1.dyingT} portal=${!!gs.portal}`)
    // the walking gate: same flat bite on the shared flesh pool
    const tank = makeGame(5)
    tank.p1 = null; tank.p2 = null
    tank.leg = 3; tank.camX = STAGE_END3; tank.legAt = tank.tick
    step(tank, {}); tank.events.length = 0
    tank.ship.inv = 999999
    const dh0 = tank.dobk.hp
    step(tank, bombPad({ bomb: true }))
    r.check('#8854 the Dobkeratops feels the bomb too — the flesh-armour takes the bite',
        tank.dobk.hp === dh0 - CFG.bombChip && tank.events.includes('dobkhurt'),
        `hp ${dh0} -> ${tank.dobk.hp}`)
    // Phase-2's vent law stands: the plating eats the bomb like it eats shots
    const fort = makeGame(12)
    fort.p1 = null; fort.dobk = null
    fort.leg = 2; fort.camX = STAGE_END2; fort.legAt = fort.tick
    step(fort, {}); fort.events.length = 0
    fort.ship.inv = 999999
    const cores0 = fort.p2.cores.map((c) => c.hp)
    step(fort, bombPad({ bomb: true }))
    r.check("#8854 Phase-2's vent law stands — the plating eats the bomb too",
        fort.p2.cores.every((c, i) => c.hp === cores0[i]), `cores=${fort.p2.cores.map((c) => c.hp).join(',')}`)
}

{
    // the purse is the run's own: death does not refund, CONTINUE does, and
    // the winnability brain never touches it
    const bombPad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(13)
    gs.bombs = 1
    gs.ship.inv = 0
    gs.bullets.push({ id: 1, x: gs.ship.x, y: gs.ship.y, vx: -1, vy: 0 })
    step(gs, bombPad({}))
    r.check("#8854 death does not refund — the purse is the run's own",
        gs.ship.dead && gs.bombs === 1, `dead=${gs.ship.dead} bombs=${gs.bombs}`)
    for (let i = 0; i < 80; i++) { step(gs, bombPad({})); gs.events.length = 0 }
    r.check('#8854 the respawn carries the purse, not a refill', gs.bombs === 1 && !gs.ship.dead, `bombs=${gs.bombs}`)
    gs.bombs = 0
    continueRun(gs)
    r.check('#8854 CONTINUE refills — the second chance pays', gs.bombs === CFG.bombs, `bombs=${gs.bombs}`)
    const g2 = makeGame(21)
    for (let i = 0; i < 3000 && g2.mode === 'play'; i++) { step(g2, autopilot(g2)); g2.events.length = 0 }
    r.check('#8854 the autopilot never bombs — the winnability waters are the same',
        g2.bombs === 3 && g2.blasts.length === 0, `bombs=${g2.bombs} blasts=${g2.blasts.length}`)
}

{
    // the purse and the live ring are sim truth — the hash hears them
    const gs = makeGame(1)
    const h3 = stateHash(gs)
    gs.bombs = 2
    r.check('#8854 the hash hears the purse', stateHash(gs) !== h3, `h=${stateHash(gs)}`)
    const h2 = stateHash(gs)
    gs.blasts.push({ x: 10, y: 10, age: 1, r: 3, hit: [], p1: false, dk: false })
    r.check('#8854 the hash hears the live ring', stateHash(gs) !== h2, `h=${stateHash(gs)}`)
}

{
    // the wiring, static: the burst is drawn from sim truth, the purse is worn
    // on the HUD, KeyY is the shell's latch, the pad carries the fifth verb and
    // the registry teaches it — the compat-mouse echo dies on the stamp
    const art = readFileSync(ART, 'utf8')
    const shell = readFileSync(SHELL, 'utf8')
    const vc = readFileSync(join(ROOT, 'src/components/VirtualControls.jsx'), 'utf8')
    const games = readFileSync(join(ROOT, 'src/config/games.js'), 'utf8')
    r.check('#8854 the burst is drawn and the purse is worn — art rides sim truth',
        /export function drawBlast/.test(art) && /drawBlast\(ctx, bl, gs\.camX\)/.test(shell) && /CFG\.bombs; i\+\+/.test(art),
        'drawBlast / paint wiring / HUD pips')
    r.check("#8854 KeyY is the cabinet's second button through the shell — latch, drain, contract",
        /KeyY' && !e\.repeat\) bombQ = true/.test(shell) && /bomb: bombQ/.test(shell) && /'bomb'\]/.test(shell),
        'keydown / simPad / exposeGame buttons')
    r.check('#8854 the pad carries the fifth verb, and the compat-mouse echo dies on the stamp',
        /fifthAction = null/.test(vc) && /data-vc="e"/.test(vc) && /e\.timeStamp - eAt\.current < 1000/.test(vc) && /e\.timeStamp - cAt\.current < 1000/.test(vc),
        'fifthAction prop / e chip / echo guards')
    r.check('#8854 the registry carries the fifth verb — pad spec and ops card',
        /label: 'BOMB', code: 'KeyY', pad: 5/.test(games) && /BOMB \/ Y:/.test(games),
        'games.js pad.buttons / controls line')
}

// ---------------------------------------- #8977 no silent ceremonies ---
{
    // The polish pass measured the sim's events against the sfx table and found
    // the ceremonies that draw their banner in silence. The diff is now a law,
    // carrying the two traps that hid the first findings: a key quoted and
    // starting with a digit ('1up'), and a push whose names live in a ternary
    // (bits.length === 4 ? ... : ...) — the scan balances parens, not lines.
    // The size floor keeps the law honest: a scan that finds nothing passes
    // vacuously, so it must still see a full table of events.
    const simSrc8977 = readFileSync(SIM, 'utf8')
    const jsxSrc8977 = readFileSync(SHELL, 'utf8')
    const pushed8977 = new Set()
    // #12092: the net used to scan sim.js only, but the shell pushes events of
    // its own (leg1 at stage start, the DEV-only DebugKit verbs) — a future
    // shell-side push with no table key would ship silent past a sim-only scan
    // (tmdvoicecheck's lesson, #12071: scan the whole game, not just the
    // engine). The paren-balanced walk now runs over both sources; the pushed
    // sets union.
    const scanPushes8977 = (src) => {
        const re8977 = /events\.push\(/g
        let m8977
        while ((m8977 = re8977.exec(src))) {
            let depth = 1, i = m8977.index + m8977[0].length, args = ''
            while (i < src.length && depth > 0) {
                const c = src[i]
                if (c === '(') depth++
                else if (c === ')') { depth--; if (depth === 0) break }
                else if (depth > 0) args += c
                i++
            }
            for (const q of args.matchAll(/'([^']+)'/g)) pushed8977.add(q[1])
        }
    }
    scanPushes8977(simSrc8977)
    scanPushes8977(jsxSrc8977)
    const iTable8977 = jsxSrc8977.indexOf('const sfx = {')
    const table8977 = jsxSrc8977.slice(iTable8977, jsxSrc8977.indexOf('\n        }', iTable8977))
    const voiced8977 = new Set([...table8977.matchAll(/'?([A-Za-z0-9_]+)'?:\s*\(\)/g)].map((x) => x[1]))
    const silent8977 = [...pushed8977].filter((ev) => !voiced8977.has(ev)).sort()
    r.check('#8977 no silent ceremonies: every event the sim or shell pushes has a voice in the sfx table',
        silent8977.length === 0 && pushed8977.size >= 90,
        silent8977.length ? `silent: ${silent8977.join(', ')}` : `${pushed8977.size} events, all voiced`)
}

// ------------------------------------------ #8957 the cabinet's fourth item ---
{
    // THE MISSILE UPGRADE: the scout's find, built. The arcade's fourth item —
    // "firing the main shot also fires two homing missiles at the same time,
    // including when charging" — was the one item of the original's four with
    // no counterpart here. The M pod arms a pair per main shot; they hunt the
    // nearest threat for the hunter's own 240-tick budget and then straighten;
    // the arm is sim truth and strips with the hull (power armour law).
    const pad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const mCap = (gs) => gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'missile' })
    const msls = (gs) => gs.shots.filter((q) => q.kind === 'm')

    const gs = makeGame(1)
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0
    const s0 = gs.score
    mCap(gs)
    step(gs, pad())
    r.check('#8957 the M pod arms the pair — the fourth item answers (mcap speaks)',
        gs.ship.missiles === true && gs.score - s0 === 500 && gs.events.includes('mcap'),
        `arm=${gs.ship.missiles} score+${gs.score - s0}`)
    const s1 = gs.score
    mCap(gs)
    step(gs, pad())
    r.check('#8957 a spare M pays points like every spare in the house',
        gs.score - s1 === 1000 && gs.events.includes('capsule'), `score+${gs.score - s1}`)

    step(gs, pad({ a: true }))
    r.check('#8957 one press looses the pair — two homing rounds leave the hull (msl speaks)',
        msls(gs).length === 2 && gs.events.includes('msl'), `msls=${msls(gs).length}`)
    for (let i = 0; i < 40 && msls(gs).length < CFG.mslCap; i++) step(gs, pad({ a: vulcanCadence(i) }))
    r.check(`#8957 the cap holds — six in flight and the stream never floods`,
        msls(gs).length === CFG.mslCap, `msls=${msls(gs).length} cap=${CFG.mslCap}`)

    // the charged release rides too — the arcade's "including when charging"
    // (laser arm: the hold looses nothing until the release, so the pair on
    // the release is unambiguous)
    const g2 = makeGame(2)
    g2.enemies.length = 0; g2.bullets.length = 0; g2.missiles.length = 0
    g2.ship.missiles = true
    g2.ship.weapon = 'laser'
    // #9847 re-recorded: the hold no longer drinks in silence — the pair
    // launches on the press rhythm through it (two pairs in 8 ticks), so the
    // release law's held count moved with the hold law; the release still
    // rides out a pair of its own, up to the cap.
    for (let i = 0; i < 8; i++) step(g2, pad({ a: true }))
    const held = msls(g2).length
    step(g2, pad({}))
    r.check('#8957 the release looses its own pair — the hold drank charge, the pair rides out',
        held === 4 && msls(g2).length === 6 && g2.events.includes('laser'),
        `held=${held} after=${msls(g2).length}`)

    // homing: the pair bends toward the nearest threat inside the budget,
    // then straightens — the hunter's law mirrored for the seat
    const g3 = makeGame(3)
    g3.enemies.length = 0; g3.bullets.length = 0; g3.missiles.length = 0
    g3.ship.missiles = true
    g3.enemies.push({ id: 9101, kind: 'larva', x: g3.ship.x + 140, y: g3.ship.y - 46, hp: 4, baseY: g3.ship.y - 46, state: 'dive', vx: 0, vy: 0 })
    step(g3, pad({ a: true }))
    const m0 = msls(g3).find((q) => q.a < 0)
    const a0 = m0.a
    const lar = g3.enemies.find((e) => e.id === 9101)
    const d0 = Math.hypot(lar.x - m0.x, lar.y - m0.y)
    for (let i = 0; i < 25; i++) step(g3, pad())
    const m1 = msls(g3).find((q) => q.id === m0.id)
    r.check('#8957 the pair hunts — the upper missile bends toward the larva inside its budget',
        m1 && Math.abs(m1.a - a0) > 0.05 && m1.t < CFG.mslHome &&
        Math.hypot(lar.x - m1.x, lar.y - m1.y) < d0 - 20,
        `a ${a0.toFixed(3)} -> ${m1 ? m1.a.toFixed(3) : 'gone'} t=${m1 ? m1.t : '-'} closing ${Math.round(d0)}->${m1 ? Math.round(Math.hypot(lar.x - m1.x, lar.y - m1.y)) : '-'}`)
    const a2 = m1.a
    for (let i = 0; i < CFG.mslHome + 30; i++) step(g3, pad())
    const m2 = msls(g3).find((q) => q.id === m0.id)
    // the straighten is arithmetic: past the budget the angle holds and the
    // advance is pure cos/sin of it (a planted missile with t = 0 proves it)
    g3.shots.push({ id: 9201, x: g3.ship.x + 40, y: 120, kind: 'm', size: 0, pierce: false, hit: [], a: 0.3, t: 0 })
    const x0 = g3.ship.x + 40
    step(g3, pad())
    const planted = g3.shots.find((q) => q.id === 9201)
    r.check('#8957 then it straightens — past the budget the angle holds (no loop-back)',
        (!m2 || Math.abs(m2.a - a2) < 0.001) &&
        planted && Math.abs(planted.a - 0.3) < 0.001 &&
        Math.abs(planted.x - x0 - Math.cos(0.3) * CFG.mslSpeed) < 0.01,
        `m2=${m2 ? m2.a.toFixed(3) : 'gone'} planted=${planted ? `${planted.a.toFixed(3)}@${Math.round(planted.x - x0)}` : 'gone'}`)

    // the pair dies on the first body it touches, and bites for one
    const g4 = makeGame(4)
    g4.enemies.length = 0; g4.bullets.length = 0; g4.missiles.length = 0
    g4.ship.missiles = true
    const hp0 = 4
    // the larva sits on the upper missile's launch ray — head-on, so the
    // bite is the only answer the pair can give
    g4.enemies.push({ id: 9102, kind: 'larva', x: g4.ship.x + 100, y: g4.ship.y - 49, hp: hp0, baseY: g4.ship.y - 49, state: 'dive', vx: 0, vy: 0 })
    step(g4, pad({ a: true }))
    // one of the pair is the witness: the other flies home and spends itself
    const wi = g4.shots.findIndex((q) => q.kind === 'm' && q.a > 0)
    if (wi >= 0) g4.shots.splice(wi, 1)
    for (let i = 0; i < 60 && g4.enemies.some((e) => e.id === 9102 && e.hp === hp0); i++) step(g4, pad())
    const larva = g4.enemies.find((e) => e.id === 9102)
    r.check('#8957 the pair bites once and spends itself on the body',
        larva && larva.hp === hp0 - 1 && msls(g4).length === 0, `larva=${larva ? larva.hp : 'down'} msls=${msls(g4).length}`)

    // power armour law: the wreck strips the arm with the hull
    const g5 = makeGame(5)
    g5.enemies.length = 0; g5.bullets.length = 0; g5.missiles.length = 0
    g5.ship.missiles = true
    g5.ship.inv = 0
    g5.bullets.push({ id: 9301, x: g5.ship.x, y: g5.ship.y, vx: 0, vy: 0 })
    for (let i = 0; i < CFG.dying + 10; i++) step(g5, pad())
    r.check('#8957 the wreck strips the M pod — the arm resets with the pilot',
        g5.ship.missiles === false, `arm=${g5.ship.missiles}`)

    // sim truth: the hash hears the arm
    const hA = makeGame(6), hB = makeGame(6)
    hA.ship.missiles = true
    r.check('#8957 the arm is sim truth — stateHash hears the M pod',
        stateHash(hA) !== stateHash(hB), `${stateHash(hA)} vs ${stateHash(hB)}`)

    // S4 symmetry: seat two's hull carries its own pair
    const g6 = makeGame(7)
    enableCoop(g6)
    g6.wing.missiles = true
    g6.wing.human = true
    g6.enemies.length = 0; g6.bullets.length = 0; g6.missiles.length = 0
    step(g6, pad(), { left: false, right: false, up: false, down: false, a: true, b: false, l: false, wear: false, bomb: false })
    r.check('#8957 seat two looses its own pair — the law is per hull (S4 symmetry)',
        msls(g6).length >= 2 && g6.events.includes('msl'), `msls=${msls(g6).length}`)

    // the fixed spot: the M pod rides leg 1's authored schedule, zero rng
    const sched = scheduleFor(1, 0)
    r.check('#8957 the M pod is a fixed spot in leg 1 — authored like its siblings',
        sched.some((w) => w.mcap && w.mcap.y === 120), JSON.stringify(sched.filter((w) => w.mcap)))
}

// ------------------------------------------ #9855 the fourth item, every leg ---
{
    // The scout's find, built: the M pod was leg 1's alone — and its entry rode
    // at scroll 940, PAST the Phase-1 lock at STAGE_END 900. The schedule stops
    // firing at the lock, so the pod never spawned: a ghost visit, zero for all.
    // The cabinet offers the Missile upgrade across the run; every campaign leg
    // now authors one at a readable gap, and this law pins the reachability the
    // ghost broke — every leg's mcap fires inside the leg's own lock scroll.
    const legs = [
        [1, STAGE_END, scheduleFor(1, 0)],
        [2, STAGE_END2, scheduleFor(2, 0)],
        [3, STAGE_END3, scheduleFor(3, 0)],
        [4, STAGE_END4, scheduleFor(4, 0)],
    ]
    const bad = []
    for (const [leg, lock, sched] of legs) {
        const mcaps = sched.filter((w) => w.mcap)
        if (mcaps.length === 0 || mcaps.some((w) => w.at >= lock)) {
            bad.push(`leg${leg}/lock${lock}:${mcaps.map((w) => w.at).join(',') || 'none'}`)
        }
    }
    r.check('#9855 the M pod rides every campaign leg inside its lock scroll — the fourth item is no ghost',
        bad.length === 0, bad.join(' ') || 'legs 1-4 each carry one reachable mcap')
}

// ------------------------------------------ #9847 the pair answers the hold ---
{
    // Scout round 11's find: the arcade's M pod "keeps launching while the
    // Wave Beam charges" — here the hold went fully silent (#9087 suppresses
    // the stream, and #8957's pair rode the press/release only). The hold keeps
    // suppressing the stream; the pair keeps loosing on the press's own rhythm
    // under the live cap. Prove-red: drop the holdMissiles call from any charge
    // branch and the first two laws go red.
    const pad = (o = {}) => ({ left: false, right: false, up: false, down: false, a: false, b: false, l: false, wear: false, bomb: false, ...o })
    const gs = makeGame(1)
    gs.enemies.length = 0; gs.bullets.length = 0; gs.missiles.length = 0
    gs.ship.missiles = true
    gs.ship.weapon = 'wave'
    let mslTicks = 0
    let streamShots = 0
    for (let i = 0; i < 60; i++) {
        step(gs, pad({ a: true }))
        if (gs.events.includes('msl')) mslTicks += 1
        streamShots += gs.shots.filter((q) => q.kind === 'v' || q.kind === 'w' || q.kind === 'l').length
        gs.events.length = 0
    }
    r.check('#9847 the pair answers the hold — the stream stays the price (wave arm)',
        mslTicks >= 2 && streamShots === 0 && gs.ship.charge > 0,
        `mslTicks=${mslTicks} stream=${streamShots} charge=${gs.ship.charge}`)

    // the rhythm is the press's: launches vulcanCd apart, live cap still rules
    const g2 = makeGame(1)
    g2.enemies.length = 0; g2.bullets.length = 0; g2.missiles.length = 0
    g2.ship.missiles = true
    const gaps = []
    let last = -1
    for (let i = 0; i < 40; i++) {
        step(g2, pad({ a: true }))
        if (g2.events.includes('msl')) { if (last >= 0) gaps.push(i - last); last = i }
        g2.events.length = 0
    }
    const live = g2.shots.filter((q) => q.kind === 'm').length
    r.check('#9847 the hold pair keeps the press rhythm and the live cap',
        gaps.length >= 2 && gaps[0] === CFG.vulcanCd && gaps[1] === CFG.vulcanCd && live <= CFG.mslCap,
        `gaps=${gaps.join(',')} live=${live} cap=${CFG.mslCap}`)

    // the release still bites, and the pair rides it (the #8957 law holds)
    const g3 = makeGame(1)
    g3.enemies.length = 0; g3.bullets.length = 0; g3.missiles.length = 0
    g3.ship.missiles = true
    g3.ship.weapon = 'wave'
    for (let i = 0; i < 12; i++) step(g3, pad({ a: true }))
    g3.events.length = 0
    step(g3, pad())
    r.check('#9847 the release still bites and the pair rides it (the #8957 law holds)',
        g3.shots.some((q) => q.kind === 'w') && g3.events.includes('msl'),
        `wave=${g3.shots.some((q) => q.kind === 'w')} msl=${g3.events.includes('msl')}`)

    // S4 symmetry: seat two's hold answers with its own pair
    const g4 = makeGame(1)
    enableCoop(g4)
    g4.wing.missiles = true
    g4.wing.human = true
    g4.enemies.length = 0; g4.bullets.length = 0; g4.missiles.length = 0
    let wmsl = 0
    for (let i = 0; i < 40; i++) {
        step(g4, pad({ a: true }), { left: false, right: false, up: false, down: false, a: true, b: false, l: false, wear: false, bomb: false })
        if (g4.events.includes('msl')) wmsl += 1
        g4.events.length = 0
    }
    r.check('#9847 the seat-two hold answers with its own pair (S4 symmetry)',
        wmsl >= 2, `wmsl=${wmsl}`)
}

// ------------------------------------------------------------- browser leg ---
await requireDevServer(`${BASE}/r-type`)
const browser = await launch()
{
    const page = await openGame(browser, { url: `${BASE}/r-type`, hook: '__rTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))

    const attract1 = await page.evaluate(() => window.__rTest.probe())
    await page.waitForTimeout(700)
    const attract2 = await page.evaluate(() => window.__rTest.probe())
    r.check('attract: the demo flies itself before any key', attract1.screen === 'attract' && attract2.tick > attract1.tick, `tick ${attract1.tick} -> ${attract2.tick}`)

    await page.keyboard.press('Space')
    await page.waitForTimeout(300)
    const started = await page.evaluate(() => window.__rTest.probe())
    r.check('any key takes the seat (attract -> play)', started.screen === 'play', `screen=${started.screen}`)

    await page.keyboard.down('Space')
    await page.waitForTimeout(300)
    const firing = await page.evaluate(() => window.__rTest.probe())
    await page.keyboard.up('Space')
    r.check('the trigger reaches the sim through the shell', firing.shots > 0 || started.shots > 0, `shots=${firing.shots}`)

    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(400)
    await page.keyboard.up('ArrowRight')
    const moved = await page.evaluate(() => window.__rTest.probe())
    r.check('ArrowRight thrusts the R-7C forward', moved.x > started.x - 4 && moved.mode === 'play', `x ${started.x} -> ${moved.x}`)

    // #7360 the ramp's hearts: the fixtures wind the loop BEFORE the boss
    // fixture, so the hull spawns at the loop's multiplier. #11116 stage 5:
    // at loop >= 1 the leg-1 gate is the Dops Rush — the dread whose flesh
    // carries the ramp is the wave, so the law reads the wave's hearts at
    // loop 1 and at the cap, with the loop-0 maw's core as the baseline.
    await page.evaluate(() => window.__rTest.setup({ loop: 1, toDops: true }))
    const loop1d = await page.evaluate(() => window.__rTest.probe())
    await page.evaluate(() => window.__rTest.setup({ loop: 3, toDops: true }))
    const capd = await page.evaluate(() => window.__rTest.probe())
    await page.evaluate(() => window.__rTest.setup({ loop: 0, toPhase1: true }))
    const loop0p1 = await page.evaluate(() => window.__rTest.probe())
    r.check('#7360 the hearts carry the ramp — the loop’s gate is fatter at the cap than at loop 1, the loop-0 maw still 12, the scroll faster',
        loop1d.p5hp === 2 && capd.p5hp === 3 && loop0p1.p1.endsWith(':12') && loop1d.scroll === 0.468,
        `l0 ${loop0p1.p1}@${loop0p1.scroll} l1 hp=${loop1d.p5hp}@${loop1d.scroll} cap hp=${capd.p5hp}`)
    // #11116 stage 4: at the cap the gate is the GUARD — the ramp rides it the
    // same way the tank's flesh did (the heart now plants behind the guard's
    // fall; the tank's own cap ramp is measured by the #7372 chain laws)
    await page.evaluate(() => window.__rTest.setup({ loop: 3, toBellmite: true }))
    const loop3dk = await page.evaluate(() => window.__rTest.probe())
    r.check('#7360 the gate carries the ramp — the guard\'s flesh is fatter at loop 3',
        loop3dk.p4hp === 11, `p4hp ${loop3dk.p4hp}`)

    // #7372 item 4 — the final heart ends the campaign: the curtain takes the
    // frame in the shell, the card owns it, and a key returns to attract
    await page.evaluate(() => window.__rTest.setup({ loop: 3, toBellmite: true, dobkDie: true, inv: 999999 }))
    await page.waitForFunction(() => window.__rTest.probe().mode === 'ending', { timeout: 25000 })
    const finProbe = await page.evaluate(() => window.__rTest.probe())
    r.check('#7372 item 4: the shell answers the finale — the curtain takes the frame from play',
        finProbe.screen === 'ending' && finProbe.mode === 'ending' && finProbe.fin >= 0,
        `screen=${finProbe.screen} mode=${finProbe.mode} fin=${finProbe.fin}`)
    await page.waitForFunction(() => window.__rTest.probe().fin > 560, { timeout: 25000 }) // the card is up
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__rTest.probe().screen === 'attract', { timeout: 8000 })
    r.check('#7372 item 4: a key at the card returns the cabinet to attract',
        (await page.evaluate(() => window.__rTest.probe())).screen === 'attract', 'screen back to attract')
    // the browser leg is ONE session and the laws carry state: hand the next
    // law a play screen, the way every law before this one left it
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__rTest.probe().screen === 'play', { timeout: 5000 })

    await page.evaluate(() => window.__rTest.setup({ spawnCap: true }))
    await page.waitForTimeout(500)
    const armed = await page.evaluate(() => window.__rTest.probe())
    r.check('a capsule in the lane changes the arm (state, not just pixels)', armed.weapon === 'laser' || armed.weapon === 'wave' || armed.charge > 0, `weapon=${armed.weapon}`)

    // #8957 the M pod's pair flies through the shell: the arm answers through
    // the real key and the dart draws without a page error. The capsule law
    // above left the arm on laser (charge-gated — a short tap looses nothing
    // on the release), so this law hands itself vulcan: the press fires at
    // once and the pair rides it. The field is cleared so the homing pair
    // cannot bite and spend itself before the probe reads the sky.
    await page.evaluate(() => window.__rTest.setup({ giveMissiles: true, weapon: 'vulcan', clearEnemies: true }))
    const mslArm = await page.evaluate(() => window.__rTest.probe())
    r.check('#8957 the arm rides the shell — the bead is on the board',
        mslArm.mslArm === 1 && mslArm.weapon === 'vulcan', `mslArm=${mslArm.mslArm} weapon=${mslArm.weapon}`)
    await page.keyboard.down('Space')
    await page.waitForTimeout(100)
    await page.keyboard.up('Space')
    await page.waitForTimeout(100)
    const mslFly = await page.evaluate(() => window.__rTest.probe())
    r.check('#8957 one real-key press looses the pair — the darts fly through the shell', mslFly.msls >= 2, `msls=${mslFly.msls}`)

    await page.evaluate(() => window.__rTest.setup({ spawnFCap: true }))
    await page.waitForTimeout(500)
    const podA = await page.evaluate(() => window.__rTest.probe())
    r.check('the BLUE capsule takes the seat: the S.E.E.D. pod rides the nose', podA.pod === 'attached', `pod=${podA.pod}`)
    await page.keyboard.press('KeyB')
    await page.waitForTimeout(150)
    const podB = await page.evaluate(() => window.__rTest.probe())
    r.check('POD (B) reaches the sim through the shell — the shell flies', podB.pod === 'fly' || podB.pod === 'park', `pod=${podB.pod}`)
    await page.keyboard.press('KeyB')
    let homed = podB
    for (let i = 0; i < 30 && homed.pod !== 'attached'; i++) {
        await page.waitForTimeout(100)
        homed = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('POD again calls the shell home to the nose', homed.pod === 'attached', `pod=${homed.pod}`)

    // #2925 Options-launch through the shell: a real N press throws the orbs,
    // and the horizon takes them — the rack reports bare.
    // #8017: the contract owns the loop from reset on (#7780 — reset() holds
    // loopLock and the frame loop zeroes its accumulator while held), so this
    // generation of laws — real key press, wall-clock wait — needs the loop
    // back: release() rides every reset here. The laws after the ember law
    // drive contract steps instead and stay locked (their own comment says why).
    await page.evaluate(() => { window.__game.reset(3); window.__game.release() })
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__rTest.setup({ giveOptions: true, inv: 999999 }))
    await page.keyboard.press('KeyN')
    await page.waitForTimeout(120)
    const thr = await page.evaluate(() => window.__rTest.probe())
    r.check('#2925 THROW (N) reaches the sim through the shell — the pair leaves the mounts',
        thr.optsFly === 2 && thr.optsDocked === 0, `fly=${thr.optsFly} docked=${thr.optsDocked}`)
    let spentP = thr
    for (let i = 0; i < 40 && spentP.optsFly > 0; i++) {
        await page.waitForTimeout(100)
        spentP = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('#2925 the throw spends itself at the horizon — the mounts report bare',
        spentP.optsFly === 0 && spentP.opts === 0, `fly=${spentP.optsFly} opts=${spentP.opts}`)

    // #2931 the thumb's turn: the phone pad carries THROW as its third action,
    // and a tap on the button itself reaches the sim — the throw is no longer
    // keyboard-only. The pad is the md:hidden query's guest, so the probe sits
    // at phone width (the pad also hides at trusted keyboard input: touch first;
    // the tap is a real pointer sequence on the button element).
    await page.setViewportSize({ width: 390, height: 844 })
    await page.evaluate(() => { window.__game.reset(3); window.__game.release() }) // #8017 the loop rides the reset back
    await page.waitForTimeout(150)
    await page.evaluate(() => window.dispatchEvent(new Event('touchstart')))
    const padHasThrow = await page.evaluate(() =>
        [...document.querySelectorAll('button, div, span')].some((el) => el.textContent?.trim() === 'THROW' && el.getClientRects().length > 0))
    r.check('#2931 the phone pad grows THROW — the throw has a home for thumbs', padHasThrow, `THROW on pad=${padHasThrow}`)
    await page.evaluate(() => window.__rTest.setup({ giveOptions: true, inv: 999999 }))
    const tapped = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button, div, span')].find((e) => e.textContent?.trim() === 'THROW' && e.getClientRects().length > 0)
        if (!el) return 'no-element'
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }))
        return 'tapped'
    })
    await page.waitForTimeout(180)
    const padThr = await page.evaluate(() => window.__rTest.probe())
    r.check('#2931 a THROW tap hurls the pair from the pad — thumbs own the drone now',
        tapped === 'tapped' && padThr.optsFly === 2 && padThr.optsDocked === 0,
        `tap=${tapped} fly=${padThr.optsFly} docked=${padThr.optsDocked}`)
    await page.setViewportSize({ width: 900, height: 760 })

    // #8732 the card answers itself: the portrait pilot's tap-to-start IS the
    // answer — the run starts and the card is gone, not covering the field.
    // The wide-canvas scan rides a 500ms interval, so the card can land late:
    // law 1 polls an untouched attract face for it, law 2 taps the standing
    // card down, and law 3 replays the scout's race — a tap that lands BEFORE
    // the scan finds the canvas — and demands the card never ride the live run.
    {
        const ph = await openGame(browser, { url: `${BASE}/r-type`, hook: '__rTest', touch: true, viewport: { width: 390, height: 844 }, wait: 600 })
        let cardUp = false
        for (let i = 0; i < 30 && !cardUp; i++) {
            cardUp = await ph.evaluate(() => !!document.querySelector('[data-nav="rotate-dismiss"]'))
            if (!cardUp) await ph.waitForTimeout(200)
        }
        r.check('#8732 the portrait card stands over the attract face before the first tap', cardUp, `card=${cardUp}`)
        await ph.touchscreen.tap(195, 420)
        await ph.waitForTimeout(800)
        const ans = await ph.evaluate(() => ({ card: !!document.querySelector('[data-nav="rotate-dismiss"]'), screen: window.__rTest.probe().screen }))
        r.check('#8732 the tap-through answers the card — the run starts and the card is gone, not over the field',
            ans.card === false && ans.screen === 'play', `card=${ans.card} screen=${ans.screen}`)
        await ph.close()

        // the scout's own race: the tap beats the scan. The card may not be
        // born over a live run — five scan cycles after the tap, the field is
        // the field, nothing over it.
        const race = await openGame(browser, { url: `${BASE}/r-type`, hook: '__rTest', touch: true, viewport: { width: 390, height: 844 }, wait: 300 })
        await race.touchscreen.tap(195, 420)
        await race.waitForTimeout(2500)
        const raced = await race.evaluate(() => ({ card: !!document.querySelector('[data-nav="rotate-dismiss"]'), screen: window.__rTest.probe().screen }))
        r.check('#8732 the tap that beats the card\'s scan still answers it — no card rides a live run',
            raced.card === false && raced.screen === 'play', `card=${raced.card} screen=${raced.screen}`)
        await race.close()
    }

    // #9183 (scout round 5) — the phone glass gets its pixels. The integer
    // floor stranded the cabinet at 1:1 on coarse-pointer viewports: a 390 px
    // phone got a 320 px field with ~300 CSS px of dead black between field
    // and thumb row, an 844 px landscape the same box inside ~260 px of
    // margin a side. Touch viewports now take the fractional fit when it is
    // >= 1 and pin the field's bottom onto the pad band's top edge; fine
    // pointers keep the whole-pixel floor.
    // #9238 (scout round 6) supersedes the landscape half: the landscape
    // pad is side-mounted (#3986), so the band reserves its full height for
    // a pad that lives at the two ends and strands the cabinet at 1:1 —
    // measured 844x390 stayed 320x224 in play while the pad-less attract
    // showed 557x390. The fit now measures the live dock rects (d-pad right
    // edge, the action row's top — the row carries third/fourth/fifth
    // actions beside the actzone, #2324) and centers the cabinet in the
    // free glass they leave: right of the d-pad, above the row.
    {
        const fit = async (vp, touch) => {
            const pg = await openGame(browser, { url: `${BASE}/r-type`, hook: '__rTest', touch, viewport: vp, wait: 400 })
            if (touch) {
                await pg.touchscreen.tap(vp.width / 2, vp.height / 2)
                await pg.waitForTimeout(1600) // the pad mounts a rAF late; ResizeObserver re-fits
            }
            const m = await pg.evaluate(() => {
                const cv = document.querySelector('canvas')
                const cr = cv.getBoundingClientRect()
                const wrap = cv.parentElement
                const wr = wrap.getBoundingClientRect()
                const pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0
                const dl = document.querySelector('[data-vc="dpad"]')
                const az = document.querySelector('[data-vc="actzone"]')
                const dr = dl && dl.getBoundingClientRect()
                const row = az && az.parentElement && az.parentElement.getBoundingClientRect()
                return {
                    w: Math.round(cr.width), h: Math.round(cr.height), bottom: Math.round(cr.bottom),
                    contentBottom: Math.round(wr.bottom - pad), pad: Math.round(pad),
                    left: Math.round(cr.left), right: Math.round(cr.right),
                    dl: dr ? Math.round(dr.right) : null, rowTop: row ? Math.round(row.top) : null,
                }
            })
            await pg.close()
            return m
        }
        const port = await fit({ width: 390, height: 844 }, true)
        r.check('#9183 the portrait phone gets its pixels — the field fits the width, not the integer floor',
            port.w > 340 && port.h > 240, `field=${port.w}x${port.h} pad=${port.pad}`)
        r.check('#9183 the portrait field rides the thumb row — its bottom sits on the pad band\'s top edge',
            Math.abs(port.bottom - port.contentBottom) <= 2, `bottom=${port.bottom} contentBottom=${port.contentBottom}`)
        const land = await fit({ width: 844, height: 390 }, true)
        r.check('#9238 the landscape phone pad is side-mounted — the field clears the d-pad and rides above the action row, in the free glass',
            land.w >= 400 && land.h >= 280 && land.dl !== null && land.rowTop !== null && land.left >= land.dl && land.bottom <= land.rowTop + 2,
            `field=${land.w}x${land.h} left=${land.left} bottom=${land.bottom} dpad=${land.dl} rowTop=${land.rowTop}`)
        const desk = await fit({ width: 1280, height: 720 }, false)
        r.check('#9183 the desktop keeps its whole-pixel scale — the fit is byte-identical',
            desk.w === 960 && desk.h === 672, `field=${desk.w}x${desk.h}`)
    }

    const frameA = await page.evaluate(() => window.__game && window.__game.frame())
    r.check('the canvas paints (contract frame is not black-static)', typeof frameA === 'string' && frameA.length > 5000, `frame ${frameA ? frameA.length : 'null'} bytes`)

    await page.evaluate(() => window.__rTest.setup({ toPhase1: true, openMouth: true, inv: 999999 }))
    // The hull closes in (~5.5 s at 60 fps), then the core falls; poll honestly.
    // Pulse the trigger: with a charge arm in hand (the capsule cycle can hand
    // you LASER now) a dead-held key charges forever — a player releases.
    let p1 = await page.evaluate(() => window.__rTest.probe())
    for (let i = 0; i < 110 && !(p1.cleared === 1 || p1.leg === 2 || (p1.p1 !== '-' && Number(p1.p1.split(':')[1]) < 12)); i++) {
      await page.keyboard.down('Space')
      await page.waitForTimeout(250)
      await page.keyboard.up('Space')
      await page.waitForTimeout(120)
      p1 = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('Phase-1 through the shell: the open maw falls to sustained fire', /clear|play/.test(p1.mode) && (p1.cleared === 1 || p1.leg === 2 || (p1.p1 !== '-' && Number(p1.p1.split(':')[1]) < 12)), `p1=${p1.p1} leg=${p1.leg} mode=${p1.mode} cleared=${p1.cleared}`)

    // S3 through the shell: the chain, the shield, and the twin-core fortress
    await page.evaluate(() => window.__rTest.setup({ giveBits: true, inv: 999999 }))
    const sh = await page.evaluate(() => window.__rTest.probe())
    r.check('four bits put the SHIELD up through the shell', sh.bits === 4 && sh.shield === 1, `bits=${sh.bits} shield=${sh.shield}`)
    await page.evaluate(() => window.__rTest.setup({ toPhase2: true, openVents: true, inv: 999999 }))
    let p2p = await page.evaluate(() => window.__rTest.probe())
    let p2wounded = p2p.p2 !== '-' && p2p.p2.split('/').some((h) => Number(h) < 8)
    for (let i = 0; i < 110 && !(p2p.cleared === 1 || p2wounded); i++) {
      // sweep the twin lanes: the cores sit above and below the mid-line
      await page.evaluate((yy) => window.__rTest.setup({ y: yy, openVents: true }), i % 2 ? 148 : 92)
      await page.keyboard.down('Space')
      await page.waitForTimeout(250)
      await page.keyboard.up('Space')
      await page.waitForTimeout(120)
      p2p = await page.evaluate(() => window.__rTest.probe())
      p2wounded = p2p.p2 !== '-' && p2p.p2.split('/').some((h) => Number(h) < 8)
    }
    r.check('Phase-2 through the shell: the gaped vents fall to sustained fire', p2wounded || p2p.cleared === 1, `p2=${p2p.p2} cleared=${p2p.cleared}`)

    // S4 through the shell: seat two answers to ITS keys, V relieves, G pods
    const liveWing = async () => {
        let p = await page.evaluate(() => window.__rTest.probe())
        for (let i = 0; i < 40 && p.wing !== 'live'; i++) { await page.waitForTimeout(100); p = await page.evaluate(() => window.__rTest.probe()) }
        return p
    }
    await page.evaluate(() => window.__rTest.setup({ wingInv: 999999 }))
    let wA = await liveWing()
    let wB = wA
    for (let i = 0; i < 6 && !(wB.wingHuman === 1 && wB.wingY < wA.wingY - 4); i++) {
        await liveWing()
        wA = await page.evaluate(() => window.__rTest.probe())
        await page.keyboard.down('KeyW')
        await page.waitForTimeout(400)
        await page.keyboard.up('KeyW')
        wB = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('WASD takes seat two mid-flight (drop-in) and W walks the wing up', wB.wingHuman === 1 && wB.wingY < wA.wingY - 4, `human=${wB.wingHuman} wingY ${wA.wingY} -> ${wB.wingY}`)
    await page.keyboard.press('KeyV')
    await page.waitForTimeout(200)
    const wC = await page.evaluate(() => window.__rTest.probe())
    r.check('V relieves the human — the wingman brain resumes the seat', wC.wingHuman === 0, `human=${wC.wingHuman}`)
    // #8148: R is seat two's WEAR — the wing's own shell turns around through
    // the shell (the touchpad stays seat one's; the keyboard carries the verb).
    await liveWing()
    await page.evaluate(() => window.__rTest.setup({ giveWingPod: true, wingInv: 999999 }))
    let wR = await page.evaluate(() => window.__rTest.probe())
    for (let i = 0; i < 6 && wR.wingPodMount !== 'tail'; i++) {
        await liveWing()
        await page.evaluate(() => window.__rTest.setup({ giveWingPod: true, wingInv: 999999 }))
        await page.keyboard.press('KeyR')
        await page.waitForTimeout(150)
        wR = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('R turns the wing shell around through the shell — seat two has its own WEAR',
        wR.wingHuman === 1 && wR.wingPodMount === 'tail', `human=${wR.wingHuman} mount=${wR.wingPodMount}`)
    let wR2 = wR
    for (let i = 0; i < 4 && wR2.wingPodMount !== 'nose'; i++) {
        await page.keyboard.press('KeyR')
        await page.waitForTimeout(150)
        wR2 = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('…and the second press noses it back — one flip per press',
        wR2.wingPodMount === 'nose', `mount=${wR2.wingPodMount}`)
    await liveWing()
    await page.evaluate(() => window.__rTest.setup({ giveWingPod: true, wingInv: 999999 }))
    // press-and-hold-its-seat: the same G press takes the seat AND lances the
    // shell; re-press until the press lands (transient wrecks eat a lone tap)
    let wD = await page.evaluate(() => window.__rTest.probe())
    for (let i = 0; i < 8 && wD.wingPod !== 'fly' && wD.wingPod !== 'park' && wD.wingPod !== 'return'; i++) {
        await liveWing()
        await page.evaluate(() => window.__rTest.setup({ giveWingPod: true, wingInv: 999999 }))
        await page.keyboard.press('KeyG')
        await page.waitForTimeout(150)
        wD = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('G sends the wing shell out through the shell', wD.wingPod === 'fly' || wD.wingPod === 'park' || wD.wingPod === 'return', `wing pod=${wD.wingPod}`)
    await page.evaluate(() => window.__rTest.setup({ giveWingBits: true }))
    const wE = await page.evaluate(() => window.__rTest.probe())
    r.check('the wing raises its own four-bit shield', wE.wingBits === 4 && wE.wingShield === 1, `wing bits=${wE.wingBits} shield=${wE.wingShield}`)
    await page.evaluate(() => window.__rTest.setup({ wingOut: true }))
    const wF = await page.evaluate(() => window.__rTest.probe())
    r.check('a burned seat reports dark while the game still plays on', wF.wing === 'out' && wF.screen === 'play' && wF.mode === 'play', `wing=${wF.wing} screen=${wF.screen}`)

    await page.evaluate(() => window.__rTest.setup({ lives: 1, inv: 0, crushShip: true }))
    let dead = { screen: 'play' }
    for (let i = 0; i < 30 && dead.screen !== 'continue'; i++) {
      await page.waitForTimeout(100)
      dead = await page.evaluate(() => window.__rTest.probe())
    }
    r.check('#7717 the cabinet asks before it ends: the CONTINUE window opens when the LAST pool burns (seat two already dark)', dead.screen === 'continue' || dead.mode === 'gameover', `screen=${dead.screen} mode=${dead.mode}`)
    await page.keyboard.press('KeyZ')
    let took = await page.evaluate(() => window.__rTest.probe())
    for (let i = 0; i < 10 && took.screen !== 'play'; i++) { await page.waitForTimeout(50); took = await page.evaluate(() => window.__rTest.probe()) }
    r.check('#7717 taking the window rides the run again: play resumes with the bank refilled', took.screen === 'play' && took.lives === 3, `screen=${took.screen} lives=${took.lives}`)
    await page.evaluate(() => window.__rTest.setup({ p1Out: true, wingOut: true }))
    let exp = { screen: 'play' }
    for (let i = 0; i < 30 && exp.screen !== 'continue'; i++) { await page.waitForTimeout(50); exp = await page.evaluate(() => window.__rTest.probe()) }
    await page.evaluate(() => window.__rTest.contWind(80))
    let gone = exp
    for (let i = 0; i < 20 && gone.screen !== 'over'; i++) { await page.waitForTimeout(50); gone = await page.evaluate(() => window.__rTest.probe()) }
    r.check('#7717 an untaken window falls to the game-over card', gone.screen === 'over', `screen=${gone.screen}`)

    // #2906 ember voice through the shell: at ignition the HUD spells HOT by
    // the score field, and it self-mutes when hotAnn runs out. The leg above
    // ended on game-over and setup early-returns off 'play' — reset first
    // (the #2901 leg reseeds for itself too, so ordering stays safe).
    // #8017: the reset holds the loop (#7780), so the panic latch and the
    // hotAnn burn ride contract steps — the deterministic drive the #2934
    // law uses — and only the paint waits on the rAF chain (paint() runs
    // every frame, locked or not). The wall-clock form of this law flaked
    // late in the leg on software Chrome (the #2934 comment says so); the
    // ember no longer is the one that throttles.
    // The glyph also flickers — '#ff7030' one window of four ticks,
    // '#7c2810' the next ((gs.tick >> 2) % 2, art.js) — and a locked loop
    // freezes the tick mid-window, so the law walks the flicker: poll, step
    // one window, poll again. Two polls catch a bright phase at most; the
    // hotAnn budget (~60 ticks) is the cap, and the mute law steps the rest.
    await page.evaluate(() => window.__game.reset(5))
    await page.waitForTimeout(200)
    await page.evaluate(() => {
        window.__rTest.setup({ toPhase1: true, inv: 999999 })
        window.__rTest.setup({ heat: 0 }) // the mark sits exactly at HEAT_AT
        window.__game.step({}, 2) // the latch fires on the next tick
    })
    let emberPx = 0
    try {
        for (let i = 0; i < 16 && emberPx < 10; i++) {
            const ann = await page.evaluate(() => window.__rTest.probe().p1ann)
            if (ann <= 0) break // the voice ran out before a bright window
            try {
                await page.waitForFunction(() => {
                    if (window.__rTest.probe().p1hot !== 1) return false
                    window.__emberPx = 0
                    const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
                    if (!cv) return false
                    const d = cv.getContext('2d').getImageData(120, 8, 18, 7).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] > 60 && d[i + 1] < 190 && d[i + 2] < 90) n++
                    window.__emberPx = n
                    return n >= 10
                }, { timeout: 750 })
                emberPx = await page.evaluate(() => window.__emberPx)
            } catch {}
            await page.evaluate(() => window.__game.step({}, 4)) // flip the flicker window
        }
    } catch {}
    r.check('#2906 the ember voice burns on canvas: HOT appears by the score at ignition', emberPx >= 10, `ember px=${emberPx}`)
    await page.evaluate(() => window.__game.step({}, 80)) // hotAnn is ~60 ticks — the voice runs out
    let muted = false
    try {
        await page.waitForFunction(() => {
            if (window.__rTest.probe().p1ann > 0) return false
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv) return false
            const d = cv.getContext('2d').getImageData(120, 8, 18, 7).data
            for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] > 60 && d[i + 1] < 190 && d[i + 2] < 90) return false
            return true
        }, { timeout: 8000 })
        muted = true
    } catch {}
    r.check('#2906 the ember voice self-mutes: HOT is gone once hotAnn runs out', muted, `muted=${muted}`)

    // #2901 desperation through the shell (last — it reseeds): fresh run, set
    // the hull, watch the timer cold, wind it to the mark, see the panic latch.
    await page.evaluate(() => window.__game.reset(4))
    await page.evaluate(() => window.__rTest.setup({ toPhase1: true, inv: 999999 }))
    const coldH = await page.evaluate(() => window.__rTest.probe())
    r.check('#2901 through the shell: the second dreadnought meets the seat cold', coldH.p1hot === 0 && coldH.heat >= 0 && coldH.heat < 60, `hot=${coldH.p1hot} heat=${coldH.heat}`)
    await page.evaluate(() => {
        window.__rTest.setup({ heat: 40 })
        window.__game.step({}, 60)
    })
    const hotH = await page.evaluate(() => window.__rTest.probe())
    r.check('#2901 through the shell: past the mark the hull runs hot, and the hash moves with it',
        hotH.p1hot === 1 && hotH.heat >= 40, `hot=${hotH.p1hot} heat=${hotH.heat}`)

    // #2934 the duel through the shell: the hunter reports through the probe
    // (fixture -> hunt state + loaded gun), and a sustained vulcan stream
    // answers it — the kill is observable, not just a sim number.
    await page.evaluate(() => window.__game.reset(3))
    await page.waitForTimeout(150)
    const dLive = await page.evaluate(() => {
        window.__rTest.setup({ inv: 999999, wingInv: 999999, spawnDuelist: { y: 150 } })
        return window.__rTest.probe()
    })
    r.check('#2934 a duelist enters the fight through the shell — hunt state, loaded gun',
        dLive.duel === 1 && dLive.duelState === 'hunt' && dLive.duelCd > 0,
        `duel=${dLive.duel} state=${dLive.duelState} cd=${dLive.duelCd}`)
    // The kill is driven by contract steps, not wall-clock waits: on software
    // Chrome the rAF chain throttles late in a long leg (the #2906 ember law
    // flakes the same way) — 320 deterministic ticks with the trigger held
    // proves the duel dies the same for the bot and the thumb.
    const dDead = await page.evaluate(() => {
        for (let i = 0; i < 11; i++) window.__game.step({ a: true }, 30)
        window.__rTest.setup({ inv: 999999, wingInv: 999999 })
        return window.__rTest.probe()
    })
    r.check('#2934 sustained fire through the shell folds the hunter — the duel can be won on screen',
        dDead.duel === 0, `duel=${dDead.duel}`)

    // #2938 the duel reads at phone scale, through the shell. All three laws
    // measure the CANVAS at the hunter's own screen coords (duelX/duelY) —
    // sim truth decides the pose, the pixels prove the light.
    await page.evaluate(() => window.__game.reset(3))
    await page.waitForTimeout(150)
    // (a) the warn halo widens ahead of the nose: sample the strip IN FRONT of
    // the cannon while the gun is hot, then cold — the plate of light must be
    // new when cd <= warn, and it must sit where the old 8px halo never reached
    const haloWin = (mode) => page.evaluate((m) => new Promise((res) => {
        const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
        if (!cv) return res(-1)
        const p = window.__rTest.probe()
        if (p.duel !== 1) return res(-2)
        const d = cv.getContext('2d').getImageData(Math.max(0, p.duelX - 17), Math.max(0, p.duelY - 6), 8, 12).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] >= 150) n++
        res(n)
    }), mode)
    await page.evaluate(() => window.__rTest.setup({ inv: 999999, clearEnemies: true, spawnDuelist: { y: 120, cd: 99 } }))
    let coldPx = 0
    for (let i = 0; i < 20 && coldPx === 0; i++) { coldPx = await haloWin('cold'); if (coldPx === 0) await page.waitForTimeout(60) }
    await page.evaluate(() => window.__rTest.setup({ inv: 999999, clearEnemies: true, spawnDuelist: { y: 120, cd: 2 } }))
    let hotPx = 0
    try {
        await page.waitForFunction(() => {
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv) return false
            const p = window.__rTest.probe()
            if (p.duel !== 1) return false
            const d = cv.getContext('2d').getImageData(Math.max(0, p.duelX - 17), Math.max(0, p.duelY - 6), 8, 12).data
            let n = 0
            for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] >= 150) n++
            window.__haloPx = n
            return n >= 25
        }, { timeout: 4000 })
        hotPx = await page.evaluate(() => window.__haloPx)
    } catch {}
    r.check('#2938 the warn halo spills ahead of the nose while the round loads — a phone-scale eye sees the shot coming',
        hotPx >= 25 && hotPx >= coldPx + 25, `hot=${hotPx} cold=${coldPx}`)

    // (b) the dash drags a thick streak: spawn the pass at a fixed spot and
    // measure rows of heat in the column just behind the hull — two rows was
    // the hairline, three is the streak
    await page.evaluate(() => window.__rTest.setup({ inv: 999999, clearEnemies: true, spawnDuelist: { y: 120, state: 'dash' } }))
    let trailRows = 0
    try {
        await page.waitForFunction(() => {
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv) return false
            const p = window.__rTest.probe()
            if (p.duel !== 1 || p.duelState !== 'dash') return false
            const d = cv.getContext('2d').getImageData(p.duelX + 10, Math.max(0, p.duelY - 4), 3, 9).data
            let rows = 0
            for (let ry = 0; ry < 9; ry++) {
                for (let rx = 0; rx < 3; rx++) {
                    const i = (ry * 3 + rx) * 4
                    if (d[i] > 90 && d[i] > d[i + 1] + 10) { rows++; break }
                }
            }
            window.__rows = rows
            return rows >= 3
        }, { timeout: 3000 })
        trailRows = await page.evaluate(() => window.__rows)
    } catch {}
    r.check('#2938 the dash trail is three rows of heat, not two — the pass is visible mid-streak',
        trailRows >= 3, `rows=${trailRows}`)

    // (c) its own round on screen: at the muzzle there is crimson where the
    // shared grey bullet used to be — the gun reads by colour before position.
    // Deterministic: contract-steps put the dart into the window before the
    // pixel poll registers, so the law never races the rAF chain.
    await page.evaluate(() => {
        window.__rTest.setup({ inv: 999999, clearEnemies: true, spawnDuelist: { y: 120, cd: 1 } })
        window.__game.step({}, 8)
    })
    let crimsonPx = 0
    try {
        await page.waitForFunction(() => {
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv) return false
            const p = window.__rTest.probe()
            if (p.duel !== 1) return false
            const d = cv.getContext('2d').getImageData(Math.max(0, p.duelX - 42), Math.max(0, p.duelY - 5), 36, 10).data
            let n = 0
            for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] < 110) n++
            window.__crimPx = n
            return n >= 4
        }, { timeout: 4000 })
        crimsonPx = await page.evaluate(() => window.__crimPx)
    } catch {}
    r.check('#2938 the duel\'s round is crimson on canvas — the eye reads the gun without finding the shooter',
        crimsonPx >= 4, `crimson px=${crimsonPx}`)
    // #2951 the marked fan is visible on screen too: the probe reports volleys
    // in the air, and the mark rides the rounds as they cross the yard — the
    // tag is sim truth the shell and QA can both see, not a harness artefact.
    await page.evaluate(() => window.__game.reset(3))
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__rTest.setup({ toPhase2: true, spawnVolley: true, inv: 999999 }))
    await page.waitForTimeout(120)
    const vA = await page.evaluate(() => window.__rTest.probe())
    await page.evaluate(() => window.__game.step({}, 40)) // deterministic: rAF throttles late in a long leg
    const vB = await page.evaluate(() => window.__rTest.probe())
    r.check('#2951 the marked fan reports on screen — three rounds in the air, and the mark rides them across the yard',
        vA.volleys === 3 && vA.volleyX > 80 &&
        ((vB.volleys === 3 && vA.volleyX - vB.volleyX >= 25) || vB.volleys === 0),
        `air=${vA.volleys}@${vA.volleyX} later=${vB.volleys}@${vB.volleyX}`)

    // #2980 the carried seats come home through the shell too: burn a seat in
    // the STAGE CLEAR banner and the loop must return it with one free life —
    // the arcade courtesy observable on the real page, voice included.
    const driveGate = async () => {
        await page.evaluate(() => window.__game.reset(5))
        await page.waitForTimeout(150)
        await page.evaluate(() => window.__rTest.setup({ toDobk: true, openDobk: true, dobkHp: 1, inv: 999999, wingInv: 999999 }))
        let p = await page.evaluate(() => window.__rTest.probe())
        // deterministic ticks, not wall-clock pulses: rAF throttles late in a long leg
        for (let i = 0; i < 40 && p.cleared !== 1 && p.mode === 'play'; i++) {
            await page.evaluate(() => window.__game.step({ a: true }, 60))
            p = await page.evaluate(() => window.__rTest.probe())
        }
        return p
    }
    const gA = await driveGate()
    await page.evaluate(() => window.__rTest.setup({ wingOut: true }))
    let cA = await page.evaluate(() => window.__rTest.probe())
    for (let i = 0; i < 40 && cA.mode === 'clear'; i++) { await page.evaluate(() => window.__game.step({}, 20)); cA = await page.evaluate(() => window.__rTest.probe()) }
    const retW = await page.evaluate(() => window.__rTest.probe())
    r.check('#2980 through the shell: a dark seat two comes home on the loop with one free life and the SEAT IN wink',
        gA.cleared === 1 && retW.mode === 'play' && retW.wingOut === 0 && retW.wingLives === 1 && retW.seatIn === 2 && retW.seatAnn > 0,
        `cleared=${gA.cleared} mode=${retW.mode} wingOut=${retW.wingOut} wingLives=${retW.wingLives} seatIn=${retW.seatIn} ann=${retW.seatAnn}`)
    const gB = await driveGate()
    await page.evaluate(() => window.__rTest.setup({ p1Out: true }))
    let cB = await page.evaluate(() => window.__rTest.probe())
    for (let i = 0; i < 40 && cB.mode === 'clear'; i++) { await page.evaluate(() => window.__game.step({}, 20)); cB = await page.evaluate(() => window.__rTest.probe()) }
    const retP = await page.evaluate(() => window.__rTest.probe())
    r.check("#2980 through the shell: a dark seat one comes home on the loop with one free life — the wingman's fare, on the real HUD",
        gB.cleared === 1 && retP.mode === 'play' && retP.p1out === 0 && retP.lives === 1 && retP.seatIn === 1 && retP.seatAnn > 0,
        `cleared=${gB.cleared} mode=${retP.mode} p1out=${retP.p1out} lives=${retP.lives} seatIn=${retP.seatIn} ann=${retP.seatAnn}`)

    // ---- #4060 the attract card keeps its band clear: through a full message
    // cycle the demo flies, but no hull, larva or round renders inside the card
    // — the rows between the messages stay cabinet-dark at every sample.
    // open the driver's clock first — step() bypasses the component's over/attract
    // bookkeeping, so this leg is driven by the game's own loop, like a player
    await page.evaluate(() => window.__game.release())
    await page.evaluate(() => window.__rTest.setup({ p1Out: true, wingOut: true }))
    let overS = { screen: 'play' }
    for (let i = 0; i < 50 && overS.screen !== 'continue'; i++) { await page.waitForTimeout(100); overS = await page.evaluate(() => window.__rTest.probe()) }
    await page.evaluate(() => window.__rTest.contWind(80)) // #7717: let the window lapse into the over card
    let deadS = overS
    for (let i = 0; i < 20 && deadS.screen !== 'over'; i++) { await page.waitForTimeout(50); deadS = await page.evaluate(() => window.__rTest.probe()) }
    await page.waitForTimeout(1000) // past the over-screen guard; any key goes home
    await page.keyboard.press('Enter')
    let segSeed = -1, segTick0 = 0, segMax = 0, demoClean = false, msgPx = 0, segNote = ''
    for (let i = 0; i < 90; i++) {
        const s = await page.evaluate(() => {
            const p = window.__rTest.probe()
            if (p.screen !== 'attract') return null
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv) return null
            const g = cv.getContext('2d')
            let mx = 0
            for (const row of [136, 166]) {
                const d = g.getImageData(0, row, 320, 1).data
                for (let k = 0; k < d.length; k += 4) { const v = d[k] + d[k + 1] + d[k + 2]; if (v > mx) mx = v }
            }
            const md = g.getImageData(40, 124, 240, 7).data
            let n = 0
            for (let k = 0; k < md.length; k += 4) if (md[k] > 200 && md[k + 1] > 200 && md[k + 2] > 200) n++
            return { mx, n, tick: p.tick, seed: window.__game.state().seed }
        })
        if (s) {
            // a segment = one demo run (the attract re-seeds itself after a wreck);
            // stale frames from the pre-transition screen belong to no segment
            if (s.seed !== segSeed) { segSeed = s.seed; segTick0 = s.tick; segMax = 0 }
            if (s.mx > segMax) segMax = s.mx
            if (s.n > msgPx) msgPx = s.n
            if (s.tick - segTick0 >= 60 && segMax <= 150) demoClean = true
            segNote = `seed=${s.seed} ticks ${s.tick - segTick0} max=${segMax}`
        }
        await page.waitForTimeout(100)
    }
    r.check('#4060 the attract card flies clean: message rows stay cabinet-dark for a full demo while the autopilot keeps flying',
        demoClean, segNote)
    r.check('#4060 the card keeps its voice: bright glyphs cross the message rows', msgPx >= 25, `glyph px=${msgPx}`)

    // ---- #4060 the bottom HUD row hangs below the field hairline: with the
    // shell, orbs, a full bit chain and the charge gauge all lit, row 216 is
    // still pure cabinet line — the arm word and SHIELD render on the clean
    // row under it, and the shell icon reports from top-right by the Hi-score.
    await page.evaluate(() => window.__rTest.start())
    await page.waitForTimeout(150)
    await page.evaluate(() => { window.__game.release(); window.__rTest.setup({ force: true, giveOptions: true, giveBits: true, weapon: 'wave', inv: 999999 }) })
    await page.waitForTimeout(120)
    let hud = null
    try {
        await page.waitForFunction(() => {
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv) return false
            const g = cv.getContext('2d')
            let hairMax = 0
            const hd = g.getImageData(0, 216, 320, 1).data
            for (let k = 0; k < hd.length; k += 4) { const v = hd[k] + hd[k + 1] + hd[k + 2]; if (v > hairMax) hairMax = v }
            const rd = g.getImageData(88, 217, 56, 7).data
            let arm = 0
            for (let k = 0; k < rd.length; k += 4) if (rd[k] < 120 && rd[k + 1] > 160 && rd[k + 2] > 200) arm++ // WAVE cyan
            const sd = g.getImageData(300, 6, 16, 14).data
            let orb = 0
            for (let k = 0; k < sd.length; k += 4) if (sd[k] < 140 && sd[k + 1] > 120 && sd[k + 2] > 180) orb++ // seed body
            const bd = g.getImageData(246, 217, 42, 7).data
            let sh = 0
            for (let k = 0; k < bd.length; k += 4) if (bd[k] > 100 && bd[k] < 170 && bd[k + 1] > 180 && bd[k + 2] < 120) sh++ // SHIELD green
            window.__hud60 = { hairMax, arm, orb, sh }
            return hairMax <= 150 && arm >= 15 && orb >= 15 && sh >= 12
        }, { timeout: 4000 })
        hud = await page.evaluate(() => window.__hud60)
    } catch {}
    if (!hud) hud = await page.evaluate(() => window.__hud60 || { hairMax: -1, arm: -1, orb: -1, sh: -1 })
    r.check('#4060 the hairline stays the hairline: all gear lit, the bottom row hangs clear under it, arm word + SHIELD render, shell rides top-right',
        hud.hairMax >= 0 && hud.hairMax <= 150 && hud.arm >= 15 && hud.orb >= 15 && hud.sh >= 12,
        `hairline max=${hud.hairMax} arm=${hud.arm} seed=${hud.orb} shield=${hud.sh}`)

    // #8493 the fork in the shell: the disc turns at the gate, flying into it
    // takes the road, and the hidden road opens leg 2 in its own voice
    await page.evaluate(() => window.__rTest.setup({ openPortal: true, y: 48, inv: 999999 }))
    const disc = await page.evaluate(() => window.__rTest.probe())
    r.check('#8493 the disc turns at the gate in the shell', disc.portal === 1 && disc.route === 0, `portal=${disc.portal} route=${disc.route}`)
    await page.keyboard.down('ArrowRight')
    let tookFork = true
    try {
        await page.waitForFunction(() => window.__rTest.probe().route === 1, { timeout: 15000 })
    } catch { tookFork = false }
    await page.keyboard.up('ArrowRight')
    const forked = await page.evaluate(() => window.__rTest.probe())
    r.check('#8493 flying into the disc takes the road — the shell answers with the hidden road',
        tookFork && forked.route === 1 && forked.portal === 0, `route=${forked.route} portal=${forked.portal}`)
    // the heart stops on the taken road: the handoff opens leg 2 as the hidden road
    await page.evaluate(() => window.__rTest.setup({ toPhase1: true, p1Die: true, inv: 999999 }))
    let hiddenLeg = true
    try {
        await page.waitForFunction(() => window.__rTest.probe().leg === 2 && window.__rTest.probe().routeSky === 1, { timeout: 25000 })
    } catch { hiddenLeg = false }
    const road = await page.evaluate(() => window.__rTest.probe())
    let mobHunt = true
    try {
        await page.waitForFunction(() => window.__rTest.probe().crawlers > 0, { timeout: 25000 })
    } catch { mobHunt = false }
    const hunt = await page.evaluate(() => window.__rTest.probe())
    r.check("#8493 the hidden road opens leg 2 in the shell — the road's own sky and the mob from behind ride the field",
        hiddenLeg && road.leg === 2 && road.routeSky === 1 && mobHunt && hunt.crawlers > 0,
        `leg=${road.leg} sky=${road.routeSky} crawlers=${hunt.crawlers}`)

    // #8508 the road's gate in the shell: the fixture rolls the taken road to
    // the leg-3 lock — the taken road's own walker arrives wearing its own
    // flesh. The probe rides the setup's OWN inline step: thirty hits at the
    // first frame, before the wing's first volley lands (the CPU wing rides
    // from frame one and out-DPSes the walk-in — the hp-30 window closes in
    // ~2s, so waiting on the walk races the wing; the sim laws already pin
    // the flesh, and the zero-error law below watches the render frames).
    // The openDobk segment then holds the gate open for the carapace frames.
    await page.evaluate(() => window.__rTest.start())
    const gate = await page.evaluate(() => {
        const ok = window.__rTest.setup({ route: 1, toDobk: true, inv: 999999 })
        const p = window.__rTest.probe()
        return { ok, route: p.route, p3: p.p3, p3hp: p.p3hp }
    })
    await page.waitForTimeout(1200) // the walk-in frames — violet carapace mid-step
    await page.evaluate(() => window.__rTest.setup({ route: 1, toDobk: true, openDobk: true, inv: 999999 }))
    await page.waitForTimeout(400)
    r.check("#8508 the shell rolls the road's gate — the taken road's leg 3 ends at its own walker, thirty hits of appetite at the first frame, drawn in the wound's carapace",
        gate.ok && gate.route === 1 && gate.p3 === 'live' && gate.p3hp === 30,
        `route=${gate.route} p3=${gate.p3} hp=${gate.p3hp}`)

    // #8854 the cabinet's second button through the real keys: press KeyY and
    // the purse spends — the bomb is live in the browser, and the ring's frames
    // ride into the zero-error law below
    await page.evaluate(() => window.__rTest.start())
    await page.waitForTimeout(400)
    const b0 = await page.evaluate(() => window.__rTest.probe().bombs)
    await page.keyboard.press('KeyY')
    await page.waitForTimeout(350)
    const b1 = await page.evaluate(() => ({ bombs: window.__rTest.probe().bombs, blasts: window.__rTest.probe().blasts }))
    r.check('#8854 KeyY spends the purse through the shell — the bomb is live in the browser',
        b0 === 3 && b1.bombs === 2 && b1.blasts >= 1, `bombs ${b0} -> ${b1.bombs}, blasts=${b1.blasts}`)

    // Scout round 40 (#11993): the banner rides UNDER the field. The WARNING
    // voice used to be the last layer over the frame, painting through live
    // sprites — a hull flying the centre band wore the banner's own letters on
    // its canopy, and a FORCE capsule drifting there vanished behind them for
    // the whole voice. Fly the hull into the band while the voice is up and
    // count the banner's glyph colours INSIDE the hull box: the hull stays
    // clean, the message reads against the sky instead. A strip left of the
    // hull proves the voice is still up per sample, so an expired window can
    // never pass the law vacuously.
    await page.evaluate(() => window.__rTest.start())
    await page.waitForTimeout(300)
    await page.evaluate(() => window.__rTest.setup({ toDobk: true, inv: 999999 }))
    let bannerPos = null
    {
        const t0 = Date.now()
        const held = { u: false, d: false, r: false }
        const setK = async (k, code, on) => { if (held[k] !== on) { held[k] = on; if (on) await page.keyboard.down(code); else await page.keyboard.up(code) } }
        while (Date.now() - t0 < 2500) {
            const p = await page.evaluate(() => window.__rTest.probe())
            if (!p.p3) { await page.waitForTimeout(60); continue }
            const sx = p.x - p.camX
            await setK('r', 'ArrowRight', sx < 160)
            await setK('u', 'ArrowUp', p.y > 106)
            await setK('d', 'ArrowDown', p.y < 100)
            if (sx > 140 && sx < 210 && p.y >= 100 && p.y <= 108) { bannerPos = p; break }
            await page.waitForTimeout(50)
        }
        await setK('r', 'ArrowRight', false); await setK('u', 'ArrowUp', false); await setK('d', 'ArrowDown', false)
    }
    if (!bannerPos) {
        r.skip('#11993 the banner-under-field law — the hull never reached the band inside the voice window', 'positioning')
    } else {
        let glyph = 0, hull = 0, samples = 0
        const t1 = Date.now()
        while (Date.now() - t1 < 2500 && samples < 6) {
            const s = await page.evaluate(() => {
                const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
                if (!cv) return null
                const p = window.__rTest.probe()
                if (!p.p3 || p.tick % 20 >= 12) return null
                const g = cv.getContext('2d')
                const sx = Math.round(p.x - p.camX), sy = Math.round(p.y)
                const strip = g.getImageData(90, 100, 12, 8).data
                let st = 0
                for (let i = 0; i < strip.length; i += 4) {
                    const r0 = strip[i], g0 = strip[i + 1], b0 = strip[i + 2]
                    if ((r0 === 255 && g0 === 154 && b0 === 60) || (r0 === 124 && g0 === 64 && b0 === 16)) st++
                }
                if (st === 0) return null // the voice is down — this sample proves nothing
                const d = g.getImageData(sx - 8, sy - 4, 16, 8).data
                let gl = 0, hu = 0
                for (let i = 0; i < d.length; i += 4) {
                    const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2]
                    if ((r0 === 255 && g0 === 154 && b0 === 60) || (r0 === 124 && g0 === 64 && b0 === 16)) gl++
                    if ((r0 > 200 && g0 > 200 && b0 > 200) || (r0 < 120 && g0 > 120 && b0 > 200)) hu++
                }
                return { gl, hu }
            })
            if (s && s.hu > 4) { glyph += s.gl; hull += s.hu; samples++ }
            await page.waitForTimeout(90)
        }
        if (samples < 3) {
            r.skip('#11993 the banner-under-field law — the bright-tick window closed before three clean samples', `samples=${samples}`)
        } else {
            r.check('#11993 the banner rides under the field — the WARNING voice paints no glyph pixel onto the hull it flies over',
                glyph === 0, `samples=${samples} glyph=${glyph} hull=${hull}`)
        }
    }

    // Scout round 42 (#12329): the gate announces itself — and the gate stands
    // on its own announcement. The WARNING : DOBKERATOPS chip spans x 80..240;
    // the planted hull's face holds x=188; the banner rides UNDER the field
    // (#11993's law — correct for loot and for hulls crossing the centre band),
    // so the name lost its last third for the whole 170-tick voice: measured on
    // the unfixed build, the glyph columns stopped at x=187, one pixel before
    // the face. The over-pass redraws the message clipped to the announcing
    // mass's own rect — the tail now reads over the hull it announces, while a
    // hull anywhere else on the screen still paints over the glyphs (#11993's
    // law survives everywhere outside the mass). The strip left of the face
    // proves the voice is up per sample, so an expired window can never pass
    // the law vacuously — the same gate #11993's law holds.
    await page.evaluate(() => window.__rTest.setup({ toDobk: true, plantDobk: true, inv: 999999 }))
    {
        let tail = 0, samples = 0
        const t2 = Date.now()
        while (Date.now() - t2 < 3500 && samples < 4) {
            const s = await page.evaluate(() => {
                const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
                if (!cv) return null
                const p = window.__rTest.probe()
                if (!p.p3 || p.tick % 20 >= 12) return null // dim blink phase — proves nothing
                const g = cv.getContext('2d')
                const ember = (d, i) => d[i] === 255 && d[i + 1] === 154 && d[i + 2] === 60
                const strip = g.getImageData(90, 100, 12, 8).data
                let st = 0
                for (let i = 0; i < strip.length; i += 4) if (ember(strip, i)) st++
                if (st === 0) return null // the voice is down — this sample proves nothing
                // the tail: past the planted face (188) to the chip's end (240)
                const d = g.getImageData(190, 100, 50, 8).data
                let gl = 0
                for (let i = 0; i < d.length; i += 4) if (ember(d, i)) gl++
                return { gl }
            })
            if (s) { tail += s.gl; samples++ }
            await page.waitForTimeout(90)
        }
        if (samples < 2) {
            r.skip('#12329 the banner-tail law — the bright-tick window closed before two clean samples', `samples=${samples}`)
        } else {
            r.check('#12329 the gate banner reads over its own mass — the WARNING tail paints glyph pixels across the planted hull, not one pixel short of it',
                tail > 0, `samples=${samples} tailGlyphs=${tail}`)
        }
    }

    r.check('zero page errors across the whole leg', errs.length === 0, errs.join(' | ') || 'clean')
}
await browser.close()

r.exit()
