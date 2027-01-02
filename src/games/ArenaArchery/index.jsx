// ARENA ARCHERY — the arcade shell. The duel lives in ./sim.js (pure,
// (state,inputs) at 30 Hz, P1-then-P2 stamp per tick) and the two carved
// grounds in ./levels.js; this file only paints, listens, and proves the
// issue's muscles on screen:
//
//   - ballistics      → arrows are drawn along the sim's own (vx,vy); the
//     arc the solver aimed along is the arc the pixels trace,
//   - stuck = terrain → stuck arrows are painted from gs.stuck (the same
//     array the knockout chain reads), pulled arrows vanish the tick the
//     sim says `pull`,
//   - determinism     → attract mode IS recordMatch()'s proven input stream
//     fed back through the real step(), tick for tick; the DEV hook
//     re-replays your own stream and compares hashes.
//
// One stick per archer: arrows/WASD aim and move, SPACE/F draws, release
// looses. Up is jump AND the 45° lob — TowerFall's own bargain. The duel
// (`2` at the marquee) is the desktop-keyboard option per AGENTS.md's
// multiplayer law — on a phone one pad drives you against the autopilot.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { CFG, KITS, nextKit, makeGame, step, botInput, recordMatch, replay, stateHash, cloneGame, heatWarnStep } from './sim.js'
import { ARENAS_COUNT, ARENA_NAMES, buildArena } from './levels.js'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'

const SIM_MS = 1000 / 30
// #2565 item 3 — duel ceremony. TowerFall announces a two-seat match with a
// distinct beat before the first draw: seat pings, then DRAW. Presentation +
// audio only: the fixed-step accumulator HOLDS while the ceremony rings, so
// world ticks are delayed, never skipped or added (the #2565 hit-stop law) —
// the sim, its command stream and every replay hash stay untouched.
const CEREMONY_MS = 900
const CER_PING2_MS = 300   // seat-2 ping after seat-1
const CER_DRAW_MS = 600    // the DRAW! beat
// #10967 item 5 — ground staging. TowerFall never teleports you between
// rounds: it shows the next board and HOLDS the world while the card reads.
// Rotating in from the result screen arms this hold — the new arena is
// already built and painted beneath the card, and the release beat lets it
// run. Same world-hold law as the ceremony (#2565): the accumulator spends
// the frame on the freeze, beats fire off the frame clock, pause freezes
// everything, and the sim never knows the card existed.
const STAGE_MS = 1800      // the world-hold the ground card reads over
const STG_SUB_MS = 500     // the "FIRST TO 3" subline lands
const STG_REL_MS = 1400    // the release sweep — the board is about to let go
const STG_FADE_MS = 300    // the card fades into the board it announces
const HOME_LIFE = 18 // #2385 sim ticks a rotted shaft takes to fly home to its quiver
const CW = CFG.cell
const A0 = buildArena(0)
const PXW = A0.W * CW
const PXH = A0.H * CW
// #6177 the four wall sconces: side-border inner faces, rows 3 and 9. Shared
// by paintBg (bracket + stone pool) and paint (the flickering flame), so the
// fire always sits in its own bracket.
const TORCH_PTS = [
    [CW - 1, 3 * CW + 12], [CW - 1, 9 * CW + 12],
    [PXW - CW + 1, 3 * CW + 12], [PXW - CW + 1, 9 * CW + 12],
]

// #10923: stepped pixel lights. The flames are pixel columns, so the light
// around them must be pixels too — a radial falloff quantized into alpha
// tiers, checker-dithered on the tier seams, pre-rendered once per
// (colour, radius, alpha) and blitted 1:1. The smooth gaussian smudges they
// replace were the last non-pixel mark-making in the scene, against a look
// page whose technique line is "pixel sprites and hashed masonry … no 3D,
// no vector lines".
const poolCache = new Map()
const poolSprite = (rgb, radius, alphaMax, tiers = 5, block = 2) => {
    const key = rgb + '|' + radius + '|' + alphaMax + '|' + tiers
    let cv = poolCache.get(key)
    if (cv) return cv
    const n = Math.ceil((radius * 2) / block)
    cv = document.createElement('canvas')
    cv.width = cv.height = n * block
    const c = cv.getContext('2d')
    const ctr = (n * block) / 2
    for (let by = 0; by < n; by++) {
        for (let bx = 0; bx < n; bx++) {
            const dx = (bx + 0.5) * block - ctr, dy = (by + 0.5) * block - ctr
            const d = Math.hypot(dx, dy)
            if (d > radius) continue
            // band 0 = the centre disc at full alpha; each outward band steps
            // down one tier. Checker cells on a band's outer half drop to the
            // next tier, so every seam is a dithered check, never a hard ring.
            const t = (d / radius) * tiers
            const band = Math.floor(t)
            const drop = ((bx + by) & 1) === 0 && t - band < 0.5 ? 1 : 0
            const a = alphaMax * (1 - (band + drop) / tiers)
            if (a < 0.004) continue
            c.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'
            c.fillRect(bx * block, by * block, block, block)
        }
    }
    poolCache.set(key, cv)
    return cv
}

