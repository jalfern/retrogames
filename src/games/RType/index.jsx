// R-TYPE — S4 "the second pilot" (Irem 1987/89, issue #2808).
// Shell plumbing per docs/GAME-SHELL.md: one loop, fixed timestep, attract
// first, '?' ops card, phone pad (FIRE), DEV + contract hooks.
// Seat two (S4): keyboard-only — WASD+F fire+G pod, R wear (#8148), V gives the seat back.
// All rules live in sim.js; all look in art.js.

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, seedFromQuery, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { W, H, STAGE_END, STAGE_END2, STAGE_END3, STAGE_END4, HEAT_AT, POD, OPT, DUEL, makeGame, step, demoPad, stateHash, shieldOn, shieldOnAt, enableCoop, escalate, continueRun, spawnCrawler, FINALE, openPortal, snakeParts, cystParts } from './sim.js'
import { drawBackground, drawShip, drawShipWing, drawLarva, drawTurret, drawPod, drawBitPod, drawDuelist, drawSting, drawMissile, drawMsl, drawBullet, drawCap, drawWave, drawSeg, drawP1, drawP2, drawDobk, drawCyst, drawWarship, drawCompiler, drawBellmite, drawDops, drawBronco, drawBit, drawHud, drawBanner, drawAttractPanel, drawAttract, drawText, textWidth, drawSeedPod, drawLance, drawCharged, drawPodTether, drawForceMerge, drawOption, drawEnding, drawContinue, drawGond, drawCrawler, drawPortal, drawBlast, drawCrystalBolt, bannerGroundOver } from './art.js'

const SIM_MS = 1000 / 60
const HS_KEY = 'r-type:hiscore'
const CONTINUE_MS = 10000 // #7717: the cabinet's window, ten seconds of hesitation

// #10829: JSON.stringify is not a faithful snapshot of the sim — it turns
// Infinity into null, and the hull-segments' armour IS Infinity (sim.js
// hullseg hp/inv). A JSON snapshot restored hp:null: stateHash reads
// `e.hp === Infinity ? -1 : e.hp` and hashed the null as 0 instead of -1
// (snapshot/restore round-trip FAIL), and the sim would treat the wall as
// killable. This clone keeps every number whole (Infinity, NaN included),
// drops only functions — the authored pending runs JSON dropped too — and
// recurses through plain data and arrays.
const cloneSim = (v) => {
    if (Array.isArray(v)) return v.map(cloneSim)
    if (v && typeof v === 'object') {
        const o = {}
        for (const k of Object.keys(v)) {
            const cv = v[k]
            if (typeof cv !== 'function') o[k] = cloneSim(cv)
        }
        return o
    }
    return v
}

