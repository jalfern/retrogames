import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { packPages } from '../utils/textFit'
import { audioController } from '../utils/AudioController.js'
import { WATCH_KEY, gameHasWatch } from '../utils/watch'
import { typesFor, currentPadType, setPadType, PAD_TYPE_LABELS } from './padTypes'

// #1099: the shared help screen must never overflow a phone. Blocks (title,
// description, each control row) are measured against the live viewport and
// packed into pages with packPages — desktop keeps the old single column;
// short screens flip pages with thumb-sized ‹ › buttons, swipe, or the
// arrow keys. The RESUME button stays pinned on every page.

// #6168 slice 3: the optional pinned action menu (WR64's championship pause
// sheet: CONTINUE / RETIRE / START FROM BEGINNING / QUIT THE GAME). Tones are
// the menu's ink; games that pass no `actions` render byte-identical help.
const SEASON_TONES = { sky: '#7de8ff', ember: '#f87171', gold: '#ffd840', mist: '#9ca3af' }

// #9799 — the optional map page: the overlay knows no geography, only a draw
// callback (the same contract as `guide`/`ledger` — games that pass no `map`
// render byte-identical). The canvas mounts only on the page the packer gives
// it, so the draw runs on mount; the game owns every pixel.
const PauseMap = ({ map }) => {
    const ref = useRef(null)
    useEffect(() => {
        const cv = ref.current
        if (!cv || typeof map?.draw !== 'function') return
        const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)
        const w = map.w || 420, h = map.h || 300
        cv.width = Math.round(w * dpr)
        cv.height = Math.round(h * dpr)
        const ctx = cv.getContext('2d')
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        map.draw(ctx, w, h)
    }, [map])
    return (
        <canvas
            ref={ref}
            data-pause-map=""
            width={map.w || 420}
            height={map.h || 300}
            className="w-full max-w-md rounded border border-gray-700"
        />
    )
}

