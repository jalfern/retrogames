import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, useContext } from 'react'
import { dirsFrom, stickVec, STICK_TRAVEL, dpadDirs } from './virtualDir'
import { PadContext } from './padContext'
import { padButton, shouldUseStick, waysOf, faceLayout } from './gamepadMap'
import { glyphPathsFor } from './padGlyphs'
import { setStick, clearStick } from '../utils/padState'
import { methodOf, press, release, setStickVec, clearHeld } from '../utils/onePad'
import { actionCodeAt } from './actionHit'
import { vpadSize } from './vpadSize'
import { padFitScale, padRowScale, VPAD_FULL_HEIGHT_BUDGET, VPAD_STACK_HEIGHT_BUDGET, chipHome as chipHomeOf, CHIP_SIDE_TOP_MIN_PX, sideBandRelease } from './padFit'
import { currentPadType, typesFor, setPadType, setChipDocked, PAD_TYPE_LABELS, tiltVec, tiltDeadZoned, tiltDirs } from './padTypes'
import { GLASS, chipCls as skinChip, KNOB, STICK_RING, stickRingCls, stickKnobCls, IDLE_GHOST_MS, BAR_GHOST, verbOf } from './padSkin'
import { getPadVerbs, PADVERBS_EVENT, verbFor } from './padVerbs'
import { CrossVisual } from './padCross'
import { audioController } from '../utils/AudioController.js'

const DIAG = {
    ul: ['ArrowUp', 'ArrowLeft'],
    ur: ['ArrowUp', 'ArrowRight'],
    dl: ['ArrowDown', 'ArrowLeft'],
    dr: ['ArrowDown', 'ArrowRight'],
}

// #11428/#11444: the "glass" face-button icons — a short glyph above the verb, the
// Apple/Xbox Cloud look. Inline SVG so there are still zero pad assets.
const ICON_F = 0.36 // icon size as a fraction of the button diameter

const IconFire = ({ s }) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2c1.2 4.2-3 5.4-3 9a3 3 0 0 0 6 0c0-1.8-1-3-1-3 2 1.2 4 3.8 4 6.4A6.4 6.4 0 0 1 5.6 14c0-5.4 5.4-7.4 6.4-12z" />
    </svg>
)

// #11428/#11444 — both actzone faces wear the verb's glyph (look page:
// docs/art/pad-verb-glyphs.md). FIRE keeps its flame; a mapped verb wears its
// glyph from padGlyphs.js (pure path data, vpadcheck-pinned); an unmapped
// verb — a live situational verb, a future label — renders null and the face
// goes word-only, so the glass set never says what is not true. The B face
// follows the same law on its live label (#11444); its hardcoded bolt is gone.
// #13128: the thirdAction chip follows the same law, and className lets the
// phosphor chip's held state (amber ground, black word) carry the glyph too —
// the default keeps every other face byte-for-byte.
const AGlyph = ({ verb, s, className = 'text-white/90' }) => {
    if (verb === 'FIRE') return <span className={className}><IconFire s={s} /></span>
    const paths = glyphPathsFor(verb)
    if (!paths) return null
    return (
        <span className={className}>
            <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                {paths.map((d, i) => <path key={i} d={d} />)}
            </svg>
        </span>
    )
}

// #439: how far (px) a touch must travel before it is a swipe that sets a
// direction. Below this a touch is a tap (tap-to-start keeps its own meaning).
const SWIPE_MIN = 24

// #13132: the family well floor's colors, in one place. The law (#11129/#11301,
// refined by #7444): the well is DARK so the white ring and knob stay findable
// on any palette. A game may answer with its OWN look for the floor via
// `stickWellStyle` (Zelda's board-green well, #13132) — the geometry and the
// dark-well law stay; the skin is the game's. Default null = the family cyan,
// byte-identical for every other game on the shelf.
const WELL_BG = 'radial-gradient(circle, rgba(8,20,38,0.72) 0%, rgba(8,20,38,0.35) 70%, transparent 100%)'
const WELL_BORDER = '1px solid rgba(103,232,249,0.35)'
const WELL_SHADOW = 'inset 0 0 18px rgba(103,232,249,0.12), 0 4px 14px rgba(0,0,0,0.5)'

// #13498 tap-through (scout round 39): the FLOAT stick's zone owns the left
// half of the screen, and a game whose verb IS the tap (HOMEBODY's tap-a-
// fridge) loses every tap meant for the lot's LEFT half to the overlay — the
// hit-test lands on the zone and the game's e.target === canvas law bails. A
// game may opt in with `stickTapThrough`: a PLAIN tap (thumb stray under the
// slop, under the tap clock) is re-dispatched as pointerdown/pointerup on
// whatever the zone covers, so the tap lands; a drag is never forwarded — the
// stick keeps the left half for steering. Default off: every other game on
// the shelf stays byte-identical (the stickWell opt-in pattern, #11144).
const STICK_TAP_SLOP = 12   // client px a thumb may stray and still mean "tap"
const STICK_TAP_MS = 350    // a held thumb past this is a push, not a tap

