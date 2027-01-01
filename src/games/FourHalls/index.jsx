// FOUR HALLS — first-person raycaster over the shared Gauntlet engine,
// side map + hero panel, narrator text, hero select, attract demo that replays
// the autopilot's OWN proven run tick-for-tick (the same run gauntletcheck
// grades), all art and audio synthesized at runtime.
//
// Layout: 1. setup + sprites 2. raycast render 3. panels/HUD 4. loop
// 5. input 6. DEV hook + DebugKit 7. React.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery, exposeGame, unexposeGame, contractHoldsLoop } from '../../utils/gameContract'
import { LEVELS, W, H, HEROES, HERO_ORDER, MONSTERS } from '../Gauntlet/levels.js'
import { makeGame, step, stateHash, CFG, doorAt } from '../Gauntlet/sim.js'
import { heroAt } from '../Gauntlet/select.js' // #11506: the card rects a finger hits are the rects drawn (#403's law)
import { plan, decide } from '../Gauntlet/planner.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import WatchButton, { WatchToast } from '../../components/WatchButton'
import { buildSprites, MATERIALS } from '../Gauntlet/art.js'
import { buzz, narratorKind, STAIRS_FANFARE } from '../Gauntlet/sound.js'
import { attractFrame, DIM } from './attract.js'

const VW = 224, VH = 200, PW = 96, HT = 40
const CW = VW + PW, CH = VH + HT
// #6695 gap 4: projected height (px) under which a sprite draws from its
// pre-averaged far LOD instead of nearest-neighbour column slices.
const FAR_FLOOR = 14
const FOV = 0.58
const SIM_MS = 1000 / 60
let proven = null
const provenRun = () => { if (!proven) proven = plan(2, { maxTicks: 12000, levelCount: 4 }); return proven }

// floor stone tones per material (base + two honest shades), memoized — the
// flagstone pass in castView cycles them per cell from a seeded hash, never
// random, so the stones never shimmer between frames
const FLOOR_TONES = new Map()
const mixHex = (a, b, t) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
    const c = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t)
    return `rgb(${c(16)},${c(8)},${c(0)})`
}
const floorTones = (mat) => {
    let t = FLOOR_TONES.get(mat)
    if (!t) {
        // floor sits in shadow: same hue as the walls, ~half the luminance, so
        // the masonry pops and the depth cue reads. #7702: five tones spread
        // across base→dark (0.22–0.78) instead of three squeezed into the
        // middle — at 224x200 the old 0.34–0.66 band read as one flat colour.
        // Entry 5: the joint (mortar pushed darker so it still cuts against
        // the wider stone spread).
        // #9785: entries 6+ are the grain — a pit/glint pair per slab tone
        // (pit = the slab pushed toward black, glint = the slab pulled toward
        // white). The old single dark+light pair read as flat paint once the
        // 224-wide view was letterboxed up: a speckle only survives the
        // upscale if it is the stone's OWN shade pushed far enough to cut.
        // #12044: the base→dark band itself is narrow — for the fire reds
        // every stop landed in luminance 45–60 — so at 1x the bottom of the
        // frame read as one dark void: the near stones had joints and grain
        // but no stone read. Value-spread pass under the same law: the
        // rarest bucket (v<1, 10% of stones) lifts toward the wall LITE — a
        // torch-kissed flagstone, the ceiling glints' own grammar — the middle
        // three spread wider across base→dark (0.08–0.58), and the deepest
        // slab sinks toward the mortar (0.3) so the joint still cuts against
        // it. The weighted mean stays under the wall base: the floor keeps
        // its shadow, the stones keep their separation. Hue never leaves the
        // material; the hash, the bucket thresholds and the grain pairs
        // (entries 6+) are untouched and follow the table.
        t = [mixHex(mat.base, mat.lite, 0.22), mixHex(mat.base, mat.dark, 0.08), mixHex(mat.base, mat.dark, 0.34),
            mixHex(mat.base, mat.dark, 0.58), mixHex(mat.dark, mat.mortar, 0.3),
            mixHex(mat.mortar, '#000000', 0.3)]
        for (let k = 0; k < 5; k++) {
            t.push(mixHex(t[k], '#000000', 0.62))  // pit: slab k, near-black
            t.push(mixHex(t[k], '#ffffff', 0.42))  // glint: slab k, chalked
        }
        FLOOR_TONES.set(mat, t)
    }
    return t
}

// ceiling slab tones (#6693 gap 1): the floor's mirror image, but unlit —
// mixed from the walls' dark shade toward near-black (mixing base→dark can't
// go darker than dark, and the vault must read as unlit stone, not a
// reflection of the flagstones). 4th entry: the grout, darkened like the
// floor's mortar is darker than every floor tone.
// #7698 art pass: the blade pre-baked as a pixel sprite. drawWeapon rotates
// it, and a rotated fillRect anti-aliases into a smooth gradient edge once
// the 224-wide view is upscaled — the one element in the frame outside the
// house pixel language (#7548). Drawing this sprite with nearest-neighbour
// sampling keeps the swing and returns chunky pixel steps. Same palette as
// the old rects, banded: dark edge, steel, highlight column.
let swordCv = null
const getSwordSprite = () => {
    if (swordCv) return swordCv
    const cv = document.createElement('canvas')
    cv.width = 20
    cv.height = 74
    const c = cv.getContext('2d')
    const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h) }
    R(7, 0, 6, 44, '#8d99b5')   // blade steel
    R(7, 0, 1, 44, '#5a6480')   // left dark edge
    R(12, 0, 1, 44, '#5a6480')  // right dark edge
    R(8, 0, 2, 42, '#e8eef8')   // highlight column
    R(2, 40, 16, 5, '#b8892b')  // guard
    R(8, 45, 4, 14, '#6b4a22')  // grip
    R(6, 55, 8, 18, '#6b4a22')  // forearm
    R(6, 61, 8, 3, '#4a3115')   // forearm band
    R(5, 46, 10, 10, '#8d99b5') // gauntleted fist
    R(5, 46, 10, 2, '#e8eef8')  // fist top light
    R(5, 54, 10, 2, '#5a6480')  // fist bottom shade
    R(12, 49, 3, 6, '#6e7a96')  // thumb
    swordCv = cv
    return cv
}

const CEIL_TONES = new Map()
const ceilingTones = (mat) => {
    let t = CEIL_TONES.get(mat)
    if (!t) {
        // #7702: same wider spread as the floor (five slabs across 0.1–0.74
        // toward near-black); entry 5 is the grout, darkened like the floor's
        // mortar is darker than every floor tone.
        // #9785: entries 6+ mirror the floor's grain — a pit/glint pair per
        // slab. The glint mixes toward the wall LITE (not white) and stays a
        // speck, so the vault still reads unlit while the stone surface stops
        // reading as flat paint at play scale.
        t = [mixHex(mat.dark, '#07070d', 0.1), mixHex(mat.dark, '#07070d', 0.26), mixHex(mat.dark, '#07070d', 0.42),
            mixHex(mat.dark, '#07070d', 0.58), mixHex(mat.dark, '#07070d', 0.74),
            mixHex(mat.mortar, '#000000', 0.62)]
        for (let k = 0; k < 5; k++) {
            t.push(mixHex(t[k], '#000000', 0.55))  // pit: slab k, near-black
            t.push(mixHex(t[k], mat.lite, 0.55))   // glint: slab k, torch-kissed
        }
        CEIL_TONES.set(mat, t)
    }
    return t
}

// #9785: the flagstone passes carry per-slab grain shades — five pit/glint
// pairs memoized alongside the slab tones (see floorTones/ceilingTones), so a
// speckle is always the SAME stone darkened or lit, never a foreign colour
// fighting the slab it sits on.

// #9785: the gold pickup as a shaded coin-pile silhouette, baked locally —
// the shared Gauntlet gold is a flat 8x6 blob that smears into one yellow
// mass once it decimates at corridor distance. This one is wider, stepped
// like a spilled hoard, and banded light-on-top / dark-at-the-base so the
// mass reads GOLD three tiles out: bright upper coins, one glint, a dark
// shadowed base row that grounds the pile. Era palette, code-drawn, one
// frame; the shared art.js is untouched (Gauntlet keeps its own gold).
const COIN_PILE = {
    pal: { y: '#ffd23f', o: '#c99a1e', k: '#6b4d00', w: '#fff3c4' },
    rows: [
        '    yy     ',
        '   ywy     ',
        '  yyyoy    ',
        ' yyooyoy   ',
        ' yyyyooyy  ',
        'yoyyooyoyy ',
        'kkoyyoyokk ',
        ' kkkkkkkk  ',
        '  kkkkkk   ',
    ],
}
// #12045: the house rim language (#10317, Gauntlet/art.js punch()) applied to
// the shell's own bake: a filled pixel touching transparent background is
// shaded one step darker (RIM_K halving, same constant), so the locally
// baked pile carries an outline against the hall the way every overhead
// sprite has. art.js keeps its private copy (singleton, #9785 law) — this is
// the same idea, not a shared export.
const RIM_K = 0.5
const rimHex = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return `rgb(${Math.round(((n >> 16) & 255) * RIM_K)},${Math.round(((n >> 8) & 255) * RIM_K)},${Math.round((n & 255) * RIM_K)})`
}
const bakeSprite = (def, white = false) => {
    const h = def.rows.length, w = def.rows[0].length
    const cv = document.createElement('canvas')
    cv.width = w; cv.height = h
    const c = cv.getContext('2d')
    const at = (yy, xx) => (def.rows[yy] ? def.rows[yy][xx] : undefined) ?? ' '
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const ch = def.rows[y][x]
            if (ch === ' ') continue
            const col = white ? '#ffffff' : def.pal[ch]
            // white mode stays pure white (flash frames); the rim is for the
            // palette bake the corridor actually sees
            const edge = !white && (at(y, x - 1) === ' ' || at(y, x + 1) === ' ' || at(y - 1, x) === ' ' || at(y + 1, x) === ' ')
            c.fillStyle = edge ? rimHex(col) : col
            c.fillRect(x, y, 1, 1)
        }
    }
    return cv
}
let coinFrames = null
const COIN_FRAMES = () => coinFrames || (coinFrames = [bakeSprite(COIN_PILE)])

const FourHallsGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: the proven maze brain walks the hero
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const board = () => { try { return JSON.parse(localStorage.getItem('fourhalls.board') || '[]') } catch { return [] } }

    useEffect(() => {
        // #11506: surface detection (Gauntlet/CometDrift's coarse-pointer pattern) —
        // the select sheet answers taps on touch surfaces and keeps its keyboard
        // prose where keys exist.
        const touchUi = !!(window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0)
        const wrap = stageRef.current
        if (!wrap) return undefined
        const SP = buildSprites()
        // #11595: treasure keeps the gold — monsters don't. The shared art
        // gives grunt/demon/sorcerer/lobber a #ffd23f accent, and down the
        // corridor that decimates into "small gold pile": the QA pass walked
        // into a grunt it thought was loot (+500, not +50). These four are
        // re-baked LOCALLY with the HUD's ice blue (#8fb0ff) in place of
        // every gold pixel and its rimmed edge — warm body + cool trim reads
        // CREATURE at any distance, gold reads treasure, the two never share
        // a hue. The copies are shell-local because SP is the shared art.js
        // singleton (the #9785 law): the overhead GAUNTLET build keeps its
        // own gold-accented art, SPRITE_DATA is untouched.
        const COOL_MON = {}
        for (const name of ['grunt', 'demon', 'sorcerer', 'lobber']) {
            COOL_MON[name] = SP[name].map((f) => {
                const c = document.createElement('canvas')
                c.width = f.width; c.height = f.height
                const g = c.getContext('2d')
                g.drawImage(f, 0, 0)
                const d = g.getImageData(0, 0, c.width, c.height)
                for (let i = 0; i < d.data.length; i += 4) {
                    if (!d.data[i + 3]) continue
                    const r = d.data[i], gg = d.data[i + 1], b = d.data[i + 2]
                    if (r > 190 && gg > 150 && b < 110) { d.data[i] = 143; d.data[i + 1] = 176; d.data[i + 2] = 255 }
                    else if (r > 100 && r < 160 && gg > 80 && gg < 130 && b < 60 && r - gg > 15) { d.data[i] = 72; d.data[i + 1] = 88; d.data[i + 2] = 128 }
                }
                g.putImageData(d, 0, 0)
                return c
            })
        }
        // #11595: the red hit flash on the attacker — the QA pass could not
        // tell WHAT was hurting them, only that health was moving. When a
        // monster lands a hit its sprite burns red for a few frames: a wash
        // toward blood red that keeps every pixel's shading, so the culprit
        // is named in the view as well as by the narrator.
        const hurtCache = {}
        const hurtImg = (name, idx) => {
            let set = hurtCache[name]
            if (!set) {
                set = hurtCache[name] = (COOL_MON[name] || SP[name]).map((f) => {
                    const c = document.createElement('canvas')
                    c.width = f.width; c.height = f.height
                    const g = c.getContext('2d')
                    g.drawImage(f, 0, 0)
                    const d = g.getImageData(0, 0, c.width, c.height)
                    for (let i = 0; i < d.data.length; i += 4) {
                        if (!d.data[i + 3]) continue
                        d.data[i] = d.data[i] + (255 - d.data[i]) * 0.6
                        d.data[i + 1] = d.data[i + 1] * 0.4
                        d.data[i + 2] = d.data[i + 2] * 0.4
                    }
                    g.putImageData(d, 0, 0)
                    return c
                })
            }
            return set[idx % set.length]
        }
        // #11595: the damage callout's nouns — every source the sim can hit
        // the hero with (melee kinds, the sorcerer's fire / lobber's rock,
        // the floor traps, and Death himself).
        const HURT_NAME = { grunt: 'GRUNT', ghost: 'GHOST', demon: 'DEMON', sorcerer: 'SORCERER', lobber: 'LOBBER', fire: 'FIRE', rock: 'ROCK', trap: 'TRAP', death: 'DEATH' }
        const canvas = document.createElement('canvas')
        canvas.dataset.fourHallsStage = '1'
        canvas.width = CW; canvas.height = CH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeGame(0, 'warrior', { levelCount: 4 })
        const zbuf = new Float32Array(VW)
        let raf = 0, last = 0, acc = 0
        let demoAt = 0, toast = 0, toastMsg = '', shake = 0, flash = 0, selectHero = 0
        // #11595: kills drives the first-maze control strip (gone after the
        // first kill); hurtKind/hurtT burn the attacker's sprite red; the
        // drain callout is throttled because Death's touch lands every 8 ticks.
        let kills = 0, hurtKind = null, hurtT = 0, drainSayT = -999
        const keys = { l: false, r: false, u: false, d: false, swordEdge: false, arrowEdge: false }
        const evLog = []
        const parts = []

        const say = (m, kind) => {
            toastMsg = m; toast = 150
            const sig = buzz(kind || narratorKind(m))
            sig.notes.forEach((f, i) => audioController.playTone(f, 0.08, sig.wave, 0.05, i * 0.07))
        }
        const burst = (px, py, n, col) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4
                parts.push({ x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, col })
            }
        }

        const handleEvents = (evts) => {
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 240) evLog.splice(0, evLog.length - 240)
            for (const e of evts) {
                if (e.type === 'say') say(e.text)
                else if (e.type === 'sword') { audioController.playSweep(e.hit ? 180 : 320, e.hit ? 90 : 180, 0.07, 'sawtooth', 0.05) }
                else if (e.type === 'shoot') audioController.playSweep(880, 1500, 0.06, 'square', 0.04)
                else if (e.type === 'monsterHit') { audioController.playNoise(0.04, 0.05); burst(VW / 2, VH * 0.55, 4, '#ffd23f') }
                else if (e.type === 'kill') { kills++; audioController.playSweep(520, 120, 0.18, 'square', 0.07); burst(VW / 2, VH * 0.5, 8, e.potion ? '#8fb0ff' : '#ff8a5d') }
                else if (e.type === 'hit') {
                    audioController.playNoise(0.09, 0.09); audioController.playTone(120, 0.1, 'square', 0.08); shake = 5; flash = 8
                    // #11595: name the attacker — on its sprite (red wash) and
                    // on the narrator band. The old build shook the screen and
                    // said nothing: "deaths come silently, one after another."
                    if (COOL_MON[e.kind] || SP[e.kind]) { hurtKind = e.kind; hurtT = 14 }
                    if (e.target === 'hero') say(`${HURT_NAME[e.kind] || 'SOMETHING'} HITS ${gs.hero.who}`)
                }
                else if (e.type === 'cast') audioController.playSweep(240, 480, 0.14, 'sawtooth', 0.05)
                else if (e.type === 'drain') {
                    audioController.playTone(70 + (gs.tick % 3) * 10, 0.05, 'triangle', 0.05); flash = 3
                    // #11595: Death's touch is the silent killer — keep his
                    // sprite burning red and call him out (throttled: the
                    // drain lands every deathDrainEvery ticks while he is close).
                    hurtKind = 'death'; hurtT = 14
                    if (gs.tick - drainSayT > 90) { drainSayT = gs.tick; say(`DEATH DRAINS ${gs.hero.who}`) }
                }
                else if (e.type === 'pickup') {
                    if (e.t === 'food') { audioController.playSweep(330, 660, 0.18, 'square', 0.07) }
                    else if (e.t === 'key') { audioController.playTone(1320, 0.08, 'square', 0.06); audioController.playTone(1760, 0.1, 'square', 0.05) }
                    else if (e.t === 'potion') { audioController.playSweep(440, 1760, 0.35, 'square', 0.08); flash = 10 }
                    else if (e.t === 'gold') audioController.playTone(990 + (e.v || 0), 0.06, 'square', 0.05)
                }
                else if (e.type === 'keyUsed') audioController.playSweep(660, 990, 0.12, 'triangle', 0.06)
                else if (e.type === 'doorOpen') audioController.playSweep(160, 90, 0.12, 'sawtooth', 0.05)
                else if (e.type === 'slam') { audioController.playTone(70, 0.16, 'square', 0.1); shake = 6 }
                else if (e.type === 'genHit') audioController.playTone(200, 0.05, 'square', 0.05)
                else if (e.type === 'genKill') { kills++; audioController.playNoise(0.25, 0.1); audioController.playSweep(300, 80, 0.3, 'sawtooth', 0.08); shake = 8 }
                else if (e.type === 'spawn') audioController.playSweep(80, 220, 0.14, 'triangle', 0.04)
                else if (e.type === 'deathSpawn') { audioController.playSweep(220, 55, 0.8, 'sawtooth', 0.09); say('DEATH WALKS THE MAZE!') }
                else if (e.type === 'death') { audioController.playDeath(); shake = 9; flash = 14 }
                else if (e.type === 'levelClear') { STAIRS_FANFARE.forEach((f, i) => audioController.playTone(f, 0.13, 'square', 0.08, i * 0.11)); say(LEVELS[e.level].name.replace(/^LEVEL \d+ · /, '') + ' CLEARED') }
                else if (e.type === 'level') audioController.playSweep(220, 440, 0.3, 'triangle', 0.07)
                else if (e.type === '1up') audioController.playSweep(440, 1760, 0.5, 'square', 0.08)
                else if (e.type === 'respawn') audioController.playSweep(110, 330, 0.3, 'triangle', 0.06)
                else if (e.type === 'win') { audioController.playSweep(220, 1760, 0.9, 'square', 0.1); shake = 10 }
            }
        }

        const finish = (win) => {
            const sc = gs.score
            if (win) localStorage.setItem('fourhalls.board', JSON.stringify([...board(), { score: sc, date: new Date().toISOString().slice(2, 10) }].sort((a, b) => b.score - a.score).slice(0, 8)))
            overAtRef.current = performance.now()
            setMode('over')
        }

        const doSim = (inp) => {
            step(gs, inp)
            handleEvents(gs.events.splice(0))
            if (gs.end) finish(gs.end === 'win')
        }

        const tickDemo = () => {
            const run = provenRun()
            if (demoAt >= run.script.length) { gs = makeGame(2, 'warrior', { levelCount: 4 }); demoAt = 0; return }
            doSim(run.script[demoAt++])
            if (gs.end) { gs = makeGame(2, 'warrior', { levelCount: 4 }); demoAt = 0 }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract' || sc === 'select') { tickDemo(); return }
            if (sc !== 'play') return
            // #1637 WATCH: the same BFS brain gauntletcheck grades (keys < locks
            // → key, else stairs, swing what stands ahead) walks the live halls.
            const inp = watchingRef.current ? decide(gs) : { left: keys.l, right: keys.r, fwd: keys.u, back: keys.d, sword: keys.swordEdge, arrow: keys.arrowEdge }
            doSim(inp)
            keys.swordEdge = false
            keys.arrowEdge = false
        }

        // ---------------------------------------------------------------- render ----
        const text = (s, x, y, size, col, glow, align = 'center') => {
            ctx.font = `bold ${size}px monospace`
            ctx.textAlign = align
            if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
            ctx.fillStyle = col
            ctx.fillText(s, x, y)
            ctx.shadowBlur = 0
        }

        const cell = (x, y) => {
            const c = Math.floor(x), r = Math.floor(y)
            if (c < 0 || r < 0 || c >= W || r >= H) return '#'
            return gs.levelData.grid[r][c]
        }

        const castView = () => {
            const h = gs.hero
            const mat = MATERIALS[gs.levelData.material]
            const sky = ctx.createLinearGradient(0, 0, 0, VH)
            sky.addColorStop(0, '#0a0a14')
            sky.addColorStop(1, mat.dark)
            ctx.fillStyle = sky
            ctx.fillRect(0, 0, VW, VH)
            const gnd = ctx.createLinearGradient(0, VH * 0.5, 0, VH)
            gnd.addColorStop(0, '#17151f')
            gnd.addColorStop(1, '#26222e')
            ctx.fillStyle = gnd
            ctx.fillRect(0, VH / 2, VW, VH / 2)

            // flagstone floor: world-grid quads projected with the same camera
            // math as the walls (so the stone meets the wall-base line exactly),
            // per-cell seeded tone, mortar joints, same distance fog as walls
            const fdx = Math.cos(h.a), fdy = Math.sin(h.a)
            const fpx = -fdy * FOV, fpy = fdx * FOV
            const finv = 1 / (fpx * fdy - fdx * fpy)
            const hcx = Math.floor(h.x), hcy = Math.floor(h.y)
            const tones = floorTones(mat)
            const cp = new Float64Array(8)  // camera-space corners
            const sp = new Float64Array(12) // projected polygon (<= 6 pts after clip)
            ctx.lineJoin = 'round'
            for (let j = hcy - 10; j <= hcy + 10; j++) {
                for (let i = hcx - 10; i <= hcx + 10; i++) {
                    if (cell(i + 0.5, j + 0.5) === '#') continue
                    let tMin = 1e9
                    for (let k = 0; k < 4; k++) {
                        const dx = (k === 1 || k === 2 ? i + 1 : i) - h.x
                        const dy = (k === 2 || k === 3 ? j + 1 : j) - h.y
                        cp[k * 2] = finv * (fdy * dx - fdx * dy)
                        cp[k * 2 + 1] = finv * (-fpy * dx + fpx * dy)
                        if (cp[k * 2 + 1] < tMin) tMin = cp[k * 2 + 1]
                    }
                    if (tMin > 12) continue // past the fog floor; the gradient carries it
                    // near-plane clip (ty >= 0.25) so the cell under the hero
                    // doesn't smear across the bottom of the screen
                    let n = 0
                    for (let k = 0; k < 4; k++) {
                        const cx = cp[k * 2], cy = cp[k * 2 + 1]
                        const k2 = (k + 1) & 3
                        const nx = cp[k2 * 2], ny = cp[k2 * 2 + 1]
                        const cin = cy >= 0.25, nin = ny >= 0.25
                        if (cin) { sp[n * 2] = cx; sp[n * 2 + 1] = cy; n++ }
                        if (cin !== nin) {
                            const t = (0.25 - cy) / (ny - cy)
                            sp[n * 2] = cx + (nx - cx) * t; sp[n * 2 + 1] = 0.25; n++
                        }
                    }
                    if (n < 3) continue
                    // project to screen + cull; keep the mean depth for fog/grout
                    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9, tSum = 0
                    for (let k = 0; k < n; k++) {
                        const tx = sp[k * 2], ty = sp[k * 2 + 1]
                        tSum += ty
                        const sx = (VW / 2) * (1 + tx / ty)
                        const sy = VH / 2 + VH / (2 * ty)
                        sp[k * 2] = sx; sp[k * 2 + 1] = sy
                        if (sx < bx0) bx0 = sx
                        if (sx > bx1) bx1 = sx
                        if (sy < by0) by0 = sy
                        if (sy > by1) by1 = sy
                    }
                    if (bx1 < 0 || bx0 > VW || by0 > VH) continue
                    const tAvg = tSum / n
                    const fog = Math.max(0.12, 1 - tAvg / 11)
                    let hh = Math.imul(i, 92837111) ^ Math.imul(j, 689287499)
                    hh = Math.imul(hh ^ (hh >>> 13), 1274126177)
                    hh ^= hh >>> 16
                    const v = (hh >>> 0) % 10
                    const sIdx = v < 1 ? 0 : v < 4 ? 1 : v < 7 ? 2 : v < 9 ? 3 : 4
                    ctx.beginPath()
                    ctx.moveTo(sp[0], sp[1])
                    for (let k = 1; k < n; k++) ctx.lineTo(sp[k * 2], sp[k * 2 + 1])
                    ctx.closePath()
                    ctx.globalAlpha = fog
                    ctx.fillStyle = tones[sIdx]
                    ctx.fill()
                    ctx.strokeStyle = tones[5]
                    ctx.lineWidth = Math.max(1, Math.min(2.5, VH / (30 * tAvg)))
                    ctx.stroke()
                    // #9785: seeded grain that survives the upscale — two pits
                    // and two glints per stone, drawn in the slab's OWN shade
                    // family (tones[6+2k] pit / tones[7+2k] glint) and pushed
                    // far enough from it to cut, 2px on near stones where the
                    // mark still reads after the letterbox scale. Projected
                    // from cell-local coords so they stay put between frames
                    // (hash salts, no Math.random).
                    if (bx1 - bx0 > 10 && by1 - by0 > 7) {
                        const mark = bx1 - bx0 > 22 && by1 - by0 > 14 ? 2 : 1
                        for (let g = 0; g < 4; g++) {
                            const ux = 0.12 + 0.76 * (((hh >>> (3 + g * 7)) & 255) / 255)
                            const uy = 0.12 + 0.76 * (((hh >>> (11 + g * 5)) & 255) / 255)
                            const gdx = i + ux - h.x, gdy = j + uy - h.y
                            const gtx = finv * (fdy * gdx - fdx * gdy)
                            const gty = finv * (-fpy * gdx + fpx * gdy)
                            if (gty < 0.3) continue
                            const pit = g % 2 === 0
                            ctx.fillStyle = pit ? tones[6 + sIdx * 2] : tones[7 + sIdx * 2]
                            ctx.globalAlpha = pit ? fog : fog * 0.85
                            ctx.fillRect((VW / 2) * (1 + gtx / gty), VH / 2 + VH / (2 * gty), mark, mark)
                        }
                    }
                }
            }
            ctx.globalAlpha = 1
            ctx.lineJoin = 'miter'

            // stone-slab ceiling (#6693 gap 1): the flagstone projection mirrored
            // upward with the same camera basis, so slabs meet the wall-top line
            // exactly as the floor meets the wall-base line. '#' cells are skipped
            // like the floor (their slabs project inside the wall column's span);
            // a different hash salt + darker tones keep it from reading as the
            // floor's reflection.
            ctx.lineJoin = 'round'
            const ctones = ceilingTones(mat)
            for (let j = hcy - 10; j <= hcy + 10; j++) {
                for (let i = hcx - 10; i <= hcx + 10; i++) {
                    if (cell(i + 0.5, j + 0.5) === '#') continue
                    let tMin = 1e9
                    for (let k = 0; k < 4; k++) {
                        const dx = (k === 1 || k === 2 ? i + 1 : i) - h.x
                        const dy = (k === 2 || k === 3 ? j + 1 : j) - h.y
                        cp[k * 2] = finv * (fdy * dx - fdx * dy)
                        cp[k * 2 + 1] = finv * (-fpy * dx + fpx * dy)
                        if (cp[k * 2 + 1] < tMin) tMin = cp[k * 2 + 1]
                    }
                    if (tMin > 12) continue // past the fog floor; the gradient carries it
                    // near-plane clip (ty >= 0.25) so the cell over the hero
                    // doesn't smear across the top of the screen
                    let n = 0
                    for (let k = 0; k < 4; k++) {
                        const cx = cp[k * 2], cy = cp[k * 2 + 1]
                        const k2 = (k + 1) & 3
                        const nx = cp[k2 * 2], ny = cp[k2 * 2 + 1]
                        const cin = cy >= 0.25, nin = ny >= 0.25
                        if (cin) { sp[n * 2] = cx; sp[n * 2 + 1] = cy; n++ }
                        if (cin !== nin) {
                            const t = (0.25 - cy) / (ny - cy)
                            sp[n * 2] = cx + (nx - cx) * t; sp[n * 2 + 1] = 0.25; n++
                        }
                    }
                    if (n < 3) continue
                    // project mirrored above the horizon + cull; mean depth for fog
                    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9, tSum = 0
                    for (let k = 0; k < n; k++) {
                        const tx = sp[k * 2], ty = sp[k * 2 + 1]
                        tSum += ty
                        const sx = (VW / 2) * (1 + tx / ty)
                        const sy = VH / 2 - VH / (2 * ty)
                        sp[k * 2] = sx; sp[k * 2 + 1] = sy
                        if (sx < bx0) bx0 = sx
                        if (sx > bx1) bx1 = sx
                        if (sy < by0) by0 = sy
                        if (sy > by1) by1 = sy
                    }
                    if (bx1 < 0 || bx0 > VW || by1 < 0) continue
                    const tAvg = tSum / n
                    const fog = Math.max(0.12, 1 - tAvg / 11)
                    let hh = Math.imul(i, 19349663) ^ Math.imul(j, 83492791)
                    hh = Math.imul(hh ^ (hh >>> 13), 1274126177)
                    hh ^= hh >>> 16
                    const v = (hh >>> 0) % 10
                    const sIdx = v < 1 ? 0 : v < 4 ? 1 : v < 7 ? 2 : v < 9 ? 3 : 4
                    ctx.beginPath()
                    ctx.moveTo(sp[0], sp[1])
                    for (let k = 1; k < n; k++) ctx.lineTo(sp[k * 2], sp[k * 2 + 1])
                    ctx.closePath()
                    ctx.globalAlpha = fog
                    ctx.fillStyle = ctones[sIdx]
                    ctx.fill()
                    ctx.strokeStyle = ctones[5]
                    ctx.lineWidth = Math.max(1, Math.min(2.5, VH / (30 * tAvg)))
                    ctx.stroke()
                    // #9785: the floor's grain mirrored — two pits and two
                    // glints per slab in the slab's own shade family (ceiling
                    // glints mix toward the wall lite, not white, so the vault
                    // still reads unlit), 2px on near slabs. Same salts
                    // discipline, no Math.random.
                    if (bx1 - bx0 > 10 && by1 - by0 > 7) {
                        const mark = bx1 - bx0 > 22 && by1 - by0 > 14 ? 2 : 1
                        for (let g = 0; g < 4; g++) {
                            const ux = 0.12 + 0.76 * (((hh >>> (3 + g * 7)) & 255) / 255)
                            const uy = 0.12 + 0.76 * (((hh >>> (11 + g * 5)) & 255) / 255)
                            const gdx = i + ux - h.x, gdy = j + uy - h.y
                            const gtx = finv * (fdy * gdx - fdx * gdy)
                            const gty = finv * (-fpy * gdx + fpx * gdy)
                            if (gty < 0.3) continue
                            const pit = g % 2 === 0
                            ctx.fillStyle = pit ? ctones[6 + sIdx * 2] : ctones[7 + sIdx * 2]
                            ctx.globalAlpha = pit ? fog : fog * 0.85
                            ctx.fillRect((VW / 2) * (1 + gtx / gty), VH / 2 - VH / (2 * gty), mark, mark)
                        }
                    }
                }
            }
            ctx.globalAlpha = 1
            ctx.lineJoin = 'miter'

            const dirX = Math.cos(h.a), dirY = Math.sin(h.a)
            const planeX = -dirY * FOV, planeY = dirX * FOV
            // #12236: per-column door portals — the open/broken door cell a ray
            // marched through, with the entry distance at its near face. Filled
            // by the DDA below, read by the jamb pass after the loop.
            const portals = new Array(VW).fill(null)
            for (let x = 0; x < VW; x++) {
                const cam = 2 * x / VW - 1
                const rdx = dirX + planeX * cam, rdy = dirY + planeY * cam
                let mapX = Math.floor(h.x), mapY = Math.floor(h.y)
                const ddx = Math.abs(1 / (rdx || 1e-9)), ddy = Math.abs(1 / (rdy || 1e-9))
                let stepX, stepY, sdX, sdY
                if (rdx < 0) { stepX = -1; sdX = (h.x - mapX) * ddx } else { stepX = 1; sdX = (mapX + 1 - h.x) * ddx }
                if (rdy < 0) { stepY = -1; sdY = (h.y - mapY) * ddy } else { stepY = 1; sdY = (mapY + 1 - h.y) * ddy }
                let side = 0, hit = 0, ch = '.', guard = 0, portal = null
                while (!hit && guard++ < 48) {
                    if (sdX < sdY) { sdX += ddx; mapX += stepX; side = 0 } else { sdY += ddy; mapY += stepY; side = 1 }
                    ch = cell(mapX + 0.5, mapY + 0.5)
                    if (ch === 'D' || ch === 'L') {
                        // #12236: an open or sword-broken door is a passage, not a
                        // wall — the ray marches through it and the room beyond
                        // draws (far wall, monsters, gold, arrows in flight), and
                        // zbuf extends to that wall so nothing behind the doorway
                        // is depth-culled any more. The cell + entry distance ride
                        // the column for the jamb pass. Closed doors keep today's
                        // solid face and keyhole band, exactly as the cabinet.
                        const d = doorAt(gs, mapX, mapY)
                        if (d && (d.open || d.broken)) { portal = { x: mapX, y: mapY, d: Math.max(0.05, side === 0 ? sdX - ddx : sdY - ddy) }; continue }
                    }
                    if ('#DLXBT'.includes(ch)) hit = 1
                }
                portals[x] = portal
                const dist = Math.max(0.05, side === 0 ? sdX - ddx : sdY - ddy)
                zbuf[x] = dist
                const lh = Math.min(VH * 2, VH / dist)
                const y0 = (VH - lh) / 2
                const fog = Math.max(0.12, 1 - dist / 11)
                let base = mat.base, lite = mat.lite, dark = mat.dark
                if (ch === 'D' || ch === 'L') { base = '#6b4a22'; lite = '#9c7038'; dark = '#3d2a12' }
                if (ch === 'X') { base = '#1d5a7d'; lite = '#54c8ff'; dark = '#0e2e42' }
                // #12046: widen the brick-face step — lite chalked, dark
                // deepened — inside the material's own shade family, the same
                // pit/glint language the flagstones carry (#9785). Fog
                // compresses every face toward the backdrop by dist/11, so the
                // palette's gentle col/lite/dark delta melted into one flat
                // dark mass at 4-8 cells while the wider floor grain kept its
                // read. Same hashes, same bands, same fog law: only the step.
                const faceLite = mixHex(lite, '#ffffff', 0.18)
                const faceDark = mixHex(dark, '#000000', 0.22)
                const courseLift = mixHex(lite, '#ffffff', 0.3)
                const wallX = side === 0 ? h.y + (sdX - ddx) * rdy : h.x + (sdY - ddy) * rdx
                const wx = wallX - Math.floor(wallX)
                let col = side === 0 ? base : dark
                const stripe = wx > 0.06 && wx < 0.94
                // masonry: running-bond courses — each band is a brick course,
                // staggered half a brick per course, with per-brick tone, a
                // head joint at every brick edge and a seeded chip speckle.
                // Integer hashes only: stable per (cell, course, brick), so
                // the wall never shimmers between frames.
                // #6695 gap 3: distance-aware course density. The old cap of
                // 12 courses froze band height at lh/12 up close — 30-40px
                // stubs while mid-distance stayed fine. Course height now
                // tracks the projection (lh/16, cap 25 = the lh<=VH*2 ceiling)
                // so near walls tile as fine as mid-distance ones.
                // #11508: the stairs tile draws its own shaft (below) — no
                // brickwork under it, or the treads would read through the mortar
                const bands = ch === 'X' ? 0 : Math.max(4, Math.min(25, Math.round(lh / 16)))
                const bandH = lh / bands
                for (let b = 0; b < bands; b++) {
                    const by = y0 + lh * b / bands
                    const u = wx * 2 + (b & 1) * 0.5 // two bricks per cell, half-brick stagger
                    const k = Math.floor(u)
                    const fr = u - k
                    let j = Math.imul(mapX * 7349 + mapY * 911 + side * 17, 2246822519) ^ Math.imul(b * 131 + k * 613, 3266489917)
                    j = Math.imul(j ^ (j >>> 13), 1274126177)
                    j = (j ^ (j >>> 16)) >>> 0
                    const t = j % 10
                    // head joints + the cell-edge seam read as mortar; the
                    // brick face varies honestly (col/lite/dark) per brick
                    const bc = !stripe || fr < 0.06 || fr > 0.94 ? mat.mortar
                        : t < 6 ? col : t < 8 ? faceLite : faceDark
                    ctx.fillStyle = bc
                    ctx.globalAlpha = fog
                    ctx.fillRect(x, by, 1, bandH + 0.6)
                    // seeded chip: a darker notch inside ~1 brick in 7
                    if (bc !== mat.mortar && (j >>> 4) % 7 === 0) {
                        ctx.fillStyle = faceDark
                        ctx.globalAlpha = fog * 0.75
                        const cy = by + bandH * (0.25 + 0.05 * ((j >>> 9) % 10))
                        ctx.fillRect(x, cy, 1, Math.max(1, bandH * 0.16))
                    }
                }
                // a 1px joint at the very top of each course except the first,
                // with a 1px chalked lift under it (#12046): the mortar joint
                // alone compresses with fog and vanishes at 4-8 cells, so
                // receding courses lost their read. The lift is the wall answer
                // to the floor's glint grain (#9785) — same shade-family trick,
                // same fog law, deterministic per course so nothing shimmers.
                for (let b = 1; b < bands; b++) {
                    const jy = y0 + lh * b / bands
                    const jh = Math.max(1, lh * 0.02)
                    ctx.fillStyle = mat.mortar
                    ctx.globalAlpha = fog * 0.85
                    ctx.fillRect(x, jy, 1, jh)
                    ctx.fillStyle = courseLift
                    ctx.globalAlpha = fog
                    ctx.fillRect(x, jy + jh, 1, 1)
                }
                if (ch === 'L') {
                    // #12236: open/broken doors no longer hit the DDA — the ray
                    // marches through — so a face that reaches here is closed:
                    // the old `open` ghost-alpha line ran after the masonry and
                    // never touched the face (dead code). The keyhole band is
                    // the only closed-door mark, as the cabinet reads it.
                    ctx.fillStyle = '#ffd23f'
                    ctx.globalAlpha = fog
                    ctx.fillRect(x - 0, y0 + lh * 0.42, 1, lh * 0.12)
                }
                if (ch === 'X') {
                    // #11508: the stairwell shaft. The tile is solid to the DDA
                    // (standing on it is the cabinet's own level-clear — the rule
                    // stays), so the face used to be one flat cyan block with a
                    // pulsing bar: a glowing monolith you walk into. Now the face
                    // reads as the shaft it is — dark jambs closing the sides, a
                    // flight of treads receding upward (each a lit nose over a
                    // shadowed riser, bands widening toward the viewer), and the
                    // old pulse kept as the landing glow at the top. Same palette,
                    // same fog law, same zbuf: shell-local, engine untouched.
                    const edge = Math.min(wx, 1 - wx) // 0 at the tile seam, .5 mid-face
                    if (edge < 0.13) {
                        // jambs: the shaft's side walls closing in
                        ctx.fillStyle = dark
                        ctx.globalAlpha = fog
                        ctx.fillRect(x, y0, 1, lh)
                        ctx.fillStyle = '#0a1f2e'
                        ctx.globalAlpha = fog * 0.6
                        ctx.fillRect(x, y0 + lh * 0.06, 1, lh * 0.94)
                    } else {
                        // the flight: N treads whose weights grow toward the
                        // bottom (near treads are taller), riser + lit nose each
                        const N = 6
                        let tot = 0
                        for (let i = 0; i < N; i++) tot += 0.55 + i * 0.5
                        const head = 0.1 // the shaft mouth above the top tread
                        let yy = y0 + lh * head
                        const avail = lh * (1 - head)
                        for (let i = 0; i < N; i++) {
                            const bh = avail * (0.55 + i * 0.5) / tot
                            // riser: base cyan, a shade darker every other step
                            ctx.fillStyle = i & 1 ? base : '#175876'
                            ctx.globalAlpha = fog
                            ctx.fillRect(x, yy, 1, bh)
                            // the tread nose: the lit top edge — the old pulse
                            // kept as a slow shimmer so the exit still glows
                            ctx.fillStyle = lite
                            ctx.globalAlpha = fog * (0.72 + 0.28 * Math.sin(gs.tick / 8 + i * 0.9))
                            ctx.fillRect(x, yy, 1, Math.max(1, bh * 0.22))
                            // shadow under the nose
                            ctx.fillStyle = '#0a2436'
                            ctx.globalAlpha = fog * 0.8
                            ctx.fillRect(x, yy + Math.max(1, bh * 0.22), 1, 1)
                            yy += bh
                        }
                        // the shaft mouth: deep dark with the landing pulse
                        ctx.fillStyle = dark
                        ctx.globalAlpha = fog
                        ctx.fillRect(x, y0, 1, lh * head)
                        ctx.fillStyle = lite
                        ctx.globalAlpha = fog * (0.25 + 0.35 * Math.max(0, Math.sin(gs.tick / 8)))
                        ctx.fillRect(x, y0 + lh * head * 0.55, 1, Math.max(1, lh * 0.05))
                    }
                }
                ctx.globalAlpha = 1
            }
            // #12236: the doorway's jambs. A portal column whose neighbour is
            // stone or a different door cell stands at the opening's edge: a 1px
            // wood post at the door plane's own projected height — the stairwell's
            // #11508 jamb grammar on the door plane, same palette, same fog law,
            // deterministic per frame — so the passage still reads as a door and
            // not as a missing wall.
            for (let x = 0; x < VW; x++) {
                const p = portals[x]
                if (!p) continue
                const same = (q) => q && q.x === p.x && q.y === p.y
                if (same(portals[x - 1]) && same(portals[x + 1])) continue // inside the opening
                const plh = Math.min(VH * 2, VH / p.d)
                const py0 = (VH - plh) / 2
                const pfog = Math.max(0.12, 1 - p.d / 11)
                ctx.fillStyle = '#9c7038'
                ctx.globalAlpha = pfog
                ctx.fillRect(x, py0, 1, plh)
                // shadowed caps where the post meets floor and vault
                ctx.fillStyle = '#3d2a12'
                ctx.globalAlpha = pfog * 0.9
                ctx.fillRect(x, py0, 1, Math.max(1, plh * 0.06))
                ctx.fillRect(x, py0 + plh * 0.94, 1, Math.max(1, plh * 0.06))
            }
            ctx.globalAlpha = 1
        }

        // #6690: torch sconces — the Fire World burns with fire. Wall-mounted
        // brackets seeded per (cell, face) with integer hashes (stable, so they
        // never shimmer between frames), a three-pixel code-drawn flame, and a
        // warm light pool cast on the wall/floor around each: a radial gradient
        // under 'lighter', clipped per column to the ones the zbuf says the
        // sconce can actually see, so light never leaks through corners.
        // Flicker is two slow sines per sconce phase — motion, not noise.
        // View-local: the shared Gauntlet engine is untouched.
        const TORCH_Z = 0.62
        const drawTorches = () => {
            const h = gs.hero
            const fdx = Math.cos(h.a), fdy = Math.sin(h.a)
            const fpx = -fdy * FOV, fpy = fdx * FOV
            const finv = 1 / (fpx * fdy - fdx * fpy)
            const hcx = Math.floor(h.x), hcy = Math.floor(h.y)
            let lit = 0
            for (let j = hcy - 9; j <= hcy + 9 && lit < 26; j++) {
                for (let i = hcx - 9; i <= hcx + 9 && lit < 26; i++) {
                    if (cell(i + 0.5, j + 0.5) === '#') continue
                    for (let d = 0; d < 4 && lit < 26; d++) {
                        const dx = d === 0 ? 1 : d === 1 ? -1 : 0
                        const dy = d === 2 ? 1 : d === 3 ? -1 : 0
                        if (cell(i + 0.5 + dx, j + 0.5 + dy) !== '#') continue
                        let hh = Math.imul(i * 7349 + j * 911 + d * 131, 2246822519)
                        hh = Math.imul(hh ^ (hh >>> 13), 1274126177)
                        hh = (hh ^ (hh >>> 16)) >>> 0
                        if (hh % 6 !== 0) continue
                        // the sconce sits on the wall face, a hair into the floor cell
                        const cx = i + 0.5 + dx * 0.44 - h.x
                        const cy = j + 0.5 + dy * 0.44 - h.y
                        const tx = finv * (fdy * cx - fdx * cy)
                        const ty = finv * (-fpy * cx + fpx * cy)
                        if (ty < 0.3 || ty > 10) continue
                        const sx = (VW / 2) * (1 + tx / ty)
                        const sy = VH / 2 + VH * (0.5 - TORCH_Z) / ty
                        if (sx < -40 || sx > VW + 40) continue
                        const fog = Math.max(0.12, 1 - ty / 11)
                        const ph = (hh % 97) / 97 * 6.283
                        const flick = 0.78 + 0.14 * Math.sin(gs.tick * 0.31 + ph) + 0.08 * Math.sin(gs.tick * 0.117 + ph * 2.7)
                        lit++
                        // light pool: radial, 'lighter', clipped to the columns
                        // whose wall is not nearer than the sconce
                        // #9781 art pass: the pool was a tint, not a pour — the
                        // look page's "torches pour amber pools onto brick" is
                        // the world's one light story, and at 0.42*fog alpha a
                        // 1.6-radius falloff the sconces read as dots on red.
                        // The pool now carries: wider radius, hotter core, a
                        // fatter mid stop so the amber wash reaches the floor
                        // band under the sconce. Clip, fog and flicker laws
                        // untouched — light still never leaks through corners.
                        const r = Math.max(7, (2.0 * VH) / ty)
                        ctx.save()
                        ctx.beginPath()
                        let any = false
                        const x0 = Math.max(0, Math.floor(sx - r))
                        const x1 = Math.min(VW - 1, Math.ceil(sx + r))
                        const ry0 = Math.max(0, sy - r)
                        const rh = Math.min(VH, r * 2)
                        for (let x = x0; x <= x1; x++) {
                            if (zbuf[x] < ty - 0.2) continue
                            ctx.rect(x, ry0, 1, rh)
                            any = true
                        }
                        if (any) {
                            ctx.clip()
                            ctx.globalCompositeOperation = 'lighter'
                            const a = 0.78 * fog * flick
                            const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, r)
                            g.addColorStop(0, `rgba(255,158,64,${a.toFixed(3)})`)
                            g.addColorStop(0.45, `rgba(255,110,40,${(a * 0.6).toFixed(3)})`)
                            g.addColorStop(1, 'rgba(255,90,30,0)')
                            ctx.fillStyle = g
                            ctx.fillRect(sx - r, ry0, r * 2, rh)
                        }
                        ctx.restore()
                        // the flame itself: three code pixels, flicker-scaled
                        const fw = Math.max(1, Math.min(5, (VH / ty) * 0.14))
                        ctx.globalAlpha = Math.min(1, fog * 1.4)
                        ctx.fillStyle = '#e2542a'
                        ctx.fillRect(sx - fw / 2, sy - fw, fw, fw * 2)
                        ctx.fillStyle = '#ff9a3c'
                        ctx.fillRect(sx - fw / 2, sy - fw * (0.6 + 0.2 * flick), fw, fw * 1.4)
                        ctx.fillStyle = '#ffd9a0'
                        ctx.fillRect(sx - fw / 4, sy - fw * 0.3, fw / 2, fw)
                        ctx.globalAlpha = 1
                    }
                }
            }
        }

        // #6695 gap 4: the far LOD shelf. Below FAR_FLOOR the per-column
        // nearest-neighbour slices in drawSprite decimate the frame — whole
        // source rows and columns get dropped — and the silhouette collapses
        // into a featureless lump. Each frame gets one cached half-res,
        // area-averaged canvas (smoothing ON at build time): same silhouette,
        // same colour masses, but the pixels are averaged instead of thrown
        // away, so a far sprite still reads as itself. Built locally, lazily,
        // per frame canvas; the shared Gauntlet SPRITE_DATA is untouched.
        const farCache = new Map()
        const farFrame = (img) => {
            let c = farCache.get(img)
            if (c) return c
            c = document.createElement('canvas')
            c.width = Math.max(2, Math.round(img.width / 2))
            c.height = Math.max(2, Math.round(img.height / 2))
            const g = c.getContext('2d')
            g.imageSmoothingEnabled = true
            g.drawImage(img, 0, 0, c.width, c.height)
            // #12045: the area-averaging that saves the silhouette also
            // averages away its edge — at corridor distance a dark item on a
            // dark wall read as a featureless blob. One 4-neighbour pass over
            // the averaged frame re-draws a 1px dark outline (same RIM_K
            // halving as the bake rims), so the smoothed mass keeps a border
            // that separates it from the hall. Far LOD only; near draws the
            // baked sprite as-is.
            const d = g.getImageData(0, 0, c.width, c.height)
            const a = d.data, w = c.width, h = c.height
            const orig = new Uint8ClampedArray(a)
            const clear = (i) => i < 0 || i >= orig.length || orig[i + 3] < 24
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4
                if (orig[i + 3] < 24) continue
                const edge = clear(i - 4) || clear(i + 4) || clear(i - w * 4) || clear(i + w * 4)
                if (!edge) continue
                a[i] = orig[i] * RIM_K
                a[i + 1] = orig[i + 1] * RIM_K
                a[i + 2] = orig[i + 2] * RIM_K
            }
            g.putImageData(d, 0, 0)
            farCache.set(img, c)
            return c
        }

        // glowBlur/bloom carry the #11486 generator telegraph: the overhead
        // build (Gauntlet/index.jsx) grows, sways and blooms the spout as its
        // charge empties; this shell draws the same language on the billboard
        // so both surfaces warn the same way. Defaults keep every other
        // sprite exactly as before.
        const drawSprite = (name, wx, wy, scale, yOff, glowCol, glowBlur = 8, bloom = 0, hurt = false) => {
            // #9785: gold draws the locally-baked coin pile, not the shared
            // art.js blob — SP is a module singleton in Gauntlet/art.js, so
            // overwriting SP.gold would leak into the overhead build.
            // #11595: the four gold-accented monsters draw the shell's ice-
            // blue re-bake instead (COOL_MON), so treasure alone reads gold.
            const frames = name === 'gold' ? COIN_FRAMES() : (COOL_MON[name] || SP[name])
            if (!frames || !frames.length) return
            const fi = (gs.tick >> 4) % frames.length
            // #11595: the attacker burns red for a few frames after it lands
            // a hit, so the player can see WHAT is hurting them.
            const img = hurt ? (hurtImg(name, fi) || frames[fi]) : frames[fi]
            const h = gs.hero
            const dx = wx - h.x, dy = wy - h.y
            const dirX = Math.cos(h.a), dirY = Math.sin(h.a)
            const planeX = -dirY * FOV, planeY = dirX * FOV
            const inv = 1 / (planeX * dirY - dirX * planeY)
            const tx = inv * (dirY * dx - dirX * dy)
            const ty = inv * (-planeY * dx + planeX * dy)
            if (ty <= 0.15) return
            const sx = (VW / 2) * (1 + tx / ty)
            // #11595: the melee scale cap. Uncapped, a grunt at arm's length
            // projected to ~4x the view height — "a wall of giant blocks"
            // that hid the corridor and read as a texture glitch. Capped at
            // 0.7 of the view the creature keeps its full silhouette (rim and
            // all) and dominates without swallowing the frame; the feet clamp
            // keeps it on-screen instead of sinking through the floor.
            const hh = Math.min((VH / ty) * scale, VH * 0.7)
            // #6695 gap 4: detail floor — far sprites draw the averaged LOD.
            const far = hh < FAR_FLOOR
            const src = far ? farFrame(img) : img
            const ww = hh * (src.width / src.height)
            const sy0 = Math.min(VH / 2 + (VH / 2) * (yOff / ty), VH)
            const x0 = sx - ww / 2, y0 = sy0 - hh
            if (x0 > VW || x0 + ww < 0) return
            const fog = Math.max(0.34, 1 - ty / 11)
            if (glowCol) { ctx.shadowColor = glowCol; ctx.shadowBlur = glowBlur }
            ctx.imageSmoothingEnabled = far
            for (let x = Math.max(0, Math.floor(x0)); x < Math.min(VW, Math.ceil(x0 + ww)); x++) {
                if (ty >= zbuf[x] + 0.25) continue
                const srcX = Math.floor(((x - x0) / ww) * src.width)
                ctx.globalAlpha = fog
                ctx.drawImage(src, srcX, 0, 1, src.height, x, y0, 1, hh)
            }
            ctx.imageSmoothingEnabled = false
            ctx.globalAlpha = 1
            ctx.shadowBlur = 0
            // the spout's last-third bloom — same warm disc the overhead
            // build opens over the sprite once the charge is nearly empty
            if (bloom > 0.5) {
                ctx.fillStyle = `rgba(255,160,70,${(bloom - 0.5) * 0.7})`
                ctx.beginPath()
                ctx.arc(sx, sy0 - hh / 2, hh * (0.3 + 0.3 * bloom), 0, Math.PI * 2)
                ctx.fill()
            }
        }

        const drawWeapon = () => {
            const h = gs.hero
            const swing = h.atkAnim > 0 ? (CFG.swordCool - h.atkAnim) / CFG.swordCool : 0
            const ar = h.arrowT > 14 ? (22 - h.arrowT) / 8 : 0
            const bx = VW / 2 + 34 - swing * 40 - ar * 30
            const by = VH - 26 - swing * 30 - ar * 14
            ctx.save()
            ctx.translate(bx, by)
            ctx.rotate(-0.5 - swing * 1.4 + ar * 0.2)
            // #6695 gap 2: gauntleted fist on the grip + forearm running off the
            // bottom of the view, so the sword reads as held instead of floating.
            // #7698: the whole weapon is one pre-baked pixel sprite (#6695's
            // fillRect stack baked into getSwordSprite); nearest-neighbour sampling
            // under the rotation keeps every edge a chunky pixel step, so the blade
            // speaks the house pixel language instead of a smooth gradient.
            ctx.drawImage(getSwordSprite(), -10, -46)
            ctx.restore()
        }

        const drawMinimap = () => {
            const px = VW + 12, py = 10, s = 3
            ctx.fillStyle = '#05050c'
            ctx.fillRect(px - 2, py - 2, W * s + 4, H * s + 4)
            // unexplored cells read as a faint grid of the world, not a void —
            // #7702: walls get a slate hint so the maze's shape is legible
            // before the hero walks it; floor keeps the near-black. Explored
            // cells paint over both, and the hint stays dimmer than every
            // explored colour, so it reads as silhouette, not map knowledge.
            // #10811 art pass: the ladder's steps were all under ~1.5:1
            // against the #05050c bed, so at play scale the map read as a
            // void and the silhouette law bought nothing. The whole ladder
            // lifts to legible luminance — the ORDER is untouched (hint
            // floor < explored floor < hint wall < explored wall), so the
            // hint still reads as silhouette and the explored cells still
            // read as map knowledge.
            for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
                ctx.fillStyle = gs.levelData.grid[r][c] === '#' ? '#3a4661' : '#16202f'
                ctx.fillRect(px + c * s, py + r * s, s - 0.6, s - 0.6)
            }
            ctx.strokeStyle = '#3d4a66'
            ctx.strokeRect(px - 2.5, py - 2.5, W * s + 5, H * s + 5)
            const map = gs.explored[gs.level]
            for (let r = 0; r < H; r++) {
                for (let c = 0; c < W; c++) {
                    if (!map[r * W + c]) continue
                    const ch = gs.levelData.grid[r][c]
                    ctx.fillStyle = ch === '#' ? '#61708c'
                        : ch === 'X' ? ((gs.tick >> 3) % 2 === 0 ? '#54c8ff' : '#1d5a7d')
                            : ch === 'D' ? '#c96a3a'
                                : ch === 'L' ? '#ffd23f' : '#2c3a55'
                    ctx.fillRect(px + c * s, py + r * s, s, s)
                }
            }
            const h = gs.hero
            ctx.fillStyle = '#ff5d5d'
            ctx.fillRect(px + h.x * s - 1.5, py + h.y * s - 1.5, 3, 3)
            ctx.strokeStyle = '#ffdddd'
            ctx.beginPath()
            ctx.moveTo(px + h.x * s, py + h.y * s)
            ctx.lineTo(px + (h.x + Math.cos(h.a) * 2) * s, py + (h.y + Math.sin(h.a) * 2) * s)
            ctx.stroke()
        }

        const PORTRAITS = { warrior: 'warrior', valkyrie: 'valkyrie', wizard: 'wizard', elf: 'elf' }

        const drawPanel = () => {
            ctx.fillStyle = '#0b0e18'
            ctx.fillRect(VW, 0, PW, VH)
            ctx.strokeStyle = '#2b3348'
            ctx.strokeRect(VW + 0.5, 0.5, PW - 1, VH - 1)
            drawMinimap()
            const h = gs.hero
            const hero = HEROES[gs.heroKey]
            // #7702: the stack reflowed up to close the dead band between the
            // minimap border (bottom ≈ 84.5) and the old name baseline — even
            // 6–11px gaps top to bottom, ~8px clear of the panel edge.
            text(hero.name, VW + PW / 2, VH - 102, 8, '#ffd23f', 2)
            const p = SP[PORTRAITS[gs.heroKey]][0]
            ctx.drawImage(p, VW + PW / 2 - 11, VH - 92, 22, 22)
            text('HEALTH', VW + PW / 2, VH - 58, 6, '#8fa3d8')
            const hy = VH - 52
            ctx.fillStyle = '#301010'
            ctx.fillRect(VW + 10, hy, PW - 20, 5)
            ctx.fillStyle = h.hp > h.maxHp * 0.3 ? '#e83a3a' : (gs.tick >> 2) % 2 ? '#ff8a5d' : '#7d1414'
            ctx.fillRect(VW + 10, hy, (PW - 20) * Math.max(0, h.hp / h.maxHp), 5)
            text(`KEYS ${gs.keys}`, VW + 12, VH - 29, 7, '#ffd23f', 2, 'left')
            text(`GOLD ${gs.gold}`, VW + 12, VH - 12, 7, '#c9d4ea', 0, 'left')
        }

        const draw = () => {
            ctx.fillStyle = '#05050c'
            ctx.fillRect(0, 0, CW, CH)
            ctx.save()
            if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake -= 0.5 }
            castView()
            drawTorches()
            const drawables = []
            for (const m of gs.monsters) drawables.push({ n: m.kind, x: m.x, y: m.y, s: m.kind === 'death' ? 1.15 : m.kind === 'demon' ? 0.95 : 0.7, g: m.kind === 'death' ? '#8fff9f' : null, hf: hurtT > 0 && m.kind === hurtKind })
            // #11486: the spout telegraph the overhead build already owns —
            // grow and sway as the charge empties, amber past two thirds,
            // warm bloom over the last third (sim.js keeps `charge`).
            for (const g of gs.gens) if (g.alive) {
                const p = g.charge > 0 ? 1 - g.charge / CFG.genPulse : 0
                const pulse = 1 + 0.5 * p + Math.sin(gs.tick / 2) * 0.25 * p
                drawables.push({
                    n: 'gen', x: g.x, y: g.y, s: 0.8 * pulse,
                    g: p > 0.66 ? '#ffb03f' : '#ff4f4f',
                    blur: 8 + p * (10 + Math.sin(gs.tick / 2) * 5), bloom: p,
                })
            }
            // #12922: the look page's "bobbing pickups" — treasure and keys hover a
            // breath above the flagstone instead of sitting glued to it. Each item
            // carries its own phase hashed from the cell it lies in (seeded, no
            // shimmer — the same law as the grain), so a hoard never bobs in lockstep.
            // Render-only: collection is by world position, the shared engine untouched.
            for (const it of gs.items) if (!it.taken) drawables.push({ n: it.t === 'gold' ? 'gold' : it.t, x: it.x, y: it.y, s: 0.42, g: it.t === 'key' ? '#ffe27a' : null, bob: (Math.floor(it.x) * 13 + Math.floor(it.y) * 29) * 0.7 })
            if (gs.partner && !gs.partner.down) drawables.push({ n: PORTRAITS[gs.partner.name.toLowerCase()] || 'valkyrie', x: gs.partner.x, y: gs.partner.y, s: 0.62 })
            for (const s of gs.shots) drawables.push({ n: s.kind === 'rock' ? 'gold' : null, x: s.x, y: s.y, s: 0.25, g: s.kind === 'fire' ? '#ff8a3f' : null, shot: s })
            drawables.sort((a, b) => {
                const da = (a.x - gs.hero.x) ** 2 + (a.y - gs.hero.y) ** 2
                const db = (b.x - gs.hero.x) ** 2 + (b.y - gs.hero.y) ** 2
                return db - da
            })
            for (const d of drawables) {
                if (d.shot) {
                    ctx.save()
                    ctx.shadowColor = d.g || '#ffd23f'
                    ctx.shadowBlur = 6
                    ctx.fillStyle = d.shot.kind === 'fire' ? '#ff8a3f' : d.shot.kind === 'rock' ? '#8d99b5' : '#e8eef8'
                    const dd = Math.hypot(d.x - gs.hero.x, d.y - gs.hero.y)
                    const r = Math.max(1, 5 / dd)
                    const dirX = Math.cos(gs.hero.a), dirY = Math.sin(gs.hero.a)
                    const tx = d.x - gs.hero.x, ty = d.y - gs.hero.y
                    const along = tx * dirX + ty * dirY
                    const lat = tx * (-dirY) + ty * dirX
                    if (along > 0.1) {
                        ctx.beginPath()
                        ctx.arc(VW / 2 + (lat / along) * VW * 0.55, VH / 2 - (0.1 / along) * VH * 0.55, r, 0, Math.PI * 2)
                        ctx.fill()
                    }
                    ctx.restore()
                    continue
                }
                // #12922: pickups hover — a slow sine around the grounding offset.
                // yOff divides by depth, so a near coin swings wider on screen than a
                // far one, the same perspective law every other sprite rides. Monsters,
                // the generator and the partner keep d.bob undefined and stay grounded.
                const bobY = d.bob === undefined ? 0.32 : 0.32 + Math.sin(gs.tick * 0.08 + d.bob) * 0.06
                drawSprite(d.n, d.x, d.y, d.s, bobY, d.g, d.blur, d.bloom, d.hf)
            }
            drawWeapon()
            for (const p of parts) {
                p.x += p.vx; p.y += p.vy; p.t++
                if (p.t < 18) { ctx.fillStyle = p.col; ctx.globalAlpha = 1 - p.t / 18; ctx.fillRect(p.x, p.y + VH * 0.2, 2, 2); ctx.globalAlpha = 1 }
            }
            while (parts.length && parts[0].t >= 18) parts.shift()
            ctx.restore()

            if (flash > 0) {
                // #11595: the hurt read — a stronger flat wash plus a red
                // vignette that burns at the edges first, so damage is
                // legible even in a short flash. The old 0.18-alpha wash on
                // its own was easy to miss while a grunt chewed health.
                ctx.fillStyle = `rgba(255,40,40,${Math.min(0.28, flash * 0.035)})`
                ctx.fillRect(0, 0, VW, VH)
                const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.75)
                vg.addColorStop(0, 'rgba(255,30,30,0)')
                vg.addColorStop(1, `rgba(255,30,30,${Math.min(0.5, flash * 0.06)})`)
                ctx.fillStyle = vg
                ctx.fillRect(0, 0, VW, VH)
                flash -= 0.5
            }
            if (hurtT > 0) hurtT--
            if (gs.hero.deadT > 0) {
                const t = (CFG.deathFreeze - gs.hero.deadT) / CFG.deathFreeze
                ctx.fillStyle = `rgba(80,0,0,${0.15 + t * 0.5})`
                ctx.fillRect(0, 0, VW, VH)
            }

            drawPanel()

            // narrator strip — Gauntlet law: 1UP left, HI right, the level
            // name centered in the free zone between them, no shared zone in
            // row 2, and the toast rides the bottom of the maze view as a
            // pill — never over the HUD band. The name never shrinks below
            // the 7px legibility floor (the size its siblings proved): below
            // the floor drop the redundant "LEVEL n · " prefix (the LVL pip
            // and the narrator carry it), ellipsise only if it still won't fit.
            ctx.fillStyle = '#07070f'
            ctx.fillRect(0, VH, CW, HT)
            ctx.strokeStyle = '#2b3348'
            ctx.strokeRect(0.5, VH + 0.5, CW - 1, HT - 1)
            const oneUp = `1UP ${String(gs.score).padStart(6, '0')}`
            const hi = `HI ${String(Math.max(gs.score, board()[0]?.score || 0)).padStart(6, '0')}`
            ctx.font = 'bold 8px monospace'
            const leftEdge = 12 + ctx.measureText(oneUp).width + 8
            ctx.font = 'bold 7px monospace'
            const rightEdge = VW - 12 - ctx.measureText(hi).width - 8
            const free = rightEdge - leftEdge
            let lvlName = LEVELS[gs.level].name
            ctx.font = 'bold 7px monospace'
            if (ctx.measureText(lvlName).width > free) {
                const bare = lvlName.replace(/^LEVEL \d+ · /, '')
                if (ctx.measureText(bare).width <= free) lvlName = bare
                else {
                    while (lvlName.length > 3 && ctx.measureText(`${lvlName}…`).width > free) lvlName = lvlName.slice(0, -1)
                    lvlName += '…'
                }
            }
            text(oneUp, 12, VH + 12, 8, '#ff5d5d', 3, 'left')
            text(hi, VW - 12, VH + 11, 7, '#ffd23f', 3, 'right')
            // #12077: the world-name plate's glow is gone. The 1x native-pixel
            // capture proved the double-read: the same-colour shadowBlur 3 halo
            // filled the ~1px monospace gaps with near-white and fused the 7px
            // name into one smear (rows at glyph luminance, gaps included). The
            // 7px floor law forbids shrinking; a dim steel seat was tried and is
            // pixel-identical to no glow at all (the seat is invisible against
            // the band), so the glow moves to zero and the crisp glyphs sit at
            // the 7px bold anti-alias floor — the gaps stay dark and the name
            // reads. The dimmer siblings (1UP/HI/LVL) keep their glows: the
            // capture shows their gaps legible at 1x.
            text(lvlName, (leftEdge + rightEdge) / 2, VH + 12, 7, '#e9f7ff', 0)
            for (let i = 0; i < gs.lives; i++) {
                ctx.fillStyle = '#ff5d5d'
                ctx.beginPath(); ctx.arc(12 + i * 11, VH + 27, 3.5, 0, Math.PI * 2); ctx.fill()
            }
            text(`LVL ${gs.level + 1}/4`, VW - 12, VH + 27, 7, '#8fb0ff', 2, 'right')
            if (toast > 0) {
                toast--
                ctx.font = 'bold 9px monospace'
                const bw = ctx.measureText(toastMsg).width + 18
                const bh = 13
                const bx = (VW - bw) / 2, by = VH - 16
                ctx.fillStyle = 'rgba(5,5,14,0.92)'
                ctx.fillRect(bx, by, bw, bh)
                ctx.strokeStyle = '#2b3348'
                ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
                text(toastMsg, VW / 2, by + 9, 9, '#e9f7ff', 6)
            }
            // #11595: the first-maze control strip. The QA pass walked into a
            // grunt with no idea SPACE swung a sword — the attract only says
            // "ARROWS WALK AND TURN". Until the first kill of the first maze
            // the narrator band carries the three verbs; after that it is gone
            // for good. Touch gets the pad's own verbs (the registry pad labels
            // the B slot BOW, the A slot is the sword).
            if (screenRef.current === 'play' && kills === 0 && gs.level === 0 && toast <= 0) {
                const msg = touchUi ? 'A SWORD · BOW · FIND FOOD' : 'SPACE SWORD · X BOW · FIND FOOD'
                ctx.font = 'bold 9px monospace'
                const bw = ctx.measureText(msg).width + 18
                const bx = (VW - bw) / 2, by = VH - 16
                ctx.fillStyle = 'rgba(5,5,14,0.92)'
                ctx.fillRect(bx, by, bw, 13)
                ctx.strokeStyle = `rgba(255,210,63,${0.55 + 0.35 * Math.sin(gs.tick / 9)})`
                ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 12)
                text(msg, VW / 2, by + 9, 9, '#ffd23f', 6)
            }

            const sc = screenRef.current
            if (sc === 'attract' || sc === 'select') {
                // #11595: hide the live sidebar under the attract card. DIM is
                // deliberately translucent (attractcheck's >= 0.3 law), so the
                // panel's map / WARRIOR / HEALTH used to read through the title
                // and the PRESS line — text over text, and PRESS is wide enough
                // (fitSize spans ~248px on a 320px canvas) to reach the panel.
                // The panel zone goes opaque panel-night first; the demo
                // corridor still shows through the DIM behind the card.
                if (sc === 'attract') { ctx.fillStyle = '#0b0e18'; ctx.fillRect(VW, 0, PW, VH) }
                ctx.fillStyle = sc === 'select' ? '#05050c' : DIM
                ctx.fillRect(0, 0, CW, CH)
                text('FOUR HALLS', CW / 2, 58, 30, '#ffd23f', 14)
                text('ATARI 1985 · FOUR MAZES TO THE TOP', CW / 2, 78, 8, '#8fa3d8')
                if (sc === 'attract') {
                    const b = board()[0]
                    for (const l of attractFrame(gs.tick, CW, CH, HT, b ? b.score : 0)) {
                        text(l.text, l.x, l.y, l.size, l.col, l.glow)
                    }
                } else {
                    text('CHOOSE YOUR HERO', CW / 2, 96, 10, '#5dff8f', 4)
                    HERO_ORDER.forEach((hk, i) => {
                        const hd = HEROES[hk]
                        const cx = CW / 2 - 108 + i * 72
                        const sel = i === selectHero
                        ctx.strokeStyle = sel ? '#ffd23f' : '#3d4a66'
                        ctx.lineWidth = sel ? 2 : 1
                        ctx.strokeRect(cx - 30, 108, 60, 78)
                        ctx.lineWidth = 1
                        ctx.drawImage(SP[PORTRAITS[hk]][0], cx - 14, 116, 28, 28)
                        text(hd.name, cx, 156, 7, sel ? '#ffd23f' : '#cfd8ff', sel ? 4 : 0)
                        text(`${i + 1}`, cx - 22, 120, 8, '#8fa3d8')
                        ctx.fillStyle = '#301010'; ctx.fillRect(cx - 24, 162, 48, 4)
                        ctx.fillStyle = '#e83a3a'; ctx.fillRect(cx - 24, 162, 48 * (hd.hp / 170), 4)
                        ctx.fillStyle = '#101a33'; ctx.fillRect(cx - 24, 168, 48, 4)
                        ctx.fillStyle = '#5dc8ff'; ctx.fillRect(cx - 24, 168, 48 * (hd.speed / 1.12), 4)
                        ctx.fillStyle = '#12261a'; ctx.fillRect(cx - 24, 174, 48, 4)
                        ctx.fillStyle = '#5dff8f'; ctx.fillRect(cx - 24, 174, 48 * (hd.arrow / 18), 4)
                    })
                    // #11506: the readout tracks the seat toggle (_pSel — what
                    // C and the chip both write); it used to print gs.partnerOn,
                    // which never flipped on the select screen, so the legend
                    // lied OFF even with the partner seated.
                    const pOn = gs._pSel === 1
                    if (touchUi) {
                        // the touch door to the seat: a chip in the bottom strip,
                        // Gauntlet's #1636 precedent — drawn pixels and hit pixels
                        // are one definition (onPointer below answers the same box)
                        ctx.strokeStyle = pOn ? '#ffd23f' : '#3d4a66'
                        ctx.strokeRect(CW / 2 - 55.5, 191.5, 111, 15)
                        text('CPU PARTNER: ' + (pOn ? 'ON' : 'OFF'), CW / 2, 202, 8, pOn ? '#ffd23f' : '#8fa3d8', pOn ? 4 : 0)
                        text('HP · SPEED · RANGE', CW / 2, 218, 7, '#5d7094')
                        text('TAP A CARD TO PICK · TAP RIGHT TO DELVE', CW / 2, 230, 7, '#5d7094')
                    } else {
                        text('ARROWS PICK · SPACE CONFIRM · C PARTNER ' + (pOn ? 'ON' : 'OFF'), CW / 2, 202, 8, '#8fa3d8')
                        text('HP · SPEED · RANGE', CW / 2, 214, 7, '#5d7094')
                    }
                }
            }
            if (sc === 'over') {
                ctx.fillStyle = 'rgba(3,3,12,0.78)'
                ctx.fillRect(0, 0, CW, CH)
                text(gs.end === 'win' ? 'ALL FOUR HALLS ARE DONE!' : 'THE HALLS CLAIM YOU', CW / 2, 96, 18, gs.end === 'win' ? '#5dff8f' : '#ff5d5d', 10)
                text(`SCORE ${String(gs.score).padStart(6, '0')}  GOLD ${gs.gold}`, CW / 2, 122, 10, '#ffd23f', 4)
                text(gs.end === 'win' ? `${HEROES[gs.heroKey].who} SURVIVES ALL FOUR MAZES` : `${HEROES[gs.heroKey].who} IS DEAD`, CW / 2, 140, 8, '#8fa3d8')
                if (Math.floor(gs.tick / 24) % 2 === 0) text('PRESS ANY KEY', CW / 2, 168, 9, '#e9f7ff', 4)
            }
            ctx.fillStyle = 'rgba(0,0,0,0.12)'
            for (let y = 0; y < CH; y += 3) ctx.fillRect(0, y, CW, 1)
        }

        // ---------------------------------------------------------------- loop ----
        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const dt = Math.min(now - last, 250)
            last = now
            if (pausedRef.current) return
            // #9784: while the contract drives (step closed the loop lock) the
            // real-time loop stops simulating — it keeps drawing, so frame()
            // always shows the live canvas (Gauntlet's law, #7780/#3586).
            if (contractHoldsLoop()) { acc = 0 }
            else {
                acc += dt
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            draw()
            const h = hudRef.current
            if (h.score) h.score.textContent = String(gs.score).padStart(6, '0')
            if (h.lives) h.lives.textContent = String(gs.lives)
            if (h.level) h.level.textContent = `${gs.level + 1}/4`
        }

        // ---------------------------------------------------------------- input ----
        const startSelect = () => {
            gs = makeGame(0, 'warrior', { partner: gs.partnerOn, levelCount: 4 })
            gs.partnerOn = false
            setMode('select')
        }
        const startPlay = (hk) => {
            const pOn = gs._pSel === 1
            // #1473: honor ?seed=N so a filed feedback report's seed replays this exact
            // four-halls layout (Gauntlet form: pin outranks the wall-clock roll; the
            // sim derives its rng from seed % 97, so keep the same domain here).
            const pin = seedFromQuery()
            gs = makeGame(pin != null ? pin % 97 : Math.floor(Math.random() * 1000) % 97, hk, { partner: pOn, levelCount: 4 })
            gs.partnerOn = pOn
            // #11595: a fresh delve re-arms the first-maze control strip and
            // clears the hurt flash / drain-callout throttle (gs.tick restarts
            // at 0, so a stale drainSayT would silence the callout for a run).
            kills = 0; hurtKind = null; hurtT = 0; drainSayT = -999
            watchingRef.current = false; setWatching(false) // #1637 a new delve starts in your hands
            setMode('play')
            say(`${HEROES[hk].who} ENTERS THE ${LEVELS[0].name.replace(/^LEVEL 1 · THE /, '')}`)
            audioController.playSweep(330, 660, 0.25, 'square', 0.07)
        }
        const onKeyDown = (ev) => {
            // #13205 scout r2: the house '?' dialect (#437) — the chrome PAUSE button and
            // the Controls line below both speak it, and a phone has no Escape at all.
            // Gauntlet took the same dialect in #11657.
            if (ev.code === 'Escape' || ev.code === 'Backquote' || ev.key === '?' || (ev.shiftKey && ev.code === 'Slash')) { ev.preventDefault(); setPaused((p) => !p); return }
            const sc = screenRef.current
            // #1637 WATCH: Y seats the proven maze brain; any driving input takes it back.
            if (isWatchKey(ev)) {
                if (sc === 'play') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && isTakeoverKey(ev)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            if (sc === 'attract') { startSelect(); return }
            if (sc === 'select') {
                if (ev.code === 'ArrowLeft') selectHero = (selectHero + 3) % 4
                if (ev.code === 'ArrowRight') selectHero = (selectHero + 1) % 4
                if (ev.code === 'KeyC') { gs._pSel = gs._pSel === 1 ? 0 : 1 }
                if (ev.code === 'Digit1' || ev.code === 'Space' || ev.code === 'Enter') startPlay(HERO_ORDER[selectHero])
                if (ev.code === 'Digit2') startPlay('valkyrie')
                if (ev.code === 'Digit3') startPlay('wizard')
                if (ev.code === 'Digit4') startPlay('elf')
                return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) startSelect(); return }
            if (ev.code === 'ArrowLeft') keys.l = true
            if (ev.code === 'ArrowRight') keys.r = true
            if (ev.code === 'ArrowUp') keys.u = true
            if (ev.code === 'ArrowDown') keys.d = true
            if (ev.code === 'Space') keys.swordEdge = true
            if (ev.code === 'KeyX' || ev.code === 'KeyF') keys.arrowEdge = true
        }
        const onKeyUp = (ev) => {
            if (ev.code === 'ArrowLeft') keys.l = false
            if (ev.code === 'ArrowRight') keys.r = false
            if (ev.code === 'ArrowUp') keys.u = false
            if (ev.code === 'ArrowDown') keys.d = false
        }
        const onPad = (ev) => {
            const d = ev.detail
            if (!d) return
            // #1637 WATCH: the pad is the player driving — hand back first.
            if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
            keys.l = !!d.left; keys.r = !!d.right; keys.u = !!d.up; keys.d = !!d.down
            if (d.action) keys.swordEdge = true
            if (d.second) keys.arrowEdge = true
        }
        const onPointer = (ev) => {
            const sc = screenRef.current
            if (sc === 'attract') { startSelect(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) startSelect(); return }
            if (sc === 'select') {
                const r = canvas.getBoundingClientRect()
                const x = (ev.clientX - r.left) / r.width * CW
                const y = (ev.clientY - r.top) / r.height * CH
                // #11506: the cards answer fingers — tap an unseated hero to
                // pick it, tap the seated one to delve (Gauntlet's select law,
                // #403: heroAt tests the very rects the sheet draws)
                const hit = heroAt(x, y)
                if (hit !== null) {
                    if (hit === selectHero) startPlay(HERO_ORDER[hit])
                    else selectHero = hit
                    return
                }
                // #11506: the touch door to the CPU seat — the chip's drawn box
                // (±6px of slack for a finger) mirrors the C key's toggle
                if (touchUi && y >= 185 && y <= 213 && Math.abs(x - CW / 2) <= 62) {
                    gs._pSel = gs._pSel === 1 ? 0 : 1
                    audioController.playTone(gs._pSel === 1 ? 990 : 520, 0.06, 'square', 0.06)
                    return
                }
                if (x > VW + 40) { startPlay(HERO_ORDER[selectHero]) }
            }
        }
        window.addEventListener('keydown', onKeyDown)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('virtualcontrols', onPad)
        canvas.addEventListener('pointerdown', onPointer)

        // ------------------------------------------------------------- DEV hook ----
        if (import.meta.env.DEV) {
            // #9784: the shared game contract — QA bots, replays and RL drive
            // the shell through window.__game like every wired title
            // (docs/GAME-SHELL.md). The Gauntlet sim underneath is shared and
            // camera-agnostic; this shell owns the pad→keys mapping.
            let cPrev = { a: false, b: false }
            exposeGame({
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                id: 'four-halls',
                method: 'stick',
                buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
                reads: ['left', 'right', 'up', 'down', 'a', 'b'],
                reset: (seed) => {
                    // Same seed domain as startPlay (#1473): the sim derives
                    // its rng from seed % 97, so the pin lands here too and
                    // reset(seed) rebuilds the SAME halls, every time.
                    gs = makeGame(((seed >>> 0) % 97) | 0, 'warrior', { levelCount: 4 })
                    gs.partnerOn = false
                    keys.l = keys.r = keys.u = keys.d = false
                    keys.swordEdge = false; keys.arrowEdge = false
                    cPrev = { a: false, b: false }
                    demoAt = 0
                    kills = 0; hurtKind = null; hurtT = 0; drainSayT = -999 // #11595 the strip re-arms on every bot run
                    watchingRef.current = false; setWatching(false) // #1637 the contract drives, not the brain
                    setMode('play')
                },
                tick: (pad) => {
                    keys.l = !!pad.left; keys.r = !!pad.right; keys.u = !!pad.up; keys.d = !!pad.down
                    // Sword/arrow are edge verbs (doFrameSim clears the edges
                    // after every tick) — one press, one swing, Gauntlet's way.
                    keys.swordEdge = !!pad.a && !cPrev.a
                    keys.arrowEdge = !!pad.b && !cPrev.b
                    cPrev = { a: !!pad.a, b: !!pad.b }
                    doFrameSim()
                },
                state: () => ({
                    tick: gs.tick, score: gs.score, done: !!gs.end,
                    seed: gs.seed, hero: gs.heroKey, level: gs.level, lives: gs.lives,
                    keys: gs.keys, gold: gs.gold, hp: gs.hero.hp,
                    x: +gs.hero.x.toFixed(2), y: +gs.hero.y.toFixed(2),
                    hash: stateHash(gs),
                }),
                canvas: () => canvas,
            })
            window.__fourHallsTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                state: () => gs,
                hash: () => stateHash(gs),
                step: (n = 1) => { for (let i = 0; i < n; i++) doSim({ left: false, right: false, fwd: false, back: false, sword: false, arrow: false }) },
                stepWith: (inp) => doSim(inp),
                setKeys: (k) => { keys.l = !!k.l; keys.r = !!k.r; keys.u = !!k.u; keys.d = !!k.d; if (k.s) keys.swordEdge = true; if (k.a) keys.arrowEdge = true },
                watching: () => watchingRef.current, // #1637 watchcheck: is the prover walking the halls?
                plan: (seed = 0, opts) => plan(seed, { levelCount: 4, ...opts }),
                decide: (s) => decide(s || gs),
                restart: () => { gs = makeGame(0, 'warrior', { levelCount: 4 }) },
                startHero: (hk) => startPlay(hk),
                events: () => evLog,
                probe: () => ({
                    tick: gs.tick, screen: screenRef.current, score: gs.score, lives: gs.lives, level: gs.level, keys: gs.keys, gold: gs.gold,
                    hash: stateHash(gs),
                    hero: { x: gs.hero.x, y: gs.hero.y, a: gs.hero.a, hp: gs.hero.hp, deadT: gs.hero.deadT },
                    monsters: gs.monsters.map((m) => ({ kind: m.kind, x: m.x, y: m.y, hp: m.hp })),
                    gens: gs.gens.map((g) => ({ alive: g.alive, hp: g.hp })),
                    items: gs.items.filter((i) => !i.taken).map((i) => i.t),
                    deathSpawned: gs.deathSpawned, end: gs.end,
                }),
                gameTime: () => gs.tick / 60,
            }
            mountDbg({
                title: 'FOUR HALLS',
                getState: () => [
                    `${gs.levelData.name} hp ${gs.hero.hp}/${gs.hero.maxHp} lives ${gs.lives} keys ${gs.keys} gold ${gs.gold} score ${gs.score}`,
                    `hero ${gs.hero.x.toFixed(2)},${gs.hero.y.toFixed(2)} a ${gs.hero.a.toFixed(2)} deadT ${gs.hero.deadT} death ${gs.deathSpawned ? 'walks' : 'sleeps'}`,
                    gs.monsters.map((m) => `${m.kind}@${m.x.toFixed(1)},${m.y.toFixed(1)} h${m.hp}`).join('\n') || 'halls are quiet',
                    gs.gens.map((g) => `gen ${g.alive ? 'spawning' : 'dead'} hp${g.hp}`).join(' '),
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => { const r = plan(gs.seed, { hero: gs.heroKey, maxTicks: 40000 }); return r.won ? `fresh sim still winnable (deaths ${r.deaths})` : 'fresh sim NOT winnable' } },
                    { label: 'kill all', run: () => { gs.monsters = []; return 'cleared (cheat)' } },
                    { label: 'give key', run: () => { gs.keys++; return `keys ${gs.keys}` } },
                    { label: 'summon death', run: () => { gs.deathSpawned = true; gs.monsters.push({ id: gs._nextId++, kind: 'death', x: gs.hero.x + 4, y: gs.hero.y, hp: MONSTERS.death.hp, atkT: 0, castT: 0, path: [], repathT: 0, drainT: 0 }); return 'DEATH WALKS' } },
                ],
            })
        }

        last = performance.now()
        raf = requestAnimationFrame(frame)
        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: gs.tick, score: gs.score, done: !!gs.end, seed: gs.seed, hero: gs.heroKey, level: gs.level }))
        return () => {
            unexposeFeedbackState()
            unexposeGame() // #1711: safe every build — clears the armed capture outside DEV too
            cancelAnimationFrame(raf)
            if (canvas.parentNode === wrap) wrap.removeChild(canvas)
            window.removeEventListener('keydown', onKeyDown)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('virtualcontrols', onPad)
            if (import.meta.env.DEV) { unmountDbg(); delete window.__fourHallsTest }
        }
    }, [setMode])

    useEffect(() => { pausedRef.current = paused }, [paused])

    const entry = GAMES.find((g) => g.label === 'FOUR HALLS')

    return (
        <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#05050c] select-none">
            {/* #13205 scout r2: the house --shell-h height cap (TidyBot/GravelYard family,
                same 4:3 shape). A width-driven box ran 720x540 CSS inside a 390px landscape
                shell — the top of the view and the whole bottom HUD row cropped off-screen.
                The -64px clears the SCORE/MAZE/LIVES strip that rides below the stage. */}
            <div ref={stageRef} className="relative aspect-[320/240] shadow-[0_0_40px_rgba(224,58,58,0.25)]" style={{ width: 'min(100%, 720px, calc((var(--shell-h) - 64px) * 4 / 3))' }} />
            <div className="flex gap-6 mt-2 text-[11px] font-mono tracking-widest text-[#8fa3d8]">
                <span>SCORE <span ref={setHud('score')} className="text-[#ffd23f]">000000</span></span>
                <span>MAZE <span ref={setHud('level')} className="text-[#e9f7ff]">1/4</span></span>
                <span>LIVES <span ref={setHud('lives')} className="text-[#ff5d5d]">3</span></span>
            </div>
            <VirtualControls
                visible={screen === 'play' && !paused}
            />
            {paused && <PauseOverlay game={entry} onResume={() => setPaused(false)} />}
            {/* #1637 WATCH — the proven maze brain walks the hero; any input takes over. */}
            {screen === 'play' && watching && (
                <WatchToast className="z-50" />
            )}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
        </div>
    )
}

export default FourHallsGame
