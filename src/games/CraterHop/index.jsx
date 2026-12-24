// CRATER HOP — the arcade shell over ./sim.js (the pure, audited simulation)
// and ./planner.js (the autopilot the attract demo flies and the check
// graduates on). Keyboard and touch share one code path; the sim owns the
// terrain, the craters, the pods and the UFO — this file only paints, listens
// and beeps. All art is original: our own jeep, our own pods, our own disc,
// drawn at the original cabinet's 320×180 with smoothing off.
// Verify with `npm run craterhopcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { makeGame, step, nextLevel, stateHash, groundAt, W, H, WORLD_W, FIXED_DT, VENT_WARN, VENT_ERUPT } from './sim.js'
import { plan } from './planner.js'

const SIM_MS = FIXED_DT
const LABEL = 'CRATER HOP'

// ---- attract copy ----
const MESSAGES = [
    'THE MOON IS BEING BOMBED. THE JEEP IS YOURS.',
    'EVERY BLAST CARVES A CRATER. EVERY CRATER CHANGES THE NEXT JUMP.',
    'PODS ERUPT ON A SCHEDULE. THE DISC BOMBS ON ANOTHER. LEARN BOTH RHYTHMS.',
    'THE PODS HATCH CRAWLERS. THEY TRACK YOU ACROSS THE DUNES AND LEAP. SHOOT THEM (+150).',
    'A BULGING CRACK IS A VENT. THE GROUND WILL OPEN — KEEP MOVING.',
    'SHOOT THE PODS (+100). SHOOT THE DISC (+200). REACH THE WORLD\'S END (+500).',
]
const PRESS = 'PRESS ANY KEY — OR TAP — TO DRIVE'

// Regolith grain: a deterministic world-space hash so the ground keeps its
// speckle while the camera pans (ART.md — the ground has grain). Pure:
// same cell in, same grit out.
const gritHash = (cx, cy) => {
    const n = Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453
    return n - Math.floor(n)
}

const CraterHopGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    // #8316: attract copy steps aside while the rotate card is up — its
    // dismiss button is centered chrome the copy landed on at phone-portrait.
    const rotHint = useRotateHint()
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        canvas.dataset.craterhopStage = '1'
        canvas.style.imageRendering = 'pixelated'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = null // play state
        let demo = null // attract state
        let contractSeed = 0
        let humanSeed = 0
        let keys = { l: false, r: false, a: false, b: false }
        let raf = 0
        let last = 0
        let acc = 0
        let clearT = 0
        let stars = []
        // edge-detection for sound (presentation only — never touches state)
        let prev = { grounded: true, shots: 0, booms: 0, kills: 0, vents: 0, crawlers: 0 }
        // presentation-only fx state (never enters sim state / stateHash)
        let muzzleUntil = 0
        let dust = []

        const buildStars = (seed) => {
            // deterministic starfield so same seed => same sky
            let h = 2166136261
            const s = String(seed)
            for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
            const rng = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000 }
            stars = []
            for (let i = 0; i < 70; i++) stars.push({ x: rng() * WORLD_W, y: rng() * 80, b: 0.3 + rng() * 0.7 })
        }

        const buildDemo = () => {
            demo = makeGame({ seed: 1 })
            buildStars(1)
        }

        const startPlay = () => {
            const q = seedFromQuery(window.location.search)
            humanSeed = q !== null && q !== undefined ? q >>> 0 : Math.floor(Math.random() * 1000000)
            gs = makeGame({ seed: humanSeed })
            contractSeed = humanSeed
            buildStars(humanSeed)
            keys = { l: false, r: false, a: false, b: false }
            clearT = 0
            prev = { grounded: true, shots: 0, booms: 0, kills: 0, vents: 0, crawlers: 0, leaps: 0 }
            muzzleUntil = 0
            dust = []
            setSc('play')
        }

        const finish = (g) => {
            if (g.phase === 'dead' && screenRef.current === 'play') {
                overAtRef.current = performance.now()
                setFinalInfo({ score: g.score, level: g.level, kills: g.stats.kills, craters: g.stats.craters })
                setSc('over')
            }
        }

        const sfx = (g) => {
            // presentation-only edges; Math.random never touches sim state
            if (g.jeep.grounded && !prev.grounded) audioController.playSweep(320, 120, 0.12, 'triangle', 0.06)
            if (g.shots.length > prev.shots) {
                audioController.playTone(880, 0.05, 'square', 0.04)
                muzzleUntil = g.tick + 5 // the flash rides the same edge as the tone
            }
            // landing / takeoff kick a puff off the wheels — deterministic, off
            // the tick, so the dust is presentation and the sim stays reproducible
            const j = g.jeep
            if (j.grounded !== prev.grounded) {
                const n = j.grounded ? 6 : 3
                for (let i = 0; i < n; i++) {
                    dust.push({
                        x: j.x - 4 + i * 2, y: j.y - 1,
                        vx: (i - n / 2) * 0.35, vy: -0.4 - (i % 3) * 0.15, t: 0,
                    })
                }
            }
            for (let i = dust.length - 1; i >= 0; i--) {
                const d = dust[i]
                d.x += d.vx; d.y += d.vy; d.vy += 0.05; d.t++
                if (d.t > 14) dust.splice(i, 1)
            }
            if (g.booms.length > prev.booms) audioController.playNoise(0.18, 0.12)
            if (g.stats.kills > prev.kills) audioController.playSweep(200, 900, 0.15, 'square', 0.05)
            if (g.vents.length > prev.vents) audioController.playSweep(110, 55, 0.25, 'sine', 0.05) // the ground opening
            if (g.crawlers.length > prev.crawlers) {
                // a crawler is born — pod hatch or vent eruption alike: thud + skitter
                audioController.playNoise(0.14, 0.09)
                audioController.playTone(1500, 0.03, 'square', 0.03)
            }
            if (g.stats.leaps > prev.leaps) {
                // slice 4: the leap was silent — a rising whoosh off the sim's
                // own counter, the same presentation-edge pattern as the rest
                audioController.playSweep(480, 1050, 0.1, 'sine', 0.035)
            }
            prev = { grounded: g.jeep.grounded, shots: g.shots.length, booms: g.booms.length, kills: g.stats.kills, vents: g.vents.length, crawlers: g.crawlers.length, leaps: g.stats.leaps }
        }

        // ---------------------------------------------------- paint ----
        const paintWorld = (g, cam) => {
            // night sky
            const grad = ctx.createLinearGradient(0, 0, 0, H)
            grad.addColorStop(0, '#050510')
            grad.addColorStop(0.7, '#0d0d24')
            grad.addColorStop(1, '#1a1030')
            ctx.fillStyle = grad
            ctx.fillRect(0, 0, W, H)
            // stars
            for (const st of stars) {
                const sx = st.x - cam * 0.3 // parallax
                if (sx < -2 || sx > W + 2) continue
                ctx.fillStyle = `rgba(220,225,255,${st.b})`
                ctx.fillRect(Math.round(sx), Math.round(st.y), 1, 1)
            }
            // distant ridge (parallax, purely cosmetic)
            ctx.fillStyle = '#141433'
            ctx.beginPath()
            ctx.moveTo(0, H)
            for (let x = 0; x <= W; x += 8) {
                const wx = cam * 0.5 + x
                const y = 96 + 10 * Math.sin(wx / 220) + 6 * Math.sin(wx / 61)
                ctx.lineTo(x, y)
            }
            ctx.lineTo(W, H)
            ctx.closePath()
            ctx.fill()

            // terrain: strata slabs under the heightmap — each band is a layer
            // with a top AND a bottom, so the strata read as geology instead of
            // being overpainted into one flat sheet (#8659).
            const band = (color, top, bot) => {
                ctx.fillStyle = color
                ctx.beginPath()
                for (let x = -2; x <= W + 2; x += 2) {
                    const gy = groundAt(g.terrain, cam + x) + top
                    if (x === -2) ctx.moveTo(x, gy); else ctx.lineTo(x, gy)
                }
                for (let x = W + 2; x >= -2; x -= 2) {
                    const gy = bot === null ? H + 2 : groundAt(g.terrain, cam + x) + bot
                    ctx.lineTo(x, gy)
                }
                ctx.closePath()
                ctx.fill()
            }
            band('#3d2b1f', 11, null) // deep strata, down to the frame floor
            band('#33241a', 17, 19)   // striation in the deep band
            band('#33241a', 27, 28)   // second, thinner striation
            band('#5c4630', 4, 11)    // mid strata slab
            band('#8a6d4b', 0, 4)     // surface regolith slab
            // regolith grain: world-anchored speckle across every layer, so the
            // ground keeps its texture as the camera pans.
            for (let c = Math.floor(cam / 3); c * 3 < cam + W + 3; c++) {
                const wx = c * 3
                const sx = Math.round(wx - cam)
                const gy = groundAt(g.terrain, wx)
                for (let wy = Math.floor((gy + 2) / 3) * 3; wy < H; wy += 3) {
                    const h = gritHash(c, wy / 3)
                    if (h < 0.11) {
                        ctx.fillStyle = 'rgba(20,12,6,0.35)'
                        ctx.fillRect(sx, wy, 1, 1)
                    } else if (h > 0.93) {
                        ctx.fillStyle = 'rgba(255,235,190,0.14)'
                        ctx.fillRect(sx, wy, 1, 1)
                    }
                }
            }
            // rim highlight
            ctx.strokeStyle = '#c9a86a'
            ctx.lineWidth = 1
            ctx.beginPath()
            for (let x = -2; x <= W + 2; x += 2) {
                const gy = groundAt(g.terrain, cam + x) + 0.5
                if (x === -2) ctx.moveTo(x, gy); else ctx.lineTo(x, gy)
            }
            ctx.stroke()
        }

        const paintJeep = (g, cam) => {
            const j = g.jeep
            if (j.invuln > 0 && (g.tick >> 2) % 2 === 0) return // blink while invulnerable
            const x = Math.round(j.x - cam)
            const bob = j.suspended > 0 ? Math.round(Math.sin(j.suspended) * 1.5) : 0
            const y = Math.round(j.y) + bob
            if (g.phase === 'dying') {
                // the death blast is the jeep's eulogy
                ctx.fillStyle = '#ff8833'
                ctx.fillRect(x - 6, y - 12, 12, 8)
                return
            }
            // wheel dust from landings / takeoffs rides behind the sprite
            for (const d of dust) {
                ctx.fillStyle = `rgba(201,168,106,${0.5 * (1 - d.t / 14)})`
                ctx.fillRect(Math.round(d.x - cam), Math.round(d.y), 1, 1)
            }
            // treads — a dark run with light links marching with position, so
            // the wheels read as moving track instead of two black boxes
            ctx.fillStyle = '#1a1a1a'
            ctx.fillRect(x - 9, y - 4, 18, 4)
            ctx.fillStyle = '#555'
            const march = Math.round(j.x / 2) & 1
            for (let tx = x - 8 + march; tx < x + 9; tx += 4) ctx.fillRect(tx, y - 3, 2, 2)
            ctx.fillStyle = '#777'
            ctx.fillRect(x - 7, y - 3, 2, 2) // hubs stay put while links march
            ctx.fillRect(x + 4, y - 3, 2, 2)
            // body — our own boxy crawler, not any cabinet's sprite
            ctx.fillStyle = '#3f7f3f'
            ctx.fillRect(x - 9, y - 9, 18, 5)
            ctx.fillStyle = '#57b057'
            ctx.fillRect(x - 9, y - 9, 18, 1) // top light
            ctx.fillStyle = '#2f5f2f'
            ctx.fillRect(x - 9, y - 6, 18, 2)
            ctx.fillStyle = '#274927'
            ctx.fillRect(x - 9, y - 9, 1, 5) // rear shadow
            ctx.fillRect(x + 8, y - 9, 1, 5) // front shadow
            // cabin + cannon
            ctx.fillStyle = '#4f9f4f'
            ctx.fillRect(x - 4, y - 13, 8, 4)
            ctx.fillStyle = '#6fcf6f'
            ctx.fillRect(x - 4, y - 13, 8, 1)
            const recoil = g.tick < muzzleUntil ? 1 : 0
            ctx.fillStyle = '#ccc'
            ctx.fillRect(x + 4 - recoil, y - 12, 8 - recoil, 2) // barrel points right
            if (recoil) {
                // muzzle flash on the shot edge — the gun has a voice now
                ctx.fillStyle = '#ffe9a0'
                ctx.fillRect(x + 12, y - 12, 2, 2)
                ctx.fillStyle = '#ff8833'
                ctx.fillRect(x + 11, y - 13, 1, 1)
                ctx.fillRect(x + 14, y - 13, 1, 1)
                ctx.fillRect(x + 11, y - 10, 1, 1)
                ctx.fillRect(x + 14, y - 10, 1, 1)
            }
            // headlight
            ctx.fillStyle = '#ffe9a0'
            ctx.fillRect(x + 8, y - 8, 1, 2)
            // night headlight: a faint warm pool stepping down the ground ahead
            for (let k = 0; k < 4; k++) {
                const gx = j.x + 10 + k * 5
                const gy = Math.round(groundAt(g.terrain, gx))
                ctx.fillStyle = `rgba(255,233,160,${0.09 - k * 0.02})`
                ctx.fillRect(Math.round(gx - cam), gy - 1, 5, 2)
            }
        }

        const paintEntities = (g, cam) => {
            // pods
            for (const p of g.pods) {
                const x = Math.round(p.x - cam)
                const gy = Math.round(groundAt(g.terrain, p.x))
                if (x < -16 || x > W + 16) continue
                // mound
                ctx.fillStyle = '#6b4a8f'
                ctx.beginPath()
                ctx.moveTo(x - 8, gy)
                ctx.lineTo(x, gy - 6)
                ctx.lineTo(x + 8, gy)
                ctx.closePath()
                ctx.fill()
                // dome rises when active
                const rise = p.phase === 'rise' ? Math.min(1, p.t / 40) : 1
                const dh = Math.round(7 * rise)
                if (dh > 1) {
                    ctx.fillStyle = '#9a6fcf'
                    ctx.fillRect(x - 4, gy - 6 - dh, 8, dh)
                    ctx.fillStyle = '#c9a6ef'
                    ctx.fillRect(x - 3, gy - 6 - dh, 6, 2)
                    // eye
                    if (rise >= 1) {
                        ctx.fillStyle = '#ff4444'
                        ctx.fillRect(x - 1, gy - 8, 2, 2)
                    }
                }
                // its shell in flight
                if (p.shot) {
                    ctx.fillStyle = '#ff6666'
                    ctx.fillRect(Math.round(p.bx - cam) - 1, Math.round(p.by) - 1, 3, 3)
                }
            }
            // vents (slice 3): warn = a dark bulge with a pulsing hot crack and
            // dust; erupt = the crawler climbing out through the opened mouth.
            // Vents never carve the terrain — an opening, not a blast.
            for (const v of g.vents) {
                const x = Math.round(v.x - cam)
                if (x < -16 || x > W + 16) continue
                const gy = Math.round(groundAt(g.terrain, v.x))
                const pulse = (g.tick >> 3) % 2 === 0
                if (v.phase === 'warn') {
                    const p = Math.min(1, v.t / (VENT_WARN + 1))
                    ctx.fillStyle = '#2a1c12' // the swelling mound
                    const bh = 1 + Math.round(3 * p)
                    ctx.fillRect(x - 5, gy - bh, 10, bh)
                    ctx.fillStyle = pulse ? '#ffaa33' : '#ff6633' // the crack
                    ctx.fillRect(x - 1, gy - bh, 2, bh)
                    if (v.t > 20) {
                        // dust off the rim, deterministic off v.t
                        ctx.fillStyle = 'rgba(201,168,106,0.7)'
                        ctx.fillRect(x - 6, gy - 2 - ((v.t >> 2) % 5), 1, 1)
                        ctx.fillRect(x + 5, gy - 3 - ((v.t >> 3) % 4), 1, 1)
                    }
                } else {
                    const p = Math.min(1, v.t / (VENT_ERUPT + 1))
                    const cy = gy + Math.round(6 * (1 - p)) // climbs from below the rim
                    ctx.fillStyle = '#2a1c12' // the opened mouth
                    ctx.fillRect(x - 6, gy - 2, 12, 3)
                    ctx.fillStyle = '#7fd8a0' // the rising body — the crawler's own mint
                    ctx.fillRect(x - 4, cy - 7, 8, 5)
                    if (p > 0.5) {
                        ctx.fillStyle = '#ff4444'
                        ctx.fillRect(x + 1, cy - 6, 2, 2)
                    }
                    ctx.fillStyle = 'rgba(201,168,106,0.8)' // dust ring at the rim
                    ctx.fillRect(x - 7 - (v.t >> 2), gy - 2, 2, 1)
                    ctx.fillRect(x + 5 + (v.t >> 2), gy - 2, 2, 1)
                }
            }
            // crawlers (slice 2): squat mint bugs, legs working on the ground,
            // tucked in mid-leap; the eye faces the way it tracks
            for (const c of g.crawlers) {
                const x = Math.round(c.x - cam)
                if (x < -16 || x > W + 16) continue
                const y = Math.round(c.y)
                const step = (g.tick >> 3) % 2 // leg animation off the tick — deterministic
                ctx.fillStyle = '#2f6f4f'
                if (c.grounded) {
                    ctx.fillRect(x - 4, y - 3 + (step ? 1 : 0), 2, 3)
                    ctx.fillRect(x + 2, y - 3 + (step ? 0 : 1), 2, 3)
                } else {
                    ctx.fillRect(x - 3, y - 2, 2, 2)
                    ctx.fillRect(x + 1, y - 2, 2, 2)
                }
                ctx.fillStyle = '#7fd8a0'
                ctx.fillRect(x - 5, y - 8, 10, 5) // body
                ctx.fillStyle = '#4f9f6f'
                ctx.fillRect(x - 5, y - 5, 10, 2) // underside
                ctx.fillStyle = '#a8ecc4'
                ctx.fillRect(x - 3, y - 9, 6, 1) // shell ridge
                ctx.fillStyle = '#ff4444'
                ctx.fillRect(x + (c.face >= 0 ? 2 : -4), y - 7, 2, 2) // eye
            }
            // UFO
            if (g.ufo) {
                const x = Math.round(g.ufo.x - cam)
                const y = Math.round(g.ufo.y)
                ctx.fillStyle = '#8fb8d8'
                ctx.fillRect(x - 10, y - 2, 20, 4) // hull
                ctx.fillStyle = '#c8e4f8'
                ctx.fillRect(x - 4, y - 6, 8, 4) // dome
                ctx.fillStyle = '#ff5555'
                ctx.fillRect(x - 1, y + 1, 2, 2) // belly light
            }
            // bombs
            for (const b of g.bombs) {
                ctx.fillStyle = (g.tick >> 2) % 2 === 0 ? '#ffaa33' : '#ff6633'
                ctx.fillRect(Math.round(b.x - cam) - 1, Math.round(b.y) - 2, 3, 4)
            }
            // shots
            ctx.fillStyle = '#aaffaa'
            for (const sh of g.shots) {
                ctx.fillRect(Math.round(sh.x - cam), Math.round(sh.y), 4, 1)
            }
            // booms: expanding rings, our own flash (crawler deaths are mint)
            for (const b of g.booms) {
                const t = b.t / 26
                const r = 2 + t * (b.kind === 'death' ? 16 : b.kind === 'crawler' ? 8 : 11)
                ctx.strokeStyle = b.kind === 'crawler'
                    ? `rgba(127,216,160,${1 - t})`
                    : `rgba(255,${180 - Math.round(t * 120)},60,${1 - t})`
                ctx.lineWidth = t < 0.4 ? 2 : 1
                ctx.beginPath()
                ctx.arc(b.x - cam, b.y, r, 0, Math.PI * 2)
                ctx.stroke()
            }
        }

        const paintHud = (g) => {
            ctx.font = '8px monospace'
            ctx.textBaseline = 'top'
            ctx.fillStyle = '#e8e8ff'
            ctx.fillText(`SCORE ${String(g.score).padStart(6, '0')}`, 6, 5)
            ctx.fillText(`LEVEL ${g.level}`, W / 2 - 20, 5)
            ctx.fillText('LIVES ' + '|'.repeat(Math.max(0, g.lives)), W - 60, 5)
            if (g.phase === 'clear') {
                ctx.font = 'bold 12px monospace'
                ctx.fillStyle = '#ffe9a0'
                ctx.fillText('LEVEL CLEAR!', W / 2 - 38, H / 2 - 6)
            }
        }

        const paint = () => {
            const g = screenRef.current === 'attract' ? demo : gs
            if (!g) return
            const cam = g.cam
            paintWorld(g, cam)
            paintEntities(g, cam)
            paintJeep(g, cam)
            paintHud(g)
        }

        // ---------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) acc = 0
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, plan(demo))
                        if (demo.phase === 'dead' || demo.phase === 'clear') buildDemo()
                    } else if (screenRef.current === 'play' && gs) {
                        if (gs.phase === 'clear') {
                            if (++clearT > 90) { gs = nextLevel(gs); clearT = 0 }
                        } else {
                            step(gs, { left: keys.l, right: keys.r, a: keys.a, b: keys.b })
                            sfx(gs)
                            finish(gs)
                        }
                    }
                }
            }
            paint()
        }

        // ---------------------------------------------------- input ----
        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.l = true
            else if (code === 'ArrowRight') keys.r = true
            else if (code === 'Space' || code === 'ArrowUp') keys.a = true
            else if (code === 'KeyX' || code === 'KeyB') keys.b = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            else if (e.code === 'ArrowRight') keys.r = false
            else if (e.code === 'Space' || e.code === 'ArrowUp') keys.a = false
            else if (e.code === 'KeyX' || e.code === 'KeyB') keys.b = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay()
            }
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // pixel title: integer scale where we can, continuous below 1x
            let sc = Math.min((r.width - 8) / W, (r.height - 60) / H)
            if (sc >= 1) sc = Math.floor(sc)
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
        }
        window.addEventListener('resize', resize)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__craterhopTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s ? s.tick : 0, phase: s ? s.phase : null,
                        jeepX: s ? Math.round(s.jeep.x) : 0, jeepY: s ? Math.round(s.jeep.y) : 0,
                        grounded: s ? s.jeep.grounded : false,
                        pods: s ? s.pods.length : 0, ufo: s ? !!s.ufo : false,
                        crawlers: s ? s.crawlers.length : 0,
                        vents: s ? s.vents.length : 0,
                        score: s ? s.score : 0, lives: s ? s.lives : 0, level: s ? s.level : 0,
                        kills: s ? s.stats.kills : 0, craters: s ? s.stats.craters : 0,
                        hash: s ? stateHash(s) : 0,
                    }
                },
                start: () => startPlay(),
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'crater-hop',
                buttons: ['left', 'right', 'a', 'b'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame({ seed: contractSeed })
                    keys = { l: false, r: false, a: false, b: false }
                    clearT = 0
                    muzzleUntil = 0
                    dust = []
                    buildStars(contractSeed)
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.phase === 'dead') return
                    if (gs.phase === 'clear') {
                        if (++clearT > 90) { gs = nextLevel(gs); clearT = 0 }
                        return
                    }
                    step(gs, { left: !!pad.left, right: !!pad.right, a: !!pad.a, b: !!pad.b })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.phase === 'dead',
                    lives: gs.lives, level: gs.level, phase: gs.phase,
                    seed: contractSeed,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                draw: () => paint(),
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.phase === 'dead', phase: gs ? gs.phase : 'attract' }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__craterhopTest) delete window.__craterhopTest; unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && !rotHint && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-amber-300">{PRESS}</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <p className="text-2xl font-bold text-red-400 mb-4">JEEP LOST</p>
                    <p className="text-amber-200">SCORE {String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-amber-200/70 mt-1">LEVEL {finalInfo.level} — {finalInfo.kills} KILLS — {finalInfo.craters} CRATERS</p>
                    <p className="text-sm text-zinc-400 mt-6 animate-pulse">PRESS ANY KEY TO DRIVE AGAIN</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === LABEL)} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} secondAction={{ label: 'FIRE', code: 'KeyX' }} />
        </div>
    )
}

export default CraterHopGame