const P1_KEYS = { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', f: 'Space' }
const P2_KEYS = { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', f: 'KeyF' }
const KEY_SET = new Set([...Object.values(P1_KEYS), ...Object.values(P2_KEYS)])
// #1637 WATCH: seat-2 codes never unseat the watcher — your duel partner
// keeps their seat (the Smash TV rule from batch 2).
const P2_CODES = new Set(Object.values(P2_KEYS))

const inputOf = (held, map) => ({
    mx: (held.has(map.r) ? 1 : 0) - (held.has(map.l) ? 1 : 0),
    my: (held.has(map.u) ? 1 : 0) - (held.has(map.d) ? 1 : 0),
    fire: held.has(map.f),
})

const demoCache = new Map()
const demoFor = (i) => {
    if (!demoCache.has(i)) {
        const g = recordMatch({ arena: i })
        demoCache.set(i, { cmds: g.cmds.map((c) => ({ ...c })), arena: i })
    }
    return demoCache.get(i)
}

const ArenaArcheryGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the arena-winning autopilot takes seat 1
    // #10967 item 4: the WATCH pill re-docks per breakpoint (LinkPads' pattern) —
    // sm+ is the cabinet-era 4.75rem house dock, below sm the #10955 strip lift.
    const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia('(min-width: 640px)').matches)
    const watchingRef = useRef(false)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const modeRef = useRef('1p')
    // #13543 the roster: P1's archer kit, picked at the marquee (`3` or the
    // chip) and carried into every match as SETUP (makeGame opts). The bot
    // seat stays STANDARD — the pinned streams are the standard kit's.
    const kitRef = useRef('standard')
    const [kitName, setKitName] = useState('standard')
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    // #10928: the result screen's buttons (phone players have no keyboard)
    // call into the effect's startPlay closure — arenaIdx lives in there —
    // so the effect re-seats these thunks on every mount.
    const overRef = useRef({})

    // #13543 cycle the roster at the marquee: refs carry the pick into the
    // effect's startPlay closure, state repaints the chip. The tone is the
    // only feedback until the match starts — the kit reads on the board
    // (feet, draw, arrow) the moment the duel runs.
    const cycleKit = useCallback(() => {
        kitRef.current = nextKit(kitRef.current)
        setKitName(kitRef.current)
        audioController.playTone(kitRef.current === 'swift' ? 560 : kitRef.current === 'heavy' ? 330 : 440, 0.05, 'square', 0.04)
    }, [])

    // #10967 item 4: track the sm boundary so the pill dock can move per
    // breakpoint (the gate pins one literal base rem — see the wrapper below).
    useEffect(() => {
        if (typeof matchMedia !== 'function') return undefined
        const mq = matchMedia('(min-width: 640px)')
        const on = (e) => setWide(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.archeryStage = '1'
        canvas.width = PXW; canvas.height = PXH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        const bg = document.createElement('canvas')
        bg.width = PXW; bg.height = PXH
        const bgx = bg.getContext('2d')
        bgx.imageSmoothingEnabled = false
        let bgDirty = true

        let arenaIdx = 0
        let gs = makeGame(buildArena(0), { kit1: kitRef.current })
        let mode = '1p'
        let raf = 0, last = 0, acc = 0
        let toast = 0, toastMsg = ''
        // #10967 item 3: the status-flash band. Heat/cool used to share the
        // announcement row, so "THE ARENA HEATS UP" fired right after
        // "PLAYER 1 HITS!" cut the hit off (and vice versa). Two bands, two
        // countdowns — neither can cut the other off.
        let fbToast = 0, fbMsg = '', fbTint = ''
        const held = new Set()
        let demo = null, demoG = null, demoBy = null

        // #2314 climb juice: the world must SAY the climb happened. Every
        // effect is DERIVED from the sim's own transitions (the sim stays
        // pure — it never knows a puff exists):
        //   land:    air -> grounded; the fall is measured from the air's top,
        //            so a one-row step lands true. Puff ring at the feet,
        //            squash, and a thud whose pitch drops with the fall.
        //   take-off: grounded -> air on a jump press — a stretch.
        //   head-bump: a jump press that CANNOT leave the ground. The sim's
        //            'jump' event only fires on success, so a wasted press is
        //            derived from the input: one dull tock per airtime,
        //            latched, so a held key doesn't rattle.
        // Dust ages in WORLD time (per sim tick): it freezes on pause, like
        // the stone.
        const puffs = []            // {x, y, r, age, life, ash?}
        const home = []            // #2385 dryout: a shaft flying back to its quiver {sx, sy, owner, t}
        const squash = [0, 0]       // sim ticks: >0 land squash, <0 take-off stretch
        const airTop = [null, null]
        const prevGrounded = [true, true]
        const prevAlive = [true, true]
        const airPress = [false, false]
        let landCount = 0, blockCount = 0
        let warnLatch = 0          // #2385 last telegraph note rung this dry spell
        let warnNotes = 0, dryFx = 0 // receipts: notes rung, dryout FX spawned
        // #2565 KILL JUICE. A hit must pay like TowerFall: the board flinches.
        // All derived-only — the sim and its hashes never know:
        //   hit-stop: the fixed-step accumulator holds ~3 frames, so the world
        //             pauses on the blow (the commands stream is untouched —
        //             ticks are delayed, never skipped or added);
        //   shake:    every paint offset along a stepped table (no Math.random,
        //             so a capture stays reproducible frame-for-frame);
        //   burst:    the victim's fall spot blooms in rings tinted with the
        //             victim's seat colour + a low THUD under the existing crack.
        // killFx is the receipt the browser harness grades.
        const SHAKE_PAT = [[0, 3], [-2, -2], [3, -1], [-3, 2], [2, 3], [-1, -3], [3, 1], [-2, 2]]
        // #12982 the corpse's life in SIM ticks: topple away from the shooter,
        // lie squashed, fade. Off the SIM tick like every ember (pause freezes
        // it with the stone); paint-only, so the replay hashes never see it.
        const FALL_TOPPLE = 8, FALL_LIE = 14, FALL_FADE = 8
        const FALL_TOTAL = FALL_TOPPLE + FALL_LIE + FALL_FADE
        let shake = 0            // paint frames of flinch remaining
        let hitstop = 0          // sim-ms the accumulator holds
        let ceremony = 0         // #2565 item 3: ms of duel ceremony left (world holds)
        let stageMs = 0          // #10967 item 5: ms of ground-card hold left (world holds)
        // #10967 item 5 ground-card receipts: the announce sweep rung, the
        // subline landed, the release beat fired. The browser harness grades
        // these the way it grades the ceremony's.
        let stageName = 0, stageSub = 0, stageBeat = 0
        let killFx = 0           // receipts: kills that made the board flinch
        // #12982 the corpses: every kill leaves a body — the victim topples and
        // lies where it fell instead of blinking out of existence. Shell state,
        // hashed off the SIM tick; the sim and its replay hashes never see it.
        let falls = []           // { x, y, color, dir, born }
        let fallCount = 0        // receipts: corpses spawned
        const seatLoose = [0, 0] // #2565 receipts: looses counted per seat (the pitch split is readable by ear)
        // #2565 item 3 duel ceremony receipts: pings rung (P1 then P2) and the
        // DRAW beat landed. The browser harness grades these + the painted chips.
        const seatPing = [0, 0]
        let drawBeat = 0
        // #10967 item 1: the arena's sustained bed — night wind through the
        // lists + the four sconces' crackle. Shell state only, never enters
        // gs (#2863's law): the bed reads the sim's tick and freezes with it.
        let bedTick = -1          // last sim tick the crackle scheduler saw
        let bedBucket = -1        // last 8-tick bucket graded for sparks

        const resetJuice = () => {
            puffs.length = 0
            home.length = 0
            for (let i = 0; i < 2; i++) {
                squash[i] = 0; airTop[i] = null
                prevGrounded[i] = true; prevAlive[i] = true; airPress[i] = false
                seatLoose[i] = 0
            }
            landCount = 0; blockCount = 0
            warnLatch = 0
            killFx = 0; shake = 0; hitstop = 0
            falls.length = 0; fallCount = 0 // #12982 a stale corpse never rides into the next round
            ceremony = 0; seatPing[0] = 0; seatPing[1] = 0; drawBeat = 0
            stageMs = 0; stageName = 0; stageSub = 0; stageBeat = 0 // #10967 item 5: a stale card never rides into the next round
            fbToast = 0 // #10967 item 3: a stale heat/cool flash never rides into the next round
        }

        const detectJuice = (in1, in2) => {
            for (const u of puffs) u.age++
            while (puffs.length && puffs[0].age >= puffs[0].life) puffs.shift()
            for (const hz of home) hz.t++
            while (home.length && home[0].t >= HOME_LIFE) home.shift()
            // #2385 the heat telegraph: two rising notes across the last two
            // seconds of the cool dry spell, rung off the sim's own stamps so
            // pause freezes the warning with the stone. A hit (dry snaps back)
            // re-arms the latch; once HOT the rumble owns the voice.
            const dry = gs.tick - gs.lastHit
            const ws = heatWarnStep(dry)
            if (dry <= CFG.heatTicks - CFG.heatWarnLead) warnLatch = 0
            if (ws > warnLatch) {
                warnLatch = ws
                warnNotes++
                audioController.playTone(ws === 1 ? 240 : 320, 0.07 + ws * 0.02, 'triangle', 0.03)
            }
            for (let i = 0; i < 2; i++) {
                const p = gs.p[i]
                const inp = [in1, in2][i]
                if (squash[i] > 0) squash[i]--
                else if (squash[i] < 0) squash[i]++
                if (!p.alive || !prevAlive[i]) {
                    prevAlive[i] = p.alive; prevGrounded[i] = p.grounded; airPress[i] = false
                    continue
                }
                if (!prevGrounded[i] && p.grounded) {
                    const drop = airTop[i] != null ? p.y - airTop[i] : 0
                    landCount++
                    if (drop >= 12) {
                        puffs.push({ x: p.x, y: p.y + 8, r: 4 + Math.min(8, drop * 0.12), age: 0, life: 42 })
                        squash[i] = 6
                        // the thud: a harder fall drops the pitch and holds it longer
                        const d = Math.min(drop, 96)
                        audioController.playTone(150 - (d - 8) * 0.7, 0.05 + d * 0.0004, 'sine', 0.05 + d * 0.0003)
                    }
                    airTop[i] = null
                } else if (!p.grounded) {
                    if (prevGrounded[i] && inp && inp.my > 0) squash[i] = -5 // take-off
                    airTop[i] = Math.min(airTop[i] ?? p.y, p.y)
                }
                if (inp && inp.my > 0 && !prevGrounded[i] && !p.grounded && !airPress[i]) {
                    blockCount++
                    airPress[i] = true
                    if (squash[i] >= 0) squash[i] = -3
                    audioController.playTone(90, 0.04, 'sine', 0.035) // dull tock against stone
                }
                if (p.grounded) airPress[i] = false
                prevAlive[i] = true
                prevGrounded[i] = p.grounded
            }
        }

        const say = (m) => { toastMsg = m; toast = 110 }
        // #10967 item 3: the arena's status flashes (heat/cool) speak on their
        // own band below the announcements — same 110-tick law, same pause
        // freeze, but a flash never overwrites a hit or a round call, and a
        // fresh call never cuts a flash off mid-read.
        const flash = (m, tint) => { fbMsg = m; fbToast = 110; fbTint = tint || '' }

        // #3873 art pass — the night vault: deterministic hash (no Math.random)
        // so captures stay reproducible. Stars, moon, distant battlements and
        // per-cell shade variance all derive from (x, y) — the same arena
        // always looks the same. Painted once per arena into the cached `bg`
        // canvas; gameplay, sim and replay hashes never see it.
        const hash2 = (x, y) => {
            let h = (x * 374761393 + y * 668265263) ^ 0x9e3779b9
            h = Math.imul(h ^ (h >>> 13), 1274126177) ^ (h >>> 16)
            return (h >>> 0) / 4294967296
        }

        const paintBg = (g) => {
            // sky: deep zenith down to a warm haze at the horizon
            const grd = bgx.createLinearGradient(0, 0, 0, PXH)
            grd.addColorStop(0, '#070912')
            grd.addColorStop(0.55, '#111731')
            grd.addColorStop(0.82, '#251e3a')
            grd.addColorStop(1, '#1a1226')
            bgx.fillStyle = grd
            bgx.fillRect(0, 0, PXW, PXH)

            // #6812 art pass — the sky reads as a PLACE, not an empty void:
            // ~110 stars across the upper sky, tiered by brightness (faint 1 px
            // dust, a mid tier, and a handful of bright 2 px stars), so the
            // mid-field has a textured ceiling instead of a flat fill. All
            // hashed — never wall-clock, never random.
            for (let i = 0; i < 110; i++) {
                const sx = hash2(i, 11) * PXW
                const sy = hash2(i, 23) * PXH * 0.72
                const r = hash2(i, 37)
                if (r < 0.72) {
                    // faint 1 px star
                    const a = 0.16 + r * 0.42
                    bgx.fillStyle = 'rgba(226, 232, 248, ' + a.toFixed(2) + ')'
                    bgx.fillRect(sx | 0, sy | 0, 1, 1)
                } else if (r < 0.92) {
                    // mid 1 px star, brighter
                    const a = 0.40 + (r - 0.72) * 1.6
                    bgx.fillStyle = 'rgba(226, 232, 248, ' + a.toFixed(2) + ')'
                    bgx.fillRect(sx | 0, sy | 0, 1, 1)
                } else {
                    // bright 2 px star with a soft cross-shine
                    const a = 0.72 + (r - 0.92) * 2.2
                    bgx.fillStyle = 'rgba(226, 232, 248, ' + a.toFixed(2) + ')'
                    bgx.fillRect(sx | 0, sy | 0, 2, 2)
                    bgx.fillStyle = 'rgba(226, 232, 248, ' + (a * 0.35).toFixed(3) + ')'
                    bgx.fillRect((sx | 0) - 1, (sy | 0) + 1, 1, 1)
                    bgx.fillRect((sx | 0) + 2, (sy | 0) + 1, 1, 1)
                    bgx.fillRect((sx | 0) + 1, (sy | 0) - 1, 1, 1)
                    bgx.fillRect((sx | 0) + 1, (sy | 0) + 2, 1, 1)
                }
            }
            // one soft diagonal haze band — the sky carries a wash, not a ramp
            const wash = bgx.createLinearGradient(0, 0, PXW, PXH)
            wash.addColorStop(0, 'rgba(120, 140, 200, 0)')
            wash.addColorStop(0.55, 'rgba(120, 140, 200, 0.05)')
            wash.addColorStop(1, 'rgba(120, 140, 200, 0)')
            bgx.fillStyle = wash
            bgx.fillRect(0, 0, PXW, PXH)

            // moon, upper right: soft halo + crescent cut out of the disc.
            // Bigger and warmer than before — the old 7 px disc read as a
            // dark eclipse (the cut was the sky's own colour). Now the dark
            // side is a warm-shadow navy so the lit sliver reads as moonlight.
            const mx = PXW * 0.8, my = PXH * 0.2
            // #10923: stepped halo — 4 alpha tiers with a checker-dithered seam,
            // pre-rendered; the smooth radial was airbrush on a pixel sky.
            bgx.drawImage(poolSprite('255,236,200', 34, 0.55, 4), (mx - 34) | 0, (my - 34) | 0)
            bgx.fillStyle = '#f5e7c8'
            bgx.beginPath(); bgx.arc(mx, my, 9, 0, Math.PI * 2); bgx.fill()
            bgx.fillStyle = '#161c33'
            bgx.beginPath(); bgx.arc(mx + 4.6, my - 2.6, 8.1, 0, Math.PI * 2); bgx.fill()
            // one crater dot on the lit sliver so the disc has a body
            bgx.fillStyle = 'rgba(168, 148, 108, 0.55)'
            bgx.fillRect((mx - 3) | 0, (my + 2) | 0, 2, 2)
            bgx.fillStyle = 'rgba(168, 148, 108, 0.35)'
            bgx.fillRect((mx - 5) | 0, (my - 1) | 0, 1, 1)

            // #6177 art pass — the horizon was a murk: one ridge at
            // rgba(24,28,50) against a #251e3a sky read as nothing, so the
            // depth layer the frame was supposed to carry never landed. Now
            // two legible layers with silhouette logic (light from above, the
            // same as the stone bevels): a FAR ridge lifted a step above the
            // sky with a moonlit rim on every crenel, and a NEAR ridge darker,
            // taller and in front, with a hashed lit window or two for life.
            const horizon = PXH * 0.86
            bgx.fillStyle = '#2b3152'
            let cx = 4, ti = 0
            while (cx < PXW - 10) {
                const tw = 12 + hash2(ti, 7) * 18
                const th = 8 + hash2(ti, 9) * 16
                bgx.fillRect(cx, horizon - th, tw, th)
                bgx.fillStyle = '#454f78'
                for (let tx = cx; tx < cx + tw; tx += 6) bgx.fillRect(tx, horizon - th - 1, 3, 1)
                for (let tx = cx + 2; tx < cx + tw - 4; tx += 6) bgx.fillRect(tx, horizon - th - 3, 3, 3)
                // #6812 art pass — a warm dot inside the FAR ridge towers:
                // the far layer reads as a lit skyline, not flat silhouettes.
                if (hash2(ti, 41) > 0.45) {
                    bgx.fillStyle = 'rgba(255, 190, 110, 0.5)'
                    bgx.fillRect(cx + 2 + ((hash2(ti, 43) * (tw - 4)) | 0),
                        horizon - th + 2 + ((hash2(ti, 47) * (th - 4)) | 0), 1, 2)
                    bgx.fillStyle = '#2b3152'
                }
                bgx.fillStyle = '#2b3152'
                cx += tw + 8 + hash2(ti, 13) * 16
                ti++
            }
            bgx.fillStyle = '#161b32'
            cx = 0, ti = 100
            while (cx < PXW) {
                const tw = 16 + hash2(ti, 7) * 22
                const th = 14 + hash2(ti, 9) * 18
                bgx.fillRect(cx, horizon - th + 5, tw, th)
                for (let tx = cx + 3; tx < cx + tw - 5; tx += 7) bgx.fillRect(tx, horizon - th + 2, 4, 3)
                // #12012 art pass — the NEAR ridge was a void: #161b32 with no
                // rim read as a hole across the lower third, not architecture.
                // Same silhouette logic as the stone bevels (light from above):
                // a moonlit rim step on every crenel top and bump, plus one
                // hashed lifted tone inside the mass so it reads as built
                // stone at play scale. Still the darkest layer — depth holds.
                bgx.fillStyle = '#39426a'
                bgx.fillRect(cx, horizon - th + 5, tw, 1)
                for (let tx = cx + 3; tx < cx + tw - 5; tx += 7) bgx.fillRect(tx, horizon - th + 1, 4, 1)
                // #12918 art pass — the rim lit the top but the mass below was
                // still a flat slab: at play scale the NEAR ridge read as a
                // hole, not architecture. Masonry body: a lifted course under
                // the rim cut by darker joints, then hashed brick faces below
                // it, so the mass reads as laid stone. New tones stay under the
                // FAR ridge's body tone, so depth holds.
                bgx.fillStyle = '#232b4a'
                bgx.fillRect(cx + 1, horizon - th + 6, tw - 2, 1)
                bgx.fillStyle = '#10142a'
                for (let tx = cx + 3; tx < cx + tw - 5; tx += 7) bgx.fillRect(tx, horizon - th + 6, 1, 2)
                bgx.fillStyle = '#1d2440'
                for (let tx = cx + 2; tx < cx + tw - 6; tx += 9) {
                    if (hash2(ti, 59 + tx) > 0.4) bgx.fillRect(tx, horizon - th + 8, 5, 2)
                }
                if (hash2(ti, 53) > 0.4) {
                    bgx.fillStyle = '#1d2440'
                    bgx.fillRect(cx + 2, horizon - th + 8, tw - 4, 3)
                }
                bgx.fillStyle = '#161b32'
                if (hash2(ti, 29) > 0.55) {
                    bgx.fillStyle = 'rgba(255, 190, 110, 0.55)'
                    bgx.fillRect(cx + 3 + ((hash2(ti, 31) * (tw - 8)) | 0),
                        horizon - th + 9 + ((hash2(ti, 33) * (th - 12)) | 0), 2, 2)
                    bgx.fillStyle = '#161b32'
                }
                cx += tw + 4 + hash2(ti, 13) * 10
                ti++
            }

            // #6177 mist: three soft bands between ridge and floor so the mid
            // field is air with depth, not one smooth ramp (ART.md bar 3).
            const mist = (y0, y1, col, a) => {
                const mg = bgx.createLinearGradient(0, y0, 0, y1)
                mg.addColorStop(0, 'rgba(' + col + ', 0)')
                mg.addColorStop(0.5, 'rgba(' + col + ', ' + a + ')')
                mg.addColorStop(1, 'rgba(' + col + ', 0)')
                bgx.fillStyle = mg
                bgx.fillRect(0, y0, PXW, y1 - y0)
            }
            // #6812 art pass — the three bands rose ~50% on alpha and gained
            // air: they were grid lines at 0.07-0.09 alpha that read as nothing.
            // A faint fourth band softens the ledge shadows below.
            mist(PXH * 0.34, PXH * 0.52, '96, 116, 168', 0.11)
            mist(PXH * 0.50, PXH * 0.68, '120, 104, 158', 0.12)
            mist(PXH * 0.64, PXH * 0.82, '168, 120, 120', 0.10)
            mist(PXH * 0.76, PXH * 0.92, '150, 110, 120', 0.06)

            // #4362 stone that reads at a glance: runs of solid cells merge
            // into one masonry mass — bevels and shadows are painted ONLY at
            // the mass's air boundary, never at interior seams.
            const solidAt = (x, y) => (x < 0 || x >= g.W || y < 0 || y >= g.H
                ? true : g.grid[y * g.W + x] === 1)
            for (let y = 0; y < g.H; y++) {
                for (let x = 0; x < g.W; x++) {
                    if (g.grid[y * g.W + x] !== 1) continue
                    const px = x * CW, py = y * CW
                    const r = hash2(x, y)
                    // four stone tones, lifted a step so ledges separate
                    // from the night sky behind them. #8509 art pass: the old
                    // four sat inside one narrow dark band and read as a flat
                    // mass at play distance — widen the spread and give two
                    // tones a warm cast against the cool pair, so laid cells
                    // tell apart at a glance (ART.md bar 3, one stroke language)
                    bgx.fillStyle = r < 0.28 ? '#323a51' : r < 0.55 ? '#3f4a67' : r < 0.8 ? '#535e7b' : '#4b4757'
                    bgx.fillRect(px, py, CW, CW)
                    // #5797 art pass — masonry, not flat fills (ART.md bar 3):
                    // two 12 px brick courses per block, a recessed mortar line
                    // between them with a catch-light under it, and a
                    // half-brick-offset vertical joint per course. Courses
                    // align across every cell so the wall reads as one laid
                    // mass; joints offset by course parity so the bond runs,
                    // and every offset is hashed off the course index —
                    // deterministic, never crawling. Mortar is texture: the
                    // air-boundary bevels below stay the only light and shade
                    // (#4362's law). #8509: the recess and the catch-light were
                    // sub-threshold at 1x — deepen both so courses read.
                    const course = y * 2
                    bgx.fillStyle = 'rgba(12, 15, 26, 0.58)'
                    bgx.fillRect(px, py + 11, CW, 1)
                    bgx.fillRect(px, py + 23, CW, 1)
                    const jo = course % 2 ? 20 : 8
                    bgx.fillRect(px + jo, py, 1, 11)
                    bgx.fillRect(px + (jo === 8 ? 20 : 8), py + 12, 1, 12)
                    bgx.fillStyle = 'rgba(150, 165, 200, 0.16)'
                    bgx.fillRect(px, py, CW, 1)
                    bgx.fillRect(px, py + 12, CW, 1)
                    if (r < 0.5) {
                        // dark speckle, seeded — grain, never random
                        bgx.fillStyle = 'rgba(0,0,0,0.38)'
                        bgx.fillRect(px + 3 + ((r * 60) | 0) % (CW - 6), py + 3 + ((r * 93) | 0) % (CW - 6), 2, 1)
                        bgx.fillStyle = 'rgba(0,0,0,0.30)'
                        bgx.fillRect(px + 2 + ((r * 137) | 0) % (CW - 4), py + 6 + ((r * 179) | 0) % (CW - 8), 1, 2)
                    }
                    if (r > 0.33) {
                        // a single warm fleck
                        bgx.fillStyle = 'rgba(255, 214, 130, 0.16)'
                        bgx.fillRect(px + 2 + ((r * 47) | 0) % (CW - 5), py + 2 + ((r * 71) | 0) % (CW - 5), 1, 2)
                    }
                    // boundary bevels — cap where light falls, shade under
                    if (!solidAt(x, y - 1)) {
                        // #12012 art pass — the cap-lit lip read one step below
                        // the body tone at play scale; lifted one step in the
                        // same cool blue-grey family so the above-light reads.
                        bgx.fillStyle = '#707da6'
                        bgx.fillRect(px, py, CW, 3)
                        bgx.fillStyle = '#8b99c0'
                        bgx.fillRect(px, py, CW, 1)
                    }
                    if (!solidAt(x, y + 1)) {
                        bgx.fillStyle = '#1c2133'
                        bgx.fillRect(px, py + CW - 3, CW, 3)
                        // soft drop shadow hanging under the ledge lip
                        bgx.fillStyle = 'rgba(6, 8, 18, 0.35)'
                        bgx.fillRect(px + 1, py + CW, CW - 2, 2)
                    }
                    if (!solidAt(x - 1, y)) {
                        bgx.fillStyle = '#525d7c'
                        bgx.fillRect(px, py + 1, 2, CW - 2)
                    }
                    if (!solidAt(x + 1, y)) {
                        bgx.fillStyle = '#181d2e'
                        bgx.fillRect(px + CW - 2, py, 2, CW)
                    }
                }
            }

            // #6177 decor — the arena is a PLACE now, not a void with slabs.
            // Two house banners hang from the roof course (desaturated to the
            // night palette; the bg layer sits behind everything that plays),
            // and four sconces bracket the side walls with a warm pool on the
            // stone. The flames themselves flicker in paint(), off the SIM tick.
            const banner = (bx, by, cloth, dark) => {
                bgx.fillStyle = '#23283c'
                bgx.fillRect(bx - 2, by, 18, 2)
                bgx.fillStyle = cloth
                bgx.beginPath()
                bgx.moveTo(bx, by + 2)
                bgx.lineTo(bx + 14, by + 2)
                bgx.lineTo(bx + 14, by + 28)
                bgx.lineTo(bx + 7, by + 21)
                bgx.lineTo(bx, by + 28)
                bgx.closePath()
                bgx.fill()
                bgx.fillStyle = dark
                bgx.fillRect(bx + 10, by + 2, 4, 24)
                bgx.fillStyle = 'rgba(255, 236, 200, 0.10)'
                bgx.fillRect(bx, by + 2, 14, 1)
            }
            banner(6 * CW + 5, CW, '#7e3540', '#5a2730')
            banner(13 * CW + 5, CW, '#2f6b7a', '#22505c')
            const sconce = (sx, sy) => {
                // #10923: stepped warm pool (5 tiers, checker-dithered seams) —
                // the light sits ON the masonry as pixels, not pasted over it.
                // #12012: 0.16 was sub-threshold at play scale — the pool read
                // as a faint ring, not light ON the masonry (#8509's law).
                bgx.drawImage(poolSprite('255,170,80', 34, 0.26), sx - 34, sy - 34)
                bgx.fillStyle = '#23283c'
                bgx.fillRect(sx - 2, sy + 2, 5, 6)
                bgx.fillStyle = '#3a3f58'
                bgx.fillRect(sx - 3, sy - 1, 7, 3)
            }
            for (const [sx, sy] of TORCH_PTS) sconce(sx, sy)

            // #12012 art pass — the floor glow was a smooth airbrush gradient
            // hanging in the AIR: the one stroke language #10923 retired ("the
            // light is pixel too — stepped dithered pools replace the airbrush
            // radials"). Now four stepped dithered pools sit ON the floor
            // stone, one under each sconce column, so the torch warmth lands
            // where the duel is played instead of stopping at the side walls.
            for (const [sx] of TORCH_PTS) {
                bgx.drawImage(poolSprite('255, 170, 80', 26, 0.22, 4, 2), (sx - 26) | 0, (PXH - CW - 22) | 0)
            }

            // vignette — corners darken, the arena stays centered
            const vg = bgx.createRadialGradient(PXW / 2, PXH * 0.45, PXH * 0.32, PXW / 2, PXH * 0.45, PXW * 0.74)
            vg.addColorStop(0, 'rgba(0,0,0,0)')
            vg.addColorStop(1, 'rgba(0,0,0,0.28)')
            bgx.fillStyle = vg
            bgx.fillRect(0, 0, PXW, PXH)
            bgDirty = false
        }

        const drawArrowShape = (c, x, y, ang, dim, hot, t = 0, owner = -1) => {
            c.save()
            c.translate(x, y); c.rotate(ang)
            c.strokeStyle = hot ? '#ff9a4a' : dim ? '#8a7a55' : '#e8d9a0'
            c.lineWidth = 2
            c.beginPath(); c.moveTo(-8, 0); c.lineTo(6, 0); c.stroke()
            c.fillStyle = hot ? '#ff4a1e' : dim ? '#b9a06a' : '#ffd23e'
            c.beginPath(); c.moveTo(8, 0); c.lineTo(3, -3); c.lineTo(3, 3); c.closePath(); c.fill()
            // #2565 fletching: two tail barbs in the OWNER's colour (the same
            // red/cyan the quiver bars use) — at 8 px the originals' arrows
            // still read fletched, and a stuck shaft says whose it is at a
            // glance. Painted at any dim/hot state: ownership survives the fire.
            if (owner === 0 || owner === 1) {
                c.strokeStyle = owner === 0 ? '#ff5d6c' : '#4ad7ff'
                c.lineWidth = 1
                c.beginPath(); c.moveTo(-8, 0); c.lineTo(-4.5, -2.6); c.stroke()
                c.beginPath(); c.moveTo(-8, 0); c.lineTo(-4.5, 2.6); c.stroke()
            }
            if (hot) {
                // #2377 an ember on a burning shaft: a spark that hops
                // between spots driven by the shaft's cell and the SIM tick
                // — never by wall-clock, so pause freezes the fire like the
                // stone.
                const k = Math.floor(x + y + t) % 3
                c.fillStyle = k === 0 ? '#ffd23e' : '#ff7a2e'
                c.fillRect(1, -5 - k, 1, 1)
                c.fillRect(-4 + k, -4, 1, 1)
            }
            c.restore()
        }

        // #5303 art pass — the archer wears a body, not two blocks: one shade
        // tone per seat colour (legs, far-side column, bow arm), a shared dark
        // for visor and belt, leather for the quiver. Original code art only.
        const ARCHER_DARK = '#141a2e'
        const ARCHER_SHADE = { '#ff5d6c': '#93323f', '#4ad7ff': '#2a7d9d' }
        // #7327 art pass — a top-light rim per seat tone (moonlight from above):
        // the torso and head read as volumes, not flat blocks at play distance.
        const ARCHER_LIGHT = { '#ff5d6c': '#ff98a2', '#4ad7ff': '#9feaff' }
        const drawArcher = (c, p, color, sq, tick = 0) => {
            if (!p.alive) return
            if (p.invuln > 0 && Math.floor(p.invuln / 4) % 2) return
            // #2314 squash on land, stretch on take-off — around the FEET, so
            // the archer pushes into the stone instead of floating
            const k = sq > 0 ? sq / 6 : sq < 0 ? -sq / 5 : 0
            const sy = sq > 0 ? 1 - 0.22 * k : 1 + 0.18 * k
            const sx = 2 - sy
            c.save()
            c.translate(p.x, p.y + 8)
            c.scale(sx, sy)
            const face = p.face >= 0 ? 1 : -1
            const shade = ARCHER_SHADE[color] || ARCHER_DARK
            const light = ARCHER_LIGHT[color] || '#f2f5ff'
            // #7327 idle breath — a 2-frame chest rise off the SIM tick while
            // standing still: the frozen pose gets life, and the ember law
            // holds (deterministic, pause freezes it with the stone).
            const br = p.grounded && Math.abs(p.vx) <= 0.2 && !p.firing
                ? (Math.floor(tick / 15) % 2 ? -1 : 0) : 0
            // Walk cycle: four phases off the SIM tick — stride, pass, stride,
            // pass — deterministic, so a paused arena freezes the legs with the
            // stone (the ember law). Stride SPLITS the legs (a sliding merged
            // column read as one leg); pass draws them together under the body.
            // Airborne tucks them instead: front leg up, rear leg trailing.
            const ph = p.grounded && Math.abs(p.vx) > 0.2 ? Math.floor(tick / 4) % 4 : -1
            c.fillStyle = shade
            if (!p.grounded) {
                c.fillRect(1, -5, 3, 5)
                c.fillRect(-4, -4, 3, 4)
            } else if (ph === 1 || ph === 3) {
                c.fillRect(-2, -5, 4, 5)
            } else {
                const s = ph === 0 ? 2 : -2
                c.fillRect(s - 4, -5, 3, 5)
                c.fillRect(s + 1, -5, 3, 5)
            }
            // torso + far-side shade column + belt — the whole upper body
            // rides the breath (#7327)
            c.save()
            c.translate(0, br)
            c.fillStyle = color
            c.fillRect(-5, -14, 10, 10)
            c.fillStyle = light
            c.fillRect(-5, -14, 10, 1)
            c.fillStyle = shade
            c.fillRect(face > 0 ? 2 : -5, -14, 3, 10)
            c.fillRect(-5, -7, 10, 2)
            // head, visor slit on the facing side, glint at its front edge
            c.fillStyle = color
            c.fillRect(-4, -21, 8, 7)
            c.fillStyle = light
            c.fillRect(-4, -21, 8, 1)
            c.fillStyle = ARCHER_DARK
            c.fillRect(face > 0 ? 0 : -4, -19, 4, 2)
            c.fillStyle = '#f2f5ff'
            c.fillRect(face > 0 ? 3 : -3, -19, 1, 1)
            // back quiver (opposite the facing) with owner-coloured fletching
            const qx = face > 0 ? -8 : 5
            // #10289 art pass — the leather joins the #7327 volume language the
            // torso, head and bow already speak: a moonlit rim on top and a
            // shade column on the torso-side edge (the body shadows it), so the
            // quiver reads as a hung cylinder, not the flat brown slab it was.
            c.fillStyle = '#6d4a2c'
            c.fillRect(qx, -13, 3, 7)
            c.fillStyle = '#9c6b3d'
            c.fillRect(qx, -13, 3, 1)
            c.fillStyle = '#452c16'
            c.fillRect(face > 0 ? qx + 2 : qx, -12, 1, 6)
            c.strokeStyle = color
            c.lineWidth = 1
            c.beginPath(); c.moveTo(qx + 1, -13); c.lineTo(qx + 1 - face * 2, -17); c.stroke()
            c.beginPath(); c.moveTo(qx + 1, -13); c.lineTo(qx + 1 - face, -18); c.stroke()
            // curved bow: limbs bulge toward the aim, string nocks back with
            // charge; bow arm to the grip, string arm to the nock while drawn
            const m = Math.hypot(p.aimX, p.aimY) || 1
            const ax = p.aimX / m, ay = p.aimY / m
            const bx = ax * 9, by = ay * 9 - 9
            const tx = -ay * 6, ty = ax * 6
            // #7327 the bow reads as a held object: dark under-limb, lit top
            // limb, leather grip at the hand — not a stray tan stick
            c.strokeStyle = '#6b4526'
            c.lineWidth = 3
            c.beginPath()
            c.moveTo(bx + tx, by + ty)
            c.quadraticCurveTo(bx + ax * 4, by + ay * 4, bx - tx, by - ty)
            c.stroke()
            c.strokeStyle = '#d9a066'
            c.lineWidth = 1
            c.beginPath()
            c.moveTo(bx + tx, by + ty)
            c.quadraticCurveTo(bx + ax * 4, by + ay * 4, bx - tx, by - ty)
            c.stroke()
            c.strokeStyle = '#4a3922'
            c.lineWidth = 3
            c.beginPath()
            c.moveTo(bx + ax * 2 + tx * 0.3, by + ay * 2 + ty * 0.3)
            c.lineTo(bx + ax * 2 - tx * 0.3, by + ay * 2 - ty * 0.3)
            c.stroke()
            const pull = p.firing && p.charge > 0.02 ? p.charge * 7 : 0
            c.strokeStyle = '#f2f5ff'
            c.lineWidth = 1
            c.beginPath()
            c.moveTo(bx + tx, by + ty)
            if (pull) c.lineTo(bx - ax * pull, by - ay * pull)
            c.lineTo(bx - tx, by - ty)
            c.stroke()
            c.strokeStyle = shade
            c.lineWidth = 2
            c.beginPath(); c.moveTo(face * 2, -11); c.lineTo(bx, by); c.stroke()
            if (pull) {
                c.beginPath(); c.moveTo(-face * 2, -11); c.lineTo(bx - ax * pull, by - ay * pull); c.stroke()
                // #7327 the nocked shaft: the draw verb is visible before the
                // release — shaft along the aim, gold head, owner-coloured barbs
                c.strokeStyle = '#e8d9a0'
                c.lineWidth = 1
                c.beginPath()
                c.moveTo(bx - ax * pull, by - ay * pull)
                c.lineTo(bx + ax * 6, by + ay * 6)
                c.stroke()
                c.fillStyle = '#ffd23e'
                c.beginPath()
                c.moveTo(bx + ax * 9, by + ay * 9)
                c.lineTo(bx + ax * 6 - ay * 2.5, by + ay * 6 + ax * 2.5)
                c.lineTo(bx + ax * 6 + ay * 2.5, by + ay * 6 - ax * 2.5)
                c.closePath()
                c.fill()
                c.strokeStyle = color
                c.beginPath()
                c.moveTo(bx - ax * pull, by - ay * pull)
                c.lineTo(bx - ax * (pull + 2) - ay * 2, by - ay * (pull + 2) + ax * 2)
                c.stroke()
                c.beginPath()
                c.moveTo(bx - ax * pull, by - ay * pull)
                c.lineTo(bx - ax * (pull + 2) + ay * 2, by - ay * (pull + 2) - ax * 2)
                c.stroke()
            }
            if (p.firing && p.charge > 0.02) {
                c.fillStyle = '#ffd23e'
                c.fillRect(-10, -28, Math.max(2, p.charge * 20), 3)
            }
            c.restore()
            c.restore()
        }

        const paint = () => {
            const g = screenRef.current === 'attract' && demoG ? demoG : gs
            const play = screenRef.current === 'play'
            if (bgDirty) paintBg(g)
            ctx.clearRect(0, 0, PXW, PXH)
            // #2565 kill flinch: shift the whole board along the stepped table
            // (deterministic — no Math.random — so captures stay reproducible).
            const fl = shake > 0 ? SHAKE_PAT[(SHAKE_PAT.length - shake) % SHAKE_PAT.length] : null
            if (fl) ctx.setTransform(1, 0, 0, 1, fl[0], fl[1])
            ctx.drawImage(bg, 0, 0)
            // #6177 torch flames: the sconce brackets are stone-side, the fire is
            // alive — a wobble pixel and a breathing glow, both hashed off the SIM
            // tick (never wall-clock), so pause freezes the flame with the stone,
            // the same law the burning cover follows.
            for (let i = 0; i < 4; i++) {
                const [tx, ty] = TORCH_PTS[i]
                const fl = hash2(i * 31 + 5, g.tick >> 2)
                const fl2 = hash2(i * 57 + 11, (g.tick >> 2) + 1)
                // #10923: the breathing glow is one of three pre-rendered
                // stepped-brightness tiers blitted 1:1 — same hash, same
                // freeze-on-pause, one drawImage instead of a live gradient.
                const tier = fl < 0.34 ? 0 : fl < 0.67 ? 1 : 2
                ctx.drawImage(poolSprite('255,170,80', 30, 0.10 + tier * 0.025), tx - 30, ty - 32)
                const h = 4 + Math.floor(fl * 3)
                const wx = Math.floor(fl2 * 3) - 1
                ctx.fillStyle = '#ff5d2e'
                ctx.fillRect(tx - 1 + wx, ty - h - 2, 2, 3)
                ctx.fillStyle = '#ff9a4a'
                ctx.fillRect(tx - 2, ty - h, 4, h)
                ctx.fillStyle = '#ffd23e'
                ctx.fillRect(tx - 1, ty - 3, 2, 4)
            }
            // #2314 landing dust: a ring that widens and thins at the feet.
            // #2385 ash: a smaller, sootier puff for a rotting shaft.
            if (play) {
                for (let i = puffs.length - 1; i >= 0; i--) {
                    const u = puffs[i]
                    if (u.age >= u.life) { puffs.splice(i, 1); continue }
                    const t = u.age / u.life
                    // #5793 art pass — the ring reads as a poof, not a flat
                    // disc: a stroked rim carries the seat tint at full
                    // alpha (the fill shrinks soft behind it), and three
                    // spark pixels orbit the rim, hashed off (position, age)
                    // so a paused arena freezes the ring exactly like the stone.
                    const tint = u.tint || (u.ash ? '#a08a98' : '#c9d2e8')
                    const rad = u.r + t * 10
                    ctx.globalAlpha = (u.ash ? 0.42 : 0.85) * (1 - t)
                    ctx.strokeStyle = tint
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.arc(u.x, u.y - 2, rad, 0, Math.PI * 2)
                    ctx.stroke()
                    ctx.globalAlpha = (u.ash ? 0.2 : 0.3) * (1 - t)
                    ctx.fillStyle = u.ash ? '#8a7280' : (u.tint || '#b9c2d8')
                    ctx.beginPath()
                    ctx.arc(u.x, u.y - 2, rad * 0.66, 0, Math.PI * 2)
                    ctx.fill()
                    if (!u.ash) {
                        for (let s = 0; s < 3; s++) {
                            const h = hash2((u.x | 0) + s * 37, (u.age | 0) + s * 11)
                            const ang = h * Math.PI * 2
                            const rr = rad + 2 + h * 5
                            ctx.globalAlpha = 0.85 * (1 - t)
                            ctx.fillStyle = s === 2 ? '#fff3c9' : tint
                            ctx.fillRect(u.x + Math.cos(ang) * rr - 1.5, u.y - 2 + Math.sin(ang) * rr - 1.5, 3, 3)
                        }
                    }
                }
                // #2385 the fly-home: the rotted shaft arcs up toward the
                // owner's quiver bar (top edge of the canvas, where the HUD
                // draws it) and fades as it lands there.
                for (let i = home.length - 1; i >= 0; i--) {
                    const hz = home[i]
                    if (hz.t >= HOME_LIFE) { home.splice(i, 1); continue }
                    const k = hz.t / HOME_LIFE
                    const tx = hz.owner === 0 ? 26 : PXW - 26
                    const ty = 8
                    const px = hz.sx + (tx - hz.sx) * k
                    const py = hz.sy + (ty - hz.sy) * k - Math.sin(k * Math.PI) * 26
                    ctx.globalAlpha = 1 - k * 0.5
                    drawArrowShape(ctx, px, py, Math.atan2(ty - hz.sy, tx - hz.sx), true, false, g.tick, hz.owner)
                }
                ctx.globalAlpha = 1
            }
            const hot = g.heat
            for (const s of g.stuck) {
                const sx = (s.cell % g.W) * CW + CW / 2
                const sy = Math.floor(s.cell / g.W) * CW + CW / 2
                // #9411 seat: the sim sticks a shaft into the AIR cell beside
                // what it hit (sim.js: "floors stick one above the stone"), so
                // the contact plane is the cell edge along the flight angle —
                // 12 px from the centre — while the head tip only reaches 8 px
                // of shaft. A centred draw left every stuck arrow hovering
                // above its own hole. Slide the shaft 4 px along its own angle
                // (draw-only: cell, ledger and hash never move) so the head
                // lands on the stone and the dimple sits in the chip it made.
                const sa = s.ang || 0.6
                const ox = Math.cos(sa) * 4
                const oy = Math.sin(sa) * 4
                if (hot) {
                    // #2377 cover is burning out: the cell breathes an ember
                    // glow (brighter the closer the shaft is to rotting), the
                    // shaft rattles ±1 px and smoulders orange. Every term is
                    // sim-state only — cell, age, tick — so a paused arena
                    // freezes the fire with the stone.
                    const j = ((s.cell * 7 + g.tick * 5) % 3) - 1
                    const burn = Math.min(1, s.age / CFG.stuckTTL)
                    // #2385 the pulse ACCELERATES as the shaft nears death —
                    // a shape/time cue, not just a hue — and a crackle dither
                    // (dark 1×2 ticks, count ∝ burn, positions hashed off the
                    // cell so each cover cracks differently, crawling every
                    // 10 ticks) makes dying cover legible without any colour.
                    ctx.globalAlpha = 0.22 + 0.16 * Math.sin(g.tick * (0.35 + burn * 1.1) + s.cell) ** 2 + burn * 0.22
                    ctx.fillStyle = '#ff5a24'
                    ctx.fillRect(sx - CW / 2 + 3, sy - CW / 2 + 3, CW - 6, CW - 6)
                    ctx.globalAlpha = 0.85
                    ctx.fillStyle = '#2b0d05'
                    const cracks = 1 + Math.floor(burn * 3)
                    for (let k = 0; k < cracks; k++) {
                        const hx = (s.cell * 13 + k * 7 + Math.floor(g.tick / 10)) % (CW - 10)
                        const hy = (s.cell * 29 + k * 11 + Math.floor(g.tick / 10)) % (CW - 12)
                        ctx.fillRect(sx - CW / 2 + 5 + hx, sy - CW / 2 + 5 + hy, 1, 2)
                    }
                    ctx.globalAlpha = 1
                    drawArrowShape(ctx, sx + j + ox, sy - j + oy, sa, false, true, g.tick, s.owner)
                } else {
                    // #9411 art pass — a stuck arrow must read as TERRAIN, not a
                    // floating cross: the look page's one thing-that-gets-real-
                    // care is the board remembering every miss, but at play
                    // distance the dim shaft melted into the horizon haze and
                    // the head stopped a pixel above the stone with nothing to
                    // say it was IN anything. Three draw-only strokes in the
                    // shaft's own rotated frame: a dark contact dimple past the
                    // head where the shaft enters the surface, a one-pixel
                    // shadow under the shaft (light falls from above, #7327's
                    // law), and a moonlit catch-light on its top edge so the
                    // shaft separates from both night sky and haze. The ledger
                    // and the sim never see any of it.
                    ctx.save()
                    ctx.translate(sx + ox, sy + oy)
                    ctx.rotate(sa)
                    ctx.fillStyle = 'rgba(6, 8, 18, 0.5)'
                    ctx.fillRect(8, -2, 3, 4)
                    ctx.fillStyle = 'rgba(6, 8, 18, 0.42)'
                    ctx.fillRect(-8, 2, 13, 1)
                    ctx.fillStyle = 'rgba(226, 232, 248, 0.3)'
                    ctx.fillRect(-7, -2, 11, 1)
                    ctx.restore()
                    drawArrowShape(ctx, sx + ox, sy + oy, sa, true, false, g.tick, s.owner)
                }
            }
            for (const ar of g.arrows) {
                if (ar.state === 'stuck') continue
                drawArrowShape(ctx, ar.x, ar.y, Math.atan2(ar.vy, ar.vx), ar.state === 'fall', false, g.tick, ar.owner)
            }
            drawArcher(ctx, g.p[0], '#ff5d6c', play ? squash[0] : 0, g.tick)
            drawArcher(ctx, g.p[1], '#4ad7ff', play ? squash[1] : 0, g.tick)
            // #12982 the corpses: a death has a body. The victim topples away
            // from the shooter about its feet over FALL_TOPPLE sim ticks, lies
            // for FALL_LIE, fades over FALL_FADE — the same volume language as
            // drawArcher (legs, torso, shade column, belt, head, visor slit)
            // collapsed into one silhouette, so the corpse reads as the archer
            // that fell, not a debris sprite. Draw-only: cell, ledger and
            // stateHash never see it (#2565's flush-seating law).
            if (falls.length) {
                falls = falls.filter((f) => g.tick - f.born <= FALL_TOTAL)
                for (const f of falls) {
                    const age = g.tick - f.born
                    const alpha = age > FALL_TOPPLE + FALL_LIE
                        ? Math.max(0, 1 - (age - FALL_TOPPLE - FALL_LIE) / FALL_FADE) : 1
                    const topple = Math.min(1, age / FALL_TOPPLE)
                    const shade = ARCHER_SHADE[f.color] || ARCHER_DARK
                    ctx.save()
                    ctx.globalAlpha = alpha
                    ctx.translate(f.x, f.y + 8)
                    ctx.rotate(topple * (Math.PI / 2) * f.dir)
                    ctx.fillStyle = shade
                    ctx.fillRect(-2, -5, 4, 5)
                    ctx.fillStyle = f.color
                    ctx.fillRect(-5, -14, 10, 10)
                    ctx.fillStyle = shade
                    ctx.fillRect(f.dir > 0 ? 2 : -5, -14, 3, 10)
                    ctx.fillRect(-5, -7, 10, 2)
                    ctx.fillStyle = f.color
                    ctx.fillRect(-4, -21, 8, 7)
                    ctx.fillStyle = ARCHER_DARK
                    ctx.fillRect(f.dir > 0 ? 0 : -4, -19, 4, 2)
                    ctx.restore()
                }
            }
            // #2565 item 3 — the ceremony painted: the seat chips name each
            // archer in their own colour (red/cyan, like the quiver bars and
            // fletching), and DRAW! crosses the board when the beat lands.
            // Above the bodies (head top is p.y−13); the centre strip holds no
            // gameplay ink while the board is held at spawn.
            if (play && ceremony > 0 && mode === '2p') {
                ctx.textAlign = 'center'
                ctx.font = 'bold 11px monospace'
                if (seatPing[0]) { ctx.fillStyle = '#ff5d6c'; ctx.fillText('P1', g.p[0].x, g.p[0].y - 24) }
                if (seatPing[1]) { ctx.fillStyle = '#4ad7ff'; ctx.fillText('P2', g.p[1].x, g.p[1].y - 24) }
                if (drawBeat) {
                    ctx.font = 'bold 30px monospace'
                    ctx.fillStyle = '#1a1226'
                    ctx.fillText('DRAW!', PXW / 2 + 2, PXH / 2 - 10)
                    ctx.fillStyle = '#ffd23e'
                    ctx.fillText('DRAW!', PXW / 2, PXH / 2 - 12)
                }
                ctx.textAlign = 'left'
            }
            // #10967 item 5 — the ground card: the next board is already built
            // and painted UNDERNEATH, held by the world while the announcement
            // reads. TowerFall's between-rounds beat — name the ground, name
            // the stakes, then the release beat hands the board back. The veil
            // dims the stone so the card reads without hiding the board it
            // announces; the last STG_FADE_MS fade the card into it.
            if (play && stageMs > 0) {
                const el = STAGE_MS - stageMs
                const fade = el > STAGE_MS - STG_FADE_MS ? (STAGE_MS - el) / STG_FADE_MS : 1
                ctx.globalAlpha = fade
                ctx.fillStyle = 'rgba(10,6,18,0.5)'
                ctx.fillRect(0, 0, PXW, PXH)
                ctx.textAlign = 'center'
                ctx.font = 'bold 10px monospace'
                ctx.fillStyle = '#a5f3fc'
                ctx.fillText('NEXT GROUND', PXW / 2, PXH / 2 - 34)
                ctx.font = 'bold 24px monospace'
                ctx.fillStyle = '#1a1226'
                ctx.fillText(g.name, PXW / 2 + 2, PXH / 2 - 8)
                ctx.fillStyle = '#ffd23e'
                ctx.fillText(g.name, PXW / 2, PXH / 2 - 10)
                if (stageSub) {
                    ctx.font = 'bold 10px monospace'
                    ctx.fillStyle = '#c9d2e8'
                    ctx.fillText('FIRST TO 3', PXW / 2, PXH / 2 + 12)
                }
                // 2p keeps the ceremony's seat chips — the duel is announced
                // even when the ground card carries the rotation.
                if (mode === '2p') {
                    ctx.font = 'bold 11px monospace'
                    ctx.fillStyle = '#ff5d6c'; ctx.fillText('P1', g.p[0].x, g.p[0].y - 24)
                    ctx.fillStyle = '#4ad7ff'; ctx.fillText('P2', g.p[1].x, g.p[1].y - 24)
                }
                ctx.textAlign = 'left'
                ctx.globalAlpha = 1
            }
            if (hot) {
                // the arena itself sweats: a breathing ember frame top and
                // bottom says "re-engage" before any text has to
                ctx.globalAlpha = 0.05 + 0.035 * Math.sin(g.tick * 0.2)
                const grd = ctx.createLinearGradient(0, 0, 0, PXH)
                grd.addColorStop(0, 'rgba(255,90,36,1)'); grd.addColorStop(0.32, 'rgba(255,90,36,0)')
                grd.addColorStop(0.68, 'rgba(255,90,36,0)'); grd.addColorStop(1, 'rgba(255,90,36,1)')
                ctx.fillStyle = grd
                ctx.fillRect(0, 0, PXW, PXH)
                ctx.globalAlpha = 1
            }
            if (fl) ctx.setTransform(1, 0, 0, 1, 0, 0)
        }

        const handleEvents = (evts) => {
            for (const e of evts) {
                if (e.type === 'loose') {
                    // #2565 seat-keyed release: dryout already splits by owner
                    // (520/620); splitting the draw's sweep the same way makes a
                    // same-tick exchange readable by ear (the #2558 stamp duel).
                    audioController.playSweep((e.who === 0 ? 320 : 390) + e.charge * 300, 140, 0.12, 'triangle', 0.05)
                    seatLoose[e.who]++
                }
                else if (e.type === 'stick') audioController.playTone(190, 0.05, 'square', 0.045)
                else if (e.type === 'knockout') audioController.playTone(760, 0.05, 'square', 0.05)
                else if (e.type === 'pull') { audioController.playTone(560, 0.05, 'triangle', 0.05); say('ARROW PULLED') }
                else if (e.type === 'hit') {
                    say(e.who === 0 || mode === '2p' ? `PLAYER ${e.who + 1} HITS!` : 'THE BOT HITS YOU')
                    audioController.playNoise(0.09, 0.08)
                    // #2565 the board flinches: three frames of world-hold, a
                    // stepped screen shake, and rings blooming where the victim
                    // fell, tinted with the victim's seat colour. Positions come
                    // from the sim's own victim body at the tick of the blow.
                    const v = gs.p[e.victim]
                    hitstop = 110; shake = 8; killFx++
                    audioController.playTone(72, 0.16, 'square', 0.07) // the THUD under the crack
                    puffs.push({ x: v.x, y: v.y - 4, r: 6, age: 0, life: 34, tint: e.victim === 0 ? '#ff5d6c' : '#4ad7ff' })
                    puffs.push({ x: v.x, y: v.y - 4, r: 2, age: 0, life: 44, tint: '#ffd23e' })
                    // #12982 the body falls: the corpse starts at the victim's own
                    // position at the blow and topples AWAY from the shooter about
                    // its feet — the direction the knockback already implies.
                    const shooter = gs.p[e.who]
                    falls.push({
                        x: v.x, y: v.y,
                        color: e.victim === 0 ? '#ff5d6c' : '#4ad7ff',
                        dir: shooter && v.x >= shooter.x ? 1 : -1,
                        born: gs.tick,
                    })
                    fallCount++
                }
                else if (e.type === 'respawn') audioController.playSweep(200, 420, 0.2, 'sine', 0.04)
                else if (e.type === 'jump') audioController.playTone(300, 0.03, 'square', 0.02)
                // #2385 the dryout POP: the sim already sends the shaft home to
                // its owner's quiver (or loses it to a full one) — paint the
                // economy so rot reads as *returning ammo*, not vanishing: an
                // ash cough at the cell and the shaft arcing to the quiver bar.
                else if (e.type === 'dryout') {
                    const sx = (e.cell % gs.W) * CW + CW / 2
                    const sy = Math.floor(e.cell / gs.W) * CW + CW / 2
                    puffs.push({ x: sx, y: sy, r: 3, age: 0, life: 26, ash: true })
                    home.push({ sx, sy, owner: e.who, t: 0 })
                    dryFx++
                    audioController.playNoise(0.04, 0.03)
                    audioController.playTone(e.who === 0 ? 520 : 620, 0.06, 'triangle', 0.04)
                }
                // #2377 heat: a low rumble climbing out of the floor when
                // the dry spell bakes the arena; a relieved hiss when blood
                // finally cools it.
                // #10967 item 3: status flashes speak on the feedback band —
                // the announcement band keeps the hit/call that fired with them.
                else if (e.type === 'heat') { flash('THE ARENA HEATS UP', '#ff9a4a'); audioController.playSweep(85, 210, 0.55, 'sawtooth', 0.045) }
                else if (e.type === 'cool') { flash('FIRST BLOOD — COVER COOLS', '#a5f3fc'); audioController.playSweep(560, 170, 0.28, 'triangle', 0.05) }
            }
        }

        const gameOver = () => {
            watchingRef.current = false; setWatching(false) // #1637 the duel ends in your hands
            const w = gs.winner
            setEnd({ winner: w, scores: [gs.p[0].score, gs.p[1].score], arena: arenaIdx, time: gs.tick })
            overAtRef.current = performance.now()
            audioController.playSweep(w === 0 || mode === '2p' ? 300 : 40, w === 0 || mode === '2p' ? 900 : 60, 0.9, 'square', 0.09)
            setMode('over')
        }

        const startPlay = (m, idx = 0, nextGround = false) => {
            watchingRef.current = false; setWatching(false) // #1637 a new duel starts in your hands
            mode = m; modeRef.current = m
            arenaIdx = ((idx % ARENAS_COUNT) + ARENAS_COUNT) % ARENAS_COUNT
            gs = makeGame(buildArena(arenaIdx), { kit1: kitRef.current })
            held.clear()
            resetJuice()
            bgDirty = true
            setMode('play')
            // #13015 — the rotation's announcement IS the stage card: it names
            // the ground on the board itself ('NEXT GROUND' / name / 'FIRST
            // TO 3') for the whole STAGE_MS hold, richer than any toast. The
            // duplicate say() used to paint over it for the same 1.8 s — two
            // announcements of one moment. The duel-START toasts stay (2p/bot):
            // those starts carry no stage card, and the ceremony is theirs.
            if (!nextGround) {
                // #13543 the start toast names the archer when it is not the
                // proven one — the pick is a minute old by the time the
                // ceremony clears, and the board should say whose hands.
                const kitTag = kitRef.current === 'standard' ? '' : ` — ${KITS[kitRef.current].name}`
                say(m === '2p' ? `DUEL${kitTag} — FIRST TO 3` : `YOU vs THE BOT${kitTag} — FIRST TO 3`)
            }
            if (nextGround) {
                // #10967 item 5: the rotation is STAGED, not teleported — the
                // new board sits built and painted under the ground card while
                // the world holds, and the release beat lets it run. The
                // ceremony stays the duel-START announcement (2p); the stage
                // is the between-ground one, so the two never ring together.
                stageMs = STAGE_MS
            } else if (m === '2p') {
                // #2565 item 3: the duel is ANNOUNCED, not just started — seat
                // pings in the seats' own pitches (the #2565 loose split,
                // 320/390), then DRAW!, then the board releases. The generic
                // sweep stays the solo start so the two modes sound distinct.
                ceremony = CEREMONY_MS
            } else {
                audioController.playSweep(220, 660, 0.25, 'square', 0.07)
            }
        }

        // #10928: the result-screen buttons honour the same 900 ms
        // accidental-tap guard as the keys (overAtRef is set in gameOver).
        overRef.current = {
            rematch: () => { if (performance.now() - overAtRef.current >= 900) startPlay(modeRef.current, arenaIdx) },
            next: () => { if (performance.now() - overAtRef.current >= 900) startPlay(modeRef.current, arenaIdx + 1, true) },
        }

        const buildDemo = (i) => {
            demo = demoFor(i)
            demoG = makeGame(buildArena(i))
            demoBy = new Map(demo.cmds.map((c) => [c.tick, c]))
            bgDirty = true
        }

        const tickDemo = () => {
            if (!demoG || demoG.end) { buildDemo(((demo ? demo.arena : 0) + 1) % ARENAS_COUNT); return }
            const c = demoBy.get(demoG.tick)
            step(demoG, c ? c.p1 : null, c ? c.p2 : null)
            demoG.events.length = 0
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play' || gs.end) return
            // #1637 WATCH: seat 1 takes the proven autopilot — botInput(0, 1)
            // is the exact skill-1 brain archerycheck wins both arenas with
            // (and recordMatch feeds the attract witness); it reads only state,
            // so takeover and re-seat resume from exactly where you left it.
            const in1 = watchingRef.current ? botInput(gs, 0, 1) : inputOf(held, P1_KEYS)
            const in2 = mode === '2p' ? inputOf(held, P2_KEYS) : botInput(gs, 1, 0)
            gs.cmds.push({ tick: gs.tick, p1: in1, p2: in2 })
            const before = gs.events.length
            step(gs, in1, in2)
            detectJuice(in1, in2)
            handleEvents(gs.events.splice(before))
            if (gs.end) gameOver()
        }

        const syncHud = () => {
            const g = screenRef.current === 'play' ? gs : demoG || gs
            const h = hudRef.current
            if (h.p1) h.p1.textContent = `P1 ${g.p[0].score}`
            if (h.p2) h.p2.textContent = `${modeRef.current === '1p' ? 'BOT' : 'P2'} ${g.p[1].score}`
            if (h.q1) h.q1.textContent = '▮'.repeat(g.p[0].quiver) + '▯'.repeat(Math.max(0, CFG.quiver - g.p[0].quiver))
            if (h.q2) h.q2.textContent = '▮'.repeat(g.p[1].quiver) + '▯'.repeat(Math.max(0, CFG.quiver - g.p[1].quiver))
            if (h.time) { h.time.textContent = `${Math.max(0, Math.ceil((CFG.matchTicks - g.tick) / 30))}s`; h.time.style.color = g.heat ? '#ff7a4a' : '#a5f3fc' }
            if (h.arena) h.arena.textContent = g.name
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
            // #10967 item 3: the feedback band ages on its own clock — same
            // pause freeze as the announcement row, its own countdown.
            if (h.fb) { h.fb.textContent = fbMsg; h.fb.style.opacity = fbToast > 0 ? '1' : '0'; h.fb.style.color = fbTint }
            if (fbToast > 0 && !pausedRef.current) fbToast--
        }

        // #10967 item 1: the sustained bed under the arena. A torch-lit lists
        // at night was silent between events — the wind bed (#3300's loop-wind
        // graph, its own slot beside every other voice) carries the air, and
        // the four sconces spit sparks off their own flicker hashes. Both ride
        // the SIM tick, the title's own law (no Math.random — a capture stays
        // reproducible): pause freezes the crackle with the stone (#10856's
        // chain law), attract rides half (Paperboy's law), the result screen
        // goes silent under the winner sweep, and pause steps the wind back
        // (#3047/#8324's law). First-gesture unlock is respected for free:
        // startLoopWind's init() leaves a pre-gesture context suspended, and
        // App.jsx's unlock resumes it on the first tap/key.
        const bed = () => {
            const sc = screenRef.current
            const g = sc === 'play' ? gs : demoG || gs
            if (sc === 'over') { audioController.stopLoopWind(); return } // the sweeps own the beat
            if (!audioController.hasWindBed() && !audioController.startLoopWind(0.03)) return
            // wind: two sines off the tick — a slow breath inside a slower
            // drift, so the gusts never march. Dark and enclosed (240–500 Hz):
            // arena air at night, not open sky.
            const gust = 0.5 + 0.5 * Math.sin(g.tick * 0.011 + 1.7 * Math.sin(g.tick * 0.0037))
            let wg = 0.010 + 0.016 * gust
            let wc = 240 + 260 * gust
            if (sc === 'attract') { wg *= 0.5; wc *= 0.8 }
            if (pausedRef.current) wg *= 0.15 // the bed steps back with the world
            audioController.setLoopWind(wg, wc)
            // crackle: per 8-tick bucket, each sconce may spit one spark at
            // its own hashed chance — sparse pops (about one every half second
            // across the four), each a short quiet noise burst (#10856's chain
            // voice). Tick-delta driven: a frozen tick (pause, ceremony,
            // hit-stop) hangs the fire in silence; a catch-up frame re-phases
            // instead of machine-gunning the past.
            const dt = g.tick - bedTick
            if (dt < 0) { bedTick = g.tick; bedBucket = g.tick >> 3; return } // a new match: re-sync
            bedTick = g.tick
            if (dt === 0) return // paused / frozen frame — the fire waits in silence
            if (dt > 20) { bedBucket = g.tick >> 3; return } // background catch-up re-phases
            const bucket = g.tick >> 3
            if (bucket === bedBucket) return
            bedBucket = bucket
            for (let i = 0; i < 4; i++) {
                const h = hash2(i * 97 + 3, bucket * 13 + 7)
                if (h >= 0.05) continue
                const h2 = hash2(i * 41 + 17, bucket * 29 + 11)
                audioController.playNoise(0.02 + h2 * 0.035, (sc === 'attract' ? 0.5 : 1) * (0.012 + h2 * 0.014))
            }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                // #2565 item 3: the ceremony holds the board like the hit-stop —
                // the accumulator spends the frame on the freeze, so ticks are
                // delayed, never skipped; pings and the DRAW beat fire off the
                // frame clock and freeze on pause with everything else.
                if (ceremony > 0) {
                    const el = CEREMONY_MS - ceremony
                    if (seatPing[0] === 0) { seatPing[0] = 1; audioController.playTone(320, 0.1, 'triangle', 0.06) }
                    if (el >= CER_PING2_MS && seatPing[1] === 0) { seatPing[1] = 1; audioController.playTone(390, 0.1, 'triangle', 0.06) }
                    if (el >= CER_DRAW_MS && drawBeat === 0) { drawBeat = 1; audioController.playSweep(520, 940, 0.16, 'square', 0.07) }
                    ceremony -= ft
                }
                // #10967 item 5: the ground card rings off the frame clock too
                // — announce sweep on the first held frame, subline at STG_SUB_MS,
                // release sweep at STG_REL_MS — and freezes on pause with the
                // stone, the ceremony's own law.
                if (stageMs > 0) {
                    const el = STAGE_MS - stageMs
                    if (stageName === 0) { stageName = 1; audioController.playSweep(160, 420, 0.22, 'triangle', 0.055) }
                    if (el >= STG_SUB_MS && stageSub === 0) { stageSub = 1; audioController.playTone(390, 0.08, 'triangle', 0.05) }
                    if (el >= STG_REL_MS && stageBeat === 0) { stageBeat = 1; audioController.playSweep(440, 880, 0.14, 'square', 0.07) }
                    stageMs -= ft
                }
                // #2565 hit-stop: the accumulator holds (ft is spent on the
                // freeze, not queued) — the world pauses, nothing is skipped.
                if (hitstop > 0) hitstop -= ft
                else if (ceremony > 0 || stageMs > 0) { /* the board holds until the beat releases it */ }
                else { acc += ft; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
                if (shake > 0) shake--
            }
            paint()
            syncHud()
            bed() // #10967 item 1: the arena breathes — wind + torch crackle
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (KEY_SET.has(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (e.code === 'Digit2') return startPlay('2p', 0)
                if (e.code === 'Digit1') return startPlay('1p', 0)
                // #13543 the roster cycles WITHOUT starting: `3` picks the
                // archer, then 1/2/any key starts with it.
                if (e.code === 'Digit3') { cycleKit(); return }
                startPlay('1p', 0); return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 900) return
                if (e.code === 'Enter' || e.code === 'KeyR') { startPlay(modeRef.current, arenaIdx); return }
                // #10928 scout: arenas 1–2 existed only to the attract demo —
                // every player entry started arena 0 and R ran the same board
                // back. N from the result screen rotates to the next ground
                // (the marquee still starts 0; any other key still returns).
                if (e.code === 'KeyN') { startPlay(modeRef.current, arenaIdx + 1, true); return }
                setMode('attract'); return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the arena-winning autopilot at seat 1; any
            // seat-1 key takes the bow back. Seat-2 codes never unseat it —
            // your duel partner keeps their seat (Smash TV rule).
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!gs.end) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e) && !(mode === '2p' && P2_CODES.has(e.code))) {
                watchingRef.current = false; setWatching(false); playWatchStop()
            }
            if (KEY_SET.has(e.code)) held.add(e.code)
        }
        const onUp = (e) => { held.delete(e.code) }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay('1p', 0); return }
            if (sc === 'over' && performance.now() - overAtRef.current > 900) setMode('attract')
        }
        // #1637 WATCH: a touch on the arena means you want the bow — hand back.
        const onStagePointer = () => {
            if (screenRef.current === 'play' && watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)
        canvas.addEventListener('pointerdown', onStagePointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = Math.min(r.width / PXW, r.height / PXH)
            canvas.style.width = `${PXW * s}px`
            canvas.style.height = `${PXH * s}px`
        }
        window.addEventListener('resize', resize)
        resize()
        buildDemo(0)
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__archeryTest = {
                probe: () => ({
                    screen: screenRef.current, mode, arena: arenaIdx, tick: gs.tick, end: gs.end,
                    // #13543 the roster: seat 1's archer kit, as the live game holds it
                    kit: gs.p[0].kit.name,
                    scores: [gs.p[0].score, gs.p[1].score],
                    quiver: [gs.p[0].quiver, gs.p[1].quiver],
                    p1: { x: gs.p[0].x, y: gs.p[0].y, alive: gs.p[0].alive, charge: gs.p[0].charge, quiver: gs.p[0].quiver, receipts: gs.receipts[0] },
                    p2: { x: gs.p[1].x, y: gs.p[1].y, alive: gs.p[1].alive, charge: gs.p[1].charge, quiver: gs.p[1].quiver, receipts: gs.receipts[1] },
                    flying: gs.arrows.filter((a) => a.state === 'fly').length,
                    stuck: gs.stuck.length,
                    // #2377 the heat engine, visible to the browser harness
                    heat: gs.heat, lastHit: gs.lastHit, dryTicks: gs.tick - gs.lastHit,
                    stuckCells: gs.stuck.map((s) => ({ cell: s.cell, age: s.age, id: s.id, owner: s.owner, ang: s.ang, x: (s.cell % gs.W) * CW + CW / 2, y: Math.floor(s.cell / gs.W) * CW + CW / 2 })),
                    arrows: gs.arrows.map((a) => ({ id: a.id, state: a.state, owner: a.owner, born: a.born, x: Math.round(a.x), y: Math.round(a.y) })),
                    ledger: { ...gs.ledger, total: gs.total + gs.supplied, now: gs.p[0].quiver + gs.p[1].quiver + gs.arrows.filter((a) => a.state !== 'stuck').length + gs.stuck.length + gs.ledger.hit + gs.ledger.lost },
                    // attract is a separate sim instance — the harness grades
                    // THAT moving, not the idle gs
                    demo: demoG ? { tick: demoG.tick, end: demoG.end, scores: [demoG.p[0].score, demoG.p[1].score] } : null,
                    // #2314 juice is derived-only — the counters are its receipt
                    juice: { puffs: puffs.length, landings: landCount, blocked: blockCount,
                        // #2565 kill juice receipts: every kill flinched the board
                        kills: killFx, shake, hitstop,
                        // #12982 death corpse receipts: every kill left a body
                        falls: fallCount },
                    // #2385 heat telegraph + dryout FX receipts (derived-only):
                    // warnNotes must stay 0 through any honest bot duel, and
                    // a driven match must show dryout FX at least once.
                    // #2565 seatLoose: releases counted per seat — the pitched
                    // split that makes a same-tick exchange audible.
                    fx: { ash: puffs.filter((u) => u.ash).length, homes: home.length, warnNotes, dryFx, warnStep: heatWarnStep(gs.tick - gs.lastHit), seatLoose: [...seatLoose] },
                    // #2565 item 3 ceremony receipts: ms of board-hold left,
                    // seat pings rung (P1 first, then P2), DRAW beat landed.
                    ceremony: { ms: Math.max(0, ceremony), pings: [...seatPing], draw: drawBeat },
                    // #10967 item 5 ground-card receipts: ms of board-hold left,
                    // announce sweep rung, subline landed, release beat fired.
                    stage: { ms: Math.max(0, stageMs), name: stageName, sub: stageSub, beat: stageBeat },
                }),
                start: startPlay,
                // #13543 the browser harness walks the roster: park at the
                // marquee (where the kit is picked) without a page reload.
                marquee: () => setMode('attract'),
                hash: () => stateHash(gs),
                // #1637 watchcheck pilot drives these.
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                // drive N ticks of the BOT (not the human) into the live game,
                // so a harness can advance the duel through real step() calls
                drive: (n) => {
                    for (let k = 0; k < n && !gs.end; k++) {
                        const i1 = botInput(gs, 0, 1)
                        const i2 = botInput(gs, 1, 0)
                        gs.cmds.push({ tick: gs.tick, p1: i1, p2: i2 })
                        const before = gs.events.length
                        step(gs, i1, i2)
                        detectJuice(i1, i2)
                        handleEvents(gs.events.splice(before))
                    }
                    if (gs.end) gameOver()
                },
                keysDown: (codes) => { for (const c of codes) held.add(c) },
                keysUp: (codes) => { for (const c of codes) held.delete(c) },
                // #2377 DEV cheat for the browser harness: make the arena
                // remember no blood for an age — the gate itself then fires
                // on the next REAL tick (state → step → paint, uncheated).
                forceHeat: () => { gs.lastHit = Math.min(gs.lastHit, gs.tick - CFG.heatTicks) },
                replayCheck: () => {
                    // +1 so a match that ENDED on the last recorded command
                    // gets that command applied in the twin too — stopping the
                    // referee early is not measuring divergence
                    // exact tick parity: live has applied every command
                    // stamped < gs.tick and stepped once per tick, so the
                    // twin must stop AT gs.tick — not one past it, or the
                    // hash mixes a tick the live board never lived
                    const g2 = replay(buildArena(arenaIdx), gs.cmds, { maxTicks: gs.tick })
                    return {
                        live: stateHash(gs), replay: stateHash(g2), match: stateHash(gs) === stateHash(g2),
                        cmds: gs.cmds.length, tick: gs.tick, twinTick: g2.tick,
                        liveP1: [Math.round(gs.p[0].x), Math.round(gs.p[0].y), gs.p[0].quiver, gs.p[0].charge],
                        twinP1: [Math.round(g2.p[0].x), Math.round(g2.p[0].y), g2.p[0].quiver, g2.p[0].charge],
                        liveStuck: gs.stuck.map((s) => s.cell), twinStuck: g2.stuck.map((s) => s.cell),
                    }
                },
                prognose: () => {
                    if (gs.end) return `already ${gs.end}`
                    const g2 = cloneGame(gs)
                    let t = 0
                    while (!g2.end && t < CFG.matchTicks) { step(g2, botInput(g2, 0, 1), botInput(g2, 1, 0)); t++ }
                    return g2.winner === 0
                        ? `WINNABLE: the autopilot still wins from THIS exact state (${g2.p[0].score}-${g2.p[1].score} in ${t} more ticks)`
                        : `NOT WINNABLE from here: autopilot ends ${g2.p[0].score}-${g2.p[1].score} (winner ${g2.winner})`
                },
            }
            mountDbg({
                title: 'ARENA ARCHERY',
                getState: () => [
                    `${gs.name} tick ${gs.tick} end ${gs.end || '-'} mode ${mode}`,
                    `P1 ${gs.p[0].score} (${gs.p[0].quiver} arrows) vs P2 ${gs.p[1].score} (${gs.p[1].quiver} arrows)`,
                    `flying ${gs.arrows.filter((a) => a.state === 'fly').length} stuck ${gs.stuck.length} hit ${gs.ledger.hit} lost ${gs.ledger.lost} total ${gs.total}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => window.__archeryTest.prognose() },
                    { label: '+1 ARROW', run: () => { gs.p[0].quiver++; gs.total++; return `P1 quiver ${gs.p[0].quiver} — extra slack the solver is NOT allowed to assume` } },
                    { label: 'FORCE HEAT', run: () => { gs.lastHit = Math.min(gs.lastHit, gs.tick - CFG.heatTicks); return 'dry spell forced — the arena bakes on the next tick, and cover starts rotting' } },
                ],
            })
        }

        // #1473: production-safe feedback state, every build. ArenaArchery duels
        // are deterministic (sim.js: two-player collisions "resolve identically" —
        // zero Math.random in the whole title, fixed arena tables): the report
        // carries P1's score + the winner slot: {tick,score,done,winner}.
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.p[0].score, done: gs.end != null, winner: gs.winner }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__archeryTest) delete window.__archeryTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            canvas.removeEventListener('pointerdown', onStagePointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            audioController.stopLoopWind() // #10967: the arena's air leaves with the title (#10856's law for Paperboy's route wind)
            canvas.remove()
            bg.width = 0; bg.height = 0
        }
    }, [setMode, cycleKit])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #4768 QA art pass: at cabinet scale (≥1200px) GameChrome's
                    woodgrain side rails (#4688, z-[45], 124px each) sat ON TOP of
                    this left-packed strip — the P1 score and its quiver vanished
                    under the left board and CROSSGLOVE lost its C. The duel's own
                    numbers are the most-glanced-at pixels on the board: they ride
                    centred, clear of the rails at every width (the strip is
                    ~412px; phones keep their 416px of track).
                    #10955: the centred row only clears the ARCADE/PAUSE corners
                    at ≥580px (measured: content edge 80.4 vs ARCADE 82.1 at
                    576w) — below sm the strip offsets into the chrome-free band
                    (4.9rem + --sat, riding --sal/--sar, the SimCityMin #3882
                    pattern); sm+ keeps this exact top-2 layout. The gap drops to
                    gap-1 below sm (the BoulderDash pattern) because the strip's
                    minimum width is ~350px at gap-3 vs a 296px track on a 320w
                    phone — centring pushed P1's score fully off-screen; at
                    gap-1 the minimum is ~302px and every span reads. The WATCH
                    pill drops to 7.4rem and the toast to 10.75rem (SimCity's
                    stack) so strip, pill and toast never share a row. */}
                {/* #10967 item 2: at text-xs the seven chips need ~381px and the
                    320w row carries 296 — flex shrank the text spans and wrapped
                    them into stacked fragments ("P1" over "0", "first to" over
                    "3", h=32). Below sm the strip rides 9px type with the
                    original gap-1 and the pill keeps px-1: measured one line at
                    320w (rowH 19.5, 18px slack at 296px, 73px at 375w). The
                    10px variants were measured too: gap-0.5 fits but fuses the
                    chips ("3" butts into "118s"), gap-1 has zero slack and
                    wraps again. The duel's numbers keep their size and wording
                    everywhere — the #4768 gate anchors on "first to 3" and the
                    P1/BOT chips at cabinet scale, untouched here. */}
                <div className="absolute top-[calc(4.9rem+var(--sat,0px))] left-[calc(0.75rem+var(--sal,0px))] right-[calc(0.75rem+var(--sar,0px))] sm:top-2 sm:left-3 sm:right-3 flex items-center justify-center gap-1 sm:gap-3 text-white font-mono text-[9px] sm:text-xs">
                    <span ref={setHud('p1')} className="text-red-300 font-bold">P1 0</span>
                    <span ref={setHud('q1')} className="text-red-200/70">▮▮▮▮▮▮</span>
                    <span ref={setHud('arena')} className="border border-amber-300/60 text-amber-200 px-1 sm:px-2 py-0.5 rounded bg-black/40">CROSSGLOVE</span>
                    <span className="text-white/60">first to 3</span>
                    <span ref={setHud('time')} className="text-cyan-200">120s</span>
                    <span ref={setHud('q2')} className="text-sky-200/70">▮▮▮▮▮▮</span>
                    <span ref={setHud('p2')} className="text-sky-300 font-bold">BOT 0</span>
                </div>
                {/* #10955: the announcement toast rides 11rem below sm — the
                    pill dock now ends at 162.4px, and top-1/4 lands at 142px
                    on a 568px-tall phone, putting the duel announcement under
                    the pill. 11rem clears the dock by 13.6px; sm+ keeps the
                    quarter-height float. */}
                <div ref={setHud('toast')} className="absolute inset-x-0 top-[11rem] sm:top-1/4 text-center text-amber-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #f60' }} />
                {/* #10967 item 3: the status-flash band rides one step below the
                    announcement row — heat/cool own this row, so neither cuts the
                    other off. 13.5rem clears the text-xl announcement (11rem +
                    1.75rem line + gap); sm+ drops 2.5rem under the quarter float.
                    The tint is the game's own heat/cool law (the TIME chip's
                    #ff7a4a/#a5f3fc pair), one step brighter for the night board. */}
                <div ref={setHud('fb')} className="absolute inset-x-0 top-[13.5rem] sm:top-[calc(25%+2.5rem)] text-center text-amber-200 font-mono font-bold text-base transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 10px #f60' }} />
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none [html[data-rotate-hint]_&]:invisible">
                    <h1 className="text-4xl font-black mb-6" style={{ color: '#ffd23e', textShadow: '3px 0 0 #b06a3f, -3px 0 0 #4ad7ff, 0 10px 24px #000' }}>ARENA ARCHERY</h1>
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                    <span className="block mt-4 text-amber-200/70 font-mono font-bold tracking-wider">{WATCH_ATTRACT_HINT}</span>
                    {/* #2565 item 3 — the duel's seat keys, discoverable at the
                        marquee (the desktop-keyboard option per AGENTS.md). */}
                    <span className="block mt-2 text-red-300/80 font-mono font-bold tracking-wider">2 DUEL ON ONE KEYBOARD — P1 ARROWS+SPACE · P2 WASD+F</span>
                    {/* #13543 the roster at the marquee: `3` cycles on desktop,
                        the chip taps on phone (the pad never grows a button for
                        this). stopPropagation keeps the window-level tap-to-start
                        from firing under the chip — the #10928 result-button
                        pattern. The kit is match SETUP; the bot seat stays the
                        proven STANDARD archer. */}
                    <div className="mt-3 flex items-center justify-center gap-2 pointer-events-auto">
                        <span className="text-amber-200/60 font-mono font-bold tracking-wider text-sm">ARCHER</span>
                        <button type="button" className="px-3 py-1 rounded border border-amber-300/60 text-amber-200 text-sm font-mono font-bold bg-black/40 hover:bg-amber-300/10 active:bg-amber-300/20"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => cycleKit()}>◂ {KITS[kitName].name} ▸</button>
                        <span className="text-amber-200/40 font-mono font-bold text-xs">3 / TAP — CYCLE</span>
                    </div>
                    {/* #10928 — the arena rotation is discoverable at the marquee
                        too (the result screen carries the buttons/keys). */}
                    <span className="block mt-2 text-amber-200/60 font-mono font-bold tracking-wider">N — NEXT ARENA AFTER A MATCH</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.winner === 0 || modeRef.current === '2p' ? 'text-yellow-300' : 'text-red-400'}`}>
                        {end.winner < 0 ? 'DRAW' : modeRef.current === '2p' ? `PLAYER ${end.winner + 1} TAKES THE ARENA` : end.winner === 0 ? 'YOU TAKE THE ARENA' : 'THE BOT TAKES THE ARENA'}
                    </h2>
                    <p className="text-lg mb-1">{end.scores[0]} &mdash; {end.scores[1]} in {(end.time / 30).toFixed(1)}s on {ARENA_NAMES[end.arena] || 'CROSSGLOVE'}</p>
                    <p className="text-sm text-amber-200/80 mb-4">every missed arrow became terrain on that board &middot; the replay reproduces this match hash-for-hash</p>
                    {/* #10928: phone players have no keyboard — the two
                        continuations are buttons. stopPropagation on pointerdown
                        keeps the window-level tap-to-marquee from firing under
                        the button; the 900 ms guard lives in the thunks. */}
                    <div className="flex items-center justify-center gap-3 mb-3">
                        <button type="button" className="px-3 py-1.5 rounded border border-amber-300/60 text-amber-200 text-sm font-mono font-bold bg-black/40 hover:bg-amber-300/10 active:bg-amber-300/20"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => overRef.current.rematch?.()}>R &mdash; RUN IT BACK</button>
                        <button type="button" className="px-3 py-1.5 rounded border border-emerald-300/60 text-emerald-200 text-sm font-mono font-bold bg-black/40 hover:bg-emerald-300/10 active:bg-emerald-300/20"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => overRef.current.next?.()}>N &mdash; NEXT ARENA</button>
                    </div>
                    <p className="text-sm text-amber-100/80 mb-4">any other key returns to the marquee</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {/* #1637 WATCH — the prover duels seat 1; any seat-1 input takes over.
                #10955: toast rides 10.75rem (SimCity's stack) — the default 8rem
                band (128–187px) would overlap the re-docked pill at 118–162. */}
            {screen === 'play' && watching && (
                <WatchToast className="absolute z-50" style={{ top: 'calc(10.75rem + var(--sat, 0px))' }} />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {/* #10967 item 4: per-breakpoint dock on #4836's rail-aware grammar.
                watchpillcheck pins one literal base rem, so the cabinet-era
                4.75rem house dock rides the base and the #10955 strip lift rides
                the interpolated term: 0 at sm+, 42.4px below sm (= the measured
                7.4rem, pixel-for-pixel unchanged). The term is always >= 0, so
                the gate's 4.75rem model stays a conservative lower bound. */}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: `calc(4.75rem + var(--sat, 0px) + ${wide ? 0 : 42.4}px)`, right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'ARENA ARCHERY')} onResume={handleResume} />}
            {/* AGENTS.md, Jon's multiplayer law: the CPU opponent is the default
                (phone gets one pad); two players is a DESKTOP KEYBOARD option —
                no second on-screen touchpad. `2` seats the duel; WASD+F drives
                seat two. (The pad used to ship anyway, and painted even in 1p
                mode where seat 2 belongs to the bot — dead buttons.) */}
            {/* #13011 stickWell — the floating stick IS the control surface
                (it aims and moves P1, #4331) and its zone paints nothing at
                rest; on this near-black night arena the move thumb had no
                visible home. The opt-in floor (#11129/#11301 family, the
                Frogger #12436 / IronKeep #12456 precedent) makes the
                steering surface findable before the first thumb lands. */}
            <VirtualControls visible={play && !paused} stickWell />
        </div>
    )
}

export default ArenaArcheryGame
