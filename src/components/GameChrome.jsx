import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { GAMES } from '../config/games'
import { dispatchPause } from '../utils/pauseEvent'
import { makeRing, startKeyboardRing, captureFeedback, submitFeedback, probeFeedback, installTypingGuard, saveJonKey, readJonKey, appendPhrase, dictationSupported, outboxAdd, flushOutbox, outboxPending, retryDelayMs, saveDraft, loadDraft, clearDraft, installNoteSync } from '../utils/feedback'
import { startSpeechListen } from '../utils/speechListen'
import RotateHint from './RotateHint'

// Safari private mode makes the window.localStorage ACCESSOR itself throw
// (SecurityError) — every read or write of the property, not just quota
// failures. One safe accessor for the whole chrome (#3476, autoRecord's ls()
// law): blocked storage answers as a silent empty store, so drafts and the
// outbox degrade to this-visit-only instead of throwing page errors.
const EMPTY_STORE = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const lsSafe = () => { try { return window.localStorage } catch { return EMPTY_STORE } }

// Shared in-game chrome (#437): two always-visible corner buttons on every game
// screen, sized for a thumb inside the iOS safe area. Installed in fullscreen
// PWA mode there is no address bar and no '?' key, so without these a phone
// player has no way back to the showcase and no way to pause.
//
// PAUSE does NOT reimplement pause per game — it dispatches the same synthetic
// '?' KeyboardEvent VirtualControls already uses for arrows, so it lands in each
// game's own pause handler and does exactly what '?' does there (incl. Mario
// Original, whose '?' returns to the /mario options menu).
//
// FEEDBACK (#737): a third thumb button that captures a note plus the last 30 s
// of input (and a screenshot/state when the game exposes them) and files it via
// the relay. The ring is fed from the global keyboard bridge so it works on every
// title without per-game wiring; games that own the clock still send note+shot.

const isGameRoute = (pathname) =>
    pathname === '/' || GAMES.some((g) => g.path === pathname)

// #4688: the dark pills wear the cabinet's own language — ivory ink on a coal
// panel with a copper keyline (the DosShell marquee/nameplate family, #4439/
// #4379) — so on every title the corner chrome reads as fastened controls,
// not generic glass floating on black.
//
// #4715 — canvas-HUD titles (registry `topHud: true`) paint their own score
// strip inside the canvas top, exactly where these fixed pills sit: at ~760px
// the ARCADE pill landed on Smash TV's HI score and the mute icon rode the
// POWER meter. When a game declares the band its own, the pills recede to a
// ghost (still edge-anchored, still full on hover/focus/press — the phone
// escape hatch stays tappable by muscle memory, it just stops shouting over
// the HUD). Same spirit as the footer opt-out: the game owns its band.
const IDLE_OPACITY = 'opacity-50'
const RECEDE_OPACITY = 'opacity-[0.12] focus-visible:opacity-100'
const btn = (theme, recede = false) =>
    `z-[60] font-mono text-[10px] tracking-[0.2em] select-none px-2.5 py-1.5 rounded-md border backdrop-blur-sm transition-opacity duration-300 ${recede ? RECEDE_OPACITY : IDLE_OPACITY} hover:opacity-100 active:opacity-100 ${theme === 'dark' ? 'text-[#e8d5ae] border-[#4c3a22] bg-[#120d07]/70' : 'text-black border-black/25 bg-white/50'}`

// #4688 — desktop side chevrons. At cabinet scale the centred machine leaves
// flat black bands at the edges and the fixed pills (ARCADE/FEEDBACK left,
// PAUSE/PADS/mute right) stranded on them. These boards give the voids the
// arcade's own material: the coal woodgrain of the #4463 deck (angled grain +
// copper sheen — texture, not flat fill, ART.md §3), brighter toward the
// screen like glow spilling onto the cabinet's cheeks, a copper keyline on the
// inner edge and machined screws (#4463 recipe) pinning each board. Phones and
// small windows keep the edge-free frame. Light titles get the blond-wood
// sibling. pointer-events-none: the boards never eat input; the pills ride on
// top at z-[60]. All gradients, all original.
const RAIL_MQ = '(min-width: 1200px)'
const RAIL_W = 124