// #10101: hideActions — the game's own pad can carry the action verbs itself.
// The stick arm's law (#8803): the game-side pad replaces the VC bar, and its
// chips ride the SAME codes the actzone would emit (#3108 code identity), so
// the actzone is a duplicate — and a duplicate that overlaps the game's row
// swallows its taps (SSX #10021 moved the chip row into the actzone's lane and
// buried GRAB/FLIP/INV under it). A game whose pad owns the verbs passes
// hideActions; every other game keeps the actzone exactly as before.
const VirtualControls = ({ secondPad, secondAction: secondActionProp, thirdAction = null, fourthAction = null, fifthAction = null, sixthAction = null, hideActions = false, visible = true, diag = false, skin = null, latchedHeld = null, stickWell = false, stickWellStyle = null, chipTop = false, idleGhost = false, tone = 'arcade', stickTapThrough = false }) => {
    const [held, setHeld] = useState(() => new Set())
    const [diagKeysState, setDiagKeysState] = useState(() => new Set())

    const pad = useContext(PadContext)
    // #420 — the three input methods. A game that declares `method` writes THE
    // one pad (the held holder) instead of firing synthetic KeyboardEvents, and
    // gets: dpad → the fixed d-pad, stick → a fixed always-visible stick,
    // pointer → no stick at all (the canvas is the control surface, the game
    // owns its taps). Buttons show only the actions the game reads, labelled by
    // action. Games without `method` keep the legacy floating-stick / d-pad path.
    const method = methodOf(pad)
    const hasMethod = !!(pad && pad.method)
    const mStick = hasMethod && method === 'stick'
    const mPointer = hasMethod && method === 'pointer'
    // #906: the face-button law lives in faceLayout (pure, vpadcheck-pinned):
    // `reads` restricts the pad to the verbs the game hears, labels are verbs.
    const face = faceLayout(pad)
    const showA = face.showA
    const aLabel = face.aLabel
    // An explicit secondAction prop still wins; otherwise read the game's `pad`
    // declaration from the registry (the single source of truth for step 2).
    // A game that declares reads without 'b' hides B even if the prop is passed.
    const secondAction = face.showB ? (secondActionProp || padButton(pad)) : null
    // #8296 — situation verbs: a live publisher (the game, via setPadVerbs)
    // outranks the registry label on the button faces; a missing slot keeps
    // the registry word. The store is the padtype family's contract — the
    // event only fires on change, so the faces swap when the situation does.
    const [liveVerbs, setLiveVerbs] = useState(() => getPadVerbs())
    useEffect(() => {
        const on = () => setLiveVerbs(getPadVerbs())
        window.addEventListener(PADVERBS_EVENT, on)
        return () => window.removeEventListener(PADVERBS_EVENT, on)
    }, [])
    const aLabelLive = verbFor(liveVerbs, 'a', aLabel)
    const bLabelLive = verbFor(liveVerbs, 'b', (secondAction && secondAction.label) || 'B')
    const toHolder = hasMethod

    // Step 1 (#384): the floating stick is the DEFAULT touch layout — it anchors
    // wherever the thumb lands on the left half and emits the same 8-way arrows.
    // A game keeps the fixed d-pad only by declaring layout 'dpad' — the grid- /
    // menu-driven titles, each carrying a one-line reason in its pad entry.
    const useStick = !hasMethod && shouldUseStick(pad)

    // #439: a dpad title that declares `ways` (4 | 8) gets the diamond-gate
    // stick — the arcade restrictor gate (thumb slides freely, output snaps to
    // the dominant axis with hysteresis) — plus swipe-on-the-playfield. A dpad
    // title that declares none keeps the legacy 8-way cross d-pad, so the
    // migration is per-title and cannot regress a game that has not opted in.
    const ways = waysOf(pad)
    const mDpadGate = hasMethod && method === 'dpad' && !!ways
    // #3108 — the active CONTROLLER TYPE. The route store (padTypes) resolves
    // default → saved choice → ?padtype override; switching in the pause menu
    // fires 'retrogames:padtype' and the pad re-renders live. The type only
    // decides WHAT IS DRAWN and which sensor moves the vector — direction,
    // analog and button codes ride the exact same paths as before, so games,
    // recordings and model slots see no difference between types.
    const [ptype, setPtype] = useState(() => currentPadType(pad))
    useEffect(() => {
        const on = () => setPtype(currentPadType(pad))
        window.addEventListener('retrogames:padtype', on)
        return () => window.removeEventListener('retrogames:padtype', on)
    }, [pad])
    const tStick = ptype === 'stick'
    const tDpad = ptype === 'dpad'
    const tFull = ptype === 'full'
    const tPointer = ptype === 'pointer'
    const tTilt = ptype === 'tilt'
    // Which shape each type renders for THIS game (defaults reproduce today's
    // behaviour byte-for-byte: method 'stick' → fixed stick, method 'dpad' +
    // ways → the #439 gate, legacy stick → the floating half, legacy dpad →
    // the cross). A switch simply moves the game along these existing rails.
    const gateMode = mDpadGate && tDpad
    const crossMode = tDpad && !gateMode
    const fixedStickMode = tStick && mStick
    // A dpad-method game switched to STICK gets the floating half too — the
    // same quantizer as the gate (floatWays), so a 4-way maze keeps its law.
    const floatWays = hasMethod && method === 'dpad' ? (ways || 4) : 0
    const floatMode = tStick && !fixedStickMode && !mPointer && (useStick || floatWays > 0)
    const pointerMode = tPointer
    const floatWaysRef = useRef(floatWays)
    useEffect(() => { floatWaysRef.current = floatWays }, [floatWays])
    // #735: the pad scales with the screen (vpadSize law) — re-derived on
    // resize / orientation change, so iPad and iPhone and both orientations
    // each get their own size from the same pure law.
    const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
    useEffect(() => {
        const onR = () => setVp({ w: window.innerWidth, h: window.innerHeight })
        window.addEventListener('resize', onR)
        window.addEventListener('orientationchange', onR)
        return () => {
            window.removeEventListener('resize', onR)
            window.removeEventListener('orientationchange', onR)
        }
    }, [])
    const sz = vpadSize(vp.w, vp.h)
    // #3939 — portrait means the WIDTH (not min-side) is the scarce axis; the
    // full pad stacks into Sony rows there (see stackFull below).
    const portrait = vp.h > vp.w
    // #3939 — fit-to-width. Whatever the pad actually draws must fit between
    // the safe-area insets; when it doesn't, every cluster shrinks by ONE
    // uniform factor (padFit law) instead of running off the right edge. The
    // measurement is DOM-driven so it covers EVERY pad type and game without
    // duplicating the geometry here; every pad keeps the pure width law in
    // landscape — only the landscape #3986 full pad adds the height leg.
    const padRef = useRef(null)
    // #10367 — the canvas box the chip-home law measures: observed so the
    // law re-runs when the canvas's OWN re-layout lands (see measureFit).
    const canvasRO = useRef(null)
    // the observer's callback rides this ref so it never reads measureFit
    // before its declaration (react-hooks lint), and always the live one.
    const measureRef = useRef(null)
    const fitRef = useRef(1)
    const [barH, setBarH] = useState(0) // #4323 — type-chip anchor (see measureFit)
    // #8880 — the stage the chip must dodge: the game canvas's measured rect,
    // the safe-area insets at each side (a landscape notch eats one), and the
    // pad bar's top edge. Measured inside measureFit on every viewport move;
    // null until the first measurement (the law then keeps the #7019 dock).
    const [stage, setStage] = useState(null)
    // #7019 — where the type chip rides. Above the bar while that anchor
    // keeps it in the bottom band; docked in the top chrome band once a tall
    // bar (landscape full pad) would lift it over the playfield's centre text
    // — and #8880: only where that band IS chrome. A full-height canvas
    // (the landscape phone) puts the playfield under the top band, and the
    // chip rides the side letterbox instead. The law is pure in padFit
    // (chipHome) so padtypecheck pins it directly.
    // Scout round 22 (#11520, CometDriftHD): the game may DECLARE that its own
    // playfield owns the bottom centre — a chase-cam kart parked under the
    // chip's 'bar' home — and opt the chip into the top chrome band itself.
    // The declaration is the game's: only it knows where its kart rides. Additive
    // and default-off, so every other title keeps the chipHome law byte for byte.
    // #13015 — leftFull: the left band is a full-height stick drag zone (the
    // stickWell well floor, or the float stick's left-half zone), so an
    // undocked side-docked chip takes the RIGHT band instead of stealing aim
    // drags from it.
    const chipHome = chipTop
        ? 'top'
        : chipHomeOf(barH, vp.h, vp.w, stage ? stage.canvas : null, stage ? stage.barTop : 0, stage ? stage.sal : 0, stage ? stage.sar : 0, stickWell || floatMode)
    const chipSide = chipHome === 'left' || chipHome === 'right'
    // The side letterbox's free band runs from under the corner pills (ARCADE
    // + FeedbackButton, left; PAUSE + mute, right) to just above the bar; the
    // chip centres in it.
    const chipSideY = chipSide && stage
        ? Math.max(CHIP_SIDE_TOP_MIN_PX, Math.round((CHIP_SIDE_TOP_MIN_PX + stage.barTop - 10) / 2) - 11)
        : 0
    // #7040 — publish where the chip rides: the shell footer (App.jsx Layout)
    // yields the top chrome band while the docked chip competes with it on
    // padBand phones. Only a drawn chip competes — the chip exists when the
    // game offers a real type choice. #8880: only the 'top' home competes for
    // that band — a side-letterbox or above-bar chip never touches it, so the
    // footer keeps it. Unmount frees the band for the next route (the store
    // keeps the last state; the footer must not stay faded).
    const chipShown = typesFor(pad).length > 1
    useEffect(() => {
        setChipDocked(chipHome === 'top' && chipShown)
    }, [chipHome, chipShown])
    useEffect(() => () => setChipDocked(false), [])
    const measureFit = useCallback(() => {
        const el = padRef.current
        if (!el) return
        const cs = window.getComputedStyle(el)
        const rect = el.getBoundingClientRect()
        const usable = rect.width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
        const kids = Array.from(el.children).filter((k) => window.getComputedStyle(k).position !== 'fixed')
        if (!kids.length) return
        const stack = cs.flexDirection === 'column'
        const widths = kids.map((k) => k.scrollWidth)
        // #3986 — landscape full-pad height leg. The width law shrinks toward
        // the screen's width but never asks how tall the pad is; at 734x283
        // the ~199px row covered the meter, the SPEED tile and the WATCH pill.
        // The pad may use at most the bottom half of the screen: the same
        // padFitScale law at height (usable = the budget, natural = the real
        // unscaled root height), floored the same way. Every other pad type
        // keeps the pure width law byte-for-byte — except the portrait stack,
        // which is tall rather than wide and gets its own smaller budget
        // (#7778: un-capped it covered the rider's rest zone and the meter).
        const k = stack
            ? padFitScale(usable, Math.max(...widths))
            : padRowScale(usable, widths)
        const fullLandscape = el.dataset.full === '1'
        const stackPortrait = el.dataset.portrait === 'stack'
        const heightBudget = window.innerHeight * (stackPortrait ? VPAD_STACK_HEIGHT_BUDGET : VPAD_FULL_HEIGHT_BUDGET)
        const kHeight = fullLandscape || stackPortrait
            ? padFitScale(heightBudget, rect.height)
            : 1
        const kFit = Math.min(k, kHeight)
        fitRef.current = kFit
        // #4323 — the on-pad type chip rides ABOVE the bar (fixed, so it is
        // never a flex kid and never enters the width law); it needs the bar's
        // layout height to sit right. Layout height ignores child transforms,
        // so this is stable across fit-scaling.
        setBarH(rect.height)
        // #8880 — the stage scan for the chip-home law: the game canvas (the
        // first light-DOM canvas — the same pick dosCanvas falls back to),
        // the bar's top edge, and the safe-area insets at each side (a
        // landscape notch eats one; the law docks the chip on the roomier
        // side). All three move together on a rotation. The functional-setter
        // guard keeps this every-commit measurement from re-rendering when
        // nothing moved (measureFit runs on every commit).
        const barTop = Math.round(rect.top)
        const cv = document.querySelector('canvas')
        const cvr = cv ? cv.getBoundingClientRect() : null
        // #10367 — the canvas's own re-layout trails the viewport events: on a
        // rotation the game sets its canvas geometry on its next rAF, AFTER
        // measureFit has already read the old rect, so the #8880 chip-home law
        // keeps a stale stage for the whole landscape session — the type chip
        // parks on the 1UP/HI row it was sworn to dodge. Observe the canvas box
        // and re-measure when it moves; the setStage guard keeps a no-op move
        // from re-rendering, so the observer cannot loop.
        if (cv && typeof ResizeObserver !== 'undefined') {
            if (canvasRO.current && canvasRO.current.el !== cv) { canvasRO.current.ro.disconnect(); canvasRO.current = null }
            if (!canvasRO.current) {
                const ro = new ResizeObserver(() => { if (measureRef.current) measureRef.current() })
                ro.observe(cv)
                canvasRO.current = { el: cv, ro }
            }
        }
        // The insets come from env() through a throwaway probe: --sal/--sar on
        // :root hold the raw env() token (unregistered custom properties never
        // compute), so the only honest read is to lay one out and measure it.
        const readInset = (side) => {
            const el = document.createElement('div')
            el.style.cssText = `position:fixed;top:0;left:0;height:0;visibility:hidden;pointer-events:none;width:env(safe-area-inset-${side}, 0px)`
            document.body.appendChild(el)
            const w = el.offsetWidth
            el.remove()
            return w
        }
        const sal = readInset('left')
        const sar = readInset('right')
        setStage((prev) => {
            const canvas = cvr ? { x: Math.round(cvr.x), y: Math.round(cvr.y), w: Math.round(cvr.width), h: Math.round(cvr.height) } : null
            const same = prev
                && prev.barTop === barTop && prev.sal === sal && prev.sar === sar
                && (prev.canvas === null) === (canvas === null)
                && (!canvas || (prev.canvas.x === canvas.x && prev.canvas.y === canvas.y
                    && prev.canvas.w === canvas.w && prev.canvas.h === canvas.h))
            return same ? prev : { canvas, barTop, sal, sar }
        })
        // #8775 — the row wrapper has TWO regimes, and the pivot differs:
        //  OVERFLOW (min-w-max engaged, box wider than the bar): the wrapper is
        //    ONE scaling block from bottom left, the #7778 stack law — its box
        //    starts at the content left edge, so a 'bottom right' pivot swings
        //    the paint off-screen (a 470px row at k≈0.78 would land [116, 482]
        //    on a 390px phone — 104px past the edge — instead of [12, 378]).
        //  FITS (box = content box): any shrink is the #3986 HEIGHT leg, so the
        //    two zone chains scale IN PLACE — first bottom left, last bottom
        //    right — the per-cluster pivot the old direct-kid layout used.
        //    Scaling the fitted wrapper itself would drag the right cluster
        //    across the playfield (ssx 734x283: the watch chip landed on the
        //    face buttons — padfitcheck red).
        const single = kids.length === 1
        const row = single && !stack
        const chains = row ? Array.from(kids[0].children) : []
        if (row && widths[0] <= usable + 0.5) {
            kids[0].style.transform = ''
            kids[0].style.transformOrigin = 'bottom left'
            chains.forEach((c, i) => {
                c.style.transform = kFit < 0.999 ? `scale(${kFit})` : ''
                c.style.transformOrigin = i < chains.length - 1 ? 'bottom left' : 'bottom right'
            })
        } else {
            // clear any in-place chain scaling left by a previous fits regime
            // (rotate landscape → portrait re-measures into the overflow law)
            chains.forEach((c) => { c.style.transform = ''; c.style.transformOrigin = '' })
            kids.forEach((kid, i) => {
                kid.style.transform = kFit < 0.999 ? `scale(${kFit})` : ''
                kid.style.transformOrigin = stack || single || i < kids.length - 1 ? 'bottom left' : 'bottom right'
            })
        }
    }, [])
    // Step 5 (#290, feel): the touch pad hides as soon as a keyboard or gamepad is
    // used, and comes back on the next touch.
    const [hidden, setHidden] = useState(false)

    const dPadRef = useRef(null)
    const actZoneRef = useRef(null)
    const aBtnRef = useRef(null)
    const bBtnRef = useRef(null)
    const cBtnRef = useRef(null)
    const cPtr = useRef(null)
    const fBtnRef = useRef(null) // #8117 the fourth verb (WEAR) rides the same law
    const fPtr = useRef(null)
    const eBtnRef = useRef(null) // #8854 the fifth verb (BOMB) rides it one step further out
    const ePtr = useRef(null)
    const gBtnRef = useRef(null) // #11245 the sixth verb (Zelda's BOOMERANG) rides it one step further still
    const gPtr = useRef(null)
    // #8854 the compat-mouse law — measured on the new BOMB chip, and it
    // predates the chip: React registers touchstart as PASSIVE at the root, so
    // a chip's preventDefault cannot stop the browser's compat mouse events,
    // and every tap delivered keydown TWICE (the touch, then the synthetic
    // mouse after touchend) — a press verb fired twice per tap (POD launched
    // and recalled, THROW burned two orbs, WEAR flipped and flipped back).
    // One stamp per chip, on the event's OWN timeStamp (a pure read — the
    // compat mouse lands within milliseconds of the touchend that spawned it,
    // on the same clock): a mouse-down within a second of that chip's touchend
    // is the touch's echo, not a click. A real mouse (stamp never set) passes
    // untouched. The D-pad carries the same stamp (#11075): "a doubled
    // direction is absorbed" held for held movement, but a step-per-pulse grid
    // game counts every direction pulse as one step — TEN-DEEP measured one
    // phone tap walking TWO tiles (touchstart armed the step, the compat
    // mousedown after touchend armed it again). The stick surfaces stay
    // unstamped: no game has measured a doubled step on them yet.
    const aAt = useRef(-1e9)
    const cAt = useRef(-1e9)
    const fAt = useRef(-1e9)
    const eAt = useRef(-1e9)
    const gAt = useRef(-1e9) // #11245
    const dAt = useRef(-1e9)
    const dirCodes = useRef([])
    const dPtr = useRef(null)
    // #13068 (scout r27): the act zone rides EVERY finger, not just the first.
    // THPS's core move is pump-hold + ollie-tap — two fingers on the two faces
    // at once — and the old single-pointer law (aTS ignored any touch while one
    // was down) made it impossible on a phone. aPtrs is a Map of pointerId ->
    // code; the held codes are its values; keydown/keyup fire on the diff.
    const aPtrs = useRef(new Map())
    const actCodes = useRef(new Set())
    const p2Codes = useRef(new Set())
    const diagCodes = useRef(new Set())
    const diagKeys = useRef(new Set())

    // Floating-stick state. The anchor is where the thumb first landed (viewport
    // coords); the knob offset is pushed straight to the DOM (no re-render per
    // touchmove) and the direction + analog vector are published on every move.
    const stickPtr = useRef(null)
    const stickAnchor = useRef(null)
    const knobRef = useRef(null)
    const [stickUI, setStickUI] = useState({ active: false, ax: 0, ay: 0 })

    // #2057: a live push must SURVIVE the viewport moving. On Safari the visual
    // viewport shifts under a held thumb (keyboard, toolbar collapse, rotation),
    // and on a viewport resize nothing used to re-publish the stick — a game
    // could keep a stale direction or lose the knob. Each stick source now
    // remembers its finger's last viewport position, and every viewport move
    // (resize / orientationchange / visualViewport scroll+resize) re-derives
    // direction + analog from finger-vs-anchor: the held push carries through
    // and the knob stays mounted.
    const stickLast = useRef(null)
    const fsLast = useRef(null)
    const dgFinger = useRef(null)
    const swLast = useRef(null)

    // #13498 tap-through state: where the current push started, when, and how
    // far the thumb strayed from it — the three numbers that separate "a tap
    // on what the zone covers" from "a stick push". Plus the zone element
    // itself, for the hide-and-re-hit-test that finds what lies under it.
    const stickTapMax = useRef(0)
    const stickT0 = useRef(0)
    const zoneRef = useRef(null)
    const forwardTap = (x, y) => {
        const zone = zoneRef.current
        if (!zone || typeof PointerEvent !== 'function') return
        const prev = zone.style.pointerEvents
        zone.style.pointerEvents = 'none'
        const el = document.elementFromPoint(x, y)
        zone.style.pointerEvents = prev
        // Under the zone: the game's canvas (or nothing tap-able). Chrome that
        // sits above the zone never reaches here — its presses die on itself.
        if (!el || el === zone || zone.contains(el)) return
        const opts = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 997, pointerType: 'touch', isPrimary: true }
        el.dispatchEvent(new PointerEvent('pointerdown', opts))
        el.dispatchEvent(new PointerEvent('pointerup', opts))
    }

    // Fixed (always-visible) stick for `method: 'stick'` games (#420): the base
    // sits at a fixed spot and the thumb pushes it; the offset from the base
    // centre drives the analog x / y written straight to the one pad.
    const fsPtr = useRef(null)
    const fsKnobRef = useRef(null)
    const fsZoneRef = useRef(null)
    // #7239 — idle ghost state: the stick starts ghosted (no touch yet), wakes
    // on touchstart, re-ghosts IDLE_GHOST_MS after the last release. The timer
    // is a ref so wake/re-ghost stay stable for releaseAll's dep chain, and
    // unmount cancels it (no setState after teardown).
    const [fsIdle, setFsIdle] = useState(true)
    const fsGhostTimer = useRef(null)
    const fsWake = useCallback(() => {
        if (fsGhostTimer.current) { clearTimeout(fsGhostTimer.current); fsGhostTimer.current = null }
        setFsIdle(false)
    }, [])
    const fsReGhost = useCallback(() => {
        if (fsGhostTimer.current) clearTimeout(fsGhostTimer.current)
        fsGhostTimer.current = setTimeout(() => { fsGhostTimer.current = null; setFsIdle(true) }, IDLE_GHOST_MS)
    }, [])
    useEffect(() => () => { if (fsGhostTimer.current) clearTimeout(fsGhostTimer.current) }, [])

    // #12100 — the WHOLE-bar idle ghost (the landscape issue's third fix
    // shape): when a game opts in (idleGhost), the bar rests at BAR_GHOST
    // opacity — the playfield reads straight through it — so a landscape
    // phone's d-pad / action clusters stop sitting ON the bomb they drive and
    // hiding part of it. It WAKES to FULL on the first touch inside the bar
    // and re-ghosts IDLE_GHOST_MS after the last release (the stick's #7239
    // law, applied to the bar). Wake/release ride the bar root: the root is
    // pointer-events-none but the clusters are pointer-events-auto, so their
    // touches bubble up here — and opacity never touches hit-testing, so a
    // ghosted pad stays tappable (tap-to-start and every pad verb stay
    // honest). Opt-in: unset keeps the bar at opacity 1, every other game
    // byte-identical.
    const [barIdle, setBarIdle] = useState(idleGhost)
    const barGhostTimer = useRef(null)
    const barWake = useCallback(() => {
        if (!idleGhost) return
        if (barGhostTimer.current) { clearTimeout(barGhostTimer.current); barGhostTimer.current = null }
        setBarIdle(false)
    }, [idleGhost])
    const barRelease = useCallback(() => {
        if (!idleGhost) return
        if (barGhostTimer.current) clearTimeout(barGhostTimer.current)
        barGhostTimer.current = setTimeout(() => { barGhostTimer.current = null; setBarIdle(true) }, IDLE_GHOST_MS)
    }, [idleGhost])
    useEffect(() => () => { if (barGhostTimer.current) clearTimeout(barGhostTimer.current) }, [])

    // #439 diamond-gate stick: the base zone, the sliding knob, the hysteresis
    // memory (last dominant axis) and the last engaged direction — the latter
    // is what a 4-way game keeps held after the thumb lifts (the buffered turn).
    const dgZoneRef = useRef(null)
    const dgKnobRef = useRef(null)
    const dgPtr = useRef(null)
    const dgHyst = useRef({})
    const dgLast = useRef([])
    // #439 swipe-on-the-playfield: the active swipe id, its start point, and a
    // hysteresis memory of its own (a swipe and a stick push are two sources).
    const swPtr = useRef(null)
    const swStart = useRef(null)
    const swHyst = useRef({})

    // #3108 hooks (declared before the early return — hooks run every render).
    // Floating stick quantizer memory for dpad games switched to STICK; the
    // full-pad extras (each with its own pointer) + left stick; tilt state.
    const floatHyst = useRef({})
    const floatLast = useRef([])
    const exPtrs = useRef({})
    const [exHeld, setExHeld] = useState(() => new Set())
    const fzZoneRef = useRef(null)
    const fzKnobRef = useRef(null)
    const fzPtr = useRef(null)
    const fzLast = useRef(null)
    const [tiltOn, setTiltOn] = useState(false)
    const tiltBase = useRef({ b: 0, g: 0 })
    const tiltSeen = useRef({ b: 0, g: 0 })

    // #3939 — re-fit after every commit that can change what is drawn (pad
    // type switch, visibility, viewport) and on every viewport move, including
    // Safari's toolbar collapse (visualViewport), so the pad never sits with
    // controls off-screen.
    useLayoutEffect(() => {
        measureFit()
        const vv = window.visualViewport
        window.addEventListener('resize', measureFit)
        window.addEventListener('orientationchange', measureFit)
        if (vv) {
            vv.addEventListener('resize', measureFit)
            vv.addEventListener('scroll', measureFit)
        }
        return () => {
            window.removeEventListener('resize', measureFit)
            window.removeEventListener('orientationchange', measureFit)
            if (vv) {
                vv.removeEventListener('resize', measureFit)
                vv.removeEventListener('scroll', measureFit)
            }
        }
    }, [vp, ptype, visible, hidden, secondPad, thirdAction, fourthAction, fifthAction, sixthAction, secondActionProp, diag, skin, measureFit])

    // #10367 — the canvas observer's lifetime is the component's, not the
    // commit's: measureFit re-attaches it when a game swaps its canvas. The
    // ref keeps the observer's callback off measureFit's own declaration.
    useEffect(() => {
        measureRef.current = measureFit
        return () => {
            measureRef.current = null
            if (canvasRO.current) { canvasRO.current.ro.disconnect(); canvasRO.current = null }
        }
    }, [measureFit])

    // #8920 — publish the pad band's height as --vcpad-h so a game with
    // bottom-anchored chrome (a message bar, a caption) can lift it above the
    // pad on touch screens instead of sitting underneath the thumbs. Unset
    // means 0px: desktop, and every page the pad is not drawn, byte-for-byte
    // as before. The bar unmounts while hidden, so the property leaves with it.
    // #10073 — the landscape side layout releases the band instead: there the
    // clusters pin to the margins and the dead centre between them is the
    // playfield's (measured on DOUBLE DRAGON at 844x390: 3.03x of playfield
    // area lost to a reserve the side pad never sits under). Portrait keeps
    // #9218's band byte-identical — the street must never sit under the
    // thumbs there — and the desktop/hidden unset law (#8920) is untouched.
    useEffect(() => {
        const root = document.documentElement
        const publish = () => {
            const el = padRef.current
            if (!el) { root.style.removeProperty('--vcpad-h'); return }
            // #10073 — landscape side layout: publish 0 over a REAL dead
            // centre (sideBandRelease: a quarter of the usable width between
            // the edge clusters). An overflowed row (#8775) or a near-touching
            // full-pad pair fails the law and keeps the band below. The stack
            // is portrait-only (#3939), so `stacked` also guards a rotation
            // that lands mid-measure; portrait never takes this branch.
            const stacked = window.getComputedStyle(el).flexDirection === 'column'
            if (window.innerWidth > window.innerHeight && !stacked) {
                const cs = window.getComputedStyle(el)
                const rect = el.getBoundingClientRect()
                const usable = rect.width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
                const kids = Array.from(el.children).filter((k) => window.getComputedStyle(k).position !== 'fixed')
                const chains = kids.length === 1
                    ? Array.from(kids[0].children).filter((k) => window.getComputedStyle(k).position !== 'fixed')
                    : kids
                if (chains.length >= 2) {
                    const gap = chains[chains.length - 1].getBoundingClientRect().left - chains[0].getBoundingClientRect().right
                    if (sideBandRelease(gap, usable)) { root.style.setProperty('--vcpad-h', '0px'); return }
                }
            }
            let top = el.getBoundingClientRect().top
            // #12842 — the local-2P cluster is a FIXED CHILD of the bar (it
            // floats bottom-centre over the playfield), so the bar's own rect
            // misses its overhang: on a 390x844 phone the P2 cross + J measured
            // 18px ABOVE the bar top and the reserved band stopped short of it,
            // leaving the pad over the game's floor band. Any fixed descendant
            // counts — only 2P titles draw one, every other game is byte-identical.
            for (const d of Array.from(el.querySelectorAll('[data-vc="p2pad"]'))) {
                const dr = d.getBoundingClientRect()
                if (dr.height > 0 && dr.top < top) top = dr.top
            }
            // The #4323 type chip rides fixed ABOVE the bar; it is chrome too —
            // a game lifting its copy above --vcpad-h must clear the chip, not
            // sit under it. Any fixed sibling in the lower half of the screen
            // counts; top chrome (ARCADE / PAUSE) and absolute copy do not.
            const host = el.parentElement
            if (host) {
                for (const s of Array.from(host.children)) {
                    if (s === el || getComputedStyle(s).position !== 'fixed') continue
                    const sr = s.getBoundingClientRect()
                    if (sr.height > 0 && sr.top > window.innerHeight * 0.5 && sr.top < top) top = sr.top
                }
            }
            root.style.setProperty('--vcpad-h', `${Math.max(0, Math.round(window.innerHeight - top))}px`)
        }
        publish()
        const id = requestAnimationFrame(publish)
        window.addEventListener('resize', publish)
        return () => {
            cancelAnimationFrame(id)
            window.removeEventListener('resize', publish)
            root.style.removeProperty('--vcpad-h')
        }
    }, [visible, hidden, tFull, measureFit])

    const fire = useCallback((code, type) => {
        window.dispatchEvent(new KeyboardEvent(type, {
            code,
            key: code === 'Space' ? ' ' : code,
            bubbles: true,
        }))
    }, [])

    const tick = useCallback(() => {
        try { if (navigator.vibrate) navigator.vibrate(8) } catch { /* no haptics */ }
    }, [])

    const syncHeld = useCallback(() => {
        const s = new Set(dirCodes.current)
        for (const c of actCodes.current) s.add(c)
        if (thirdAction && cPtr.current !== null) s.add(thirdAction.code)
        if (fourthAction && fPtr.current !== null) s.add(fourthAction.code) // #8117
        if (fifthAction && ePtr.current !== null) s.add(fifthAction.code) // #8854
        if (sixthAction && gPtr.current !== null) s.add(sixthAction.code) // #11245
        for (const c of p2Codes.current) s.add(c)
        for (const c of diagCodes.current) s.add(c)
        setHeld(s)
    }, [thirdAction, fourthAction, fifthAction, sixthAction])

    const setDirCodes = useCallback((codes) => {
        const prev = new Set(dirCodes.current)
        const next = new Set(codes)
        if (toHolder) {
            const field = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
            for (const c of prev) if (!next.has(c) && field[c]) release(field[c])
            for (const c of next) if (!prev.has(c) && field[c]) press(field[c])
        } else {
            for (const c of prev) if (!next.has(c)) fire(c, 'keyup')
            for (const c of next) if (!prev.has(c)) fire(c, 'keydown')
        }
        dirCodes.current = codes
        syncHeld()
    }, [toHolder, fire, syncHeld])

    // #13068 (scout r27) — the act zone's key contract over a SET of codes
    // (one per finger), diffed against the previous set. Plain function, not a
    // useCallback: only the per-render actzone handlers call it, and the React
    // compiler cannot preserve a memo over a Set diff. #9774 lives on:
    // fieldOf(null) must stay null — with secondAction declared, the old form
    // mapped every non-Space code (including the null that touchStart/touchEnd
    // pass as "no code") to 'b', so a BOMB press compared pf===nf and never
    // pressed, and an ACT release pressed B.
    const commitAct = (next) => {
        const prev = actCodes.current
        const fieldOf = (c) => (c == null ? null : (c === 'Space' ? 'a' : (secondAction ? 'b' : null)))
        if (toHolder) {
            for (const c of prev) if (!next.has(c)) { const f = fieldOf(c); if (f) release(f) }
            for (const c of next) if (!prev.has(c)) { const f = fieldOf(c); if (f) press(f) }
        } else {
            for (const c of prev) if (!next.has(c)) fire(c, 'keyup')
            for (const c of next) if (!prev.has(c)) fire(c, 'keydown')
        }
        actCodes.current = next
        syncHeld()
    }

    const setP2Code = useCallback((code, down) => {
        if (!code) return
        if (down && !p2Codes.current.has(code)) {
            fire(code, 'keydown')
            p2Codes.current.add(code)
        } else if (!down && p2Codes.current.has(code)) {
            fire(code, 'keyup')
            p2Codes.current.delete(code)
        }
        syncHeld()
    }, [fire, syncHeld])

    const setDiagKey = useCallback((key, down) => {
        if (down) diagKeys.current.add(key)
        else diagKeys.current.delete(key)
        const newCodes = new Set()
        for (const k of diagKeys.current) {
            for (const c of DIAG[k]) newCodes.add(c)
        }
        const prev = diagCodes.current
        for (const c of prev) if (!newCodes.has(c)) fire(c, 'keyup')
        for (const c of newCodes) if (!prev.has(c)) fire(c, 'keydown')
        diagCodes.current = newCodes
        setDiagKeysState(new Set(diagKeys.current))
        syncHeld()
    }, [fire, syncHeld])

    const releaseAll = useCallback(() => {
        for (const c of dirCodes.current) fire(c, 'keyup')
        dirCodes.current = []
        if (actCodes.current.size) { for (const c of actCodes.current) fire(c, 'keyup'); actCodes.current = new Set() }
        if (cPtr.current !== null) {
            cPtr.current = null
            if (thirdAction) fire(thirdAction.code, 'keyup')
        }
        if (fPtr.current !== null) { // #8117 the fourth verb releases with everything else
            fPtr.current = null
            if (fourthAction) fire(fourthAction.code, 'keyup')
        }
        if (ePtr.current !== null) { // #8854 the fifth verb releases with everything else
            ePtr.current = null
            if (fifthAction) fire(fifthAction.code, 'keyup')
        }
        if (gPtr.current !== null) { // #11245 the sixth verb releases with everything else
            gPtr.current = null
            if (sixthAction) fire(sixthAction.code, 'keyup')
        }
        for (const c of p2Codes.current) fire(c, 'keyup')
        p2Codes.current = new Set()
        for (const c of diagCodes.current) fire(c, 'keyup')
        diagCodes.current = new Set()
        diagKeys.current = new Set()
        setDiagKeysState(new Set())
        dPtr.current = null
        aPtrs.current = new Map()
        stickPtr.current = null
        stickAnchor.current = null
        stickLast.current = null // #2057
        fsPtr.current = null
        fsLast.current = null // #2057
        if (fsKnobRef.current) fsKnobRef.current.style.transform = 'translate(-50%, -50%)'
        fsReGhost() // #7239 — a forced release (blur, pause, touchcancel) re-ghosts too
        dgPtr.current = null
        dgFinger.current = null // #2057
        dgLast.current = []
        if (dgKnobRef.current) dgKnobRef.current.style.transform = 'translate(-50%, -50%)'
        swPtr.current = null
        swStart.current = null
        swLast.current = null // #2057
        // #3108: full-pad extras + left stick release with everything else.
        for (const code of Object.keys(exPtrs.current)) {
            if (exPtrs.current[code] != null) fire(code, 'keyup')
        }
        exPtrs.current = {}
        setExHeld(new Set())
        fzPtr.current = null
        fzLast.current = null // #2057
        if (fzKnobRef.current) fzKnobRef.current.style.transform = 'translate(-50%, -50%)'
        clearStick()
        clearHeld()
        setStickUI({ active: false, ax: 0, ay: 0 })
        syncHeld()
    }, [fire, syncHeld, thirdAction, fourthAction, fifthAction, sixthAction, fsReGhost])

    useEffect(() => {
        const onBlur = () => releaseAll()
        const onVis = () => { if (document.hidden) releaseAll() }
        const onTC = () => releaseAll()
        window.addEventListener('blur', onBlur)
        document.addEventListener('visibilitychange', onVis)
        window.addEventListener('touchcancel', onTC)
        return () => {
            window.removeEventListener('blur', onBlur)
            document.removeEventListener('visibilitychange', onVis)
            window.removeEventListener('touchcancel', onTC)
        }
    }, [releaseAll])
    // #10396 — clearHeld belongs to the pad's LIFETIME, not to this effect's
    // re-subscription: a game that re-renders with a fresh action-prop identity
    // (an inline thirdAction literal — Emberwood's HUD re-renders ~8x/s) rebuilds
    // releaseAll, and this cleanup used to run clearHeld() on every rebuild —
    // wiping the holder the actzone's press('a') had just written, so a phone
    // ACT hold could never sustain the 12-tick bow draw (the chip lit, the sim
    // heard nothing; the keys Set survived, so keyboard worked — the A/B that
    // named it). The unmount-only effect below keeps the exit release; a forced
    // release (blur / touchcancel / pause) still clears via releaseAll itself.
    useEffect(() => () => clearHeld(), [])

    // #2057 — stick survival: when the viewport MOVES under a live push (resize,
    // rotation, Safari's keyboard/toolbar shifting the visual viewport), re-derive
    // direction + analog from finger-vs-anchor and re-publish. Before this, a
    // viewport move mid-drag could leave a stale direction (no further touchmove
    // is guaranteed after the shift) and the knob could vanish with the touch the
    // browser stole. Each source (floating, fixed, gate, swipe) revives from its
    // remembered finger position — the push carries through the viewport move.
    const waysRef = useRef(ways)
    useEffect(() => { waysRef.current = ways }, [ways])
    useEffect(() => {
        const revive = () => {
            const l = stickLast.current
            if (stickPtr.current !== null && l && stickAnchor.current) {
                const v = stickVec(l.x - stickAnchor.current.x, l.y - stickAnchor.current.y)
                if (knobRef.current) knobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
                if (floatWaysRef.current) {
                    const codes = dpadDirs(l.x - stickAnchor.current.x, l.y - stickAnchor.current.y, floatWaysRef.current, floatHyst.current)
                    floatLast.current = codes
                    setDirCodes(codes)
                } else {
                    setDirCodes(dirsFrom(v.px, v.py))
                }
                setStick(v.x, v.y, v.push, v.engaged)
            }
            const fz = fzLast.current // #3108 full-pad left stick
            if (fzPtr.current !== null && fz && fzZoneRef.current) {
                const r = fzZoneRef.current.getBoundingClientRect()
                const v = stickVec(fz.x - (r.left + r.width / 2), fz.y - (r.top + r.height / 2))
                if (fzKnobRef.current) fzKnobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
                setStickVec(v.x, v.y)
                setStick(v.x, v.y, v.push, v.engaged)
                setDirCodes(dirsFrom(v.px, v.py))
            }
            const f = fsLast.current
            if (fsPtr.current !== null && f && fsZoneRef.current) {
                const r = fsZoneRef.current.getBoundingClientRect()
                const v = stickVec(f.x - (r.left + r.width / 2), f.y - (r.top + r.height / 2))
                if (fsKnobRef.current) fsKnobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
                setStickVec(v.x, v.y)
                setDirCodes(dirsFrom(v.px, v.py))
            }
            const d = dgFinger.current
            if (dgPtr.current !== null && d && dgZoneRef.current) {
                const r = dgZoneRef.current.getBoundingClientRect()
                const ox = d.x - (r.left + r.width / 2), oy = d.y - (r.top + r.height / 2)
                const v = stickVec(ox, oy)
                if (dgKnobRef.current) dgKnobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
                setStickVec(v.x, v.y)
                const codes = dpadDirs(ox, oy, waysRef.current, dgHyst.current)
                dgLast.current = codes
                setDirCodes(codes)
            }
            const s = swLast.current
            if (swPtr.current !== null && s && swStart.current) {
                const ox = s.x - swStart.current.x, oy = s.y - swStart.current.y
                if (Math.hypot(ox, oy) >= SWIPE_MIN) {
                    const v = stickVec(ox, oy)
                    setStickVec(v.x, v.y)
                    setDirCodes(dpadDirs(ox, oy, waysRef.current, swHyst.current))
                }
            }
        }
        window.addEventListener('resize', revive)
        window.addEventListener('orientationchange', revive)
        const vv = window.visualViewport
        if (vv) {
            vv.addEventListener('scroll', revive)
            vv.addEventListener('resize', revive)
        }
        return () => {
            window.removeEventListener('resize', revive)
            window.removeEventListener('orientationchange', revive)
            if (vv) {
                vv.removeEventListener('scroll', revive)
                vv.removeEventListener('resize', revive)
            }
        }
    }, [setDirCodes])

    // Step 5 (feel): hide on real keyboard input or gamepad activity, show on touch.
    useEffect(() => {
        const onKey = (e) => { if (e.isTrusted && e.type === 'keydown') setHidden(true) }
        const onPad = () => setHidden(true)
        const onShow = () => setHidden(false)
        window.addEventListener('keydown', onKey)
        window.addEventListener('retrogames:pad-active', onPad)
        window.addEventListener('touchstart', onShow, { passive: true })
        return () => {
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('retrogames:pad-active', onPad)
            window.removeEventListener('touchstart', onShow)
        }
    }, [])

    // #3108 TILT listener: while the game runs in TILT and the player has
    // ENABLED motion, every deviceorientation sample drives the same stick
    // pipeline — screen-rotated vector → radial dead zone (#431) → setStick /
    // setStickVec + the dirsFrom quantizer. The baseline re-captures on
    // rotation, and every output goes to zero on unmount/disable. Hooks live
    // above the early return.
    useEffect(() => {
        if (!tTilt || !tiltOn) return undefined
        const onOri = (e) => {
            tiltSeen.current = { b: e.beta || 0, g: e.gamma || 0 }
            const angle = (window.screen && window.screen.orientation && window.screen.orientation.angle) || window.orientation || 0
            const v = tiltDeadZoned(tiltVec(e.beta || 0, e.gamma || 0, angle, tiltBase.current.b, tiltBase.current.g))
            if (toHolder) setStickVec(v.x, v.y)
            setStick(v.x, v.y, v.mag, v.mag > 0)
            setDirCodes(dirsFrom(tiltDirs(v.x), tiltDirs(v.y)))
        }
        const onRot = () => { tiltBase.current = { ...tiltSeen.current } }
        window.addEventListener('deviceorientation', onOri)
        window.addEventListener('orientationchange', onRot)
        return () => {
            window.removeEventListener('deviceorientation', onOri)
            window.removeEventListener('orientationchange', onRot)
            setStickVec(0, 0)
            clearStick()
            setDirCodes([])
        }
    }, [tTilt, tiltOn, toHolder, setDirCodes])

    if (!visible || hidden) return null

    // #9337 — the TOUCH handlers below never call preventDefault. React
    // registers touchstart/touchmove as PASSIVE at the root (the #8854 law,
    // measured on the BOMB chip up top): a preventDefault there is a dead
    // call that only earns a console echo — "Unable to preventDefault inside
    // passive event listener invocation" — once per touch on every phone
    // leg. Gesture suppression is touch-action:none on every surface (each
    // zone's className carries it); compat-mouse dedupe is the #8854 stamp.
    // The mousedown and touchend handlers DO call preventDefault — those
    // listeners are not passive, and the calls there work.

    // --- D-pad: single touch zone, 8-way ---
    const dDirs = (x, y) => {
        const r = dPadRef.current.getBoundingClientRect()
        return dirsFrom(x - (r.left + r.width / 2), y - (r.top + r.height / 2))
    }
    const dStart = (x, y, id) => { dPtr.current = id; setDirCodes(dDirs(x, y)) }
    const dMove = (x, y, id) => { if (id === dPtr.current) setDirCodes(dDirs(x, y)) }
    const dEnd = (id) => { if (id === dPtr.current) { dPtr.current = null; setDirCodes([]) } }

    const dTS = (e) => {
        for (const t of e.changedTouches) if (dPtr.current === null) dStart(t.clientX, t.clientY, t.identifier)
    }
    const dTM = (e) => {
        for (const t of e.changedTouches) dMove(t.clientX, t.clientY, t.identifier)
    }
    const dTE = (e) => {
        dAt.current = e.timeStamp // #11075 the echo stamp: the compat mouse follows the release
        for (const t of e.changedTouches) dEnd(t.identifier)
    }
    const dMD = (e) => { e.preventDefault(); if (e.timeStamp - dAt.current < 1000) return; if (dPtr.current === null) dStart(e.clientX, e.clientY, 'm') }
    const dMM = (e) => { dMove(e.clientX, e.clientY, 'm') }
    const dMU = () => { dEnd('m') }

    // --- Floating stick: anchor on touch in the left half, knob follows clamped ---
    // #3108: for a dpad-method game switched to STICK (floatWays > 0) the
    // digital output runs through the SAME dpadDirs quantizer as the diamond
    // gate (dominant axis + hysteresis, buffered turn on 4-way) — only the
    // anchor moves, the law does not.
    const sUpdate = (cx, cy) => {
        const a = stickAnchor.current
        if (!a) return
        stickLast.current = { x: cx, y: cy } // #2057
        const v = stickVec(cx - a.x, cy - a.y)
        // #13498: the farthest the thumb strays from the anchor — a push that
        // never strays is a tap, and a tap is the game's verb, not the stick's.
        const stray = Math.hypot(cx - a.x, cy - a.y)
        if (stray > stickTapMax.current) stickTapMax.current = stray
        if (knobRef.current) knobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
        if (floatWays) {
            const codes = dpadDirs(cx - a.x, cy - a.y, floatWays, floatHyst.current)
            floatLast.current = codes
            setDirCodes(codes)
        } else {
            setDirCodes(dirsFrom(v.px, v.py))
        }
        setStick(v.x, v.y, v.push, v.engaged)
    }
    const sStart = (cx, cy, id) => {
        if (stickPtr.current !== null) return
        stickPtr.current = id
        stickAnchor.current = { x: cx, y: cy }
        stickTapMax.current = 0   // #13498: the tap clock and stray budget start at the anchor
        stickT0.current = performance.now()
        setStickUI({ active: true, ax: cx, ay: cy })
        sUpdate(cx, cy)
    }
    const sMove = (cx, cy, id) => { if (id === stickPtr.current) sUpdate(cx, cy) }
    const sEnd = (id) => {
        if (id !== stickPtr.current) return
        // #13498 tap-through: judge the push BEFORE the anchor clears. A thumb
        // that never strayed and left within the tap clock is a tap on whatever
        // lies under the zone — touch only, a mouse aims precisely and the
        // desktop layout carries no zone to forward through.
        let tap = null
        if (stickTapThrough && id !== 'm' && stickTapMax.current <= STICK_TAP_SLOP && performance.now() - stickT0.current <= STICK_TAP_MS) {
            const a = stickAnchor.current
            if (a) tap = { x: a.x, y: a.y }
        }
        stickPtr.current = null
        stickAnchor.current = null
        stickLast.current = null // #2057
        setStickUI({ active: false, ax: 0, ay: 0 })
        // A 4-way cabinet keeps the buffered turn (the #439 law, both shapes).
        setDirCodes(floatWays === 4 ? floatLast.current : [])
        clearStick()
        if (tap) forwardTap(tap.x, tap.y)
    }
    const sTS = (e) => {
        for (const t of e.changedTouches) if (stickPtr.current === null) sStart(t.clientX, t.clientY, t.identifier)
    }
    const sTM = (e) => {
        for (const t of e.changedTouches) sMove(t.clientX, t.clientY, t.identifier)
    }
    const sTE = (e) => {
        for (const t of e.changedTouches) sEnd(t.identifier)
    }
    const sMD = (e) => { e.preventDefault(); if (stickPtr.current === null) sStart(e.clientX, e.clientY, 'm') }
    const sMM = (e) => { sMove(e.clientX, e.clientY, 'm') }
    const sMU = () => { sEnd('m') }

    // --- Fixed stick: base at a fixed spot, the thumb pushes it (#420) ---
    // Always visible; the offset from the base centre drives the analog x / y
    // written straight to the one pad (plus the coarse digital read through the
    // same shared quantizer every other analog source uses).
    const fsCenter = () => {
        const r = fsZoneRef.current.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
    const fsUpdate = (cx, cy) => {
        const c = fsCenter()
        fsLast.current = { x: cx, y: cy } // #2057
        const v = stickVec(cx - c.x, cy - c.y)
        if (fsKnobRef.current) fsKnobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
        setStickVec(v.x, v.y)
        // #12027 — the legacy padState seam: the fixed stick (#420) wrote its
        // analog to the one pad ONLY, while the padState readers (SSX, SKYWARD,
        // the stick-method titles never migrated) watched an analog that never
        // arrived — on a phone the stick moved the knob and steered nothing.
        // Publish both seams exactly like the floating stick's sUpdate.
        setStick(v.x, v.y, v.push, v.engaged)
        setDirCodes(dirsFrom(v.px, v.py))
    }
    const fsStart = (cx, cy, id) => { fsWake(); if (fsPtr.current !== null) return; fsPtr.current = id; fsUpdate(cx, cy) }
    const fsMove = (cx, cy, id) => { if (id === fsPtr.current) fsUpdate(cx, cy) }
    const fsEnd = (id) => {
        if (id !== fsPtr.current) return
        fsPtr.current = null
        fsLast.current = null // #2057
        setStickVec(0, 0)
        clearStick() // #12027 — the padState seam rests with the knob
        setDirCodes([])
        if (fsKnobRef.current) fsKnobRef.current.style.transform = 'translate(-50%, -50%)'
        fsReGhost() // #7239 — the stick fades back once the thumb leaves
    }
    const fsTS = (e) => { for (const t of e.changedTouches) if (fsPtr.current === null) fsStart(t.clientX, t.clientY, t.identifier) }
    const fsTM = (e) => { for (const t of e.changedTouches) fsMove(t.clientX, t.clientY, t.identifier) }
    const fsTE = (e) => { for (const t of e.changedTouches) fsEnd(t.identifier) }
    const fsMD = (e) => { e.preventDefault(); if (fsPtr.current === null) fsStart(e.clientX, e.clientY, 'm') }
    const fsMM = (e) => { fsMove(e.clientX, e.clientY, 'm') }
    const fsMU = () => { fsEnd('m') }

    // --- Diamond-gate 4/8-way stick (#439): the arcade restrictor gate ---
    // The thumb slides freely in the base; the knob clamps to the travel circle
    // and the analog x / y are written straight to the one pad (like the fixed
    // stick). The DIGITAL direction, though, comes from the shared dpadDirs
    // quantizer: the dominant axis with ±15-degree hysteresis near the diagonal
    // (4-way) or the nearest sector (8-way). Newest direction wins — every move
    // re-derives from the current offset.
    const dgCenter = () => {
        const r = dgZoneRef.current.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
    const dgUpdate = (cx, cy) => {
        const c = dgCenter()
        dgFinger.current = { x: cx, y: cy } // #2057
        const ox = cx - c.x, oy = cy - c.y
        const v = stickVec(ox, oy)
        if (dgKnobRef.current) dgKnobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
        setStickVec(v.x, v.y)
        const codes = dpadDirs(ox, oy, ways, dgHyst.current)
        dgLast.current = codes
        setDirCodes(codes)
    }
    const dgStart = (cx, cy, id) => { if (dgPtr.current !== null) return; dgPtr.current = id; dgUpdate(cx, cy) }
    const dgMove = (cx, cy, id) => { if (id === dgPtr.current) dgUpdate(cx, cy) }
    const dgEnd = (id) => {
        if (id !== dgPtr.current) return
        dgPtr.current = null
        dgFinger.current = null // #2057
        setStickVec(0, 0)
        if (dgKnobRef.current) dgKnobRef.current.style.transform = 'translate(-50%, -50%)'
        // Buffered turn: a 4-way cabinet sticks to the last pushed direction —
        // keep it held after the thumb lifts so an early flick lands on the next
        // opening. An 8-way stick clears when you let go.
        if (ways === 4) setDirCodes(dgLast.current)
        else setDirCodes([])
    }
    const dgTS = (e) => { for (const t of e.changedTouches) if (dgPtr.current === null) dgStart(t.clientX, t.clientY, t.identifier) }
    const dgTM = (e) => { for (const t of e.changedTouches) dgMove(t.clientX, t.clientY, t.identifier) }
    const dgTE = (e) => { for (const t of e.changedTouches) dgEnd(t.identifier) }
    const dgMD = (e) => { e.preventDefault(); if (dgPtr.current === null) dgStart(e.clientX, e.clientY, 'm') }
    const dgMM = (e) => { dgMove(e.clientX, e.clientY, 'm') }
    const dgMU = () => { dgEnd('m') }

    // --- Swipe anywhere on the play field (#439) ---
    // A second, coexisting input surface for diamond-gate titles (the official
    // PAC-MAN app offers swipe and joystick modes; no settings toggle). A touch
    // that travels past SWIPE_MIN sets the dominant direction through the SAME
    // dpadDirs quantizer; a stationary touch is left alone (tap-to-start keeps
    // working — the layer is NOT [data-vc] and does not preventDefault on start).
    const swUpdate = (cx, cy) => {
        const s = swStart.current
        if (!s) return
        swLast.current = { x: cx, y: cy } // #2057
        const ox = cx - s.x, oy = cy - s.y
        if (Math.hypot(ox, oy) < SWIPE_MIN) return
        const v = stickVec(ox, oy)
        setStickVec(v.x, v.y)
        setDirCodes(dpadDirs(ox, oy, ways, swHyst.current))
    }
    const swTS = (e) => {
        for (const t of e.changedTouches) if (swPtr.current === null) {
            swPtr.current = t.identifier
            swStart.current = { x: t.clientX, y: t.clientY }
        }
    }
    const swTM = (e) => {
        for (const t of e.changedTouches) if (t.identifier === swPtr.current) swUpdate(t.clientX, t.clientY)
    }
    const swTE = (e) => {
        for (const t of e.changedTouches) if (t.identifier === swPtr.current) {
            swPtr.current = null
            swStart.current = null
            swLast.current = null // #2057
            setStickVec(0, 0)
            if (ways === 4) setDirCodes(dirCodes.current)  // keep the buffered turn
            else setDirCodes([])
        }
    }

    // --- Action zone: A/B one zone ---
    // #734: the hit test follows the DRAWN layout — each button tests its own
    // rect (B left, A right) — so a button and its action can never be swapped.
    const aCodeAt = (x, y) => actionCodeAt({
        showA,
        bCode: secondAction && secondAction.code,
        aRect: aBtnRef.current && aBtnRef.current.getBoundingClientRect(),
        bRect: bBtnRef.current && bBtnRef.current.getBoundingClientRect(),
        zoneRect: actZoneRef.current.getBoundingClientRect(),
    }, x, y)
    const aStart = (x, y, id) => { tick(); aPtrs.current.set(id, aCodeAt(x, y)); commitAct(new Set(aPtrs.current.values())) }
    const aMove = (x, y, id) => { if (aPtrs.current.has(id)) { aPtrs.current.set(id, aCodeAt(x, y)); commitAct(new Set(aPtrs.current.values())) } }
    const aEnd = (id) => { if (aPtrs.current.delete(id)) commitAct(new Set(aPtrs.current.values())) }

    const aTS = (e) => {
        // #13068 (scout r27): every finger enters the map — a second face while
        // the first is held is a move, not a conflict.
        for (const t of e.changedTouches) aStart(t.clientX, t.clientY, t.identifier)
    }
    const aTM = (e) => {
        for (const t of e.changedTouches) aMove(t.clientX, t.clientY, t.identifier)
    }
    const aTE = (e) => {
        aAt.current = e.timeStamp // #8854 the echo stamp: compat mouse follows the release
        for (const t of e.changedTouches) aEnd(t.identifier)
    }
    const aMD = (e) => { e.preventDefault(); if (e.timeStamp - aAt.current < 1000) return; if (!aPtrs.current.has('m')) aStart(e.clientX, e.clientY, 'm') }
    const aMM = (e) => { aMove(e.clientX, e.clientY, 'm') }
    const aMU = () => { aEnd('m') }

    // --- Third action (#2324): one held button beside (never inside) the
    // actzone. The actzone is a hit-test zone pinned by vpadcheck that rides
    // one pointer per finger (#13068 scout r27); C rides its own pointer and
    // the same synthesized keydown/keyup contract the actzone uses, so a game
    // reaches a third held code (PRINCE OF PERSIA's Shift grab) without
    // touching that law. Synthetic events are isTrusted:false — holding C
    // never trips the hide-on-keyboard.
    const cDown = (id) => {
        if (!thirdAction || cPtr.current !== null) return
        cPtr.current = id
        tick()
        fire(thirdAction.code, 'keydown')
        syncHeld()
    }
    const cUp = () => {
        if (cPtr.current === null) return
        cPtr.current = null
        if (thirdAction) fire(thirdAction.code, 'keyup')
        syncHeld()
    }
    const cTS = (e) => { for (const t of e.changedTouches) if (cPtr.current === null) cDown(t.identifier) }
    const cTE = (e) => { cAt.current = e.timeStamp; for (const t of e.changedTouches) if (t.identifier === cPtr.current) cUp() } // #8854 echo stamp
    const cMD = (e) => { e.preventDefault(); if (e.timeStamp - cAt.current < 1000) return; cDown('m') }
    const cMU = () => { cUp() }

    // --- Fourth action (#8117): the same held-button law one verb further out —
    // R-TYPE's WEAR (T) turns the Force around. Own pointer, same synthesized
    // keydown/keyup contract; a game that does not pass the prop never sees it.
    const fDown = (id) => {
        if (!fourthAction || fPtr.current !== null) return
        fPtr.current = id
        tick()
        fire(fourthAction.code, 'keydown')
        syncHeld()
    }
    const fUp = () => {
        if (fPtr.current === null) return
        fPtr.current = null
        if (fourthAction) fire(fourthAction.code, 'keyup')
        syncHeld()
    }
    const fTS = (e) => { for (const t of e.changedTouches) if (fPtr.current === null) fDown(t.identifier) }
    const fTE = (e) => { fAt.current = e.timeStamp; for (const t of e.changedTouches) if (t.identifier === fPtr.current) fUp() } // #8854 echo stamp
    const fMD = (e) => { e.preventDefault(); if (e.timeStamp - fAt.current < 1000) return; fDown('m') }
    const fMU = () => { fUp() }

    // --- Fifth action (#8854): the same held-button law one verb further out —
    // R-TYPE's BOMB (Y) spends the purse, the cabinet's second button. Own
    // pointer, same synthesized keydown/keyup contract; a game that does not
    // pass the prop never sees it.
    const eDown = (id) => {
        if (!fifthAction || ePtr.current !== null) return
        ePtr.current = id
        tick()
        fire(fifthAction.code, 'keydown')
        syncHeld()
    }
    const eUp = () => {
        if (ePtr.current === null) return
        ePtr.current = null
        if (fifthAction) fire(fifthAction.code, 'keyup')
        syncHeld()
    }
    const eTS = (e) => { for (const t of e.changedTouches) if (ePtr.current === null) eDown(t.identifier) }
    const eTE = (e) => { eAt.current = e.timeStamp; for (const t of e.changedTouches) if (t.identifier === ePtr.current) eUp() } // #8854 echo stamp
    const eMD = (e) => { e.preventDefault(); if (e.timeStamp - eAt.current < 1000) return; eDown('m') }
    const eMU = () => { eUp() }

    // --- Sixth action (#11245): the same held-button law one verb further
    // out — Zelda's BOOMERANG (G) throws the wooden ring, the cabinet's third
    // button. Own pointer, same synthesized keydown/keyup contract; a game
    // that does not pass the prop never sees it.
    const gDown = (id) => {
        if (!sixthAction || gPtr.current !== null) return
        gPtr.current = id
        tick()
        fire(sixthAction.code, 'keydown')
        syncHeld()
    }
    const gUp = () => {
        if (gPtr.current === null) return
        gPtr.current = null
        if (sixthAction) fire(sixthAction.code, 'keyup')
        syncHeld()
    }
    const gTS = (e) => { for (const t of e.changedTouches) if (gPtr.current === null) gDown(t.identifier) }
    const gTE = (e) => { gAt.current = e.timeStamp; for (const t of e.changedTouches) if (t.identifier === gPtr.current) gUp() } // #11245 echo stamp
    const gMD = (e) => { e.preventDefault(); if (e.timeStamp - gAt.current < 1000) return; gDown('m') }
    const gMU = () => { gUp() }

    // --- #3108 extras: shoulder / diamond buttons, each with its own pointer.
    // The actzone law (#2324) pins ONE pointer per zone; the full pad's extra
    // buttons ride separate pointers so shoulder-plus-face combos work, and
    // they fire the game's DECLARED codes exactly like the third action does.
    // (Refs/state declared up top, before the early return.)
    const exDown = (code, id) => {
        if (!code || exPtrs.current[code] != null) return
        exPtrs.current[code] = id
        tick()
        fire(code, 'keydown')
        setExHeld((s) => new Set(s).add(code))
    }
    const exUp = (code) => {
        if (exPtrs.current[code] == null) return
        exPtrs.current[code] = null
        fire(code, 'keyup')
        setExHeld((s) => { const n = new Set(s); n.delete(code); return n })
    }
    const exBind = (code) => ({
        onTouchStart: (e) => { for (const t of e.changedTouches) if (exPtrs.current[code] == null) exDown(code, t.identifier) },
        onTouchEnd: (e) => { for (const t of e.changedTouches) if (t.identifier === exPtrs.current[code]) exUp(code) },
        onTouchCancel: (e) => { for (const t of e.changedTouches) if (t.identifier === exPtrs.current[code]) exUp(code) },
        onMouseDown: (e) => { e.preventDefault(); exDown(code, 'm') },
        onMouseUp: () => exUp(code),
        onMouseLeave: () => exUp(code),
    })

    // --- #3108 full-pad left stick: a fixed base, Sony position (inboard of
    // the d-pad). Same analog pipeline as the fixed stick (#420), but it also
    // publishes padState so legacy titles (SSX) read the depth, and quantizes
    // the digital read through dirsFrom — one pad, every type.
    // (Refs declared up top, before the early return.)
    const fzCenter = () => {
        const r = fzZoneRef.current.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
    const fzUpdate = (cx, cy) => {
        const c = fzCenter()
        fzLast.current = { x: cx, y: cy } // #2057
        const v = stickVec(cx - c.x, cy - c.y)
        if (fzKnobRef.current) fzKnobRef.current.style.transform = `translate(-50%, -50%) translate(${v.px}px, ${v.py}px)`
        if (toHolder) setStickVec(v.x, v.y)
        setStick(v.x, v.y, v.push, v.engaged)
        setDirCodes(dirsFrom(v.px, v.py))
    }
    const fzEnd = () => {
        fzPtr.current = null
        fzLast.current = null
        setStickVec(0, 0)
        clearStick()
        setDirCodes([])
        if (fzKnobRef.current) fzKnobRef.current.style.transform = 'translate(-50%, -50%)'
    }
    const fzTS = (e) => { for (const t of e.changedTouches) if (fzPtr.current === null) { fzPtr.current = t.identifier; fzUpdate(t.clientX, t.clientY) } }
    const fzTM = (e) => { for (const t of e.changedTouches) if (t.identifier === fzPtr.current) fzUpdate(t.clientX, t.clientY) }
    const fzTE = (e) => { for (const t of e.changedTouches) if (t.identifier === fzPtr.current) fzEnd() }
    const fzMD = (e) => { e.preventDefault(); if (fzPtr.current === null) { fzPtr.current = 'm'; fzUpdate(e.clientX, e.clientY) } }
    const fzMM = (e) => { if (fzPtr.current === 'm') fzUpdate(e.clientX, e.clientY) }
    const fzMU = () => { if (fzPtr.current === 'm') fzEnd() }

    // --- #3108 TILT: phone motion as the analog vector. One explicit ENABLE
    // tap first (iOS requires a user gesture for the motion permission, and
    // the tap makes consent honest on every platform), then deviceorientation
    // drives the SAME stick pipeline: screen-rotated vector → radial dead zone
    // → setStick/setStickVec + dirsFrom quantizer. RE-CENTER pins the pose in
    // the player's hands as neutral. (State/refs + the listener effect live
    // above the early return — hooks run every render.)
    const enableTilt = () => {
        const DOE = window.DeviceOrientationEvent
        if (DOE && typeof DOE.requestPermission === 'function') {
            DOE.requestPermission().then((s) => setTiltOn(s === 'granted')).catch(() => setTiltOn(false))
        } else {
            setTiltOn(true)
        }
    }
    const recenterTilt = () => { tiltBase.current = { ...tiltSeen.current } }

    // --- Second pad (2P, separate buttons) ---
    // The prop's keys ARE the short names the chips pass ('up', 'action', …);
    // the old k.slice(3) assumed 'p2-*'-style keys and made every chip fire
    // undefined — the whole phone P2 pad was decorative (#9465 scout).
    const p2Code = (k) => secondPad[k]
    const p2Bind = (key) => {
        const c = p2Code(key)
        return {
            onMouseDown: (e) => { e.preventDefault(); setP2Code(c, true) },
            onMouseUp: (e) => { e.preventDefault(); setP2Code(c, false) },
            onMouseLeave: () => setP2Code(c, false),
            onTouchStart: () => { setP2Code(c, true) },
            onTouchEnd: (e) => { e.preventDefault(); setP2Code(c, false) },
        }
    }

    // --- Diag mode: 2x2 corner pad ---
    const diagBind = (key) => ({
        onMouseDown: (e) => { e.preventDefault(); setDiagKey(key, true) },
        onMouseUp: (e) => { e.preventDefault(); setDiagKey(key, false) },
        onMouseLeave: () => setDiagKey(key, false),
        onTouchStart: () => { setDiagKey(key, true) },
        onTouchEnd: (e) => { e.preventDefault(); setDiagKey(key, false) },
    })

    const isHeld = (c) => held.has(c)

    // #10614 gap 2: the latched-hold law. Some games keep an action's state in
    // the SIM (SSX's grab is tap-to-toggle), so a chip lit only by finger
    // contact goes dark while the trick is still held. The game passes
    // `latchedHeld` — the codes the sim says are held — and the chips light on
    // finger OR latch. Chip lights only: the d-pad/stick keeps `isHeld`, since
    // a direction lit by the sim would lie about steering.
    const isLit = (c) => exHeld.has(c) || !!(latchedHeld && latchedHeld.has(c))

    // #885 "glass" skin (Apple / Xbox Cloud reference): thin bright ring, faint
    // fill with an inner top highlight, and a pressed state that sinks + brightens
    // then fades back (transition). `skin` is the themed-skin hook (#885): games
    // will pass their own (arcade cabinet etc.) — the default stays glass.
    const skinId = skin || 'glass'
    const glass = GLASS
    const dBtnBase = `rounded-2xl flex items-center justify-center ring-1 ${glass}` // diag pad only (#4323: cross arms moved to padCross.jsx)
    const actBase = `relative flex flex-col items-center justify-center gap-0.5 rounded-full ring-1 ${glass}`
    const armStyle = { width: sz.arm, height: sz.arm }
    const btnStyle = { width: sz.btn, height: sz.btn }

    // #3108 FULL PAD geometry — Sony proportions: compact d-pad hard left, its
    // stick inboard and lower, the face diamond right, shoulders/triggers above
    // each cluster, and the middle left clear. One glass family (skin) at
    // reduced scales, so the controller reads as ONE device, not spare parts.
    const dFull = Math.round(sz.stick * 0.78)
    const armFull = Math.round(dFull * 0.36)
    const btnFull = Math.round(sz.btn * 0.74)
    const byIdx = (i) => ((pad && pad.buttons) || []).find((b) => b.pad === i) || null
    const fxL = byIdx(2) // □ slot (left of the diamond)
    const fxT = byIdx(3) // △ slot (top)
    const shL = byIdx(4) // L1
    const shR = byIdx(5) // R1
    const shL2 = byIdx(6) // L2
    const shR2 = byIdx(7) // R2
    const diamond = tFull && !!(fxL || fxT)
    // The POSITION carries the PlayStation glyph, so □/△/○/✕ prefixes in labels
    // are stripped — what's left is what the button DOES in this game (#906 law).
    // The chip skin itself lives in padSkin.js (#3127) — PadLink imports the
    // same builder, so the phone page wears the identical parts.
    const chipCls = (code, tintOn, tintOff) => skinChip(isLit(code), tintOn, tintOff)
    const shChip = (b) => (
        <div
            key={b.code + b.label}
            data-vc="sh"
            data-key={b.code}
            // scout r32: the shoulder chip was sz.btn * 0.44 with no floor —
            // at phone-portrait scale that is a 28px-tall target carrying up
            // to three of a title's five trick verbs (measured on SSX's FULL
            // pad at 390x844: 62x28 / 53x28 / 52x28 against 47px face
            // buttons). The shelf's own trick-band law (#3960) puts 44px under
            // the chips a thumb taps mid-air; the floor bites only where the
            // scale shrinks the chip under it, the ratio keeps everywhere else.
            style={{ minWidth: Math.round(sz.btn * 0.72), height: Math.max(44, Math.round(sz.btn * 0.44)) }}
            className={`${chipCls(b.code, 'bg-sky-400/40', 'bg-sky-500/25')} touch-none`}
            {...exBind(b.code)}
        >
            <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(verbOf(b.label).length) }}>{verbOf(b.label)}</span>
        </div>
    )
    const fxBtn = (b, col, row, tintOn, tintOff) => (
        <div
            key={b.code + col}
            data-vc="fx"
            data-key={b.code}
            style={{ gridColumn: col, gridRow: row, width: btnFull, height: btnFull }}
            className={`${skinChip(isLit(b.code), tintOn, tintOff, 'rounded-full')} touch-none`}
            {...exBind(b.code)}
        >
            <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(verbOf(b.label).length) }}>{verbOf(b.label)}</span>
        </div>
    )

    // #3108 TILT widget: one honest ENABLE tap (iOS motion permission lives
    // here), then RE-CENTER pins the pose in the player's hands as neutral.
    const tiltPill = 'rounded-full px-3 py-2 ring-1 text-white font-bold ring-1 ' + glass
    const tiltWidget = (
        <div className="pointer-events-auto flex flex-col items-center gap-1 select-none pb-1">
            {tiltOn ? (
                <button data-vc="tilt-recenter" className={`${tiltPill} bg-emerald-500/30`} onClick={recenterTilt}>RE-CENTER</button>
            ) : (
                <button data-vc="tilt-enable" className={`${tiltPill} bg-emerald-500/50`} onClick={enableTilt}>ENABLE TILT</button>
            )}
            <span className="text-white/50 leading-none" style={{ fontSize: 10 }}>{tiltOn ? 'TILT ON · RE-CENTER TO RESET' : 'PHONE MOTION STEERS'}</span>
        </div>
    )

    // #3108 full-pad left cluster: shoulders above the compact d-pad (same
    // whole-box 8-way zone law; #4323 — visuals now the moulded cross,
    // padCross.jsx), the stick inboard and lower — exactly where a DualShock
    // puts them under two thumbs.
    const fullDpadBox = (
        <div
            data-vc="dpad"
            ref={dPadRef}
            className="relative touch-none select-none"
            style={{ width: dFull, height: dFull }}
            onTouchStart={dTS}
            onTouchMove={dTM}
            onTouchEnd={dTE}
            onMouseDown={dMD}
            onMouseMove={dMM}
            onMouseUp={dMU}
            onMouseLeave={dMU}
        >
            {/* #4323 — one moulded cross (padCross.jsx); visuals only, the
                whole box stays the single digital zone (#1221). */}
            <CrossVisual size={dFull} arm={armFull} held={isHeld} />
        </div>
    )
    // scout r28 (#11129): the opt-in dark well floor for a stick zone. The
    // skin's idle-ghost law (#7239, refined by #7444 item 1) dims a WHITE
    // well until a thumb lands — on a game whose own look law makes the snow
    // the brightest surface on screen (SSX), white/55-on-white is not "a dim
    // disc a thumb can find", it is no disc. A game that passes `stickWell`
    // floors the zone with the same dark radial SSX's own always-visible
    // stick wears (#894, Jon's #873 answer), so the ring and knob keep the
    // family glass and the zone stays findable at rest on any palette.
    // Default off: every other game on the shelf is byte-identical.
    const stickWellFloor = stickWell ? (
        <div
            data-stick-well="1"
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
                background: WELL_BG,
                border: WELL_BORDER,
                boxShadow: WELL_SHADOW,
                ...(stickWellStyle || {}),
            }}
        />
    ) : null
    const fullStickBox = (
        <div
            data-vc="fixedstick"
            ref={fzZoneRef}
            className="relative touch-none select-none"
            style={{ width: sz.stick, height: sz.stick }}
            onTouchStart={fzTS}
            onTouchMove={fzTM}
            onTouchEnd={fzTE}
            onTouchCancel={fzTE}
            onMouseDown={fzMD}
            onMouseMove={fzMM}
            onMouseUp={fzMU}
            onMouseLeave={fzMU}
        >
            {stickWellFloor}
            <div
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${STICK_RING}`}
                style={{ width: STICK_TRAVEL * 2, height: STICK_TRAVEL * 2 }}
            />
            <div
                ref={fzKnobRef}
                className={`absolute top-1/2 left-1/2 ${KNOB}`}
                style={{ width: sz.knob, height: sz.knob, transform: 'translate(-50%, -50%)' }}
            />
        </div>
    )
    const faceGrid = (
        <div
            data-vc="facediamond"
            className="grid items-center justify-items-center"
            style={{ gridTemplateColumns: `repeat(3, ${btnFull}px)`, gridTemplateRows: `repeat(3, ${Math.round(btnFull * 0.8)}px)` }}
        >
            {fxT && fxBtn(fxT, 2, 1, 'bg-white/30', 'bg-white/10')}
            {fxL && fxBtn(fxL, 1, 2, 'bg-white/30', 'bg-white/10')}
            {secondAction && (
                <div
                    data-vc="b"
                    data-key={secondAction.code}
                    style={{ gridColumn: 3, gridRow: 2, width: btnFull, height: btnFull }}
                    className={`${skinChip(isLit(secondAction.code), 'bg-orange-400/40', 'bg-orange-500/25', 'rounded-full')} touch-none`}
                    {...exBind(secondAction.code)}
                >
                    <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(verbOf(bLabelLive).length) }}>{verbOf(bLabelLive)}</span>
                </div>
            )}
            {showA && (
                <div
                    data-vc="a"
                    data-key="Space"
                    style={{ gridColumn: 2, gridRow: 3, width: btnFull, height: btnFull }}
                    className={`${skinChip(isLit('Space'), 'bg-red-400/40', 'bg-red-500/25', 'rounded-full')} touch-none`}
                    {...exBind('Space')}
                >
                    <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(aLabelLive.length) }}>{aLabelLive}</span>
                </div>
            )}
        </div>
    )
    const fullLeft = (
        <div className="pointer-events-auto flex items-end select-none" style={{ gap: sz.gap }}>
            <div className="flex flex-col items-center gap-1">
                {(shL2 || shL) ? (
                    <div className="flex items-end" style={{ gap: sz.gap }}>{shL2 && shChip(shL2)}{shL && shChip(shL)}</div>
                ) : null}
                {fullDpadBox}
            </div>
            {fullStickBox}
        </div>
    )
    // #3939 — the PORTRAIT full pad. Landscape sits wide and fits (and stays
    // as it is); at phone-portrait widths the two-side layout measured ~530px
    // on a 390px phone, so everything right of the stick fell off the edge
    // (Jon's iPhone: "only D-pad + stick usable"). Portrait re-stacks into
    // the Sony Remote Play arrangement Jon asked for — shoulders top row,
    // d-pad-in-a-circle left and face-diamond-in-a-circle right, stick circle
    // below — translucent over the game (no panel, the game doesn't move),
    // thin light rings, and the whole stack fitted to the width by padFit.
    const stackFull = tFull && portrait && diamond
    const faceGridH = Math.round(btnFull * 0.8) * 3
    const stackRows = stackFull ? (
        <>
            {/* Scout round 7 (#9764): the band's rows re-order — the d-pad rides
                the band's middle (left column, clear of the rider's centre
                column) and the stick + face diamond share the BOTTOM row, under
                the rider's feet where the thumbs rest. At 390x844 the chase cam
                puts the rider at 68-78% of the height, inside the #7778 band;
                with the diamond row on top the INVERT/GRAB discs covered the
                torso and the board (scout shot pA-stick). Merging the stick into
                the diamond row also shortens the natural stack (~90px), so the
                #7778 budget scales it less and the chips stay bigger. */}
            <div className="pointer-events-auto flex justify-start items-center select-none" style={{ gap: sz.gap }}>
                <div className="relative shrink-0" style={{ width: dFull, height: dFull }}>
                    <span aria-hidden="true" className="absolute rounded-full border border-white/25 pointer-events-none" style={{ left: -8, top: -8, right: -8, bottom: -8 }} />
                    {fullDpadBox}
                </div>
            </div>
            <div className="pointer-events-auto flex justify-between items-center select-none" style={{ gap: sz.gap }}>
                <div className="flex justify-start items-center shrink-0">{fullStickBox}</div>
                <div className="relative shrink-0" style={{ width: btnFull * 3, height: faceGridH }}>
                    <span aria-hidden="true" className="absolute rounded-full border border-white/25 pointer-events-none" style={{ left: 0, right: 0, top: (faceGridH - btnFull * 3) / 2, height: btnFull * 3 }} />
                    {faceGrid}
                </div>
            </div>
            {/* Scout round 43 (slot b, SSX): the shoulder row rides the BOTTOM
                of the stack, not the top. At the top it was the one row that
                crossed the rider's centre column on every portrait ride — the
                chase cam parks the hero at 68-78% of the height and the
                declared shoulders (SSX: PUNCH · B-FLIP · F-FLIP · SWITCH, the
                registry's own pad declaration) painted over the torso and
                board (round-42 residual, re-measured live round 43: chips at
                y557..590 over a rider at x178..213, idle-ghost does not dim
                them). #9764's own logic puts the thumbs at the bottom under
                the rider's feet, so the shoulders join that band: same rows,
                same stack height (#7778 budget unchanged), rider column clear. */}
            {(shL2 || shL || shR || shR2) ? (
                <div className="pointer-events-auto flex justify-between items-end select-none" style={{ gap: sz.gap }}>
                    <div className="flex items-end" style={{ gap: sz.gap }}>{shL2 && shChip(shL2)}{shL && shChip(shL)}</div>
                    <div className="flex items-end" style={{ gap: sz.gap }}>{shR && shChip(shR)}{shR2 && shChip(shR2)}</div>
                </div>
            ) : null}
        </>
    ) : null

    const stickZone = floatMode && (
        <div
            ref={zoneRef}
            data-vc="stick"
            className="fixed left-0 top-0 bottom-0 w-1/2 z-40 touch-none"
            style={{ pointerEvents: 'auto' }}
            onTouchStart={sTS}
            onTouchMove={sTM}
            onTouchEnd={sTE}
            onTouchCancel={sTE}
            onMouseDown={sMD}
            onMouseMove={sMM}
            onMouseUp={sMU}
        >
            {/* scout r12 (#11144): the FLOAT stick's zone is the left half of
                the screen and paints nothing at rest — on a game whose own look
                law makes the ridden concrete the brightest surface on the shelf
                (#7444's "a dim disc a thumb can find" fails in intent, the #11129
                shape), the steering verb had no anchor at all. The same opt-in
                well floors the zone at the thumb's rest anchor (left-half centre,
                76% height, the fixed stick's >=110px law at 128), under the
                active ring; default off, so every other game is byte-identical. */}
            {stickWell ? (
                <div
                    data-stick-well="1"
                    className="absolute rounded-full pointer-events-none"
                    style={{
                        left: '50%', top: '76%', transform: 'translate(-50%, -50%)',
                        width: 128, height: 128,
                        background: WELL_BG,
                        border: WELL_BORDER,
                        boxShadow: WELL_SHADOW,
                        ...(stickWellStyle || {}),
                    }}
                />
            ) : null}
            {stickUI.active && (
                <div className="absolute" style={{ left: stickUI.ax, top: stickUI.ay, width: 0, height: 0 }}>
                    <div
                        className={`absolute ${STICK_RING}`}
                        style={{ width: STICK_TRAVEL * 2, height: STICK_TRAVEL * 2, transform: 'translate(-50%, -50%)' }}
                    />
                    <div
                        ref={knobRef}
                        className={`absolute ${KNOB}`}
                        style={{ width: 54, height: 54, transform: 'translate(-50%, -50%)' }}
                    />
                </div>
            )}
        </div>
    )

    return (
        <>
            {/* #439: swipe-on-the-playfield for diamond-gate titles. A second
                input surface that sits BEHIND every piece of chrome (z-40 < the
                z-50 bar / z-60 corner buttons) but above the canvas. It is NOT
                [data-vc] and does not preventDefault on start, so a plain tap
                still reaches the shell's tap-to-start (the synthesized Space). */}
            {gateMode ? (
                <div
                    className="fixed inset-0 z-40 touch-none select-none"
                    style={{ pointerEvents: 'auto' }}
                    onTouchStart={swTS}
                    onTouchMove={swTM}
                    onTouchEnd={swTE}
                    onTouchCancel={swTE}
                />
            ) : null}
            {stickZone}
            {/* #7238 — the bar is CHROME, not a control surface: the root is
                pointer-transparent and only the interactive clusters opt back
                in (pointer-events inherits). A full-width pointer-events-auto
                slab swallowed every touch in the bottom band — where thumbs
                rest on a phone — so the floating stick (z-40) below could
                never anchor there, and taps meant for the shell's tap-to-start
                died on the bar's empty flex space. */}
            <div
                data-vc="1"
                data-skin={skinId}
                data-portrait={stackFull ? 'stack' : undefined}
                data-full={!stackFull && tFull ? '1' : undefined}
                className={`fixed flex ${stackFull ? 'flex-col items-stretch gap-1.5' : 'justify-between items-end'} z-50 pointer-events-none select-none`}
                style={{ left: 'var(--rail-w, 0px)', right: 'var(--rail-w, 0px)', bottom: 'calc(0.5rem + env(safe-area-inset-bottom))', padding: '0 calc(0.75rem + env(safe-area-inset-right)) 0 calc(0.75rem + env(safe-area-inset-left))', ...(idleGhost ? { opacity: barIdle ? BAR_GHOST : 1, transition: 'opacity 150ms' } : null) }}
                onTouchStart={idleGhost ? barWake : undefined}
                onPointerDown={idleGhost ? barWake : undefined}
                onTouchEnd={idleGhost ? barRelease : undefined}
                onPointerUp={idleGhost ? barRelease : undefined}
                ref={padRef}
            >
                {/* #3939 portrait full pad: Sony rows (shoulders / circles /
                    stick) instead of the two-side landscape layout, which at
                    phone-portrait widths ran off the right edge. */}
                {stackFull ? (
                    /* #7778 — the stack is ONE scaling block: padFit scales this
                       wrapper, not each row. Per-row scaling (each row around its
                       OWN bottom corner) leaves every layout box intact — only the
                       first row's top edge moves — so a 379px stack squeezed by
                       only ~10px and the height leg could not land. Collapsing the
                       rows together toward the bar's bottom-left is what makes the
                       budget real. The wrapper is a flex kid, not fixed: the type
                       chip and floating stick (fixed kids of the root) never enter
                       its transform, and the root's LAYOUT height — the height
                       leg's natural value — is transform-immune, so re-measures
                       stay honest. */
                    <div className="flex flex-col items-stretch gap-1.5">{stackRows}</div>
                ) : (
                /* #8775 — ONE wrapper around the two zone chains, so padFit
                   measures an honest row width. The chains used to be direct
                   flex kids of the bar: when their natural widths overflowed a
                   phone (TidalRush's stick + action row is ~462px on a 390px
                   screen) flex-shrink squashed the LEFT chain's box to ~79px
                   around a fixed 112px ring — the ring clipped off-screen and
                   padRowScale measured the squashed scrollWidth, so the one
                   fit factor came out dishonest (0.94 instead of ~0.79).
                   w-full keeps the fit case byte-identical (the wrapper spans
                   the content box and justify-between still pins the clusters
                   to its ends); min-w-max engages only on overflow, where the
                   box harmlessly overflows the fixed bar (fixed elements never
                   extend the scroll area — no bars). measureFit then scales
                   per regime: overflow → the wrapper as one block from bottom
                   left (a 470px row at k≈0.78 lands [12, 378], not [116, 482]
                   off-screen); fits → the chains in place (see the note there).
                   gap-2 = VPAD_CLUSTER_GAP, the gap padRowScale's law assumes.
                   The fixed kids (second pad, type chip) stay OUTSIDE this
                   wrapper so the transform never re-anchors them. */
                <div className="flex w-full min-w-max items-end justify-between gap-2 shrink-0">
                {/* Left control, by CONTROLLER TYPE (#3108): pointer — nothing
                    (the canvas is the surface); tilt — enable/re-centre pill;
                    full — Sony cluster; stick — fixed stick (method) or a
                    spacer while the floating half does the work; dpad — the
                    gate (ways), the cross, or Q*BERT's diag pad. */}
                {pointerMode ? (
                    <div className="w-2" />
                ) : tTilt ? (
                    tiltWidget
                ) : tFull ? (
                    fullLeft
                ) : fixedStickMode ? (
                    <div
                        data-vc="fixedstick"
                        data-fsghost={fsIdle ? '1' : '0'}
                        ref={fsZoneRef}
                        className="pointer-events-auto relative touch-none select-none"
                        style={{ width: sz.stick, height: sz.stick }}
                        onTouchStart={fsTS}
                        onTouchMove={fsTM}
                        onTouchEnd={fsTE}
                        onTouchCancel={fsTE}
                        onMouseDown={fsMD}
                        onMouseMove={fsMM}
                        onMouseUp={fsMU}
                        onMouseLeave={fsMU}
                    >
                        {stickWellFloor}
                        <div
                            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${stickRingCls(fsIdle)}`}
                            style={{ width: STICK_TRAVEL * 2, height: STICK_TRAVEL * 2 }}
                        />
                        <div
                            ref={fsKnobRef}
                            className={`absolute top-1/2 left-1/2 ${stickKnobCls(fsIdle)}`}
                            style={{ width: sz.knob, height: sz.knob, transform: 'translate(-50%, -50%)' }}
                        />
                    </div>
                ) : diag ? (
                    <div data-vc="diag" className="pointer-events-auto grid grid-cols-2 gap-1">
                        {[['ul', '↖'], ['ur', '↗'], ['dl', '↙'], ['dr', '↘']].map(([k, sym]) => (
                            <button
                                key={k}
                                style={armStyle}
                                className={`${dBtnBase} ${diagKeysState.has(k) ? 'bg-neutral-600/90' : 'bg-neutral-700/50'}`}
                                {...diagBind(k)}
                            >
                                <span className="text-white/80 font-bold text-lg">{sym}</span>
                            </button>
                        ))}
                    </div>
                ) : gateMode ? (
                    <div
                        data-vc="dpadgate"
                        ref={dgZoneRef}
                        className="pointer-events-auto relative touch-none select-none"
                        style={{ width: sz.stick, height: sz.stick }}
                        onTouchStart={dgTS}
                        onTouchMove={dgTM}
                        onTouchEnd={dgTE}
                        onTouchCancel={dgTE}
                        onMouseDown={dgMD}
                        onMouseMove={dgMM}
                        onMouseUp={dgMU}
                        onMouseLeave={dgMU}
                    >
                        <div
                            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${STICK_RING}`}
                            style={{ width: STICK_TRAVEL * 2, height: STICK_TRAVEL * 2 }}
                        />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-neutral-600/40 rounded-full" />
                        <div
                            ref={dgKnobRef}
                            className={`absolute top-1/2 left-1/2 ${KNOB}`}
                            style={{ width: sz.knob, height: sz.knob, transform: 'translate(-50%, -50%)' }}
                        />
                    </div>
                ) : crossMode ? (
                    <div
                        data-vc="dpad"
                        ref={dPadRef}
                        className="pointer-events-auto relative touch-none select-none"
                        style={{ width: sz.stick, height: sz.stick }}
                        onTouchStart={dTS}
                        onTouchMove={dTM}
                        onTouchEnd={dTE}
                        onMouseDown={dMD}
                        onMouseMove={dMM}
                        onMouseUp={dMU}
                        onMouseLeave={dMU}
                    >
                        {/* #1221 → #4323: one clean cross, now visibly MOULDED.
                            The touch zone is still the whole box (dPadRef +
                            dirsFrom) so the arms are visuals; padCross.jsx draws
                            a single plus over a circular well with embossed
                            chevrons, replacing the four pills + thin arrows Jon
                            called "poor-looking". */}
                        <CrossVisual size={sz.stick} arm={sz.arm} held={isHeld} />
                    </div>
                ) : floatMode ? (
                    <div style={{ width: sz.stick }} />
                ) : (
                    <div className="w-2" />
                )}

                {/* Action Buttons: only the actions the game reads, by name.
                    The zone is data-vc actzone (vpadcheck/vpadboot's stable
                    selector) and its gap/padding scale with the pad (sz).
                    #2324: thirdAction renders a held button BESIDE the actzone
                    (never inside — the zone maps each touch to an A/B code by
                    its drawn rect, vpadcheck-pinned). #8117: fourthAction rides
                    the same law one verb further out (WEAR). A game that passes
                    neither prop renders this subtree byte-for-byte as before. */}
                {/* #3108 FULL PAD right cluster: R shoulders above the face
                    diamond (△ top, □ left, ○ right, ✕ bottom — the DualShock
                    order the game's pad: indexes declare), every button its own
                    pointer so shoulder+face combos work. Only buttons the game
                    declares are drawn; verbs keep their labels (#906). */}
                {diamond ? (
                    <div className="pointer-events-auto flex flex-col items-end select-none" style={{ gap: sz.gap }}>
                        {(shR || shR2) ? (
                            <div className="flex items-end" style={{ gap: sz.gap }}>{shR && shChip(shR)}{shR2 && shChip(shR2)}</div>
                        ) : null}
                        {faceGrid}
                    </div>
                ) : thirdAction || fourthAction || fifthAction || sixthAction ? (
                    <div className="pointer-events-auto flex items-end select-none" style={{ gap: sz.gap }}>
                        {fourthAction && (
                            <div
                                ref={fBtnRef}
                                data-vc="d"
                                data-key={fourthAction.code}
                                style={btnStyle}
                                className={`${actBase} touch-none ${isHeld(fourthAction.code) ? 'bg-emerald-400/40 ring-white/90 scale-95 brightness-150' : 'bg-emerald-500/25 ring-white/60'}`}
                                onTouchStart={fTS}
                                onTouchEnd={fTE}
                                onTouchCancel={fTE}
                                onMouseDown={fMD}
                                onMouseUp={fMU}
                                onMouseLeave={fMU}
                            >
                                <span className="text-white font-bold leading-none" style={{ fontSize: sz.font((fourthAction.label || 'D').length) }}>{fourthAction.label || 'D'}</span>
                            </div>
                        )}
                        {thirdAction && (
                            // #13105-art — the #10348 law, extended to the pad
                            // bar: a game whose declared bar forbids hues
                            // outside its own palette (PONG's single phosphor
                            // on black) opts in with tone="phosphor" and the
                            // chip wears cabinet chrome — black glass at rest,
                            // the amber #ffd23f accent while held — instead of
                            // sky. Same size, same contrast, same contract
                            // text; the default keeps every other game's chip
                            // byte-for-byte.
                            <div
                                ref={cBtnRef}
                                data-vc="c"
                                data-key={thirdAction.code}
                                style={btnStyle}
                                className={`${actBase} touch-none ${tone === 'phosphor'
                                    ? (isHeld(thirdAction.code) ? 'bg-[#ffd23f] ring-white scale-95' : 'bg-black/80 ring-white/70')
                                    : (isHeld(thirdAction.code) ? 'bg-sky-400/40 ring-white/90 scale-95 brightness-150' : 'bg-sky-500/25 ring-white/60')}`}
                                onTouchStart={cTS}
                                onTouchEnd={cTE}
                                onTouchCancel={cTE}
                                onMouseDown={cMD}
                                onMouseUp={cMU}
                                onMouseLeave={cMU}
                            >
                                <AGlyph verb={thirdAction.label || 'C'} s={Math.round(sz.btn * ICON_F)} className={tone === 'phosphor' && isHeld(thirdAction.code) ? 'text-black' : 'text-white/90'} />
                                <span className={`font-bold leading-none ${tone === 'phosphor' && isHeld(thirdAction.code) ? 'text-black' : 'text-white'}`} style={{ fontSize: sz.font((thirdAction.label || 'C').length) }}>{thirdAction.label || 'C'}</span>
                            </div>
                        )}
                        {fifthAction && (
                            <div
                                ref={eBtnRef}
                                data-vc="e"
                                data-key={fifthAction.code}
                                style={btnStyle}
                                className={`${actBase} touch-none ${isHeld(fifthAction.code) ? 'bg-violet-400/40 ring-white/90 scale-95 brightness-150' : 'bg-violet-500/25 ring-white/60'}`}
                                onTouchStart={eTS}
                                onTouchEnd={eTE}
                                onTouchCancel={eTE}
                                onMouseDown={eMD}
                                onMouseUp={eMU}
                                onMouseLeave={eMU}
                            >
                                <span className="text-white font-bold leading-none" style={{ fontSize: sz.font((fifthAction.label || 'E').length) }}>{fifthAction.label || 'E'}</span>
                            </div>
                        )}
                        {sixthAction && (
                            <div
                                ref={gBtnRef}
                                data-vc="g"
                                data-key={sixthAction.code}
                                style={btnStyle}
                                className={`${actBase} touch-none ${isHeld(sixthAction.code) ? 'bg-amber-400/40 ring-white/90 scale-95 brightness-150' : 'bg-amber-500/25 ring-white/60'}`}
                                onTouchStart={gTS}
                                onTouchEnd={gTE}
                                onTouchCancel={gTE}
                                onMouseDown={gMD}
                                onMouseUp={gMU}
                                onMouseLeave={gMU}
                            >
                                <span className="text-white font-bold leading-none" style={{ fontSize: sz.font((sixthAction.label || 'F').length) }}>{sixthAction.label || 'F'}</span>
                            </div>
                        )}
                        {(showA || secondAction) && !hideActions ? (
                            <div
                                data-vc="actzone"
                                ref={actZoneRef}
                                className="flex items-end touch-none select-none"
                                style={{ gap: sz.gap, paddingBottom: Math.round(sz.gap * 0.5), paddingRight: Math.round(sz.gap * 0.5) }}
                                onTouchStart={aTS}
                                onTouchMove={aTM}
                                onTouchEnd={aTE}
                                onTouchCancel={aTE}
                                onMouseDown={aMD}
                                onMouseMove={aMM}
                                onMouseUp={aMU}
                                onMouseLeave={aMU}
                            >
                                {secondAction && (
                                    <div ref={bBtnRef} data-vc="b" data-key={secondAction.code} style={btnStyle} className={`${actBase} ${isHeld(secondAction.code) ? 'bg-orange-400/40 ring-white/90 scale-95 brightness-150' : 'bg-orange-500/25 ring-white/60'}`}>
                                        <AGlyph verb={bLabelLive} s={Math.round(sz.btn * ICON_F)} />
                                        <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(bLabelLive.length) }}>{bLabelLive}</span>
                                    </div>
                                )}
                                {showA && (
                                    <div ref={aBtnRef} data-vc="a" data-key="Space" style={btnStyle} className={`${actBase} ${isHeld('Space') ? 'bg-red-400/40 ring-white/90 scale-95 brightness-150' : 'bg-red-500/25 ring-white/60'}`}>
                                        <AGlyph verb={aLabelLive} s={Math.round(sz.btn * ICON_F)} />
                                        <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(aLabelLive.length) }}>{aLabelLive}</span>
                                    </div>
                                )}
                            </div>
                        ) : null}
                    </div>
                ) : (showA || secondAction) && !hideActions ? (
                    <div
                        data-vc="actzone"
                        ref={actZoneRef}
                        className="pointer-events-auto flex items-end touch-none select-none"
                        style={{ gap: sz.gap, paddingBottom: Math.round(sz.gap * 0.5), paddingRight: Math.round(sz.gap * 0.5) }}
                        onTouchStart={aTS}
                        onTouchMove={aTM}
                        onTouchEnd={aTE}
                        onTouchCancel={aTE}
                        onMouseDown={aMD}
                        onMouseMove={aMM}
                        onMouseUp={aMU}
                        onMouseLeave={aMU}
                    >
                        {secondAction && (
                            <div ref={bBtnRef} data-vc="b" data-key={secondAction.code} style={btnStyle} className={`${actBase} ${isHeld(secondAction.code) ? 'bg-orange-400/40 ring-white/90 scale-95 brightness-150' : 'bg-orange-500/25 ring-white/60'}`}>
                                <AGlyph verb={bLabelLive} s={Math.round(sz.btn * ICON_F)} />
                                <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(bLabelLive.length) }}>{bLabelLive}</span>
                            </div>
                        )}
                        {showA && (
                            <div ref={aBtnRef} data-vc="a" data-key="Space" style={btnStyle} className={`${actBase} ${isHeld('Space') ? 'bg-red-400/40 ring-white/90 scale-95 brightness-150' : 'bg-red-500/25 ring-white/60'}`}>
                                <AGlyph verb={aLabelLive} s={Math.round(sz.btn * ICON_F)} />
                                <span className="text-white font-bold leading-none" style={{ fontSize: sz.font(aLabelLive.length) }}>{aLabelLive}</span>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="w-2" />
                )}
                </div>
                )}

                {/* Second-player pad (local 2P titles) */}
                {secondPad && (
                    <div data-vc="p2pad" className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-end gap-2 pointer-events-auto">
                        <button className={`w-10 h-10 rounded-lg flex items-center justify-center select-none backdrop-blur-sm border border-white/10 text-white/80 font-bold transition-colors ${isHeld(p2Code('left')) ? 'bg-neutral-600/90' : 'bg-neutral-700/50'}`} {...p2Bind('left')}>◀</button>
                        <div className="flex flex-col gap-1">
                            <button className={`w-10 h-10 rounded-lg flex items-center justify-center select-none backdrop-blur-sm border border-white/10 text-white/80 font-bold transition-colors ${isHeld(p2Code('up')) ? 'bg-neutral-600/90' : 'bg-neutral-700/50'}`} {...p2Bind('up')}>▲</button>
                            <button className={`w-10 h-10 rounded-lg flex items-center justify-center select-none backdrop-blur-sm border border-white/10 text-white/80 font-bold transition-colors ${isHeld(p2Code('down')) ? 'bg-neutral-600/90' : 'bg-neutral-700/50'}`} {...p2Bind('down')}>▼</button>
                        </div>
                        <button className={`w-10 h-10 rounded-lg flex items-center justify-center select-none backdrop-blur-sm border border-white/10 text-white/80 font-bold transition-colors ${isHeld(p2Code('right')) ? 'bg-neutral-600/90' : 'bg-neutral-700/50'}`} {...p2Bind('right')}>▶</button>
                        <button className={`w-14 h-14 rounded-full flex items-center justify-center select-none backdrop-blur-sm border border-white/10 shadow-lg shadow-sky-900/20 transition-all ${isHeld(p2Code('action')) ? 'bg-sky-400/90 scale-95' : 'bg-sky-500/50'}`} {...p2Bind('action')}>
                            <span className="text-white font-bold text-lg">J</span>
                        </button>
                    </div>
                )}
            </div>
            {/* #4323 — the type switch (#4320's link-pad pattern, mirrored
                game-side): one tap cycles the game's declared types, remembered
                per game via the #3108 store; the input stream is unchanged.
                FIXED, not a flex kid — it never enters measureFit's width law
                and never scales with the clusters. #7019 — it rode above the
                bar unconditionally, and on a short landscape viewport a tall
                bar (the #3986 full-pad budget) lifted it into the middle of the
                playfield, over the countdown. The chipHome law (padFit) now
                picks its home: above the bar while that keeps it in the bottom
                band, docked in the top chrome band (the ARCADE/PAUSE row) when
                it would not — the centre of the picture belongs to the game.
                #8880 — the top band is only chrome where the canvas is
                letterboxed; on a full-height canvas (the landscape phone) the
                chip rides the side letterbox in its compact form instead, so a
                control never parks on the game's HUD. */}
            {typesFor(pad).length > 1 && (
                <button
                    data-vc="typecycle"
                    onClick={() => {
                        const ts = typesFor(pad)
                        const next = ts[(ts.indexOf(ptype) + 1) % ts.length]
                        audioController.playTone(660, 0.05, 'square', 0.15)
                        setPadType(pad, next)
                    }}
                    className="fixed left-1/2 -translate-x-1/2 z-50 pointer-events-auto rounded-full px-3 py-1 font-mono text-[9px] tracking-[0.3em] text-white/50 ring-1 ring-white/20 bg-white/5 backdrop-blur-md active:bg-white/20 select-none"
                    style={chipHome === 'top'
                        ? { top: 'calc(0.75rem + env(safe-area-inset-top))' }
                        : chipSide
                            ? {
                                top: chipSideY,
                                ...(chipHome === 'left'
                                    ? { left: 'calc(env(safe-area-inset-left, 0px) + 0.75rem)' }
                                    : { left: 'auto', right: 'calc(env(safe-area-inset-right, 0px) + 0.75rem)' }),
                                // Tailwind v4's -translate-x-1/2 rides the native
                                // `translate` property — none of `transform` cancels
                                // it; the side home must clear both explicitly.
                                translate: 'none',
                                transform: 'none',
                            }
                            : { bottom: `calc(0.5rem + env(safe-area-inset-bottom) + ${barH + 2}px)` }}
                >
                    {chipSide ? `${PAD_TYPE_LABELS[ptype] || ptype} ▸` : `PAD · ${PAD_TYPE_LABELS[ptype] || ptype} ▸`}
                </button>
            )}
        </>
    )
}

export default VirtualControls
