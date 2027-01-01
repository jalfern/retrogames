// Q*BERT — the arcade shell over ./sim.js (the pure, audited simulation) and
// ./planner.js (the autopilot that scripts the attract demo). 256x224, the
// Gottlieb cabinet: starfield, the 28-cube iso pyramid, Coily, red balls,
// Ugg/Wrongway, Sam & Slick, flying discs and the "@!#?@!" balloon. The sim
// owns every rule; this file only paints and listens.
// Verify with `npm run qbertcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import AttractMessage from '../../components/AttractMessage'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, padDiagonals, stateHash, cubeXY, bonusXY, BONUS_FIELD, id, ROWS, CUBES, neededCubes, W, H, FIXED_DT, HOP_TICKS, TUNNEL, COILY_BALL_TICKS } from './sim.js'
import { plan } from './planner.js'
import { sfxFor } from './sound.js'
import {
    bertFrame, BERT_LAND_TICKS, bertTuft, DISC_FRAMES, DISC_R, DISC_RY, textWidth,
    HW, HH, BALL_FRAMES, BALL_W, COILY_BALL_W, COILY_BALL_BOT,
} from './art.js'
import { PAINTERS, SKIN_IDS, skinFromLocation, rememberSkin } from './reimagined.js'

const SIM_MS = FIXED_DT
// sim.js hops a red ball one cube per BALL_STEP ticks (b.stepT = 20); the render
// boings once per cube, keyed off that same step.
const BALL_STEP = 20

const QBertGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [finalInfo, setFinalInfo] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the BFS prover climbs
    const watchingRef = useRef(false)
    const [skinUi, setSkinUi] = useState(() => skinFromLocation()) // #3096 skins
    const skinToggleRef = useRef(() => {})

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const setSc = (s) => { screenRef.current = s; setScreen(s) }

        // #3096 SKINS — the painter is chosen once per skin and swapped live;
        // the sim never sees it. Classic is the default and byte-frozen; the
        // URL (?style=) and the STYLE pill switch to Obsidian & Orchid.
        let skin = skinFromLocation()
        let PA = PAINTERS[skin]
        const setSkinStyle = (v) => {
            if (!SKIN_IDS.includes(v) || v === skin) return
            skin = v
            PA = PAINTERS[v]
            rememberSkin(v)
            setSkinUi(v)
        }
        skinToggleRef.current = () => setSkinStyle(skin === 'reimagined' ? 'classic' : 'reimagined')

        const canvas = document.createElement('canvas')
        canvas.dataset.qbertStage = '1'
        canvas.width = W
        canvas.height = H
        canvas.className = 'block'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = null
        let demo = null
        let raf = 0, last = 0, acc = 0
        const held = { up: false, dn: false, lf: false, rt: false }
        let parts = []
        let popups = []
        let toast = 0, toastMsg = '', toastCol = '#f8d800'
        let shake = 0
        let flash = 0
        let topScore = 0
        let lastActive = 0
        try { topScore = Number(localStorage.getItem('arcade.qbert.top') || 0) || 0 } catch { /* private mode */ }

        const say = (m, c) => { toastMsg = m; toast = 110; toastCol = c || PA.chrome.toast }

        const burst = (x, y, col, n = 12) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.6 + (i % 3) * 0.5), vy: Math.sin(a) * (0.6 + (i % 3) * 0.5) - 0.5, ttl: 26 + (i % 3) * 8, col })
            }
        }

        // The SFX table is the pure contract (sound.js), pinned by qbertcheck:
        // the shell is a dumb player and plays exactly what the table says.
        const playSfx = (e) => {
            for (const op of sfxFor(e)) {
                if (op.k === 'tone') audioController.playTone(op.f, op.d, op.type, op.v, op.at)
                else if (op.k === 'sweep') audioController.playSweep(op.f0, op.f1, op.d, op.type, op.v)
                else if (op.k === 'fanfare') audioController.playFanfare()
                else if (op.k === 'jingle') audioController.playDeath()
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'points' && e.pts >= 50) popups.push({ x: e.x, y: e.y - 14, msg: `+${e.pts}`, ttl: 55 })
                if (e.t === 'death') { burst(e.x, e.y, PA.chrome.death, 14); shake = 12; flash = 6 }
                // #3145 — a rejected press gets a small defiant puff at the
                // feet (the sound comes from the same event via the SFX table).
                if (e.t === 'nope') burst(e.x, e.y + 4, PA.chrome.popBright, 4)
                if (e.t === 'snakelure') { burst(e.x, e.y, PA.chrome.lure, 10); popups.push({ x: e.x, y: e.y - 12, msg: '+500', ttl: 60 }) }
                // the hatch: the ball is gone, the snake is here — a purple
                // burst in the ball's own color marks the change of rules
                if (e.t === 'coilyhatch') { burst(e.x, e.y - 6, PA.chrome.coily, 12); shake = 6 }
                if (e.t === 'clear') say(`ROUND ${e.level} CLEAR  +${e.bonus}`, PA.chrome.clear)
                // the bonus green-field (#6941): the field's card, a pickup
                // popup + sparkle per creature, and the field-clear fanfare
                if (e.t === 'bonusstart') say('BONUS ROUND', PA.chrome.clear)
                if (e.t === 'bonuspick') { popups.push({ x: e.x, y: e.y - 16, msg: `+${e.value}`, ttl: 55 }); burst(e.x, e.y - 6, PA.chrome.popBright, 8) }
                if (e.t === 'bonusclear') say(`FIELD CLEAR  +${e.bonus}`, PA.chrome.clear)
                if (!audible) continue
                playSfx(e)
            }
        }

        const finish = (s) => {
            if (!s.end) return
            const best = Math.max(s.players[0].total, s.players[1].total)
            if (best > topScore) {
                topScore = best
                try { localStorage.setItem('arcade.qbert.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ p1: s.players[0].score, p2: s.players[1].score, level: s.level, top: topScore })
            setSc('over')
        }

        const startPlay = () => {
            // #737: honor ?seed=N so a filed feedback report's seed replays this exact world.
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? { seed: pin >>> 0 || 1 } : { seed: (Date.now() & 0xffff) | 1 })
            parts = []
            popups = []
            lastActive = 0
            setFinalInfo(null)
            watchingRef.current = false // #1637 a new run starts with the stick in your hand
            setWatching(false)
            setSc('play')
            audioController.startMusic('qbert')
        }

        const buildDemo = () => { demo = makeGame({ seed: 0xbeef }) }

        // ------------------------------------------------------------ paint ----
        const bertPos = (s) => {
            const p = s.player
            // the bonus field is flat: the same hop arc over bonusXY cells
            const pos = s.phase === 'bonus' ? bonusXY : cubeXY
            if (p.ride) {
                const k = p.ride.t / 44
                return { x: p.ride.discX ?? W / 2, y: 26 - Math.sin(k * Math.PI) * 12 }
            }
            if (p.hop) {
                const k = p.hop.k ?? p.hop.t / 12
                const to = pos(p.hop.tr, p.hop.tc)
                return {
                    x: p.hop.x0 + (to.x - p.hop.x0) * k,
                    y: p.hop.y0 + (to.y - p.hop.y0) * k - Math.sin(k * Math.PI) * 10,
                }
            }
            return pos(p.r, p.c)
        }

        const paintWorld = (s) => {
            const t = s.tick
            PA.paintBg(ctx, W, H, t)
            // the bonus green-field replaces the whole pyramid view (#6941)
            if (s.phase === 'bonus') { paintBonus(s); return }
            // the mouths seat on the floor line (#12445 gap 1): foot columns
            // first, slabs over them so the sill closes the seam
            PA.tunnelFoot(ctx, -1)
            ctx.drawImage(PA.tunnelSprite(-1), TUNNEL.left.x0, TUNNEL.left.y0)
            PA.tunnelFoot(ctx, 1)
            ctx.drawImage(PA.tunnelSprite(1), TUNNEL.right.x0, TUNNEL.right.y0)
            // the pyramid's grounded base (#9075 gap 3): plinth + contact
            // shadow under the bottom row, so the cubes seat INTO it below
            PA.pyramidBase(ctx, W, H)
            // discs
            for (const d of s.discs) ctx.drawImage(PA.discSprite(Math.floor(t / 4) % DISC_FRAMES), Math.round(d.x - DISC_R), Math.round(d.y - (DISC_RY + 1)))
            // cubes back row to front
            const slickCubes = new Set()
            const slickSliders = []
            for (const sl of s.slicks) {
                if (sl.in > 0 || sl.out > 0) slickSliders.push(sl)
                else slickCubes.add(id(sl.r, sl.c))
                for (const tr of sl.trail) slickCubes.add(tr.cube)
            }
            for (let r = 0; r < ROWS.length; r++) {
                for (let c = 0; c < ROWS[r]; c++) {
                    const i = id(r, c)
                    const checker = (r + c) % 2 === 0
                    const { x, y } = cubeXY(r, c)
                    ctx.drawImage(PA.cubeSprite({ mode: s.mode, color: s.colors[i], checker }), Math.round(x - HW), Math.round(y - HH))
                    if (slickCubes.has(i)) {
                        ctx.globalAlpha = 0.8
                        ctx.drawImage(PA.slickSprite(), Math.round(x - HW), Math.round(y - HH))
                        ctx.globalAlpha = 1
                    }
                }
            }
            // Slick in its tunnel slides (entry/exit): the diamond travels on
            // its own x, so it draws free of the cube it is leaving or joining
            for (const sl of slickSliders) {
                const y = cubeXY(sl.r, sl.c).y
                ctx.globalAlpha = 0.8
                ctx.drawImage(PA.slickSprite(), Math.round(sl.x - HW), Math.round(y - HH))
                ctx.globalAlpha = 1
            }
            // snakes — the ball phase paints Coily's purple ball (the same
            // boing cadence as the red ball, one squash per bounce); once it
            // hatches at the bottom row it is the coil sprite again
            for (const sn of s.snakes) {
                if (sn.ball) {
                    // dropT counts down from COILY_BALL_TICKS and resets on the
                    // bounce, so elapsed-since-impact drives the squash frame;
                    // mid-drop (the entry fall) holds the round frame
                    const bf = sn.enter > 0 ? 2 : Math.floor(((COILY_BALL_TICKS - sn.dropT) / COILY_BALL_TICKS) * BALL_FRAMES) % BALL_FRAMES
                    const yy = sn.enter > 0 ? cubeXY(0, 0).y - HH - sn.enter * 4 : sn.y - COILY_BALL_BOT - 3
                    ctx.drawImage(PA.coilyBallSprite(bf), Math.round(sn.x - COILY_BALL_W / 2), Math.round(yy))
                    continue
                }
                const fr = Math.floor(t / 6) % 2
                const sp = PA.coilySprite(fr)
                const yy = sn.enter > 0 ? cubeXY(0, 0).y - HH - sn.enter * 4 : sn.y - HH - 10
                ctx.drawImage(sp, Math.round(sn.x - 11), Math.round(yy))
            }
            // runners
            for (const u of s.runners) {
                const { y } = cubeXY(u.row, 0)
                // rising stretch / falling brace off the sim's hop phase, drawn
                // at the runner's hop height above the row's feet line (the
                // sprite's feet sit on its last row, RUNNER_H 16)
                ctx.drawImage(PA.runnerSprite(u.kind, u.vy > 0 ? 0 : 1), Math.round(u.x - 8), Math.round(y - 8 - u.y))
            }
            // red balls — one boing per cube (ballScale, pinned by qbertcheck). The
            // frame runs off the ball's own tick so the squash lands on each cube
            // impact (sim.js hops a ball one cube per BALL_STEP ticks).
            for (const b of s.balls) {
                const bf = Math.floor(((b.t % BALL_STEP) / BALL_STEP) * BALL_FRAMES) % BALL_FRAMES
                ctx.drawImage(PA.ballSprite(bf), Math.round(b.x - BALL_W / 2), Math.round(b.y - 18))
            }
            paintBert(s)
        }

        // Q*BERT — the hop is a real leap (bertFrame, pinned by qbertcheck):
        // the up-hop tucks + smiles at the apex, the down-hop stretches, and
        // a down-landing plays the two-frame splayed squash before idle.
        const paintBert = (s) => {
            const p = s.player
            if (!(p.invuln > 0 && Math.floor(p.invuln / 4) % 2 === 0 && screenRef.current === 'play')) {
                let ph = 'idle', k = 0
                if (p.dying > 0) ph = 'dying'
                else if (p.hop) { ph = p.hop.tr < p.hop.fr ? 'up' : 'down'; k = p.hop.t / HOP_TICKS }
                else if (!p.ride && p.lastLandDown && s.tick - s.lastLandTick < BERT_LAND_TICKS) { ph = 'land'; k = (s.tick - s.lastLandTick) / BERT_LAND_TICKS }
                const bp = bertPos(s)
                // the crown tuft rides the hop schedule (ART.md Rule 2): the
                // idle breath sway is a tick-parity step, never a free clock
                const tuft = bertTuft(ph, k, ph === 'idle' ? Math.floor(s.tick / 30) % 2 : 0)
                ctx.drawImage(PA.bertSprite(bertFrame(ph, k), p.facing, tuft), Math.round(bp.x - 9), Math.round(bp.y - 14))
                if (p.dying > 0 && s.balloon) {
                    const bw = textWidth(s.balloon, 1) + 6
                    const bx = Math.round(bp.x - bw / 2), by = Math.round(bp.y - 30)
                    ctx.fillStyle = PA.chrome.balloon
                    ctx.fillRect(bx, by, bw, 9)
                    pxTri(bx + bw / 2 - 2, by + 9)
                    PA.text5(ctx, s.balloon, bx + 3, by + 2, PA.chrome.balloonText, 1)
                }
            }
        }

        // the bonus green-field (#6941): flat checker plate, creatures bobbing on
        // their cells, Q*BERT hopping cell to cell over the top.
        const paintBonus = (s) => {
            // the ground first (#6955): plinth + earth/pedestal so the plate
            // sits on something instead of floating in the pyramid's sky
            PA.bonusStage(ctx, W, H)
            ctx.drawImage(PA.bonusFieldSprite(), BONUS_FIELD.x, BONUS_FIELD.y)
            for (const c of s.bonus.creatures) {
                if (c.got) continue
                const at = bonusXY(c.r, c.c)
                const fr = Math.floor(s.tick / 10 + c.r * 7 + c.c * 3) % 2
                ctx.drawImage(PA.critterSprite(Math.round(c.value / 100) - 1, fr), Math.round(at.x - 8), Math.round(at.y - 15))
            }
            paintBert(s)
        }

        const pxTri = (x, y) => {
            ctx.fillStyle = PA.chrome.balloon
            ctx.beginPath()
            ctx.moveTo(x, y); ctx.lineTo(x + 4, y); ctx.lineTo(x + 2, y + 3)
            ctx.closePath(); ctx.fill()
        }

        const paintHud = (s) => {
            const on1 = s.active === 0, on2 = s.active === 1
            PA.paintPlate(ctx, W, H)
            // both players' scores; the active one is bright (the 2P turn cue)
            PA.text5(ctx, `1 ${String(s.players[0].score).padStart(6, '0')}`, 4, 3, on1 ? PA.chrome.active : PA.chrome.inactive, 1)
            PA.text5(ctx, `2 ${String(s.players[1].score).padStart(6, '0')}`, 4, 11, on2 ? PA.chrome.active : PA.chrome.inactive, 1)
            const lv = `ROUND ${s.level}`
            PA.text5(ctx, lv, W / 2 - textWidth(lv, 2) / 2, 2, PA.chrome.round, 2)
            // the bonus field swaps the cube counter for its own collect tally
            const pr = s.phase === 'bonus'
                ? `${s.bonus.taken}/${s.bonus.creatures.length}`
                : `${28 - neededCubes(s).length}/28`
            PA.text5(ctx, pr, W / 2 - textWidth(pr, 2) / 2, 13, PA.chrome.left, 2)
            for (let i = 0; i < s.players[s.active].lives; i++) PA.lifeGlyph(ctx, W - 8 - (i + 1) * 9, 3)
        }

        const paint = () => {
            ctx.save()
            if (shake > 0) {
                ctx.translate(((shake * 7919) % 5) - 2, ((shake * 104729) % 5) - 2)
                shake--
            }
            ctx.fillStyle = '#000'
            ctx.fillRect(-4, -4, W + 8, H + 8)
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) { ctx.restore(); return }
            paintWorld(s)
            paintHud(s)
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.ttl--
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.y -= 0.3; p.ttl--
                const tw = textWidth(p.msg, 1)
                const tx = p.x - tw / 2
                // #9075 gap 4: a 1px sky-dark shadow under the glyphs (the
                // arcade's outlined-text trick) so the score float keeps its
                // edge against the sky AND the cube field behind it
                if (PA.chrome.popShadow) PA.text5(ctx, p.msg, tx + 1, p.y + 1, PA.chrome.popShadow, 1)
                PA.text5(ctx, p.msg, tx, p.y, p.ttl > 20 ? PA.chrome.popBright : PA.chrome.popFade, 1)
            }
            if (flash > 0) {
                ctx.fillStyle = `rgba(${PA.chrome.flash},${flash / 20})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            if (s.pending && screenRef.current !== 'over' && s.phase !== 'bonus') {
                // the bonus field announces its own clear (FIELD CLEAR toast from
                // the bonusclear event) — never the ROUND CLEAR banner over it
                const b = 'ROUND CLEAR!'
                PA.text5(ctx, b, W / 2 - textWidth(b, 2) / 2, 96, PA.chrome.clear, 2)
            }
            if (toast > 0) {
                PA.text5(ctx, toastMsg, W / 2 - textWidth(toastMsg, 2) / 2, 118, toastCol, 2)
                toast--
            }
            ctx.restore()
        }

        // ----------------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) return
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    const input = padDiagonals(held.up, held.dn, held.lf, held.rt)
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, plan(demo))
                        if (demo.end || (demo.pending && demo.pending.t <= 0)) buildDemo()
                        handleEvents(demo, false)
                    } else if (screenRef.current === 'play' && gs && !gs.end) {
                        // #1637 WATCH: the BFS prover climbs in the player's boots.
                        step(gs, watchingRef.current ? plan(gs) : input)
                        handleEvents(gs, true)
                        finish(gs)
                        if (gs && !gs.end && gs.active !== lastActive) {
                            lastActive = gs.active
                            say(`PLAYER ${gs.active + 1}`, PA.chrome.player)
                        }
                    }
                }
            }
            paint()
        }

        // ------------------------------------------------------------ input ----
        const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            // #3096 SKINS: S flips the look on any screen — a style choice
            // should never cost you a run.
            if (code === 'KeyS') { setSkinStyle(skin === 'reimagined' ? 'classic' : 'reimagined'); return }
            if (code === 'Question') {
                if (screenRef.current === 'play') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }
                return
            }
            if (ARROWS.includes(code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            // #1637 WATCH: Y hands the pyramid to the prover; any driving key takes it back.
            if (isWatchKey(e)) {
                if (sc === 'play') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            const tookOver = watchingRef.current && isTakeoverKey(e)
            if (tookOver) { watchingRef.current = false; setWatching(false); playWatchStop() }
            // #3145 — the cabinet's 4-way stick had no A button, so Space never
            // reaches the sim; the pad still advertises it, so the press gets
            // the rejected-hop's honk + puff. Feedback only, zero mechanics
            // (and while WATCH holds, the takeover blip above already answered).
            if (code === 'Space' && !e.repeat && !tookOver && gs && !gs.end) {
                playSfx({ t: 'nope' })
                const bp = bertPos(gs)
                burst(bp.x, bp.y + 4, PA.chrome.popBright, 4)
            }
            if (code === 'ArrowUp') held.up = true
            else if (code === 'ArrowDown') held.dn = true
            else if (code === 'ArrowLeft') held.lf = true
            else if (code === 'ArrowRight') held.rt = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowUp') held.up = false
            else if (e.code === 'ArrowDown') held.dn = false
            else if (e.code === 'ArrowLeft') held.lf = false
            else if (e.code === 'ArrowRight') held.rt = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                startPlay()
                return
            }
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } // #1637 a tap takes the hat back
        }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const s = fitFill(W, H, r.width - 8, r.height - 60)
            canvas.style.width = `${W * s}px`
            canvas.style.height = `${H * s}px`
        }
        window.addEventListener('resize', resize)

        buildDemo()
        resize()
        raf = requestAnimationFrame(frame)

        // ------------------------------------------------------- DEV hook ----
        // #1200: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.players[gs.active].score, done: !!gs.end, seed: gs.seed, x: gs.player.c, y: gs.player.r }))

        if (import.meta.env.DEV) {
            const live = () => (screenRef.current === 'attract' ? demo : gs)
            window.__qbertTest = {
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover climbing?
                probe: () => {
                    const s = live()
                    const bp = bertPos(s)
                    return {
                        screen: screenRef.current,
                        level: s.level, mode: s.mode, active: s.active, phase: s.phase,
                        score: s.players[s.active].score, lives: s.players[s.active].lives, flips: s.flips,
                        players: s.players.map((p) => ({ score: p.score, total: p.total, lives: p.lives })),
                        needed: neededCubes(s).length,
                        cubes: CUBES.map((i) => s.colors[i]).join(''),
                        r: s.player.r, c: s.player.c, px: Math.round(bp.x), py: Math.round(bp.y),
                        hop: !!s.player.hop, ride: !!s.player.ride, dying: s.player.dying,
                        balloon: s.balloon,
                        bonus: s.bonus ? { taken: s.bonus.taken, left: s.bonus.creatures.filter((k) => !k.got).length, total: s.bonus.total } : null,
                        snakes: s.snakes.map((sn) => ({ r: sn.r, c: sn.c, x: Math.round(sn.x), y: Math.round(sn.y) })),
                        balls: s.balls.map((b) => ({ r: b.r, c: b.c, x: Math.round(b.x), y: Math.round(b.y) })),
                        runners: s.runners.map((u) => ({ row: u.row, x: Math.round(u.x), y: Math.round(u.y) })),
                        slicks: s.slicks.map((sl) => ({ r: sl.r, c: sl.c })),
                        discs: s.discs.map((d) => ({ x: Math.round(d.x), y: d.y })),
                        pending: !!s.pending, over: !!s.end, tick: s.tick, topScore,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                skin: () => skin,
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
                place: (r, c) => {
                    if (!gs || gs.end) return false
                    gs.player.r = r; gs.player.c = c; gs.player.hop = null; gs.player.ride = null; gs.player.invuln = 0
                    return true
                },
                placeSnake: (r, c) => {
                    if (!gs || gs.end) return false
                    gs.snakes.push({ r, c, enter: 0, dropT: 30, x: cubeXY(r, c).x, y: cubeXY(r, c).y })
                    return true
                },
                calm: () => {
                    if (!gs) return false
                    gs.snakes = []; gs.balls = []; gs.runners = []; gs.slicks = []
                    gs.ballTimer = 1e9; gs.runnerTimer = 1e9; gs.slickTimer = 1e9; gs.nextSnakeAt = 1e9
                    return true
                },
                placeBall: (r, c) => {
                    if (!gs || gs.end) return false
                    gs.balls.push({ side: c === 0 ? -1 : 1, r, c, t: 0, stepT: 999, x: cubeXY(r, c).x, y: cubeXY(r, c).y })
                    return true
                },
                placeDisc: (x) => {
                    if (!gs || gs.end) return false
                    gs.discs[0].x = x
                    return true
                },
                setColors: () => {
                    if (!gs || gs.end) return false
                    for (let i = 0; i < 64; i++) gs.colors[i] = 1
                    return true
                },
            }
            mountDbg({
                title: 'Q*BERT',
                getState: () => {
                    if (!gs) return ['no game']
                    const lines = [
                        `round=${gs.level} mode=${gs.mode} P${gs.active + 1} score=${gs.players[gs.active].score} tick=${gs.tick} end=${gs.end || '-'}`,
                        `@${gs.player.r},${gs.player.c} up=${gs.player.upChain} flips=${gs.flips} needed=${neededCubes(gs).length}`,
                        `P1 ${gs.players[0].score}/${gs.players[0].lives}L  P2 ${gs.players[1].score}/${gs.players[1].lives}L`,
                        `snakes=${gs.snakes.map((s) => `${s.r},${s.c}`).join(' ')} balls=${gs.balls.length} runners=${gs.runners.length} slicks=${gs.slicks.length}`,
                    ]
                    if (gs.phase === 'bonus' && gs.bonus) lines.splice(1, 0, `BONUS FIELD ${gs.bonus.taken}/${gs.bonus.creatures.length} taken (${gs.bonus.total} pot)`)
                    return lines
                },
                actions: [
                    { label: 'START', run: () => { startPlay(); return 'one bird' } },
                    { label: 'ALL GREEN BUT APEX', run: () => {
                        if (!gs || gs.end || screenRef.current !== 'play') return 'no live round'
                        for (let i = 0; i < 64; i++) gs.colors[i] = gs.mode === 1 ? 1 : 0
                        return 'one hop from clearing the round'
                    } },
                    { label: 'DROP COILY', run: () => {
                        if (!gs || gs.end || screenRef.current !== 'play') return 'no live round'
                        if (gs.snakes.length >= 3) return 'pyramid already infested'
                        gs.snakes.push({ r: 0, c: 0, enter: 0, dropT: 40, x: cubeXY(0, 0).x, y: cubeXY(0, 0).y })
                        return 'coily lands at the apex'
                    } },
                    { label: 'NEXT ROUND', run: () => {
                        if (!gs || gs.end || gs.pending) return 'busy'
                        gs.pending = { t: 4 }
                        return 'round advance armed'
                    } },
                ],
            })
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'qbert',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    gs = makeGame({ seed: seed >>> 0 || 1 })
                    parts = []; popups = []; lastActive = 0
                    held.up = held.dn = held.lf = held.rt = false
                    toast = 0; shake = 0; flash = 0
                    setSc('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    step(gs, padDiagonals(!!pad.up, !!pad.down, !!pad.left, !!pad.right))
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.players[gs.active].score, done: !!gs.end,
                    seed: gs.seed, level: gs.level, mode: gs.mode, flips: gs.flips, phase: gs.phase,
                    qr: gs.player.r, qc: gs.player.c,
                    needed: neededCubes(gs).length, p1: gs.players[0].score, lives: gs.players[0].lives,
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
        }

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__qbertTest) delete window.__qbertTest; unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            audioController.stopMusic()
            canvas.remove()
        }
    }, [])

    const handleResume = () => { setPaused(false); pausedRef.current = false }
    const play = screen === 'play'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
                    <AttractMessage className="mb-6 text-yellow-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                    <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-cyan-100 font-mono px-6">
                    <h2 className="text-4xl font-black mb-3 text-red-400" style={{ textShadow: '3px 3px 0 #000' }}>GAME OVER</h2>
                    <div className="flex gap-10 text-lg mb-2">
                        <p className={finalInfo.p1 >= finalInfo.p2 ? 'text-yellow-300' : 'text-cyan-100/70'}>PLAYER 1<br/>{String(finalInfo.p1).padStart(6, '0')}</p>
                        <p className={finalInfo.p2 > finalInfo.p1 ? 'text-yellow-300' : 'text-cyan-100/70'}>PLAYER 2<br/>{String(finalInfo.p2).padStart(6, '0')}</p>
                    </div>
                    <p className="text-sm text-cyan-300/80 mb-4">{finalInfo.p1 === finalInfo.p2 ? 'A TIE' : `PLAYER ${finalInfo.p1 > finalInfo.p2 ? 1 : 2} WINS`}&middot; TOP {String(finalInfo.top).padStart(6, '0')} &middot; round {finalInfo.level}</p>
                    <p className="text-sm text-cyan-100/80 mb-2">ENTER / R runs it back</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'Q*BERT')} onResume={handleResume} />}
            {/* #1637 WATCH — the prover climbs the pyramid; any key, pad push or tap takes it back. */}
            {play && watching && (
                <WatchToast className="fixed z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {/* #3096 SKINS — the look toggle; classic is the default, Obsidian & Orchid the reimagine */}
            {!paused && (
                <button
                    type="button"
                    aria-label="toggle art style"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => skinToggleRef.current()}
                    className="fixed z-50 pointer-events-auto font-mono text-[10px] font-bold tracking-wider px-2 py-1 rounded-full border"
                    style={{
                        top: 'calc(5.5rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px) + var(--rail-w, 0px))',
                        color: skinUi === 'reimagined' ? '#f2c46b' : '#d9fff0',
                        background: skinUi === 'reimagined' ? 'rgba(36,21,51,0.78)' : 'rgba(5,20,14,0.72)',
                        borderColor: skinUi === 'reimagined' ? '#d8a7ff' : '#3dff9e',
                        textShadow: '0 1px 0 #000',
                    }}
                >
                    STYLE: {skinUi === 'reimagined' ? 'OBSIDIAN' : 'CLASSIC'}
                </button>
            )}
            {play && !paused && (
                <div className="fixed z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + var(--rail-w, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            <VirtualControls visible={play && !paused} diag />
        </div>
    )
}

export default QBertGame
