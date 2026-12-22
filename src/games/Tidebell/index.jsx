// TIDEBELL — an isometric sea adventure. Ring the bell and the sea answers.
// Designed, written, modelled, scored and tested by Claude Opus 5.6 (issue #9864).
// Look page and engine notes: ./README.md
import { useEffect, useRef, useState } from 'react'
import VirtualControls from '../../components/VirtualControls'
import PauseOverlay from '../../components/PauseOverlay'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, contractHoldsLoop, exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import { currentPad } from '../../utils/onePad'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { createSim, step, enter, saveState, loadState, simState, breathMax, xpNext, shut } from './sim.js'
import { objective, STRIKERS, CHARMS, FOES } from './data.js'
import { getMap, SEA } from './world.js'
import { newBot, drive } from './bot.js'
import { createRenderer } from './render.js'
import { createAudio } from './audio.js'

const DT = 1000 / 60, KEY = 'tidebell.save.v1'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null } catch { return null } }
const put = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* private mode */ } }
const LITE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lite')
const COARSE = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches
const HELP = GAMES.find((g) => g.label === 'TIDEBELL')
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif"
const CREAM = '#fff3dc', GOLD = '#ffcf7a', INK = 'rgba(14,20,38,0.84)'
const PANEL = { background: INK, border: '1px solid rgba(255,207,122,0.45)', boxShadow: '0 10px 40px rgba(0,0,0,0.4)', borderRadius: 14, color: CREAM, fontFamily: SERIF }
const VERB = { npc: 'Talk', chest: 'Open', rest: 'Rest', sign: 'Read', door: 'Unlock', lamp: 'Light', bottle: 'Take', cat: 'Pick up' }
const LINES = ['Ring the bell, and the sea leaves.', 'Ring it again, and the sea comes back.', 'Four towers. One quiet thing at the bottom.']

// Any pad, one shape. The sim wants a direction on the screen and five buttons.
const toInput = (p = {}) => ({ x: p.x || (p.right ? 1 : 0) - (p.left ? 1 : 0), y: p.y || (p.down ? 1 : 0) - (p.up ? 1 : 0), a: !!p.a, b: !!p.b, c: !!p.c, d: !!p.d, e: !!p.e })

const Heart = ({ n }) => (
    <svg width="22" height="20" viewBox="0 0 22 20" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.5))' }}>
        <path id="h" d="M11 18.5C4 13 1.5 10 1.5 6.4 1.5 3.6 3.7 1.6 6.2 1.6c2 0 3.8 1.1 4.8 3 1-1.9 2.8-3 4.8-3 2.5 0 4.7 2 4.7 4.8 0 3.6-2.5 6.6-9.5 12.1z" fill="rgba(20,18,38,0.75)" stroke="#fff3dc" strokeWidth="1.3" />
        {n > 0 && <path d={n > 1 ? 'M11 16.9C5 12 2.9 9.4 2.9 6.4 2.9 4.4 4.4 3 6.2 3c1.8 0 3.4 1.2 4.8 4 1.4-2.8 3-4 4.8-4 1.8 0 3.3 1.4 3.3 3.4 0 3-2.1 5.6-8.1 10.500z' : 'M11 16.9C5 12 2.9 9.4 2.9 6.4 2.9 4.4 4.4 3 6.2 3c1.8 0 3.4 1.2 4.8 4z'} fill="#ff6a6e" />}
        {n > 0 && <ellipse cx="6.3" cy="5.8" rx="1.5" ry="1.1" fill="#ffd9d0" />}
    </svg>
)