// #5160 — the rails covered the playfield edge of full-bleed titles: a canvas
// stretched to the viewport loses its outer wall columns under a z-[45] board,
// and an edge-pinned HUD lands on the wood. The shell now PUBLISHES the width
// it paints, `--rail-w` (124px while the boards show, 0px otherwise), so any
// game can inset canvas or HUD with `calc(x + var(--rail-w, 0px))` instead of
// mirroring the number by hand (the #4822 rails.js way still works — it just
// reads the same source railcheck audits). Published on the document root:
// CSS variables inherit down the DOM regardless of position/containing block,
// so a game whose stage is `fixed inset-0` (Boulder Dash) inherits it too.
// useLayoutEffect, not useEffect: publishing must land BEFORE a game's passive
// mount effect measures its container — games that size their canvas from
// clientWidth at mount must see the inset box (a plain effect runs after the
// game siblings', and the canvas would bake the full viewport width).
export { RAIL_MQ, RAIL_W }

// #11094 — the cabinet recipes live as data so a title can paint the cheek
// boards to match its own world (COMET DRIFT HD's dusk rails frame a sunset
// canyon; coal wood read as an alien border). dark/light are the #4688/#10295
// recipes verbatim; the geometry laws (#5160 publish, RAIL_W/RAIL_MQ) are
// palette-independent and untouched.
const RAIL_PALETTES = {
    dark: {
        border: '#4c3a22',
        grainA: '0.14',
        grainB: '0.09',
        sheen: 'rgba(214,171,113,0.05)',
        seam: 'rgba(0,0,0,0.55)',
        seamLip: 'rgba(238,220,186,0.10)',
        edgeA: 'rgba(0,0,0,0.35)',
        edgeB: 'rgba(0,0,0,0.55)',
        glowA: 'rgba(214,171,113,0)',
        glowB: 'rgba(214,171,113,0.06)',
        glowC: 'rgba(238,220,186,0.11)',
        base: '#080503 0%, #171008 50%, #241a0e 86%, #2e2010 100%',
        box: 'inset 0 1px 0 rgba(238,220,186,0.08), inset 0 -1px 0 rgba(0,0,0,0.85)',
        screw: 'radial-gradient(circle at 38% 32%, #585a52 0%, #2b2d28 42%, #0d0e0c 100%)',
    },
    light: {
        border: '#c9b48d',
        grainA: '0.08',
        grainB: '0.06',
        sheen: 'rgba(122,90,50,0.07)',
        seam: 'rgba(120,90,50,0.35)',
        seamLip: 'rgba(255,255,255,0.55)',
        edgeA: 'rgba(120,90,50,0.22)',
        edgeB: 'rgba(120,90,50,0.32)',
        glowA: 'rgba(255,252,240,0)',
        glowB: 'rgba(255,252,240,0.08)',
        glowC: 'rgba(255,252,240,0.16)',
        base: '#e2d5ba 0%, #e9dec7 55%, #efe6d2 100%',
        box: 'inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -1px 0 rgba(120,90,50,0.18)',
        screw: 'radial-gradient(circle at 38% 32%, #d9c9a4 0%, #a8916a 45%, #6b5a3e 100%)',
    },
    // Dusk wood for titles whose world is a low sun: the board keeps the plank
    // recipe but every warm step leans amber-ember instead of coal — deep
    // russet base brightening toward the screen, ember seam lips, bronze screws.
    dusk: {
        border: '#5c3317',
        grainA: '0.16',
        grainB: '0.10',
        sheen: 'rgba(255,150,80,0.06)',
        seam: 'rgba(12,5,0,0.6)',
        seamLip: 'rgba(255,160,100,0.12)',
        edgeA: 'rgba(12,5,0,0.4)',
        edgeB: 'rgba(12,5,0,0.6)',
        glowA: 'rgba(255,140,70,0)',
        glowB: 'rgba(255,140,70,0.07)',
        glowC: 'rgba(255,170,110,0.12)',
        base: '#150a05 0%, #251108 50%, #341a0c 86%, #3e200e 100%',
        box: 'inset 0 1px 0 rgba(255,160,100,0.10), inset 0 -1px 0 rgba(0,0,0,0.85)',
        screw: 'radial-gradient(circle at 38% 32%, #8a5a34 0%, #4a2c16 42%, #1a0e06 100%)',
    },
}