export default function RType() {
    const wrapRef = useRef(null)
    const pausedRef = useRef(false)
    const bedLive = useRef(false) // #11436 the per-leg beds run for a live run only — harness/attract/over drains stay silent (#3018)
    const [paused, setPaused] = useState(false)
    const [mode, setMode] = useState('attract')

    useEffect(() => {
        const wrap = wrapRef.current
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        canvas.style.imageRendering = 'pixelated'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        const freshSeed = () => (seedFromQuery() ?? ((Date.now() * 2654435761) >>> 8)) >>> 0
        let gs = makeGame(freshSeed())
        enableCoop(gs) // the cabinet shows two ships (S4) — co-op is the default
        let screen = 'attract'
        let raf = 0
        let last = 0
        let acc = 0
        let demoHold = 0
        let overAt = 0
        let contT = 0          // #7717: ms left in the CONTINUE window (shell juice, never in gs)
        let contSec = -1       // #7717: the last whole second sounded, for the per-second tick
        let shake = 0
        const part = []
        const rings = [] // #2831: expanding cyan rings for hunter-kills on the orbit
        // #7730 THE BED — the cabinet drove a synth loop under every area and
        // this rebuild flew silent between kills. The bed belongs to the run:
        // attract is silent-safe (#3018), and the continue window, the over
        // card and the curtain each own their silence. Presentation outside the
        // referee: zero gs fields, stateHash untouched — every seed pin, twin
        // law and autopilot sweep stands. The harness reset stays silent (the
        // bed belongs to a real start, Contra #3047's law).
        const startBed = () => { audioController.startMusic('rtype'); audioController.setMusicLevel(1) }
        const stopBed = () => { audioController.stopMusic() }
        // #11436 each leg seats its own bed: the switch rides the leg events the
        // sim already emits, gated on bedLive so a harness reset never lights it.
        const bed = (track) => { if (bedLive.current) audioController.startMusic(track) }
        let attachFlash = 0 // #2823: capture ceremony countdown (frames)
        let bounceFlash = 0 // #11436: the rebound's struck-plate flash countdown (frames)
        let bouncePt = null // #11436: where the last plate clamp landed (world coords) — the flash reads it
        let lastStrain = -99 // #2823: throttle for the armour-grind strain tick
        let lastGrind = -99 // #2938: throttle for the duelist's scrape on steel
        let plugN = 0 // #2823: per-hit pitch rotation for the plug tick
        const keys = { l: false, r: false, u: false, d: false, f: false }
        let podQ = false // POD is a press-verb: latch so sub-frame taps (bots) still reach the sim
        let launchQ = false // #2925 Options-launch (N/M) — press-verb, seat one
        let wearQ = false // #8117 WEAR (T) flips the worn end — press-verb, seat one
        let bombQ = false // #8854 BOMB (Y) spends the purse — press-verb, seat one
        // seat two (S4): WASD + F fire + G pod + R wear (#8148), V relieves the
        // human. No second touchpad — Jon's multiplayer rule: the pad stays
        // seat one's, and on a thumb-only screen the CPU holds seat two anyway.
        let wearQ2 = false // #8148 WEAR (R) flips the wing's worn end — press-verb, seat two
        const keys2 = { l: false, r: false, u: false, d: false, f: false }
        let podQ2 = false
        let launchQ2 = false // #2925 throw verb, seat two (H)
        let hiscore = Number(localStorage.getItem(HS_KEY) || 0)

        const sfx = {
            // vulcan body: alternating pitch + a crackle layer so the stream
            // reads as a chain-gun, not a beep repeater (#2818)
            shot: () => { audioController.playTone(860 + (gs.tick % 2) * 70, 0.03, 'square', 0.05); audioController.playNoise(0.02, 0.035) },
            // #7372 the charged release speaks heavier than the stream tick:
            // a low square thump under the stream's own pitch, plus the crackle
            vcharge: () => { audioController.playTone(240, 0.09, 'square', 0.1); audioController.playTone(720, 0.07, 'square', 0.08, 0.03); audioController.playNoise(0.04, 0.05) },
            wave: () => audioController.playSweep(220, 940, 0.22, 'triangle', 0.12),
            capsule: () => { audioController.playTone(660, 0.07, 'square', 0.1); audioController.playTone(880, 0.07, 'square', 0.1, 0.07); audioController.playTone(1320, 0.1, 'square', 0.1, 0.14) },
            // #2915 special pods speak their own names: D is a stacked two-hit
            // punch (the twin stream it grants), S is a rising shove (speed).
            dcap: () => { audioController.playTone(520, 0.06, 'square', 0.11); audioController.playTone(780, 0.06, 'square', 0.11, 0.05); audioController.playTone(1040, 0.09, 'square', 0.1, 0.1) },
            scap: () => { audioController.playSweep(320, 1100, 0.24, 'triangle', 0.12); audioController.playTone(220, 0.08, 'square', 0.06, 0.16) },
            // #2919 options speak bullion: the O pod is a rising gold roll,
            // each arriving orb latches with its own two-tone ding, and the
            // loss is the pair going dark (the bits-lost shape, a fifth lower)
            ocap: () => { const n = [660, 880, 1174, 1568]; n.forEach((f, i) => audioController.playTone(f, 0.07, 'square', 0.09, i * 0.05)); audioController.playNoise(0.05, 0.05) },
            // #2922 the H pod says the opposite of scap: a falling slide plus
            // a dull latch — the arm stepping down, heard as a descent
            hcap: () => { audioController.playSweep(920, 240, 0.22, 'square', 0.1); audioController.playTone(180, 0.09, 'triangle', 0.09, 0.18) },
            // #8957 the M pod speaks amber: a faster, higher stacked punch
            // than dcap's — two dart clacks and the snap of the case opening
            mcap: () => { audioController.playTone(700, 0.05, 'square', 0.11); audioController.playTone(1050, 0.05, 'square', 0.1, 0.06); audioController.playNoise(0.04, 0.05) },
            optdock: () => { audioController.playTone(440, 0.05, 'square', 0.09); audioController.playTone(660, 0.06, 'square', 0.09, 0.05); audioController.playNoise(0.02, 0.03) },
            woptdock: () => { audioController.playTone(392, 0.05, 'triangle', 0.07); audioController.playTone(588, 0.05, 'triangle', 0.07, 0.05) },
            optslost: () => audioController.playSweep(560, 130, 0.28, 'triangle', 0.09),
            woptslost: () => audioController.playSweep(480, 110, 0.24, 'triangle', 0.07),
            // #2925 the throw is a gold zip off the mounts; the spend is the
            // orb's last note — a short fall, the sound of a shield spent
            optlaunch: () => { audioController.playSweep(480, 1240, 0.14, 'square', 0.08); audioController.playNoise(0.03, 0.03) },
            woptlaunch: () => audioController.playSweep(392, 980, 0.12, 'triangle', 0.07),
            optspent: () => { audioController.playTone(660, 0.04, 'square', 0.07); audioController.playTone(330, 0.05, 'square', 0.06, 0.04); audioController.playNoise(0.02, 0.025) },
            woptspent: () => { audioController.playTone(520, 0.04, 'triangle', 0.06); audioController.playTone(260, 0.05, 'triangle', 0.05, 0.04) },
            hit: () => audioController.playTone(300, 0.05, 'square', 0.08),
            boom: () => { audioController.playNoise(0.16, 0.14); audioController.playSweep(160, 50, 0.2, 'sawtooth', 0.1); shake = Math.max(shake, 3) },
            // #8854 the bomb speaks heavier than a boom: a long low collapse
            // under the crackle, and the frame rocks with it
            bomb: () => { audioController.playNoise(0.34, 0.17); audioController.playSweep(300, 46, 0.42, 'sawtooth', 0.13); audioController.playTone(82, 0.34, 'square', 0.09); shake = Math.max(shake, 8) },
            clank: () => audioController.playTone(160, 0.04, 'square', 0.07),
            corehit: () => { audioController.playTone(120, 0.09, 'sawtooth', 0.14); shake = Math.max(shake, 2) },
            bigboom: () => { audioController.playNoise(0.5, 0.2); audioController.playSweep(200, 30, 0.6, 'sawtooth', 0.16); shake = Math.max(shake, 7) },
            die: () => { audioController.playSweep(400, 50, 0.5, 'sawtooth', 0.18); shake = Math.max(shake, 6) },
            // the maw speaks: a dread horn warns the gape, a seal-clank ends it (#2818)
            mawopen: () => { const hot = gs.p1 && gs.p1.hot; audioController.playSweep(hot ? 116 : 58, hot ? 276 : 138, hot ? 0.3 : 0.55, 'sawtooth', 0.13); audioController.playTone(hot ? 184 : 92, hot ? 0.28 : 0.5, 'triangle', 0.08) },
            mawshut: () => { const hot = gs.p1 && gs.p1.hot; audioController.playSweep(hot ? 380 : 190, 52, hot ? 0.14 : 0.26, 'square', 0.12); audioController.playNoise(0.1, 0.09); shake = Math.max(shake, hot ? 3 : 2) },
            // #2901: the ignition — the dread's panic announces itself: rising
            // double wail + a slam, one octave of fear on top of the maw horns.
            hotspeed: () => { audioController.playSweep(140, 420, 0.5, 'sawtooth', 0.12); audioController.playTone(660, 0.12, 'square', 0.1); audioController.playTone(880, 0.12, 'square', 0.1, 0.14); audioController.playNoise(0.18, 0.09); audioController.playSweep(420, 116, 2.0, 'sawtooth', 0.06, null, 0.5); audioController.playTone(92, 2.0, 'triangle', 0.045, 0.55); shake = Math.max(shake, 4) },
            p1spasm: () => { audioController.playTone(70, 0.07, 'square', 0.07); audioController.playNoise(0.05, 0.04) },
            missile: () => { audioController.playTone(620, 0.06, 'square', 0.08); audioController.playTone(520, 0.06, 'square', 0.08, 0.09) },
            // #8957 the pilot's pair looses quieter than the hunter's own —
            // it rides EVERY main shot, so it is a zip under the stream, not
            // over it
            msl: () => { audioController.playNoise(0.04, 0.04); audioController.playSweep(500, 1000, 0.09, 'triangle', 0.045) },
            laser: () => audioController.playSweep(1400, 320, 0.18, 'sawtooth', 0.11),
            force: () => { const n = [523, 784, 1046, 1568]; n.forEach((f, i) => audioController.playTone(f, 0.08, 'triangle', 0.11, i * 0.06)) },
            podlaunch: () => audioController.playSweep(500, 1150, 0.14, 'square', 0.08),
            // #11410: the plate's answer — a duller, lower knock than the
            // launch's rise; the shell was refused and streams home
            podbounce: () => { audioController.playTone(180, 0.06, 'triangle', 0.1); audioController.playSweep(220, 120, 0.08, 'square', 0.06); audioController.playNoise(0.03, 0.04) },
            poddock: () => { audioController.playTone(240, 0.05, 'square', 0.09); audioController.playTone(360, 0.06, 'square', 0.09, 0.05) },
            // #2823: the plug speaks — pitch rotates per catch so a vulcan
            // stream eaten by the shell reads as a stream, not as nothing
            plug: () => { audioController.playTone(132 + (plugN++ % 5) * 26, 0.035, 'triangle', 0.08); audioController.playNoise(0.015, 0.03) },
            // #2823: strain — the refusal grinds; the sim cries every clamp
            // tick, throttle it into a chugging friction (8-tick gate)
            strain: () => { if (gs.tick - lastStrain >= 8) { lastStrain = gs.tick; audioController.playTone(88 + (gs.tick % 3) * 14, 0.045, 'square', 0.055); audioController.playNoise(0.02, 0.025) } },
            ram: () => { audioController.playNoise(0.08, 0.1); audioController.playTone(90, 0.07, 'sawtooth', 0.12); shake = Math.max(shake, 2) },
            podlost: () => audioController.playSweep(420, 90, 0.3, 'triangle', 0.1),
            // S3: the chain snaps on, the shield rings, deflected lead ticks off it
            bit: () => { audioController.playTone(700, 0.06, 'square', 0.09); audioController.playTone(1050, 0.08, 'square', 0.09, 0.06) },
            shield: () => { const n = [523, 659, 784, 1046, 1318]; n.forEach((f, i) => audioController.playTone(f, 0.1, 'triangle', 0.1, i * 0.05)) },
            // #8977 the wing's pair speaks from above: the latch rings a fourth
            // over the pilot's, and the full shield is the pilot's arpeggio from
            // its top four notes — seat two's own voice, never a copy
            wbit: () => { audioController.playTone(880, 0.05, 'square', 0.08); audioController.playTone(1320, 0.07, 'square', 0.08, 0.05) },
            wshield: () => { const n = [659, 784, 1046, 1318]; n.forEach((f, i) => audioController.playTone(f, 0.1, 'triangle', 0.09, i * 0.05)) },
            deflect: () => audioController.playTone(210, 0.03, 'square', 0.06),
            // #2831: a hunter popped by the orbit bursts as a cyan ring at the bit
            hunterring: () => { audioController.playSweep(980, 240, 0.14, 'square', 0.09); audioController.playNoise(0.05, 0.06) },
            // #7981 the ring speaks: arrival is a rising call; its orbs answer on
            // the staggered clock; a popped orb chirps; the armoured heart clanks
            // and the charge arms bite; the fall out-stays the pop like a heart.
            gondwarn: () => { audioController.playSweep(140, 420, 0.35, 'square', 0.09); audioController.playTone(210, 0.2, 'triangle', 0.07, 0.1) },
            gondfire: () => audioController.playSweep(560, 320, 0.05, 'square', 0.05),
            gondpop: () => { audioController.playNoise(0.06, 0.09); audioController.playSweep(760, 200, 0.09, 'square', 0.07) },
            gondclank: () => { audioController.playSweep(240, 90, 0.08, 'square', 0.1); audioController.playNoise(0.03, 0.04) },
            gondhit: () => { audioController.playSweep(330, 150, 0.12, 'sawtooth', 0.09) },
            gondkill: () => { audioController.playNoise(0.3, 0.15); audioController.playSweep(190, 42, 0.45, 'sawtooth', 0.12); shake = Math.max(shake, 3) },
            bitslost: () => audioController.playSweep(500, 120, 0.25, 'triangle', 0.09),
            // #8977 the stage calls are one family: each leg's call is a rise,
            // the alt roads drop it colder (leg3alt for leg3, leg2alt for leg2),
            // and leg 1 — the run's own opening — sits the family's lowest rung.
            // #11436 each call also seats its leg's bed: rtype opens, rtype2 the
            // fortress, rtype3 the bridgehead; loopin walks the bed back to rtype.
            leg1: () => { bed('rtype'); audioController.playTone(294, 0.12, 'square', 0.1); audioController.playTone(392, 0.14, 'square', 0.1, 0.1) },
            leg2: () => { bed('rtype2'); audioController.playTone(392, 0.12, 'square', 0.1); audioController.playTone(523, 0.14, 'square', 0.1, 0.1) },
            // #8977 the road's own leg 2: leg 2's climb dropped two semitones —
            // the violet road announces itself in the road's register
            leg2alt: () => { bed('rtype2'); audioController.playTone(349, 0.12, 'square', 0.1); audioController.playTone(466, 0.14, 'square', 0.1, 0.1) },
            p2arrive: () => { audioController.playSweep(70, 110, 0.7, 'sawtooth', 0.14); audioController.playTone(140, 0.6, 'triangle', 0.07) },
            p2open: () => audioController.playSweep(70, 150, 0.45, 'sawtooth', 0.11),
            // #2835: the salvo is the horn's punchline — three low reports in a
            // walking rhythm; the carrier's death is a hiss into a green chirp.
            p2salvo: () => { audioController.playTone(150, 0.05, 'square', 0.1); audioController.playTone(132, 0.05, 'square', 0.1, 0.06); audioController.playTone(114, 0.06, 'square', 0.1, 0.12); audioController.playNoise(0.05, 0.05) },
            bitfree: () => { audioController.playNoise(0.08, 0.07); const n = [700, 880, 1050, 1320]; n.forEach((f, i) => audioController.playTone(f, 0.05, 'triangle', 0.08, i * 0.04)) },
            p2shut: () => { audioController.playSweep(200, 60, 0.2, 'square', 0.1); audioController.playNoise(0.08, 0.08) },
            // #2911: the walking gate speaks. Arrival is a sub-bass grind you
            // feel before you place it; every footfall thuds the floor; its
            // gape horn is the dread's, grown fat; the ricochet fan answers
            // with three heavier reports; and the death out-stays the fortress.
            leg3: () => { bed('rtype3'); audioController.playTone(330, 0.12, 'square', 0.1); audioController.playTone(415, 0.12, 'square', 0.1, 0.1); audioController.playTone(523, 0.16, 'square', 0.1, 0.2) },
            // #8508 the road's own call: the same climb, minor and colder —
            // the taken road's bridgehead announces the wound's own.
            leg3alt: () => { bed('rtype3'); audioController.playTone(294, 0.12, 'square', 0.1); audioController.playTone(370, 0.12, 'square', 0.1, 0.1); audioController.playTone(440, 0.16, 'square', 0.1, 0.2) },
            // #7360 the loop's voice: a climb over the leg-3 call — the fleet
            // closes ranks and the run starts hotter.
            loopin: () => { bed('rtype'); audioController.playTone(262, 0.1, 'square', 0.1); audioController.playTone(392, 0.1, 'square', 0.1, 0.09); audioController.playTone(523, 0.1, 'square', 0.1, 0.18); audioController.playTone(659, 0.18, 'square', 0.1, 0.27) },
            // #11105 the loop strips the Force ("losing your force if you have
            // it"): a falling two-note under the loopin's climb — the shell's
            // own voice walking off. Seat two's is the same gesture, quieter.
            forcelost: () => { audioController.playTone(392, 0.09, 'square', 0.07); audioController.playTone(262, 0.13, 'square', 0.07, 0.09) },
            wingforcelost: () => { audioController.playTone(330, 0.09, 'square', 0.045); audioController.playTone(220, 0.13, 'square', 0.045, 0.09) },
            // #8977 the disc takes you: a bright latch, then the pull-down —
            // the road is taken in one heard moment; the banner names it at leg 2
            portalin: () => { audioController.playTone(1046, 0.05, 'square', 0.09); audioController.playTone(1318, 0.06, 'square', 0.08, 0.05); audioController.playSweep(880, 220, 0.24, 'triangle', 0.07, null, 0.08) },
            dobkarrive: () => { audioController.playSweep(46, 92, 1.2, 'sawtooth', 0.16); audioController.playTone(58, 1.0, 'triangle', 0.08) },
            dobkstep: () => { audioController.playTone(52, 0.06, 'square', 0.05); audioController.playNoise(0.04, 0.03); shake = Math.max(shake, 1) },
            dobkopen: () => audioController.playSweep(60, 130, 0.6, 'sawtooth', 0.12),
            dobkfire: () => { audioController.playTone(140, 0.06, 'square', 0.12); audioController.playTone(118, 0.06, 'square', 0.12, 0.07); audioController.playTone(96, 0.08, 'square', 0.12, 0.14); audioController.playNoise(0.07, 0.07); shake = Math.max(shake, 2) },
            dobkhurt: () => audioController.playTone(104, 0.05, 'sawtooth', 0.1),
            dobkshut: () => { audioController.playSweep(180, 54, 0.24, 'square', 0.1); audioController.playNoise(0.09, 0.08) },
            // Round 18 (#10225) the tenant's own voice: a wet hiss under a
            // falling grind — the head bares before the body runs out, so the
            // throat is heard before it is seen full
            dobksnake: () => { audioController.playNoise(0.12, 0.06); audioController.playSweep(220, 90, 0.2, 'sawtooth', 0.05) },
            // #10195 the tail's own voice: the cock is a rising grind, the
            // slash a fast fall, the impact a crack under a low tone — the
            // chain is heard before it is seen land
            dobkrear: () => { audioController.playSweep(64, 150, 0.5, 'sawtooth', 0.08); audioController.playTone(88, 0.3, 'triangle', 0.06, 0.12) },
            dobkcrack: () => { audioController.playSweep(420, 90, 0.2, 'square', 0.1); audioController.playNoise(0.06, 0.06) },
            dobkimpact: () => { audioController.playTone(70, 0.09, 'square', 0.14); audioController.playNoise(0.1, 0.1); shake = Math.max(shake, 3) },
            dobkdie: () => { audioController.playSweep(120, 24, 1.1, 'sawtooth', 0.18); shake = Math.max(shake, 8) },
            // #11116 the cave wall's own voice: the arrival is stone settling
            // (a deep sweep under a low tone), the lid a splitting seam, the
            // open eye a rising grind, the sortie a wet hiss under a fall —
            // the tenant's grammar in the cave's dialect. The hurt is the
            // rock's flinch; the die the longest fall; the timeout a bright
            // latch under the 1up's arpeggio — the cave pays what it owes.
            cystarrive: () => { audioController.playSweep(40, 84, 1.2, 'sawtooth', 0.16); audioController.playTone(52, 1.0, 'triangle', 0.08); shake = Math.max(shake, 2) },
            cystlid: () => { audioController.playSweep(90, 140, 0.18, 'square', 0.06); audioController.playNoise(0.05, 0.04) },
            cystopen: () => { audioController.playSweep(70, 160, 0.5, 'sawtooth', 0.1); audioController.playTone(132, 0.3, 'triangle', 0.05, 0.1) },
            cystsnake: () => { audioController.playNoise(0.12, 0.06); audioController.playSweep(200, 80, 0.22, 'sawtooth', 0.05) },
            cystsnakefire: () => { audioController.playTone(150, 0.05, 'square', 0.09); audioController.playTone(120, 0.05, 'square', 0.09, 0.06) },
            cysthurt: () => audioController.playTone(98, 0.05, 'sawtooth', 0.1),
            cystdie: () => { audioController.playSweep(110, 22, 1.2, 'sawtooth', 0.18); shake = Math.max(shake, 8) },
            cysttimeout: () => { audioController.playTone(784, 0.12, 'square', 0.09); audioController.playTone(1046, 0.18, 'square', 0.09, 0.12) },
            // #11116 the Warship — the machine's dialect where the cave spoke in
            // stone: the arrival a deep mechanical settle, the heating an amber
            // rising tick, the open a latch under a grind, the droplet a falling
            // blip, the jet a noise burst under a low roar, the gun a dry crack.
            // The hurt is steel's flinch; the die the longest fall; the timeout
            // a bright latch under the 1up's arpeggio — the machine pays what
            // it owes.
            warshiparrive: () => { audioController.playSweep(46, 28, 1.4, 'sawtooth', 0.16); audioController.playTone(58, 1.2, 'square', 0.07); shake = Math.max(shake, 3) },
            warshipspout: () => { audioController.playSweep(140, 280, 0.22, 'square', 0.06) },
            warshipopen: () => { audioController.playSweep(60, 130, 0.3, 'sawtooth', 0.1); audioController.playNoise(0.08, 0.05) },
            warshipdrop: () => audioController.playSweep(520, 180, 0.12, 'sine', 0.05),
            warshipengine: () => { audioController.playNoise(0.16, 0.07); audioController.playTone(88, 0.22, 'sawtooth', 0.06) },
            warshipgun: () => { audioController.playTone(190, 0.04, 'square', 0.08); audioController.playNoise(0.03, 0.05) },
            warshiphurt: () => audioController.playTone(120, 0.05, 'square', 0.09),
            warshipdie: () => { audioController.playSweep(120, 20, 1.3, 'sawtooth', 0.18); shake = Math.max(shake, 8) },
            warshiptimeout: () => { audioController.playTone(659, 0.12, 'square', 0.09); audioController.playTone(988, 0.18, 'square', 0.09, 0.12) },
            // #11116 the Compiler — the printer's brain, where the Warship was
            // garrison: the same machine dialect pitched sharper and higher. The
            // arrival a stack settling into place, the lid a dry ratchet, the
            // open a rising latch, the vent a lower breath of the same latch,
            // the gun a dry crack, the disc a falling blip. The core's opening
            // is the deepest tell on the board; its answer a slow pulse. The
            // seg a segment falling; the die the longest fall; the timeout a
            // bright latch under the 1up's arpeggio — the machine pays what it
            // owes.
            compilerarrive: () => { audioController.playSweep(52, 96, 1.1, 'sawtooth', 0.15); audioController.playTone(66, 0.9, 'square', 0.07); shake = Math.max(shake, 3) },
            compilerlid: () => { audioController.playNoise(0.06, 0.05); audioController.playTone(220, 0.05, 'square', 0.05) },
            compileropen: () => { audioController.playSweep(180, 320, 0.18, 'square', 0.06); audioController.playTone(440, 0.08, 'triangle', 0.04, 0.08) },
            compilervent: () => { audioController.playSweep(120, 220, 0.2, 'square', 0.05); audioController.playNoise(0.06, 0.04) },
            compilergun: () => { audioController.playTone(240, 0.04, 'square', 0.08); audioController.playNoise(0.02, 0.05) },
            compilerdisc: () => audioController.playSweep(600, 240, 0.1, 'sine', 0.05),
            compilercore: () => { audioController.playSweep(80, 200, 0.6, 'sawtooth', 0.12); audioController.playTone(160, 0.4, 'triangle', 0.06, 0.15); shake = Math.max(shake, 4) },
            compilercorefire: () => { audioController.playTone(90, 0.15, 'sawtooth', 0.09); audioController.playSweep(200, 90, 0.2, 'square', 0.05) },
            compilerhurt: () => audioController.playTone(150, 0.05, 'square', 0.09),
            compilerseg: () => { audioController.playSweep(160, 40, 0.5, 'sawtooth', 0.14); audioController.playNoise(0.1, 0.06); shake = Math.max(shake, 5) },
            compilerdie: () => { audioController.playSweep(140, 18, 1.4, 'sawtooth', 0.18); shake = Math.max(shake, 9) },
            compilertimeout: () => { audioController.playTone(880, 0.12, 'square', 0.09); audioController.playTone(1174, 0.18, 'square', 0.09, 0.12) },
            // #11116 stage 4 the heart's guard: its arrival is a wet, low mass
            // settling — a deep sweep under a low tone, the field going quiet
            // around it. The coil is the tell: a rising grind as the nucleus
            // flares. The burst is the answer: a bright snap under the orb
            // fans. The fire the dry spit of the drift rounds. The rage a fast
            // dissonant climb (the BEYOND precedent's shape, one register up —
            // this is the last boss of the run). The hurt the flesh's flinch;
            // the die the longest fall yet; the timeout a bright latch under the
            // 1up's arpeggio — the guard pays what it owes.
            bellmitearrive: () => { audioController.playSweep(28, 72, 1.4, 'sawtooth', 0.17); audioController.playTone(44, 1.1, 'triangle', 0.09); audioController.playNoise(0.4, 0.05); shake = Math.max(shake, 3) },
            bellmitecoil: () => { audioController.playSweep(70, 190, 0.42, 'sawtooth', 0.09); audioController.playNoise(0.08, 0.04) },
            bellmiteburst: () => { audioController.playSweep(520, 180, 0.12, 'square', 0.07); audioController.playNoise(0.04, 0.05) },
            bellmitefire: () => { audioController.playTone(170, 0.05, 'square', 0.07); audioController.playTone(120, 0.05, 'square', 0.06, 0.05) },
            bellmiterage: () => { audioController.playTone(988, 0.08, 'square', 0.1); audioController.playTone(932, 0.08, 'square', 0.1, 0.09); audioController.playTone(1046, 0.08, 'square', 0.1, 0.18); audioController.playTone(698, 0.16, 'sawtooth', 0.09, 0.27) },
            bellmitehurt: () => audioController.playTone(130, 0.06, 'square', 0.09),
            bellmitedie: () => { audioController.playSweep(150, 14, 1.6, 'sawtooth', 0.2); audioController.playNoise(0.7, 0.13); shake = Math.max(shake, 11) },
            bellmitetimeout: () => { audioController.playTone(932, 0.12, 'square', 0.09); audioController.playTone(1244, 0.18, 'square', 0.09, 0.12) },
            // #11116 stage 5 — the cubes: the arrival is a deep iron settling
            // (the wave's mass, not one mass waking). Each drop a low thunk as
            // the cube rides in; the dance a soft mechanical hum under it. The
            // turn is the rising grind (the coil's tell, the cube's own); the
            // hunt an angry latch. The hurt the plate's flinch; the die a boom
            // per cube; the clear the longest fall of the gate's verbs; the
            // timeout the bright latch under the 1up's arpeggio — the wave pays
            // what it owes.
            dopsarrive: () => { audioController.playSweep(24, 58, 1.5, 'sawtooth', 0.17); audioController.playTone(40, 1.2, 'triangle', 0.09); audioController.playNoise(0.45, 0.05); shake = Math.max(shake, 3) },
            dopsdrop: () => { audioController.playTone(96, 0.07, 'square', 0.07); audioController.playNoise(0.05, 0.03) },
            dopsdance: () => audioController.playTone(150, 0.09, 'triangle', 0.04),
            dopsturn: () => { audioController.playSweep(60, 170, 0.36, 'sawtooth', 0.09); audioController.playNoise(0.07, 0.04) },
            dopshint: () => { audioController.playTone(196, 0.09, 'square', 0.08); audioController.playTone(147, 0.09, 'square', 0.06, 0.08) },
            dopshot: () => audioController.playTone(120, 0.06, 'square', 0.09),
            dopsdie: () => { audioController.playSweep(180, 30, 0.5, 'sawtooth', 0.12); audioController.playNoise(0.25, 0.07); shake = Math.max(shake, 4) },
            dopsclear: () => { audioController.playSweep(150, 14, 1.4, 'sawtooth', 0.2); audioController.playNoise(0.6, 0.12); shake = Math.max(shake, 10) },
            dopstimeout: () => { audioController.playTone(932, 0.12, 'square', 0.09); audioController.playTone(1244, 0.18, 'square', 0.09, 0.12) },
            // #11116 stage 6 — the mass at the station: the arrival is a deeper
            // iron settling than the wave's (the mass is bigger, the road shorter
            // to its end). The flare is the shutter's rising grind; the open a
            // mechanical latch-and-hiss (the kill window's invitation); the hide
            // its dull thunk. The fire a descending three-round burst — the fan's
            // own shape. The chaff a light bright tick (scrap shredding); the
            // hurt the plate's flinch; the die the longest fall at the road's
            // end; the give-up a slow dark descent — surrender, not the timeout's
            // bright latch.
            broncoarrive: () => { audioController.playSweep(22, 54, 1.6, 'sawtooth', 0.17); audioController.playTone(36, 1.3, 'triangle', 0.09); audioController.playNoise(0.5, 0.06); shake = Math.max(shake, 4) },
            broncoflare: () => { audioController.playSweep(56, 180, 0.4, 'sawtooth', 0.1); audioController.playNoise(0.08, 0.05) },
            broncoopen: () => { audioController.playTone(88, 0.1, 'square', 0.1); audioController.playTone(132, 0.14, 'square', 0.08, 0.06); audioController.playNoise(0.12, 0.04) },
            broncohide: () => { audioController.playTone(64, 0.12, 'square', 0.09); audioController.playNoise(0.08, 0.04) },
            broncofire: () => { audioController.playTone(232, 0.06, 'square', 0.09); audioController.playTone(174, 0.06, 'square', 0.08, 0.05); audioController.playTone(116, 0.08, 'square', 0.07, 0.1) },
            bronchit: () => { audioController.playTone(420, 0.04, 'square', 0.07); audioController.playNoise(0.03, 0.03) },
            broncohit: () => audioController.playTone(110, 0.07, 'square', 0.09),
            broncodie: () => { audioController.playSweep(160, 26, 0.6, 'sawtooth', 0.13); audioController.playNoise(0.3, 0.08); shake = Math.max(shake, 5) },
            broncogiveup: () => { audioController.playSweep(300, 70, 0.5, 'triangle', 0.1); audioController.playTone(98, 0.3, 'triangle', 0.08, 0.2) },
            // #9199 the wound beyond the gate: its rise is slower and deeper
            // than the walker's arrival — a mass waking, not a machine walking
            // in. Its rage is a fast dissonant pulse over the enrage's shape.
            // Its death is the longest fall in the wound.
            beyondrise: () => { audioController.playSweep(30, 66, 1.7, 'sawtooth', 0.17); audioController.playTone(38, 1.5, 'triangle', 0.09, 0.15); audioController.playNoise(0.5, 0.05) },
            beyondrage: () => { audioController.playTone(932, 0.07, 'square', 0.1); audioController.playTone(880, 0.07, 'square', 0.1, 0.08); audioController.playTone(932, 0.07, 'square', 0.1, 0.16); audioController.playTone(622, 0.14, 'sawtooth', 0.09, 0.24) },
            beyonddie: () => { audioController.playSweep(140, 16, 1.5, 'sawtooth', 0.2); audioController.playNoise(0.6, 0.12); shake = Math.max(shake, 10) },
            // #9596 the road forks again: the wound's fall opens the second
            // road — a low ember sweep under a deep tone, the country beyond
            // the mass breathing open (original, synthesized).
            secondroad: () => { audioController.playSweep(52, 30, 1.4, 'sawtooth', 0.16); audioController.playTone(64, 1.2, 'triangle', 0.08, 0.18); audioController.playNoise(0.4, 0.04) },
            // #7372 item 4 — the finale's voice: a resolving cadence over the
            // stopped heart, a soft sweep as the convoy rides home, a high
            // chime as the card lands (original, synthesized — nothing borrowed).
            finale: () => { [262, 330, 392].forEach((f, i) => audioController.playTone(f, 0.5, 'triangle', 0.07, i * 0.16)); audioController.playTone(523, 0.9, 'triangle', 0.06, 0.55) },
            contgo: () => { [392, 523, 659].forEach((f, i) => audioController.playTone(f, 0.12, 'square', 0.1, i * 0.09)); audioController.playTone(784, 0.2, 'square', 0.09, 0.27) },
            finalehome: () => audioController.playSweep(180, 320, 0.8, 'triangle', 0.05),
            finaledone: () => { audioController.playTone(784, 0.3, 'triangle', 0.05); audioController.playTone(1046, 0.4, 'triangle', 0.04, 0.12) },
            coredown: () => { audioController.playNoise(0.3, 0.18); audioController.playSweep(240, 40, 0.4, 'sawtooth', 0.14); shake = Math.max(shake, 5) },
            enrage: () => { audioController.playTone(880, 0.09, 'square', 0.1); audioController.playTone(660, 0.09, 'square', 0.1, 0.1); audioController.playTone(880, 0.09, 'square', 0.1, 0.2) },
            // S4 seat two: the wing's death is a smaller report than your own;
            // relief is a chirp; a burned seat gets the long goodbye
            wingdie: () => { audioController.playSweep(330, 60, 0.38, 'sawtooth', 0.13); shake = Math.max(shake, 3) },
            wingin: () => { audioController.playTone(520, 0.05, 'triangle', 0.08); audioController.playTone(780, 0.07, 'triangle', 0.08, 0.05) },
            // #2980: a dark seat carried home — a rising three-note return,
            // warm for seat one, cool for seat two (the seats' own registers)
            p1back: () => { const n = [392, 523, 698]; n.forEach((f, i) => audioController.playTone(f, 0.08, 'triangle', 0.1, i * 0.09)) },
            wingback: () => { const n = [523, 659, 880]; n.forEach((f, i) => audioController.playTone(f, 0.08, 'triangle', 0.1, i * 0.09)) },
            winglost: () => { audioController.playSweep(300, 40, 0.7, 'triangle', 0.12); audioController.playNoise(0.2, 0.08) },
            // #8757: seat one's own burn-out speaks — the seat that taught the
            // first notes goes quiet with a longer, lower slide than the wing's
            // report (the seats' registers: seat one sits below seat two)
            seatdark: () => { audioController.playSweep(260, 30, 0.9, 'triangle', 0.12); audioController.playNoise(0.3, 0.07) },
            wforce: () => { const n = [440, 660, 880, 1320]; n.forEach((f, i) => audioController.playTone(f, 0.07, 'triangle', 0.09, i * 0.05)) },
            // #9855 the ladder's voices: a climb is a rising three-note chime —
            // the rung heard as an ascent; the wing's sits a fourth over the
            // pilot's (the seats' own registers, never a copy), and the bolt is
            // a short bright zip under the stream's own pitch
            fclimb: () => { const n = [660, 880, 1174]; n.forEach((f, i) => audioController.playTone(f, 0.07, 'triangle', 0.1, i * 0.055)); audioController.playNoise(0.03, 0.03) },
            wclimb: () => { const n = [880, 1174, 1568]; n.forEach((f, i) => audioController.playTone(f, 0.06, 'triangle', 0.08, i * 0.055)) },
            fshot: () => { audioController.playSweep(1400, 900, 0.06, 'square', 0.06); audioController.playNoise(0.02, 0.025) },
            wbitslost: () => audioController.playSweep(440, 110, 0.22, 'triangle', 0.08),
            warn: () => audioController.playTone(500, 0.05, 'square', 0.06),
            tsfire: () => audioController.playTone(340, 0.04, 'square', 0.06),
            // #8117 the crawler speaks from behind: arrival is a low skitter
            // under the field, its guns a heavier report than a turret's —
            // and WEAR is the shell swinging round, a zip with a clank under it
            crawlarrive: () => audioController.playSweep(180, 90, 0.2, 'sawtooth', 0.07),
            crawlfire: () => { audioController.playTone(300, 0.04, 'square', 0.06); audioController.playNoise(0.02, 0.03) },
            wear: () => { audioController.playSweep(240, 720, 0.1, 'square', 0.07); audioController.playTone(180, 0.05, 'triangle', 0.06, 0.08) },
            wwear: () => { audioController.playSweep(240, 720, 0.1, 'square', 0.07); audioController.playTone(180, 0.05, 'triangle', 0.06, 0.08) }, // #8148 the wing's shell swings round with the same voice
            // #2934 the duel speaks: its arrival is a hungry two-tone dive,
            // its gun is a sharper report than a turret's, and the crouch
            // before the pass rises like a held breath.
            duelarrive: () => { audioController.playSweep(720, 280, 0.34, 'sawtooth', 0.09); audioController.playTone(220, 0.12, 'square', 0.07, 0.2) },
            duelfire: () => { audioController.playTone(430, 0.04, 'square', 0.08); audioController.playNoise(0.02, 0.03) },
            // #2938 the duel grinds on armour: a short steel scrape, throttled
            // like the shell's strain so a lip-dwell rattles instead of screams
            duelgrind: () => { if (gs.tick - lastGrind >= 8) { lastGrind = gs.tick; audioController.playTone(120 + (gs.tick % 4) * 18, 0.05, 'square', 0.06); audioController.playNoise(0.03, 0.03) } },
            duelwind: () => { audioController.playSweep(170, 540, 0.38, 'square', 0.07); shake = Math.max(shake, 1) },
            // #2952 the dodge pays: a bright two-note chirp, pitched above the
            // warning it just survived — the near-miss announcement
            duelgraze: () => { audioController.playTone(660, 0.05, 'square', 0.08); audioController.playTone(990, 0.07, 'square', 0.08, 0.05) },
            // #2937 the carrier's answer: a bright spit from the bay — sharper
            // and higher than the duel's gun, because it is a dart, not a shot
            sting: () => { audioController.playSweep(980, 300, 0.16, 'sawtooth', 0.08); audioController.playNoise(0.02, 0.03) },
            '1up': () => { const n = [523, 659, 784, 1046]; n.forEach((f, i) => audioController.playTone(f, 0.09, 'square', 0.1, i * 0.09)) },
            clear: () => { const n = [392, 523, 659, 784, 659, 784, 1046]; n.forEach((f, i) => audioController.playTone(f, 0.12, 'square', 0.12, i * 0.12)) },
        }

        const bursts = (n, x, y, col) => {
            for (let i = 0; i < n; i++) {
                part.push({ x, y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, t: 10 + Math.floor(Math.random() * 12), c: col })
            }
        }

        // #2823: capture ceremony particles — they run INWARD to the nose,
        // the force gathering itself into the shell (math.random: juice only)
        const converge = (n, x, y, col) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + Math.random() * 0.6
                const r = 15 + Math.random() * 9
                part.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * 1.7, vy: -Math.sin(a) * 1.7, t: 9 + Math.floor(Math.random() * 4), c: col })
            }
        }

        const drain = () => {
            const sx = gs.camX
            for (const ev of gs.events) {
                if (sfx[ev]) sfx[ev]()
                if (ev === 'boom') bursts(10, (gs.lastHitX ?? gs.ship.x + 40) - sx, gs.lastHitY ?? gs.ship.y, 0)
                else if (ev === 'hit') bursts(3, (gs.lastHitX ?? gs.ship.x + 40) - sx, gs.lastHitY ?? gs.ship.y, 1)
                else if (ev === 'corehit') bursts(6, gs.lastHitX ? gs.lastHitX - sx : (gs.p1 ? gs.p1.x + 20 : 40), gs.lastHitY ?? 120, 2)
                else if (ev === 'deflect') bursts(4, (gs.lastHitX ?? gs.ship.x + 14) - sx, gs.lastHitY ?? gs.ship.y, 3)
                else if (ev === 'hunterring') { // #2831: the pop reads at the BIT — ring + white core
                    bursts(10, (gs.lastHitX ?? gs.ship.x + 14) - sx, gs.lastHitY ?? gs.ship.y, 3)
                    bursts(3, (gs.lastHitX ?? gs.ship.x + 14) - sx, gs.lastHitY ?? gs.ship.y, 2)
                    rings.push({ x: (gs.lastHitX ?? gs.ship.x + 14) - sx, y: gs.lastHitY ?? gs.ship.y, k: 12 })
                }
                else if (ev === 'coredown') bursts(24, (gs.lastHitX ?? 60) - sx, gs.lastHitY ?? 120, 0)
                else if (ev === 'bit') bursts(8, gs.ship.x - sx, gs.ship.y, 1)
                else if (ev === 'shield') bursts(14, gs.ship.x - sx, gs.ship.y, 1)
                else if (ev === 'bigboom') bursts(40, gs.p1 ? gs.p1.x + 30 - sx : gs.dobk ? gs.dobk.x + 60 - sx : gs.cyst ? gs.cyst.x + 40 - sx : 60, 120, 0) // #2911: the tank falls where it stands; #11116: the wall dies on its own face
                else if (ev === 'die') bursts(22, gs.ship.x - sx, gs.ship.y, 2)
                else if (ev === 'plug') { bursts(6, (gs.lastHitX ?? gs.ship.x + 14) - sx, gs.lastHitY ?? gs.ship.y, 3); bursts(2, (gs.lastHitX ?? gs.ship.x + 14) - sx, gs.lastHitY ?? gs.ship.y, 2) } // #2823: a plugged hunter POPS — cyan ring, white core
                else if (ev === 'ram') bursts(8, (gs.lastHitX ?? gs.ship.x + 14) - sx, gs.lastHitY ?? gs.ship.y, 0)
                else if (ev === 'bitfree') bursts(12, (gs.lastHitX ?? gs.ship.x + 40) - sx, gs.lastHitY ?? gs.ship.y, 1) // the cargo scatters green
                else if (ev === 'sting') bursts(6, (gs.lastHitX ?? gs.ship.x + 40) - sx, (gs.lastHitY ?? gs.ship.y) + 4, 3) // #2937: the bay spits cyan
                else if (ev === 'force') { // #2823: attach ceremony — flash + converging sparks at the nose
                    bursts(12, gs.ship.x + 14 - sx, gs.ship.y, 3)
                    converge(8, gs.ship.x + 14 - sx, gs.ship.y, 3)
                    attachFlash = 14
                }
                else if (ev === 'wear') bursts(8, (gs.pod ? gs.pod.x : gs.ship.x) - sx, gs.pod ? gs.pod.y : gs.ship.y, 3) // #8117: the flip sparks where the shell wears
                else if (ev === 'wwear') bursts(8, (gs.wing ? (gs.wing.pod ? gs.wing.pod.x : gs.wing.x) : gs.ship.x) - sx, gs.wing ? (gs.wing.pod ? gs.wing.pod.y : gs.wing.y) : gs.ship.y, 3) // #8148: the wing's flip sparks at ITS shell
                // seat two (S4): its wrecks and ceremonies read at ITS position
                else if (ev === 'wingdie') bursts(18, (gs.lastWreckX ?? gs.ship.x) - sx, gs.lastWreckY ?? gs.ship.y, 2)
                else if (ev === 'wingin') { const w = gs.wing; if (w) bursts(8, w.x - sx, w.y, 3) }
                else if (ev === 'p1back') bursts(10, gs.ship.x - sx, gs.ship.y, 3) // #2980 sparks at the returned nose
                else if (ev === 'wingback') { const w = gs.wing; if (w) bursts(10, w.x - sx, w.y, 3) }
                else if (ev === 'winglost') { const w = gs.wing; if (w) bursts(14, w.x - sx, w.y, 0) }
                else if (ev === 'seatdark') bursts(10, (gs.lastHitX ?? gs.ship.x + 40) - sx, gs.lastHitY ?? gs.ship.y, 2) // #8757: the dark seat's own wreck smokes where it fell
                else if (ev === 'wforce') { const w = gs.wing; if (w) { bursts(12, w.x + 14 - sx, w.y, 3); converge(8, w.x + 14 - sx, w.y, 3) } }
                // #9855 the ladder's climbs spark at the shell that climbed —
                // pilot at the nose, wing at its own pod — and the bolt leaves
                // a small muzzle spark where it was loosed
                else if (ev === 'fclimb') { bursts(8, (gs.pod ? gs.pod.x : gs.ship.x + 14) - sx, gs.pod ? gs.pod.y : gs.ship.y, 3); bursts(3, (gs.pod ? gs.pod.x : gs.ship.x + 14) - sx, gs.pod ? gs.pod.y : gs.ship.y, 2) }
                else if (ev === 'wclimb') { const w = gs.wing; if (w) { bursts(8, (w.pod ? w.pod.x : w.x + 14) - sx, w.pod ? w.pod.y : w.y, 3); bursts(3, (w.pod ? w.pod.x : w.x + 14) - sx, w.pod ? w.pod.y : w.y, 2) } }
                else if (ev === 'fshot') bursts(3, (gs.pod ? gs.pod.x + 8 : gs.ship.x + 22) - sx, gs.pod ? gs.pod.y : gs.ship.y, 3)
                // #11436: the wall-rebound now SEES its refusal. The shell met a
                // plate and was clamped — the sim recorded the clamp point in
                // gs.lastBounce; the draw layer spends it for a struck-metal knock
                // (white hot sparks + cyan shell-energy, scaled to impact speed)
                // and a brief hot-core flash. Juice stays here: zero gs fields,
                // stateHash untouched — every seed pin and twin law stands.
                else if (ev === 'podbounce') {
                    const b = gs.lastBounce
                    if (b) {
                        const bx = b.x - sx, by = b.y
                        const hot = Math.min(1, b.sp / 3.6) // launch 3.6 = full heat; bounce 2.8 ≈ 0.78
                        bursts(3 + Math.round(hot * 4), bx, by, 2) // white struck-metal
                        bursts(2 + Math.round(hot * 2), bx, by, 3) // cyan shell-energy
                        rings.push({ x: bx, y: by, k: 7 }) // the plate's quick push-back ripple
                        bounceFlash = 5
                        bouncePt = { x: b.x, y: b.y } // world coords — the flash rides the plate as the camera scrolls
                    }
                }
                else if (ev === 'wbit') { const w = gs.wing; if (w) bursts(8, w.x - sx, w.y, 1) }
                else if (ev === 'wshield') { const w = gs.wing; if (w) bursts(14, w.x - sx, w.y, 1) }
                // #2919: the summon sparks gold at the hull; each mount dings
                // with a small burst where its orb lands (wing reads at ITS side)
                else if (ev === 'ocap') { bursts(12, gs.ship.x + 8 - sx, gs.ship.y, 2); converge(8, gs.ship.x - sx, gs.ship.y, 2) }
                // #2925 the throw sparks gold off both mounts; each spend pops
                // its orb's last ember where it died (wing reads at lastHit too)
                else if (ev === 'optlaunch') { bursts(8, gs.ship.x - 14 - sx, gs.ship.y, 2); converge(6, gs.ship.x - sx, gs.ship.y, 2) }
                else if (ev === 'woptlaunch') { const w = gs.wing; if (w) bursts(6, w.x - 14 - sx, w.y, 2) }
                else if (ev === 'optspent') bursts(7, (gs.lastHitX ?? gs.ship.x) - sx, gs.lastHitY ?? gs.ship.y, 2)
                else if (ev === 'woptspent') bursts(5, (gs.lastHitX ?? gs.ship.x) - sx, gs.lastHitY ?? gs.ship.y, 2)
                else if (ev === 'hcap') converge(10, gs.ship.x - sx, gs.ship.y, 2) // the firepower folds inward
                else if (ev === 'optdock') bursts(6, gs.ship.x - 14 - sx, gs.ship.y + (gs.ship.opts && gs.ship.opts.some((o) => o.docked && o.py < gs.ship.y) ? -11 : 11), 2)
                else if (ev === 'wocap' || ev === 'woptdock') { const w = gs.wing; if (w) bursts(8, w.x - sx, w.y, 2) }
            }
            gs.events.length = 0
        }

        const startPlay = () => {
            gs = makeGame(freshSeed())
            gs.hi = hiscore
            enableCoop(gs) // S4: the wingman is live from the first frame
            gs.events.push('leg1') // #8977 the first stage start speaks too — the cabinet announces it
            part.length = 0
            rings.length = 0
            bounceFlash = 0 // #11436 the rebound knock dies with the run
            bouncePt = null
            demoHold = 0
            keys2.l = keys2.r = keys2.u = keys2.d = keys2.f = false
            podQ2 = false
            launchQ = false // #2925 press-latches die with the run
            launchQ2 = false
            wearQ = false // #8117 the flip is a press too
            wearQ2 = false // #8148 seat two's flip dies with the run too
            bombQ = false // #8854 the bomb is a press too
            setMode('play')
            screen = 'play'
            bedLive.current = true // #11436 the beds are live for a real run only
            startBed() // #7730 the fight has its bed from the first tick
        }

        const endTo = (what) => {
            screen = what
            setMode(what)
            // #7730 the bed belongs to the run, not the screen it ends on:
            // taking the continue window (#7717) rides back into the fight's
            // bed; the window, the over card and the curtain each fall silent.
            if (what === 'play') { bedLive.current = true; startBed() }
            else { bedLive.current = false; stopBed() }
            if (what === 'over') {
                overAt = performance.now()
                if (gs.score > hiscore) { hiscore = gs.score; localStorage.setItem(HS_KEY, String(hiscore)) }
            }
            // #7717 the cabinet asks before it ends: the window opens with a
            // rising wail and the clock starts; the score is still in play.
            if (what === 'continue') {
                contT = CONTINUE_MS
                contSec = -1
                audioController.playSweep(140, 560, 0.6, 'square', 0.1)
            }
            // #7372 item 4 — the curtain ends the run: the score is final here too
            if (what === 'ending' && gs.score > hiscore) { hiscore = gs.score; localStorage.setItem(HS_KEY, String(hiscore)) }
        }

        // #7717 taking the window: the leg re-opens whole (sim law), the drain
        // sounds it, and the run rides again from the head of the leg.
        const takeContinue = () => {
            continueRun(gs)
            endTo('play') // #11436 the bed re-lights first, so the leg event below re-seats its bed
            drain()
        }

        const stepSim = (pad, pad2 = null) => {
            step(gs, pad, pad2)
            drain()
            // charge tell: a rising whine as any charging arm drinks (#2818, #7372 —
            // the vulcan charges too now)
            const ch = gs.ship.charge
            if (ch > 0 && ch % 9 === 0) audioController.playTone(180 + ch * 9, 0.05, 'triangle', 0.045)
            if (gs.mode === 'gameover' && screen === 'play') endTo('continue') // #7717 the cabinet asks first
            if (gs.mode === 'ending' && screen === 'play') endTo('ending') // #7372 item 4 — the curtain takes the frame
        }

        const simPad = () => {
            const p = { left: keys.l, right: keys.r, up: keys.u, down: keys.d, a: keys.f, b: podQ, l: launchQ, wear: wearQ, bomb: bombQ }
            podQ = false
            launchQ = false // #2925 the throw is a press too — drain the latch
            wearQ = false // #8117 the flip drains the same way
            bombQ = false // #8854 the bomb drains the same way
            return p
        }

        // seat two (S4): its keys reach the sim every tick; the human flag is
        // what hands the CPU wingman the yoke (any seat-two press takes the seat)
        const simPad2 = () => {
            const p = { left: keys2.l, right: keys2.r, up: keys2.u, down: keys2.d, a: keys2.f, b: podQ2, l: launchQ2, wear: wearQ2 } // #8148 the wear verb joins seat two's stick
            podQ2 = false
            launchQ2 = false
            wearQ2 = false // #8148 the flip drains the same way
            return p
        }
        const takeSeat2 = () => { if (gs.wing && !gs.wing.out) gs.wing.human = true }

        const paint = () => {
            shake = Math.max(0, shake - 0.45)
            const sxo = shake > 0 ? Math.round((Math.random() - 0.5) * shake) : 0
            const syo = shake > 0 ? Math.round((Math.random() - 0.5) * shake) : 0
            drawBackground(ctx, gs.camX, gs.tick, gs.leg, gs.loop, gs.routeSky)
            ctx.save()
            ctx.translate(sxo, syo)
            // Scout round 40 (#11993): the banner rides UNDER the field now. It
            // used to be the last layer over the frame, so a WARNING or loop
            // voice painted straight through live sprites — a FORCE capsule
            // drifting the centre band vanished behind the letters for the
            // whole banner, the one moment a player must read the field. Under
            // the sprites the message stays legible against the dark sky and
            // loot and threats are never eaten; the hull passing over a few
            // glyphs for a beat is the cheaper sin.
            if (screen !== 'attract') drawBanner(ctx, gs)
            if (gs.p1) drawP1(ctx, gs.p1, gs.camX, gs.tick)
            if (gs.p2) drawP2(ctx, gs.p2, gs.camX, gs.tick)
            if (gs.dobk) drawDobk(ctx, gs.dobk, gs.camX, gs.tick, gs.route) // #2911, #8508: the road's gate wears the wound's carapace
            if (gs.cyst) drawCyst(ctx, gs.cyst, gs.camX, gs.tick) // #11116: the cave wall — the taken road's leg-2 gate
            if (gs.warship) drawWarship(ctx, gs.warship, gs.camX, gs.tick, gs.fireMul) // #11116: the loop's gate — the fortress on both roads
            if (gs.compiler) drawCompiler(ctx, gs.compiler, gs.camX, gs.tick, gs.fireMul) // #11116: the hidden road's escalator — the stack on leg 3 past loop 0
            if (gs.bellmite) drawBellmite(ctx, gs.bellmite, gs.camX, gs.tick) // #11116 stage 4: the heart's guard — the erratic mass on the finale approach
            if (gs.dops) drawDops(ctx, gs.dops, gs.camX, gs.tick) // #11116 stage 5: the loop's leg-1 gate — the hulking cubes on their authored columns
            if (gs.bronco) drawBronco(ctx, gs.bronco, gs.camX, gs.tick) // #11116 stage 6: the road's clear — the mass at the station, the chutes' rain, the boxes' heavy fall
            for (const e of gs.enemies) {
                if (e.kind === 'hullseg') drawSeg(ctx, e, gs.camX)
            }
            if (gs.portal) drawPortal(ctx, gs.portal, gs.camX, gs.tick) // #8493 the disc at the gate
            for (const e of gs.enemies) {
                if (e.kind === 'larva') drawLarva(ctx, e, gs.camX)
                else if (e.kind === 'turret') drawTurret(ctx, e, gs.camX)
                else if (e.kind === 'pod') drawPod(ctx, e, gs.camX)
                else if (e.kind === 'bitpod') drawBitPod(ctx, e, gs.camX)
                else if (e.kind === 'duelist') drawDuelist(ctx, e, gs.camX) // #2934
                else if (e.kind === 'sting') drawSting(ctx, e, gs.camX) // #2937
                else if (e.kind === 'crawler') drawCrawler(ctx, e, gs.camX) // #8117 the mob from behind
                else if (e.kind === 'gond') drawGond(ctx, e, gs.camX) // #7981 the ring
            }
            for (const c of gs.caps) drawCap(ctx, c, gs.camX)
            for (const b of gs.bullets) drawBullet(ctx, b, gs.camX)
            for (const m of gs.missiles) drawMissile(ctx, m, gs.camX)
            for (const q of gs.shots) {
                if (q.kind === 'v' && q.charged) drawCharged(ctx, q, gs.camX) // #7372 the charged vulcan round
                else if (q.kind === 'v') drawBullet(ctx, { x: q.x + 8, y: q.y }, gs.camX)
                else if (q.kind === 'l') drawLance(ctx, q, gs.camX)
                else if (q.kind === 'm') drawMsl(ctx, q, gs.camX) // #8957 the pilot's pair
                else if (q.kind === 'f') drawCrystalBolt(ctx, q, gs.camX) // #9855 the ladder's bolt
                else drawWave(ctx, q, gs.camX)
            }
            drawShip(ctx, gs.ship, gs.camX)
            if (gs.pod) {
                drawPodTether(ctx, gs.pod, gs.ship, gs.camX, gs.tick) // #2823: the pair reads as one
                drawSeedPod(ctx, gs.pod, gs.camX, !gs.ship.dead)
                if (attachFlash > 0) { // capture ceremony flash at the nose
                    drawForceMerge(ctx, Math.round(gs.ship.x - gs.camX + POD.noseX), Math.round(gs.ship.y), attachFlash)
                    attachFlash -= 1
                }
            }
            // #11436: the rebound's struck-plate flash — a hot white core + cyan
            // ring blooming outward from the clamp point and fading over 5 frames
            // (juice only; bouncePt is world coords so it rides the plate)
            if (bounceFlash > 0 && bouncePt) {
                const a = bounceFlash / 5
                const fx = Math.round(bouncePt.x - gs.camX), fy = Math.round(bouncePt.y)
                const r = Math.round(3 + (1 - a) * 9) // blooms 3 → 12 as it fades
                ctx.strokeStyle = `rgba(138,224,255,${(a * 0.85).toFixed(2)})`
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(fx + 0.5, fy + 0.5, r, 0, Math.PI * 2); ctx.stroke()
                if (bounceFlash > 2) { ctx.fillStyle = '#eaffff'; ctx.fillRect(fx - 2, fy - 2, 5, 5) }
                if (bounceFlash > 3) { ctx.fillStyle = 'rgba(234,255,255,0.5)'; ctx.fillRect(fx - 5, fy - 1, 11, 2); ctx.fillRect(fx - 1, fy - 5, 2, 11) }
                bounceFlash -= 1
                if (bounceFlash <= 0) bouncePt = null
            }
            for (const bt of gs.bits) drawBit(ctx, bt, gs.camX, shieldOn(gs), gs.tick)
            for (const o of (gs.ship.opts || [])) drawOption(ctx, o, gs.camX) // #2919 shield-guns
            // seat two (S4): shell, chain and hull of the wing (drawn under seat one)
            if (gs.wing) {
                if (gs.wing.pod) {
                    drawPodTether(ctx, gs.wing.pod, gs.wing, gs.camX, gs.tick)
                    drawSeedPod(ctx, gs.wing.pod, gs.camX, !gs.wing.dead)
                }
                for (const bt of gs.wing.bits) drawBit(ctx, bt, gs.camX, shieldOnAt(gs.wing), gs.tick)
                for (const o of (gs.wing.opts || [])) drawOption(ctx, o, gs.camX) // #2919 per-hull orbs
                drawShipWing(ctx, gs.wing, gs.camX)
            }
            for (const bl of gs.blasts) drawBlast(ctx, bl, gs.camX) // #8854 the cabinet's second button — the ring rides over the field
            // particles (juice layer — Math.random law: never reaches state)
            for (let i = part.length - 1; i >= 0; i--) {
                const p = part[i]
                p.x += p.vx; p.y += p.vy; p.t -= 1
                if (p.t <= 0) { part.splice(i, 1); continue }
                ctx.fillStyle = p.c === 0 ? (p.t % 4 < 2 ? '#ffd23c' : '#ff6a2a') : p.c === 1 ? '#9ac93c' : p.c === 3 ? '#8ae0ff' : '#d9dde2'
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            // #2831: hunter-kills on the orbit bloom as a ring at the bit's position
            for (let i = rings.length - 1; i >= 0; i--) {
                const g = rings[i]
                g.k -= 1
                if (g.k <= 0) { rings.splice(i, 1); continue }
                ctx.strokeStyle = `rgba(138,224,255,${(g.k / 12 * 0.8).toFixed(2)})`
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.arc(Math.round(g.x) + 0.5, Math.round(g.y) + 0.5, 12 - g.k + 3, 0, Math.PI * 2)
                ctx.stroke()
            }
            // #12329 scout round 42: the over-pass — while a gate banner is up,
            // its message is redrawn clipped to the announcing mass's own rect
            // (the under-field law of #11993 holds everywhere else). Inside the
            // shake translate, after the last sprite, so the redraw rides the
            // same frame as the mass it names.
            if (screen !== 'attract') bannerGroundOver(ctx, gs)
            ctx.restore()
            // the attract card owns the frame: one message at a time, no live
            // HUD zeros/hints under the brand (docs/ART.md — the attract shows
            // the game off). Play and game-over keep the full HUD; the ending's
            // card owns the frame too (#7372 item 4).
            if (screen === 'play' || screen === 'over') drawHud(ctx, gs)
            // #4060 the card floors the demo before the attract text lands on it
            if (screen === 'attract') { drawAttractPanel(ctx); drawAttract(ctx, Math.floor(gs.tick / 170), gs.tick) }
            if (screen === 'continue') drawContinue(ctx, Math.floor(contT / 1000), gs.tick) // #7717
            if (screen === 'over') {
                ctx.fillStyle = 'rgba(4,4,15,0.72)'
                ctx.fillRect(0, 82, W, 62)
                drawText(ctx, 'GAME OVER', (W - textWidth('GAME OVER', 2)) / 2, 94, '#e03030', 2)
                drawText(ctx, `SCORE ${gs.score}`, (W - textWidth(`SCORE ${gs.score}`)) / 2, 118, '#f0f0f0')
                if (performance.now() - overAt > 900 && (gs.tick >> 4) % 2 === 0) {
                    drawText(ctx, 'PUSH ANY KEY', (W - textWidth('PUSH ANY KEY')) / 2, 134, '#ffd23c')
                }
            }
            if (screen === 'ending') drawEnding(ctx, gs) // #7372 item 4 — dawn, ride home, card
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) acc = 0
                else {
                    acc += ft
                    while (acc >= SIM_MS) {
                        if (screen === 'play') {
                            stepSim(simPad(), simPad2())
                        } else if (screen === 'attract') {
                            if (demoHold > 0) { demoHold -= 1; if (demoHold === 0) { gs = makeGame((gs.seed + 7) >>> 0); enableCoop(gs) } }
                            else {
                                // #9810 scout round 10 — the demo dives through the gate
                                // (demoPad) and keeps stepping through the STAGE CLEAR
                                // banner and the curtain: the loops and the finale are
                                // part of the game too. It re-seeds on a wreck, or once
                                // the curtain's ride home has run its full hold.
                                stepSim(gs.mode === 'ending' ? {} : demoPad(gs))
                                if (gs.mode === 'gameover') demoHold = 130
                                else if (gs.mode === 'ending' && gs.finale && gs.finale.t >= FINALE.total + FINALE.hold) demoHold = 130
                            }
                        } else if (screen === 'over') {
                            gs.tick += 1
                        } else if (screen === 'continue') {
                            // #7717 the field stands frozen while the cabinet
                            // waits; a tick sounds on every whole second lost.
                            contT -= SIM_MS
                            const sec = Math.ceil(contT / 1000)
                            if (sec !== contSec) {
                                contSec = sec
                                if (sec > 0) audioController.playTone(880, 0.04, 'square', 0.05)
                            }
                            if (contT <= 0) endTo('over')
                            gs.tick += 1
                        } else if (screen === 'ending') {
                            // #7372 item 4 — the sim keeps the curtain's clock;
                            // after the card's hold the cabinet returns to attract.
                            stepSim({})
                            if (gs.finale && gs.finale.t >= FINALE.total + FINALE.hold) endTo('attract')
                        }
                        acc -= SIM_MS
                    }
                }
            }
            paint()
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); audioController.setMusicLevel(pausedRef.current ? 0.15 : 1); return } // #3047: the bed steps back while the ops card reads
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            if (screen === 'attract') { startPlay(); return }
            if (screen === 'continue') { takeContinue(); return } // #7717 the cabinet takes any key
            if (screen === 'over') { if (performance.now() - overAt > 900) endTo('attract'); return }
            // #7372 item 4 — a key at the curtain returns to attract, but only
            // after the opening hold: mashing at the kill cannot eat the ending.
            if (screen === 'ending') { if (gs.finale && gs.finale.t >= FINALE.clear) endTo('attract'); return }
            if (pausedRef.current) return
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'KeyZ') keys.f = true
            if ((e.code === 'KeyB' || e.code === 'KeyC') && !e.repeat) podQ = true
            // #2925 Options-launch: N/M throw the shield-guns (beside the POD cluster)
            if ((e.code === 'KeyN' || e.code === 'KeyM') && !e.repeat) launchQ = true
            // #8117 WEAR: T turns the Force around — nose to tail, tail to nose
            if (e.code === 'KeyT' && !e.repeat) wearQ = true
            // #8854 BOMB: Y spends one from the purse — the cabinet's second button
            if (e.code === 'KeyY' && !e.repeat) bombQ = true
            // seat two (S4): any press at the seat takes it (drop-in); V relieves
            if (e.code === 'KeyW') { keys2.u = true; takeSeat2() }
            if (e.code === 'KeyA') { keys2.l = true; takeSeat2() }
            if (e.code === 'KeyS') { keys2.d = true; takeSeat2() }
            if (e.code === 'KeyD') { keys2.r = true; takeSeat2() }
            if (e.code === 'KeyF') { keys2.f = true; takeSeat2() }
            if (e.code === 'KeyG' && !e.repeat) { podQ2 = true; takeSeat2() }
            if (e.code === 'KeyH' && !e.repeat) { launchQ2 = true; takeSeat2() } // #2925 its throw
            if (e.code === 'KeyR' && !e.repeat) { wearQ2 = true; takeSeat2() } // #8148 seat two's WEAR — its own shell turns around
            if (e.code === 'KeyV' && !e.repeat && gs.wing) gs.wing.human = false
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
            if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'KeyZ') keys.f = false
            if (e.code === 'KeyW') keys2.u = false
            if (e.code === 'KeyA') keys2.l = false
            if (e.code === 'KeyS') keys2.d = false
            if (e.code === 'KeyD') keys2.r = false
            if (e.code === 'KeyF') keys2.f = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = keys.f = false; keys2.l = keys2.r = keys2.u = keys2.d = keys2.f = false }
        const onPointer = () => {
            if (screen === 'attract') { startPlay(); return }
            if (screen === 'continue') { takeContinue(); return } // #7717 — and any tap
            if (screen === 'over') { if (performance.now() - overAt > 900) endTo('attract') }
            if (screen === 'ending') { if (gs.finale && gs.finale.t >= FINALE.clear) endTo('attract') } // #7372 item 4
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #9139 — on touch the pad owns the bottom band and the wrapper
            // reserves it (paddingBottom: var(--vcpad-h), published by
            // VirtualControls #8920; unset on desktop, so 0px and the fit is
            // byte-identical). Scale against the CONTENT box so the
            // letterboxed field never sits under the thumb row: the gear row
            // and the #9087 charge gauge ride the field's bottom edge, and
            // that is exactly where the WEAR disc used to land.
            const pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0
            const touch = window.matchMedia('(pointer: coarse)').matches
            // #9238 (scout round 6) — the landscape phone's pad is
            // side-mounted (#3986): the d-pad docks left, the action dock
            // right, and the middle column under the field is dead black.
            // Reserving the band's full height there strands the cabinet at
            // 1:1 (measured 844x390: field 320x224, 38% of the width — smaller
            // in play than the 557x390 the pad-less attract shows). The
            // cabinet's real free glass is right of the d-pad and above the
            // action row (the row carries third/fourth/fifth actions beside
            // the actzone, #2324 — its top edge, not the actzone's left, is
            // the dock's edge). Fit against that box when it clears the
            // cabinet.
            let availW = r.width
            let availH = r.height - pad
            let sideCol = false
            let freeTop = 0
            if (touch && r.width > r.height) {
                // the whole action row, not just the actzone: third/fourth/
                // fifth actions ride BESIDE it (#2324), so the row's left
                // edge is the right dock's real edge.
                const dl = document.querySelector('[data-vc="dpad"]')
                const az = document.querySelector('[data-vc="actzone"]')
                const dr = dl && dl.getBoundingClientRect()
                const row = az && az.parentElement && az.parentElement.getBoundingClientRect()
                if (dr && row && row.top > H) {
                    availW = r.width - (dr.right + 8)
                    availH = row.top - 4
                    if (availW > W && availH > H) { sideCol = true; freeTop = row.top }
                }
            }
            const fit = Math.min(availW / W, availH / H)
            // RETRO integer scale on the fine-pointer glass (docs/ART.md: the
            // original machine's pixels, 5 s recognition): a fractional fit
            // (3.214x at 1280x720) resamples every edge unevenly and the whole
            // cabinet shimmers. Floor to whole pixels — the flex wrapper
            // letterboxes evenly around it.
            //
            // #9183 (scout round 5) — the phone glass gets its pixels. On a
            // coarse-pointer viewport the integer floor strands the cabinet:
            // a 390 px-wide phone floors 1.22 to 1 (a 320 px field, 82% of the
            // width, ~300 CSS px of dead black between field and thumb row in
            // portrait) and an 844 px landscape floors 1.74 to 1 (the same box
            // inside ~260 px of margin a side) — the smallest, farthest field
            // in the house on the surface Jon's rules put first. The recorded
            // integer reason is a desktop-coefficient argument, not a phone
            // one (fit <= 2.6x here), and this canvas already renders
            // `pixelated`. Touch viewports therefore take the fractional fit
            // when it is >= 1 — never below cabinet size, which keeps #9139's
            // overflow pin the answer on a pad-band landscape — and desktop
            // keeps the whole-pixel floor byte-identical.
            const sc = touch && fit >= 1 ? fit : Math.max(1, Math.floor(fit))
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
            // #9139 — when the reserved band leaves less than the field's own
            // height (a 390px-tall phone gives the full pad 188 of them), flex
            // centering splits the overflow and clips the score row at the top.
            // Pin the field to the TOP of the band instead: the score stays whole
            // and the field's bottom strip rides the letterbox gap beside the
            // d-pad, above the face row (measured: face tops 292 vs field bottom
            // 224 at 844x390) — the gauge reads with the pad up.
            //
            // #9183 — the other half of the band law on touch: when the band
            // leaves SLACK (portrait, where the width binds), centering strands
            // the field above the thumb row; pin its bottom to the band so the
            // gear row and the #9087 gauge ride beside the d-pad and the dead
            // band dies. Fine pointers keep the even letterbox.
            const over = H * sc - availH
            if (sideCol) {
                // side-mounted: center the cabinet in the free glass —
                // right of the d-pad, above the action row — no chip lives
                // there, so the band's top edge is not a ceiling (the
                // portrait pin law stands).
                canvas.style.transform = ''
                const cr = canvas.getBoundingClientRect()
                const dl = document.querySelector('[data-vc="dpad"]')
                const colL = dl ? dl.getBoundingClientRect().right + 8 : 0
                const dx = colL + (availW - W * sc) / 2 - cr.left
                const dy = (freeTop - H * sc) / 2 - cr.top
                canvas.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`
            } else if (over > 0) {
                canvas.style.transform = `translateY(${Math.round(over / 2)}px)`
            } else if (touch) {
                // measured, not derived: the centered rect is the truth (the
                // flex baseline is not the content box the fit computed
                // against — a derived slack overshot onto the pad band once
                // already). Clear, read, and drop the field's bottom exactly
                // onto the band's top edge so the gear row rides the thumbs.
                canvas.style.transform = ''
                const cr = canvas.getBoundingClientRect()
                const dy = r.bottom - pad - cr.bottom
                canvas.style.transform = dy > 0 ? `translateY(${Math.round(dy)}px)` : ''
            } else {
                canvas.style.transform = ''
            }
        }
        window.addEventListener('resize', resize)
        resize()
        // #9139 — --vcpad-h lands an rAF after the pad mounts and moves with
        // every rotation; the wrapper's content box travels with it, and the
        // ResizeObserver sees exactly that change (window resize alone can
        // miss the pad's late publish).
        const ro = new ResizeObserver(resize)
        ro.observe(wrap)
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__rTest = {
                probe: () => ({
                    screen, tick: gs.tick, x: Math.round(gs.ship.x), y: Math.round(gs.ship.y),
                    camX: Math.round(gs.camX), lives: gs.lives, score: gs.score,
                    weapon: gs.ship.weapon, charge: gs.ship.charge, inv: gs.ship.inv,
                    spd: gs.ship.spd || 0, // #2915 Speed Up level
                    loop: gs.loop, scroll: Math.round(gs.scroll * 1000) / 1000, hpMul: Math.round(gs.hpMul * 100) / 100, // #7360 the ramp's sim truth
                    fireMul: Math.round(gs.fireMul * 1000) / 1000, // #11105 the loop's fire multiplier — the mob gaps' sim truth
                    mode: gs.mode, cleared: gs.cleared ? 1 : 0,
                    fin: gs.finale ? gs.finale.t : -1, // #7372 item 4: the curtain's clock (-1: no finale)
                    enemies: gs.enemies.length, bullets: gs.bullets.length,
                    whip: gs.dobk ? (gs.dobk.whip || '') : '', whipT: gs.dobk ? gs.dobk.whipT : -1, // #10195 the tail's clock — QA legs and shots catch the pose mid-phase
                    // Round 18 (#10225): the tenant's stretch and its head's
                    // screen x (-1: no tank / sealed throat / head not out)
                    snakeExt: gs.dobk ? Math.round((gs.dobk.snakeExt || 0) * 100) / 100 : -1,
                    snakeHeadX: (() => { if (!gs.dobk) return -1; const p = snakeParts(gs.dobk); return p.length ? Math.round(p[0].x - gs.camX) : -1 })(),
                    dkx: gs.dobk ? Math.round(gs.dobk.x - gs.camX) : -1, dkHp: gs.dobk ? gs.dobk.hp : -1, dkDying: gs.dobk ? gs.dobk.dyingT : -9, dkBeyond: gs.dobk && gs.dobk.beyond ? 1 : 0, // #10195 the tank's own truth
                    // #11116 the cave wall's own truth — QA legs and shots catch the phase mid-cycle
                    cx: gs.cyst ? Math.round(gs.cyst.x - gs.camX) : -1, cHp: gs.cyst ? gs.cyst.hp : -1, cT: gs.cyst ? gs.cyst.t : -1,
                    cLid: gs.cyst ? gs.cyst.lid : '-', cSortie: gs.cyst ? gs.cyst.sortie : -1, cDying: gs.cyst ? gs.cyst.dyingT : -9,
                    cSnake: gs.cyst ? gs.cyst.snake.state : '-',
                    cSnakeX: (() => { if (!gs.cyst) return -1; const p = cystParts(gs.cyst); return p.length ? Math.round(p[0].x - gs.camX) : -1 })(),
                    // #11116 stage 2: the warship's own truth — QA legs and shots catch the spout mid-cycle
                    wx: gs.warship ? Math.round(gs.warship.x - gs.camX) : -1, wHp: gs.warship ? gs.warship.hp : -1,
                    wT: gs.warship ? gs.warship.t : -1, wSpout: gs.warship ? gs.warship.spout : '-',
                    wSpoutT: gs.warship ? gs.warship.spoutT : -1, wDying: gs.warship ? gs.warship.dyingT : -9,
                    // #11116 stage 3: the Compiler's own truth — QA legs and shots catch the lid/vent mid-cycle
                    kx: gs.compiler ? Math.round(gs.compiler.x - gs.camX) : -1,
                    kTop: gs.compiler ? gs.compiler.top.hp : -1, kLid: gs.compiler ? gs.compiler.top.lid : '-',
                    kMid: gs.compiler ? gs.compiler.mid.hp : -1, kVent: gs.compiler ? gs.compiler.mid.vent : '-',
                    kBot: gs.compiler ? gs.compiler.bottom.hp : -1,
                    kCore: gs.compiler && gs.compiler.coreAt ? gs.compiler.coreHp : -1,
                    kT: gs.compiler ? gs.compiler.t : -1, kDying: gs.compiler ? gs.compiler.dyingT : -9,
                    bombs: gs.bombs, blasts: gs.blasts.length, // #8854 the purse and the live bursts
                    missiles: gs.missiles.length, shots: gs.shots.length,
                    msls: gs.shots.filter((q) => q.kind === 'm').length, // #8957 the pair in flight
                    mslArm: gs.ship.missiles ? 1 : 0, wingMslArm: gs.wing ? (gs.wing.missiles ? 1 : 0) : -1,
                    pod: gs.pod ? gs.pod.state : '-', podX: gs.pod ? Math.round(gs.pod.x) : 0,
                    podMount: gs.pod ? (gs.pod.mount === 'tail' ? 'tail' : 'nose') : '-', // #8117 the worn end
                    crawlers: gs.enemies.filter((e) => e.kind === 'crawler').length, // #8117 mobs from behind
                    crawlerState: (gs.enemies.find((e) => e.kind === 'crawler') || { state: '-' }).state,
                    // #8024 the colony: wall bands + mounted guns riding the
                    // field, and whether the wound is open at all
                    walls: gs.enemies.filter((e) => e.wall && e.kind === 'hullseg').length,
                    wallGuns: gs.enemies.filter((e) => e.wall && e.kind === 'turret').length,
                    colony: gs.colony ? 1 : 0,
                    p1: gs.p1 ? `${gs.p1.mouth}:${gs.p1.coreHp}` : '-',
                    // #2901 fixtures: the desperation latch and its timer —
                    // hot: 1 latched, 0 cold-and-live, -1 no hull; heat counts
                    // ticks held on the lock (raw, so pins can cross the mark)
                    p1hot: gs.p1 ? (gs.p1.hot ? 1 : 0) : -1,
                    heat: gs.p1 ? gs.tick - gs.p1.lockAt : -1,
                    // #2906: ember voice + telegraph juice, for the HUD leg
                    p1ann: gs.p1 ? gs.p1.hotAnn : -1,
                    p1spasm: gs.p1 ? gs.p1.spasm : -1,
                    bits: gs.bits.length, shield: shieldOn(gs) ? 1 : 0, leg: gs.leg,
                    // #2919 options: orbs aboard / settled on their mounts / HUD voice
                    opts: gs.ship.opts ? gs.ship.opts.length : 0,
                    optsDocked: gs.ship.opts ? gs.ship.opts.filter((o) => o.docked).length : 0,
                    optsFly: gs.ship.opts ? gs.ship.opts.filter((o) => o.fly).length : 0, // #2925 drones in the air
                    optAnn: gs.optAnn || 0,
                    grazeAnn: gs.grazeAnn || 0, // #2952 the dodge wink is observable
                    p2: gs.p2 ? `${gs.p2.cores[0].hp}/${gs.p2.cores[1].hp}` : '-',
                    // #2835 fixtures: carriers on screen, the mass's sway, the
                    // salvo clock and the walking-death walk, all observable
                    bitpods: gs.enemies.filter((e) => e.kind === 'bitpod').length,
                    // #2934 the duel: how many hunters are on the field, and
                    // where the first one is in its ritual (state + gun clock)
                    duel: gs.enemies.filter((e) => e.kind === 'duelist').length,
                    duelState: (gs.enemies.find((e) => e.kind === 'duelist') || { state: '-' }).state,
                    duelCd: (gs.enemies.find((e) => e.kind === 'duelist') || { cd: -1 }).cd,
                    // #2938 screen coords of the hunter, for the pixel laws (halo,
                    // dart, trail — the light reads at phone scale, so measure it)
                    duelX: ((d) => (d ? Math.round(d.x - gs.camX) : -99))(gs.enemies.find((e) => e.kind === 'duelist')),
                    duelY: ((d) => (d ? Math.round(d.y) : -99))(gs.enemies.find((e) => e.kind === 'duelist')),
                    sway: gs.p2 ? Math.round(gs.p2.swayOff * 10) / 10 : 0,
                    p2port: gs.p2 ? gs.p2.port : -1,
                    p2dying: gs.p2 ? gs.p2.dyingT : 0,
                    volleys: gs.bullets.filter((b) => b.volley).length, // #2951 marked fans in the air
    volleyX: (() => { const b = gs.bullets.find((x) => x.volley); return b ? Math.round(b.x - gs.camX) : -1 })(), // #2951 how far into the yard the mark rides
                    // #2911 — the walking gate: hp/x/mouth/leg-clock + the
                    // count of live ricochets the pilot is sharing the field with
                    p3: gs.dobk ? 'live' : 0, p3hp: gs.dobk ? gs.dobk.hp : -1,
                    p3x: gs.dobk ? Math.round(gs.dobk.x - gs.camX) : -1,
                    p3mouth: gs.dobk ? gs.dobk.mouth : '', p3walk: gs.dobk ? gs.dobk.walkT : -1,
                    p3dying: gs.dobk ? gs.dobk.dyingT : 0, p3fire: gs.bullets.filter((b) => b.bounce).length,
                    // #11116 stage 4 — the heart's guard: is it on the field,
                    // which phase it holds, whether it races, where its roam is
                    p4: gs.bellmite ? 'live' : 0, p4hp: gs.bellmite ? gs.bellmite.hp : -1,
                    p4x: gs.bellmite ? Math.round(gs.bellmite.x - gs.camX) : -1,
                    p4phase: gs.bellmite ? gs.bellmite.phase : '', p4rage: gs.bellmite ? gs.bellmite.raged : 0,
                    p4dying: gs.bellmite ? gs.bellmite.dyingT : 0, p4t: gs.bellmite ? gs.bellmite.t : -1,
                    // #11116 stage 5 — the loop's leg-1 gate: is the wave on the
                    // field, how many stand, which beat the oldest holds
                    p5: gs.dops ? 'live' : 0, p5killed: gs.dops ? gs.dops.killed : -1,
                    p5stand: gs.dops ? gs.dops.cubes.filter((c) => c.hp > 0).length : -1,
                    p5phase: gs.dops && gs.dops.cubes.find((c) => c.hp > 0) ? gs.dops.cubes.find((c) => c.hp > 0).phase : '',
                    p5hp: gs.dops && gs.dops.cubes.find((c) => c.hp > 0) ? gs.dops.cubes.find((c) => c.hp > 0).hp : -1,
                    p5dying: gs.dops ? gs.dops.dyingT : 0, p5t: gs.dops ? gs.dops.t : -1,
                    // #11116 stage 6 — the road's clear: is the mass on the
                    // field, which beat the shutter holds, how much flesh is
                    // left, what the rain carries
                    p6: gs.bronco ? 'live' : 0, p6hp: gs.bronco ? gs.bronco.hp : -1,
                    p6phase: gs.bronco ? gs.bronco.phase : '', p6t: gs.bronco ? gs.bronco.t : -1,
                    p6trash: gs.bronco ? gs.bronco.trash.length : -1,
                    p6boxes: gs.bronco ? gs.bronco.boxes.length : -1,
                    p6dying: gs.bronco ? gs.bronco.dyingT : 0,
                    // #9199 — the mass beyond the gate: is it awake, which verb
                    // it holds, what the rotation has turned to
                    p3beyond: gs.dobk && gs.dobk.beyond ? 1 : 0,
                    p3verb: gs.dobk && gs.dobk.beyond ? gs.dobk.verb : '', p3beats: gs.dobk && gs.dobk.beyond ? gs.dobk.beats : -1,
                    p2last: gs.p2 ? gs.p2.lastCore : -1,
                    wing: gs.wing ? (gs.wing.out ? 'out' : gs.wing.dead ? 'down' : 'live') : 'none',
                    wingX: gs.wing ? Math.round(gs.wing.x) : 0, wingY: gs.wing ? Math.round(gs.wing.y) : 0,
                    wingLives: gs.wing ? gs.wing.lives : 0, wingHuman: gs.wing && gs.wing.human ? 1 : 0,
                    wingPod: gs.wing && gs.wing.pod ? gs.wing.pod.state : '-',
                    wingPodMount: gs.wing && gs.wing.pod ? (gs.wing.pod.mount === 'tail' ? 'tail' : 'nose') : '-', // #8148 the wing's worn end — observable like seat one's podMount
                    wingBits: gs.wing ? gs.wing.bits.length : 0, wingShield: gs.wing && shieldOnAt(gs.wing) ? 1 : 0,
                    wingWeapon: gs.wing ? gs.wing.weapon : '-', wingSpd: gs.wing ? gs.wing.spd || 0 : 0, p1out: gs.ship.out ? 1 : 0,
                    // #2980 the carry/return pair: the wink voice, its seat, seat two's dark flag
                    seatAnn: gs.seatAnn || 0, seatIn: gs.seatIn || 0, wingOut: gs.wing && gs.wing.out ? 1 : 0,
                    wingOpts: gs.wing && gs.wing.opts ? gs.wing.opts.filter((o) => o.docked).length : 0, // #2919 per-hull orbs
                    wingOptsFly: gs.wing && gs.wing.opts ? gs.wing.opts.filter((o) => o.fly).length : 0, // #2925
                    // #8493 the fork: the disc's life, the road taken, the road's sky
                    portal: gs.portal ? 1 : 0, route: gs.route, routeSky: gs.routeSky,
                }),
                start: startPlay,
                music: () => ({ ...audioController._musicState() }), // #7730: the bed is observable — track, playing, step
                contWind: (ms) => { contT = ms }, // #7717: wind the window toward its expiry (law fixture)
                hash: () => stateHash(gs),
                setup: (opts = {}) => {
                    if (screen !== 'play') return false
                    if (opts.camX !== undefined) gs.camX = opts.camX
                    if (opts.lives !== undefined) gs.lives = opts.lives
                    if (opts.inv !== undefined) gs.ship.inv = opts.inv
                    if (opts.weapon) gs.ship.weapon = opts.weapon
                    if (opts.clearEnemies) { gs.enemies.length = 0; gs.missiles.length = 0 }
                    if (opts.clearBullets) { gs.bullets.length = 0 }
                    if (opts.spawnCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'weapon' })
                    if (opts.spawnFCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'force' })
                    if (opts.spawnBCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'bit' })
                    // #2915 special-pod fixtures: spawn at the nose, arm outright, wind speed
                    if (opts.spawnDCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'double' })
                    if (opts.spawnSCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'speed' })
                    // #2919 options fixtures: spawn the O pod, summon (fly-in), or pin orbs straight onto the mounts
                    if (opts.spawnOCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'options' })
                    // #2922 the H pod fixture (downgrade at the nose)
                    if (opts.spawnHCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'half' })
                    // #8957 the M pod fixture + straight-arm fixtures (both hulls)
                    if (opts.spawnMCap) gs.caps.push({ id: gs.nextId++, x: gs.ship.x + 6, y: gs.ship.y, baseY: gs.ship.y, bob: 0, type: 'missile' })
                    if (opts.giveMissiles) gs.ship.missiles = true
                    if (opts.giveWingMissiles && gs.wing) gs.wing.missiles = true
                    if (opts.giveOptions && !gs.ship.opts) gs.ship.opts = [-1, 1].map((side) => ({
                        id: gs.nextId++, side, px: gs.ship.x - (opts.pinOptions === false ? 90 : OPT.back),
                        py: gs.ship.y + side * OPT.gap, docked: opts.pinOptions !== false,
                    }))
                    if (opts.giveWingOptions && gs.wing && !gs.wing.opts) gs.wing.opts = [-1, 1].map((side) => ({
                        id: gs.nextId++, side, px: gs.wing.x - OPT.back, py: gs.wing.y + side * OPT.gap, docked: true,
                    }))
                    // #2925 throw fixtures: put the pair straight into flight
                    if (opts.throwOptions && gs.ship.opts) {
                        let n = 0
                        for (const o of gs.ship.opts) if (o.docked) { o.docked = false; o.fly = true; n += 1 }
                        if (n) gs.events.push('optlaunch')
                    }
                    if (opts.throwWingOptions && gs.wing && gs.wing.opts) {
                        let n = 0
                        for (const o of gs.wing.opts) if (o.docked) { o.docked = false; o.fly = true; n += 1 }
                        if (n) gs.events.push('woptlaunch')
                    }
                    if (opts.giveDouble) gs.ship.weapon = 'double'
                    if (opts.giveSpeed !== undefined) gs.ship.spd = Math.max(0, Math.min(2, opts.giveSpeed))
                    if (opts.giveBits) { while (gs.bits.length < 4) gs.bits.unshift({ id: gs.nextId++ }) }
                    if (opts.force && !gs.pod) gs.pod = { id: gs.nextId++, state: 'attached', x: gs.ship.x + POD.noseX, y: gs.ship.y }
                    // #7360 the ramp fixture: `loop: n` winds the loop count and
                    // re-resolves the ramp BEFORE any boss fixture below, so the
                    // hearts spawn at the loop's multiplier.
                    if (opts.loop !== undefined) { gs.loop = opts.loop; escalate(gs) }
                    // #8508 the road fixture: `route: 1` takes the hidden road
                    // BEFORE any boss fixture below rolls — the gate then wears
                    // its own flesh and the road's own sky (QA legs, not play).
                    if (opts.route !== undefined) gs.route = opts.route
                    if (opts.crushShip) gs.ship.x = gs.camX
                    if (opts.toPhase1) { gs.p1 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1'); gs.camLock = false; gs.camX = STAGE_END; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) }
                    if (opts.toPhase2) { gs.p1 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1'); gs.bullets.length = 0; gs.camLock = false; gs.leg = 2; gs.camX = STAGE_END2; gs.legAt = gs.tick; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) }
                    if (opts.spawnVolley) { // #2951 — a marked fan crossing the yard, for QA legs
                        const px = gs.ship.x + 120, py = gs.ship.y + 2
                        for (const off of [-0.18, 0, 0.18]) gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(Math.PI + off) * 1.35, vy: Math.sin(Math.PI + off) * 1.35, volley: 1 })
                    }
                    // #2911: jump the leg-3 gate — clear the stage's dreads, roll to the lock, let the tank walk in
                    if (opts.toDobk) { gs.p1 = null; gs.p2 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2'); gs.bullets.length = 0; gs.missiles.length = 0; gs.camLock = false; gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) }
                    // #11116 stage 4 — the guard's fixture: same jump as toDobk;
                    // at the cap loop the leg-3 scroll end answers with Bellmite
                    // instead of the walker (set `loop` BEFORE this rolls). The
                    // hp knob winds the pool for the enrage/kill laws.
                    if (opts.toBellmite) { gs.p1 = null; gs.p2 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2'); gs.bullets.length = 0; gs.missiles.length = 0; gs.camLock = false; gs.leg = 3; gs.camX = STAGE_END3; gs.legAt = gs.tick; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) }
                    // #11116 stage 5 — the cubes' fixture: rolls leg 1's lock; at
                    // the loop (set `loop` >= 1 BEFORE this rolls) the scroll end
                    // answers with the Dops Rush instead of the maw — loop 0 keeps
                    // Phase-1 byte for byte. The hp knob winds every cube's hearts
                    // for the tiers/kill laws.
                    if (opts.toDops) { gs.p1 = null; gs.p2 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2'); gs.bullets.length = 0; gs.missiles.length = 0; gs.camLock = false; gs.leg = 1; gs.camX = STAGE_END; gs.legAt = gs.tick; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) }
                    // #11116 stage 6 — the mass's fixture: rolls leg 4's lock on
                    // the TAKEN road (route 0 never sees this door); the scroll
                    // end answers with Bronco, the road's clear. The hp knob winds
                    // the mass's hearts for the tiers/kill laws.
                    if (opts.toBronco) { gs.p1 = null; gs.p2 = null; gs.enemies = gs.enemies.filter((e) => e.on !== 'p1' && e.on !== 'p2'); gs.bullets.length = 0; gs.missiles.length = 0; gs.camLock = false; gs.leg = 4; gs.route = 1; gs.camX = STAGE_END4; gs.legAt = gs.tick; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) }
                    if (typeof opts.broncoHp === 'number' && gs.bronco) gs.bronco.hp = opts.broncoHp
                    if (typeof opts.dopsHp === 'number' && gs.dops) for (const c of gs.dops.cubes) c.hp = opts.dopsHp
                    if (typeof opts.bellmiteHp === 'number' && gs.bellmite) gs.bellmite.hp = opts.bellmiteHp
                    if (opts.compilerCore && gs.compiler) { gs.compiler.top.hp = 0; gs.compiler.mid.hp = 0; step(gs, { left: false, right: false, up: false, down: false, a: false, b: false }) } // #11116: the last weak point exposed — the cascade's final door (top+mid down, belly standing), for QA legs and shots
                    if (opts.compilerLid && gs.compiler) { gs.compiler.top.lid = 'open'; gs.compiler.top.lidT = 140 } // #11116: the lid hangs open — the open IS the only door, for QA legs and shots
                    if (opts.openDobk && gs.dobk) { gs.dobk.mouth = 'open'; gs.dobk.mouthT = 10000 }
                    if (opts.noWing && gs.wing) gs.wing = null // #10195: the photo rig — the CPU wing's cover-fire shreds any planted subject; solo semantics are null-safe throughout the sim
                    if (opts.plantDobk && gs.dobk) { gs.dobk.x = gs.dobk.targetX } // #10195: the gate stands at its station at once — QA legs and shots photograph the planted fight, not the walk
                    if (opts.whipDobk && gs.dobk) { gs.dobk.whip = null; gs.dobk.whipT = 2 } // #10195: the tail answers at once — the fixture tour's whip
                    if (opts.snakeDobk && gs.dobk) { gs.dobk.mouth = 'open'; gs.dobk.mouthT = 10000; gs.dobk.snakeExt = 1 } // Round 18: the tenant fully stretched — the fixture tour's snake
                    if (typeof opts.dobkHp === 'number' && gs.dobk) gs.dobk.hp = opts.dobkHp
                    // #7372 item 4 — the final heart's cascade, already running
                    // (the exact death state: hp 0, the 240-tick wreck stagger)
                    // #11116 stage 4: at the cap the curtain's gate stands BEHIND
                    // the guard — the fixture walks the chain inside one press:
                    // the guard cascades, the heart plants on the handoff, and
                    // the heart's own cascade takes it from there (the shell's
                    // loop carries the rest)
                    if (opts.dobkDie) {
                        if (gs.dobk) { gs.dobk.hp = 0; gs.dobk.dyingT = 240 }
                        else if (gs.bellmite) {
                            gs.bellmite.hp = 0; gs.bellmite.dyingT = 1
                            for (let i = 0; i < 260 && !gs.dobk; i++) step(gs, { left: false, right: false, up: false, down: false, a: false, b: false })
                            if (gs.dobk) { gs.dobk.hp = 0; gs.dobk.dyingT = 240 }
                        }
                    }
                    // #9199 — the gate's last tick: the next step's dying branch
                    // hands the field over (route 1 wakes the wound beyond)
                    if (opts.killGate && gs.dobk) gs.dobk.dyingT = 1
                    // #8493 — the heart's cascade already running (the exact death
                    // state: core down, the 170-tick stagger, the fork open)
                    if (opts.p1Die && gs.p1) {
                        gs.p1.coreHp = 0; gs.p1.dyingT = 170; openPortal(gs)
                        gs.enemies = gs.enemies.filter((e) => !(e.on === 'p1'))
                        gs.bullets.length = 0; gs.missiles.length = 0
                    }
                    if (opts.openMouth && gs.p1) { gs.p1.mouth = 'open'; gs.p1.mouthT = 10000 }
                    if (opts.coreHp !== undefined && gs.p1) gs.p1.coreHp = opts.coreHp
                    // #2901 fixture: wind the desperation timer — `heat: n` puts
                    // the mark n ticks ahead (0 ignites on the next tick).
                    if (opts.heat !== undefined && gs.p1) gs.p1.lockAt = gs.tick - HEAT_AT + Math.max(0, opts.heat)
                    if (opts.openVents && gs.p2) { for (const c of gs.p2.cores) if (c.hp > 0) { c.mouth = 'open'; c.mouthT = 10000 } }
                    if (opts.y !== undefined) gs.ship.y = opts.y
                    if (opts.p2hp && gs.p2) gs.p2.cores.forEach((c, ci) => { if (opts.p2hp[ci] !== undefined) c.hp = opts.p2hp[ci] })
                    // S4 seat two fixtures
                    if (opts.wingLives !== undefined && gs.wing) gs.wing.lives = opts.wingLives
                    if (opts.wingOut && gs.wing) { gs.wing.out = true; gs.wing.dead = false; gs.wing.pod = null; gs.wing.bits.length = 0 }
                    // #2980 burn seat one's tickets too — the mirror fixture for the
                    // carry-home laws (the wing keeps flying; the seat reads dark)
                    if (opts.p1Out) { gs.lives = 0; gs.ship.out = true; gs.ship.dead = true; gs.ship.opts = null; gs.pod = null; gs.bits.length = 0 }
                    if (opts.wingHuman !== undefined && gs.wing) gs.wing.human = !!opts.wingHuman
                    if (opts.wingInv !== undefined && gs.wing) gs.wing.inv = opts.wingInv
                    if (opts.wingY !== undefined && gs.wing) gs.wing.y = opts.wingY
                    if (opts.spawnCapWing && gs.wing) gs.caps.push({ id: gs.nextId++, x: gs.wing.x + 6, y: gs.wing.y, baseY: gs.wing.y, bob: 0, type: opts.capType || 'weapon' })
                    if (opts.giveWingPod && gs.wing && !gs.wing.pod) gs.wing.pod = { id: gs.nextId++, state: 'attached', x: gs.wing.x + POD.noseX, y: gs.wing.y }
                    if (opts.giveWingBits && gs.wing) { while (gs.wing.bits.length < 4) gs.wing.bits.unshift({ id: gs.nextId++ }) }
                    if (opts.coopOff) gs.wing = null
                    // #2835 fixtures
                    if (opts.spawnBitPod && screen === 'play') {
                        const by = opts.spawnBitPod.y ?? gs.ship.y
                        gs.enemies.push({ id: gs.nextId++, kind: 'bitpod', x: gs.ship.x + (opts.spawnBitPod.x ?? 70), y: by, baseY: by, bob: 0.5, hp: 7, n: opts.spawnBitPod.n ?? 3, vx: 0, inv: 0, anim: 0, holdT: 40, anchorX: gs.camX, state: 'hold' })
                    }
                    // #2934 duelist fixture: a hunter already on its stand-off,
                    // aimed at the seat — laws and QA can fight it on demand.
                    if (opts.spawnDuelist && screen === 'play') {
                        const dy = opts.spawnDuelist.y ?? gs.ship.y
                        gs.enemies.push({ id: gs.nextId++, kind: 'duelist', x: gs.ship.x + (opts.spawnDuelist.x ?? DUEL.range), y: dy, baseY: dy, hp: DUEL.hp, t: opts.spawnDuelist.t ?? 0, cd: opts.spawnDuelist.cd ?? DUEL.fireCd, vx: 0, vy: 0, state: opts.spawnDuelist.state || 'hunt', stateT: 0, inv: 0, anim: 0 })
                    }
                    // #8117 crawler fixture: the mob enters from BEHIND on its own
                    // clock (spawnCrawler owns the entry geometry), so the fixture
                    // only picks the lane it climbs in on.
                    if (opts.spawnCrawler && screen === 'play') spawnCrawler(gs, { y: opts.spawnCrawler.y ?? gs.ship.y })
                    if (opts.p2Port !== undefined && gs.p2) gs.p2.port = opts.p2Port
                    // #8493 the fork fixture: the disc turns at the gate, law's
                    // and QA's — fly into it and the road changes
                    if (opts.openPortal) openPortal(gs)
                    return true
                },
            }
            mountDbg({
                title: 'R-TYPE',
                getState: () => [
                    `x ${Math.round(gs.ship.x)} (screen ${Math.round(gs.ship.x - gs.camX)})  y ${Math.round(gs.ship.y)}  cam ${Math.round(gs.camX)}${gs.camLock ? ' LOCK' : ''}`,
                    `score ${gs.score}  hi ${Math.max(hiscore, gs.score)}  lives ${gs.lives}  arm ${gs.ship.weapon}${gs.ship.charge ? ` charge ${gs.ship.charge}` : ''}  inv ${gs.ship.inv}  mode ${gs.mode}`,
                    `pod ${gs.pod ? `${gs.pod.state}${gs.pod.mount === 'tail' ? ' TAIL' : ' nose'} L${gs.pod.level ?? 1}${gs.pod.crystal ? ` ${gs.pod.crystal.toUpperCase()}` : ''} @${Math.round(gs.pod.x - gs.camX)}` : 'none'}  enemies ${gs.enemies.length}  bullets ${gs.bullets.length}  missiles ${gs.missiles.length}  shots ${gs.shots.length}  crawlers ${gs.enemies.filter((e) => e.kind === 'crawler').length}  phase1 ${gs.p1 ? `${gs.p1.mouth} core ${gs.p1.coreHp}/${gs.p1.coreMax}${gs.p1.hot ? ' HOT' : ''} heat ${gs.tick - gs.p1.lockAt}/${HEAT_AT}` : 'field'}`, // #9855 the ladder's rungs and crystal ride the status line
                    `leg ${gs.leg}  bits ${gs.bits.length}${shieldOn(gs) ? ' SHIELD' : ''}  opts ${gs.ship.opts ? `${gs.ship.opts.filter((o) => o.docked).length}/2 docked${gs.ship.opts.some((o) => o.fly) ? ` +${gs.ship.opts.filter((o) => o.fly).length} away` : ''}` : 'none'}  phase2 ${gs.p2 ? `cores ${gs.p2.cores.map((c) => (c.hp <= 0 ? 'DOWN' : `${c.mouth}:${c.hp}`)).join(' ')}${gs.p2.cores.some((c) => c.enraged) ? ' ENRAGED' : ''}  sway ${Math.round(gs.p2.swayOff)}px salvo-port ${gs.p2.port}${gs.p2.dyingT > 0 ? `  WALK ${gs.p2.dyingT} from port ${gs.p2.lastCore}` : ''}` : (gs.leg === 2 ? 'inbound' : '-')}  carriers ${gs.enemies.filter((e) => e.kind === 'bitpod').length}  stings ${gs.enemies.filter((e) => e.kind === 'sting').length}  duels ${gs.enemies.filter((e) => e.kind === 'duelist').length}`,
                    `wing ${gs.wing ? `${gs.wing.out ? 'OUT' : gs.wing.dead ? 'DOWN' : `(${Math.round(gs.wing.x - gs.camX)},${Math.round(gs.wing.y)})`}  lives ${gs.wing.lives}  ${gs.wing.human ? 'HUMAN' : 'CPU'}  arm ${gs.wing.weapon}  pod ${gs.wing.pod ? `${gs.wing.pod.state}${gs.wing.pod.mount === 'tail' ? ' TAIL' : ' nose'}` : 'none'}  bits ${gs.wing.bits.length}` : 'off'}  p1out ${gs.ship.out ? 'yes' : 'no'}`, // #8148 the wing's worn end rides the status line
                    `screen ${screen}  paused ${pausedRef.current}`,
                ],
                actions: [
                    { label: '+1 LIFE', run: () => { gs.lives += 1; return 'extra life' } },
                    { label: 'GIVE WAVE', run: () => { gs.ship.weapon = 'wave'; return 'wave cannon armed' } },
                    { label: 'GIVE LASER', run: () => { gs.ship.weapon = 'laser'; return 'laser lance armed' } },
                    { label: 'GIVE POD', run: () => { if (!gs.pod) gs.pod = { id: gs.nextId++, state: 'attached', x: gs.ship.x + POD.noseX, y: gs.ship.y }; return gs.pod.state === 'attached' ? 'force pod on the nose' : 'pod already riding' } },
                    { label: 'POD OUT/IN', run: () => { if (!gs.pod) return 'no pod — GIVE POD first'; gs.pod.state = gs.pod.state === 'attached' ? 'fly' : 'return'; return `pod → ${gs.pod.state}` } },
                    { label: 'WEAR TAIL/NOSE', run: () => { if (!gs.pod) return 'no pod — GIVE POD first'; if (gs.pod.state !== 'attached') return 'the shell is away — recall it first'; gs.pod.mount = gs.pod.mount === 'tail' ? 'nose' : 'tail'; gs.events.push('wear'); return gs.pod.mount === 'tail' ? 'the Force rides the TAIL — rear lead plugs' : 'the Force rides the nose' } },
                    { label: 'WING POD', run: () => { const w = gs.wing; if (!w) return 'no wing on the field'; if (w.pod) return `the wing's shell is ${w.pod.state}`; w.pod = { id: gs.nextId++, state: 'attached', x: w.x + POD.noseX, y: w.y, grace: 0 }; return 'the wing has its own S.E.E.D. — per-hull gear' } }, // #8148
                    { label: 'WING WEAR', run: () => { const w = gs.wing; if (!w || !w.pod) return 'the wing has no pod — WING POD first'; if (w.pod.state !== 'attached') return 'the wing shell is away — recall it first'; w.pod.mount = w.pod.mount === 'tail' ? 'nose' : 'tail'; gs.events.push('wwear'); return w.pod.mount === 'tail' ? 'the wing Force rides the TAIL — its rear lead plugs' : 'the wing Force rides the nose' } }, // #8148 seat two turns its own shell
                    { label: 'GIVE BITS', run: () => { if (shieldOn(gs)) return 'shield already up'; while (gs.bits.length < 4) gs.bits.unshift({ id: gs.nextId++ }); return shieldOn(gs) ? 'shield — four bits orbiting' : 'bits chained' } },
                    { label: 'TO PHASE-2', run: () => { window.__rTest.setup({ toPhase2: true }); return 'the twin-core fortress looms' } },
                    { label: 'TO DOBK', run: () => { window.__rTest.setup({ toDobk: true }); return 'the bridgehead — something enormous walks in' } },
                    { label: 'ROAD GATE', run: () => { if (screen !== 'play') window.__rTest.start(); window.__rTest.setup({ route: 1, toDobk: true }); return "the taken road's bridgehead — the road's own gate walks in on its own flesh" } }, // #8508
                    { label: 'TO COMPILER', run: () => { if (screen !== 'play') window.__rTest.start(); window.__rTest.setup({ loop: 1, route: 1, toDobk: true, inv: 999999 }); return 'the hidden road’s escalator — the stack takes the gate past loop 0' } }, // #11116: the loop’s leg-3 gate on the taken road is the Compiler, not the walker
                    { label: 'TO BELLMITE', run: () => { if (screen !== 'play') window.__rTest.start(); window.__rTest.setup({ loop: 3, toBellmite: true, inv: 999999 }); return "the finale approach — the heart's guard roams the locked field" } }, // #11116 stage 4: at the cap loop the leg-3 approach is guarded, not walked
                    { label: 'TO DOPS', run: () => { if (screen !== 'play') window.__rTest.start(); window.__rTest.setup({ loop: 1, toDops: true, inv: 999999 }); return 'the loop’s leg-1 gate — the hulking cubes drop their authored columns' } }, // #11116 stage 5: at the loop the opening stage’s gate is the Dops Rush, not the maw
                    { label: 'TO BRONCO', run: () => { if (screen !== 'play') window.__rTest.start(); window.__rTest.setup({ loop: 1, toBronco: true, inv: 999999 }); return 'the second road’s clear — the mass at the station, the chutes coming down' } }, // #11116 stage 6: the road’s end is guarded — Bronco, the last stage of the roster
                    { label: 'TO FINALE', run: () => { window.__rTest.setup({ loop: 3, toDobk: true, dobkDie: true, inv: 999999 }); return 'the final heart stops — the curtain rises' } }, // #7372 item 4
                    { label: 'DOBK MAW', run: () => { if (!gs.dobk) return 'no tank on screen — TO DOBK first'; window.__rTest.setup({ openDobk: true }); return 'the maw hangs open' } },
                    { label: 'DOBK WHIP', run: () => { if (!gs.dobk) return 'no tank on screen — TO DOBK first'; window.__rTest.setup({ plantDobk: true, whipDobk: true }); return 'the tail cocks high — hover forward of the impact column and it cannot reach you' } }, // #10195
                    { label: 'DOBK TENANT', run: () => { if (!gs.dobk) return 'no tank on screen — TO DOBK first'; window.__rTest.setup({ plantDobk: true, snakeDobk: true }); return 'the tenant is out — hover left of the head and the throat cannot reach you' } }, // Round 18 (#10225)
                    { label: 'OPEN VENTS', run: () => { if (!gs.p2) return 'no fortress on screen — TO PHASE-2 first'; window.__rTest.setup({ openVents: true }); return 'both vents gape' } },
                    { label: 'SPAWN BIT POD', run: () => { window.__rTest.setup({ spawnBitPod: { y: Math.round(gs.ship.y) } }); return 'a bit carrier closes in — feed it fire' } },
                    { label: 'SPAWN DUELIST', run: () => { window.__rTest.setup({ spawnDuelist: { y: Math.round(gs.ship.y) } }); return 'a crimson hunter takes the stand-off — it is hunting YOU' } },
                    { label: 'SPAWN CRAWLER', run: () => { window.__rTest.setup({ spawnCrawler: { y: Math.round(gs.ship.y) } }); return 'something crawls in from BEHIND — the nose cannot answer it' } },
                    { label: 'SPAWN VOLLEY', run: () => { window.__rTest.setup({ spawnVolley: true }); return 'three marked rounds cross the yard — leave the line' } },
                    { label: 'GIVE DOUBLE', run: () => { window.__rTest.setup({ giveDouble: true }); return 'twin vulcan — one press, two rounds' } },
                    { label: 'GIVE SPEED UP', run: () => { window.__rTest.setup({ giveSpeed: (gs.ship.spd || 0) + 1 }); return `speed ${Math.min(2, (gs.ship.spd || 0))} — the stick answers quicker` } },
                    { label: 'SPAWN O POD', run: () => { window.__rTest.setup({ spawnOCap: true }); return 'the O capsule is at your nose — claim the shield-guns' } },
                    { label: 'SPAWN H POD', run: () => { window.__rTest.setup({ spawnHCap: true }); return `the H capsule is at your nose — arming ${gs.ship.weapon === 'vulcan' ? 'nothing left to halve' : 'a step down'}` } },
                    { label: 'GIVE MISSILES', run: () => { if (gs.ship.missiles) return 'the pair is already aboard — every main shot looses it'; window.__rTest.setup({ giveMissiles: true }); return 'the M pod arms — press fire and watch the lane answer itself' } },
                    { label: 'GIVE OPTIONS', run: () => { if (gs.ship.opts) return gs.ship.opts.filter((o) => o.docked).length === 2 ? 'both orbs already on their mounts' : 'orbs already inbound'; window.__rTest.setup({ giveOptions: true }); return 'options pinned to the mounts — press fire for the mirrored wall' } },
                    { label: 'THROW OPTIONS', run: () => { if (!gs.ship.opts) return 'no orbs aboard — GIVE OPTIONS first'; if (!gs.ship.opts.some((o) => o.docked)) return 'the mounts are empty — a fresh O pod re-arms the pair'; window.__rTest.setup({ throwOptions: true }); return 'both orbs away — the throw bites once, then the shield is naked' } },
                    { label: 'TO PHASE-1', run: () => { window.__rTest.setup({ toPhase1: true }); return 'the dreadnought looms' } },
                    { label: 'OPEN MAW', run: () => { window.__rTest.setup({ openMouth: true }); return 'the maw gapes' } },
                    { label: 'HEAT CORE', run: () => { if (!gs.p1) return 'no dreadnought on screen — TO PHASE-1 first'; window.__rTest.setup({ heat: 0 }); return 'desperation timer at the mark — next tick it panics' } },
                    { label: 'CLEAR FIRE', run: () => { gs.bullets.length = 0; gs.missiles.length = 0; return 'lane swept' } },
                    { label: 'P2 SEAT IN/OUT', run: () => { if (!gs.wing) return 'co-op off'; gs.wing.human = !gs.wing.human; return gs.wing.human ? 'a human holds seat two' : 'wingman back on duty' } },
                    { label: '+1 WING LIFE', run: () => { if (!gs.wing) return 'co-op off'; gs.wing.lives += 1; return `wing holds ${gs.wing.lives}` } },
                    { label: 'WING OUT', run: () => { window.__rTest.setup({ wingOut: true }); return 'seat two dark' } },
                    { label: 'P1 OUT', run: () => { window.__rTest.setup({ p1Out: true }); return 'seat one dark' } },
                    { label: 'GEAR THE WING', run: () => { window.__rTest.setup({ giveWingPod: true, giveWingBits: true }); return shieldOnAt(gs.wing) ? 'wing shield up' : 'wing geared' } },
                ],
            })
            exposeGame({
                id: 'r-type',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b', 'l', 'wear', 'bomb'], // #8117 the flip joins the contract; #8854 the bomb joins it too
                reset: (seed) => {
                    gs = makeGame(seed >>> 0)
                    enableCoop(gs) // the shipped default: co-op from tick one
                    part.length = 0
            rings.length = 0
                    bounceFlash = 0 // #11436 the rebound knock dies with the reset
                    bouncePt = null
                    keys.l = keys.r = keys.u = keys.d = keys.f = false
                    keys2.l = keys2.r = keys2.u = keys2.d = keys2.f = false
                    podQ = false
                    podQ2 = false
                    launchQ = false // #2925
                    launchQ2 = false
                    wearQ = false // #8117
                    wearQ2 = false // #8148
                    bedLive.current = false // #11436 a harness reset is not a live run — the beds stay dark
                    screen = 'play'
                    setMode('play')
                },
                tick: (pad) => {
                    step(gs, { left: !!pad.left, right: !!pad.right, up: !!pad.up, down: !!pad.down, a: !!pad.a, b: !!pad.b, l: !!pad.l, wear: !!pad.wear })
                    drain()
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.mode === 'gameover',
                    seed: gs.seed, lives: gs.lives,
                    x: Math.round(gs.ship.x), y: Math.round(gs.ship.y),
                    weapon: gs.ship.weapon, charge: gs.ship.charge,
                    pod: gs.pod ? gs.pod.state : 'none',
                    bits: gs.bits.length, shield: shieldOn(gs) ? 1 : 0, leg: gs.leg,
                    opts: gs.ship.opts ? gs.ship.opts.filter((o) => o.docked).length : 0, // #2919
                    optsFly: gs.ship.opts ? gs.ship.opts.filter((o) => o.fly).length : 0, // #2925
                    p2: gs.p2 ? gs.p2.cores.map((c) => c.hp).join('/') : '-',
                    waveIdx: gs.waveIdx, enemies: gs.enemies.length,
                    duel: gs.enemies.filter((e) => e.kind === 'duelist').length, // #2934
                    cleared: gs.cleared ? 1 : 0,
                    wing: gs.wing ? (gs.wing.out ? 'out' : gs.wing.dead ? 'down' : 'live') : 'none',
                    wingLives: gs.wing ? gs.wing.lives : 0, wingHuman: gs.wing && gs.wing.human ? 1 : 0,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => cloneSim(gs), // #10829: JSON-safe clone that keeps Infinity armour whole
                restore: (s) => { gs = s },
            })
        }

        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.mode === 'gameover', lives: gs.lives, seed: gs.seed }))

        return () => {
            unexposeFeedbackState()
            audioController.stopMusic() // #2336: the bed belongs to this mount, not the tab
            if (import.meta.env.DEV) { if (window.__rTest) delete window.__rTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            ro.disconnect()
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    const handleResume = () => { pausedRef.current = false; setPaused(false); audioController.setMusicLevel(1) } // #3047: the bed comes back with the fight

    return (
        <div ref={wrapRef} className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)', paddingBottom: 'var(--vcpad-h, 0px)' }}>
            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'R-TYPE')} onResume={handleResume} />}
            {/* #2931 the thumb gets the throw too: VirtualControls' third verb
                (established by Double Dragon/PoP/Excitebike — still ONE pad, Jon's
                no-second-pad rule), dispatching the exact KeyN the keyboard path
                already hears. With no orbs aboard the press is silence, per law. */}
            <VirtualControls visible={mode === 'play' && !paused} secondAction={{ label: 'POD', code: 'KeyB' }} thirdAction={{ label: 'THROW', code: 'KeyN' }} fourthAction={{ label: 'WEAR', code: 'KeyT' }} fifthAction={{ label: 'BOMB', code: 'KeyY' }} />
        </div>
    )
}
