import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import * as linkRoom from '../utils/linkRoom.js'
import { linkLabelsOf } from './gamepadMap.js'
import { encode as qrEncode, joinUrl, toSvgPath } from '../utils/qrcode.js'

// LINK PADS host glue (#893): the game screen half of iPhone-as-controller.
// Opens a room over the relay, watches phones join at /retrogames/pad, and
// lands each phone's pad state in its onePad slot (see utils/padlink.js).
// Enabled by ?pads=1 on a game URL (auto-open) or the PADS pill (tap to
// open/close). Publishes `retrogames:linkpads { count }` like GamepadBridge
// publishes `retrogames:pads`, so a game can react to linked phones.
//
// #4321 — the room survives route changes: the host is a module-level singleton
// (utils/linkRoom.js) and this component never closes the room on unmount. The
// only way to end the room is the pill/card CLOSE button (host side), which is
// the same code + QR every game — the phone's HOME menu switches games from the
// phone side; the host navigates here (GameRoute owns the router call).
//
// WebRTC: host-side data channel per phone, unordered + no retransmits
// (padlink's contract). ICE is host candidates only — the direct path is the
// point (same Wi-Fi); when ICE can't pair within RTC_WAIT_MS the pad state
// just keeps riding the relay, and the pill says RELAY.