// The one dial that matters: where the sea is, and whether the bell is ready to move it.
const Dial = ({ sea, cd, lvl, hold }) => {
    const y = 46 - Math.max(-6, Math.min(30, (sea + 1) * 5.2))
    return (
        <svg width="62" height="62" viewBox="0 0 62 62" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.45))' }}>
            <defs><clipPath id="tb-dial"><circle cx="31" cy="31" r="24" /></clipPath></defs>
            <circle cx="31" cy="31" r="28" fill="rgba(14,20,38,0.8)" stroke={cd ? 'rgba(255,207,122,0.35)' : GOLD} strokeWidth="2.5" />
            <g clipPath="url(#tb-dial)">
                <rect x="0" y={y} width="62" height="62" fill="#1fa3b0" /><path d={`M0 ${y} q8 -4 16 0 t16 0 t16 0 t16 0 v4 h-64z`} fill="#a8f0e4" />
            </g>
            <path d="M31 13c-1.8 0-3 1.2-3 2.8-5 1.6-7 6-7.4 11.2-.300 5-1.6 7.6-3.6 9.800h28c-2-2.2-3.3-4.8-3.6-9.800C41 21.8 39 17.4 34 15.8 34 14.2 32.8 13 31 13z" fill={cd ? '#b79a68' : '#ffd98a'} stroke="#5a3a1c" strokeWidth="1.3" /><circle cx="31" cy="40" r="3.4" fill={cd ? '#8a6f45' : '#ffb54a'} stroke="#5a3a1c" strokeWidth="1.2" />
            {hold > 0 && <circle cx="31" cy="31" r="28" fill="none" stroke="#fff" strokeWidth="3.5" strokeDasharray={`${hold * 176} 176`} transform="rotate(-90 31 31)" />}
            <text x="31" y="57" textAnchor="middle" fontSize="8.5" letterSpacing="1.5" fill={CREAM} fontFamily={SERIF} stroke="#0e1426" strokeWidth="2.5" paintOrder="stroke">{['EBB', 'FLOOD', 'GONE'][lvl]}</text>
        </svg>
    )
}

