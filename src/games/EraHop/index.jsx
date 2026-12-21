// THE ERA HOP — the arcade shell over ./sim.js (the pure, audited simulation:
// the torus, the era flight laws, the CHRONO RING's one hop), ./bot.js (the
// attract autopilot that IS the win proof), ./art.js (the 320x224 cabinet
// look) and ./sounds.js (the synthesized cabinet). Keyboard and touch share
// one code path; the sim owns the flight, the loop's gate and the ring — this
// file only paints, listens and rumbles.
// Verify with `npm run erahopcheck` (Node, no browser).

import React, { useEffect, useRef, useState } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { useRotateHint } from '../../components/useRotateHint'
import { rumble } from '../../components/gamepadMap'
import { MESSAGES, PRESS } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { fitFill } from '../../utils/fitCanvas'
import { makeGame, step, stateHash, ringSchedule, ERAS, W, H, FIXED_DT } from './sim.js'
import { plan } from './bot.js'
import { SFX } from './sounds.js'
import { ENGINE_LAWS, ENGINE_MAX_GAIN, DUCK_TICKS, speedRatio, engineVoice } from './engineVoice.js'
import { paintWorld, paintHud, drawCanary, drawTern, drawPhoenix, drawRival, drawScout, drawRing, drawBoom, text5, textWidth } from './art.js'

const SIM_MS = FIXED_DT