const LinkPads = ({ secondAction, pad, games = [], onSwitch = null, theme = 'dark', recede = false }) => {
    const [ui, setUi] = useState(linkRoom.getState)
    // #3395: at phone width (≤380px) the waiting card cannot clear the game's
    // top HUD band — it is 418px tall against a ~210px free zone — so the
    // waiting state collapses to a pill there and the card only opens on an
    // explicit tap (transient, deliberate, closable). Wide screens unchanged.
    const [narrow, setNarrow] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 380px)').matches)
    const [expanded, setExpanded] = useState(false)
    const onSwitchRef = useRef(onSwitch)
    useEffect(() => { onSwitchRef.current = onSwitch }, [onSwitch])

    // The shared host — every route change keeps the same room (same code + QR).
    useEffect(() => linkRoom.subscribe(setUi), [])

    useEffect(() => {
        if (typeof matchMedia !== 'function') return
        const mq = matchMedia('(max-width: 380px)')
        const on = (e) => setNarrow(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])

    // Per game, the room's identity (labels + secondAction + game list) refreshes
    // in place — the room itself is never re-created or re-opened. The onSwitch
    // closure reads the CURRENT game's callback, so a switch tapped on a stale
    // phone route still lands on whatever route is mounted when it fires.
    useEffect(() => {
        if (!linkRoom.isOpen()) return
        linkRoom.inject({
            secondAction,
            labels: linkLabelsOf(pad),
            games,
            onSwitch: (route) => onSwitchRef.current?.(route),
        })
    }, [pad, secondAction, games])

    // Runtime QR of the exact join URL the phone needs (#926) — one camera-tap
    // instead of typing the 4-letter code. Kept mask-deterministic so the same
    // code always renders the same grid.
    const qr = useMemo(() => {
        if (!ui.code) return null
        try {
            const res = qrEncode(joinUrl(ui.code, ui.relay, ui.labels))
            return res ? toSvgPath(res) : null
        } catch {
            return null
        }
    }, [ui.code, ui.relay, ui.labels])

    const open = useCallback(() => {
        linkRoom.ensureOpen({
            secondAction,
            labels: linkLabelsOf(pad),
            games,
            onSwitch: (route) => onSwitchRef.current?.(route),
        })
    }, [secondAction, pad, games])

    const close = useCallback(() => {
        linkRoom.close()
        setExpanded(false)
    }, [])

    useEffect(() => {
        const q = new URLSearchParams(window.location.search)
        if (q.get('pads') === '1') open()
    }, [open])

    useEffect(() => {
        if (import.meta.env.DEV) {
            window.__padlink = {
                get code() { return ui.code },
                get pads() { return ui.pads },
                relay: ui.relay,
                close,
            }
        }
    }, [ui, close])

    if (!ui.open && !ui.code) {
        return (
            <button
                onClick={open}
                data-nav="linkpads"
                data-recede={recede ? '1' : undefined}
                aria-label="Link phones as controllers"
                // #4688: at cabinet scale this pill sits on the side chevron (and on
                // dark canvases below it) — speak the chrome family: ivory ink + copper
                // keyline on dark titles, ink on glass on light ones.
                // #4715: it's part of the top-right stack (PAUSE/mute/PADS) that sits
                // on canvas-HUD routes' own strip — ghost with the rest, hover restores.
                className={`fixed z-[60] font-mono text-[10px] tracking-[0.25em] transition-[color,opacity] duration-300 px-2 py-1 border rounded ${recede ? 'opacity-[0.12] hover:opacity-100 focus-visible:opacity-100 ' : ''}${theme === 'dark' ? 'text-[#e8d5ae]/70 hover:text-[#e8d5ae] border-[#4c3a22]' : 'text-black/50 hover:text-black border-black/25 bg-white/50'}`}
                style={{ top: 'calc(2.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}
            >
                PADS
            </button>
        )
    }

    if (ui.pads.length) {
        // A phone is in — collapse to a small pill in the top-right corner so it
        // never sits on a game's centred HUD text.
        return (
            <button
                onClick={close}
                data-nav="linkpads"
                className="fixed z-[60] font-mono text-[10px] tracking-[0.25em] transition-colors px-2 py-1 border rounded"
                style={{ top: 'calc(2.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))', color: '#7dd3fc', borderColor: 'rgba(255,255,255,0.3)', background: 'rgba(0,0,0,0.35)' }}
            >
                PADS {ui.code} · {ui.pads.map((p) => `P${p.seat}${p.mode === 'direct' ? '' : '~'}`).join(' ')}
            </button>
        )
    }

    if (narrow && !expanded) {
        // Waiting at phone width: pill, not the 418px card — the card sat over
        // both HUD columns at 320px (#3395). Tap to see the QR; ✕ merely
        // collapses back to this pill, the room stays open.
        return (
            <>
                <button
                    onClick={() => setExpanded(true)}
                    data-nav="linkpads"
                    data-linkpads="pill"
                    aria-label="Show room code and QR"
                    className="fixed z-[60] font-mono text-[10px] tracking-[0.25em] px-2 py-1 border rounded"
                    style={{ top: 'calc(2.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))', color: '#7dd3fc', borderColor: 'rgba(255,255,255,0.3)', background: 'rgba(0,0,0,0.35)' }}
                >
                    {ui.code}
                </button>
                <p data-linkpads="hint" className="fixed z-[60] left-1/2 -translate-x-1/2 font-mono text-[10px] tracking-[0.2em] text-white/50 pointer-events-none" style={{ bottom: 'calc(0.5rem + var(--sab, 0px))' }}>
                    join jalfern.com/retrogames/pad · code {ui.code}
                </p>
            </>
        )
    }

    // Waiting for a phone: one clear join card, centred, big room code + the URL,
    // nothing else crowding it. Tap the ✕ to close.
    return (
        <div
            data-nav="linkpads"
            data-linkpads="card"
            className="fixed z-[60] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-3 px-8 py-6 rounded-2xl border border-white/25 bg-black/70 backdrop-blur-md font-mono text-white text-center select-none"
        >
            <p className="text-[10px] tracking-[0.4em] text-white/45">LINK PADS · {ui.phase === 'connecting' ? 'CONNECTING…' : 'OPEN'}</p>
            <p className="text-5xl tracking-[0.35em] text-sky-300" style={{ textShadow: '0 0 18px rgba(125,211,252,0.35)' }}>{ui.code}</p>
            {qr && (
                <svg
                    data-nav="linkpads-qr"
                    viewBox={`0 0 ${qr.dim} ${qr.dim}`}
                    shapeRendering="crispEdges"
                    width={168}
                    height={168}
                    className="rounded-md bg-white p-1.5"
                    aria-label="Scan to join"
                >
                    <rect width={qr.dim} height={qr.dim} fill="#fff" />
                    <path d={qr.d} fill="#000" />
                </svg>
            )}
            <p className="text-[11px] tracking-[0.15em] text-white/70">open <span className="text-white">jalfern.com/retrogames/pad</span></p>
            <p className="text-[10px] tracking-[0.2em] text-white/40">{qr ? 'scan the code (or type it)' : 'enter this code on your phone'}</p>
            <button onClick={() => (narrow ? setExpanded(false) : close())} className="mt-1 px-4 py-1 rounded-full border border-white/25 text-[10px] tracking-[0.3em] text-white/70 hover:bg-white/10">{narrow ? 'BACK' : 'CLOSE'}</button>
        </div>
    )
}

export default LinkPads
