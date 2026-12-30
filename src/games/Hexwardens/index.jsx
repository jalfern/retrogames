// HEXWARDENS — turn-based hex tactics. Three seeded missions — slay the
// general, hold the ford, escort the cart — against three armies on a field
// of stone, groves, ruins, marsh and fog.
//
// Shell: one fixed-timestep rAF loop (FIXED_DT = 1000/60), canvas painted by
// art.js, all game logic in sim.js (pure, seeded, Node-importable). Attract
// mode is brain-vs-brain self-play through autoStep — the same driver
// hexwardenscheck graduates on. Input: pad/keys drive a hex cursor (row/col
// based), A confirms (select → move → strike → wait), B cancels then ends
// the turn; touch taps call tapAt() (cursor jump + confirm, no tapStart —
// the game owns its pointer, ArenaArchery pattern).
import { useCallback, useEffect, useRef, useState } from 'react'
import { GAMES } from '../../config/games'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import {
    exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery,
} from '../../utils/gameContract'
import { PRESS, MESSAGES } from './attract.js'
import {
    makeGame, step, autoStep, endTurnNow, tapAt, stateHash, hexDist, key,
    ledgerRows, cornered, bleeds, tolls, unitAt,
    COLS, ROWS, CLASSES,
} from './sim.js'
import { VIEW_W, VIEW_H, MAP_EXTENT, makeFx, consumeEvents, paint, hitTest, hexCenter } from './art.js'

const SIM_MS = 1000 / 60
const DEMO_BEAT = 26          // ticks between self-play unit actions in attract
// #12642 — the portrait field crop. A phone-portrait stage is too narrow for
// the 480x344 table to read: it letterboxes into a 280px band on 844px of
// glass and the board never grows (gap hexwardens#0). The crop view renders
// a PORTRAIT canvas (480 x VIEW_H_P) showing a zoomed crop of the field —
// hexes ~2x the band's scale — with a camera that auto-follows the cursor
// and punches in on battle events. Every landscape stage keeps the classic
// view law byte-for-byte (view = null). sim.js never sees a byte: the
// camera is view-side state only.
const PORTRAIT_ASPECT = 1.15  // stage h/w above this = portrait crop
const PORTRAIT_ZOOM = 2       // hex scale inside the crop
const VIEW_H_P = Math.round((MAP_EXTENT.y1 - MAP_EXTENT.y0) * PORTRAIT_ZOOM + 40)
const MAP_CY = (MAP_EXTENT.y0 + MAP_EXTENT.y1) / 2   // the crop shows the full map height: no vertical pan
// The mission HUD line: name + live progress against the objective law.
const missionProgress = (g) => {
    const o = g.mission && g.mission.objective
    if (!o) return ''
    if (o.kind === 'slay') {
        const gen = g.units.find((u) => u.side === 1 && u.cls === 'general')
        return gen && !gen.alive ? 'GENERAL SLAIN' : 'SLAY THE GENERAL'
    }
    if (o.kind === 'survive') return `HOLD ${Math.min(g.turn, o.turns)}/${o.turns}`
    if (o.kind === 'escort') {
        const cart = g.units.find((u) => u.side === 0 && u.cls === o.cls)
        if (!cart || !cart.alive) return 'CART LOST'
        const d = hexDist(cart.c, cart.r, g.mission.exit.c, g.mission.exit.r)
        return d === 0 ? 'AT THE SHRINE' : `CART ${d} OUT`
    }
    return ''
}
const KEYMAP = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    Space: 'a', KeyZ: 'a', KeyJ: 'a',
    KeyX: 'b', KeyB: 'b', Enter: 'b',
}
const KEY_SET = new Set([...Object.keys(KEYMAP), 'KeyP'])