const SideRails = ({ palette = 'light' }) => {
    const [wide, setWide] = useState(() =>
        typeof window !== 'undefined' && !!window.matchMedia?.(RAIL_MQ)?.matches)
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return undefined
        const mq = window.matchMedia(RAIL_MQ)
        const on = (e) => setWide(e.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    // The boards live only on game routes (GameChrome gates before mounting
    // this), so mount/unmount is the route scoping; the mq listener keeps
    // `wide` honest across the breakpoint. Cleanup deletes the property —
    // the :root default (index.css) answers 0px for every other surface.
    useLayoutEffect(() => {
        const root = document.documentElement
        root.style.setProperty('--rail-w', wide ? `${RAIL_W}px` : '0px')
        return () => root.style.removeProperty('--rail-w')
    }, [wide])
    if (!wide) return null
    const pal = RAIL_PALETTES[palette] || RAIL_PALETTES.light
    const rails = [false, true].map((right) => (
        <div
            key={right ? 'r' : 'l'}
            data-chrome="side-rail"
            aria-hidden="true"
            className="fixed z-[45] pointer-events-none"
            style={{
                top: 0,
                bottom: 0,
                width: RAIL_W,
                ...(right ? { right: 0 } : { left: 0 }),
                [right ? 'borderLeft' : 'borderRight']: `1px solid ${pal.border}`,
                background: [
                    // #10295 grain figure: two hairline passes at mismatched angles
                    // (91/89deg) and periods (6px fine + 27px soft bands) interfere
                    // into long uneven streaks — the old single 2px/7px screen-door
                    // read as a painted border, not wood.
                    `repeating-linear-gradient(91deg, rgba(0,0,0,${pal.grainA}) 0px, rgba(0,0,0,${pal.grainA}) 1px, transparent 1px, transparent 6px)`,
                    `repeating-linear-gradient(89deg, rgba(0,0,0,${pal.grainB}) 0px, rgba(0,0,0,${pal.grainB}) 3px, transparent 3px, transparent 27px)`,
                    // copper sheen (#4688 recipe, kept as-is)
                    `repeating-linear-gradient(${right ? 92 : 88}deg, ${pal.sheen} 0px, ${pal.sheen} 1px, transparent 1px, transparent 9px)`,
                    // #10295 plank joints: two seams with a value break — a dark
                    // reveal line plus a one-step light lip under it — so the board
                    // reads as three planks, not one slab (the #4688 screws pin the
                    // outer two; positions stay as the recipe set them).
                    `linear-gradient(180deg, transparent 0%, transparent 33.8%, ${pal.seam} 33.8%, ${pal.seam} 34.4%, ${pal.seamLip} 34.4%, ${pal.seamLip} 35%, transparent 35%, transparent 67.2%, ${pal.seam} 67.2%, ${pal.seam} 67.8%, ${pal.seamLip} 67.8%, ${pal.seamLip} 68.4%, transparent 68.4%, transparent 100%)`,
                    // #10295 contact shade: a dark reveal at the inner edge where
                    // the cheek meets the play field, so the boundary reads as a
                    // joint and not a cut.
                    `linear-gradient(${right ? '270deg' : '90deg'}, transparent 0%, transparent 92%, ${pal.edgeA} 96%, ${pal.edgeB} 100%)`,
                    // #10295 screen-glow falloff: the cheek face pools light toward
                    // the play area — the falloff the flat board was missing.
                    `linear-gradient(${right ? '270deg' : '90deg'}, ${pal.glowA} 45%, ${pal.glowB} 78%, ${pal.glowC} 100%)`,
                    // the base board brightening toward the screen (recipe direction).
                    `linear-gradient(${right ? '270deg' : '90deg'}, ${pal.base})`,
                ].join(', '),
                boxShadow: pal.box,
            }}
        >
            {[{ top: '6.5rem' }, { bottom: '1.25rem' }].map((pos, i) => (
                <span key={i} style={{
                    position: 'absolute',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    background: pal.screw,
                    boxShadow: 'inset 0 1px 1px rgba(238,220,186,0.22), 0 1px 2px rgba(0,0,0,0.55), 0 0 0 2px rgba(0,0,0,0.28)',
                    ...pos,
                }} data-chrome="rail-screw" />
            ))}
        </div>
    ))
    return <>{rails}</>
}

const FeedbackButton = ({ theme, recede = false }) => {
    const ringRef = useRef(null)
    const panelRef = useRef(null)
    const keyInputRef = useRef(null)
    const noteRef = useRef(null)
    const attemptRef = useRef(0)
    const [ready, setReady] = useState(false)
    const [open, setOpen] = useState(false)
    const [note, setNote] = useState('')
    const [status, setStatus] = useState(null)
    const [toast, setToast] = useState(null)
    // Dictation (#737 "type OR dictate"): final transcripts append to the note,
    // interim words only flicker in the status line. The button hides itself
    // where no recognizer exists (Safari, headless CI) — typing always works.
    const micOk = dictationSupported()
    const listenRef = useRef(null)
    const [listening, setListening] = useState(false)
    const [heard, setHeard] = useState('')
    const [micErr, setMicErr] = useState(null)
    const [keySaved, setKeySaved] = useState(() => {
        try { return !!readJonKey(lsSafe()) } catch { return false }
    })

    useEffect(() => {
        let alive = true
        probeFeedback().then((ok) => { if (alive) setReady(ok) })
        return () => { alive = false }
    }, [])

    // #3407: a failed send lives on in localStorage until the relay takes it. The
    // first flush runs the moment the button is ready — a report kept on a phone
    // that was offline all night rides the next launch — then attempts back off
    // (10 s → 300 s cap). A delivered retry confirms with its issue number.
    // The scheduler is this effect (one driver, one timer): `pending` says there
    // is work, `tick` re-arms after every failed attempt even when the count is
    // unchanged, and the attempt counter (a ref) sets the backoff.
    const [pending, setPending] = useState(0)
    const [tick, setTick] = useState(0)

    const deliver = useCallback(async () => {
        if (!outboxPending(lsSafe())) { attemptRef.current = 0; setPending(0); return }
        const res = await flushOutbox({ storage: lsSafe() })
        if (res.sent.length) {
            // A delivered report is no longer a draft — but only its own text is
            // cleared: a fresh note being typed right now is the player's, never ours.
            if (loadDraft(lsSafe()) === res.sent[0].note) clearDraft(lsSafe())
            const n = String(res.sent[0].issue || '?').split('/').pop()
            setToast(`kept report delivered #${n}`)
            setTimeout(() => setToast(null), 2600)
        }
        attemptRef.current = res.pending ? Math.max(1, res.maxAttempts) : 0
        setPending(res.pending)
        setTick((t) => t + 1)
    }, [])

    useEffect(() => {
        if (!ready) return undefined
        // next-tick so the flush (and its state updates) is not a sync cascade:
        // the outbox is an external store, its answer arrives async anyway.
        const t = setTimeout(() => { if (outboxPending(lsSafe())) deliver() }, 0)
        return () => clearTimeout(t)
    }, [ready, deliver])

    useEffect(() => {
        if (!ready || !pending) return undefined
        const t = setTimeout(deliver, retryDelayMs(attemptRef.current))
        return () => clearTimeout(t)
    }, [ready, pending, tick, deliver])

    useEffect(() => {
        if (!ready) return undefined
        const ring = makeRing()
        ringRef.current = ring
        return startKeyboardRing(ring)
    }, [ready])

    const stopDictation = useCallback(() => {
        if (listenRef.current) { listenRef.current.stop(); listenRef.current = null }
        setListening(false)
        setHeard('')
    }, [])

    // Unmount must silence the mic too — a left-running recognizer keeps the
    // orange dot lit after the game screen is gone.
    useEffect(() => stopDictation, [stopDictation])

    const closePanel = useCallback(() => {
        setOpen(false)
        setStatus(null)
        stopDictation()
        dispatchPause()
    }, [stopDictation])

    // #905: the panel is its OWN screen, not a card floating over the game/help
    // overlay, and its keys never reach the game (capture-phase guard) — Space
    // stays a space, arrows move the caret, and the replay ring records the
    // gameplay, not the complaint.
    useEffect(() => {
        if (!open) return undefined
        // #3407: a reopened panel restores the draft — a dictated complaint survives
        // closing, navigating, even a killed tab; the report was made, it stays made.
        // Next-tick: localStorage is external state, and the panel itself animates
        // in for ~220 ms — the words land before the box is fully on screen.
        const t0 = setTimeout(() => {
            const draft = loadDraft(lsSafe())
            if (draft && noteRef.current && !noteRef.current.value) setNote(draft)
        }, 0)
        const unguard = installTypingGuard(panelRef.current, undefined, (e) => {
            if (e.key === 'Escape') closePanel()
        })
        // Native listeners on the box itself: dictation inserts WITHOUT keypresses,
        // and where React's synthetic change dedupes one away, this catches it —
        // what is visible gets enabled, drafted and sent.
        const unsync = installNoteSync(noteRef.current, (v) => {
            setNote(v)
            saveDraft(v, lsSafe())
        })
        return () => { clearTimeout(t0); unguard(); unsync() }
    }, [open, closePanel])

    // Every state-side change (the mic button's appendPhrase, restores) rides the
    // draft too — the native listener only sees user-side insertions. Empty is
    // NEVER saved from here: on reopen the state is still blank for a tick while
    // the restore reads the stored draft, and saving that blank would delete it.
    // (A user emptying the box clears the draft through the native listener.)
    useEffect(() => {
        if (open && note) saveDraft(note, lsSafe())
    }, [open, note])

    const send = async () => {
        // Read from the DOM when possible: whatever is visible in the box is what
        // gets sent (dictation can write the textarea through a path React missed).
        const text = noteRef.current ? noteRef.current.value : note
        if (!text.trim()) {
            setStatus('nothing to send — type or dictate first')
            return
        }
        setStatus('sending…')
        const payload = captureFeedback({ note: text, ring: ringRef.current, route: window.location.pathname })
        const res = await submitFeedback(payload)
        if (res.ok) {
            const n = (res.issue || '').split('/').pop()
            setNote('')
            if (noteRef.current) noteRef.current.value = ''
            clearDraft(lsSafe())
            closePanel()
            setToast(`sent #${n}`)
            setTimeout(() => setToast(null), 1800)
        } else {
            setNote(text)
            // Kept on the device and retried until the relay takes it — never lost.
            outboxAdd(payload, lsSafe())
            attemptRef.current = 0
            setPending(outboxPending(lsSafe()))
            setTick((t) => t + 1)
            setStatus(`failed: ${res.err} — kept on device, retrying`)
        }
    }

    const toggleDictation = () => {
        if (listening) { stopDictation(); return }
        setMicErr(null)
        setHeard('')
        const h = startSpeechListen({
            onPhrase: (p) => setNote((n) => appendPhrase(n, p)),
            onHeard: (partial) => setHeard(partial),
            onError: (code) => {
                // Soft wobbles (no-speech/aborted/network) self-rearm inside
                // speechListen; a hard failure lands `active:false` — then the
                // button drops back to idle and says why typing still works.
                if (!h.active) {
                    listenRef.current = null
                    setListening(false)
                    setHeard('')
                    setMicErr(code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture'
                        ? 'mic blocked — type instead'
                        : `mic stopped (${code})`)
                }
            },
        })
        if (!h.supported) { setMicErr('no mic on this browser'); return }
        listenRef.current = h
        setListening(true)
    }

    const saveKey = () => {
        const v = keyInputRef.current ? keyInputRef.current.value : ''
        const stored = saveJonKey(v, lsSafe())
        if (stored) {
            setKeySaved(true)
            if (keyInputRef.current) keyInputRef.current.value = ''
        }
    }

    // #886: typing a report mid-game must not cost lives — toggling the panel
    // toggles the game's own pause too (same synthetic '?' as the PAUSE button,
    // so open pauses and close resumes on every title that speaks '?').
    const toggle = () => {
        setOpen((v) => !v)
        dispatchPause()
    }

    if (!ready) return null

    const dark = theme === 'dark'
    const edge = dark ? 'border-white/30' : 'border-black/30'

    return (
        <>
            <button
                data-feedback="open"
                data-recede={recede ? '1' : undefined}
                aria-label="Feedback"
                onClick={toggle}
                className={`${btn(theme, recede)} fixed`}
                style={{ top: 'calc(2.75rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' }}
            >
                FEEDBACK
            </button>
            {toast && (
                <div
                    data-feedback="toast"
                    className={`z-[75] fixed px-3 py-1.5 rounded-md border backdrop-blur-sm font-mono text-[10px] tracking-[0.2em] ${dark ? 'text-[#e8d5ae] border-[#4c3a22] bg-[#120d07]/85' : 'text-black border-black/25 bg-white/80'}`}
                    style={{ top: 'calc(2.75rem + var(--sat, 0px))', left: 'calc(7rem + var(--sal, 0px))' }}
                >
                    {toast}
                </div>
            )}
            {open && (
                <div
                    ref={panelRef}
                    data-feedback="panel"
                    className={`fixed inset-0 z-[80] flex items-center justify-center p-4 ${dark ? 'text-white bg-zinc-950' : 'text-black bg-zinc-100'}`}
                >
                    <div className={`w-[min(24rem,92vw)] rounded-lg border p-4 ${dark ? 'border-white/25 bg-black/60' : 'border-black/25 bg-white/70'}`}>
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] tracking-[0.3em]">FEEDBACK</span>
                            <button
                                data-feedback="close"
                                aria-label="Close feedback"
                                onClick={closePanel}
                                className={`text-[10px] font-mono tracking-widest px-2 py-1 rounded border ${edge}`}
                            >
                                CLOSE
                            </button>
                        </div>
                        <textarea
                            data-feedback="note"
                            ref={noteRef}
                            autoFocus
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="What happened? (last 30s of input is attached)"
                            rows={4}
                            maxLength={2000}
                            className={`mt-3 w-full resize-none rounded border p-2 text-xs font-mono outline-none ${dark ? 'bg-black/40 border-white/20' : 'bg-black/5 border-black/20'}`}
                        />
                        <div className="mt-2 flex items-center gap-2">
                            {keySaved ? (
                                <span data-feedback="keystored" className="text-[10px] font-mono opacity-70">Jon key saved on this device</span>
                            ) : (
                                <>
                                    <input
                                        data-feedback="keyinput"
                                        ref={keyInputRef}
                                        type="password"
                                        placeholder="Jon key (optional)"
                                        className={`min-w-0 flex-1 rounded border px-2 py-1 text-[10px] font-mono outline-none ${dark ? 'bg-black/40 border-white/20' : 'bg-black/5 border-black/20'}`}
                                    />
                                    <button
                                        data-feedback="keysave"
                                        onClick={saveKey}
                                        className={`text-[10px] font-mono tracking-widest px-2 py-1 rounded border ${edge}`}
                                    >
                                        SAVE KEY
                                    </button>
                                </>
                            )}
                        </div>
                        {(listening || micErr) && (
                            <div data-feedback="heard" className={`mt-2 text-[10px] font-mono truncate ${dark ? 'text-white/70' : 'text-black/60'}`}>
                                {micErr || (listening ? `listening… ${heard}` : '')}
                            </div>
                        )}
                        <div className="mt-3 flex items-center justify-between gap-2">
                            <button
                                data-feedback="send"
                                onClick={send}
                                disabled={!note.trim() || status === 'sending…'}
                                className={`text-[10px] font-mono tracking-widest px-2 py-1 rounded border ${edge} disabled:opacity-40`}
                            >
                                SEND
                            </button>
                            {micOk && (
                                <button
                                    data-feedback="mic"
                                    onClick={toggleDictation}
                                    className={`text-[10px] font-mono tracking-widest px-2 py-1 rounded border ${edge} ${listening ? 'opacity-100' : ''}`}
                                >
                                    {listening ? '■ STOP' : 'DICTATE'}
                                </button>
                            )}
                            {status && <span className="text-[10px] font-mono opacity-70 truncate">{status}</span>}
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

const GameChrome = ({ theme = 'light', topHud = false, railPalette }) => {
    const location = useLocation()
    const navigate = useNavigate()
    if (!isGameRoute(location.pathname)) return null

    return (
        <>
            {/* #11094: railPalette lets a title paint the cheek boards to its own
                world (registry field); without it the rails follow the theme. */}
            <SideRails palette={railPalette || theme} />
            <button
                data-nav="arcade"
                data-recede={topHud ? '1' : undefined}
                aria-label="Arcade"
                onClick={() => navigate('/games')}
                className={`${btn(theme, topHud)} fixed`}
                style={{ top: 'calc(0.75rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))' }}
            >
                ARCADE
            </button>
            <button
                data-nav="pause"
                data-recede={topHud ? '1' : undefined}
                aria-label="Pause"
                onClick={dispatchPause}
                className={`${btn(theme, topHud)} fixed`}
                style={{ top: 'calc(0.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}
            >
                PAUSE
            </button>
            <FeedbackButton theme={theme} recede={topHud} />
            <RotateHint />
        </>
    )
}

export default GameChrome
