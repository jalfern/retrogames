import { useEffect, useRef, useState } from 'react'
import { createPadClient, decodeLabels } from '../utils/padlink.js'
import { makePadPeer, makeTransport, RELAY_DEFAULT } from '../utils/linkPeers.js'
import { quantize, DIR_DEAD } from '../utils/onePad.js'
import { vpadSize } from '../components/vpadSize.js'
import { chipCls, KNOB, STICK_RING } from '../components/padSkin.js'
import { urlPadType } from '../components/padTypes.js'
import { padLayout, PHONE_PAD_TYPES, PHONE_PAD_TYPE_LABELS, resolvePhoneType } from './padLayout.js'

// #4320 — the phone remembers its own pad look. Same storage pattern as the
// game-side bar (padTypes.js): one key, private mode never throws, and the
// shared ?padtype= override wins for QA shots.
const PHONE_PAD_KEY = 'retrogames:padlink:type'
const readPhonePad = () => { try { return localStorage.getItem(PHONE_PAD_KEY) } catch { return null } }
const writePhonePad = (t) => { try { localStorage.setItem(PHONE_PAD_KEY, t) } catch { /* private mode */ } }

// /retrogames/pad — the PHONE half of link pads (#893). Full-screen
// landscape controller: left stick (move), right stick (aim), four face
// buttons, L/R shoulders, and a live ping readout that says which path the
// input takes — WI-FI when the WebRTC data channel to the game paired
// directly, RELAY when it is falling back through the server. The pad state
// streams at ~120/s on the direct link (see utils/padlink.js), straight from
// touch events; a lost packet is irrelevant because the next one is 8ms away.
//
// Look follows the shared touch controls (#885/#735): the same vpadSize law
// drives every dimension, and the glass, pressed language and knob come from
// components/padSkin.js (#3127) — the same parts VirtualControls wears, so
// the phone reads as one controller with the game-side pad bar.

const clamp1 = (v) => (v > 1 ? 1 : v < -1 ? -1 : v)

