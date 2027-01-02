// MISSILE BATTLE — the arcade shell. Everything is drawn at runtime from the
// pure sim in ./sim.js: the falling warheads are the scripted saturation of
// ./waves.js, the reticle is the sim's aim, the blast that chains is the
// sim's blast, and the attract demo is the autopilot's OWN proven run
// replayed tick for tick through the real step().
//
// Layout: 1. proven script 2. painters 3. fixed-timestep loop (250 ms
// catch-up cap — the heist lesson) 4. input (arrows + Space + tap) 5. DEV
// hook + DebugKit 6. React + HUD. Pixel = sim unit at 1:1 on 256x224: the
// transform scripts/missileplay.mjs samples to prove the drawn interceptor
// sits where the physics says it is.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeGame, unexposeGame, contractHoldsLoop } from '../../utils/gameContract'
import { W, H, CFG, makeGame, step, stateHash, SEAT_OF_CITY, SEAT_OF_BASE, RIDGE, ridgeY, cratersFor, skyStops } from './sim.js'
import { plan, decide } from './planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { railPad } from './rails.js' // #4827 the cabinet's side rails
import { WAVES, WAVES_DUO } from './waves.js'
import { PRESS, MESSAGES } from './attract.js'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'

const SIM_MS = 1000 / 60

let proven = null
const provenRun = () => {
    if (!proven) proven = plan(makeGame(0)).script
    return proven
}

// deterministic skyline — Math.random is a sim crime, and the renderer
// keeps the frame identical between the demo and the real run
// The ground is now the named RIDGE table in sim.js (#3979), sampled live via
// ridgeY(x) so a `ridgeOn` mutant flattens the horizon in the renderer too.
const STARS = Array.from({ length: 46 }, (_, i) => [(i * 97) % W, ((i * 61) % 150) + 4, 0.25 + ((i * 13) % 10) / 12])

// #3975 item 2 — the sky is an ATMOSPHERE, not a void: named stops (sim SKY)
// baked once into a static layer with a faint CRT vignette, so the trails and
// chain blasts sit in a deep blue-black field with horizon bloom instead of flat
// black. Deterministic furniture: zero per-frame gradient cost, zero sim state.
let skyLayer = null

// #7005 — the enemy halo is a GLOW, not a disc: the old flat alpha circle had
// a hard rim that read as a smudge on the lens around every warhead. One
// radial-gradient sprite per colour, baked on first use (the sky's own
// pattern) — hot centre falling to nothing, so the falloff IS the light and
// the core stays the bright dot. Deterministic, zero sim state.
const glowCache = new Map()
const glowSprite = (col, radius) => {
    const key = col + ':' + radius
    let g = glowCache.get(key)
    if (g) return g
    const R = Math.ceil(radius * 2.4)
    g = document.createElement('canvas')
    g.width = g.height = R * 2
    const gc = g.getContext('2d')
    const gr = gc.createRadialGradient(R, R, 0, R, R, R)
    const rgb = [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16)].join(',')
    gr.addColorStop(0, `rgba(${rgb},0.5)`)
    gr.addColorStop(0.3, `rgba(${rgb},0.26)`)
    gr.addColorStop(0.65, `rgba(${rgb},0.07)`)
    gr.addColorStop(1, `rgba(${rgb},0)`)
    gc.fillStyle = gr
    gc.fillRect(0, 0, R * 2, R * 2)
    glowCache.set(key, g)
    return g
}

// #5895 — the ground is EARTH, not a slab: the band under groundY bakes once
// (the sky's own pattern) into a static layer — a faint horizon-lit gradient
// that darkens with depth, a 1px rim where the ridge's foot seats into it,
// and a sparse seeded-speckle grain (ART.md bar 3: ground has grain). An
// xorshift32 keeps the speckle identical every session; zero sim state, zero
// per-frame cost. Craters, cities, batteries and the ownership border draw
// over it, so the scars and the furniture stay on top.
let groundLayer = null
const groundGrain = () => {
    if (groundLayer) return groundLayer
    const gh = H - CFG.groundY
    groundLayer = document.createElement('canvas')
    groundLayer.width = W; groundLayer.height = gh
    const gc = groundLayer.getContext('2d')
    const gr = gc.createLinearGradient(0, 0, 0, gh)
    gr.addColorStop(0, 'rgb(36,56,86)')
    gr.addColorStop(0.55, 'rgb(28,44,68)')
    gr.addColorStop(1, 'rgb(18,27,45)')
    gc.fillStyle = gr
    gc.fillRect(0, 0, W, gh)
    gc.fillStyle = 'rgba(96,138,208,0.20)'
    gc.fillRect(0, 0, W, 1)
    // #10262 — strata, not static: three dashed contour lines step the band
    // into data layers (the ground is data, README Rule 1), so the speckle
    // grain sits inside structure instead of shouting over it.
    gc.setLineDash([4, 5])
    gc.lineWidth = 1
    for (const [dy, a] of [[7, 0.16], [16, 0.12], [26, 0.09]]) {
        gc.strokeStyle = `rgba(96,138,208,${a})`
        gc.beginPath(); gc.moveTo(0, dy + 0.5); gc.lineTo(W, dy + 0.5); gc.stroke()
    }
    gc.setLineDash([])
    let seed = 0x5895
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 }
    gc.fillStyle = 'rgba(126,158,216,0.16)'
    for (let i = 0; i < 190; i++) gc.fillRect((rnd() * W) | 0, (rnd() * gh) | 0, 1, 1)
    gc.fillStyle = 'rgba(6,9,18,0.30)'
    for (let i = 0; i < 190; i++) gc.fillRect((rnd() * W) | 0, (rnd() * gh) | 0, 1, 1)
    gc.fillStyle = 'rgba(126,158,216,0.12)'
    for (let i = 0; i < 40; i++) gc.fillRect((rnd() * W) | 0, (rnd() * gh) | 0, 2, 1)
    return groundLayer
}

// #10996 — the mountain faces are ROCK, not flat paint: strata contours and
// scree grain baked once into a static layer, the same idiom as the ground's
// own grain (#5895, #10262). The contours run parallel to the surface (+5 and
// +11 below the crest, dashed so they read as sediment lines, not rims); the
// scree is dark talus biased toward the foot of each slope where it collects.
// Every pixel is constrained to sit BELOW the local surface (2px of crest
// margin, never past the ground line), so the `ridgeOn` mutant — flat groundY
// everywhere — bakes an empty layer: the art collapses with the relief. An
// xorshift32 keeps it identical every session; zero sim state, zero per-frame
// cost beyond one drawImage.
const RIDGE_TH = RIDGE.reduce((m, p) => Math.max(m, p[1]), 0) // peak band height
let ridgeTexLayer = null
const ridgeTexture = () => {
    if (ridgeTexLayer) return ridgeTexLayer
    ridgeTexLayer = document.createElement('canvas')
    ridgeTexLayer.width = W; ridgeTexLayer.height = RIDGE_TH
    const rc = ridgeTexLayer.getContext('2d')
    let seed = 0x10996
    const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 }
    const top = (x) => ridgeY(x) - (CFG.groundY - RIDGE_TH) // surface y in layer coords
    // strata: two dashed contours parallel to the surface
    for (const [dy, a, ph] of [[5, 0.14, 0], [11, 0.1, 3]]) {
        rc.fillStyle = `rgba(96,138,208,${a})`
        for (let x = 0; x < W; x++) {
            const y = top(x) + dy
            if (y < RIDGE_TH && (x + ph) % 6 < 3) rc.fillRect(x, y | 0, 1, 1)
        }
    }
    // rock grain: sparse bright specks over the whole face
    rc.fillStyle = 'rgba(126,158,216,0.12)'
    for (let i = 0; i < 130; i++) {
        const x = (rnd() * W) | 0
        const t = top(x)
        const span = RIDGE_TH - 3 - t
        if (span <= 0) continue
        rc.fillRect(x, (t + 2 + rnd() * span) | 0, 1, 1)
    }
    // scree: dark talus, biased toward the foot of each slope
    rc.fillStyle = 'rgba(4,7,15,0.3)'
    for (let i = 0; i < 170; i++) {
        const x = (rnd() * W) | 0
        const t = top(x)
        const span = RIDGE_TH - 3 - t
        if (span <= 0) continue
        rc.fillRect(x, (t + 2 + span * (0.55 + 0.45 * rnd())) | 0, 1, 1)
    }
    return ridgeTexLayer
}

// #2379 — blasts are MATERIAL, not one warm memory: the interceptor's
// white-hot flare, the chain pop's gold, the city plume's brick ember, the
// battery's violet spark and the rubble-puff dud all read differently.
const BLAST_HUE = { iv: '225,250,255', chain: '255,214,90', city: '255,104,66', base: '190,140,255', dud: '168,158,140' }

// #2473 sector identity: player one the cyan west, player two the amber east,
// the shared reserve a pale steel — readable at a glance, in the game's own
// night-sky palette rather than anyone else's.
const SEAT_RGB = { 1: '57,210,255', 2: '255,180,94', 0: '208,214,235' }
// #2510 item 5: the rescue beat's spark colour — the survivor's sector hue
const SEAT_HEX = { 1: '#39d2ff', 2: '#ffb45e' }

// #9494 bullet 2: the arcade paused between waves on a scoring screen that
// counted each surviving city and base, so the player saw what the bonus was
// made of — the bare-total toast is replaced by the breakdown itself. Same
// pixel language as the seat card: flat mono text, lamps in sector hues.
const bonusRows = (d, gs) => {
    const lamps = gs.cities.map((c, i) => {
        const rgb = SEAT_RGB[SEAT_OF_CITY[i]]
        return `<span style="display:inline-block;width:7px;height:7px;margin:0 3px;background:rgba(${rgb},${c.alive ? 0.95 : 0.16})${c.alive ? `;box-shadow:0 0 6px rgba(${rgb},0.75)` : ''}"></span>`
    }).join('')
    const tubes = gs.bases.map((b) => (b.alive ? b.ammo : '—')).join(' · ')
    const row = (label, mid, val) => `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:5px;font-size:11px">`
        + `<span style="color:rgba(255,255,255,0.72);letter-spacing:0.14em">${label}</span>`
        + `<span style="color:rgba(255,255,255,0.5)">${mid}</span>`
        + `<span style="color:#ffe27a;font-weight:700">+${val}</span></div>`
    const bonus = d.ammo * 5 + d.cities * 10
    return `<div style="font-size:15px;font-weight:900;letter-spacing:0.3em;color:#ffe27a;text-shadow:0 0 14px #000">WAVE ${d.wave + 1} CLEAR</div>`
        + `<div style="margin-top:9px">${lamps}</div>`
        + row('CITIES', `${d.cities}/6 ×10`, d.cities * 10)
        + row('TUBES', `${tubes} ×5`, d.ammo * 5)
        + `<div style="border-top:1px solid rgba(255,255,255,0.22);margin:8px 0 6px"></div>`
        + `<div style="display:flex;justify-content:space-between;gap:14px;font-size:13px"><span style="letter-spacing:0.2em;color:#ffe27a;font-weight:900">BONUS</span><span style="color:#ffe27a;font-weight:900">+${bonus}</span></div>`
        + (d.pscore
            ? `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:6px;font-size:11px"><span style="color:rgba(255,255,255,0.72);letter-spacing:0.14em">1P</span><span style="color:#8fd8ff;font-weight:700">${String(d.pscore[0]).padStart(6, '0')}</span><span style="color:rgba(255,255,255,0.72);letter-spacing:0.14em">2P</span><span style="color:#ffb45e;font-weight:700">${String(d.pscore[1]).padStart(6, '0')}</span></div>`
            : `<div style="margin-top:6px;font-size:11px;color:rgba(255,255,255,0.72);letter-spacing:0.14em">SCORE <span style="color:#fff;font-weight:700">${String(d.score).padStart(6, '0')}</span></div>`)
}

const MissileBattleGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    // #9704 — the initials ritual: a score that EARNS a row opens three letter
    // slots on the end card before the record files. entryRef is the mutable
    // twin the key handler drives; `entry` is its render mirror; `litRow` is the
    // index of the row the ritual just filed (the light-up, session-only).
    const entryRef = useRef(null)
    const [entry, setEntry] = useState(null)
    const [litRow, setLitRow] = useState(-1)
    const [watching, setWatching] = useState(false) // #1637 WATCH: the intercept solver takes the keys
    const watchingRef = useRef(false)
    // #4827 THE CABINET HAS SIDES — GameChrome's 124px rails (z-45, ≥1200px)
    // paint over viewport-pinned content and the integer fit letterboxes the
    // stage inside the wrap: at desktop the HUD row sat under the boards
    // (wave/CITIES buried, HI-SCORE under PADS — the #4822 class). The row and
    // the WATCH button carry max(rail, stage offset): clear of the wood, above
    // the screen they describe. Phones: rails off, canvas full-width → pad 0,
    // byte-identical.
    const [hudPad, setHudPad] = useState(0)
    const watchHeldRef = useRef(new Map()) // the solver's target reservations, live
    // #2473 — arcade 2P: solo (default, phone-honest) | coop (you + the
    // autopilot seat 2) | duo (two humans on one keyboard, one aim control,
    // alternating by turn — Jon's rule: no second touchpad, ever).
    const [mode, setModeUi] = useState('solo')
    const modeRef = useRef('solo')
    const cycleMode = () => {
        const next = modeRef.current === 'solo' ? 'coop' : modeRef.current === 'coop' ? 'duo' : 'solo'
        modeRef.current = next
        setModeUi(next)
        audioController.playTone(next === 'solo' ? 300 : next === 'coop' ? 420 : 560, 0.08, 'square', 0.05)
    }
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('missilebattle.board') || '[]') } catch { return [] } }

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.mbStage = '1'
        canvas.width = W; canvas.height = H
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0
        // #9494 bullet 2: the between-wave scoring screen — the clear event's
        // own breakdown, keyed so the panel rebuilds once per clear.
        let bonusData = null, bonusSeq = 0
        // #2483 item 4: the crossed sector band strobes red when a seat
        // reaches over the line — the refusal is seen as well as heard.
        let denyFlash = 0, denyBand = -1
        // #2510 item 5: the rescue beat — a sector falls, its six tubes
        // re-light in the survivor's colour: the moment pulses for a beat,
        // the pips keep the handover for the rest of the war.
        let relight = 0, relightSeat = 0
        const keys = { l: false, r: false, u: false, d: false, f: false, fTap: false }
        const tap = { on: false, x: 128, y: 90 }
        const seatHeld = [new Map(), new Map()] // #2473 the CPU seat's own reservations
        const evLog = []
        const parts = []
        const trails = new Map()
        const bayFlashes = []

        const say = (m) => { toastMsg = m; toast = 110 }
        const burst = (cx, cy, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2, sp = 0.5 + ((i * 7) % 10) / 4
                parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 200) evLog.splice(0, evLog.length - 200)
            for (const e of evts) {
                if (e.type === 'ifire') audioController.playSweep(220, 880, 0.18, 'square', 0.04)
                else if (e.type === 'deny') audioController.playTone(90, 0.08, 'square', 0.05)
                else if (e.type === 'boom') { audioController.playNoise(0.08, 0.05); shake = Math.max(shake, 2) }
                else if (e.type === 'kill') {
                    audioController.playTone(e.chain ? 980 : 520, 0.05, 'square', 0.04)
                    // the kill spark carries its MATERIAL (#2379, ART.md variety)
                    const kcol = e.chain ? '#ffe27a' : e.kind === 'smart' ? '#ffd23e' : e.kind === 'bomber' ? '#7df6ff' : e.kind === 'sat' ? '#cdd8ff' : '#ffb37a'
                    burst(e.x, e.y, e.chain ? 10 : 6, kcol)
                    shake = Math.max(shake, e.chain ? 3 : 2)
                }
                else if (e.type === 'spent') { // the jink is used up — the bomb flashes naked
                    audioController.playTone(1240, 0.04, 'square', 0.03)
                    burst(e.x, e.y, 5, '#cdd3e0')
                }
                else if (e.type === 'split') audioController.playTone(340, 0.06, 'sawtooth', 0.03)
                else if (e.type === 'jink') audioController.playSweep(760, 240, 0.14, 'triangle', 0.035)
                else if (e.type === 'drop') {
                    audioController.playTone(180, 0.05, 'triangle', 0.03)
                    bayFlashes.push({ x: e.x, y: e.y, t: 7 })
                }
                else if (e.type === 'launch') {
                    // a satellite's entry is an orbital whine, not a tube's thump (#12565)
                    if (e.kind === 'sat') audioController.playSweep(560, 170, 0.14, 'sine', 0.025)
                    else audioController.playTone(e.kind === 'bomber' ? 140 : 240, 0.04, 'triangle', 0.02)
                }
                else if (e.type === 'cityHit') { say('CITY LOST'); audioController.playSweep(220, 40, 0.5, 'sawtooth', 0.09); burst(e.x, CFG.groundY - 4, 16, '#ff5d5d'); shake = 7 }
                else if (e.type === 'baseHit') { say('BATTERY KNOCKED OUT'); audioController.playSweep(180, 50, 0.4, 'square', 0.08); shake = 6 }
                else if (e.type === 'denySeat') {
                    say(`NOT YOUR SECTOR — PLAYER ${e.seat}`)
                    // #2483 item 4: the arcade's alternating battery answers in
                    // the house two-tone (high ask, low no — the captain's idiom),
                    // not one flat buzz; the band you crossed strobes red.
                    audioController.playTone(320, 0.07, 'square', 0.06)
                    audioController.playTone(150, 0.14, 'square', 0.06)
                    denyFlash = 24; denyBand = e.x < W / 2 ? 0 : 1
                }
                else if (e.type === 'seatOut') {
                    say(`SECTOR ${e.seat} HAS FALLEN — PLAYER ${e.seat === 1 ? 2 : 1} MANS EVERY TUBE`)
                    audioController.playSweep(260, 30, 0.9, 'sawtooth', 0.1); shake = 8
                    // #2510 item 5: the rescue beat — the fallen sector's own
                    // tubes throw sparks in the SURVIVOR's colour as the
                    // handover lands; the pips keep it for the rest of the war.
                    relight = 36; relightSeat = e.seat
                    const surv = e.seat === 1 ? 2 : 1
                    gs.bases.forEach((b, bi) => {
                        if (b.alive && SEAT_OF_BASE[bi] === e.seat) burst(b.x, CFG.groundY - 8, 8, SEAT_HEX[surv])
                    })
                }
                else if (e.type === 'clear') {
                    // #9494 bullet 2: the arcade paused on a scoring screen that
                    // counted each surviving city and base — the breakdown
                    // replaces the bare-total toast for the whole breather.
                    bonusData = { wave: e.wave, ammo: e.ammo, cities: e.cities, score: e.score, pscore: e.pscore || null, key: ++bonusSeq }
                    audioController.playSweep(400, 1200, 0.4, 'square', 0.06)
                }
                else if (e.type === 'banner')
                    // #2510 item 1: the seat leaves the toast — the seat CARD
                    // (below) now ceremonies the player; the toast keeps the wave.
                    say(`${(gs.twoP ? WAVES_DUO : WAVES)[e.wave].name} — WAVE ${e.wave + 1}`)
                else if (e.type === 'win') audioController.playSweep(400, 1600, 0.8, 'square', 0.08)
                else if (e.type === 'lose') audioController.playSweep(300, 60, 1.1, 'sawtooth', 0.1)
            }
        }

        // #9704 — the arcade's table asked for three-letter initials before it
        // kept a record that earned a row. The ritual is renderer-side only: the
        // sim and its frozen hashes never see it, and the write happens on the
        // third confirm. Defined with the rest of the loop's furniture so the
        // effect's dep array stays [setMode] — every name below is a ref or a
        // stable setter.
        const syncEntry = () => setEntry(entryRef.current ? { slot: entryRef.current.slot, letters: entryRef.current.letters.slice(), done: entryRef.current.done } : null)
        const cycleLetter = (dir) => {
            const en = entryRef.current
            if (!en || en.done) return
            const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
            const i = ABC.indexOf(en.letters[en.slot])
            en.letters[en.slot] = ABC[(i + dir + 26) % 26]
            audioController.playTone(520, 0.04, 'square', 0.03)
            syncEntry()
        }
        const confirmLetter = () => {
            const en = entryRef.current
            if (!en || en.done) return
            if (en.slot < 2) {
                en.slot += 1
                audioController.playSweep(520, 760, 0.09, 'square', 0.04)
                syncEntry()
                return
            }
            // the third letter files the row with its initials — and lights it up
            const rec = { score: en.score, date: en.date, initials: en.letters.join('') }
            const written = [...board(), rec].sort((a, b) => b.score - a.score).slice(0, 8)
            localStorage.setItem('missilebattle.board', JSON.stringify(written))
            en.done = true
            setLitRow(written.indexOf(rec))
            audioController.playSweep(620, 1240, 0.22, 'square', 0.05)
            syncEntry()
        }

        const finish = (win) => {
            const sc = gs.score
            // duo verdict: a sole sector still standing holds the sky; if both
            // held, the higher ledger does (the arcade's separate score columns)
            const winner = gs.twoP ? (gs.out[0] ? 2 : gs.out[1] ? 1 : (gs.pscore[0] >= gs.pscore[1] ? 1 : 2)) : 0
            setEnd({ win, score: sc, twoP: gs.twoP, pscore: gs.pscore.slice(), winner })
            // #9467 scout: the arcade entered EVERY game's score — a dark map
            // is its normal ending, and a table that only remembers completed
            // defenses stays empty on the runs a new player actually has.
            // #9704: a score that EARNS a row (the top 8) opens the initials
            // ritual instead of filing anonymously; a score that earns nothing
            // files as before and simply does not stay.
            const row = { score: sc, date: new Date().toISOString().slice(2, 10) }
            const next = [...board(), row].sort((a, b) => b.score - a.score)
            if (next.indexOf(row) < 8) {
                entryRef.current = { slot: 0, letters: ['A', 'A', 'A'], score: sc, date: row.date, done: false }
                setLitRow(-1)
            } else {
                localStorage.setItem('missilebattle.board', JSON.stringify(next.slice(0, 8)))
            }
            syncEntry()
            overAtRef.current = performance.now()
            // #9494: the end card lands on the same frame as the last CITY
            // LOST toast. The toast's 500 ms fade would ghost it through the
            // card's translucent scrim, over the headline (ART.md Rule 6's
            // family: text over text). Kill it on the spot — no fade — and
            // let startPlay hand the fade back to the next run.
            toast = 0
            const tEl = hudRef.current.toast
            if (tEl) { tEl.style.transition = 'none'; tEl.style.opacity = '0' }
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = provenRun()
            if (gs.end || demoAt >= run.length) { gs = makeGame(0); demoAt = 0 }
            doSim(run[demoAt++])
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the same intercept solver missilecheck grades —
            // youngest-threat-first, battery ammo balanced, reservations held.
            if (watchingRef.current) { doSim(decide(gs, watchHeldRef.current)); keys.fTap = false; return }
            // #2473: an automated seat drives its own waves — the seat check
            // lives in the sim, so the autopilot stands down at the sector
            // line exactly like a human partner would.
            if (gs.twoP && gs.phase === 'play' && gs.cpu[gs.seat - 1]) {
                doSim(decide(gs, seatHeld[gs.seat - 1]))
                keys.fTap = false
                return
            }
            const inp = { l: keys.l, r: keys.r, u: keys.u, d: keys.d, fire: keys.f || keys.fTap }
            if (tap.on) { inp.aimTo = [tap.x, tap.y]; inp.fire = true; tap.on = false }
            doSim(inp)
            keys.fTap = false
        }

        // ---------------------------------------------------------------- paint ----
        // #5896: six named silhouettes, not six identical domes. CITY_FORMS
        // gives each city one of three families — block, spire, antenna —
        // seeded by city index so the skyline never shuffles between waves.
        // Draw-only: zero sim change. The dead variants are the same family
        // collapsed — wall stubs for a block, a stepped stump for a spire, a
        // flat base with the mast down for an antenna — with brick embers
        // still glowing in the rubble.
        const CITY_FORMS = [1, 0, 2, 2, 0, 1] // 0 block, 1 spire, 2 antenna
        // #8971: night windows. Warm lit slits, with one dark window per fifth
        // city-slot so no skyline pulses as a lit sign; seeded by city index and
        // slot, never by tick, so the grid holds still between waves.
        const winCol = (ci, k) => ((ci * 2 + k) % 5 === 0 ? '#0a2233' : '#ffca6a')
        const drawCity = (x, alive, ci) => {
            const gY = CFG.groundY
            const form = CITY_FORMS[ci] ?? 0
            if (alive) {
                if (form === 1) {
                    // spire: tapered tower, lit tip, window slits. #8971: the shell
                    // drops to a night teal and the left face carries the horizon
                    // glow — a side, not a flat cut-out.
                    ctx.fillStyle = '#1f7fa8'
                    ctx.beginPath()
                    ctx.moveTo(x - 6, gY); ctx.lineTo(x - 2, gY - 11); ctx.lineTo(x, gY - 15); ctx.lineTo(x + 2, gY - 11); ctx.lineTo(x + 6, gY)
                    ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#2fb9e8'
                    ctx.beginPath()
                    ctx.moveTo(x - 6, gY); ctx.lineTo(x - 2, gY - 11); ctx.lineTo(x, gY - 15); ctx.lineTo(x - 1.5, gY)
                    ctx.closePath(); ctx.fill()
                    ctx.fillStyle = '#8fe8ff'
                    ctx.fillRect(x - 1, gY - 15, 2, 2)
                    ctx.fillStyle = winCol(ci, 0)
                    ctx.fillRect(x - 3, gY - 8, 2, 2)
                    ctx.fillStyle = winCol(ci, 1)
                    ctx.fillRect(x + 1, gY - 8, 2, 2)
                    ctx.fillStyle = winCol(ci, 2)
                    ctx.fillRect(x - 1, gY - 4, 2, 2)
                } else if (form === 2) {
                    // antenna: low hut, one mast, a beacon that blinks out of
                    // phase with its neighbours so the skyline never pulses as one
                    ctx.fillStyle = '#1f7fa8'
                    ctx.fillRect(x - 6, gY - 5, 12, 5)
                    ctx.fillStyle = '#2fb9e8'
                    ctx.fillRect(x - 6, gY - 5, 12, 1) // lit roof edge under the sky
                    ctx.fillStyle = winCol(ci, 0)
                    ctx.fillRect(x - 4, gY - 4, 2, 2)
                    ctx.fillStyle = winCol(ci, 1)
                    ctx.fillRect(x + 2, gY - 4, 2, 2)
                    ctx.strokeStyle = '#8fe8ff'
                    ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(x + 0.5, gY - 5); ctx.lineTo(x + 0.5, gY - 14); ctx.stroke()
                    ctx.fillStyle = (gs.tick + ci * 13) % 48 < 24 ? '#ff9d8a' : '#4d2b30'
                    ctx.fillRect(x - 1, gY - 16, 2, 2)
                } else {
                    // block: flat-roofed slab, bright cornice, window grid — the
                    // grid is night-lit (#8971), the left edge a lit face
                    ctx.fillStyle = '#1f7fa8'
                    ctx.fillRect(x - 7, gY - 11, 14, 11)
                    ctx.fillStyle = '#2fb9e8'
                    ctx.fillRect(x - 7, gY - 11, 2, 11)
                    ctx.fillStyle = '#bff2ff'
                    ctx.fillRect(x - 7, gY - 11, 14, 1)
                    let k = 0
                    for (const wy of [-8, -4]) {
                        ctx.fillStyle = winCol(ci, k++)
                        ctx.fillRect(x - 4, gY + wy, 2, 2)
                        ctx.fillStyle = winCol(ci, k++)
                        ctx.fillRect(x + 2, gY + wy, 2, 2)
                    }
                }
            } else {
                ctx.fillStyle = '#4d2b30'
                if (form === 1) {
                    // collapsed spire: stepped stump, tip fallen sideways
                    ctx.fillRect(x - 5, gY - 6, 10, 6)
                    ctx.fillStyle = '#6b3a3a'
                    ctx.fillRect(x - 5, gY - 6, 4, 2); ctx.fillRect(x + 1, gY - 4, 4, 2)
                    ctx.fillStyle = '#4d2b30'
                    ctx.fillRect(x + 3, gY - 2, 5, 1)
                } else if (form === 2) {
                    // downed antenna: flattened hut, mast lying flat, dark beacon
                    ctx.fillRect(x - 6, gY - 3, 12, 3)
                    ctx.fillStyle = '#6b3a3a'
                    ctx.fillRect(x - 6, gY - 3, 5, 1)
                    ctx.strokeStyle = '#4d2b30'
                    ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(x - 3.5, gY - 4.5); ctx.lineTo(x + 7.5, gY - 4.5); ctx.stroke()
                    ctx.fillStyle = '#4d2b30'
                    ctx.fillRect(x + 6, gY - 5, 2, 2)
                } else {
                    // collapsed block: wall stubs either side of a gap
                    ctx.fillRect(x - 8, gY - 4, 5, 4)
                    ctx.fillRect(x + 3, gY - 3, 5, 3)
                    ctx.fillStyle = '#6b3a3a'
                    ctx.fillRect(x - 8, gY - 4, 5, 1); ctx.fillRect(x + 3, gY - 3, 5, 1)
                }
                // embers still glowing in the brick
                ctx.fillStyle = '#ff6842'
                ctx.fillRect(x - 2, gY - 1, 1, 1); ctx.fillRect(x + 4, gY - 2, 1, 1)
                ctx.fillStyle = '#a04a30'
                ctx.fillRect(x - 6, gY - 2, 1, 1); ctx.fillRect(x + 1, gY - 1, 1, 1)
            }
        }
        const drawBattery = (b, i) => {
            ctx.fillStyle = b.alive ? '#9d7bff' : '#4a3355'
            ctx.beginPath(); ctx.moveTo(b.x - 10, CFG.groundY); ctx.lineTo(b.x, CFG.groundY - 12); ctx.lineTo(b.x + 10, CFG.groundY); ctx.closePath(); ctx.fill()
            if (b.alive) {
                // #4380: the arcade bank silhouette — three launch tubes fanned
                // toward the field the battery covers (left leans right, right
                // leans left, centre straight up), each with a bright muzzle cap.
                // Until this, bases were the same dome family as the cities and
                // nothing on the skyline said *this shoots back*.
                const tilt = i === 0 ? 2 : i === 2 ? -2 : 0
                ctx.strokeStyle = '#cdb4ff'
                ctx.lineWidth = 1
                for (const dx of [-4, 0, 4]) {
                    ctx.beginPath()
                    ctx.moveTo(b.x + dx + 0.5, CFG.groundY - 7)
                    ctx.lineTo(b.x + dx + tilt + 0.5, CFG.groundY - 13)
                    ctx.stroke()
                    ctx.fillStyle = '#e8dcff'
                    ctx.fillRect(b.x + dx + tilt, CFG.groundY - 15, 2, 2)
                }
                ctx.fillStyle = '#e8dcff'
                for (let k = 0; k < b.ammo; k++) ctx.fillRect(b.x - 9 + (k % 5) * 4, CFG.groundY - 3 - Math.floor(k / 5) * 3, 3, 2)
            }
            void i
        }
        // #10990: the trail memory's length is per-entity — a warhead falls
        // slow enough that 44 frames is still a streak, an interceptor crosses
        // the sky in seconds and a long tail would clutter the negative space.
        const trailFor = (id, x, y, col, cap = 44) => {
            let tr = trails.get(id)
            if (!tr) { tr = { pts: [], col }; trails.set(id, tr) }
            tr.pts.push([x, y])
            if (tr.pts.length > cap) tr.pts.shift()
            return tr
        }

        const paint = () => {
            const sx = shake > 0 ? ((performance.now() % 7) - 3) * shake * 0.4 : 0
            const sy = shake > 0 ? ((performance.now() % 5) - 2) * shake * 0.4 : 0
            if (shake > 0) { shake *= 0.86; if (shake < 0.4) shake = 0 }
            if (denyFlash > 0) denyFlash--
            if (relight > 0) relight--
            // sky — gradient atmosphere baked once (#3975 item 2); skyAtmo off
            // falls back to the pre-polish flat void.
            if (!skyLayer) {
                skyLayer = document.createElement('canvas')
                skyLayer.width = W; skyLayer.height = H
                const sc = skyLayer.getContext('2d')
                const gr = sc.createLinearGradient(0, 0, 0, H)
                for (const [p, rgb] of skyStops()) gr.addColorStop(p, `rgb(${rgb.join(',')})`)
                sc.fillStyle = gr
                sc.fillRect(0, 0, W, H)
                const vg = sc.createRadialGradient(W / 2, H * 0.44, H * 0.3, W / 2, H * 0.5, H * 0.75)
                vg.addColorStop(0, 'rgba(0,0,0,0)')
                vg.addColorStop(1, 'rgba(2,2,8,0.42)')
                sc.fillStyle = vg
                sc.fillRect(0, 0, W, H)
                // #8971: light pollution — the defended ground's own glow. A warm
                // band hugging the horizon, brightest at the ground line, baked
                // into the sky so the ridge silhouette cuts against it: the night
                // city anchors the bottom of every frame instead of floating in
                // the same void as the site's other night titles.
                const hg = sc.createLinearGradient(0, CFG.groundY - 46, 0, CFG.groundY - 4)
                hg.addColorStop(0, 'rgba(255,146,64,0)')
                hg.addColorStop(0.5, 'rgba(255,146,64,0.07)')
                hg.addColorStop(1, 'rgba(255,176,96,0.22)')
                sc.fillStyle = hg
                sc.fillRect(0, CFG.groundY - 46, W, 46)
            }
            ctx.drawImage(skyLayer, 0, 0)
            const tk = gs.tick
            // #6493 — the field is a night sky, not debris: one pixel per star
            // on integer coords (a 1.3px rect at a fractional origin smears over
            // two pixels, and the 256x224 store scales ~3x, so the smear read as
            // dead pixels), and static — falling stars read as noise. The few
            // bright ones twinkle on their own phase; the dim field holds.
            for (let i = 0; i < STARS.length; i++) {
                const [x, y, sp] = STARS[i]
                if (sp > 0.8) {
                    ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tk * 0.05 + i * 2.7))
                    ctx.fillStyle = '#8b9bd4'
                } else {
                    ctx.globalAlpha = 1
                    ctx.fillStyle = '#333c63'
                }
                ctx.fillRect(x | 0, y | 0, 1, 1)
            }
            ctx.globalAlpha = 1
            ctx.save(); ctx.translate(sx, sy)

            // ground skyline + cities + batteries. The ridge is sampled from
            // sim.js's named RIDGE table via ridgeY(x): a mountain silhouette
            // with the nine structures seated in its saddles (ridgeY drops to
            // exactly groundY at each column), flattening to a line if a
            // `ridgeOn` mutant is live.
            // #10262 — the ridge reads as mountains, not mud: left-facing
            // facets (crest falling to the right) carry a shade lighter than
            // the base silhouette and fade with depth, and the 1px rim light
            // brightens toward peaks so the crest edge is the brightest line
            // in the bottom band. #10984 — value separation for the sameness
            // test: the body sits a step darker than before and the crest rim
            // runs brighter, so the seated band reads as ONE mass carrying the
            // cities against the sky at contact-sheet cell size, not as faint
            // bumps in the same void as the other night titles. #10996 — the
            // faces finish the read: right-facing slopes (crest rising to the
            // right) carry a step-dark shadow facet opposite the house's left
            // light, and a baked strata/scree layer gives the rock grain.
            // Flattens with the `ridgeOn` mutant: relief goes to zero, no
            // facets, no texture, one dim rim.
            ctx.fillStyle = '#0a1322'
            ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, ridgeY(0))
            for (let x = 0; x <= W; x += 2) ctx.lineTo(x, ridgeY(x))
            ctx.lineTo(W, ridgeY(W)); ctx.lineTo(W, H); ctx.closePath(); ctx.fill()
            ctx.fillStyle = '#1a2c44'
            for (let x = 0; x < W; x += 2) {
                const y = ridgeY(x)
                if (ridgeY(x + 6) > y) ctx.fillRect(x, y, 2, Math.min(CFG.groundY - y, 24))
            }
            // #10996 — the shadow side: right-facing slopes sit a step darker
            // than the body, so each peak reads as two faces instead of one
            // flat silhouette.
            ctx.fillStyle = '#050b17'
            for (let x = 0; x < W; x += 2) {
                const y = ridgeY(x)
                if (ridgeY(x + 6) < y) ctx.fillRect(x, y, 2, Math.min(CFG.groundY - y, 20))
            }
            ctx.drawImage(ridgeTexture(), 0, CFG.groundY - RIDGE_TH)
            ctx.lineWidth = 1
            for (let x = 0; x < W; x += 2) {
                const y = ridgeY(x) | 0
                const rel = Math.min(1, (CFG.groundY - y) / 26)
                ctx.strokeStyle = `rgba(143,183,235,${(0.4 + 0.45 * rel).toFixed(2)})`
                ctx.beginPath(); ctx.moveTo(x, y + 0.5); ctx.lineTo(x + 2, (ridgeY(x + 2) | 0) + 0.5); ctx.stroke()
            }
            ctx.drawImage(groundGrain(), 0, CFG.groundY)
            // persistent impact craters (#3979): a scorched notch carved into the
            // ridge at each structure destroyed this wave. Cities rebuild between
            // waves, so these scars are the record of THIS barrage.
            for (const cr of cratersFor(gs)) {
                const rx = cr.w * 0.5, ry = cr.depth * 0.5
                // #13409: a scar, not a mound. The old read filled the FULL
                // ellipse and rimmed its LOWER half with rust — at 1x the warm
                // arc ringed the pit and fused with the ruin stump into a rust
                // dome over the skyline. Now the bite is the upper half only:
                // near-black carved into the ridge (the edge stroke stops at
                // the cut), the scorch rim sits on the cut edge above the
                // ground line, and the speckled field below stays clean.
                ctx.fillStyle = '#04050b'
                ctx.beginPath(); ctx.ellipse(cr.x, CFG.groundY, rx, ry, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill()
                ctx.strokeStyle = 'rgba(150,86,58,0.5)'
                ctx.beginPath(); ctx.ellipse(cr.x, CFG.groundY, rx, ry, 0, Math.PI, Math.PI * 2); ctx.stroke()
            }
            gs.cities.forEach((c, ci) => drawCity(c.x, c.alive, ci))
            gs.bases.forEach((b, i) => drawBattery(b, i))
            // #2473 duo: the map is a border — cyan west, amber east, the
            // centre line pulsing in whoever's turn it is. Fallen sectors go
            // dark-red; idle tubes dim; every pip is ownership at a glance.
            if (gs.twoP) {
                ctx.fillStyle = 'rgba(57,210,255,0.45)'; ctx.fillRect(2, CFG.groundY + 3, 124, 2)
                ctx.fillStyle = 'rgba(255,180,94,0.45)'; ctx.fillRect(130, CFG.groundY + 3, W - 132, 2)
                if (gs.out[0]) { ctx.fillStyle = 'rgba(96,42,46,0.9)'; ctx.fillRect(2, CFG.groundY + 3, 124, 2) }
                if (gs.out[1]) { ctx.fillStyle = 'rgba(96,42,46,0.9)'; ctx.fillRect(130, CFG.groundY + 3, W - 132, 2) }
                // #2483 item 4: a reach across the line paints the crossed
                // sector's own band red in a quick strobe — ownership law, seen.
                if (denyFlash > 0) {
                    ctx.fillStyle = denyFlash % 6 > 2 ? 'rgba(255,64,64,0.9)' : 'rgba(255,64,64,0.35)'
                    if (denyBand === 0) ctx.fillRect(2, CFG.groundY + 3, 124, 2)
                    else ctx.fillRect(130, CFG.groundY + 3, W - 132, 2)
                }
                ctx.fillStyle = 'rgba(208,214,235,0.18)'
                for (let y = 36; y < CFG.groundY - 4; y += 9) ctx.fillRect(128, y, 1, 5)
                const pulse = 0.3 + 0.22 * Math.sin(tk * 0.2)
                ctx.fillStyle = `rgba(${SEAT_RGB[gs.seat] || '208,214,235'},${pulse.toFixed(3)})`
                for (let y = 36; y < CFG.groundY - 4; y += 9) ctx.fillRect(128, y, 1, 5)
                gs.cities.forEach((c, ci) => {
                    const rgb = SEAT_RGB[SEAT_OF_CITY[ci]]
                    ctx.fillStyle = c.alive ? `rgba(${rgb},0.9)` : `rgba(${rgb},0.3)`
                    ctx.fillRect(c.x - 1, CFG.groundY - 15, 2, 2)
                })
                // #2510 item 2: arcade sidewalls — a column of city lamps per
                // seat at the screen's outer edge; ownership reads without the
                // HUD, and each lamp dims as that seat's city dies.
                for (const s of [1, 2]) {
                    const wx = s === 1 ? 3 : W - 5
                    const rank = gs.cities.filter((c2, i2) => c2.alive && SEAT_OF_CITY[i2] === s).length
                    for (let k = 0; k < 3; k++) {
                        const rgb = SEAT_RGB[s]
                        ctx.fillStyle = k < rank ? `rgba(${rgb},0.9)` : `rgba(${rgb},0.2)`
                        ctx.fillRect(wx, CFG.groundY - 10 - k * 5, 2, 3)
                    }
                }
                gs.bases.forEach((b, i) => {
                    let own = SEAT_OF_BASE[i]
                    // #2510 item 5 (persistent): a fallen sector's tubes carry
                    // the SURVIVOR's colour — the handover is on the pip for
                    // the rest of the war, not just the moment it lands.
                    if (own > 0 && gs.out[own - 1]) own = own === 1 ? 2 : 1
                    const rgb = SEAT_RGB[own]
                    const on = b.alive && (SEAT_OF_BASE[i] === 0 || SEAT_OF_BASE[i] === gs.seat || gs.out[SEAT_OF_BASE[i] - 1])
                    ctx.fillStyle = `rgba(${rgb},${!b.alive ? 0.25 : on ? 0.95 : 0.4})`
                    ctx.fillRect(b.x - 1, CFG.groundY - 16, 2, 2)
                    if (!b.alive) {
                        ctx.strokeStyle = 'rgba(255,120,120,0.7)'
                        ctx.beginPath(); ctx.moveTo(b.x - 5, CFG.groundY - 12); ctx.lineTo(b.x + 5, CFG.groundY - 4); ctx.stroke()
                    }
                })
                // #2510 item 5 (the moment): the handover pulses — expanding
                // survivor-coloured rings over the fallen sector's own tubes.
                if (relight > 0) {
                    const surv = relightSeat === 1 ? 2 : 1
                    const a = relight / 36
                    gs.bases.forEach((b, bi) => {
                        if (SEAT_OF_BASE[bi] !== relightSeat) return
                        ctx.strokeStyle = `rgba(${SEAT_RGB[surv]},${(a * 0.9).toFixed(3)})`
                        ctx.beginPath(); ctx.arc(b.x, CFG.groundY - 6, 4 + (36 - relight) * 0.45, 0, Math.PI * 2); ctx.stroke()
                    })
                }
            }

            // enemy trails + heads (trails are renderer memory, not sim state)
            const liveIds = new Set()
            for (const e of gs.enemies) {
                liveIds.add(e.id)
                // a smart whose escapes are spent goes pale (#2379): the tell
                // that the streak WILL NOT come this time
                const spentVis = e.kind === 'smart' && e.dodgeLeft === 0
                const col = e.kind === 'bomber' ? '#59f2ff' : e.kind === 'sat' ? '#e9edff' : e.kind === 'smart' ? (spentVis ? '#b8bdc9' : '#ffd23e') : '#ff5d6c'
                // the falling threat reads at a glance — the whole enemy used
                // to be a 3px dash with a 1px faint trail, the one thing in
                // the frame you could not track before it was too late. The
                // dive trail now tapers toward the head, and the head carries
                // a soft halo + a hot core (era-faithful: a bright dot with a
                // line, not a sprite). Trail + halo are renderer-only.
                const tr = trailFor(e.id, e.x, e.y, col)
                const tLen = tr.pts.length
                const prevCap = ctx.lineCap, prevLW = ctx.lineWidth
                if (tLen > 1) {
                    ctx.lineCap = 'round'
                    // #10990: the trail is a GLOWING LINE, not a faint dash —
                    // a wide underlay halo under a brighter tapered core, so a
                    // falling warhead reads as a falling line at play scale
                    // (the look page's law: every trail reads against the
                    // sky's negative space). Renderer-only; the spent tell
                    // keeps its dimming on both passes.
                    ctx.lineWidth = 4
                    for (let k = 1; k < tLen; k++) {
                        const [x0, y0] = tr.pts[k - 1]
                        const [x1, y1] = tr.pts[k]
                        const f = k / tLen
                        const a = f * f * 0.3
                        ctx.strokeStyle = col
                        ctx.globalAlpha = spentVis ? a * 0.7 : a
                        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
                    }
                    ctx.lineWidth = 2
                    for (let k = 1; k < tLen; k++) {
                        const [x0, y0] = tr.pts[k - 1]
                        const [x1, y1] = tr.pts[k]
                        const f = k / tLen
                        const a = 0.14 + f * 0.7
                        ctx.strokeStyle = col
                        ctx.globalAlpha = spentVis ? a * 0.7 : a
                        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
                    }
                    ctx.globalAlpha = 1
                }
                ctx.lineCap = prevCap
                ctx.lineWidth = prevLW
                // halo = baked radial glow (#7005): the flat disc's hard rim
                // read as a smudge on the lens; the falloff is the light and
                // the core below stays the bright dot. Integer placement so
                // the sprite draws 1:1, never resampled.
                const haloR = e.kind === 'bomber' ? 8 : e.kind === 'sat' ? 6.5 : e.kind === 'smart' ? 5.5 : 6
                const glow = glowSprite(col, haloR)
                ctx.globalAlpha = spentVis ? 0.45 : 1
                ctx.drawImage(glow, Math.round(e.x - glow.width / 2), Math.round(e.y - glow.height / 2))
                ctx.globalAlpha = 1
                ctx.fillStyle = col
                if (e.kind === 'bomber') {
                    // #3989: a 2-3 segment profile, not a dart — tail fin, hull, nose, cockpit,
                    // belly line, and the loaded-vs-emptied tell: pips under the hull for each
                    // remaining drop, none when the bay is empty (fuselage reads darker).
                    const dir = e.vx < 0 ? -1 : 1
                    const load = e.drops ? e.drops.filter(d => !d.done).length : 0
                    const empty = e.drops && load === 0
                    const hull = empty ? '#3f7f96' : '#59f2ff'
                    const belly = empty ? '#2a5560' : '#2b8ea0'
                    const nose = empty ? '#5fa0ae' : '#d8fbff'
                    const cockpit = empty ? '#12314a' : '#114a5a'
                    ctx.fillStyle = belly
                    ctx.fillRect(dir > 0 ? e.x - 7 : e.x + 4, e.y - 5, 3, 3) // tail fin
                    ctx.fillStyle = hull
                    ctx.fillRect(e.x - 6, e.y - 2, 12, 4)
                    ctx.fillStyle = belly
                    ctx.fillRect(e.x - 6, e.y + 1, 12, 1) // belly line
                    ctx.fillStyle = nose
                    ctx.fillRect(dir > 0 ? e.x + 6 : e.x - 9, e.y - 1, 3, 2) // nose, at travel end
                    ctx.fillStyle = cockpit
                    ctx.fillRect(dir > 0 ? e.x + 2 : e.x - 5, e.y - 3, 3, 2) // cockpit toward nose
                    if (load > 0) { // pips under the belly: one per remaining drop
                        ctx.fillStyle = '#a8f0ff'
                        let pipX = e.x - (load * 3 - 1) / 2
                        for (let i = 0; i < load; i++) {
                            ctx.fillRect(pipX + i * 3, e.y + 3, 2, 2)
                        }
                    }
                }
                else if (e.kind === 'sat') {
                    // #12565 — the KILLER SATELLITE: a body between two solar
                    // wings with a blinking beacon, cruising mid-sky. The
                    // loaded-vs-emptied tell is the bomber's own law (#3989):
                    // pips under the hull for each round it still carries;
                    // wings go dark and the body grays when the magazine is
                    // empty — a spent satellite is a free 100, and it should
                    // LOOK free.
                    const load = e.drops ? e.drops.filter(d => !d.done).length : 0
                    const empty = e.drops && load === 0
                    ctx.fillStyle = empty ? '#182a55' : '#2b57c9'   // solar wings
                    ctx.fillRect(e.x - 9, e.y - 1, 6, 3)
                    ctx.fillRect(e.x + 4, e.y - 1, 6, 3)
                    if (!empty) {                                    // cell lines: texture at this size
                        ctx.fillStyle = '#5d84e8'
                        ctx.fillRect(e.x - 8, e.y - 1, 1, 3)
                        ctx.fillRect(e.x - 6, e.y - 1, 1, 3)
                        ctx.fillRect(e.x + 5, e.y - 1, 1, 3)
                        ctx.fillRect(e.x + 7, e.y - 1, 1, 3)
                    }
                    ctx.fillStyle = '#9fb4e8'                        // struts
                    ctx.fillRect(e.x - 3, e.y, 1, 1)
                    ctx.fillRect(e.x + 3, e.y, 1, 1)
                    ctx.fillStyle = empty ? '#8d96b8' : '#e9edff'    // body
                    ctx.fillRect(e.x - 2, e.y - 2, 5, 4)
                    ctx.fillStyle = empty ? '#5a6284' : '#aab6dd'
                    ctx.fillRect(e.x - 2, e.y + 1, 5, 1)             // shaded belly
                    if (Math.floor(gs.tick / 18) % 2 === 0) {        // the beacon: a red heartbeat
                        ctx.fillStyle = '#ff4d5e'
                        ctx.fillRect(e.x, e.y - 4, 2, 2)
                    }
                    if (load > 0) {                                  // pips: one per round it still carries
                        ctx.fillStyle = '#8fa8ff'
                        const pipX = e.x - (load * 3 - 1) / 2
                        for (let i = 0; i < load; i++) {
                            ctx.fillRect(pipX + i * 3, e.y + 4, 2, 2)
                        }
                    }
                }
                else if (e.kind === 'smart') {
                    ctx.beginPath(); ctx.arc(e.x, e.y, 3, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = spentVis ? '#dcd6ca' : '#fff8e0'
                    ctx.beginPath(); ctx.arc(e.x, e.y, 1.4, 0, Math.PI * 2); ctx.fill()
                    if (e.dodgeT > 0) { // #2375 the jink streak — the escape reads on screen
                        // #2379 escalation: the veteran's streak is longer and
                        // hotter — you can SEE the bigger commitment coming off
                        const escBig = e.esc === CFG.dodgeEsc
                        ctx.globalAlpha = escBig ? 0.75 : 0.55
                        ctx.strokeStyle = escBig ? '#fff3a8' : col
                        const len = 4 + (e.esc ? e.esc.ticks * 0.55 : 8)
                        ctx.beginPath(); ctx.moveTo(e.x - e.dodgeDir * len, e.y + 1); ctx.lineTo(e.x - e.dodgeDir * 4, e.y + 1); ctx.stroke()
                        ctx.globalAlpha = 1
                    }
                    if (spentVis) { // the naked mark: an X where the dodge used to be
                        ctx.strokeStyle = '#ff8f8f'
                        ctx.beginPath()
                        ctx.moveTo(e.x - 4, e.y - 4); ctx.lineTo(e.x + 4, e.y + 4)
                        ctx.moveTo(e.x + 4, e.y - 4); ctx.lineTo(e.x - 4, e.y + 4)
                        ctx.stroke()
                    }
                }
                else {
                    ctx.fillRect(e.x - 1.5, e.y - 3, 3, 6)
                    ctx.fillStyle = spentVis ? '#e0dbd0' : '#fff1f2'
                    ctx.fillRect(e.x - 1, e.y + 2, 2, 1.5)
                }
            }

            // bomb-bay flash on each drop event: a bright blink under the bay that
            // fades over 7 frames (renderer-only — the sim owns the drop, not the flash)
            for (let i = bayFlashes.length - 1; i >= 0; i--) {
                const f = bayFlashes[i]
                f.t--
                if (f.t <= 0) { bayFlashes.splice(i, 1); continue }
                const a = f.t / 7
                ctx.fillStyle = `rgba(190,246,255,${(a * 0.9).toFixed(3)})`
                ctx.fillRect(f.x - 3, f.y + 2, 6, 2)
                ctx.fillStyle = `rgba(255,255,255,${(a * 0.7).toFixed(3)})`
                ctx.fillRect(f.x - 1, f.y + 2, 2, 2)
            }

            // interceptors + blasts
            const liveIntc = new Set()
            for (const m of gs.intc) {
                liveIntc.add(m.id)
                // #2510 item 3: the autopilot's shots fly their sector's hue —
                // invisible labour made visible (a human shot stays house-white).
                const auto = gs.twoP && m.seat > 0 && gs.cpu[m.seat - 1]
                const rgb = auto ? SEAT_RGB[m.seat] : '191,233,255'
                const hex = auto ? SEAT_HEX[m.seat] : '#bfe9ff'
                // #10990: the shot is a rising GLOWING LINE, not a 5px stub —
                // the warheads' two-pass law over a shorter memory (an
                // interceptor crosses the sky in seconds; a long tail would
                // clutter the negative space) plus the head's small glow.
                const tr = trailFor(m.id, m.x, m.y, hex, 14)
                const tLen = tr.pts.length
                const prevCap = ctx.lineCap, prevLW = ctx.lineWidth
                if (tLen > 1) {
                    ctx.lineCap = 'round'
                    ctx.lineWidth = 4
                    for (let k = 1; k < tLen; k++) {
                        const [x0, y0] = tr.pts[k - 1]
                        const [x1, y1] = tr.pts[k]
                        const f = k / tLen
                        const a = f * f * 0.28
                        ctx.strokeStyle = `rgb(${rgb})`
                        ctx.globalAlpha = a
                        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
                    }
                    ctx.lineWidth = 2
                    for (let k = 1; k < tLen; k++) {
                        const [x0, y0] = tr.pts[k - 1]
                        const [x1, y1] = tr.pts[k]
                        const f = k / tLen
                        const a = 0.16 + f * 0.64
                        ctx.strokeStyle = `rgb(${rgb})`
                        ctx.globalAlpha = a
                        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
                    }
                    ctx.globalAlpha = 1
                }
                ctx.lineCap = prevCap
                ctx.lineWidth = prevLW
                const ihg = glowSprite(hex, 3)
                ctx.drawImage(ihg, Math.round(m.x - ihg.width / 2), Math.round(m.y - ihg.height / 2))
                ctx.fillStyle = auto ? SEAT_HEX[m.seat] : '#ffffff'
                ctx.fillRect(m.x - 1, m.y - 1, 2, 2)
            }
            // trails live and die with their entity — warheads AND shots
            for (const id of trails.keys()) if (!liveIds.has(id) && !liveIntc.has(id)) trails.delete(id)
            // the original's signature read: not a filled disc but a bright
            // vector starburst — rays grow, shimmer and collapse (#5640). The
            // #2379 material tags keep their hues; only the shape becomes the
            // era's. Lifecycle and kill physics are the sim's, untouched.
            for (const b of gs.blasts) {
                const hue = BLAST_HUE[b.src] || BLAST_HUE.iv
                const pulse = b.chain ? 0.5 + 0.3 * Math.sin(tk) : 0.55 + 0.3 * Math.sin(tk / 2)
                const rot = (b.x * 13.7 + b.y * 7.3) % (Math.PI * 2)
                const rays = b.rMax > 18 ? 9 : 6
                // #5877: the halo used to be a flat 0.28·pulse disc out to 0.7·r —
                // a grey plate under the core, so a mid-life blast read as a
                // desaturated sparkle over the night sky. Now a tight faint
                // substance glow plus a saturated shockwave ring at the edge:
                // the era's read is a hot core with an expanding ring.
                ctx.fillStyle = `rgba(${hue},${(0.1 + pulse * 0.1).toFixed(3)})`
                ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(0.5, b.r * 0.55), 0, Math.PI * 2); ctx.fill()
                // shockwave ring at the blast edge — saturated material hue
                ctx.strokeStyle = `rgba(${hue},${(0.45 + 0.35 * pulse).toFixed(3)})`
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(0.5, b.r * 0.82), 0, Math.PI * 2); ctx.stroke()
                // radiating spikes
                ctx.strokeStyle = `rgba(${hue},${pulse.toFixed(3)})`
                ctx.lineWidth = 1
                ctx.beginPath()
                for (let s = 0; s < rays; s++) {
                    const a = rot + (s / rays) * Math.PI * 2
                    const len = b.r * (0.95 + 0.3 * Math.sin(tk / 2 + s * 2.4))
                    ctx.moveTo(b.x + Math.cos(a) * b.r * 0.3, b.y + Math.sin(a) * b.r * 0.3)
                    ctx.lineTo(b.x + Math.cos(a) * len, b.y + Math.sin(a) * len)
                }
                ctx.stroke()
                // white-hot core while growing — #5877: alpha floor 0.7 so the
                // core never greys out mid-shimmer; cools to the material hue
                // on shrink with its own floor
                ctx.fillStyle = b.state === 'shrink'
                    ? `rgba(${hue},${(0.45 + 0.45 * pulse).toFixed(3)})`
                    : `rgba(255,255,255,${(0.85 + 0.15 * Math.sin(tk * 1.7)).toFixed(3)})`
                ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(0.5, b.r * (b.state === 'shrink' ? 0.3 : 0.5)), 0, Math.PI * 2); ctx.fill()
            }

            // the reticle — where the next tap/Space will put a blast; in duo
            // it wears the colour of the seat holding the sky (#2473)
            if (screenRef.current === 'play') {
                const { x, y } = gs.aim
                ctx.strokeStyle = gs.twoP
                    ? (tk % 30 < 15 ? (gs.seat === 2 ? '#ffcf8f' : '#8fd8ff') : (gs.seat === 2 ? '#fff1d8' : '#d8f2ff'))
                    : (tk % 30 < 15 ? '#8fff9f' : '#d8ffd8')
                ctx.beginPath()
                ctx.moveTo(x - 7, y); ctx.lineTo(x - 2, y); ctx.moveTo(x + 2, y); ctx.lineTo(x + 7, y)
                ctx.moveTo(x, y - 7); ctx.lineTo(x, y - 2); ctx.moveTo(x, y + 2); ctx.lineTo(x, y + 7)
                ctx.stroke()
            }
            ctx.restore()

            for (let i = parts.length - 1; i >= 0; i--) {
                const pa = parts[i]; pa.t++; pa.x += pa.vx; pa.y += pa.vy
                if (pa.t > 26) { parts.splice(i, 1); continue }
                ctx.globalAlpha = 1 - pa.t / 26; ctx.fillStyle = pa.col
                ctx.fillRect(pa.x, pa.y, 2, 2)
            }
            ctx.globalAlpha = 1
        }

        let lastHud = 0
        const syncHud = () => {
            const now = performance.now()
            if (now - lastHud < 80) return
            lastHud = now
            const h = hudRef.current
            if (gs.twoP) {
                if (h.score) h.score.textContent = `1P ${String(gs.pscore[0]).padStart(6, '0')}  2P ${String(gs.pscore[1]).padStart(6, '0')}`
                if (h.wave) h.wave.textContent = `${gs.wave + 1}/6 · P${gs.seat}${gs.phase === 'banner' ? ' INCOMING' : ''}${gs.out[0] ? ' · S1✗' : ''}${gs.out[1] ? ' · S2✗' : ''}`
            } else {
                if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
                if (h.wave) h.wave.textContent = `${gs.wave + 1}/3 ${gs.phase === 'banner' ? 'INCOMING' : ''}`
            }
            if (h.hiscore) h.hiscore.textContent = String(Math.max(gs.score, ...board().map((b) => b.score), 0)).padStart(6, '0')
            if (h.cities) h.cities.textContent = String(gs.cities.filter((c) => c.alive).length)
            if (h.ammo) h.ammo.textContent = gs.bases.map((b) => (b.alive ? b.ammo : '—')).join(' ')
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
            // #2510 item 3: the AUTONOMOUS tag — visible labour while the
            // machine holds the sky, in the autopilot seat's own hue.
            if (h.auto) {
                const autoOn = screenRef.current === 'play' && gs.twoP && gs.cpu[gs.seat - 1] && gs.tick % 40 < 30
                h.auto.textContent = 'AUTONOMOUS'
                h.auto.style.color = `rgb(${SEAT_RGB[gs.seat] || '208,214,235'})`
                h.auto.style.opacity = autoOn ? '1' : '0'
            }
            // #2510 item 1: the seat card — the arcade's named turn flip, on
            // the first beat of every duo banner: seat word, sector, lit cities.
            if (h.card) {
                const cardOn = screenRef.current === 'play' && gs.twoP && gs.phase === 'banner' && gs.pT > CFG.bannerLen - 90
                h.card.style.opacity = cardOn ? '1' : '0'
                if (cardOn && h.card.dataset.seat !== `${gs.seat}`) {
                    h.card.dataset.seat = `${gs.seat}`
                    const hex = SEAT_HEX[gs.seat]
                    const lamps = gs.cities.map((c, i) => (SEAT_OF_CITY[i] === gs.seat
                        ? `<span style="display:inline-block;width:7px;height:7px;margin:0 3px;background:${c.alive ? hex : '#4d2b30'}${c.alive ? `;box-shadow:0 0 6px ${hex}` : ''}"></span>`
                        : '')).join('')
                    h.card.innerHTML = `<div style="font-size:22px;font-weight:900;letter-spacing:0.3em;color:${hex};text-shadow:0 0 16px #000">PLAYER ${gs.seat === 1 ? 'ONE' : 'TWO'}</div>`
                        + `<div style="font-size:10px;letter-spacing:0.5em;margin-top:4px;color:rgba(255,255,255,0.7)">${gs.seat === 1 ? 'WEST SECTOR' : 'EAST SECTOR'}</div>`
                        + `<div style="margin-top:8px">${lamps}</div>`
                }
            }
            // #9494 bullet 2: the scoring screen holds the breather — what the
            // bonus was made of, counted city by city, tube by tube.
            if (h.bonus) {
                const bonusOn = screenRef.current === 'play' && gs.phase === 'clear' && !!bonusData
                h.bonus.style.opacity = bonusOn ? '1' : '0'
                if (bonusOn && h.bonus.dataset.key !== String(bonusData.key)) {
                    h.bonus.dataset.key = String(bonusData.key)
                    h.bonus.innerHTML = bonusRows(bonusData, gs)
                }
            }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)   // world-second catch-up cap (heist lesson)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) { acc = 0 }
                else {
                    acc += ft
                    while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
                }
            }
            paint()
            syncHud()
        }

        const startPlay = () => {
            const md = modeRef.current
            gs = makeGame(0, { twoP: md !== 'solo', cpu: md === 'coop' ? [false, true] : [false, false] })
            evLog.length = 0; parts.length = 0; trails.clear()
            seatHeld[0] = new Map(); seatHeld[1] = new Map()
            keys.l = keys.r = keys.u = keys.d = keys.f = keys.fTap = false
            tap.on = false
            watchingRef.current = false; setWatching(false); watchHeldRef.current = new Map() // #1637 a new run starts with the keys in your hand
            const tEl = hudRef.current.toast // #9494: finish() froze the toast mid-kill; unfreeze its fade
            if (tEl) tEl.style.transition = ''
            bonusData = null // #9494: the next run's first clear rebuilds the scoring screen
            entryRef.current = null; setLitRow(-1); syncEntry() // #9704: the ritual belongs to the run that just ended
            setMode('play')
            audioController.playSweep(330, 660, 0.2, 'square', 0.07)
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (e.code === 'KeyM') { cycleMode(); return } // #2473 SOLO → +CPU → 2 HUMAN (desktop keyboard option, Jon's rule)
                startPlay(); return
            }
            if (sc === 'over') {
                // #9704: the ritual eats its own keys — stick/arrows cycle the
                // letter, A confirms it; nothing else skips the card while the
                // prompt is open (held arrows repeat-cycle, like a spun stick).
                const en = entryRef.current
                if (en && !en.done) {
                    if (e.code === 'ArrowUp' || e.code === 'ArrowRight') cycleLetter(1)
                    else if (e.code === 'ArrowDown' || e.code === 'ArrowLeft') cycleLetter(-1)
                    else if (e.code === 'Space') confirmLetter()
                    return
                }
                if (performance.now() - overAtRef.current > 900) setMode('attract')
                return
            }
            if (pausedRef.current || e.repeat) return
            // #1637 WATCH: Y hands the sky to the solver; any driving key takes it back.
            if (isWatchKey(e)) { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop(); return }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (e.code === 'ArrowLeft') keys.l = true
            if (e.code === 'ArrowRight') keys.r = true
            if (e.code === 'ArrowUp') keys.u = true
            if (e.code === 'ArrowDown') keys.d = true
            if (e.code === 'Space') { keys.f = true; if (!e.repeat) keys.fTap = true }
        }
        const onUp = (e) => {
            if (e.code === 'ArrowLeft') keys.l = false
            if (e.code === 'ArrowRight') keys.r = false
            if (e.code === 'ArrowUp') keys.u = false
            if (e.code === 'ArrowDown') keys.d = false
            if (e.code === 'Space') keys.f = false
        }
        const onBlur = () => { keys.l = keys.r = keys.u = keys.d = keys.f = false }
        const onPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                // #9704: the pad is the ritual's surface — a stray background tap
                // must not skip the prompt; the card's keys eat their own input.
                if (entryRef.current && !entryRef.current.done) return
                if (performance.now() - overAtRef.current > 900) setMode('attract')
                return
            }
            if (sc !== 'play' || pausedRef.current) return
            // #1637 WATCH: an aim tap is the player driving — hand back first.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            const r = canvas.getBoundingClientRect()
            if (!r.width || !r.height) return
            tap.x = ((e.clientX - r.left) / r.width) * W
            tap.y = ((e.clientY - r.top) / r.height) * H
            tap.on = true
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('blur', onBlur)
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / W, r.height / H)
            canvas.style.width = `${W * sc}px`
            canvas.style.height = `${H * sc}px`
            // #4827 — the HUD's edge inset: whichever void is real, the boards
            // (rails ≥1200px) or the letterbox the integer fit leaves beside
            // the canvas. Flex centering makes the offset (wrapW − canvasW)/2.
            const ox = Math.floor((r.width - W * sc) / 2)
            setHudPad((p) => {
                const pad = Math.max(railPad(window.innerWidth), ox)
                return p === pad ? p : pad
            })
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__mbTest = {
                probe: () => ({
                    screen: screenRef.current, tick: gs.tick, wave: gs.wave, phase: gs.phase,
                    // #9494 bullet 2: is the between-wave scoring screen up?
                    bonusOn: hudRef.current.bonus ? hudRef.current.bonus.style.opacity === '1' : false,
                    score: gs.score, end: gs.end, fired: gs.fired, firedBy: gs.firedBy, kills: gs.kills,
                    aim: { x: +gs.aim.x.toFixed(1), y: +gs.aim.y.toFixed(1) },
                    cities: gs.cities.map((c) => c.alive),
                    bases: gs.bases.map((b) => ({ ammo: b.ammo, alive: b.alive })),
                    enemies: gs.enemies.map((e) => ({ id: e.id, kind: e.kind, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10 })),
                    intc: gs.intc.map((m) => ({ id: m.id, x: Math.round(m.x * 10) / 10, y: Math.round(m.y * 10) / 10 })),
                    blasts: gs.blasts.length,
                    // #2473 duo probes: who holds the sky, the two ledgers
                    twoP: gs.twoP, seat: gs.seat, cpu: gs.cpu.slice(), pscore: gs.pscore.slice(), out: gs.out.slice(),
                    mode: modeRef.current,
                    board: board(), evLog: evLog.slice(-90),
                    // #9704: the initials ritual's state — the harness waits on it
                    entry: entryRef.current ? { slot: entryRef.current.slot, letters: entryRef.current.letters.slice(), done: entryRef.current.done } : null,
                }),
                start: startPlay,
                watching: () => watchingRef.current, // #1637 watchcheck: is the solver firing?
                hash: () => stateHash(gs),
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    if (opts.wave !== undefined || opts.twoP !== undefined || opts.cpu !== undefined) {
                        // #2473: the harness can stage a duo board directly
                        gs = makeGame(opts.wave ?? gs.wave, { twoP: opts.twoP ?? gs.twoP, cpu: opts.cpu ?? gs.cpu })
                    }
                    if (opts.mode) { modeRef.current = opts.mode; setModeUi(opts.mode) } // rig: the M-wheel state without the keystrokes
                    // quiet = an empty SKY, not an empty script: an emptied
                    // queue reads as wave-clear on the first play tick, and
                    // freshWave ~4.3 s later wipes planted warheads and relits
                    // cities (#1174). This entry never reaches its launch tick.
                    if (opts.quiet) gs.queue = [{ t: Number.MAX_SAFE_INTEGER, kind: 'icbm', x0: 128, ti: -1, spd: Number.MAX_SAFE_INTEGER }]
                    // #9494: drain spends the script NOW — the emptied queue reads
                    // as wave-clear on the first play tick (#1174's old accident,
                    // on purpose): the rig the between-wave scoring screen is
                    // proved with.
                    if (opts.drain) gs.queue = []
                    if (opts.ammo) opts.ammo.forEach((a, i) => { if (gs.bases[i]) gs.bases[i].ammo = a })
                    if (opts.spawn) {
                        const s = opts.spawn
                        const spd = s.spd ?? 260
                        gs.enemies.push({
                            id: 9000 + Math.round(s.x * 7 + s.y), kind: s.kind ?? 'icbm',
                            x: s.x, px: s.x, y: s.y, vx: s.vx ?? 0,
                            vy: s.vy ?? (CFG.groundY - s.y) / spd,
                            ti: s.ti ?? 0, t: 0, alive: true, split: s.split ? { ...s.split, done: false } : null,
                            amp: s.amp ?? 0, drops: s.drops ? s.drops.map((d) => ({ ...d, done: false })) : null,
                            jinks: s.jinks ?? null,
                            spawnAt: gs.playT, score: CFG.score[s.kind ?? 'icbm'],
                        })
                    }
                    if (opts.killCity !== undefined && gs.cities[opts.killCity]) gs.cities[opts.killCity].alive = false
                    if (opts.cityAlive !== undefined && gs.cities[opts.cityAlive]) gs.cities[opts.cityAlive].alive = true
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: 'MISSILE BATTLE',
                getState: () => [
                    `${(gs.twoP ? WAVES_DUO : WAVES)[gs.wave].name}  score ${gs.score}  phase ${gs.phase}  cities ${gs.cities.filter((c) => c.alive).length}/6`,
                    `batteries ${gs.bases.map((b) => (b.alive ? b.ammo : 'X')).join('/')}  fired ${gs.fired} [${gs.firedBy.join(',')}]  kills ${gs.kills}`,
                    `reticle ${gs.aim.x.toFixed(0)},${gs.aim.y.toFixed(0)}  in air: ${gs.enemies.map((e) => e.kind[0] + Math.round(e.x) + ',' + Math.round(e.y)).join(' ')}`,
                    `interceptors ${gs.intc.length}  blasts ${gs.blasts.length}  screen ${screenRef.current}  paused ${pausedRef.current}  end ${gs.end}`,
                ],
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const sim = structuredClone(gs)
                            sim.events = []
                            const held = new Map()
                            let t = 0
                            while (!sim.end && t < 20000) { step(sim, decide(sim, held)); t++ }
                            const cities = sim.cities.filter((c) => c.alive).length
                            const ammo = sim.bases.reduce((n, b) => n + (b.alive ? b.ammo : 0), 0)
                            return sim.end === 'win'
                                ? `WINNABLE from HERE: the autopilot replays this exact state to victory (${t} ticks ahead, ${cities} cities and ${ammo} interceptors left over)`
                                : `LOST from here: ${sim.end || 'the autopilot could not hold this board'} — cities ${cities}, ammo ${ammo}`
                        },
                    },
                    { label: '+10 EVERY BATTERY', run: () => { gs.bases.forEach((b) => { b.ammo += 10 }); return 'ammo +10 each' } },
                    { label: 'CLOUD SEED', run: () => {
                        for (let k = 0; k < 5; k++) gs.enemies.push({ id: 8000 + k, kind: 'icbm', x: 60 + k * 32, px: 60 + k * 32, y: 30 + k * 6, vx: (146 - 60 - k * 32) / 240, vy: (CFG.groundY - 30 - k * 6) / 240, ti: 2, t: 0, alive: true, split: null, amp: 0, drops: null, spawnAt: gs.playT, score: CFG.score.icbm })
                        return 'five warheads converging on one city'
                    } },
                    { label: 'SMARTEST BOMB', run: () => { gs.enemies.push({ id: 8100, kind: 'smart', x: 128, px: 128, y: 20, vx: 0, vy: 0.6, ti: 3, t: 0, alive: true, split: { y: 118, n: 3, spd: 150, done: false }, amp: 13, drops: null, jinks: 2, spawnAt: gs.playT, score: CFG.score.smart }); return 'a veteran: it weaves, dodges twice, then sheds three near the deck' } },
                    { label: 'JINK PROOF', run: () => {
                        // the scripted earn-the-kill: round one is feinted, round two is yours
                        const e = { id: 8101, kind: 'smart', x: 200, px: 200, y: 60, vx: -0.3, vy: 0.5, ti: 1, t: 0, alive: true, split: null, amp: 12, drops: null, spawnAt: gs.playT, score: CFG.score.smart }
                        gs.enemies.push(e)
                        const tau = 72
                        const tx = e.px + e.vx * tau + Math.sin((e.t + tau) * 0.07) * e.amp
                        const ty = e.y + e.vy * tau
                        gs.intc.push({ id: 8102, x: 128, y: CFG.groundY + 8, tx, ty, vx: (tx - 128) / tau, vy: (ty - (CFG.groundY + 8)) / tau, eta: tau, t: 0, bat: 1 })
                        return 'watch the yellow bomb leave the blast point — then lead its escape'
                    } },
                ],
            })
            let prevA = false, contractSeed = 0
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'missile-battle',
                buttons: ['left', 'right', 'up', 'down', 'a'],
                reset: (seed) => {
                    contractSeed = seed >>> 0
                    gs = makeGame(0)
                    evLog.length = 0; parts.length = 0
                    keys.l = keys.r = keys.u = keys.d = keys.f = keys.fTap = false
                    tap.on = false
                    prevA = false; demoAt = 0
                    entryRef.current = null; setLitRow(-1); syncEntry() // #9704: a reset run owes no initials
                    setMode('play')
                },
                tick: (pad) => {
                    if (gs.end) { gs.tick += 1; return }
                    const fire = !!pad.a && !prevA
                    prevA = !!pad.a
                    doSim({ l: !!pad.left, r: !!pad.right, u: !!pad.up, d: !!pad.down, fire })
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: gs.end !== null,
                    seed: contractSeed, wave: gs.wave, phase: gs.phase,
                    // the reticle is live state: arrows steer it, and the #1130
                    // juice audit's motion channel cannot see an aim it is not
                    // told about (a steering game read as four dead buttons).
                    aim: [Math.round(gs.aim.x), Math.round(gs.aim.y)],
                    cities: gs.cities.filter((c) => c.alive).length,
                    ammo: gs.bases.reduce((n, b) => n + (b.alive ? b.ammo : 0), 0),
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
                snapshot: () => JSON.parse(JSON.stringify(gs)),
                restore: (s) => { gs = s },
            })
        }

        // #1473: production-safe feedback state, every build. MissileBattle waves
        // come from fixed tables (waves.js) and the sim is plain deterministic data —
        // zero Math.random in the whole title: {tick,score,done,wave}.
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: gs.end != null, wave: gs.wave }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__mbTest) delete window.__mbTest; unexposeGame(); unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('blur', onBlur)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute flex items-center gap-3 text-white font-mono text-xs" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: `calc(0.75rem + var(--sal, 0px) + ${hudPad}px)`, right: `calc(0.75rem + var(--sar, 0px) + ${hudPad}px)` }}>
                    <span ref={setHud('wave')} className="border border-red-300/60 text-red-200 px-2 py-0.5 rounded bg-black/40">1/3</span>
                    <span className="text-cyan-200">CITIES <b ref={setHud('cities')}>6</b></span>
                    {/* #12004 — the arcade labeled every counter: the tube row
                        wears the scoring screen's own word (TUBES ×5) and the
                        hi-score its HI, so neither number floats unlabeled. */}
                    <span className="text-violet-200/60 whitespace-nowrap">TUBES <span ref={setHud('ammo')} className="text-violet-200/90">10 10 10</span></span>
                    <span className="ml-auto text-xl font-bold whitespace-nowrap" style={{ textShadow: '0 2px 5px #000' }}><span ref={setHud('score')}>000000</span></span>
                    <span className="text-yellow-200/70 whitespace-nowrap"><span className="text-[10px] tracking-widest text-yellow-200/50">HI </span><span ref={setHud('hiscore')}>000000</span></span>
                </div>
                <div ref={setHud('toast')} className="absolute inset-x-0 top-1/3 text-center text-amber-100 font-mono font-bold text-xl transition-opacity duration-500" style={{ opacity: 0, textShadow: '0 0 12px #f60' }} />
                {/* #2510 item 3: the machine signs its shift — a small tag by
                    the score column while the autopilot holds the sky. Absolute
                    so it never pushes the narrow-phone HUD into wrapping. */}
                <span ref={setHud('auto')} className="absolute text-[10px] font-bold tracking-widest border border-current rounded px-1 py-0.5 bg-black/40 transition-opacity duration-200" style={{ top: 'calc(6.6rem + var(--sat, 0px))', left: '50%', transform: 'translateX(-50%)', opacity: 0 }} />
                {/* #2510 item 1: the arcade flipped a named PLAYER card between
                    turns — the seat card ceremonies the hand-off on the banner:
                    the seat's colour, its word, its cities still lit. */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <div ref={setHud('card')} className="bg-black/60 border border-white/25 rounded-lg px-8 py-5 text-center font-mono transition-opacity duration-200" style={{ opacity: 0 }} />
                </div>
                {/* #9494 bullet 2: the arcade paused between waves on a scoring
                    screen — each surviving city and base counted, so the player
                    saw what the bonus was made of. The breather IS the screen;
                    the old bare-total toast is gone. */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <div data-hud="bonus" ref={setHud('bonus')} className="bg-black/70 border border-amber-200/25 rounded-lg px-6 py-4 text-center font-mono transition-opacity duration-200" style={{ opacity: 0 }} />
                </div>
            </div>

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-0 bg-black/55 pointer-events-none" />
                    <div className="absolute inset-x-0 top-4 text-center pointer-events-none">
                        <h1 className="text-4xl font-black" style={{ color: '#ff7d5d', textShadow: '3px 0 0 #39d2ff, -3px 0 0 #ff3d6e, 0 10px 24px #000' }}>MISSILE BATTLE</h1>
                        <p className="text-white font-mono font-bold mt-3 animate-pulse">{PRESS}</p>
                        <span className="block text-white/70 font-mono text-xs mt-2 tracking-widest">
                            MODE <span style={{ color: mode === 'solo' ? '#8fd8ff' : mode === 'coop' ? '#c9b8ff' : '#ffcf8f' }}>
                                {mode === 'solo' ? 'SOLO' : mode === 'coop' ? 'YOU + CPU SEAT' : '2 HUMAN · ALTERNATING'}
                            </span> <span className="text-white/40">· M TO CHANGE</span>
                        </span>
                        <span className="block mt-2 text-xs text-white/50 tracking-widest">{WATCH_ATTRACT_HINT}</span>
                        <AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6">
                    <h2 className={`text-4xl font-black mb-1 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'DEFENSE HELD' : 'THE MAP WENT DARK'}</h2>
                    <p className="text-lg mb-4">{end.score} pts{end.win ? (end.twoP ? ' — all six waves broken' : ' — all three barrages broken') : ''}</p>
                    {end.twoP && (
                        <p className="mb-3 font-bold tracking-widest" style={{ color: end.winner === 1 ? '#8fd8ff' : '#ffcf8f' }}>
                            1P {end.pscore[0]} · 2P {end.pscore[1]} — PLAYER {end.winner} TOPS THE BOARD
                        </p>
                    )}
                    <div className="bg-black/50 border border-amber-400/40 rounded-lg p-4 w-80 max-w-full text-sm">
                        <div className="text-amber-300 font-bold mb-1 tracking-widest">HALL OF FAME</div>
                        {board().map((r, i) => (
                            <div key={i} data-newrow={i === litRow ? '1' : undefined} className={`flex justify-between gap-2${i === litRow ? ' text-amber-300 font-bold' : ''}`}><span>{i + 1}.</span><span className="tracking-widest">{r.initials || '···'}</span><span>{r.date}</span><span>{r.score}</span></div>
                        ))}
                    </div>
                    {/* #9704 — the cabinet's ritual: a qualifying score waits on its
                        three letters; the filed row lights up once the third confirms. */}
                    {entry && !entry.done ? (
                        <div className="mt-4 flex flex-col items-center gap-1.5">
                            <p className="text-amber-300 font-bold tracking-widest text-sm">ENTER INITIALS</p>
                            <div className="flex gap-2.5">
                                {entry.letters.map((ch, i) => (
                                    <span key={i} className={`w-11 h-12 flex items-center justify-center text-2xl font-black border-2 rounded ${i === entry.slot ? 'border-amber-300 bg-amber-400/15 text-amber-200 animate-pulse' : 'border-amber-400/30 text-amber-100/70'}`}>{ch}</span>
                                ))}
                            </div>
                            <p className="text-[10px] text-white/55 tracking-widest">▲▼ CYCLE · SPACE CONFIRM</p>
                        </div>
                    ) : (
                        <p className="mt-5 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                    )}
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'MISSILE BATTLE')} onResume={handleResume} />}
            {/* #1637 WATCH — the solver intercepts the storm; any input takes over.
                top rides the style prop: the component's default top is an INLINE
                style, which beats any top-* class (#8132 — the old
                top-[10.75rem] class never applied, so the toast sat on the docked
                WATCH pill, its wrapped second line clipped). */}
            {play && watching && (
                <WatchToast className="absolute z-50" style={{ top: 'calc(10.75rem + var(--sat, 0px))' }} />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(7.4rem + var(--sat, 0px))', right: `calc(0.75rem + var(--sar, 0px) + ${hudPad}px)` }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #9704: the pad rides visible through the initials ritual — on a
                phone the stick IS the arrows and the A button IS Space. */}
            <VirtualControls visible={(play && !paused) || !!(entry && !entry.done)} />
        </div>
    )
}

export default MissileBattleGame