const EraHopGame = () => {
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
        canvas.dataset.erahopStage = '1'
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
        let contractSeed = 0
        let raf = 0, last = 0, acc = 0
        const keys = { up: false, down: false, left: false, right: false, a: false }
        // #7476 item 8 — player two's keys (WASD + F, the BlobBattle precedent)
        // and the mode of the current run: 'solo' | 'cpu' (duel vs the bot) |
        // '2p' (two players, one keyboard). The rival exists in the sim only
        // when the mode says so; solo is byte-identical to before.
        const keys2 = { up: false, down: false, left: false, right: false, a: false }
        let duelMode = 'solo'
        let shake = 0
        let flash = 0
        let hopFx = null
        // #7476 item 6 — the bank angle: how far the nose lags the velocity
        // while turning. Purely presentational; the sim never sees it.
        let bank = 0
        let popups = []
        let parts = []
        let booms = []
        let topScore = 0
        // #7476 item 4 — the engine voice: the loop engine's lifecycle and the
        // shot-duck countdown, both frame-local.
        let engineOn = false
        let duckTicks = 0
        try { topScore = Number(localStorage.getItem('arcade.erahop.top') || 0) || 0 } catch { /* private mode */ }

        const playSfx = (id) => {
            const recipe = SFX[id]
            if (!recipe) return
            for (const v of recipe) {
                if (v.k === 'tone') audioController.playTone(v.f, v.d, v.w, v.v, v.delay)
                else if (v.k === 'sweep') audioController.playSweep(v.f0, v.f1, v.d, v.w, v.v, undefined, v.delay)
                else if (v.k === 'noise') audioController.playNoise(v.d, v.v)
                else if (v.k === 'fanfare') audioController.playFanfare()
                else if (v.k === 'death') audioController.playDeath()
            }
        }

        // ART.md rule 6: banners never draw over one another — a wave-clear and
        // a ring-open land on the same tick, so stack each new banner below the
        // ones still fully on screen (#9451).
        const say = (m, c = '#f8d030') => {
            const lane = popups.reduce((n, p) => n + (p.banner && p.ttl > 40 ? 1 : 0), 0)
            popups.push({ x: W / 2, y: 60 + lane * 12, msg: m, ttl: 80, col: c, banner: true })
        }

        const burst = (x, y, col, n = 10, spd = 1) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2
                parts.push({ x, y, vx: Math.cos(a) * (0.6 + (i % 3) * 0.5) * spd, vy: Math.sin(a) * (0.6 + (i % 3) * 0.5) * spd, ttl: 20 + (i % 3) * 7, col })
            }
        }

        const handleEvents = (s, audible) => {
            while (s.events.length) {
                const e = s.events.shift()
                if (e.t === 'shot') {
                    // #7476 item 4 — the guns sit on top of the engine bed:
                    // every shot ducks the sustained voice for a few ticks.
                    duckTicks = DUCK_TICKS
                    if (audible) playSfx(e.era === 3 ? 'shot3' : e.era === 2 ? 'shot2' : 'shot1')
                } else if (e.t === 'kill') {
                    booms.push({ x: e.x, y: e.y, age: 0, era: e.era })
                    burst(e.x, e.y, e.rival ? '#f04858' : e.era === 3 ? '#f87040' : e.era === 2 ? '#58d8f0' : '#f8d030', 9)
                    // #7476 item 8 — the rival's kills pay the rival: crimson
                    // burst, no popup, no chain shake. The streak is the
                    // player's law.
                    if (!e.rival) {
                        // #7476 item 5 — the payout reads off the kill: what it
                        // paid, and the chain link if the streak is live.
                        popups.push({
                            x: Math.min(W - 30, Math.max(30, e.x)),
                            y: Math.max(14, e.y - 14),
                            msg: e.chain >= 2 ? `+${e.pay} x${e.chain}` : `+${e.pay}`,
                            ttl: 40,
                            col: e.chain >= 2 ? '#f89030' : '#f8d030',
                        })
                        shake = Math.max(shake, 3 + Math.min(e.chain - 1, 4))
                    }
                    if (audible) playSfx('kill')
                } else if (e.t === 'rivalDeath') {
                    // the rival went down (#7476 item 8) — same comic burst,
                    // crimson, no flash: the player's screen is not the funeral.
                    booms.push({ x: e.x, y: e.y, age: 0, era: s.era })
                    burst(e.x, e.y, '#f04858', 14, 1.3)
                    shake = 12
                    if (audible) playSfx('death')
                } else if (e.t === 'rivalHop') {
                    // the rival touched the ring — it pays its bonus and the
                    // ring STAYS OPEN for the player's ladder.
                    say('RIVAL TOOK THE RING — IT STAYS OPEN', '#f04858')
                    if (audible) playSfx('ring')
                } else if (e.t === 'duelwon') {
                    if (audible) playSfx('gameover')
                } else if (e.t === 'extralife') {
                    // #7476 item 5 — the arcade's silent gift, said out loud.
                    say('EXTRA LIFE!', '#58f878')
                    burst(s.player.x, s.player.y, '#58f878', 14, 1.2)
                    if (audible) playSfx('extra')
                } else if (e.t === 'waveClear') {
                    say(`WAVE ${e.wave} CLEARED +250`, '#58f878')
                    if (audible) playSfx('wave')
                } else if (e.t === 'ringSpawn') {
                    say('THE CHRONO RING OPENS', '#f8d030')
                    burst(e.x, e.y, '#f8d030', 12, 0.7)
                    if (audible) playSfx('ring')
                } else if (e.t === 'scoutLeave') {
                    // the break-off (#7476 #1): a scout whose life ran out —
                    // a small ember puff where it peeled away, no fanfare.
                    burst(e.x, e.y, '#a8b0b8', 4, 0.5)
                } else if (e.t === 'transform') {
                    flash = 16
                    shake = 10
                    // #7476 item 3: the hop is a time-machine event — the old
                    // sky gives way to the new one row by row, the era plate
                    // split-flaps over. The sim already flipped; this is paint.
                    hopFx = { t: 0, total: 50, from: s.era === 2 ? 1 : 2, to: s.era }
                    rumble(250, 1)
                    burst(s.player.x, s.player.y, '#fff8d8', 18, 1.6)
                    if (s.era === 3) say('ERA III — THE PHOENIX YEARS', '#f87040')
                    else say('ERA II — THE MACH YEARS', '#58d8f0')
                    if (audible) playSfx('transform')
                } else if (e.t === 'death') {
                    booms.push({ x: e.x, y: e.y, age: 0, era: s.era })
                    burst(e.x, e.y, '#f04030', 14, 1.3)
                    shake = 12
                    flash = 8
                    rumble(300, 1)
                    if (audible) playSfx('death')
                } else if (e.t === 'gameover') {
                    if (audible) playSfx('gameover')
                }
            }
        }

        const finish = (s) => {
            if (!s.end) return
            if (s.score > topScore) {
                topScore = s.score
                try { localStorage.setItem('arcade.erahop.top', String(topScore)) } catch { /* private mode */ }
            }
            overAtRef.current = performance.now()
            setFinalInfo({ score: s.score, won: s.won, era: s.era, kills: s.stats.kills, top: topScore, duelwon: s.end.reason === 'duelwon' })
            setSc('over')
        }

        const startPlay = (mode) => {
            // #7476 item 8 — the mode comes from the attract keys (2/3); no
            // argument (the over screen's "fly it again") keeps the last mode.
            duelMode = mode || duelMode || 'solo'
            // human runs get a fresh seed — the ring and the swarm differ per
            // run; contract runs get the exact seed the harness hands us
            gs = makeGame({ seed: (Date.now() % 0xffffffff) >>> 0, duel: duelMode !== 'solo' })
            parts = []
            popups = []
            booms = []
            shake = 0
            flash = 0
            hopFx = null
            keys.up = keys.down = keys.left = keys.right = keys.a = false
            keys2.up = keys2.down = keys2.left = keys2.right = keys2.a = false
            setFinalInfo(null)
            setSc('play')
        }

        // the attract demo is the graduated proof run: seed 1, the bot flies —
        // deterministic, so the attract never differs
        const buildDemo = () => { demo = makeGame({ seed: 1 }); hopFx = null }

        // ---------------------------------------------------- paint ----
        const paint = () => {
            ctx.save()
            if (shake > 0) {
                ctx.translate(((shake * 7919) % 5) - 2, ((shake * 104729) % 5) - 2)
                shake--
            }
            const s = screenRef.current === 'attract' ? demo : gs
            if (!s) { ctx.restore(); return }
            paintWorld(ctx, s, s.tick, hopFx)
            if (s.ring) drawRing(ctx, s.ring.x, s.ring.y, s.ring.t)
            for (const h of s.hornets) {
                const hd = Math.hypot(h.vx, h.vy) > 0.1 ? Math.atan2(h.vy, h.vx) : 0
                drawScout(ctx, h.x, h.y, hd, s.tick, h.state, h.kind, s.era)
            }
            // bolts — tracers that change color with the era
            for (const b of s.bolts) {
                ctx.fillStyle = b.era === 3 ? '#f87040' : b.era === 2 ? '#58d8f0' : '#f8b040'
                const tx = b.x - b.vx * 1.4
                const ty = b.y - b.vy * 1.4
                ctx.strokeStyle = ctx.fillStyle
                ctx.lineWidth = b.era >= 2 ? 2 : 1.5
                ctx.beginPath()
                ctx.moveTo(tx, ty)
                ctx.lineTo(b.x, b.y)
                ctx.stroke()
            }
            if (s.player.alive || s.player.respawnIn === 0) {
                const draw = s.era === 3 ? drawPhoenix : s.era === 2 ? drawTern : drawCanary
                // bank (#7476 item 6): the sim's heading law chases the
                // velocity, so while the craft turns the nose lags behind it —
                // that lag IS the bank angle. Ease it so a stick flick settles
                // instead of snapping.
                const pl = s.player
                const psp = Math.hypot(pl.vx, pl.vy)
                let bankTarget = 0
                if (pl.alive && psp > 0.12) {
                    const want = Math.atan2(pl.vy, pl.vx)
                    let d = want - pl.heading
                    while (d > Math.PI) d -= Math.PI * 2
                    while (d < -Math.PI) d += Math.PI * 2
                    bankTarget = Math.max(-1, Math.min(1, d * 1.6))
                }
                bank += (bankTarget - bank) * 0.2
                const speedN = Math.min(1, psp / ERAS[s.era].top)
                draw(ctx, pl.x, pl.y, pl.heading, s.tick, pl.invuln > 0, bank, speedN)
            }
            // the rival's airframe (duel only, #7476 item 8) — same spawn/
            // respawn blink law, its own crimson delta. In solo s.rival is
            // null and this never draws.
            if (s.rival && (s.rival.alive || s.rival.respawnIn === 0)) {
                drawRival(ctx, s.rival.x, s.rival.y, s.rival.heading, s.tick, s.rival.invuln > 0)
            }
            // booms (the comic bursts) + particles + popups
            booms = booms.filter((b) => b.age < 12)
            for (const b of booms) { b.age++; drawBoom(ctx, b.x, b.y, b.age, b.era) }
            parts = parts.filter((p) => p.ttl > 0)
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.ttl--
                ctx.fillStyle = p.col
                ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2)
            }
            popups = popups.filter((p) => p.ttl > 0)
            for (const p of popups) {
                p.y -= 0.2; p.ttl--
                text5(ctx, p.msg, p.x - textWidth(p.msg, 2) / 2, p.y, p.ttl > 34 ? p.col : '#787878', 2)
            }
            paintHud(ctx, s, hopFx)
            if (flash > 0) {
                ctx.fillStyle = `rgba(248,248,255,${(flash / 26).toFixed(3)})`
                ctx.fillRect(0, 0, W, H)
                flash--
            }
            if (hopFx && ++hopFx.t > hopFx.total) hopFx = null
            ctx.restore()
        }

        // ---------------------------------------------------- frame ----
        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (pausedRef.current) {
                // the bed must not drone over the pause menu — stop it; the
                // next playing frame restarts it at whatever law is current.
                if (engineOn) { audioController.stopLoopEngine(); engineOn = false }
                return
            }
            if (contractHoldsLoop()) acc = 0
            else {
                acc += ft
                while (acc >= SIM_MS) {
                    acc -= SIM_MS
                    if (screenRef.current === 'attract' && demo) {
                        step(demo, plan(demo))
                        handleEvents(demo, false)
                        if (demo.end) buildDemo()
                    } else if (screenRef.current === 'play' && gs && !gs.end) {
                        // #7476 item 8 — the rival's pad: the graduated bot
                        // flies the duel (CPU is the default opponent), or
                        // player two's WASD+F. Solo passes nothing: step's
                        // rivalPad defaults to null and gs.rival is null.
                        let rivalPad = null
                        if (gs.rival) rivalPad = duelMode === 'cpu' ? plan(gs, gs.rival) : keys2
                        step(gs, keys, rivalPad)
                        handleEvents(gs, true)
                        finish(gs)
                    }
                }
            }
            // ---- engine voice (#7476 item 4): the sustained bed under the SFX ----
            // Only while a human run is alive: attract stays silent, death fades
            // the ratio to idle, the end of the run stops the cabinet. The law
            // follows the era (the transform is audible as a pitch/filter step),
            // the ratio follows the player's speed, duckTicks follows the guns.
            const voiceWanted = screenRef.current === 'play' && gs && !gs.end
            if (voiceWanted) {
                if (!engineOn) engineOn = audioController.startLoopEngine(ENGINE_LAWS[gs.era].f0, ENGINE_MAX_GAIN)
                if (engineOn) {
                    const law = ENGINE_LAWS[gs.era]
                    const v = engineVoice(law, ts / 1000, speedRatio(gs.player.vx, gs.player.vy, ERAS[gs.era].top), duckTicks)
                    duckTicks = duckTicks > 0 ? duckTicks - 1 : 0
                    audioController.setLoopEngine(v.freq, v.gain, v.cut, v.cents)
                }
            } else if (engineOn) {
                audioController.stopLoopEngine()
                engineOn = false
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
            if (sc === 'attract') {
                // #7476 item 8 — mode select lives on the attract screen:
                // 2 = duel vs the CPU (the default opponent), 3 = two players
                // on one keyboard. Any other key — and any tap — flies solo.
                if (code === 'Digit2' || code === 'Numpad2') startPlay('cpu')
                else if (code === 'Digit3' || code === 'Numpad3') startPlay('2p')
                else startPlay('solo')
                return
            }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                if (code === 'Enter' || code === 'KeyR' || code === 'Space') { startPlay(); return }
                setSc('attract'); return
            }
            if (pausedRef.current) return
            if (code === 'ArrowLeft') keys.left = true
            else if (code === 'ArrowRight') keys.right = true
            else if (code === 'ArrowUp') keys.up = true
            else if (code === 'ArrowDown') keys.down = true
            else if (code === 'Space') keys.a = true
            // player two (duel '2p' only reads these; harmless in solo)
            else if (code === 'KeyW') keys2.up = true
            else if (code === 'KeyS') keys2.down = true
            else if (code === 'KeyA') keys2.left = true
            else if (code === 'KeyD') keys2.right = true
            else if (code === 'KeyF') keys2.a = true
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.left = false
            else if (e.code === 'ArrowRight') keys.right = false
            else if (e.code === 'ArrowUp') keys.up = false
            else if (e.code === 'ArrowDown') keys.down = false
            else if (e.code === 'Space') keys.a = false
            else if (e.code === 'KeyW') keys2.up = false
            else if (e.code === 'KeyS') keys2.down = false
            else if (e.code === 'KeyA') keys2.left = false
            else if (e.code === 'KeyD') keys2.right = false
            else if (e.code === 'KeyF') keys2.a = false
        }
        const onPointer = () => {
            const sc = screenRef.current
            // a tap never picks the duel — the keyboard owns mode select, so
            // tapping the attract screen always flies solo (#7476 item 8)
            if (sc === 'attract') { startPlay('solo'); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 800) return
                // replay keeps the last mode — the opponent flies again
                startPlay()
            }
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

        // ---------------------------------------------------- DEV ----
        if (import.meta.env.DEV) {
            window.__erahopTest = {
                probe: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    return {
                        screen: screenRef.current,
                        tick: s.tick, era: s.era, wave: s.wave,
                        end: s.end || null,
                        px: Math.round(s.player.x), py: Math.round(s.player.y),
                        vx: Number(s.player.vx.toFixed(2)), vy: Number(s.player.vy.toFixed(2)),
                        lives: s.lives, score: s.score, won: s.won,
                        hornets: s.hornets.length, bolts: s.bolts.length,
                        ring: s.ring ? { x: Math.round(s.ring.x), y: Math.round(s.ring.y) } : null,
                        deaths: s.stats.deaths, kills: s.stats.kills,
                        hash: stateHash(s),
                    }
                },
                start: () => startPlay(),
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                setEra: (era) => {
                    // DEV-only visual proof hook: flip the era as if the ring
                    // was taken — the sim is not stepped, the shell paints the
                    // new sky with the hop stutter (#7476 item 3 screenshots).
                    if (!gs || gs.end) return
                    const from = gs.era
                    gs.era = era
                    hopFx = { t: 0, total: 50, from, to: era }
                },
                spawnScoutTest: (kind) => {
                    // DEV-only visual proof hook: one scout of a chosen kind,
                    // launched mid-field, for the roster art (#7476 item 2).
                    if (!gs || gs.end) return
                    const sp = kind === 'saucer' ? 0.765 : 0.9
                    gs.hornets.push({
                        id: gs.hornetId++, kind, x: W * 0.3, y: H * 0.35,
                        vx: kind === 'hornet' ? 0 : sp, vy: 0,
                        state: kind === 'charger' ? 'charge' : kind === 'saucer' ? 'cruise' : 'enter',
                        t: 0, dir: 1, speed: sp,
                    })
                },
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
            }
            exposeGame({
                id: 'era-hop',
                buttons: ['up', 'down', 'left', 'right', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    // contract runs are always solo — the win proof reads the
                    // pure ladder, never the duel (#7476 item 8)
                    duelMode = 'solo'
                    gs = makeGame({ seed: contractSeed })
                    parts = []; popups = []; booms = []; shake = 0; flash = 0
                    keys.up = keys.down = keys.left = keys.right = keys.a = false
                    keys2.up = keys2.down = keys2.left = keys2.right = keys2.a = false
                    setSc('play')
                },
                tick: (pad) => {
                    if (!gs || gs.end) return
                    step(gs, { up: !!pad.up, down: !!pad.down, left: !!pad.left, right: !!pad.right, a: !!pad.a })
                    handleEvents(gs, false)
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: gs.seed,
                    era: gs.era, wave: gs.wave, lives: gs.lives,
                    deaths: gs.stats.deaths, kills: gs.stats.kills, won: gs.won,
                    px: Math.round(gs.player.x), py: Math.round(gs.player.y),
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                // no snapshot/restore: the sim holds its rng closure, which
                // JSON cannot copy (#391 — the Galaga precedent)
            })
            mountDbg({
                title: 'THE ERA HOP',
                getState: () => {
                    const s = screenRef.current === 'attract' ? demo : gs
                    if (!s) return ['no state']
                    return [
                        `screen ${screenRef.current} · era ${ERAS[s.era] ? ERAS[s.era].name : s.era} · wave ${s.wave} · tick ${s.tick}`,
                        `x ${Math.round(s.player.x)} y ${Math.round(s.player.y)} · vx ${s.player.vx.toFixed(2)} vy ${s.player.vy.toFixed(2)}`,
                        `lives ${s.lives} · score ${s.score} · hornets ${s.hornets.length} · queue ${s.spawnQueue}${s.entryLeft ? ` +${s.entryLeft} in entry` : ''}`,
                        `ring ${s.ring ? `OPEN at ${Math.round(s.ring.x)},${Math.round(s.ring.y)} (t ${s.ring.t})` : 'closed'}`,
                        `kills ${s.stats.kills} · deaths ${s.stats.deaths}${s.won ? ' · LADDER COMPLETE' : ''}`,
                        `hash ${(stateHash(s) >>> 0).toString(16)}`,
                    ]
                },
                actions: [
                    {
                        label: 'PROGNOSIS',
                        run: () => {
                            if (!gs || screenRef.current !== 'play') return 'start a run first'
                            if (gs.end) return 'run over — the ring keeps its secret'
                            const r = ringSchedule(gs)
                            if (r.open) return `RING OPEN at ${Math.round(r.x)},${Math.round(r.y)} — fly through`
                            if (r.era3) return 'ladder complete — no ring returns'
                            if (r.pending) return `ring opens when wave ${gs.wave} is cleared`
                            return `ring reopens in ${r.wavesAway} more wave clear${r.wavesAway === 1 ? '' : 's'} (wave ${gs.wave} → 4)`
                        },
                    },
                    { label: 'HOP: ERA II', run: () => { if (!gs || gs.end) return 'no run'; window.__erahopTest.setEra(2); return 'the sky flips' } },
                    { label: 'HOP: ERA III', run: () => { if (!gs || gs.end) return 'no run'; window.__erahopTest.setEra(3); return 'the ladder\'s last rung' } },
                    {
                        label: 'BOT ×60',
                        run: () => {
                            if (!gs || gs.end || screenRef.current !== 'play') return 'no run'
                            for (let i = 0; i < 60 && !gs.end; i++) { step(gs, plan(gs)); handleEvents(gs, false) }
                            return `tick ${gs.tick} · wave ${gs.wave}`
                        },
                    },
                ],
            })
        }

        exposeFeedbackState(() => ({ tick: gs ? gs.tick : 0, score: gs ? gs.score : 0, done: !!gs && gs.end != null, phase: gs ? gs.phase : 'attract', era: gs ? gs.era : 1 }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__erahopTest) delete window.__erahopTest; unmountDbg(); unexposeGame() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            if (engineOn) { audioController.stopLoopEngine(); engineOn = false }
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
                    <p className="text-lg font-mono font-bold animate-pulse text-cyan-300">{PRESS}</p>
                    {/* #7476 item 8 — the mode select, stated where the game is entered */}
                    <p className="text-xs font-mono text-amber-100/60 mt-3">PRESS 2 — DUEL THE CPU &middot; PRESS 3 — TWO PLAYERS (P2: WASD + F)</p>
                </div>
            )}

            {screen === 'over' && finalInfo && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-center font-mono px-6">
                    <h2 className={`text-4xl font-black mb-2 ${finalInfo.won ? (finalInfo.era === 3 ? 'text-orange-400' : 'text-cyan-300') : finalInfo.duelwon ? 'text-amber-300' : 'text-red-400'}`} style={{ textShadow: '3px 3px 0 #000' }}>{finalInfo.won ? 'THE HOP HOLDS' : finalInfo.duelwon ? 'RIVAL DOWN — DUEL WON' : 'GAME OVER'}</h2>
                    <p className="text-lg">{String(finalInfo.score).padStart(6, '0')}</p>
                    <p className="text-sm text-amber-300/80 mb-4">TOP {String(finalInfo.top).padStart(6, '0')} &middot; ERA {finalInfo.era === 3 ? 'III — THE PHOENIX YEARS' : finalInfo.era === 2 ? 'II — THE MACH YEARS' : 'I'} &middot; {finalInfo.kills} HORNETS DOWN</p>
                    <p className="text-sm text-amber-100/80 mb-2">ENTER / R flies it again</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'THE ERA HOP')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default EraHopGame