const PauseOverlay = ({ game, badge, ledger, map, mute, onResume, actions = null, actionsTitle = '', actionSel = -1 }) => {
    const bodyRef = useRef(null)
    const mirrorRef = useRef(null)
    const touchRef = useRef(null)
    const [groups, setGroups] = useState(null)
    // #9529: per-page overflow flags — a page whose packed height exceeds the
    // body can never be paged INTO fitting (an oversized block claims a page
    // and still overflows), so that page scrolls instead of clipping.
    const [pageOver, setPageOver] = useState([])
    const [page, setPage] = useState(0)
    // hint starts on: it renders only while pages > 1, and the effect below
    // schedules its 3 s fade (no synchronous setState in an effect body).
    const [showHint, setShowHint] = useState(true)
    const prevPage = useRef(0)

    // #3108 — per-game controller choice. Games list the types they support
    // in the registry (`pad.supports`); touch players switch here and the
    // choice is remembered per game. The row only exists when there IS a
    // choice to make (more than one supported type, real touch device).
    const pad = game?.pad || null
    const padTypes = typesFor(pad)
    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0)
    // #8296 — the phone form: a game that declares `touchControls` shows
    // those rows on a touch device (what the ON-SCREEN buttons do), and the
    // keyboard rows stay for the keyboard. No declaration = byte-identical.
    const controls = (isTouch && Array.isArray(game?.touchControls) && game.touchControls.length)
        ? game.touchControls
        : (game?.controls || [])
    const [padType, setPadTypeNow] = useState(() => currentPadType(pad))
    useEffect(() => {
        const on = () => setPadTypeNow(currentPadType(pad))
        window.addEventListener('retrogames:padtype', on)
        return () => window.removeEventListener('retrogames:padtype', on)
    }, [pad])
    const blocks = [
        <div key="t" className="text-4xl font-bold text-[#ff0000] drop-shadow-[2px_2px_0_rgba(255,255,255,0.5)] text-center">
            {game.label}
        </div>,
        ...(badge
            ? [<div key="b" className="text-lg text-[#ffd840] tracking-widest text-center">{badge}</div>]
            : []),
        ...(game.description
            ? [<div key="d" className="text-lg max-w-2xl text-center text-gray-300">{game.description}</div>]
            : []),
        ...(controls.length
            ? [
                // #4964 item 5: the CONTROLS section (header -> rows -> the "?"
                // toggle row) is tagged so the packer can keep it whole on one
                // page and the gate can measure it; the tag rides the mirror
                // copy too, which is how textfitcheck reads the section height.
                <div key="ch" data-ctl="head" className="text-xl font-bold text-[#ffff00] border-b border-gray-700 pb-2 w-full max-w-md text-left">CONTROLS</div>,
                ...controls.map((control, i) => (
                    <div key={`c${i}`} data-ctl="row" className="flex items-center w-full max-w-md text-base text-gray-100 text-left">
                        <span className="text-[#00ff00] mr-2">▶</span>
                        {control}
                    </div>
                )),
                <div key="cq" data-ctl="end" className="flex items-center pt-2 border-t border-gray-800 text-gray-400 w-full max-w-md text-base text-left">
                    <span className="mr-2">?</span>
                    Toggle Help / Pause
                </div>,
            ]
            : []),
        // #3108 — CONTROLLER row: the player picks the overlay shape for THIS
        // game; every type feeds the same one pad, so nothing else changes.
        ...(isTouch && padTypes.length > 1
            ? [
                <div key="ph" className="text-xl font-bold text-[#ffff00] border-b border-gray-700 pb-2 w-full max-w-md text-left">CONTROLLER</div>,
                <div key="pc" data-padtypes className="flex flex-wrap gap-2 w-full max-w-md justify-start">
                    {padTypes.map((t) => (
                        <button
                            key={t}
                            data-padtype={t}
                            onClick={() => { audioController.playTone(660, 0.05, 'square', 0.15); setPadType(pad, t) }}
                            className={`rounded-full px-4 py-2 min-h-11 text-sm font-bold tracking-wider transition-colors ${padType === t
                                ? 'bg-[#00ff00] text-black'
                                : 'bg-gray-800 text-gray-200 border border-gray-600'}`}
                        >
                            {PAD_TYPE_LABELS[t]}
                        </button>
                    ))}
                </div>,
            ]
            : []),
        // #1656 — Jon couldn't find the watch on his phone. The help screen is
        // where he looks, so watched titles get an action row here: resume,
        // then seat the watcher on the run that is already up (~180 ms lets
        // the unpause flush before KeyY lands).
        ...(gameHasWatch(game)
            ? [
                <button
                    key="watch"
                    data-watch-pause="1"
                    onClick={() => {
                        onResume()
                        const fire = (type, code, key) => window.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true }))
                        setTimeout(() => {
                            fire('keydown', WATCH_KEY, 'y')
                            fire('keyup', WATCH_KEY, 'y')
                        }, 180)
                    }}
                    className="min-h-[44px] mt-2 px-6 py-2 rounded-full bg-emerald-500 border-2 border-emerald-200 text-white font-bold text-base tracking-wider"
                >
                    ▶ WATCH — PLAY IT FOR ME
                </button>,
            ]
            : []),
        // #1572 guidance tab: an optional, game-authored rules page (the
        // original cart's fold-out map/hint sheet). It rides the same paged
        // packing as controls and renders ONLY when a game registers a guide,
        // so every other help screen is byte-for-byte unchanged. Each line is
        // a string or { color, text } — color draws a small swatch glyph.
        ...(game?.guide?.length
            ? [
                <div key="gh" className="text-xl font-bold text-[#00ffff] border-b border-gray-700 pb-2 w-full max-w-md text-left pt-2">GUIDE</div>,
                ...game.guide.map((line, i) => {
                    const g = typeof line === 'string' ? { text: line } : line
                    return (
                        <div key={`g${i}`} className="flex items-start w-full max-w-md text-base text-gray-100 text-left">
                            {g.color
                                ? <span aria-hidden className="mr-2 mt-1 inline-block w-3 h-3 rounded-sm shrink-0 border border-white/40" style={{ background: g.color }} />
                                : <span className="text-[#ffff00] mr-2 mt-0.5">◆</span>}
                            <span>{g.text}</span>
                        </div>
                    )
                }),
            ]
            : []),
        // #9799 — the journey map: an optional, game-authored canvas page
        // (the fold-out map the old carts carried). It rides the same paged
        // packing as controls and renders ONLY when a game passes a `map`,
        // so every other help screen is byte-for-byte unchanged.
        ...(map?.draw
            ? [
                <div key="mh" className="text-xl font-bold text-[#ffd840] border-b border-gray-700 pb-2 w-full max-w-md text-left pt-2">{map.title || 'MAP'}</div>,
                <PauseMap key="mc" map={map} />,
            ]
            : []),
        // #2713 tail 4 — an optional, game-authored ledger: what the game's own
        // rooms (or whatever it tracks) have earned THIS run. The content is
        // entirely game-side — the overlay knows no room names, only rows —
        // { text, n, color } — and the section renders ONLY when a game passes
        // one, so every other help screen stays byte-for-byte unchanged. Each
        // row draws a pip row: one pip per earned unit, capped at eight so a
        // long tally can never eat the sheet; the exact number rides the text.
        ...(ledger?.rows?.length
            ? [
                <div key="lh" className="text-xl font-bold text-[#ffd840] border-b border-gray-700 pb-2 w-full max-w-md text-left pt-2">{ledger.title}</div>,
                ...ledger.rows.map((row, i) => (
                    <div key={`l${i}`} data-ledger-row={row.text} className="flex items-center w-full max-w-md text-base text-gray-100 text-left">
                        <span aria-hidden className="mr-2 mt-1 inline-block w-3 h-3 rounded-sm shrink-0 border border-white/40" style={{ background: row.color }} />
                        <span>{row.text}</span>
                        <span aria-hidden className="ml-2 flex gap-1">
                            {Array.from({ length: Math.min(Math.max(row.n || 0, 0), 8) }, (_, j) => (
                                <span key={j} className="w-1.5 h-1.5 rounded-full" style={{ background: row.color }} />
                            ))}
                        </span>
                    </div>
                )),
            ]
            : []),
        // #1636: research write-up link, only for titles that register one.
        ...(game?.research
            ? [
                <Link
                    key="rs"
                    to={game.research}
                    data-research-link=""
                    className="text-base tracking-wider text-[#7de8ff] underline decoration-dotted underline-offset-4 pt-1"
                >
                    RESEARCH WRITE-UP →
                </Link>,
            ]
            : []),
    ]

    // #4964 item 5 — the CONTROLS section packs as ONE atomic range: a controls
    // list split mid-way ("Page 1 lists only Arrow Left/Right: Run") reads
    // broken. measure() is a stable callback and blocks rebuild every render,
    // so the latest blocks live in a ref the layout effect below syncs; a
    // section taller than the page still splits (packPages falls back to
    // greedy), so #1099's never-overflow holds.
    const blocksRef = useRef(blocks)

    const measure = useCallback(() => {
        const body = bodyRef.current
        const mirror = mirrorRef.current
        if (!body || !mirror) return
        const avail = body.clientHeight - 12 // #2187: slack for CI-font reflow
        // (DejaVu wraps/measures a hair wider than the mirror's first pass —
        // packing to the last pixel clipped paged help on phones)
        const heights = Array.from(mirror.children).map((el) => el.getBoundingClientRect().height)
        const bs = blocksRef.current
        const chIdx = bs.findIndex((b) => b.key === 'ch')
        const cqIdx = bs.findIndex((b) => b.key === 'cq')
        const together = chIdx >= 0 && cqIdx > chIdx ? [{ from: chIdx, to: cqIdx }] : []
        const g = packPages(heights, avail, 8, together)
        // #12541: anti-widow — on a short viewport the description never fits
        // under the title, so greedy packing left page 1 holding ONLY the
        // title: the "empty/broken" help screen a player landed on (scout
        // round 4, GALAGA and LEMMINGS-LITE at 844x390; desktop 1280x720 packs
        // fine). Join the next PLAIN block — the description — to a title-only
        // first page. The joined page overflows and SCROLLS per #9529 instead
        // of clipping, so #1099's never-overflow still holds. We never pull a
        // block that belongs to a together range, so #4964.5's whole-CONTROLS
        // rule is untouched. Desktop pages never reach this branch: their page
        // 1 already carries content.
        if (g.length > 1 && g[0].length === 1 && g[0][0] === 0 && g[1].length) {
            const next = g[1][0]
            const inRange = together.some((r) => next >= r.from && next <= r.to)
            if (!inRange) {
                g[0].push(g[1].shift())
                if (!g[1].length) g.splice(1, 1)
            }
        }
        // #9529: mark the pages whose packed height exceeds the body — those
        // pages scroll (see the body's class below) instead of clipping. Same
        // gap rule as the packer: 8px between blocks sharing a page.
        const over = g.map((idxs) => {
            let h = 0
            for (let i = 0; i < idxs.length; i++) h += heights[idxs[i]] + (i > 0 ? 8 : 0)
            return h > avail
        })
        setGroups(g)
        setPageOver(over)
        setPage((p) => Math.min(p, g.length - 1))
    }, [])

    // sync before every measure() — declared first so it runs before the
    // measure effect on mount and after each render thereafter
    useLayoutEffect(() => { blocksRef.current = blocks })

    useLayoutEffect(() => {
        measure()
        window.addEventListener('resize', measure)
        window.addEventListener('orientationchange', measure)
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure)
        return () => {
            window.removeEventListener('resize', measure)
            window.removeEventListener('orientationchange', measure)
        }
    }, [measure])

    const pages = groups ? groups.length : 1
    const visible = groups
        ? (groups[Math.min(page, groups.length - 1)] || []).map((i) => blocks[i])
        : blocks
    // #9529: the current page is taller than the body → it SCROLLS. The two
    // classes pair: justify-center on overflowed flex content pushes the top
    // of the content out of the scrollport, where no scroll can reach it, so
    // an overflowing page starts at the top instead.
    const overNow = !!pageOver[Math.min(page, pageOver.length - 1)]

    // #4984: the pager (and its hint) mount only once groups exceed one page —
    // i.e. AFTER measure() packed the pages against the PRE-pager body height.
    // Re-measure when the pager appears so every page packs against the height
    // the body will actually have; the pager eats ~60px of it, and a page packed
    // to the old avail overflowed by exactly that much (landscape HELP CLIPPED).
    const paged = pages > 1
    useEffect(() => {
        if (paged) measure()
    }, [paged, measure])

    useEffect(() => {
        if (pages <= 1) return undefined
        const onKey = (e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); setPage((p) => Math.min(p + 1, pages - 1)) }
            if (e.key === 'ArrowLeft') { e.preventDefault(); setPage((p) => Math.max(p - 1, 0)) }
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
    }, [pages])

    useEffect(() => {
        if (pages <= 1) return undefined
        const id = setTimeout(() => setShowHint(false), 3000)
        return () => clearTimeout(id)
    }, [pages])

    useEffect(() => {
        if (page !== prevPage.current) {
            prevPage.current = page
            audioController.playTone(440, 0.06, 'square', 0.04)
        }
    }, [page])

    // #9529: an oversized page scrolls; the scroll container survives page
    // swaps, so landing on a new page starts at its top — a stale offset
    // would otherwise leak across pages (or clamp mid-content).
    useEffect(() => {
        const body = bodyRef.current
        if (body && body.scrollTop) body.scrollTop = 0
    }, [page])

    const onPointerDown = (e) => { touchRef.current = e.clientX }
    const onPointerUp = (e) => {
        if (touchRef.current == null) return
        const dx = e.clientX - touchRef.current
        touchRef.current = null
        if (Math.abs(dx) < 48) return
        setPage((p) => Math.min(Math.max(p + (dx < 0 ? 1 : -1), 0), pages - 1))
    }

    return (
        <div
            data-help-fit={groups && groups.length > 1 ? 'paged' : 'single'}
            // #2899: the dim was translucent enough (black/80) that bright HUD
            // ink drawn under it — attract titles, JALFERN.COM — still read at
            // 20% and collided with the card copy. At /95 the frozen game is a
            // whisper of presence; nothing underneath competes with the sheet.
            //
            // #4984: FIXED, not absolute. Titles that mount this inside their
            // letterboxed 4:3 stage (Pitfall, MissileCommand, Pacman, …) were
            // crushed on phone-portrait — the stage is only ~268px tall there,
            // so pager + RESUME + hint left the help body a 26px sliver and
            // every page overflowed (HELP CLIPPED). Fixed resolves against the
            // viewport, escaping any container; for root-mounted titles the box
            // is identical (their root is fixed inset-0), so the sheet reads
            // the same everywhere.
            className="fixed inset-0 bg-black/95 flex flex-col items-center text-white z-50 p-6 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:pt-3 [@media(max-height:500px)]:pb-[calc(env(safe-area-inset-bottom)+0.5rem)] font-mono overflow-hidden"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
        >
            {/* #5003: the mirror must measure at the BODY's width, not the
                viewport's. An absolute w-full mirror resolved against the root's
                PADDING box (the whole viewport), while the in-flow body is the
                viewport minus p-6 — on a 390px phone the mirror measured text
                48px wider than it rendered: fewer wrapped lines, a total that
                fit one page ("single"), and a body that clipped anyway
                (IRONKEEP @phone-portrait HELP CLIPPED). A relative wrapper
                around both makes the mirror's containing block the body's own
                box, so the widths match by construction on every viewport;
                the mirror stays the body's previousElementSibling, which is
                how the #4964.5 gate reads the CONTROLS section. */}
            <div className="relative flex-1 min-h-0 w-full">
                <div ref={mirrorRef} aria-hidden className="invisible absolute top-0 left-0 flex w-full flex-col items-center gap-2">
                    {blocks}
                </div>

                <div data-help-body="" ref={bodyRef} className={`absolute inset-0 flex flex-col items-center gap-2 ${overNow ? 'overflow-y-auto justify-start' : 'justify-center overflow-hidden'}`}>
                    {visible}
                </div>
            </div>

            {pages > 1 && (
                <div className="flex flex-col items-center gap-1 mt-2">
                    {showHint && (
                        <div data-help-hint="" className="text-[10px] tracking-wider text-gray-400 animate-pulse">
                            swipe or use ‹ › to page
                        </div>
                    )}
                    <div className="flex items-center gap-4" data-help-pager="">
                        <button
                            data-help-prev=""
                            aria-label="Previous help page"
                            onClick={() => setPage((p) => Math.max(p - 1, 0))}
                            disabled={page === 0}
                            className="min-h-[44px] min-w-[44px] px-3 text-2xl border-2 border-white rounded-lg disabled:opacity-30"
                        >
                            ‹
                        </button>
                        <div className="flex items-center gap-1.5" data-help-dots="" aria-hidden>
                            {Array.from({ length: pages }, (_, i) => (
                                <span
                                    key={i}
                                    className={`w-1.5 h-1.5 rounded-full transition-colors ${i === page ? 'bg-white' : 'bg-gray-600'}`}
                                />
                            ))}
                        </div>
                        <span data-help-page={`${page + 1}/${pages}`} className="text-sm tracking-[0.3em] text-gray-300">
                            {page + 1}/{pages}
                        </span>
                        <button
                            data-help-next=""
                            aria-label="Next help page"
                            onClick={() => setPage((p) => Math.min(p + 1, pages - 1))}
                            disabled={page === pages - 1}
                            className="min-h-[44px] min-w-[44px] px-3 text-2xl border-2 border-white rounded-lg disabled:opacity-30"
                        >
                            ›
                        </button>
                    </div>
                </div>
            )}

            {/* #6168 slice 3 — an optional pinned action menu, above the mute
                row and RESUME (outside the paged body, so the help pager never
                competes with it). The cursor rides `actionSel`; ▲▼/A/ENTER are
                the game's keys, a tap picks directly. #9518: on a short
                viewport (phone landscape, 844x390) the vertical menu alone ate
                140px of the column and crushed the paged body to a sliver —
                there it packs as one centered row instead. */}
            {actions?.length > 0 && (
                <div data-season-menu="" className="mt-2 flex flex-col gap-1 w-full max-w-xs shrink-0 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:flex-wrap [@media(max-height:500px)]:justify-center [@media(max-height:500px)]:w-auto [@media(max-height:500px)]:max-w-full">
                    {actionsTitle && (
                        <div className="text-center text-[10px] tracking-[0.3em] text-gray-400">{actionsTitle}</div>
                    )}
                    {actions.map((a, i) => {
                        const tone = SEASON_TONES[a.tone] || '#ffffff'
                        const sel = i === actionSel
                        return (
                            <button
                                key={a.label}
                                data-season-action={a.label}
                                aria-pressed={sel}
                                onClick={a.onPick}
                                className="min-h-[40px] px-4 py-1 rounded-lg border-2 text-left font-bold tracking-wider transition-colors"
                                style={{
                                    borderColor: sel ? tone : '#4b5563',
                                    background: sel ? `${tone}22` : 'rgba(31, 41, 55, 0.6)',
                                    color: sel ? tone : '#e5e7eb',
                                }}
                            >
                                <span className="text-sm">{a.label}</span>
                                {a.hint && <span className="block text-[10px] font-normal opacity-70">{a.hint}</span>}
                            </button>
                        )
                    })}
                </div>
            )}

            {/* #3879 — an optional SOUND row: games that own a mute pass one
                ({ on, toggle }); games that don't render byte-identical help.
                Pinned with RESUME (outside the paged body), thumb-height. */}
            {mute && (
                <button
                    data-mute={mute.on ? 'muted' : 'audible'}
                    onClick={mute.toggle}
                    className="mt-2 min-h-[44px] px-6 py-2 rounded-full border-2 border-white bg-gray-800 text-gray-100 font-bold text-base tracking-wider"
                >
                    SOUND: {mute.on ? 'OFF' : 'ON'}
                </button>
            )}

            <button
                onClick={onResume}
                className="mt-4 mb-1 px-8 py-3 bg-[#ff0000] text-white font-bold text-xl hover:bg-[#cc0000] transition-colors border-2 border-white animate-pulse [@media(max-height:500px)]:mt-2 [@media(max-height:500px)]:py-2 [@media(max-height:500px)]:text-lg"
            >
                RESUME GAME
            </button>

            {/* #9518: the "Press '?'…" line is redundant with the pager hint on
                a short viewport — it buys 24px for the help body there. */}
            <div className="text-sm text-gray-500 mb-1 [@media(max-height:500px)]:hidden">
                Press '?' or click Resume to continue
            </div>
        </div>
    )
}

export default PauseOverlay
