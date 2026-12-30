import { useEffect, useState } from 'react'

const MIN_ASPECT = 4 / 3

// #1147: fixed-resolution titles are landscape (4:3 and wider). In an iPhone
// portrait they letterbox down to a barely-legible band — ask for a rotate
// instead. Shown only while the device is portrait AND the route hosts a
// canvas whose intrinsic size is wider than 4:3 (so portrait-native UI and
// menu screens stay unaffected). Auto-clears on rotation; a stubborn player
// can dismiss it for this visit. The card itself must be CLICK-THROUGH
// (#1673): a centered fixed card covers the middle of the stage, and MagicCarpet's
// portrait canvas band — including its spell tray — sits exactly there, so real
// gameplay taps vanished under the hint. Only the dismiss button takes pointers.
export default function RotateHint() {
    const [portrait, setPortrait] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia?.('(orientation: portrait)').matches === true)
    const [wide, setWide] = useState(false)
    const [dismissed, setDismissed] = useState(false)
    const [answered, setAnswered] = useState(false)

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return
        const mq = window.matchMedia('(orientation: portrait)')
        const onMq = (e) => setPortrait(e.matches)
        mq.addEventListener('change', onMq)
        const scan = () => {
            for (const c of document.querySelectorAll('canvas')) {
                // adaptive canvases rescale to any aspect (MINESWEEPER) — the
                // letterbox problem this hint exists for cannot occur (#1353)
                if (c.dataset.adaptive) continue
                // #8572: a HIDDEN canvas is not on screen and cannot letterbox
                // anything. The legacy refuge and the StrictMode lost-context
                // retry leave the old canvas in the DOM at display:none with an
                // untouched 300x150 buffer (aspect 2.0) — scanning it lit this
                // card over a portrait race on the phone auto-fallback path,
                if (getComputedStyle(c).display === 'none') continue
                // the one path every real phone takes (#1147's own premise:
                // the card asks for a rotation the device already has).
                if (c.width > 0 && c.height > 0 && c.width / c.height >= MIN_ASPECT) { setWide(true); return }
            }
            setWide(false)
        }
        scan()
        const iv = setInterval(scan, 500)
        return () => { mq.removeEventListener('change', onMq); clearInterval(iv) }
    }, [])

    // #8732: the card answers itself to the first tap-through. #1673 made it
    // click-through so play taps never vanish under it — a tap that reaches
    // the game is a tap that chose play over rotation, and the ask is for
    // BEFORE play: a live run under an unanswered card flies blind (the scout's
    // phone leg played a whole opening blind under it). The answer is recorded
    // from MOUNT, not from when the card appears: the wide-canvas scan runs on
    // a 500ms interval, so on a cold boot the card can land AFTER the player's
    // first tap — and that tap already started the run. Recording from mount is
    // what keeps the card an ask-before-play instead of a card-over-live-play.
    // Rotation still clears it on its own and the dismiss button stays.
    //
    // #11526: the listener rides the CAPTURE phase. A game element that
    // stopPropagation()s its pointerdown (BLOB BATTLE's rung chip, the Tetris
    // entry panel, ~20 games' menu chips) still REACHES the game — it acts —
    // but the bubble phase never sees it, so the tap went unanswered: on a
    // cold portrait boot the card landed over the rung picker AFTER the first
    // chip tap, and the second pick-tap started the match blind (#4971's own
    // law, "a pick is never a start", broken by this interaction). Capture
    // fires before any target handler, so every tap that starts on the page
    // answers the card — swallowed or not. That is #8732's law made whole:
    // the chip's tap DID reach the game; the bubble phase simply could not
    // see it. The game's own stopPropagation stays (the tap still never
    // bubbles to a start handler).
    useEffect(() => {
        const onDown = () => setAnswered(true)
        window.addEventListener('pointerdown', onDown, true)
        return () => window.removeEventListener('pointerdown', onDown, true)
    }, [])
    // #11752: the card lands mid-screen, exactly where a title's own modal
    // surfaces live on a phone — a MYST puzzle panel, a brother's book card
    // sat behind it until dismissed. A game may publish
    // data-modal-surface="1" on <html> while one of its own modal surfaces is
    // open; the card then holds off until it closes. The ask is for BEFORE
    // play, and an open surface IS play. Opt-in: no other title publishes the
    // attribute, so no other title's behavior changes.
    const [modalOpen, setModalOpen] = useState(false)
    useEffect(() => {
        const read = () => setModalOpen(document.documentElement.dataset.modalSurface === '1')
        const mo = new MutationObserver(read)
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-modal-surface'] })
        read()
        return () => mo.disconnect()
    }, [])
    // #1748: publish the hint state so attract screens can get out of its way —
    // the card lands dead-center, exactly where fixed-resolution titles put
    // their taglines (lemmings/myst/arena-archery text covered the dismiss
    // button). Games hide centered attract copy while this attribute is set.
    const show = portrait && wide && !dismissed && !answered && !modalOpen
    useEffect(() => {
        if (show) document.documentElement.dataset.rotateHint = '1'
        else delete document.documentElement.dataset.rotateHint
    }, [show])
    useEffect(() => () => { delete document.documentElement.dataset.rotateHint }, [])

    if (!show) return null

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-none">
            <div className="pointer-events-none flex flex-col items-center gap-3 rounded-xl border border-white/25 bg-black/85 px-6 py-5 text-center backdrop-blur-sm">
                <svg viewBox="0 0 24 24" className="w-8 h-8 text-white animate-pulse" fill="none" stroke="currentColor" strokeWidth={1.5}>
                    <rect x="7" y="2.5" width="10" height="19" rx="2" />
                    <path d="M13 2.5c4 .4 7 3.2 8.4 7" strokeLinecap="round" strokeDasharray="2 3" />
                </svg>
                <p className="font-mono text-[11px] tracking-[0.3em] text-white">ROTATE YOUR PHONE</p>
                {/* #12599: the way out names the ACTION, not the state. The card
                    only ever shows on a portrait device, so "PLAY IN PORTRAIT"
                    read as an instruction to enter a mode the viewer is already
                    in — and beside the ROTATE ask it contradicted itself on the
                    one device it shows on. "PLAY ANYWAY" declines the ask without
                    claiming the letterboxed view is a mode anyone chooses. */}
                <button
                    data-nav="rotate-dismiss"
                    onClick={() => setDismissed(true)}
                    className="pointer-events-auto font-mono text-[10px] tracking-[0.2em] text-white/60 border border-white/25 rounded-md px-2.5 py-1 hover:opacity-100"
                >
                    PLAY ANYWAY
                </button>
            </div>
        </div>
    )
}