export default function Tidebell() {
    const ref = useRef(null), tagRef = useRef(null)
    const [screen, setScreenS] = useState('attract'), screenRef = useRef('attract')
    const [paused, setPaused] = useState(false), pausedRef = useRef(false)
    const [watching, setWatching] = useState(false), watchRef = useRef(false)
    const [saved, setSaved] = useState(() => !!read())
    const [hud, setHud] = useState(null), [line, setLine] = useState(0), [err, setErr] = useState(null)
    const api = useRef({})

    useEffect(() => {
        const canvas = ref.current
        let R
        try { R = createRenderer(canvas, { lite: LITE }) } catch { const t0 = setTimeout(() => setErr('This game needs WebGL 2, and this browser would not start it.'), 0); return () => clearTimeout(t0) }
        const audio = createAudio(), keys = new Set()
        let s = createSim(seedFromQuery() ?? 1), bot = newBot({ rush: true }), raf = 0, last = performance.now(), acc = 0, hudT = 0, az = 0, wonSeen = false, lastSea = s.sea
        const mode = (m) => { screenRef.current = m; setScreenS(m) }
        const showcase = () => { s = createSim(1); s.flags.bell = s.flags.rung = 1; const g = getMap('sea'); s.hero.x = 56; s.hero.y = 61; s.hero.z = g.ground(56, 61, s.sea); bot = newBot({ rush: true }); s.level = 1; s.sea = SEA[1] }
        showcase()

        const human = () => {
            const k = (...c) => c.some((q) => keys.has(q)), p = currentPad('stick')
            let x = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), y = (k('ArrowDown', 'KeyS') ? 1 : 0) - (k('ArrowUp', 'KeyW') ? 1 : 0)
            if (!x && !y) { x = p.x || (p.right ? 1 : 0) - (p.left ? 1 : 0); y = p.y || (p.down ? 1 : 0) - (p.up ? 1 : 0) }
            return { x, y, a: k('Space', 'KeyZ', 'KeyJ', 'Enter') || !!p.a, b: k('KeyX', 'KeyK') || !!p.b, c: k('KeyC', 'ShiftLeft', 'ShiftRight', 'KeyL'), d: k('KeyV', 'KeyF', 'KeyE'), e: k('KeyQ', 'KeyT') }
        }
        const advance = (inp) => { step(s, inp); if (s.saveReq) { s.saveReq = false; if (screenRef.current === 'play') { put(saveState(s)); setSaved(true) } } }
        const flush = () => { const fx = s.fx.splice(0, s.fx.length); if (fx.length) { R.onFx(fx, s); audio.fx(fx, s) } }

        const start = (fromSave) => {
            const d = fromSave && read(); s = (d && loadState(d)) || createSim(seedFromQuery() ?? 1)
            wonSeen = !!s.flags.won; watchRef.current = false; setWatching(false); keys.clear(); s.prev = { a: true }; R.build(s.map, s); mode('play')
        }
        const watch = (on) => { if (on === watchRef.current || s.flags.won) return; watchRef.current = on; setWatching(on); if (on) { bot = newBot({}); playWatchStart() } else playWatchStop() }
        const setPause = (v) => { pausedRef.current = v; setPaused(v); keys.clear() }
        api.current = { start, resume: () => setPause(false), pick: (i) => { const m = s.menu; if (!m) return; m.sel = i; s.prev = { ...s.prev, a: false }; step(s, { a: true }); s.prev = { a: true } } }

        const paintHud = () => {
            const h = s.hero, g = getMap(s.map), ob = objective(s), boss = s.boss && s.foes.find((f) => f.id === s.boss && !f.dead), near = s.near && !s.dlg && !s.menu ? s.near : null
            let ang = null, dist = 0
            const goal = ob.map === s.map ? g.ents.find((e) => e.id === ob.ent || e.who === ob.ent) : null
            if (goal) { const dx = goal.x + 0.5 - h.x, dy = goal.y + 0.5 - h.y; dist = Math.hypot(dx, dy); ang = Math.atan2(dx + dy, dx - dy) }
            const keysHere = s.items.keys[s.map] || 0, big = s.items.bigkeys[s.map] || 0
            setHud({
                hp: h.hp, max: h.max, br: h.breath / breathMax(s), glims: s.items.glims, ore: s.items.ore, tonic: s.items.tonic, keys: keysHere, big, sea: s.sea, lvl: s.level, cd: s.bellCd > 0, hold: h.hold > 12 ? Math.min(1, h.hold / 60) : 0, bell: !!s.flags.bell,
                xp: s.xp / xpNext(s), level: s.lvl, ob: ob.text, ang, dist, boss: boss ? { n: FOES[boss.kind].name, k: boss.hp / FOES[boss.kind].hp } : null,
                dlg: s.dlg ? { name: s.dlg.name, who: s.dlg.who, item: s.dlg.item, text: s.dlg.lines[s.dlg.i], n: Math.floor(s.dlg.t * 2), more: s.dlg.i < s.dlg.lines.length - 1 } : null,
                menu: s.menu ? { ...s.menu, o: s.menu.o.map((o) => ({ ...o, no: (o.cost || 0) > s.items.glims || (o.ore || 0) > s.items.ore })) } : null,
                toast: s.toast, banner: s.banner, dead: s.deadT > 0, won: !!s.flags.won, tool: s.items.anchor && s.items.harpoon ? 'TOOL' : s.items.harpoon ? 'HOOK' : null, first: s.tick < 1500 && !s.flags.rung, near: near ? (near.type === 'door' && !shut(s, near) ? null : VERB[near.type]) : null, striker: STRIKERS[s.items.striker].name, charms: s.items.charms.map((c) => CHARMS[c].name), kills: s.kills, time: Math.floor(s.tick / 3600),
            })
        }

        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            let dt = now - last; last = now; if (dt > 250) dt = 250
            const sc = screenRef.current, held = contractHoldsLoop(), stop = pausedRef.current || held
            acc += dt; let n = 0
            while (acc >= DT && n < 8) {
                acc -= DT; n++
                if (stop) { acc = 0; break }
                if (sc === 'attract') { if (s.deadT || s.flags.won || s.tick > 60 * 150) showcase(); advance(drive(s, bot)) } else if (sc === 'play') { advance(watchRef.current ? drive(s, bot) : human()); if (watchRef.current && s.flags.won) watch(false) }
            }
            flush()
            const moving = Math.abs(s.sea - lastSea) > 1e-5; lastSea = s.sea
            audio.update(s, pausedRef.current || document.hidden ? 'off' : sc, moving)
            if (sc === 'attract') { az += dt / 1000 * 0.06 }
            R.sync(s, Math.min(dt, 100) / 1000 * (pausedRef.current ? 0 : 1), sc === 'attract' ? { dist: 33, az: Math.PI / 4 + Math.sin(az) * 0.5, el: 0.62 } : undefined)
            R.draw()
            const tag = tagRef.current
            if (tag) { const e = s.near; if (e && !s.dlg && !s.menu && sc === 'play') { const p = R.toScreen(e.x + 0.5, s.hero.z + 3.4, e.y + 0.5); tag.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; tag.style.opacity = 1 } else tag.style.opacity = 0 }
            if (now - hudT > 66) { hudT = now; if (sc !== 'attract') paintHud(); else setLine(Math.floor(now / 5200) % LINES.length) }
            if (sc === 'play' && s.flags.won && !wonSeen && !s.dlg && (s.winT = (s.winT || 1) + 1) > 200) { wonSeen = true; mode('win') }
        }
        raf = requestAnimationFrame(frame)

        const down = (e) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            if (e.metaKey || e.ctrlKey || e.altKey) return
            const sc = screenRef.current
            if (['Escape', 'Backquote', 'Slash'].includes(e.code)) { if (sc === 'play') setPause(!pausedRef.current); return }
            if (pausedRef.current) return
            if (sc === 'attract') { if (e.code === 'KeyN' || !read()) { start(false) } else start(true); return }
            if (sc === 'win') { if (!e.repeat) mode('play'); return }
            if (isWatchKey(e)) { watch(!watchRef.current); return }
            if (watchRef.current && isTakeoverKey(e)) watch(false)
            keys.add(e.code)
        }
        const up = (e) => keys.delete(e.code), blur = () => keys.clear()
        const point = (e) => { if (watchRef.current && !(e.target.closest && e.target.closest('[data-watch-toggle]'))) watch(false) }
        window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); window.addEventListener('pointerdown', point)

        exposeFeedbackState(() => ({ tick: s.tick, score: s.kills, done: !!s.flags.won, seed: s.seed, screen: screenRef.current + ':' + s.map }))
        if (import.meta.env.DEV) {
            exposeGame({
                id: 'tidebell', method: 'stick', buttons: ['left', 'right', 'up', 'down', 'a', 'b'], reads: ['up', 'down', 'left', 'right', 'x', 'y', 'a', 'b'],
                reset: (seed) => { s = createSim(seed || 1); s.flags.bell = s.flags.rung = 1; R.build(s.map, s); wonSeen = false; mode('play') },
                tick: (pad) => { step(s, toInput(pad)); s.saveReq = false; if (s.fx.length > 200) s.fx.length = 0 },
                state: () => ({ ...simState(s), seed: s.seed }), canvas: () => ref.current,
            })
            window.__tidebellTest = {
                sim: () => s, state: () => simState(s), info: () => R.info(), audio: () => audio.state(), watching: () => watchRef.current, watchSfx: watchSfxLog, screen: () => screenRef.current,
                put: (o) => { if (o.items) Object.assign(s.items, o.items); if (o.flags) Object.assign(s.flags, o.flags); if (o.map) { enter(s, o.map); R.build(o.map, s) } if (o.level !== undefined) { s.level = o.level; s.sea = SEA[o.level] } if (o.x !== undefined) { s.hero.x = o.x; s.hero.y = o.y; s.hero.z = getMap(s.map).ground(o.x, o.y, s.sea) } return simState(s) },
                run: (n, inp) => { for (let i = 0; i < n; i++) step(s, inp === 'bot' ? drive(s, bot) : inp || {}); s.fx.length = 0; return simState(s) },
            }
        }
        return () => {
            cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); window.removeEventListener('pointerdown', point)
            audio.dispose(); R.dispose(); unexposeFeedbackState(); if (import.meta.env.DEV) { unexposeGame(); delete window.__tidebellTest }
        }
    }, [])

    const play = screen === 'play', h = hud, side = 'calc(0.75rem + var(--rail-w, 0px))'
    const tap = (code, key) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }))
    const shadow = { textShadow: '0 2px 6px rgba(0,0,0,0.75), 0 0 2px rgba(0,0,0,0.9)' }
    return (
        <div className="relative w-full h-full overflow-hidden select-none" style={{ background: '#0c1a2c', fontFamily: SERIF, color: CREAM }}>
            <canvas ref={ref} className="absolute inset-0 w-full h-full block" data-tidebell />
            {err && <div className="absolute inset-0 flex items-center justify-center p-8 text-center">{err}</div>}

            {play && !paused && h && !h.menu && (
                <div data-hud="strip" className="absolute flex justify-between items-start pointer-events-none" style={{ top: 'calc(4.9rem + var(--sat, 0px))', left: side, right: side }}>
                    <div data-hud="left" className="flex gap-2 items-start">
                        {h.bell && <Dial sea={h.sea} cd={h.cd} lvl={h.lvl} hold={h.hold} />}
                        <div>
                            <div className="flex flex-wrap" style={{ maxWidth: 176, gap: 2 }}>{Array.from({ length: Math.ceil(h.max / 2) }, (_, i) => <Heart key={i} n={Math.max(0, Math.min(2, h.hp - i * 2))} />)}</div>
                            <div className="mt-1" style={{ width: 118, height: 7, borderRadius: 6, background: 'rgba(14,20,38,0.75)', border: '1px solid rgba(255,243,220,0.5)', overflow: 'hidden' }}><div style={{ height: '100%', width: `${h.br * 100}%`, background: h.br < 0.28 ? '#ff9a5a' : 'linear-gradient(90deg,#5ad0c0,#b8f4dc)' }} /></div>
                            <div className="flex items-center gap-3 mt-1 text-sm" style={shadow}>
                                <span><b style={{ color: '#7ff0dc' }}>◆</b> {h.glims}</span>{h.ore > 0 && <span><b style={{ color: '#a8c8ff' }}>▲</b> {h.ore}</span>}<span><b style={{ color: '#b8e07a' }}>♨</b> {h.tonic}</span>{h.keys > 0 && <span style={{ color: GOLD }}>⚿ {h.keys}</span>}{h.big > 0 && <span style={{ color: GOLD }}>★ great key</span>}
                            </div>
                        </div>
                    </div>
                    <div data-hud="right" className="flex flex-col items-end" style={{ maxWidth: '46%', marginTop: 'max(0px, calc(3.1rem - var(--rail-w, 0px)))' }}>
                        <div className="flex items-center gap-2 text-right text-sm leading-tight" style={shadow}>
                            <span style={{ maxWidth: 210 }}>{h.ob}</span>
                            {h.ang !== null && h.dist > 2 && <svg width="30" height="30" viewBox="-15 -15 30 30" className="shrink-0"><circle r="13.5" fill="rgba(14,20,38,0.75)" stroke={GOLD} strokeWidth="1.3" /><path d="M9 0L-5 6L-2 0L-5 -6z" fill={GOLD} transform={`rotate(${h.ang * 57.2958})`} /></svg>}
                        </div>
                    </div>
                </div>
            )}
            {play && !paused && h && !h.menu && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}
            {play && watching && !paused && <WatchToast style={{ top: 'calc(13.75rem + var(--sat, 0px))' }} />}
            {play && !paused && <div ref={tagRef} className="absolute left-0 top-0 pointer-events-none" style={{ opacity: 0, willChange: 'transform' }}>{h && h.near && <div className="text-sm px-3 py-0.5 whitespace-nowrap" style={{ ...PANEL, borderRadius: 20 }}><b style={{ color: GOLD }}>{COARSE ? 'A' : 'SPACE'}</b> {h.near}</div>}</div>}

            {play && !paused && h && h.boss && (
                <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none text-center" style={{ bottom: 'calc(1.6rem + var(--vcpad-h, 0px))', width: 'min(76vw, 520px)' }}>
                    <div className="text-lg tracking-wide" style={shadow}>{h.boss.n}</div>
                    <div style={{ height: 10, borderRadius: 8, background: 'rgba(14,20,38,0.8)', border: '1px solid rgba(255,207,122,0.6)', overflow: 'hidden' }}><div style={{ height: '100%', width: `${h.boss.k * 100}%`, background: 'linear-gradient(90deg,#ff5a4a,#ffb04a)', transition: 'width 0.25s' }} /></div>
                </div>
            )}
            {play && !paused && h && h.banner && !h.dlg && (
                <div key={h.banner[0]} className="absolute inset-x-0 pointer-events-none text-center" style={{ top: '27%', animation: 'tb-in 0.7s ease-out' }}>
                    <div style={{ ...shadow, fontSize: 'clamp(28px, 6vw, 54px)', letterSpacing: '0.04em' }}>{h.banner[0]}</div>
                    {h.banner[1] && <div className="italic text-lg" style={{ ...shadow, color: GOLD }}>{h.banner[1]}</div>}
                </div>
            )}
            {play && !paused && h && h.toast && !h.dlg && !h.menu && <div className="absolute left-1/2 -translate-x-1/2 px-4 py-1.5 pointer-events-none text-center" style={{ ...PANEL, bottom: 'calc(6rem + var(--vcpad-h, 0px))', maxWidth: '88%' }}>{h.toast}</div>}
            {play && !paused && h && h.first && !h.dlg && !h.bell && <div className="hidden md:block absolute left-1/2 -translate-x-1/2 text-sm pointer-events-none" style={{ ...shadow, bottom: 'calc(2rem + var(--vcpad-h, 0px))' }}><b style={{ color: GOLD }}>ARROWS</b> walk · <b style={{ color: GOLD }}>SPACE</b> strike, talk · <b style={{ color: GOLD }}>C</b> roll · <b style={{ color: GOLD }}>?</b> all the keys</div>}

            {play && !paused && h && h.dlg && (
                <div className="absolute left-1/2 -translate-x-1/2 px-6 py-4 pointer-events-none" data-dialogue style={{ ...PANEL, bottom: 'calc(1.5rem + var(--vcpad-h, 0px))', width: 'min(92vw, 640px)', minHeight: 104 }}>
                    {h.dlg.name && <div className="mb-1" style={{ color: GOLD, fontSize: h.dlg.item ? 22 : 17 }}>{h.dlg.name}</div>}
                    <div style={{ fontSize: 'clamp(16px, 2.300vw, 20px)', lineHeight: 1.42 }}>{h.dlg.text.slice(0, h.dlg.n)}<span style={{ opacity: 0 }}>{h.dlg.text.slice(h.dlg.n)}</span></div>
                    {h.dlg.n >= h.dlg.text.length && <div className="absolute right-4 bottom-2 animate-pulse" style={{ color: GOLD }}>{h.dlg.more ? '▼' : '●'}</div>}
                </div>
            )}
            {play && !paused && h && h.menu && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ background: 'rgba(8,12,26,0.45)', paddingBottom: 'var(--vcpad-h, 0px)' }}>
                    <div className="p-5" data-shop style={{ ...PANEL, width: 'min(92vw, 440px)' }}>
                        <div className="text-2xl mb-3 text-center" style={{ color: GOLD }}>{h.menu.title}</div>
                        {h.menu.o.map((o, i) => (
                            <button key={o.id} type="button" className="pointer-events-auto w-full text-left px-4 py-2 mb-1 block" style={{ borderRadius: 10, background: i === h.menu.sel ? 'rgba(255,207,122,0.2)' : 'transparent', border: `1px solid ${i === h.menu.sel ? GOLD : 'transparent'}`, opacity: o.no ? 0.5 : 1 }}
                                onPointerDown={(e) => { e.stopPropagation(); api.current.pick(i) }}>
                                <span className="flex justify-between text-lg"><span>{o.label}</span>{o.cost > 0 && <span><b style={{ color: '#7ff0dc' }}>◆</b> {o.cost}</span>}</span>
                                {o.text && <span className="block text-sm opacity-80">{o.text}</span>}
                            </button>
                        ))}
                        <div className="text-center text-sm mt-2 opacity-80">{h.menu.note || (h.menu.kind === 'level' ? 'Choose one.' : `You have ${h.glims} glims.`)}</div>
                    </div>
                </div>
            )}
            {play && h && h.dead && <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ background: 'rgba(6,10,22,0.5)' }}><div className="text-3xl italic" style={shadow}>The tide carries you back.</div></div>}

            {screen === 'win' && h && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, rgba(8,12,26,0.72), rgba(8,12,26,0.2))' }}>
                    <div style={{ ...shadow, fontSize: 'clamp(34px, 7vw, 68px)' }}>The bell rings itself.</div>
                    <div className="text-xl mt-3 italic" style={{ ...shadow, color: GOLD }}>Low water at dusk. High water at dawn. Nobody has to ask.</div>
                    <div className="mt-6 text-base" style={shadow}>{h.time} minutes · level {h.level} · {h.kills} foes · {h.charms.length} of 5 charms · {h.striker}</div>
                    <div className="mt-6 text-sm opacity-90" style={shadow}>Made start to finish by Claude Opus 5.6</div>
                    <div className="mt-5 animate-pulse" style={shadow}>Press any key to walk the islands</div>
                </div>
            )}
            {screen === 'attract' && !err && (
                    <div className="absolute inset-x-0 top-0 flex flex-col items-center justify-center text-center pointer-events-none px-4" style={{ bottom: '33%', background: 'radial-gradient(ellipse 80% 66% at 50% 52%, rgba(8,18,38,0.62), rgba(8,18,38,0.28) 55%, rgba(8,18,38,0) 78%)' }}>
                        <div style={{ ...shadow, fontSize: 'clamp(44px, min(14vw, 19vh), 124px)', lineHeight: 1, letterSpacing: '0.01em' }}>Tidebell</div>
                        <div className="mt-3 italic" style={{ ...shadow, fontSize: 'clamp(17px, 2.600vw, 24px)', minHeight: '1.6em' }}>{LINES[line]}</div>
                        <div data-opus className="mt-3 px-4 py-1 text-sm" style={{ border: `1px solid ${GOLD}`, borderRadius: 20, color: GOLD, background: 'rgba(8,14,30,0.6)' }}>Built by Claude Opus 5.6</div>
                        <div className="mt-3 animate-pulse text-lg" style={shadow}>{saved ? 'Press any key or tap to go on' : 'Press any key or tap to begin'}</div>
                        {saved && <button type="button" data-vc="new" className="pointer-events-auto mt-3 px-5 py-2 text-sm" style={{ ...PANEL }} onClick={() => tap('KeyN', 'n')}>Start again from the beginning (N)</button>}
                    </div>
            )}
            {screen === 'attract' && !err && <div className="absolute inset-x-0 z-[70] flex justify-center pointer-events-none" style={{ bottom: '24%' }}><AttractWatchButton /></div>}
            {paused && <PauseOverlay game={HELP} badge="THE SEA ANSWERS" onResume={() => api.current.resume()} />}
            <VirtualControls visible={play && !paused && !(h && h.dead)} secondAction={{ label: 'BELL', code: 'KeyX' }} thirdAction={{ label: 'ROLL', code: 'KeyC' }} fourthAction={h && h.tool ? { label: h.tool, code: 'KeyV' } : null} fifthAction={h && h.tonic > 0 ? { label: 'TONIC', code: 'KeyQ' } : null} />
            <style>{'@keyframes tb-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}'}</style>
        </div>
    )
}