export default function HexwardensGame() {
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [ledgerOpen, setLedgerOpen] = useState(false)

    const stageRef = useRef(null)
    const rootRef = useRef(null)
    const screenRef = useRef('attract')
    const pausedRef = useRef(false)
    const ledgerOpenRef = useRef(false)
    const bedLevelRef = useRef(1)   // #12302: the bed's play-phase level (1 player, 0.5 CPU-thought); pause rides on top
    const overAtRef = useRef(0)
    const endBtnRef = useRef(null)
    const apiRef = useRef({})
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false; audioController.setMusicLevel(bedLevelRef.current) }, [])

    useEffect(() => {
        const stage = stageRef.current
        const canvas = document.createElement('canvas')
        canvas.width = VIEW_W
        canvas.height = VIEW_H
        canvas.style.imageRendering = 'pixelated'
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        stage.appendChild(canvas)

        let gs = null            // the live game
        let demoG = null         // attract self-play game
        let fx = makeFx()
        let demoFx = makeFx()
        let demoSeed = (Math.random() * 0x7fffffff) | 0
        let demoBeat = 0, demoWait = 0
        const held = new Set()   // pad names: left/right/up/down/a/b
        let raf = 0, last = 0, acc = 0
        // #12642 — the crop camera. crop flips in resize(); cam is the eased
        // center in logical view space (y is fixed — the crop shows the full
        // map height); camAction is the last battle's hex, visited before the
        // camera settles back to the cursor.
        let crop = false
        let cam = { x: VIEW_W / 2, y: MAP_CY }
        let camAction = null
        const camRange = () => {
            const visW = VIEW_W / PORTRAIT_ZOOM
            const lo = MAP_EXTENT.x0 + visW / 2, hi = MAP_EXTENT.x1 - visW / 2
            return hi > lo ? [lo, hi] : [(MAP_EXTENT.x0 + MAP_EXTENT.x1) / 2, (MAP_EXTENT.x0 + MAP_EXTENT.x1) / 2]
        }
        // a move or a strike puts the camera's visit list one hex ahead: the
        // player sees the fight happen, not just its receipt.
        const markAction = (g, events) => {
            if (!crop) return
            for (const ev of events) {
                if (ev.type !== 'move' && ev.type !== 'attack') continue
                const at = ev.to || ev.at
                if (!at) continue
                camAction = { x: hexCenter(g, at[0], at[1]).x, t: performance.now() }
            }
        }

        const setMode = (s) => { screenRef.current = s; setScreen(s) }

        // Rung 15: the WAR LEDGER — the human-side grudge memory, readable.
        // gs.grudge[0] is stamped in human games (the rung-7 law) but only
        // the CPU brain ever read it; the ledger is the reader for the human
        // half (the rung-9 CPU-only-law gap answered: the memory becomes
        // readable, the pursuit stays in the human's hands). DOM panel, rows
        // rebuilt only when the content signature changes — the same
        // direct-DOM discipline as the HUD strip.
        let ledgerSig = ''
        // #6553 items 1–2 — banner state machine. lastBanner: null = this
        // game's banner state not observed yet (the first read never stings);
        // flashBanner: set on a transition with the ledger open, consumed by
        // the banner DOM it pulses. Both reset on every new game.
        let lastBanner = null
        let flashBanner = false
        const toggleLedger = () => {
            ledgerOpenRef.current = !ledgerOpenRef.current
            setLedgerOpen(ledgerOpenRef.current)
            ledgerSig = ''
        }
        const closeLedger = () => {
            ledgerOpenRef.current = false
            setLedgerOpen(false)
            ledgerSig = ''
        }
        // #6553 item 2 — one beat of flash on a banner state change: the
        // sting's visual twin, a WAAPI opacity pulse (no CSS, one iteration,
        // consumed by the banner it lands on). A 480 ms fade-in reads at
        // 1280x720 and at phone size — a beat, not a shimmer.
        const pulseBanner = (b) => {
            if (!flashBanner || typeof b.animate !== 'function') return
            b.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 480, easing: 'ease-out' })
        }
        const syncLedger = () => {
            const h = hudRef.current
            if (screenRef.current === 'play' && gs && h.ledgerBtn) {
                const hot = ledgerRows(gs, 0).filter((x) => x.w > 0).length
                h.ledgerBtn.textContent = hot ? `LEDGER ·${hot}` : 'LEDGER'
            }
            // Rung 16/17: the floor — when the squad is cornered or bleeding,
            // the ledger says so: this side's grief does not cool. The corner
            // is the rung-16 door (one blade left); the bleed is the rung-17
            // door (down two bodies). Cornered takes the banner when both hold.
            // Rung 18: the toll — when the field is nearly spent and the squad
            // is NOT on the floor, the ledger says so too: grief releases fast
            // (the window compresses). The floor banners take precedence —
            // the toll never reads a burning side.
            // Computed ABOVE the panel guard on purpose — #6553 item 1: the
            // sting hears a banner state TRANSITION even with the ledger shut
            // ("legible without eyes on the panel"), and only on the change:
            // the sig below re-renders on any row move and must stay silent.
            const live = screenRef.current === 'play' && !!gs && !gs.end
            const isCornered = live && cornered(gs, 0)
            const isBleeding = live && bleeds(gs, 0)
            const onFloor = isCornered || isBleeding // 7082: on the floor the grudge never cools
            const isTolling = live && !onFloor && tolls(gs)
            if (live) {
                const bkey = isCornered || isBleeding ? 'floor' : isTolling ? 'toll' : ''
                if (lastBanner !== null && bkey && bkey !== lastBanner) {
                    if (bkey === 'toll') {
                        // the bell: struck sines, fundamental + octave shimmer.
                        // Grief RELEASES, so the toll rises clean and stays off
                        // the grudge sting's 98 Hz sawtooth growl.
                        audioController.playTone(196, 0.6, 'sine', 0.05)
                        audioController.playTone(392, 0.35, 'sine', 0.018, 0.02)
                    } else {
                        // the floor door: a falling triangle call over a low
                        // mark — grief does not cool, so the motif descends.
                        audioController.playSweep(196, 131, 0.28, 'triangle', 0.05)
                        audioController.playTone(104, 0.2, 'sawtooth', 0.035, 0.09)
                    }
                    if (ledgerOpenRef.current) flashBanner = true
                }
                lastBanner = bkey
            }
            const box = h.ledger
            if (!box || !ledgerOpenRef.current || screenRef.current !== 'play' || !gs) return
            const rows = ledgerRows(gs, 0)
            // #6421 — the other half of the ledger: what the CPU remembers of
            // the player. ledgerRows(gs, 1) is the same reader at the other
            // side, but the fog differs — a row's sight is the CPU's own view,
            // which the human cannot see, so side-1 rows render no position,
            // no trail, no sight tag: only WHICH of the player's units the
            // enemy keeps, how deep (n) and how hot (same fade window).
            const cpuRows = ledgerRows(gs, 1)
            const sig = `${gs.turn}|${isCornered ? 1 : 0}|${isBleeding ? 1 : 0}|${isTolling ? 1 : 0}|${rows.map((x) => `${x.id}:${x.n}:${x.w.toFixed(1)}:${x.age}:${x.seen ? 1 : 0}:${x.alive ? 1 : 0}:${x.trail ? x.trail.age : 'x'}`).join(';')}|${cpuRows.map((x) => `${x.id}:${x.n}:${x.w.toFixed(1)}:${x.age}:${x.alive ? 1 : 0}`).join(';')}`
            if (sig === ledgerSig) return
            ledgerSig = sig
            box.textContent = ''
            if (isCornered || isBleeding) {
                const b = document.createElement('div')
                b.className = 'mb-2 text-rose-300 font-bold'
                b.textContent = isCornered
                    ? 'LAST STAND — the grief does not cool'
                    : 'THE BLEED — the grief does not cool'
                pulseBanner(b)
                box.appendChild(b)
            } else if (isTolling) {
                const b = document.createElement('div')
                b.className = 'mb-2 text-emerald-300 font-bold'
                b.textContent = 'THE TOLL — the grief releases'
                pulseBanner(b)
                box.appendChild(b)
            }
            flashBanner = false
            if (!rows.length && !cpuRows.length) {
                const p = document.createElement('div')
                p.className = 'text-white/40'
                p.textContent = 'the field has not bled — no remembered killers'
                box.appendChild(p)
                return
            }
            if (rows.length) for (const row of rows) {
                const div = document.createElement('div')
                div.className = `mb-1.5${row.w > 0 ? '' : ' opacity-50'}`
                // #6553 item 3 — every tag is its own nowrap span: the line
                // wraps BETWEEN tags, never mid-tag, at the w-48 panel width;
                // the countdown (the one number the player acts on) carries
                // the banner's own colour — emerald under the toll, rose when
                // hot — so it pops out of the row instead of blending in.
                const tags = []
                if (!row.alive) tags.push({ t: 'SLAIN', cls: 'text-white/40' })
                else {
                    if (row.seen) tags.push({ t: 'IN SIGHT', cls: 'text-sky-200/70' })
                    if (row.w > 0) tags.push({ t: onFloor ? 'HOLDING' : `${isTolling ? 'TOLL' : 'HOT'} ${row.window - row.age}t`, cls: isTolling ? 'text-emerald-300' : 'text-rose-300' })
                    else if (!row.seen) tags.push({ t: 'COOLED', cls: 'text-white/40' })
                }
                const head = document.createElement('div')
                head.className = row.alive ? 'text-amber-100 font-bold' : 'text-emerald-300 font-bold'
                head.textContent = `×${row.n} ${(CLASSES[row.cls] || {}).name || '?'}`
                for (const tag of tags) {
                    const sep = document.createElement('span')
                    sep.className = 'text-white/30'
                    sep.textContent = ' ·'
                    const sp = document.createElement('span')
                    sp.className = `whitespace-nowrap pl-1 ${tag.cls}`
                    sp.textContent = tag.t
                    head.appendChild(sep)
                    head.appendChild(sp)
                }
                div.appendChild(head)
                const sub = document.createElement('div')
                sub.className = 'text-white/50'
                if (!row.alive) sub.textContent = 'the blade answered'
                else if (row.seen) sub.textContent = `at (${row.c},${row.r})`
                else if (row.trail) sub.textContent = `last seen (${row.trail.c},${row.trail.r}) · ${row.trail.age}t ago`
                else sub.textContent = 'trail lost'
                div.appendChild(sub)
                box.appendChild(div)
            }
            // the enemy's half — which of the player's units the CPU keeps
            if (cpuRows.length) {
                // The toll is field-wide, but the floor (cornered/bleeding)
                // is per-side: the enemy's window only compresses while the
                // enemy is NOT on the floor — the same duality the side-0
                // banner reads, for the enemy's half (rung 18's own law).
                const isCornered1 = cornered(gs, 1)
                const isBleeding1 = bleeds(gs, 1)
                const onFloor1 = isCornered1 || isBleeding1 // 7082: on the floor the grudge never cools
                const isTolling1 = !onFloor1 && tolls(gs)
                const divider = document.createElement('div')
                divider.className = 'mt-2 pt-2 border-t border-white/20 text-white/60 font-bold text-[9px] tracking-wider'
                divider.textContent = 'THE ENEMY REMEMBERS YOU'
                box.appendChild(divider)
                for (const row of cpuRows) {
                    const div = document.createElement('div')
                    div.className = `mb-1.5${row.w > 0 ? '' : ' opacity-50'}`
                    const head = document.createElement('div')
                    head.className = row.alive ? 'text-amber-100 font-bold' : 'text-emerald-300 font-bold'
                    const tags = []
                    if (!row.alive) tags.push({ t: 'SLAIN', cls: 'text-white/40' })
                    else if (row.w > 0) tags.push({ t: onFloor1 ? 'HOLDING' : `${isTolling1 ? 'TOLL' : 'HOT'} ${row.window - row.age}t`, cls: isTolling1 ? 'text-emerald-300' : 'text-rose-300' })
                    else tags.push({ t: 'COOLED', cls: 'text-white/40' })
                    head.textContent = `×${row.n} ${(CLASSES[row.cls] || {}).name || '?'}`
                    for (const tag of tags) {
                        const sep = document.createElement('span')
                        sep.className = 'text-white/30'
                        sep.textContent = ' ·'
                        const sp = document.createElement('span')
                        sp.className = `whitespace-nowrap pl-1 ${tag.cls}`
                        sp.textContent = tag.t
                        head.appendChild(sep)
                        head.appendChild(sp)
                    }
                    div.appendChild(head)
                    const sub = document.createElement('div')
                    sub.className = 'text-white/50'
                    sub.textContent = !row.alive
                        ? 'a fallen blade, kept in memory'
                        : row.w > 0
                            ? 'the enemy remembers this blade'
                            : 'held, then forgotten'
                    div.appendChild(sub)
                    box.appendChild(div)
                }
            }
        }

        const newDemo = () => {
            demoSeed = (Math.imul(demoSeed, 1664525) + 1013904223) >>> 0
            demoG = makeGame(demoSeed || 1)
            demoFx = makeFx()
            demoBeat = 0; demoWait = 0
        }

        const startPlay = (seed) => {
            const s = (seed >>> 0) || seedFromQuery() || ((Math.random() * 0x7fffffff) | 0)
            gs = makeGame(s)
            fx = makeFx()
            held.clear()
            setEnd(null)
            closeLedger()
            lastBanner = null; flashBanner = false   // #6553: a new game never stings on first read
            setMode('play')
            audioController.playSweep(330, 523, 0.16, 'triangle', 0.07)
            audioController.startMusic('hexwardens')   // #12302: the bed hums under the thinking silence
            bedLevelRef.current = 1
            audioController.setMusicLevel(1)
        }

        const endGame = () => {
            overAtRef.current = performance.now()
            audioController.stopMusic()   // #12302: the bed retires with the field
            setEnd({
                result: gs.end, score: gs.score, turn: gs.turn,
                mission: gs.mission ? gs.mission.name : '',
                line: gs.mission ? (gs.end === 'win' ? gs.mission.winLine : gs.mission.loseLine) : '',
            })
            setMode('over')
            if (gs.end === 'win') {
                [523, 659, 784, 1047].forEach((f, i) => audioController.playTone(f, 0.14, 'square', 0.07, i * 0.13))
            } else {
                audioController.playSweep(300, 90, 0.6, 'sawtooth', 0.08)
            }
        }

        // Bridge for the END TURN button: the effect owns `gs`, the JSX cannot.
        apiRef.current.endTurn = () => {
            if (gs && screenRef.current === 'play' && !gs.end) endTurnNow(gs)
        }
        // Same bridge for the ledger's buttons (the panel JSX lives outside the effect).
        apiRef.current.toggleLedger = () => toggleLedger()
        apiRef.current.closeLedger = () => closeLedger()

        // event → sound (events are drained by consumeEvents right after).
        // The grudge-episode dedup lives on `fx` (#6504 item 1): a sting per
        // (hunter, prey) episode, not per hunt-step — the pack can walk a
        // trail for several turns and one cry is the telegraph, an alarm is noise.
        const eventSounds = (events) => {
            for (const ev of events) {
                if (ev.type === 'select') audioController.playTone(660, 0.05, 'square', 0.05)
                else if (ev.type === 'move') {
                    // #6553 fold-in (#6504 item 3): marsh entry bogs the feet
                    // (the 2-cost law) — the step lands with a wet lowpassed
                    // murmur instead of the dry scuff, so the terrain reads by
                    // ear as well as on the board.
                    const tk = gs && gs.tiles[key(ev.to[0], ev.to[1])]
                    if (tk && tk.terr === 'marsh') audioController.playFilteredNoise(0.09, 0.06, 420)
                    else audioController.playNoise(0.05, 0.05)
                }
                else if (ev.type === 'attack') {
                    const cpu = !!ev.cpu
                    audioController.playNoise(0.07, cpu ? 0.09 : 0.12)
                    audioController.playTone(cpu ? 130 : 175, 0.07, 'sawtooth', 0.09)
                    if (ev.killed) {
                        audioController.playSweep(420, 70, 0.28, 'sawtooth', 0.09)
                        // #6553 fold-in (#6504 item 3): the rung-7 stamp — a
                        // dead enemy opens a grudge page, and by construction
                        // nothing sounded it. The player's kills are the ones
                        // that stamp this side's book, so the mark rides the
                        // kill: one dry tick after the sweep's tail, quiet
                        // enough to sit under it.
                        if (!ev.cpu) audioController.playTone(660, 0.04, 'sine', 0.022, 0.3)
                    }
                    else if (ev.counter) audioController.playTone(240, 0.05, 'square', 0.05, 0.07)
                } else if (ev.type === 'turn') {
                    if (ev.side === 0) audioController.playSweep(330, 494, 0.14, 'triangle', 0.055)
                    else audioController.playSweep(220, 165, 0.16, 'triangle', 0.055)
                    // #12302: the bed thins while the CPU thinks and fills back
                    // for the player's turn — the hum follows whose table it is.
                    bedLevelRef.current = ev.side === 1 ? 0.5 : 1
                    if (!pausedRef.current) audioController.setMusicLevel(bedLevelRef.current)
                } else if (ev.type === 'heal') {
                    audioController.playSweep(520, 784, 0.12, 'sine', 0.04)
                } else if (ev.type === 'denied') {
                    // #6944 item 5 — the refusal speaks: a dry low click, the
                    // cursor tick's graver cousin. A confirm outside reach is
                    // an answer, not a dead input.
                    audioController.playTone(110, 0.06, 'square', 0.045)
                } else if (ev.type === 'grudge') {
                    // one sting per hunt episode: new hunter, new prey, or a
                    // gap ≥ the grudge's own fade clock (a cooled grudge that
                    // re-ignites is a new episode). `stung` tells consumeEvents
                    // to light the trail tile with the matching ember.
                    const prev = fx.grudge.get(ev.id)
                    const fresh = !prev || prev.prey !== ev.prey || ev.turn - prev.turn >= 6
                    fx.grudge.set(ev.id, { prey: ev.prey, turn: ev.turn, stung: fresh })
                    if (fresh) {
                        audioController.playTone(98, 0.22, 'sawtooth', 0.055)
                        audioController.playSweep(196, 62, 0.3, 'sawtooth', 0.045, null, 0.06)
                    }
                }
            }
        }

        const doFrameSim = () => {
            const sc = screenRef.current
            if (sc === 'attract') {
                if (!demoG) { newDemo(); return }
                if (demoG.end) { if (++demoWait > 150) newDemo(); return }
                if (++demoBeat >= DEMO_BEAT) {
                    demoBeat = 0
                    autoStep(demoG)
                    markAction(demoG, demoG.events)   // #12642: the attract camera visits the fight
                    demoG.events.length = 0
                }
                return
            }
            if (sc !== 'play' || !gs) return
            if (gs.end) { endGame(); return }   // an external driver (the auto hook) ended it
            const pad = {
                left: held.has('left'), right: held.has('right'),
                up: held.has('up'), down: held.has('down'),
                a: held.has('a'), b: held.has('b'),
            }
            const curBefore = `${gs.cursor.c}:${gs.cursor.r}`
            step(gs, pad)
            if (gs.phase === 'player' && curBefore !== `${gs.cursor.c}:${gs.cursor.r}`) {
                audioController.playTone(880, 0.02, 'square', 0.022)
            }
            eventSounds(gs.events)
            markAction(gs, gs.events)   // #12642: before the drain — the camera hears the same events
            consumeEvents(fx, gs, performance.now())
            if (gs.end) endGame()
        }

        const syncHud = () => {
            const g = screenRef.current === 'attract' ? demoG : gs
            const h = hudRef.current
            if (!g) return
            if (h.turn) h.turn.textContent = `TURN ${g.turn}`
            if (h.phase) {
                h.phase.textContent = g.end ? (g.end === 'win' ? 'VICTORY' : 'DEFEAT')
                    : g.phase === 'player' ? 'YOUR TURN' : g.phase === 'cpu' ? 'ENEMY TURN' : ''
                h.phase.style.color = g.end ? (g.end === 'win' ? '#ffd23e' : '#e5484d')
                    : g.phase === 'player' ? '#ffd23e' : '#e5484d'
            }
            if (h.score) h.score.textContent = `SCORE ${g.score}`
            if (h.mission) h.mission.textContent = g.mission ? `${g.mission.name} · ${missionProgress(g)}` : ''
            if (h.squad) {
                const alive = (side) => g.units.filter((u) => u.alive && u.side === side).length
                const squadMax = g.squadMax || 4, armyMax = g.armyMax || 5
                h.squad.textContent = `${'▮'.repeat(alive(0))}${'▯'.repeat(Math.max(0, squadMax - alive(0)))} vs ${'▮'.repeat(alive(1))}${'▯'.repeat(Math.max(0, armyMax - alive(1)))}`
            }
            if (endBtnRef.current) {
                endBtnRef.current.style.display =
                    screenRef.current === 'play' && !gs?.end && gs?.phase === 'player' ? '' : 'none'
            }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                if (contractHoldsLoop()) acc = 0   // contract drives: rAF paints, never steps
                else { acc += ft; while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS } }
            }
            const sc = screenRef.current
            const g = sc === 'attract' ? demoG : gs
            // #12642 — the crop camera: it visits the last battle, then
            // settles onto the cursor, eased. Landscape has no camera — the
            // classic view law paints with view = null, byte for byte.
            let view = null
            if (crop && g) {
                const [lo, hi] = camRange()
                let tx
                if (camAction && ts - camAction.t < 1500) tx = camAction.x
                else tx = hexCenter(g, g.cursor.c, g.cursor.r).x
                tx = Math.max(lo, Math.min(hi, tx))
                cam.x += (tx - cam.x) * Math.min(1, ft / 260)
                cam.y = MAP_CY
                view = { w: VIEW_W, h: VIEW_H_P, zoom: PORTRAIT_ZOOM, x: cam.x, y: cam.y }
            }
            if (g) paint(ctx, g, sc === 'attract' ? demoFx : fx, ts, view)
            syncHud()
            syncLedger()
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question' || code === 'KeyP') {
                pausedRef.current = !pausedRef.current
                setPaused(pausedRef.current)
                // #12302: the bed steps back while the help reads (#3047's law)
                audioController.setMusicLevel(pausedRef.current ? 0.15 : bedLevelRef.current)
                return
            }
            if (KEY_SET.has(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current < 900) return
                if (e.code === 'KeyR' || e.code === 'Enter') { startPlay(); return }
                setMode('attract')
                return
            }
            if (pausedRef.current) return
            if (e.code === 'KeyL') { toggleLedger(); return }   // rung 15: the war ledger (not a pad verb)
            const verb = KEYMAP[e.code]
            if (verb) held.add(verb)
        }
        const onUp = (e) => { const verb = KEYMAP[e.code]; if (verb) held.delete(verb) }
        // #12302 — the touch strike is foreseen, not committed blind. A phone
        // tap has no hover, so the desktop law (the cursor rides the deal/take
        // plate, A commits) had no phone twin: one tap on an in-range enemy
        // committed the fight unseen and a mis-tap was an irreversible trade in
        // fog. Touch now ARMS the strike — the first tap on an in-range enemy
        // only rides the cursor there (the preview plate reads under it); a
        // second tap on the SAME hex commits. Mouse and keys keep the one-step
        // law byte-for-byte: hover, or a held cursor, precedes their click.
        const strikeArm = { c: -1, r: -1 }
        const wouldStrike = (c, r) => {
            if (!gs || !gs.sel) return false
            const me = gs.units.find((x) => x.id === gs.sel.id)
            if (!me || !me.alive) return false
            const u = unitAt(gs, c, r)
            if (!u || !u.alive || u.side !== 1) return false
            const [lo, hi] = CLASSES[me.cls].rng
            const d = hexDist(me.c, me.r, u.c, u.r)
            return d >= lo && d <= hi
        }
        // #6608: the one board-tap pipeline. The canvas handler and the window
        // gap-route below both funnel through here, so a tap behaves the same
        // wherever it lands (same hit-test, sound, events, end-check).
        const tapBoardAt = (clientX, clientY, pointerType) => {
            if (screenRef.current !== 'play' || pausedRef.current || !gs || gs.end) return
            const rect = canvas.getBoundingClientRect()
            // #12642: canvas.height is the internal height in BOTH view laws
            // (480x344 classic, 480xVIEW_H_P crop) — the mapping is the same
            // shape, and the crop then inverts through the camera so a tap
            // lands on the hex the eye sees, not the hex the frame would.
            const x = ((clientX - rect.left) * VIEW_W) / rect.width
            const y = ((clientY - rect.top) * canvas.height) / rect.height
            const lx = crop ? (x - VIEW_W / 2) / PORTRAIT_ZOOM + cam.x : x
            const ly = crop ? (y - VIEW_H_P / 2) / PORTRAIT_ZOOM + cam.y : y
            const hex = hitTest(gs, lx, ly)
            if (hex) {
                audioController.playTone(520, 0.03, 'square', 0.035)
                // #12302: a touch tap on an in-range enemy arms first — the
                // cursor rides there and the deal/take plate reads, no commit;
                // the second tap on the same hex is the strike.
                if (pointerType === 'touch' && wouldStrike(hex.c, hex.r) &&
                    !(strikeArm.c === hex.c && strikeArm.r === hex.r)) {
                    gs.cursor.c = hex.c; gs.cursor.r = hex.r
                    strikeArm.c = hex.c; strikeArm.r = hex.r
                    return
                }
                strikeArm.c = -1; strikeArm.r = -1
                tapAt(gs, hex.c, hex.r)
                eventSounds(gs.events)
                markAction(gs, gs.events)   // #12642: a tap-driven fight visits the camera too
                consumeEvents(fx, gs, performance.now())
                if (gs.end) endGame()
            }
        }
        const onWindowPointer = (e) => {
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(); return }
            if (sc === 'over') {
                if (performance.now() - overAtRef.current > 900) setMode('attract')
                return
            }
            // #6608: on touch viewports the pad bar covers the bottom board row,
            // and a tap in its transparent gap lands on the bar container itself
            // (data-vc="1"), never the canvas — so the bottom row was untappable.
            // Route those taps to the board. Real pad buttons carry their own
            // data-vc and stay pad verbs; canvas taps are not inside [data-vc],
            // so the canvas handler owns them and this never double-fires.
            if (sc === 'play') {
                const t = e.target
                if (t && t.closest && t.closest('[data-vc]')?.dataset.vc === '1') {
                    tapBoardAt(e.clientX, e.clientY, e.pointerType)
                }
            }
        }
        const onCanvasPointer = (e) => { tapBoardAt(e.clientX, e.clientY, e.pointerType) }

        window.addEventListener('keydown', onDown)
        window.addEventListener('keyup', onUp)
        window.addEventListener('pointerdown', onWindowPointer)
        canvas.addEventListener('pointerdown', onCanvasPointer)

        const resize = () => {
            const r = stage.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #12642 — portrait gets the crop view law: a portrait canvas
            // (480 x VIEW_H_P) showing a zoomed crop of the field, top-aligned
            // under the HUD strip with the turn buttons right below it (the
            // pad bar keeps the bottom band; #6608's gap route still owns taps
            // over the field's last row). Every other stage keeps the classic
            // law: fit 480x344, letterbox band, #12292 anchors.
            crop = r.height > r.width * PORTRAIT_ASPECT
            const vh = crop ? VIEW_H_P : VIEW_H
            if (canvas.width !== VIEW_W || canvas.height !== vh) {
                canvas.width = VIEW_W
                canvas.height = vh
            }
            const s = crop
                ? Math.min(r.width / VIEW_W, (r.height - 92) / vh)   // 48 top strip + 44 buttons
                : Math.min(r.width / VIEW_W, r.height / vh)
            canvas.style.width = `${VIEW_W * s}px`
            canvas.style.height = `${vh * s}px`
            // #12292 scout: on a phone the field is a letterboxed band mid-
            // viewport (480x344 fitted into 390x844 => a 280px strip), while
            // the HUD strip and the two turn buttons were pinned to the
            // CONTAINER top — so they floated in the void above the board and
            // the strip collided with the shell's top-centre mark. When the
            // canvas leaves real vertical slack, anchor the strip above the
            // field and the buttons below it; a filled stage (desktop,
            // landscape phone) keeps the classic pins.
            const root = rootRef.current
            if (!root) return
            if (crop) {
                stage.style.alignItems = 'flex-start'
                stage.style.paddingTop = '48px'
                root.style.setProperty('--hud-top', '8px')
                root.style.setProperty('--btn-top', `${48 + vh * s + 8}px`)
                return
            }
            stage.style.alignItems = ''
            stage.style.paddingTop = ''
            // band = the stage leaves a REAL void (phone portrait: 564px of
            // 844). A width-bound desktop window leaves ~15% slack and the
            // classic pins still read attached — only a void re-anchors.
            const band = r.height - vh * s > r.height * 0.25
            if (band) {
                const top = (r.height - vh * s) / 2
                root.style.setProperty('--hud-top', `${Math.max(4, top - 44)}px`)
                root.style.setProperty('--btn-top', `${top + vh * s + 8}px`)
            } else {
                root.style.removeProperty('--hud-top')
                root.style.removeProperty('--btn-top')
            }
        }
        window.addEventListener('resize', resize)
        resize()
        newDemo()
        raf = requestAnimationFrame(frame)

        // #1200: production-safe feedback state — seed reported AND consumed
        exposeFeedbackState(() => ({
            seed: gs ? gs.seed : 0, score: gs ? gs.score : 0, turn: gs ? gs.turn : 0,
            phase: gs ? gs.phase : '-', end: gs ? gs.end || '' : '', tick: gs ? gs.tick : 0,
            screen: screenRef.current,
        }))

        if (import.meta.env.DEV) {
            window.__hexwardensTest = {
                ready: true,
                state: () => (gs ? {
                    tick: gs.tick, turn: gs.turn, phase: gs.phase, score: gs.score,
                    end: gs.end || '', seed: gs.seed, st: screenRef.current,
                    mission: gs.mission ? gs.mission.id : '',
                    squad: gs.units.filter((u) => u.alive && u.side === 0).length,
                    warband: gs.units.filter((u) => u.alive && u.side === 1).length,
                    grudge: gs ? [gs.grudge[0].size, gs.grudge[1].size] : null,
                    hash: stateHash(gs),
                } : { st: screenRef.current }),
                probe: () => (gs ? { turn: gs.turn, phase: gs.phase, score: gs.score, end: gs.end || '', seed: gs.seed } : {}),
                start: (seed) => startPlay(seed),
                hash: () => (gs ? stateHash(gs) : 0),
                gameTime: () => (gs ? gs.tick / 60 : 0),
                simSleep: (secs) => new Promise((res) => {
                    const target = gs ? gs.tick + Math.round(secs * 60) : 0
                    const iv = setInterval(() => {
                        if (!gs || gs.tick >= target || screenRef.current !== 'play') { clearInterval(iv); res() }
                    }, 16)
                }),
                tap: (c, r) => { if (gs && screenRef.current === 'play') tapAt(gs, c, r) },
                endTurn: () => { if (gs && screenRef.current === 'play') endTurnNow(gs) },
                // read-only position surface (#6167 audit): the input layer had
                // no way to be driven or audited with real events — a driver
                // cannot walk a cursor to a unit it cannot see. DEV-only.
                units: () => (gs ? gs.units.map((u) => ({
                    id: u.id, side: u.side, cls: u.cls, hp: u.hp, c: u.c, r: u.r,
                    alive: u.alive, acted: u.acted, moved: u.moved,
                })) : []),
                cursor: () => (gs ? { c: gs.cursor.c, r: gs.cursor.r } : null),
                sel: () => (gs && gs.sel ? { id: gs.sel.id, moved: gs.sel.moved } : null),
                hexXY: (c, r) => (gs ? hexCenter(gs, c, r) : null),
                // #12302: the sim's own range law on the harness surface — the
                // foresee leg finds an adjacent pair by the same distance the
                // strike law uses, not by pixel guesses. DEV-only.
                hexDist: (c1, r1, c2, r2) => hexDist(c1, r1, c2, r2),
                // #12642: the live crop camera (null in landscape) — the drive
                // legs map hexes to client coords through it, the same math
                // tapBoardAt inverts. DEV-only.
                view: () => (crop ? { w: VIEW_W, h: VIEW_H_P, zoom: PORTRAIT_ZOOM, x: cam.x, y: cam.y } : null),
                auto: (maxTurns = 200) => {
                    if (!gs || gs.end) return 'no live run'
                    let n = 0
                    while (!gs.end && gs.turn < maxTurns && n++ < 20000) autoStep(gs)
                    return `auto: turn ${gs.turn} end=${gs.end || '-'}`
                },
            }
            mountDbg({
                title: 'HEXWARDENS',
                getState: () => gs ? [
                    `turn=${gs.turn} phase=${gs.phase} score=${gs.score} seed=${gs.seed} end=${gs.end || '-'}`,
                    `mission=${gs.mission ? gs.mission.id : '-'} ${gs.mission ? missionProgress(gs) : ''}`,
                    `squad=${gs.units.filter((u) => u.alive && u.side === 0).map((u) => `${CLASSES[u.cls].name[0]}${u.hp}`).join(' ')} warband=${gs.units.filter((u) => u.alive && u.side === 1).map((u) => `${CLASSES[u.cls].name[0]}${u.hp}`).join(' ')}`,
                    `cursor=${gs.cursor.c},${gs.cursor.r} sel=${gs.sel ? gs.sel.id : '-'} hash=${stateHash(gs)}`,
                ] : ['no game'],
                actions: [
                    { label: 'START', run: () => { startPlay(); return 'field deployed' } },
                    { label: 'END TURN', run: () => { if (!gs || gs.end) return 'no live run'; endTurnNow(gs); return 'turn ended' } },
                    { label: 'BRAIN PLAYS OUT', run: () => window.__hexwardensTest.auto() },
                    { label: 'LEDGER ROWS', run: () => {
                        if (!gs) return 'no live run'
                        const rows = ledgerRows(gs, 0)
                        if (!rows.length) return 'empty ledger'
                        return rows.map((x) => `#${x.id} ${x.cls} ×${x.n} w${x.w.toFixed(1)} ${!x.alive ? 'slain' : x.seen ? 'in sight' : x.trail ? `trail (${x.trail.c},${x.trail.r})` : 'no trail'}`).join(' | ')
                    } },
                ],
            })
        }

        exposeGame({
            id: 'hexwardens',
            buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
            reset: (seed) => startPlay(seed >>> 0 || 1),
            tick: (pad) => {
                if (!gs) return
                if (gs.end) { gs.tick++; return }
                step(gs, pad || {})
                consumeEvents(fx, gs, performance.now())   // drains gs.events; sounds belong to the shell loop
                if (gs.end && screenRef.current === 'play') endGame()
            },
            state: () => ({
                tick: gs ? gs.tick : 0, turn: gs ? gs.turn : 0, score: gs ? gs.score : 0,
                done: gs ? !!gs.end : false, won: gs ? gs.end === 'win' : false,
                seed: gs ? gs.seed : 0, phase: gs ? gs.phase : '-',
                mission: gs && gs.mission ? gs.mission.id : '',
                squad: gs ? gs.units.filter((u) => u.alive && u.side === 0).length : 0,
                warband: gs ? gs.units.filter((u) => u.alive && u.side === 1).length : 0,
                hash: gs ? stateHash(gs) : 0,
            }),
            canvas: () => canvas,
            // snapshot/restore omitted on purpose (#391): gs.rng is a closure JSON cannot copy.
        })

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) {
                if (window.__hexwardensTest) delete window.__hexwardensTest
                unmountDbg()
                unexposeGame()
            }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('keyup', onUp)
            window.removeEventListener('pointerdown', onWindowPointer)
            canvas.removeEventListener('pointerdown', onCanvasPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            audioController.stopMusic()   // #12302: a leaving table leaves its hum behind
            canvas.remove()
        }
    }, [])

    const play = screen === 'play'

    return (
        <div ref={rootRef} className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {/* HUD strip — direct-DOM updates, no re-render per frame. The
                shared chrome pins pills in the four corners (ARCADE/FEEDBACK
                left, PAUSE/PADS/mute right, GameChrome), so the strip stays
                CENTERED and sheds its wide segments on narrow screens; END
                TURN rides the strip instead of the corner (it used to land
                on the PADS pill). */}
            <div className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}>
                {/* #12292 scout: the objective line used to be `hidden sm:inline`
                    — a phone player never saw which mission they were on or what
                    won it. The strip now wraps (mission rides its own centred
                    row under 640px) and rides --hud-top, which resize() pins
                    above the letterboxed field on phones. */}
                <div className="absolute left-3 right-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-white font-mono text-xs" style={{ top: 'var(--hud-top, 0.5rem)' }}>
                    <span ref={setHud('turn')} className="text-amber-200 font-bold">TURN 1</span>
                    <span ref={setHud('phase')} className="border border-amber-300/60 text-amber-200 px-2 py-0.5 rounded bg-black/40">YOUR TURN</span>
                    <span ref={setHud('mission')} className="text-emerald-200/70"></span>
                    <span ref={setHud('score')} className="hidden sm:inline text-white/70">SCORE 0</span>
                    <span ref={setHud('squad')} className="hidden lg:inline text-yellow-300/80">▮▮▮▮ vs ▮▮▮▮▮</span>
                </div>
                {/* END TURN rides the right edge one row BELOW the chrome's
                    PADS pill (it used to land on it); the strip itself stays
                    centered and sheds wide segments on narrow screens. */}
                {play && !paused && (
                    <button
                        ref={endBtnRef}
                        onClick={(e) => { if (apiRef.current.endTurn) apiRef.current.endTurn(); e.currentTarget.blur() }}
                        className="absolute z-50 font-mono text-xs font-bold px-3 py-1.5 rounded border border-amber-300/70 text-amber-200 bg-black/60 pointer-events-auto"
                        style={{ top: 'var(--btn-top, calc(6.75rem + var(--sat, 0px)))', right: 'calc(0.75rem + var(--sar, 0px))' }}
                    >
                        END TURN
                    </button>
                )}
                {/* Rung 15: the WAR LEDGER — mirrors END TURN on the LEFT edge
                    (the right sheet stays END TURN's), badge carries the hot
                    count. KeyL toggles it; the panel rides the left sheet and
                    never covers the right-side chrome. */}
                {play && !paused && (
                    <button
                        ref={setHud('ledgerBtn')}
                        onClick={(e) => { if (apiRef.current.toggleLedger) apiRef.current.toggleLedger(); e.currentTarget.blur() }}
                        className="absolute z-50 font-mono text-xs font-bold px-3 py-1.5 rounded border border-amber-300/70 text-amber-200 bg-black/60 pointer-events-auto"
                        style={{ top: 'var(--btn-top, calc(6.75rem + var(--sat, 0px)))', left: 'calc(0.75rem + var(--sal, 0px))' }}
                    >
                        LEDGER
                    </button>
                )}
                {play && !paused && ledgerOpen && (
                    <div className="absolute z-40 top-36 bottom-28 left-2 w-48 sm:w-56 rounded border border-amber-300/40 bg-black/80 p-2 font-mono text-[10px] leading-snug pointer-events-auto overflow-y-auto">
                        <div className="text-amber-200 font-bold tracking-wider">WAR LEDGER</div>
                        <div className="text-white/40 mb-2">what the field keeps — both ways</div>
                        <div ref={setHud('ledger')} />
                        <button
                            onClick={(e) => { if (apiRef.current.closeLedger) apiRef.current.closeLedger(); e.currentTarget.blur() }}
                            className="mt-2 text-white/60 hover:text-white border border-white/20 rounded px-2 py-0.5"
                        >
                            CLOSE · L
                        </button>
                    </div>
                )}
            </div>

            {screen === 'attract' && (
                /* #1748: the rotate hint's card lands dead-center on phone
                   portrait — the same spot this marquee lives. Hide the
                   centered copy while the hint is set (ArenaArchery/Myst). */
                <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-center px-6 pointer-events-none [html[data-rotate-hint]_&]:invisible">
                    <h1 className="text-4xl font-black mb-2" style={{ color: '#ffd23e', textShadow: '3px 0 0 #7a4a1f, -3px 0 0 #4a5568, 0 10px 24px #000' }}>HEXWARDENS</h1>
                    <div className="font-mono mb-6" style={{ fontSize: 10, letterSpacing: '.4em', color: 'rgba(255,255,255,.55)' }}>THREE MISSIONS · THREE ARMIES · FOG AND HIGH GROUND</div>
                    <AttractMessage className="mb-6 text-amber-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-yellow-300">{PRESS}</p>
                    <span className="block mt-4 text-amber-200/70 font-mono font-bold tracking-wider">◀▶▲▼ CURSOR · SPACE ACT · X / B CANCEL &amp; END TURN</span>
                    <span className="block mt-1 text-white/40 font-mono tracking-wider" style={{ fontSize: 10 }}>ON A PHONE: TAP A HEX TO MOVE THE CURSOR AND ACT</span>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-amber-50 font-mono px-6 text-center">
                    {end.mission && (
                        <p className="text-xs tracking-[.35em] text-amber-200/60 mb-2">{end.mission}</p>
                    )}
                    <h2 className={`text-4xl font-black mb-2 ${end.result === 'win' ? 'text-yellow-300' : 'text-red-400'}`}>
                        {end.line || (end.result === 'win' ? 'THE GENERAL FALLS' : 'THE WARDENS BREAK')}
                    </h2>
                    <p className="text-lg mb-1">SCORE {end.score} · TURN {end.turn}</p>
                    <p className="text-sm text-amber-200/80 mb-4">
                        {end.result === 'win'
                            ? 'the mission is done — the field remembers it'
                            : 'the field keeps its dead; regroup and take it again'}
                    </p>
                    <p className="text-sm text-amber-100/80 mb-4">R runs it back · any other key returns to the marquee</p>
                    <p className="animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find(g => g.label === 'HEXWARDENS')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}