export default function PadLink() {
    const [phase, setPhase] = useState('entry')   // entry | connecting | live | hostless | gone
    const [seat, setSeat] = useState(0)
    const [rtt, setRtt] = useState(0)
    const [mode, setMode] = useState('relay')
    const [code, setCode] = useState(() => (new URLSearchParams(window.location.search).get('room') || '').toUpperCase())
    // #2929 — verbs the host composed into the join URL (`&labels=JUMP.KICK`);
    // display-only, sanitised twice (host + here), never affects input.
    const [labels] = useState(() => decodeLabels(new URLSearchParams(window.location.search).get('labels')))
    const [sz, setSz] = useState(() => vpadSize(window.innerWidth, window.innerHeight))
    const [portrait, setPortrait] = useState(() => window.innerHeight > window.innerWidth)
    const [heldUI, setHeldUI] = useState({})
    const [padType, setPadType] = useState(() => resolvePhoneType(readPhonePad(), urlPadType()))
    // #4321 — the games list the HOST pushed to phones (decoded + re-sanitised,
    // display-only): the HOME pill opens a full-screen menu over this pad.
    const [games, setGames] = useState([])
    const [menuOpen, setMenuOpen] = useState(false)
    if (import.meta.env.DEV) window.__padtype = padType
    const clientRef = useRef(null)
    const padRef = useRef({
        up: false, down: false, left: false, right: false,
        a: false, b: false, x: false, y: false, start: false, boost: false,
        xv: 0, yv: 0, ax: 0, ay: 0, sl: false, sr: false,
    })

    useEffect(() => {
        const onResize = () => {
            setSz(vpadSize(window.innerWidth, window.innerHeight))
            setPortrait(window.innerHeight > window.innerWidth)
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
    }, [])

    const join = (raw) => {
        const c = String(raw || '').toUpperCase()
        if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/.test(c)) return
        setPhase('connecting')
        if (clientRef.current) clientRef.current.stop()
        const q = new URLSearchParams(window.location.search)
        const relay = (q.get('relay') || RELAY_DEFAULT).replace(/^http/, 'ws')
        const client = createPadClient({
            relay,
            makeTransport,
            makePeer: typeof RTCPeerConnection !== 'undefined' ? makePadPeer : null,
            readPad: () => {
                const p = padRef.current
                const stick = quantize(p.xv, p.yv, DIR_DEAD)
                const aim = quantize(p.ax, p.ay, DIR_DEAD)
                return {
                    pad: {
                        up: stick.up, down: stick.down, left: stick.left, right: stick.right,
                        a: p.a, b: p.b, start: p.start, boost: p.boost || p.y,
                        aimUp: aim.up, aimDown: aim.down, aimLeft: aim.left, aimRight: aim.right,
                        x: p.xv, y: p.yv, ax: p.ax, ay: p.ay,
                    },
                    raw: { x: p.xv, y: p.yv, ax: p.ax, ay: p.ay },
                    shoulder: { l: p.sl, r: p.sr },
                }
            },
            onPhase: setPhase,
            onSeat: setSeat,
            onRtt: setRtt,
            onMode: setMode,
            onGames: (g) => setGames(g),
            onError: () => setPhase('gone'),
        })
        clientRef.current = client
        client.join(c)
        if (import.meta.env.DEV) window.__padclient = client
    }

    useEffect(() => {
        const initial = code
        if (initial && /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/.test(initial)) join(initial)
        return () => { if (clientRef.current) clientRef.current.stop() }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // --- sticks ---------------------------------------------------------------
    const useStickHandlers = (which, size) => {
        const zone = useRef(null)
        const knobRef = useRef(null)
        const active = useRef(-1)
        const center = useRef({ x: 0, y: 0 })
        const travel = size * 0.32
        // #4320 — the nub rides the thumb. Written straight to the DOM (the
        // stream runs at ~120/s; React state per move would be silly). The
        // visual travel is a touch under the electrical one so the knob's
        // edge never leaves the ring.
        const visTravel = size * 0.30
        const knobTo = (ox, oy) => {
            if (knobRef.current) knobRef.current.style.transform =
                `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`
        }
        const set = (dx, dy) => {
            const len = Math.hypot(dx, dy) || 1
            const m = Math.min(1, len / travel)
            const p = padRef.current
            if (which === 'move') { p.xv = clamp1((dx / len) * m); p.yv = clamp1((dy / len) * m) }
            else { p.ax = clamp1((dx / len) * m); p.ay = clamp1((dy / len) * m) }
            knobTo((dx / len) * m * visTravel, (dy / len) * m * visTravel)
            setHeldUI((prev) => ({ ...prev, [which]: m > 0.05 }))
        }
        const reset = () => {
            const p = padRef.current
            if (which === 'move') { p.xv = 0; p.yv = 0 } else { p.ax = 0; p.ay = 0 }
            knobTo(0, 0)
            setHeldUI((prev) => ({ ...prev, [which]: false }))
        }
        return {
            ref: zone,
            knobRef,
            onTouchStart: (e) => {
                const t = e.changedTouches[0]
                const r = zone.current.getBoundingClientRect()
                center.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                active.current = t.identifier
                set(t.clientX - center.current.x, t.clientY - center.current.y)
            },
            onTouchMove: (e) => {
                for (const t of e.changedTouches) if (t.identifier === active.current) set(t.clientX - center.current.x, t.clientY - center.current.y)
            },
            onTouchEnd: (e) => { for (const t of e.changedTouches) if (t.identifier === active.current) { active.current = -1; reset() } },
            onMouseDown: (e) => {
                const r = zone.current.getBoundingClientRect()
                center.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
                active.current = 0
                set(e.clientX - center.current.x, e.clientY - center.current.y)
            },
            onMouseMove: (e) => { if (active.current === 0) set(e.clientX - center.current.x, e.clientY - center.current.y) },
            onMouseUp: () => { active.current = -1; reset() },
            onMouseLeave: () => { active.current = -1; reset() },
        }
    }

    const buzz = () => { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8) }

    const holdKey = (field, codeLabel) => ({
        onPointerDown: (e) => { e.preventDefault(); padRef.current[field] = true; setHeldUI((p) => ({ ...p, [codeLabel]: true })); buzz() },
        onPointerUp: () => { padRef.current[field] = false; setHeldUI((p) => ({ ...p, [codeLabel]: false })) },
        onPointerCancel: () => { padRef.current[field] = false; setHeldUI((p) => ({ ...p, [codeLabel]: false })) },
        onPointerLeave: () => { padRef.current[field] = false; setHeldUI((p) => ({ ...p, [codeLabel]: false })) },
    })

    const L = padLayout(window.innerWidth, window.innerHeight, padType)
    const move = useStickHandlers('move', L.stick)
    const aim = useStickHandlers('aim', L.aim)

    const stickEl = (handlers, label, size, knobSize) => {
        const { ref, knobRef, ...rest } = handlers
        return (
            <div
                ref={ref}
                data-pad={label}
                className={`relative touch-none select-none ${STICK_RING}`}
                style={{ width: size, height: size }}
                {...rest}
            >
                {padType === 'compact' && label === 'MOVE' ? (
                    /* #4320 compact skin: the left zone wears a d-pad cross —
                       same ring, same touch law, classic cabinet look. */
                    <div data-pad="cross" className="absolute inset-0">
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-white/12 ring-1 ring-white/20"
                            style={{ width: knobSize * 0.62, height: size * 0.72 }} />
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-white/12 ring-1 ring-white/20"
                            style={{ width: size * 0.72, height: knobSize * 0.62 }} />
                    </div>
                ) : (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-neutral-500/50 rounded-full" />
                )}
                <div
                    ref={knobRef}
                    data-pad={`knob-${label}`}
                    className={`absolute top-1/2 left-1/2 ${KNOB}`}
                    style={{ width: knobSize, height: knobSize, transform: 'translate(-50%, -50%)' }}
                />
                <span className="absolute top-1.5 left-1/2 -translate-x-1/2 font-mono text-[9px] tracking-[0.3em] text-white/35">{label}</span>
            </div>
        )
    }

    // label = the generic letter (data-btn + held state stay letters so the
    // harness hooks don't move); text = the game verb to wear when it has one.
    // The chip itself is padSkin's (#3127): ring + glass + sinks/brightens —
    // identical to the game-side bar's face buttons.
    const faceBtn = (field, label, tint, pos, text) => {
        const wear = text || label
        return (
            <div
                data-btn={label}
                {...holdKey(field, label)}
                className={`absolute text-white font-bold ${chipCls(heldUI[label], tint, tint, 'rounded-full')}`}
                style={{ width: L.btn, height: L.btn, fontSize: sz.font(wear.length), ...pos }}
            >
                {wear}
            </div>
        )
    }

    const shoulder = (field, label, pos) => (
        <div
            data-btn={label}
            {...holdKey(field, label)}
            className={`absolute font-mono text-xs tracking-widest text-white/90 ${chipCls(heldUI[label], 'bg-white/30', 'bg-white/10', 'rounded-2xl')}`}
            style={{ width: L.sw, height: L.sh, ...pos }}
        >
            {label}
        </div>
    )

    if (phase === 'entry' || phase === 'hostless' || phase === 'gone') {
        return (
            <div className="fixed inset-0 bg-neutral-950 flex flex-col items-center justify-center gap-6 font-mono text-white select-none">
                <p className="text-[10px] tracking-[0.4em] text-white/40">RETROGAMES LINK PAD</p>
                <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    onKeyDown={(e) => { if (e.key === 'Enter') join(code) }}
                    maxLength={4}
                    placeholder="CODE"
                    className="w-44 text-center bg-transparent border-b-2 border-white/40 text-white font-mono text-3xl tracking-[0.5em] pb-2 outline-none placeholder:text-white/20"
                    aria-label="Room code"
                />
                <button
                    onClick={() => join(code)}
                    className="px-8 py-3 rounded-full bg-white/10 ring-1 ring-white/40 text-sm tracking-[0.3em] hover:bg-white/20"
                >
                    JOIN
                </button>
                <p className="text-[10px] tracking-[0.2em] text-white/30 text-center px-8">
                    {phase === 'hostless' ? 'NO HOST ON THAT CODE — open the game on the big screen first'
                        : phase === 'gone' ? 'LINK LOST — tap JOIN to retry'
                            : 'tap the code, or type it (keys work too)'}
                </p>
            </div>
        )
    }

    const sat = 'calc(0.75rem + var(--sat, 0px))'
    const sab = `calc(${L.pad}px + var(--sab, 0px))`
    const sal = `calc(${L.pad}px + var(--sal, 0px))`
    const sar = `calc(${L.pad}px + var(--sar, 0px))`
    const D = L.r * 2 + L.btn

    return (
        <div className="fixed inset-0 bg-neutral-950 overflow-hidden touch-none select-none">
            {/* START: small, top-centre */}
            <div
                {...holdKey('start', 'START')}
                className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center rounded-full font-mono text-[10px] tracking-[0.4em] border"
                style={{ top: sat, width: L.startW, height: L.sh, ...(heldUI.START ? { background: 'rgba(255,255,255,0.3)', borderColor: 'rgba(255,255,255,0.8)', color: '#fff' } : { background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.5)' }) }}
            >
                START
            </div>

            {/* HUD status: centred below START so it never sits on the shoulders */}
            <div className="absolute left-0 right-0 flex items-center justify-center gap-4 font-mono text-white/80" style={{ top: `calc(${sat} + ${L.sh}px + 6px)` }}>
                <button
                    data-pad="home"
                    aria-label="Home — switch games"
                    onClick={() => setMenuOpen(true)}
                    className="absolute left-[3px] rounded-full px-3 py-1.5 font-mono text-[10px] tracking-[0.3em] text-white/60 ring-1 ring-white/20 bg-white/5 active:bg-white/20"
                >
                    HOME
                </button>
                <span className="text-[11px] tracking-[0.3em] text-sky-300">{code}</span>
                <span className="text-[11px] tracking-[0.3em]">{seat ? `P${seat}` : '···'}</span>
                <span className={`text-[11px] tracking-[0.3em] ${mode === 'direct' ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {mode === 'direct' ? 'WI-FI' : 'RELAY'}
                </span>
                <span className="text-[11px] tracking-[0.3em] text-white/50">{rtt ? `${rtt} MS` : '—'}</span>
            </div>

            {/* #4320 — pad-type switch ON the pad: one tap cycles the look,
                the choice is remembered (localStorage), input stream unchanged. */}
            <button
                data-pad="padtype"
                onClick={() => {
                    const t = PHONE_PAD_TYPES[(PHONE_PAD_TYPES.indexOf(padType) + 1) % PHONE_PAD_TYPES.length]
                    setPadType(t); writePhonePad(t); buzz()
                }}
                className="absolute left-1/2 -translate-x-1/2 rounded-full px-3 py-1 font-mono text-[9px] tracking-[0.3em] text-white/50 ring-1 ring-white/20 bg-white/5 active:bg-white/20"
                style={{ top: `calc(${sat} + ${L.sh}px + 24px)` }}
            >
                PAD · {PHONE_PAD_TYPE_LABELS[padType]} ▸
            </button>

            {portrait && (
                <div data-pad="rotate-hint" className="absolute left-0 right-0 flex justify-center font-mono text-[10px] tracking-[0.3em] text-amber-300/70 animate-pulse" style={{ top: `calc(${sat} + ${L.sh}px + 52px)` }}>
                    ROTATE THE PHONE LANDSCAPE FOR THE FULL PAD
                </div>
            )}

            {/* shoulders: top corners, index fingers */}
            {shoulder('sl', 'L', { left: sal, top: sat })}
            {shoulder('sr', 'R', { right: sar, top: sat })}

            {/* left stick: bottom-left, thumb */}
            <div className="absolute" style={{ left: sal, bottom: sab }}>
                {stickEl(move, 'MOVE', L.stick, L.knob)}
            </div>

            {/* right stick: smaller, lower-centre, clear of the diamond */}
            <div className="absolute" style={{ left: L.aim.cx, bottom: `calc(${Math.round(L.pad * 0.3)}px + var(--sab, 0px))`, transform: 'translateX(-50%)' }}>
                {stickEl(aim, 'AIM', L.aim.w, L.aimKnob)}
            </div>

            {/* face buttons: thumb diamond, bottom-right */}
            <div className="absolute" style={{ right: sar, bottom: sab, width: D, height: D }}>
                {faceBtn('y', 'Y', 'bg-emerald-500/25', { left: L.r, top: 0 })}
                {faceBtn('x', 'X', 'bg-sky-500/25', { left: 0, top: L.r })}
                {faceBtn('b', 'B', 'bg-orange-500/25', { left: L.r * 2, top: L.r }, labels.b)}
                {faceBtn('a', 'A', 'bg-red-500/25', { left: L.r, top: L.r * 2 }, labels.a)}
            </div>

            {menuOpen && (
                <div className="absolute inset-0 bg-neutral-950 flex flex-col items-center justify-center gap-5 font-mono text-white select-none">
                    <p className="text-[10px] tracking-[0.4em] text-white/40">RETROGAMES · CHOOSE A GAME</p>
                    {games.length === 0 ? (
                        <p className="text-[10px] tracking-[0.3em] text-white/35">NO GAMES YET — WAITING ON THE HOST</p>
                    ) : (
                        <div className="flex flex-col gap-2 w-full max-w-md px-6 max-h-[62vh] overflow-y-auto">
                            {games.map((g) => (
                                <button
                                    key={g.p}
                                    data-pad="home-game"
                                    onClick={() => { setMenuOpen(false); buzz(); clientRef.current?.sendSwitch(g.p) }}
                                    className="w-full text-left px-5 py-3 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 active:bg-white/20 text-[12px] tracking-[0.2em] text-white/90"
                                >
                                    {g.l}
                                </button>
                            ))}
                        </div>
                    )}
                    <button
                        data-pad="home-close"
                        onClick={() => setMenuOpen(false)}
                        className="px-6 py-2 rounded-full border border-white/25 text-[10px] tracking-[0.3em] text-white/70 hover:bg-white/10"
                    >
                        CLOSE
                    </button>
                </div>
            )}

            {phase === 'connecting' && (
                <div className="absolute inset-0 flex items-center justify-center bg-neutral-950/70 font-mono text-white/60 text-xs tracking-[0.3em] animate-pulse">
                    CONNECTING…
                </div>
            )}

            {phase === 'reseat' && (
                <div data-pad="reseat" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-950/80 font-mono text-white/70">
                    <span className="text-xs tracking-[0.3em] animate-pulse">HOST LOST — RE-SEATING…</span>
                    <span className="text-[10px] tracking-[0.3em] text-sky-300/70">{code}</span>
                </div>
            )}
        </div>
    )
}
