// THE BARD'S TALE — the arcade shell. Runtime art only: a coloured raycast of
// the same grid the sim walks (256x224), animated procedural monster portraits
// sized by range band, a daylight first-person street view of Skara Brae, and a fog automap.
// The attract demo is the Node-proven solver driving THIS state machine live —
// bardscheck's witness and the attract walk are the same code.
//
// Layout: 1. fixed-timestep shell 2. input (arrows walk/turn; Space use/attack;
// clickable HUD for spells/songs/menus) 3. DEV hook + DebugKit 4. React HUD.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import {
    makeRun, step, stateHash, cloneState, CFG, SPELLS, SONGS, GEAR, knownSpells, DX, DY, BANDS,
    CLASSES, NAMES, CREATE_CLASSES, DEFAULT_ROSTER,
} from './sim.js'
import { TOWN_SPECIALS } from './dungeons.js'
import { nextAction } from './solver.js'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { playEvents } from './sound.js'
import AttractMessage from '../../components/AttractMessage'
import { MESSAGES, PRESS } from './attract.js'
import { drawDungeon, drawTown, drawMinimap, drawCombatMobs, VW, VH, STALL, GLYPH } from './art.js'

const SIM_MS = 1000 / 60
const DEMO_MS = 150
const FACINGS = ['EAST', 'SOUTH', 'WEST', 'NORTH']

const BardsTaleGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const [ui, setUi] = useState({})
    // #13496: the combat bar's song access — the 1985 original's combat carries
    // a SONGS command listing all five songs; this shell offered only ♪ CANTO,
    // so the buff songs the explore bar's own caption promises ("BUFFS IN
    // BATTLE") had no combat route. The chip toggles the five-song list; the
    // list closes when the fight ends (the effect below).
    const [songList, setSongList] = useState(false)
    // #5012: a short viewport (phone landscape) leaves no room for the centred
    // action column between the top chrome stack and the pad — switch to the
    // compact below-chrome band (see the column class below).
    const [short, setShort] = useState(() => window.innerHeight <= 480)
    // #5078: on any phone viewport (portrait or landscape) the pad clusters own
    // the bottom band, so the party bar docks under the top HUD row instead —
    // same chrome rule textfitcheck uses (max(w,h) < 1000).
    const [phone, setPhone] = useState(() => Math.max(window.innerWidth, window.innerHeight) < 1000)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: the solver replays the proven dive
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const gsRef = useRef(null)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])
    const hudRef = useRef({})
    const setHud = (k) => (el) => { hudRef.current[k] = el }
    const hudRootRef = useRef(null) // #11596: the town automap measures the party bar through it
    const actRef = useRef(null)
    const startRef = useRef(null)
    const optsRef = useRef({})
    // #11536: character creation — the 1985 original asks for the party before
    // Skara Brae. The selection lives in a ref (the key handler's closure owns
    // it) and mirrors into `create` for the React screen.
    const [create, setCreate] = useState(null)
    const createRef = useRef({ roster: [...DEFAULT_ROSTER], slot: 0 })
    const createApiRef = useRef(null)

    // #13496: the song list closes when combat ends — the explore bar has no
    // list concept, and the next ambush should open on the main bar.
    useEffect(() => { if (ui.mode !== 'combat') setSongList(false) }, [ui.mode])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.bardsView = '1'
        canvas.width = VW; canvas.height = VH
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = makeRun(); gsRef.current = gs
        let raf = 0, last = 0, acc = 0, demoAcc = 0, watchAcc = 0, anim = 0
        let toast = 0, toastMsg = ''
        let shake = 0, flashHit = 0
        const evLog = []

        const say = (m) => { toastMsg = m; toast = 150 }

        const handleEvents = (evts) => {
            playEvents(evts)
            for (const e of evts) evLog.push({ ...e, tick: gs.tick })
            if (evLog.length > 280) evLog.splice(0, evLog.length - 280)
            for (const e of evts) {
                if (e.type === 'descend') say(e.name)
                else if (e.type === 'ascend') say('BACK IN SKARA BRAE')
                else if (e.type === 'ambush') { shake = 5; say(e.boss ? 'MANGAR THE DARK!' : `AMBUSH: ${e.group.join(', ')}`) }
                else if (e.type === 'hit') { shake = 4; flashHit = 0.3 }
                else if (e.type === 'slay') say(`${e.name} SLAIN`)
                else if (e.type === 'fall') { say(`${e.who} HAS FALLEN`); shake = 6 }
                else if (e.type === 'levelup') say(`${e.who} — LEVEL ${e.lvl}`)
                else if (e.type === 'grantKey') say('THE BOARD GRANTS THE TOWER KEY')
                else if (e.type === 'victory' && !e.boss) say('BATTLE WON')
                else if (e.type === 'treasure') say(`${e.gold} GOLD`)
                else if (e.type === 'gotFloorKey') say('A RUSTY KEY')
                else if (e.type === 'lockedGate') say('THE GATE BITES SHUT — PROVE THE DEEP DARKS')
                else if (e.type === 'atDoor') say(e.open ? `${e.name} — SPACE TO ENTER` : `${e.name} — THE TOWER KEY LOCKS IT`)
                else if (e.type === 'thaw') say('MANGAR FALLS — SKARA BRAE THAWS')
                // #11596: refusals and bumps answer in words — the old `say('')`
                // on a bump was silence with extra steps, and `nothing` had no
                // voice at all (SPACE at a plain wall did nothing at all).
                else if (e.type === 'bump') { shake = 2; say('NO WAY THROUGH') }
                else if (e.type === 'nothing') say('NOTHING HERE')
                else if (e.type === 'healthy') say('ALL HEALTHY')
                // scout round 1 (#11514): the message layer was half-wired — the
                // sim pushed ~40 event types and the toast carried 15, so the
                // tavern's rumour and the guild's lore arrived as dead menu
                // options and every refusal answered silence. Every event a
                // player can cause now answers in the same voice.
                else if (e.type === 'rumor') say(e.text.toUpperCase())
                else if (e.type === 'guild') say(e.text.toUpperCase())
                else if (e.type === 'buy') say(`${e.name} BOUGHT — ${e.cost} GOLD`)
                else if (e.type === 'owned') say(`${e.name} — ALREADY YOURS`)
                else if (e.type === 'poor') say(`NO GOLD FOR ${e.name}`)
                else if (e.type === 'ale') say(`${e.ales} ALES IN THE PACK`)
                else if (e.type === 'templeHeal') say(`THE TEMPLE MENDS ${e.healed} HP`)
                else if (e.type === 'raise') say(`${e.who} RISES`)
                else if (e.type === 'nobodyDead') say('NO ONE FALLS TODAY')
                else if (e.type === 'noPoints') say('THE BOARD NEEDS SKILL POINTS')
                else if (e.type === 'noConvert') say('NO MAGE READY — OR NO POINTS LEFT')
                else if (e.type === 'boost') say(`${e.who} — ${e.what.toUpperCase()} RAISED`)
                else if (e.type === 'convert') say(`${e.who} BECOMES ${e.to.toUpperCase()}`)
                else if (e.type === 'door') say(e.open ? 'THE LOCK TURNS' : 'BARRED — A KEY HIDES ON THIS FLOOR')
                else if (e.type === 'doorLocked') say('BARRED — A KEY HIDES ON THIS FLOOR')
                else if (e.type === 'empty') say('NO POTIONS LEFT')
                else if (e.type === 'noSong') say('NO SUCH SONG')
                else if (e.type === 'noBard') say('NO BARD IN THE PARTY')
                else if (e.type === 'noAle') say('NO ALE TO SING OVER')
                else if (e.type === 'songDry') say(`THE ${e.id.toUpperCase()} RUNS DRY — NO ALE`)
                else if (e.type === 'noMana') say(`${e.code} NEEDS MAGIC`)
                else if (e.type === 'noback') say('NO FLEEING MANGAR')
                else if (e.type === 'fled') say('THE PARTY BREAKS AWAY')
                else if (e.type === 'far') say(`TOO FAR — ${BANDS[e.band - 1] ?? e.band} FT — ADVANCE OR CAST`)
            }
        }

        const finish = (win) => {
            setEnd({ win, tick: gs.tick })
            overAtRef.current = performance.now()
            setMode('over')
        }

        const act = (cmd) => {
            if (gs.end) return
            step(gs, cmd)
            handleEvents(gs.events.splice(0))
            if (gs.end && screenRef.current === 'play') finish(gs.end === 'win')
        }
        actRef.current = act

        const startPlay = (roster = DEFAULT_ROSTER) => {
            gs = makeRun(roster); gsRef.current = gs
            evLog.length = 0
            watchingRef.current = false; setWatching(false) // #1637 a new band starts in your hands
            setMode('play')
            say('SKARA BRAE')
            audioController.playSweep(220, 660, 0.3, 'square', 0.07)
        }
        startRef.current = startPlay

        // #11536: CREATE YOUR PARTY — the original's opening ask. Six slots
        // cycle the full CLASSES table (MONK and CONJURER joinable at last);
        // the default selection is the classic six, so an untouched start is
        // byte-identical to the old fixed roster. The watch button's Y seats
        // the solver on whatever party is on the screen (#1656).
        const pushCreate = () => setCreate({ roster: [...createRef.current.roster], slot: createRef.current.slot })
        const enterCreate = () => {
            gs = makeRun(); gsRef.current = gs // a fresh town waits behind the ask
            createRef.current = { roster: [...DEFAULT_ROSTER], slot: 0 }
            pushCreate()
            setMode('create')
            audioController.playSweep(330, 440, 0.18, 'square', 0.05)
        }
        const selectSlot = (i) => { createRef.current.slot = i; pushCreate() }
        const moveSlot = (d) => selectSlot((createRef.current.slot + d + DEFAULT_ROSTER.length) % DEFAULT_ROSTER.length)
        const cycleClass = (d) => {
            const r = createRef.current
            const i = CREATE_CLASSES.indexOf(r.roster[r.slot])
            r.roster[r.slot] = CREATE_CLASSES[(i + d + CREATE_CLASSES.length) % CREATE_CLASSES.length]
            pushCreate()
        }
        const cycleAt = (i, d) => { selectSlot(i); cycleClass(d) }
        const beginCreate = () => startPlay([...createRef.current.roster])
        const beginWatch = () => {
            startPlay([...createRef.current.roster])
            watchingRef.current = true; setWatching(true); playWatchStart()
        }
        createApiRef.current = { enterCreate, selectSlot, moveSlot, cycleClass, cycleAt, beginCreate, beginWatch }

        const tickDemo = () => {
            if (gs.end) { gs = makeRun(); gsRef.current = gs; return }
            actRef.current(nextAction(gs))
        }

        const paint = () => {
            anim += SIM_MS
            if (flashHit > 0) flashHit -= 0.02
            const sx = shake > 0 ? ((performance.now() % 7) - 3) * shake * 0.4 : 0
            const sy = shake > 0 ? ((performance.now() % 5) - 2) * shake * 0.4 : 0
            if (shake > 0) { shake *= 0.85; if (shake < 0.4) shake = 0 }
            ctx.save(); ctx.translate(sx, sy)
            if (gs.fi < 0) drawTown(ctx, gs, anim)
            else drawDungeon(ctx, gs, anim)
            if (gs.mode === 'combat') drawCombatMobs(ctx, gs, anim)
            ctx.restore()
            drawMinimap(ctx, gs, townMapTop())
        }

        // #11596: where the party bar ends, in canvas px — the town automap
        // starts below it. The bar's height in canvas px changes with the
        // viewport, so this measures the real element instead of guessing.
        const townMapTop = () => {
            if (gs.fi >= 0) return 0
            const bar = hudRootRef.current && hudRootRef.current.querySelector('[data-hud="party"]')
            if (!bar) return 0
            const cr = canvas.getBoundingClientRect()
            if (!cr.width) return 0
            return Math.max(0, (bar.getBoundingClientRect().bottom - cr.top) / (cr.width / VW) + 4)
        }

        const syncHud = () => {
            const h = hudRef.current
            if (h.floor) h.floor.textContent = gs.fi < 0 ? 'SKARA BRAE' : gs.map.name
            if (h.gold) h.gold.textContent = String(gs.gold)
            if (h.potions) h.potions.textContent = String(gs.potions)
            if (h.ales) h.ales.textContent = String(gs.ales)
            if (h.dir) h.dir.textContent = FACINGS[gs.dir]
            if (h.song) h.song.textContent = gs.song ? SONGS.find((s) => s.id === gs.song)?.name || '' : '—'
            if (h.toast) { h.toast.textContent = toastMsg; h.toast.style.opacity = toast > 0 && toastMsg ? '1' : '0' }
            if (toast > 0 && !pausedRef.current) toast--
            setUi({
                mode: gs.mode, fi: gs.fi, menu: gs.menu ? gs.menu.kind : null,
                menuName: gs.menu ? gs.menu.name : null,
                band: gs.band, sp: gs.sp, towerKey: !!gs.towerKey,
                target: gs.combat && gs.combat.mobs[gs.target]
                    ? { name: gs.combat.mobs[gs.target].name, hp: gs.combat.mobs[gs.target].hp, maxHp: gs.combat.mobs[gs.target].maxHp, band: gs.combat.mobs[gs.target].band }
                    : null,
                known: knownSpells(gs).map(([code]) => code),
                party: gs.party.map((x) => ({ name: x.name, cls: x.cls, hp: x.hp, maxHp: x.maxHp, mp: x.mp, maxMp: x.maxMp, lvl: x.lvl, alive: x.alive })),
            })
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                acc += ft
                if (screenRef.current === 'attract') {
                    demoAcc += ft
                    while (demoAcc >= DEMO_MS) { tickDemo(); demoAcc -= DEMO_MS }
                } else if (watchingRef.current && screenRef.current === 'play' && !gs.end) {
                    // #1637 WATCH: the solver's own dive pace (attract DEMO_MS), from HERE.
                    watchAcc += ft
                    while (watchAcc >= DEMO_MS) { watchAcc -= DEMO_MS; actRef.current(nextAction(gs)) }
                } else {
                    watchAcc = 0
                    while (acc >= SIM_MS) { acc -= SIM_MS }
                }
                if (screenRef.current !== 'over' && screenRef.current !== 'attract') acc = 0
            }
            paint()
            syncHud()
        }

        const MENU_OPTS = {
            garth: () => GEAR.map((g) => ({ cmd: g.id, label: `${g.name} — ${g.cost}g`, off: !!gs.gear[g.id] })),
            tavern: () => [
                { cmd: 'm1', label: `ALE — ${CFG.aleCost}g` },
                { cmd: 'm2', label: `ROUND (3 ALES) — ${CFG.roundCost}g` },
                { cmd: 'm3', label: 'ASK ABOUT MANGAR' },
            ],
            temple: () => [
                { cmd: 'm1', label: `HEAL ALL — ${CFG.healCost}g` },
                { cmd: 'm2', label: `RAISE A FALLN HERO — ${CFG.raiseCost}g` },
            ],
            board: () => [
                { cmd: 'm1', label: 'BOOST HP (1 pt)' },
                { cmd: 'm2', label: 'BOOST MP (1 pt)' },
                { cmd: 'm3', label: 'BOOST ATTACK (2 pt)' },
                { cmd: 'm4', label: 'BOOST DEFENSE (2 pt)' },
                { cmd: 'm5', label: 'ADVANCE A MAGE (3 pt)' },
            ],
            guild: () => [{ cmd: 'm1', label: 'LISTEN TO THE GUILD' }],
        }
        optsRef.current = MENU_OPTS

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') { createApiRef.current.enterCreate(); return }
            if (sc === 'create') {
                // #11536: the ask — ↑↓ slot, ←→ class, SPACE begins the run
                // with the chosen party, ESC steps back. Y seats the solver
                // on the party on screen (#1656's watch button rides here).
                if (isWatchKey(e)) createApiRef.current.beginWatch()
                else if (e.code === 'ArrowUp') createApiRef.current.moveSlot(-1)
                else if (e.code === 'ArrowDown') createApiRef.current.moveSlot(1)
                else if (e.code === 'ArrowLeft') createApiRef.current.cycleClass(-1)
                else if (e.code === 'ArrowRight') createApiRef.current.cycleClass(1)
                else if (e.code === 'Space' || e.code === 'Enter') createApiRef.current.beginCreate() // #11596: Enter begins too — only Space used to
                else if (e.code === 'Escape' || e.code === 'KeyC') setMode('attract')
                return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current) return
            // #1637 WATCH: Y seats the solver (BFS + combat doctrine + town economy);
            // any driving key — or one of the on-screen buttons — takes it back.
            if (isWatchKey(e)) {
                if (sc === 'play') { watchingRef.current = !watchingRef.current; setWatching(watchingRef.current); if (watchingRef.current) playWatchStart(); else playWatchStop() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            const fighting = gs.mode === 'combat'
            if (gs.menu) {
                const opts = (optsRef.current[gs.menu.kind] || [] )()
                const n = parseInt(e.key, 10)
                if (n >= 1 && n <= opts.length) actRef.current(opts[n - 1].cmd)
                else if (e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyC') actRef.current('m0')
                else if (e.code === 'ArrowLeft') actRef.current('m0')
                return
            }
            if (fighting) {
                if (e.code === 'ArrowUp') actRef.current('target+')
                else if (e.code === 'ArrowDown') actRef.current('target-')
                else if (e.code === 'ArrowLeft') actRef.current('target-')
                else if (e.code === 'ArrowRight') actRef.current('target+')
                else if (e.code === 'Space') actRef.current('attack')
                else if (e.code === 'KeyA') actRef.current('advance')
                else if (e.code === 'KeyR') actRef.current('retreat')
                else if (e.code === 'KeyF' || e.code === 'KeyL') actRef.current('flee')
                else if (e.code === 'KeyP') actRef.current('potion')
                else if (e.code === 'KeyS') { const k = knownSpells(gs)[0]; if (k) actRef.current('cast:' + k[0]) }
                else return
            } else {
                if (e.code === 'ArrowUp') actRef.current('fwd')
                else if (e.code === 'ArrowDown') actRef.current('back')
                else if (e.code === 'ArrowLeft') actRef.current('left')
                else if (e.code === 'ArrowRight') actRef.current('right')
                else if (e.code === 'Space') actRef.current('use')
                else if (e.code === 'KeyP') actRef.current('potion')
                else if (e.code === 'KeyS') { const s = SONGS.find((x) => x.id !== gs.song); if (s) actRef.current('song:' + s.id) }
                else return
            }
        }
        window.addEventListener('keydown', onDown)
        const onPointer = () => {
            const sc = screenRef.current
            if (sc === 'attract') { createApiRef.current.enterCreate(); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
        }
        window.addEventListener('pointerdown', onPointer)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            const sc = Math.min(r.width / VW, r.height / VH)
            const cw = Math.floor(VW * sc), chh = Math.floor(VH * sc)
            canvas.style.width = `${cw}px`
            canvas.style.height = `${chh}px`
            // #11596: the HUD docks to the VIEW horizontally — the letterbox
            // bars on a wide screen belong to the cabinet, and chrome painted
            // over them read as the HUD sticking out past the frame. Vertically
            // the wrapper stays at the window: on a phone the canvas is
            // width-limited and the #5078 docking (chrome owns the top corners,
            // the bar docks in the letterbox band) is deliberate, not overflow.
            const host = wrap.parentElement
            if (host) {
                host.style.setProperty('--view-l', `${Math.floor((r.width - cw) / 2)}px`)
                host.style.setProperty('--view-r', `${Math.ceil((r.width - cw) / 2)}px`)
            }
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            window.__bardsTest = {
                watchSfx: watchSfxLog, // #1654 the shared handoff blip log
                probe: () => ({
                    screen: screenRef.current, mode: gs.mode, end: gs.end, tick: gs.tick,
                    fi: gs.fi, x: gs.x, y: gs.y, dir: gs.dir, gold: gs.gold,
                    // #11536: the ask — is the creation screen up, and what is
                    // selected on it (slot + the roster BEGIN would carry)
                    createScreen: screenRef.current === 'create',
                    createSlot: createRef.current.slot,
                    createRoster: [...createRef.current.roster],
                    potions: gs.potions, ales: gs.ales, towerKey: gs.towerKey,
                    floorsDone: gs.floorsDone.slice(),
                    menu: gs.menu ? gs.menu.kind : null,
                    combat: gs.combat ? { boss: gs.combat.boss, round: gs.combat.round, band: gs.band, target: gs.target, mobs: gs.combat.mobs.map((m) => ({ ...m })) } : null,
                    party: gs.party.map((h) => ({ ...h })),
                    ledger: { ...gs.ledger },
                    evLog: evLog.slice(-140),
                }),
                start: startPlay,
                create: () => createApiRef.current.enterCreate(), // #11536: jump to the ask (the player path is any-key from attract)
                watching: () => watchingRef.current, // #1637 watchcheck: is the solver running the dive?
                hash: () => stateHash(gs),
                cmd: (c) => { actRef.current(c); return true },
                auto: (n = 100000) => { let i = 0; while (!gs.end && i < n) { actRef.current(nextAction(gs)); i++ } return { won: gs.end === 'win', end: gs.end, ticks: i } },
                setup: (opts = {}) => {
                    if (screenRef.current !== 'play') return false
                    if (opts.gold !== undefined) gs.gold = opts.gold
                    if (opts.potions !== undefined) gs.potions = opts.potions
                    if (opts.ales !== undefined) gs.ales = opts.ales
                    if (opts.floor !== undefined) { for (let f = 0; f <= opts.floor; f++) gs.floorsDone[f] = true }
                    if (opts.towerKey) gs.towerKey = true
                    evLog.length = 0
                    return true
                },
            }
            mountDbg({
                title: "THE BARD'S TALE",
                getState: () => [
                    `${gs.fi < 0 ? 'SKARA BRAE' : gs.map.name} (${gs.x},${gs.y}) ${FACINGS[gs.dir]} ${gs.mode}`,
                    `gold ${gs.gold}  potions ${gs.potions}  ales ${gs.ales}  floorsDone ${gs.floorsDone.map((b) => (b ? 'X' : '.')).join('')}${gs.towerKey ? ' KEY' : ''}`,
                    gs.party.map((h) => `${h.name} ${h.hp}/${h.maxHp} mp${h.mp} L${h.lvl}${h.alive ? '' : ' x'}`).join('  '),
                    gs.combat ? `ROUND ${gs.combat.round} band${gs.band}: ${gs.combat.mobs.map((m) => `${m.name} ${m.hp}`).join(' | ')}` : `end ${gs.end}`,
                ],
                actions: [
                    { label: 'PROGNOSIS', run: () => {
                        if (gs.end) return `already ${gs.end}`
                        const r = (() => { const cl = cloneState(gs); let i = 0; while (!cl.end && i < 90000) { step(cl, nextAction(cl)); i++ } return { won: cl.end === 'win', end: cl.end, ticks: i } })()
                        return r.won ? `WINNABLE from HERE: solved in ${r.ticks} more commands (gold ${gs.gold}, ales ${gs.ales})` : `NOT winnable with the autopilot: end=${r.end} after ${r.ticks} ticks`
                    } },
                    { label: '+GOLD', run: () => { gs.gold += 500; return 'purse heavy' } },
                    { label: 'FULL HEAL', run: () => { for (const h of gs.party) { h.alive = true; h.hp = h.maxHp; h.mp = h.maxMp } return 'the party is whole' } },
                    { label: 'GIVE TOWER KEY', run: () => { for (let f = 0; f < 5; f++) gs.floorsDone[f] = true; gs.towerKey = true; return 'Mangar\'s gate will open' } },
                ],
            })
        }

        // #1473: production-safe feedback state, every build. The six dungeons
        // are fixed by design (seeded constants in dungeons.js — the original's
        // static floors), so there is no per-run seed to report: this carries
        // {tick,score,done,deepest} for filed reports. Seedless by design.
        exposeFeedbackState(() => ({
            tick: gs.tick, score: gs.ledger.goldEarned, done: gs.end != null,
            deepest: gs.deepest,
        }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__bardsTest) delete window.__bardsTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])
    useEffect(() => {
        const onR = () => {
            setShort(window.innerHeight <= 480)
            setPhone(Math.max(window.innerWidth, window.innerHeight) < 1000)
        }
        window.addEventListener('resize', onR)
        return () => window.removeEventListener('resize', onR)
    }, [])
    const play = screen === 'play'
    const doCmd = (c) => { if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() } if (!paused && screenRef.current === 'play') actRef.current(c) } // #1637 a button press is you driving
    const gs = gsRef.current
    const menuOpts = play && gs && gs.menu ? (({
        garth: GEAR.map((g) => ({ cmd: g.id, label: `${g.name} — ${g.cost}g`, off: !!gs.gear[g.id] })),
        tavern: [{ cmd: 'm1', label: `ALE ${CFG.aleCost}g` }, { cmd: 'm2', label: `ROUND ${CFG.roundCost}g` }, { cmd: 'm3', label: 'ASK ABOUT MANGAR' }],
        temple: [{ cmd: 'm1', label: `HEAL ALL ${CFG.healCost}g` }, { cmd: 'm2', label: `RAISE ${CFG.raiseCost}g` }],
        board: [{ cmd: 'm1', label: 'BOOST HP' }, { cmd: 'm2', label: 'BOOST MP' }, { cmd: 'm3', label: 'BOOST ATK' }, { cmd: 'm4', label: 'BOOST DEF' }, { cmd: 'm5', label: 'ADVANCE MAGE' }],
        guild: [{ cmd: 'm1', label: 'LISTEN' }],
    })[gs.menu.kind] || []) : null
    // Shared action-button skin — compact on short viewports (#5012). Full
    // class literals so Tailwind's scanner sees both variants.
    const BC = short ? 'font-mono text-[9px] px-2 py-0.5 rounded border' : 'font-mono text-[10px] px-2 py-1 rounded border'

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none', left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {/* #5012: the HUD mounts only while playing. The opacity-0 wrapper
                hid it from the eye but not from hit-testing — invisible buttons
                swallowed taps meant for the chrome (and the textfit audit read
                the hidden children as live text over the phone chrome stack). */}
            <div ref={hudRootRef} className={`absolute pointer-events-none transition-opacity duration-300 ${play ? 'opacity-100' : 'opacity-0'}`}
                style={{ left: 'var(--view-l, 0px)', right: 'var(--view-r, 0px)', top: 'var(--view-t, 0px)', bottom: 'var(--view-b, 0px)' }}>
                {play && (
                    <>
                {/* #5078: on phones the chrome stack owns both top corners
                    (arcade left; mute/PAUSE right), so the status row docks
                    between them and wraps — portrait's two lines push the
                    party bar to 3.6rem, the legend follows each bar. */}
                <div data-hud="top" className={`absolute top-2 flex items-center gap-2 text-white font-mono text-[11px] ${phone ? 'left-[4.5rem] right-[8.25rem] flex-wrap' : 'left-2 right-2'}`}>
                    <span ref={setHud('floor')} className="border border-amber-500/50 text-amber-200 px-2 py-0.5 rounded bg-black/50">SKARA BRAE</span>
                    <span className="text-yellow-300">GOLD <b ref={setHud('gold')}>75</b></span>
                    <span className="text-rose-300">POT <b ref={setHud('potions')}>2</b></span>
                    <span className="text-orange-300">ALE <b ref={setHud('ales')}>2</b></span>
                    <span className="text-cyan-200">FACE <b ref={setHud('dir')}>NORTH</b></span>
                    <span className="text-violet-300 truncate">♪ <span ref={setHud('song')}>—</span></span>
                </div>
                <div ref={setHud('toast')} data-hud="toast" className="absolute inset-x-0 top-[28%] text-center text-amber-100 font-mono font-bold text-lg transition-opacity duration-500 px-4" style={{ opacity: 0, textShadow: '0 0 12px #a04' }} />

                {/* town legend (#423, restyled #11596): a MAP KEY, not a hotkey
                    list — each place wears the doorway chip (stall colour + the
                    glyph the awning and the automap carry) beside its name, so
                    no letter reads as a key to press. */}
                {ui.fi < 0 && (
                    <div data-hud="legend" className={`absolute left-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 max-w-[60%] font-mono text-[8px] text-amber-100/90 bg-black/45 rounded px-1.5 py-1 ${phone && !short ? 'top-[8.4rem]' : 'top-[4.75rem]'}`}>
                        <span className="tracking-widest text-amber-300/90">TOWN MAP</span>
                        {Object.entries(TOWN_SPECIALS).map(([ch, sp]) => (
                            <span key={ch} className="inline-flex items-center gap-1">
                                <span className="inline-flex h-3 w-3 items-center justify-center rounded-[2px] text-[7px] font-bold text-black/85"
                                    style={{ background: STALL[sp.kind] || '#c9a227' }}>{GLYPH[sp.kind] || '?'}</span>
                                {sp.name}
                            </span>
                        ))}
                    </div>
                )}

                {/* combat readout (#423): who/where/how much */}
                {ui.mode === 'combat' && ui.target && (
                    <div data-hud="combat" className={`absolute inset-x-0 flex flex-col items-center gap-1 pointer-events-none ${phone ? (short ? 'top-[24%]' : 'top-[15.5%]') : 'top-[16%]'}`}>
                        <div className="font-mono text-[11px] text-red-200 bg-black/55 rounded px-2 py-0.5">
                            <b>{ui.target.name}</b> · {ui.target.band <= 1 ? 'MELEE' : `${BANDS[ui.target.band - 1]} FT`}
                            <span className="text-white/70"> · {ui.target.hp}/{ui.target.maxHp}</span>
                        </div>
                        <div className="w-40 h-1.5 bg-white/15 rounded"><div className="h-1.5 bg-red-500 rounded" style={{ width: `${Math.max(0, (ui.target.hp / ui.target.maxHp) * 100)}%` }} /></div>
                    </div>
                )}

                {/* party bar. #5078: the bottom band belongs to the pad this
                    game mounts at every size (visible={play}) — portrait buried
                    heroes 1–3 under the dpad, landscape 1–2 and 6, desktop hero
                    1. The bar docks under the top HUD row instead: one row of
                    six on wide/landscape screens, two rows of three in phone
                    portrait. The phone reserve keeps the bar off the pad
                    clusters: portrait holds right-[8.25rem] (the "1"/linkpad
                    buttons own the right band from y≈44 — a text row under a
                    button is a fit failure); landscape releases it (#12564):
                    the #11596 letterbox dock shrinks the view to ~446px, where
                    the reserve squeezed six columns to 48px — under the #5078
                    floor — while the clusters sit at x≥720 and mute/pause fit
                    the top band, so the bar takes the full view width. */}
                <div data-hud="party" className={`absolute left-2 top-[2.4rem] grid gap-1 font-mono text-[9px] text-white ${phone
                    ? (short ? 'right-2 grid-cols-6' : 'right-[8.25rem] top-[3.6rem] grid-cols-3')
                    : 'right-2 grid-cols-6'}`}>
                    {(ui.party || []).map((h) => (
                        <div key={h.name} className={`rounded px-1 py-0.5 border ${h.alive ? 'bg-black/50 border-white/15' : 'bg-red-950/50 border-red-500/30 line-through opacity-70'}`}>
                            <div className="flex items-center justify-between gap-1"><span className="truncate">{h.name}</span><span className="text-red-300 tabular-nums">{h.hp}/{h.maxHp}</span></div>
                            <div className="h-1 bg-white/10 rounded mt-0.5"><div className="h-1 bg-red-500 rounded" style={{ width: `${Math.max(0, (h.hp / h.maxHp) * 100)}%` }} /></div>
                            {h.maxMp > 0 && <div className="h-1 bg-white/10 rounded mt-0.5"><div className="h-1 bg-blue-400 rounded" style={{ width: `${(h.mp / h.maxMp) * 100}%` }} /></div>}
                        </div>
                    ))}
                </div>

                {/* action bar: menus, else combat, else explore. #5012: on a
                    short viewport the centred column ran through the top-right
                    chrome stack (mute/PADS) and the WATCH dock — there the band
                    sits below the chrome (7.25rem) above the pad (8rem), in a
                    compact two-column grid. */}
                <div data-hud="actions" className={`absolute right-2 pointer-events-auto ${short
                    ? 'top-[7.25rem] bottom-[8rem] max-w-[16.5rem] grid grid-cols-2 content-center gap-0.5'
                    : 'top-1/2 -translate-y-1/2 max-w-[10rem] flex flex-col gap-1'}`}>
                    {menuOpts && (
                        <>
                            <div className="text-[9px] font-mono text-amber-300 text-center leading-tight px-1">
                                <div className="font-bold tracking-wide">{ui.menuName}</div>
                                {ui.menu === 'board' && <div className="text-violet-200">{ui.sp} SKILL POINTS</div>}
                                {ui.menu === 'guild' && <div className="text-white/60">HEAR THE CALL</div>}
                            </div>
                            {menuOpts.map((o) => (
                                <button key={o.cmd} onClick={() => doCmd(o.cmd)} disabled={o.off}
                                    className={`${BC} text-left ${o.off ? 'opacity-40 border-white/10 text-white/50' : 'border-amber-400/50 bg-amber-900/40 text-amber-100 active:bg-amber-700/60'}`}>{o.label}</button>
                            ))}
                            <button onClick={() => doCmd('m0')} className={`${BC} border-white/30 bg-black/50 text-white/80`}>LEAVE</button>
                        </>
                    )}
                    {!menuOpts && ui.mode === 'combat' && !songList && (
                        <>
                            <button onClick={() => doCmd('attack')} className={`${BC} border-red-400/50 bg-red-900/40 text-red-100`}>ATTACK</button>
                            <button onClick={() => doCmd('advance')} className={`${BC} border-white/30 bg-black/50 text-white`}>ADVANCE</button>
                            <button onClick={() => doCmd('retreat')} className={`${BC} border-white/30 bg-black/50 text-white`}>RETREAT</button>
                            {(ui.known || []).map((c) => (
                                <button key={c} onClick={() => doCmd('cast:' + c)} className={`${BC} border-violet-400/50 bg-violet-900/40 text-violet-100`}>{SPELLS[c]?.name || c}</button>
                            ))}
                            {/* #13496: SONGS opens the five-song list, the way the
                                1985 original's combat carried a SONGS command —
                                CANTO alone left the four buff songs (and the
                                explore bar's own "BUFFS IN BATTLE" caption)
                                unreachable in battle. */}
                            <button onClick={() => setSongList(true)} className={`${BC} border-sky-400/50 bg-sky-900/40 text-sky-100`}>♪ SONGS</button>
                            <button onClick={() => doCmd('potion')} className={`${BC} border-rose-400/50 bg-rose-900/40 text-rose-100`}>POTION</button>
                            <button onClick={() => doCmd('flee')} className={`${BC} border-white/30 bg-black/50 text-white/80`}>FLEE</button>
                        </>
                    )}
                    {!menuOpts && ui.mode === 'combat' && songList && (
                        <>
                            {SONGS.map((s) => (
                                <button key={s.id} onClick={() => doCmd('song:' + s.id)} title={s.text}
                                    className={`${BC} border-sky-400/50 bg-sky-900/40 text-sky-100`}>♪ {s.name.split(' ')[0]}</button>
                            ))}
                            <button onClick={() => setSongList(false)} className={`${BC} border-white/30 bg-black/50 text-white/80`}>BACK</button>
                        </>
                    )}
                    {!menuOpts && ui.mode !== 'combat' && (
                        <>
                            {/* scout round 1 (#11514): spell chips are combat-only —
                                the sim hears `cast:` nowhere else (as in 1985), so
                                offering them in the explore bar was a row of dead
                                buttons on desktop and phone alike */}
                            {SONGS.map((s) => (
                                <button key={s.id} onClick={() => doCmd('song:' + s.id)} title={s.text}
                                    className={`${BC} border-sky-400/40 bg-sky-900/30 text-sky-100`}>♪ {s.name.split(' ')[0]}</button>
                            ))}
                            {/* #11596: the five song chips said nothing — the
                                caption and the tooltips say what they buy. */}
                            <div className="text-[7px] leading-tight text-sky-200/70 text-center px-0.5">1 ALE A SONG — BUFFS IN BATTLE</div>
                            <button onClick={() => doCmd('potion')} className={`${BC} border-rose-400/40 bg-rose-900/30 text-rose-100`}>POTION</button>
                        </>
                    )}
                </div>
                    </>
                )}
            </div>

            {screen === 'attract' && (
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-start pt-[26%] text-center px-6 pointer-events-none">
                    <h1 className="text-4xl font-black tracking-widest mb-6" style={{ color: '#ffd54f', textShadow: '3px 3px 0 #6b21a8, 0 10px 28px #000' }}>THE BARD&apos;S TALE</h1>
                    <AttractMessage className="mb-6 text-violet-100/80" messages={MESSAGES} />
                    <p className="text-lg font-mono font-bold animate-pulse text-white">{PRESS}</p>
                    <span className="block mt-3 text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span>
                </div>
            )}

            {/* #11536: CREATE YOUR PARTY — the 1985 original's opening ask.
                Six slots cycle the full CLASSES table; the default selection
                is the classic six. RETRO bar: the attract screen's own amber
                + violet, mono type, hard shadows — no new look language. */}
            {screen === 'create' && create && (
                <div className="absolute inset-0 bg-black/88 flex flex-col items-center justify-center text-amber-50 font-mono px-4 pointer-events-auto">
                    <h2 className="text-2xl font-black tracking-widest mb-1" style={{ color: '#ffd54f', textShadow: '2px 2px 0 #6b21a8' }}>CREATE YOUR PARTY</h2>
                    <p className="text-[10px] text-violet-200/80 mb-3 tracking-widest text-center">SIX WALK INTO SKARA BRAE — CHOOSE WHO LEADS</p>
                    <div className="flex flex-col gap-1 w-full max-w-md">
                        {create.roster.map((cls, i) => {
                            const c = CLASSES[cls]
                            const sel = i === create.slot
                            return (
                                <div key={i}
                                    data-create-row={i}
                                    onPointerDown={() => createApiRef.current.selectSlot(i)}
                                    className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] cursor-pointer ${sel ? 'border-amber-400 bg-amber-900/40' : 'border-white/15 bg-black/50'}`}>
                                    <span className="text-amber-300 w-3 tabular-nums">{i + 1}</span>
                                    <span className="w-16 truncate text-white/90">{NAMES[i % NAMES.length]}</span>
                                    <button data-create-prev={i} onPointerDown={(e) => { e.stopPropagation(); createApiRef.current.cycleAt(i, -1) }}
                                        className={`px-1.5 rounded border ${sel ? 'border-amber-400/60 text-amber-200' : 'border-white/20 text-white/60'}`} aria-label="previous class">◀</button>
                                    <span className="flex-1 text-center font-bold tracking-wide">{c.name}</span>
                                    <button data-create-next={i} onPointerDown={(e) => { e.stopPropagation(); createApiRef.current.cycleAt(i, 1) }}
                                        className={`px-1.5 rounded border ${sel ? 'border-amber-400/60 text-amber-200' : 'border-white/20 text-white/60'}`} aria-label="next class">▶</button>
                                    <span className="text-[9px] text-white/60 tabular-nums whitespace-nowrap">HP{c.hp} MP{c.mp} A{c.atk} D{c.def} S{c.spd}</span>
                                </div>
                            )
                        })}
                    </div>
                    {/* #11596: the selected class in one line — stats alone did
                        not say what a class IS, so a newcomer could not choose. */}
                    <p className="text-[9px] text-violet-200/85 mt-2 mb-1 tracking-wide text-center">
                        {CLASSES[create.roster[create.slot]].name} — {CLASSES[create.roster[create.slot]].blurb}
                    </p>
                    <div className="flex items-center gap-3 mt-4">
                        <button data-create-begin onPointerDown={() => createApiRef.current.beginCreate()}
                            className="font-bold tracking-widest text-[12px] px-4 py-1.5 rounded border-2 border-amber-400 bg-amber-900/50 text-amber-100 active:bg-amber-700/60"
                            style={{ textShadow: '1px 1px 0 #6b21a8' }}>BEGIN THE ADVENTURE</button>
                        <button onPointerDown={() => setMode('attract')}
                            className="text-[10px] px-2 py-1 rounded border border-white/25 bg-black/50 text-white/70">LEAVE</button>
                    </div>
                    <p className="text-[9px] text-white/50 mt-2 tracking-wider">↑↓ SLOT · ←→ CLASS · SPACE OR ENTER BEGIN · ESC LEAVE</p>
                </div>
            )}

            {screen === 'over' && end && (
                <div className="absolute inset-0 bg-black/78 flex flex-col items-center justify-center text-amber-50 font-mono px-6 text-center">
                    <h2 className={`text-4xl font-black mb-2 ${end.win ? 'text-yellow-300' : 'text-red-400'}`}>{end.win ? 'SKARA BRAE THAWS' : 'THE DARK KEEPS YOU'}</h2>
                    <p className="text-lg mb-4">{end.win ? 'Mangar falls. The winter breaks over the town at last.' : 'The deep darks take their toll. Skara Brae waits for the next six.'}</p>
                    <p className="text-sm text-white/70">{(end.win ? 'Victory at tick ' : 'Fallen at tick ') + end.tick}</p>
                    <p className="mt-6 animate-pulse font-bold">TAP / PRESS ANY KEY</p>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === "THE BARD'S TALE")} onResume={handleResume} />}
            {/* #1637 WATCH — the solver runs the dive; any input takes over. */}
            {play && watching && (
                <WatchToast className="z-50" />
            )}
            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
            {screen === 'attract' && (
                <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}>
                    <AttractWatchButton />
                </div>
            )}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {/* #11514: the chip wears the verb it performs — USE out of combat,
                ATK in it (the old 'U'/'A' letters read as key names, and A is
                the ADVANCE key on the keyboard) */}
            <VirtualControls secondAction={{ label: gs && gs.mode === 'combat' ? 'ATK' : 'USE', code: 'Space' }} visible={play && !paused} />
        </div>
    )
}

export default BardsTaleGame
