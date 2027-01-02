// PAPERS, PLEASE-MIN — the booth. The rules are the pure engine in
// ./rules.js, the week is the seeded generator in ./gen.js (every deny it
// produces has a witness printed on this canvas), and ./sim.js is a pure
// (state, input) day loop. The attract demo is the autopilot's own proven
// week, stamped tick for tick — the same script scripts/paperscheck.mjs
// grades and scripts/papersplay.mjs drives with real keys.

import React, { useEffect, useRef, useState, useCallback } from 'react'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import AttractMessage from '../../components/AttractMessage'
import { PRESS, MESSAGES } from './attract.js'
import { GAMES } from '../../config/games'
import { audioController } from '../../utils/AudioController'
import { mountDbg, unmountDbg } from '../../utils/DebugKit'
import { CFG, newRun, step, tick, stateHash, current, autopilot, gameClock, monthTurn, rentDue, isMoneyDeath } from './sim.js'
import { REGULARS, crowdedDay, familyFor, weekEndScene } from './gen.js'
import { exposeFeedbackState, unexposeFeedbackState, seedFromQuery } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { decide, RULES, dfmt, dshow, isAdult, stampLines, wrapQuote } from './rules.js'
import { CW, CHS, STRIP_H, WALL, SCALE, PORTRAIT, PAPERS, ID, PERMIT, STAMP, PHOTO, PHOTO_TINT, PHOTO_ZOOM, CLOCK, SLIP, RENT, PAYFX, BUBBLE, BUBBLE_TAIL, EVID, SETTLE, QUOTE, FRISK, ASK, ROOM, RECOGNITION, QUEUE, ASIDE, CROWD_NOTE, ARC_MUG, ARC_HL, NOTICE, SEIZE, DETAIN, CHAR, DRAG, HOME, SLIDE, POCKET, WATCH, fitScale, wallRows, bulletinRows, noticeRect } from './layout.js'

const SIM_MS = 1000 / 60

// #13311 THE BOOTH'S OWN TOUCH SENSE — a coarse pointer (or any touch screen)
// is a player without a keyboard: the controls strip speaks the verbs they
// actually have (tap the counter, the DETAIN plate, the pad's free legs), not
// the desktop key manual (SSX / DoubleDragon / Pacman precedent). papersplay's
// touch page (hasTouch: true) flips this; the desktop pages and every pixel
// gate keep seeing the strip unchanged.
const TOUCH = typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)')?.matches === true || 'ontouchstart' in window)

const COL = {
    wall: '#242c40', wallLine: '#323a52', paper: '#d8d2b8', paperLine: '#8f8a70',
    ink: '#20242e', red: '#d84343', green: '#49b25a', gold: '#e8c15a', text: '#cfd6e6',
    // #1908 LEGIBILITY — the wanted rows are 9px on a dark wall at the fit-law
    // ceiling (worst bottom y=356 vs the scale box at 358: two px of slack, the
    // rows cannot grow). The honest lever left is contrast: a brighter red at
    // the same size reads at arm's length on a phone where #d84343 blurs.
    wallRed: '#ff6f5e',
}

// #11296 THE SECOND QUESTION — the authored answers. A head whose papers
// carry a violation LIES, and the lie is scoped to the first rule decide()
// witnessed; a clean head answers clean, chosen purely by the pic hash (no
// rnd(), same doctrine as the crowd murmurs). The booth prints these;
// decide() never reads them — paperscheck's ask family re-pins the twin law
// on every head of every seed week.
const ASK_LIES = {
    PASSPORT: 'THE OFFICER TOOK MY PAPERS. I HAVE NOTHING.',
    ALLOWED: 'MY COUNTRY IS FINE. THEY LET US ALL PASS.',
    EXPIRED: 'THE STAMP IS GOOD. MEN MAKE MISTAKES.',
    WEIGHT: 'THE SCALE IS BROKEN. I HAVE ALWAYS BEEN THIS WEIGHT.',
    WANTED: 'THAT NAME IS NOT MINE. I NEVER HEARD IT.',
    IDMATCH: 'THE CARD IS MINE. A CLERK WROTE THE NAME.',
    IDREQ: 'I HAVE NO CARD. I NEVER CARRIED ONE.',
    CURFEW: 'IT EXPIRES NEXT WEEK. I SWEAR IT.',
    PORTRAIT: 'THE PHOTOGRAPHER USED AN OLD PICTURE.',
}
const ASK_CLEAN = [
    'I HAVE NOWHERE ELSE TO GO.',
    'IT IS COLD. LET ME WARM UP INSIDE.',
    'JUST A STAMP, COMRADE. PLEASE.',
    'I WAITED ALL MORNING FOR THIS.',
    'MY WORK IS OVER THERE. LET ME PASS.',
]
const askAnswer = (w, pic) => (w.lie
    ? ASK_LIES[w.rule] || 'I TOLD YOU THE TRUTH.'
    : ASK_CLEAN[(Math.imul(pic ^ 0x9e3779b1, 0x85ebca6b) >>> 9) % ASK_CLEAN.length])

// #1938 PORTRAIT — faces are painted from a descriptor, not from the
// pic: the live booth face, the passport photo and the DEV pixel probe all
// run through drawFace, so "the photo differs" means "this function's
// pixels differ". Structural features (hair cut, face width, glasses,
// facial hair — plus brows and mouth since #1972, and the face gained the
// parts the original's eye roams: sclera+pupils, ears, nose) are what the
// PORTRAIT rule compares; colors are atmosphere — time fades hair, and an
// old photo of the right person is not a lie.
const SKINS = ['#e8c39e', '#d2a679', '#b07f55', '#8a5a3a', '#f0d3b4']
const HAIRS = ['#2c2622', '#5a3b1e', '#8d1f1f', '#b3b6bd', '#1e1e28']
// #2072 HAIR SHADOW — one tone darker per cut color, derived at module level
// so it is a pure function of hairC: the counter face and its photo (which
// inherits the descriptor, grey only in color) land on the SAME shadow, and
// the byte-identity doctrine stands. 26/255 steps keep the grey cut readable.
const HAIR_SHADOW = HAIRS.map((h) => '#' + [1, 3, 5].map((i) => Math.max(0, parseInt(h.slice(i, i + 2), 16) - 26).toString(16).padStart(2, '0')).join(''))
// #6024 SHADE TABLE — one step further down than the hair shadow: the skin's
// own dark tone, for the lit-volume crescent the face now carries.
const SKIN_SHADE = SKINS.map((s) => '#' + [1, 3, 5].map((i) => Math.max(0, parseInt(s.slice(i, i + 2), 16) - 38).toString(16).padStart(2, '0')).join(''))
// #6024 WEAVE — one fixed speckle table for the shirt cloth (module-load
// constant, so every render — counter, photo, mugshot, crowd — carries the
// same cloth and the byte-identity probes stay byte-identical).
const GRAIN = (() => { const g = []; let s = 0x2f6a; for (let i = 0; i < 56; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; g.push(2 + (s >>> 7) % 106, 94 + ((s >>> 3) % 26)) } return g })()
// #7750 WALL GRAIN — the same fixed-table speckle for the left wall (the
// only booth surface with zero texture: ruled lines on a flat navy wash).
// Each entry is (x, y, tone): tone & 7 === 0 reads as a light mote, the rest
// as a dark one. Seeded at module load, never clock- or seed-keyed, so
// replay frames stay byte-identical and no probe ever sees the wall.
const WALL_GRAIN = (() => { const g = []; let s = 0x7a31; for (let i = 0; i < 336; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; g.push((s >>> 7) % 248, (s >>> 3) % 436, s & 7) } return g })()
// #10099 VOID GRAIN — the same fixed-table speckle for the room right of the
// jamb (the booth's other untextured surface): (x, y, tone) over the void's
// own box (CW-264 wide, CHS-STRIP_H tall), x painted with the +264 offset.
// tone & 7 === 0 reads as a light mote, the rest as a dark one. Seeded at
// module load, never clock- or seed-keyed: replay frames stay byte-identical.
const VOID_GRAIN = (() => { const g = []; let s = 0x51c9; for (let i = 0; i < 300; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; g.push((s >>> 7) % 416, (s >>> 3) % 400, s & 7) } return g })()
const SHIRTS = ['#39466e', '#6e4b7a', '#4b7a5e', '#7a634b']
// #1989 ONE-OFF CROWD inks — headwear and marks of a life, each its own exact
// color so papersplay can count them as pixels. Chosen clear of every counted
// ink on the canvas: brow/mouth ink #20242e (the unibrow's #262b36 is one
// step off, so the brow gate keeps counting brows, not bridges), eye whites
// #d8dce8 (teeth are #e6ebf2), the regulars' mark ink #8f4a3e, and the
// stamp's red/green hue tests (the scarf's wool-brown fails rr>140).
const HAT_COLS = { 1: '#3a4257', 2: '#6b4a2f', 3: '#7d4a33' } // cap / ushanka / scarf
const CAP_BRIM = '#2b3243'
const SCARF_KNOT = '#5f3722'
const UNI_COL = '#262b36'
const EAR_COL = '#d8b23a'
const TOOTH_COL = '#e6ebf2'
// #2087 SHADES — tinted lenses are their OWN decor family: a dedicated dark
// ink, distinct from the compared glasses' rim (#10151f), its glass (#5a6b8a),
// the brow ink (#20242e), the unibrow (UNI_COL) and every shirt. Never a
// compared feature, never evidence.
const SHADES_COL = '#1b2b3e'
// #2087 collar/placket shade for the body — off every other ink in the file.
const SHIRT_DARK = '#28304a'
// #6782 shirt lit edge — one step lighter per shirt, derived at module level
// like HAIR_SHADOW: light falls from above (the booth halo), so the shoulder
// tiers' top rows catch it the way the head's lit volume does.
const SHIRT_LIGHT = SHIRTS.map((h) => '#' + [1, 3, 5].map((i) => Math.min(255, parseInt(h.slice(i, i + 2), 16) + 22).toString(16).padStart(2, '0')).join(''))

const PapersPleaseMinGame = () => {
    const stageRef = useRef(null)
    const [screen, setScreen] = useState('attract')
    const [paused, setPaused] = useState(false)
    const [end, setEnd] = useState(null)
    const screenRef = useRef('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: sim.js autopilot() stamps the booth
    const watchingRef = useRef(false)
    const pausedRef = useRef(false)
    const overAtRef = useRef(0)
    const setMode = useCallback((m) => { screenRef.current = m; setScreen(m) }, [])

    useEffect(() => {
        const wrap = stageRef.current
        if (!wrap) return undefined
        const canvas = document.createElement('canvas')
        canvas.dataset.ppStage = '1'
        canvas.width = CW; canvas.height = CHS
        canvas.className = 'block w-full h-full'
        canvas.style.imageRendering = 'pixelated'
        canvas.style.touchAction = 'none'
        wrap.appendChild(canvas)
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false

        let gs = newRun(0)
        let raf = 0, last = 0, acc = 0
        let simTick = 0           // #1473: play-frame counter for the feedback report
        let stamp = null            // {ok, why, ticks}
        // #13278 THE ROOM — the detain's second phase lives ENTIRELY here: the
        // sim never sees it (detain stays atomic, so every mutant, every pinned
        // attract hash, the fairness prover and the DETAIN ledger laws stay
        // byte-stable), and while the door is open doFrameSim returns before
        // tick(gs) — the shift clock, the stamp hold and every beat freeze.
        // roomTally is the week-local disposition record the Ministry reads
        // back at week's end; no ledger field (credits/strikes/score/caught)
        // ever moves because of it.
        let room = null             // {fam, ok, person, name, pic, phase, ticks, line, answer}
        let roomTally = { confess: 0, deny: 0, release: 0, imprison: 0 }
        // #1976 EVIDENCE AUDIO — a correct PORTRAIT deny that names a brow or
        // mouth break gets its own tick (the coin-clack+wail doctrine of #1966:
        // each verdict family earns its own sound). Counted by papersplay.
        let sfxTicks = 0
        // #1982 THE RECOGNITION CUE — count of arrivals that rang the door's
        // welcome (a familiar face stepped up). Counted by papersplay.
        let sfxAgain = 0
        // #2087 the paint-side witness log: every face the counter shows is
        // pixel-counted IN THE FRAME IT PAINTS (DEV only), keyed by serial.
        // CI's software Chrome paced its Node-side probes 1:1 against the
        // walk-up cycle and alias-skipped the 7th stranger (1/5 mm=0, twice);
        // a paint-side record cannot be paced out of existence.
        const murmurLog = new Map() // pic -> { mutter, say, ink, paper }
        const againLog = []
        // #2020 arrivals that stepped up on a CROWDED day — the recognition
        // pair carries its low third note only then. Counted by papersplay.
        let sfxCrowd = 0
        // #1988 DENY AFTERSHOCK — the stamp on a SEIZED neighbor thuds lower,
        // and their argue line rides the inspector pin. Counted by papersplay.
        let sfxSeize = 0
        let sfxSeam = 0 // #2133 month-seam-crossing EXPIRED denies that got their tick
        // #2021 THE INSPECTOR STAYS — the booth's case outlives its ink:
        // {ok, witness, evidence, ticks} rides after the stamp fades and ends
        // when the next applicant's papers land on the counter (settle → 0).
        let insp = null
        // #11285 THE FRISK — the guards' hands: `search` is the frisk beat
        // ({ticks, found}, the sweep over the head); `searchPin` is the reveal
        // ({ok, witness, evidence, ticks, item}) — on its OWN clock, because
        // unlike a ruling a frisk never takes the head: the papers stay on the
        // counter and the pin retires into them, not into a drop.
        let search = null
        let searchPin = null
        let askBeat = null // #11296 the interrogation beat: the hesitation, then the answer
        // #11375 THE BRIBE needs no view beat of its own: the take is instant
        // (the sim owns the law — one pocket per head, gs.tookBribe), the
        // feedback rides the event drain (the coin clack, the purse flicker),
        // and the offer leaves the bubble field the moment the pocket closes.
        // A ruling never cuts it — the next head simply has its own offer.
        let banner = null           // {text, sub, month, ticks}
        let settle = 0            // #1891 PAPER WEIGHT — drop/settle counter for new papers
        // #11217 THE DIAL HOLDS ITS READ — one source for what the scale shows:
        // while the judged head's stamped passport rides the counter (the ink
        // window AND the #2021 citation pin), the dial keeps THAT head's weight;
        // it flips to the next entrant only when the next papers land. paint()
        // and the __ppTest.dial probe both read this, so the proof can't drift
        // from the paint.
        const dialHoldScale = () => !!(stamp && (stamp.ticks > 0 || (insp && insp.ticks > 0)))
        // #2072 HOLD TO INSPECT — decor only (like settle/banner): the sim
        // never sees it, so determinism and replay pins stand untouched.
        // A press that lands on the passport's photo does NOT stamp — it is
        // the inspector leaning in; holding PHOTO_ZOOM.hold ticks grows the
        // print, and any release lifts it back.
        let holdDown = false, holdInPhoto = false, photoHold = 0, photoZoom = false
        // #2120 PAPERS IN HAND — decor only (like settle/photoZoom): the sim
        // never sees these offsets, decide/judge are untouched, and stateHash
        // stays byte-identical. A press that travels DRAG.travel over a card
        // grabs it (rustle + tilt in the fingers) and lands it where released;
        // a press that never travels stays exactly the old stamp/zoom press.
        // The desk is law in layout.js (DRAG): identity at home, never off
        // the counter, never over the entrant's face.
        const CARDS = { pp: { x: PAPERS.x, y: PAPERS.y, w: PAPERS.w, h: PAPERS.h }, id: { x: ID.x, y: ID.y, w: ID.w, h: ID.h }, permit: { x: PERMIT.x, y: PERMIT.y, w: PERMIT.w, h: PERMIT.h } }
        let desk = { pp: { x: 0, y: 0 }, id: { x: 0, y: 0 }, permit: { x: 0, y: 0 } } // carry offsets, booth-side only
        let carried = null        // {which, grabX, grabY, ox, oy, tilt, moved, lastX}
        let topCard = 'id'        // z-order: the last grabbed card rides on top
        // The desk is cleared whenever new papers take the counter: a ruling
        // collects the judged papers under the stamp (#2021's ride), and the
        // #1891 drop lays the next applicant's papers home. Yesterday's stack
        // is off the counter — the drag never accumulates across applicants.
        const clearDesk = () => {
            desk.pp.x = desk.pp.y = desk.id.x = desk.id.y = desk.permit.x = desk.permit.y = 0
            carried = null
            topCard = 'id'
        }
        // #1968 THE WAGE FLICKER — decor only (like settle/banner): the sim
        // never sees it, so determinism and every replay pin stand untouched.
        let payFx = 0
        let noteSlide = null     // #11393 the offer's travel: the note crosses before the field speaks
        let takeIntent = false   // #11393 a take pressed mid-slide is buffered, not lost
        let pocket = null        // #11393 the glove's beat: cross, close, withdraw
        let watchFx = 0          // #11393 the Ministry's rim: the third accept is seen, not just stated
        let nodFx = 0            // #11393 the entrant's nod after the deal
        let demoScript = null, demoAt = 0, demoWait = 0, demoSeed = 0
        const evLog = []
        // #1637 WATCH — seat the perfect inspector paperscheck proves survives
        // the week: clone the live booth, ask autopilot() for the calls, decline
        // honestly if the booth can no longer survive. The sim is deterministic
        // (paperscheck replays the week tick for tick), so the clone's verdicts
        // applied at their waits are the proven line, live.
        let watchScript = null, watchI = 0, watchWait = 0
        const seatWatcher = () => {
            if (!gs || gs.end || screenRef.current !== 'play' || pausedRef.current) return false
            const r = autopilot(structuredClone(gs), 999)
            if (!r.ok || !r.script.length) return false
            watchScript = r.script; watchI = 0; watchWait = 0
            return true
        }
        const releaseWatch = () => { watchingRef.current = false; setWatching(false); watchScript = null; playWatchStop() }

        // #1960 events from clock advance — the gate-close beat. In one batch
        // the close banner outranks the morning banner: the slam of the gate
        // must not be swallowed by tomorrow's new rule.
        const drainEvents = () => {
            if (!gs.events.length) return
            for (const e of gs.events) evLog.push({ ...e })
            const cl = gs.events.find((e) => e.type === 'close')
            // #1966 night money: the coin clack of the deduction slip, and a
            // low warning wail if the booth had to go without soup or heat.
            const py = gs.events.find((e) => e.type === 'pay')
            if (py && !py.evicted) {
                audioController.playTone(880, 0.05, 'square', 0.045)
                audioController.playTone(1175, 0.08, 'square', 0.045)
                if (py.hungry || py.cold) audioController.playSweep(300, 120, 0.5, 'sawtooth', 0.07)
            }
            // #11375 the bribe: the coin clack of notes into the pocket —
            // two short high notes, the purse's own voice (660/720: free of
            // every fixed tone the booth owns — paperscheck pins the
            // disjointness). The third accept draws the Ministry's wail: a
            // FALLING sawtooth, because the pin that keeps the deny stamp the
            // booth's LOWEST fixed tone is law (#SEIZE) — a sweep cannot
            // join that set, and a gaze that falls is a worse thing than a
            // tone that sits. The fourth is the arrest, and its lose event
            // rides the drain's end check home.
            const br = gs.events.find((e) => e.type === 'bribe')
            if (br) {
                audioController.playTone(660, 0.05, 'square', 0.05)
                audioController.playTone(720, 0.07, 'square', 0.05)
            }
            const wn = gs.events.find((e) => e.type === 'warn')
            if (wn) {
                banner = { text: wn.why, sub: 'ONE MORE ACCEPTANCE — THE HAND ON THE SHOULDER', ticks: 220 }
                audioController.playSweep(135, 60, 0.5, 'sawtooth', 0.08)
                // #11393 THE GAZE — the count gets its own beat: the rim and the
                // held-breath dim ride WATCH's window, and a thin note sits over
                // the wail so the warning is heard as being watched, not read.
                watchFx = WATCH.ticks
                audioController.playTone(311, 0.35, 'sine', 0.035)
            }
            if (cl && cl.missed > 0) {
                banner = { text: 'GATE CLOSED', sub: `${cl.missed} TURNED AWAY — DOCKED ${CFG.MISS_DOCK * cl.missed}`, ticks: 220 }
                audioController.playSweep(240, 70, 0.5, 'square', 0.09)
            } else {
                const ed = gs.events.find((e) => e.type === 'endday')
                if (ed) {
                    const nRules = gs.week.days[gs.day - 1].rules
                    const newest = nRules[nRules.length - 1]
                    // #1891 THE NEW MONTH — when the calendar crossed a seam
                    // overnight (day 6: OCT 31 → NOV 01), the morning says so.
                    banner = {
                        text: `DAY ${gs.day} — THE LINE MOVES`,
                        sub: `NEW RULE: ${RULES[newest].text}`,
                        month: monthTurn(gs.week, gs.day),
                        crowd: crowdedDay(gs.seed, gs.day), // #2020 the denser morning says so
                        coach: gs.day === 4, // #5358 the WANTED morning coaches the guard plate
                        home: !!gs.slip, // #11296 the night left a slip — the family gets its morning
                        ticks: 200,
                    }
                    audioController.playSweep(420, 760, 0.4, 'triangle', 0.06)
                    if (banner.month) audioController.playTone(988, 0.12, 'triangle', 0.06) // the calendar turning gets its own chime
                }
            }
            gs.events.length = 0
            if (gs.end) finish(gs.end)
        }

        const act = (action) => {
            // #13278: the room's door is up — no verb reaches the booth while
            // the guards hold the head (input routing already waits; this is
            // the invariant the DEV hooks and any future caller inherit).
            if (screenRef.current !== 'play' || pausedRef.current || gs.end || room) return
            // #11285 THE FRISK — the one action that is NOT a ruling: the
            // guards' hands sweep the head and bring back what the body
            // carries. The head stays at the counter; the witness lives until
            // the next papers. A ruling cuts any frisk beat/pin short, exactly
            // like #2021's pin — the booth never shows yesterday's reason.
            if (action === 'search') { doSearch(); return }
            if (action === 'ask') { doAsk(); return }
            // #11375 the bribe is not a ruling either: the head stays at the
            // counter and the papers still need their stamp — the pocket and
            // the booth's duty are separate debts.
            if (action === 'take') { doTake(); return }
            search = null; searchPin = null; askBeat = null // #11296 a ruling cuts the answer short
            noteSlide = null; takeIntent = false; pocket = null; nodFx = 0 // #11393 the head leaves — its money beats leave with it
            const judgedNow = current(gs)                  // the head whose papers the stamp lands on
            const stamped = judgedNow.applicant.person     // stamp the papers YOU just judged
            const before = gs.strikes
            const paidBefore = gs.paidToday
            settle = 0 // #1891 a fresh stamp interrupts any settling — the frame and the document must sit exactly still while the stamp holds
            clearDesk() // #2120 ruling collects the papers: what you dragged returns home under the stamp
            step(gs, { action })
            if (gs.paidToday > paidBefore) payFx = PAYFX.ticks // #1968 payday per stamp: the purse visibly fills on the correct call
            if (!gs.end) {
                // DETAIN: the guard mark rides the counter instead of the ink —
                // a stamp was never pressed. The gold/red ok-color of the
                // witness says whether the sheet had his name; the mark is the
                // booth's record that the guards took him.
                stamp = { ok: gs.last?.ok, why: gs.last?.why, verdict: action, action, person: stamped, scale: judgedNow.applicant.scale, ticks: 30 }
                // #2021 snapshot the case the moment it stamps — the citation
                // paints through the ink AND the pin, and a ruling without a
                // witness (the clean admit) replaces the pin with silence.
                if (action === 'detain') {
                    insp = {
                        ok: !!gs.last?.ok, ticks: QUOTE.hold,
                        witness: gs.last?.ok ? 'DETAINED — BOUNTY PAID' : 'DETAINED — NO BOUNTY',
                        evidence: wrapQuote(gs.last?.evidence || '', EVID.wrap),
                    }
                    // the guard call — a sweep pair, never a fixed tone, so the
                    // booth's tone ladder (SEIZE 147 lowest) stays whole.
                    audioController.playSweep(180, 70, 0.28, 'square', 0.09)
                    if (gs.last?.ok) { audioController.playTone(880, 0.05, 'square', 0.045); audioController.playTone(1175, 0.08, 'square', 0.045) } // the bounty coin is payday's pair
                } else {
                const sl = stampLines(gs.last, EVID.wrap)
                insp = sl.witness ? { ok: !!gs.last?.ok, witness: sl.witness, evidence: sl.evidence, ticks: QUOTE.hold } : null
                // #1988 DENY AFTERSHOCK — the original lingers when a familiar
                // face is taken: the seized neighbor argues as they're led away.
                // The authored line rides under the DENIED stamp for the life of
                // the #2021 pin, and the stamp lands with a lower thunk than any
                // fixed tone the booth owns. Decor for the shell — gs untouched.
                // #2109 BREADTH: the whole neighborhood mourns, not just the arc —
                // any regular denied (their papers are always legal, so the deny
                // is always wrong) argues with its own authored line; the arc's
                // taken friend keeps thudding the same seize tone on the right call.
                if (insp && stamped.regular && action === 'deny') {
                    insp.argue = stamped.seize || null
                    audioController.playTone(SEIZE.tone, 0.10, 'square', 0.07)
                    sfxSeize++
                }
                audioController.playTone(action === 'approve' ? 300 : 190, 0.06, 'square', 0.06)
                // #1976 the face-reading deny is the title's signature call —
                // when the witness names the face (brows/mouth), add a sharp
                // tick over the deny thunk so the ear learns what the eye saw.
                if (gs.last?.ok && action === 'deny' && /BROW|MOUTH/.test(gs.last.evidence || '')) { audioController.playTone(1050, 0.03, 'square', 0.05); sfxTicks++ }
                // #2133 THE SEAM TICK — a correct EXPIRED deny whose witness
                // crosses the month seam (expiry month != today month, both
                // printed on the strip) gets its own tick, per the #1976
                // pattern: the ear learns the calendar turned, not just that
                // a date broke. Same family as the brow tick, one step lower
                // — a three-note ladder (thunk 190 / seam 950 / brow 1050).
                const seamCross = /([A-Z]{3}) \d{2} \d{4} < TODAY ([A-Z]{3}) \d{2} \d{4}/.exec(gs.last.evidence || '')
                if (gs.last?.ok && action === 'deny' && seamCross && seamCross[1] !== seamCross[2]) { audioController.playTone(950, 0.03, 'square', 0.05); sfxSeam++ }
                if (gs.strikes > before) audioController.playSweep(220, 90, 0.35, 'sawtooth', 0.08)
                else if (gs.last?.ok) audioController.playTone(action === 'deny' ? 760 : 560, 0.07, 'square', 0.05)
                }
                // #1982 THE RECOGNITION CUE — when the ruling takes the last
                // face away and the NEXT applicant is a returning neighbor, the
                // door rings its welcome as they step up. Decor: guarded by the
                // generator's structural `recall`, never by speech, so a muted
                // neighborhood stays fair and a chatty stranger stays silent.
                // DETAIN shares the beat — a ruling is a ruling.
                const nextP = current(gs).applicant.person
                if (nextP && nextP.recall) {
                    audioController.playTone(RECOGNITION.notes[0], RECOGNITION.dur[0], RECOGNITION.wave, RECOGNITION.gain)
                    audioController.playTone(RECOGNITION.notes[1], RECOGNITION.dur[1], RECOGNITION.wave, RECOGNITION.gain)
                    sfxAgain++
                    againLog.push(`${gs.day}|${nextP.regular}|${nextP.recall}`) // who the door welcomed, and when
                    // #2020 on a crowded morning the welcome carries a low
                    // third note — the rest of the line humming behind it.
                    if (crowdedDay(gs.seed, gs.day)) { audioController.playTone(CROWD_NOTE.note, CROWD_NOTE.dur, CROWD_NOTE.wave, CROWD_NOTE.gain); sfxCrowd++ }
                }
            }
            drainEvents()
        }

        // #11285 THE FRISK — order the guards to frisk the head. The sim owns
        // the witness (gs.searched); this owns the beat: a low sweep over the
        // torso for FRISK.ticks, then the reveal pin speaks the witness on its
        // own clock. A second press on the same head is a no-op — the guards'
        // hands rest (the result cannot change; the clock is the only cost).
        const doSearch = () => {
            if (screenRef.current !== 'play' || pausedRef.current || gs.end) return
            if (gs.searched && gs.searched.idx === gs.idx) return
            search = null; searchPin = null; askBeat = null
            step(gs, { action: 'search' })
            const now = gs.searched
            if (!now || now.idx !== gs.idx) return
            search = { ticks: FRISK.ticks, found: now.found }
            // the frisk — a busy low sweep, the booth's hands at the glass
            audioController.playSweep(160, 105, 0.45, 'sawtooth', 0.05)
            drainEvents()
        }

        // #11296 THE SECOND QUESTION — put the question to the head. The sim
        // owns the witness (gs.asked: the booth's OWN decide() says whether
        // the papers carry a violation, and the mouth answers it); this owns
        // the beat: the hesitation on its own clock — the lie's pause runs
        // longer than the clean answer's — then the answer speaks in the
        // bubble field for QUOTE's window. A ruling cuts the answer; a
        // second question on the same head is a no-op — it has been given.
        const doAsk = () => {
            if (screenRef.current !== 'play' || pausedRef.current || gs.end) return
            if (gs.asked && gs.asked.idx === gs.idx) return
            search = null; searchPin = null; askBeat = null
            step(gs, { action: 'ask' })
            const now = gs.asked
            if (!now || now.idx !== gs.idx) return
            askBeat = { idx: gs.idx, lie: now.lie, rule: now.rule, phase: 'think', ticks: now.lie ? ASK.lie : ASK.clean }
            // the question — a low rising pair, the booth's voice at the glass
            audioController.playTone(240, 0.05, 'square', 0.05)
            audioController.playTone(320, 0.06, 'square', 0.05)
            drainEvents()
        }

        // #11375 THE BRIBE — not a ruling: the hand closes on the offered
        // notes and the pocket takes them. The sim owns the law (one pocket
        // per head — gs.tookBribe; the Ministry's count — CFG.BRIBE_WARN);
        // the booth owns the feedback: the coin clack rides the event drain,
        // the purse flicker fires here, and the offer leaves the bubble
        // field the moment the pocket closes. The head STAYS at the counter:
        // a bribe is not a verdict — the papers still need their stamp, and
        // the booth that pockets the money still owes the week its quota.
        const doTake = () => {
            if (screenRef.current !== 'play' || pausedRef.current || gs.end) return
            const now = current(gs)
            if (!now.applicant || !now.applicant.bribe) return // no money on this head — the guards' hands rest
            if (gs.tookBribe && gs.tookBribe.idx === gs.idx) return // one pocket per head — the second reach is nothing
            // #11393 the note must REST before the pocket closes on it: a take
            // pressed mid-slide is buffered and lands the tick the note arrives.
            if (noteSlide && noteSlide.ticks > 0) { takeIntent = true; return }
            search = null; searchPin = null; askBeat = null // the hands were busy — they are on the money now
            step(gs, { action: 'take' })
            payFx = PAYFX.ticks // #1968 the purse visibly fills — the take rides the wage flicker
            pocket = { ticks: POCKET.ticks } // #11393 the glove crosses, closes on the note, withdraws
            nodFx = 18 // #11393 the entrant's nod: the deal is done and the head answers it
            audioController.playSweep(260, 170, 0.22, 'sine', 0.03) // #11393 the relieved exhale under the clack
            drainEvents()
        }

        // #13278 THE ROOM — the door machinery. The family is read OFF the
        // witness the booth already earned (gs.last: the WANTED hit, the
        // guards' hands, or the papers' own clause) — the room never re-judges
        // the head, and decide()/rules never read a room answer. The answer
        // bank is chosen by the head's own pic hash (the askAnswer formula):
        // zero rnd(), so a filed replay hears the same confession twice.
        const roomPick = (fam, pic, ok) => {
            const bank = ok ? ROOM.confess[fam] : ROOM.deny[fam]
            return bank[(Math.imul(pic ^ 0x9e3779b1, 0x85ebca6b) >>> 9) % bank.length]
        }
        const openRoom = (st) => {
            const last = gs.last || {}
            const fam = last.ok
                ? (/WANTED/.test(st.why || '') ? 'wanted' : 'contraband')
                : (st.why === 'INNOCENT' ? 'innocent' : 'papers')
            room = {
                fam, ok: !!last.ok, person: st.person, name: last.name || 'NO PAPERS',
                pic: (st.person && st.person.pic) || 0,
                phase: 'enter', ticks: ROOM.enter, line: '', q: '', answer: null,
            }
            // the door: a low swing under the guard call — the booth's tone
            // ladder stays whole (nothing here is a new fixed tone)
            audioController.playSweep(120, 55, 0.32, 'square', 0.085)
        }
        const doRoomChoice = (which) => {
            if (!room || room.phase !== 'choice') return
            room.phase = 'out'; room.ticks = ROOM.out
            room.line = ROOM.outLine[which]
            if (which === 'release') roomTally.release++
            else roomTally.imprison++
            // release — the door lifts (a rising sweep, no fixed tone); the
            // brig — the cell door falls on the frisk's own thud
            if (which === 'release') audioController.playSweep(330, 660, 0.22, 'sine', 0.05)
            else audioController.playTone(160, 0.10, 'square', 0.075)
        }

        const finish = (res) => {
            watchingRef.current = false; setWatching(false); watchScript = null // #1637 the week ends in your hands
            const money = isMoneyDeath(gs.endWhy) // #1968 badge death vs purse death
            // #11296 the week ends in a scene: the pure scene shape rides the
            // end state so the plate speaks the caption without re-deriving
            // the week (same pure function the canvas paints from).
            const scene = weekEndScene(gs.seed, { win: res === 'win', why: gs.endWhy, money, arc: gs.arcFate })
            // #11393 THE SHIFT REVIEW — the Ministry reads the week back: one
            // verdict keyed to the week's own stats (the pocket's count, the
            // booth's mistakes), so the loop the bribe count opens closes.
            const review = gs.bribes === 0
                ? (gs.strikes === 0
                    ? 'THE MINISTRY READS THE WEEK BACK: A CLEAN HAND, AN OPEN GATE, NOT ONE NOTE IN THE LEDGER.'
                    : 'THE MINISTRY READS THE WEEK BACK: THE HAND STAYED CLEAN — THE ERRORS ARE ENTERED WITHOUT PITY.')
                : `THE MINISTRY READS THE WEEK BACK: ${gs.bribes} NOTE${gs.bribes === 1 ? '' : 'S'} CROSSED YOUR HAND — THE BOOTH IS FILED UNDER DEBT.`
            // #13278 the room's read-back: the Ministry counts what the door
            // heard — who talked, who denied, and where the inspector sent
            // them. Shell-local (the sim never saw a room); zero detentions
            // means zero words, and the week's plate reads exactly as before.
            const roomHeld = roomTally.confess + roomTally.deny
            const reviewRoom = roomHeld > 0
                ? ` THE ROOM HEARD ${roomHeld} — ${roomTally.confess} TALKED, ${roomTally.deny} DENIED; ${roomTally.release} RELEASED, ${roomTally.imprison} TO THE BRIG.`
                : ''
            setEnd({ win: res === 'win', why: gs.endWhy, score: gs.score, caught: gs.caught, day: gs.day, credits: gs.credits, money, scene, review: review + reviewRoom })
            if (res === 'win') audioController.playSweep(400, 1500, 0.9, 'square', 0.08)
            else if (money) {
                // #1968 the landlord, not the badge: a heavier, duller slam
                // than the three-strike sawtooth — a door, not a siren.
                audioController.playNoise(0.25, 0.14)
                audioController.playSweep(150, 40, 0.55, 'square', 0.1)
            }
            else audioController.playSweep(300, 50, 1.2, 'sawtooth', 0.1)
            overAtRef.current = performance.now()
            setMode('over')
        }

        const startPlay = (seed = 0) => {
            // #1473: honor ?seed=N at the default human-start so a filed
            // report replays this exact week (applicants, rules and all).
            // Digit2-4 stay explicit picks; the report carries gs.seed.
            const pin = seedFromQuery()
            if (seed === 0 && pin != null) seed = pin >>> 0
            gs = newRun(seed)
            simTick = 0
            demoSeed = seed
            evLog.length = 0
            stamp = null; banner = null; insp = null; payFx = 0; search = null; searchPin = null; askBeat = null // #11285 a fresh week frisks nothing — #11296 questions nothing
            room = null; roomTally = { confess: 0, deny: 0, release: 0, imprison: 0 } // #13278 a fresh week opens no door and remembers no disposition
            noteSlide = null; takeIntent = false; pocket = null; watchFx = 0; nodFx = 0 // #11393 a fresh week carries no beat over from the last
            settle = SETTLE.ticks // #1891 the first papers of the week drop onto the counter
            clearDesk() // #2120 a new week opens with an empty desk
            watchingRef.current = false; setWatching(false); watchScript = null // #1637 a new week starts in your hands
            audioController.playSweep(220, 440, 0.25, 'square', 0.07)
            setMode('play')
        }

        const demoRun = (seed) => {
            if (!demoScript || demoRun.seed !== seed) {
                demoRun.seed = seed
                const r = autopilot(newRun(seed), 999)
                demoScript = r.script.slice(0, Math.min(r.script.length, 16))
                demoAt = 0
            }
            return demoScript
        }

        const doFrameSim = () => {
            // #2072 the photo-hold ticks with the world clock (never a timer);
            // releasing the press or leaving the booth lifts the magnifier.
            if (screenRef.current === 'play' && holdDown && holdInPhoto) {
                photoHold++
                if (photoHold >= PHOTO_ZOOM.hold) photoZoom = true
            } else { photoHold = 0; photoZoom = false }
            if (screenRef.current !== 'play') {
                if (screenRef.current === 'attract') {
                    // #1960 the booth keeps working behind the title card —
                    // the shift clock sweeps on the demo too (scripted play
                    // out-stamps the budget, so the gate never falls here)
                    tick(gs)
                    gs.events.length = 0
                    if (gs.end) { demoSeed = (demoSeed + 1) % 4; gs = newRun(demoSeed) }
                    if (demoWait > 0) { demoWait--; return }
                    const sc = demoRun(demoSeed)
                    const s = sc[demoAt % sc.length]
                    demoAt++
                    if (gs.end) { demoSeed = (demoSeed + 1) % 4; gs = newRun(demoSeed) }
                    step(gs, { action: s.action })
                    gs.events.length = 0
                    demoWait = s.wait
                }
                return
            }
            // #13278 THE ROOM — while the door is open the booth waits: the
            // room owns its own clock and the world never ticks (no applicant
            // steps up, the shift clock holds, the gate cannot fall). The
            // witness pin underneath keeps its ticks for the read-back when
            // the door closes; drainEvents has nothing to drain (the room
            // never calls the sim).
            if (room) {
                if (room.phase === 'enter') {
                    room.ticks--
                    if (room.ticks === 0) { room.phase = 'ask'; room.ticks = ROOM.ask; room.q = ROOM.question[room.fam] }
                } else if (room.phase === 'ask') {
                    room.ticks--
                    if (room.ticks === 0) {
                        room.phase = 'answer'; room.ticks = ROOM.answer
                        // the twin law: a justified detain is confessed, a
                        // forfeit is denied or lied through — the bank is
                        // keyed by family, so the law cannot cross over here
                        room.answer = roomPick(room.fam, room.pic, room.ok)
                        if (room.ok) roomTally.confess++
                        else roomTally.deny++
                        // the tell: a confession lands low and flat; a lie
                        // rises and hurries — the ear hears the law early
                        if (room.ok) audioController.playTone(196, 0.09, 'square', 0.05)
                        else audioController.playSweep(240, 330, 0.18, 'sine', 0.045)
                    }
                } else if (room.phase === 'answer') {
                    room.ticks--
                    if (room.ticks === 0) { room.phase = 'choice'; room.ticks = 0 }
                } else if (room.phase === 'out') {
                    room.ticks--
                    if (room.ticks === 0) room = null
                }
                return
            }
            simTick++
            if (stamp && stamp.ticks > 0) {
                stamp.ticks--
                // #1891 PAPER WEIGHT — when the judged document is picked up
                // (the stamp hold ticks out), the next applicant's papers drop.
                // #2021: unless there is a case to read — then the pin rides
                // first and the pickup waits for the read window to close.
                // #13278: a DETAIN hold that ticks out is a DOOR, not a drop —
                // the room takes the canvas (the witness pin and the settling
                // resume underneath it when the inspector answers).
                if (stamp.ticks === 0) {
                    if (stamp.action === 'detain' && !gs.end) openRoom(stamp)
                    else if (!insp) { settle = SETTLE.ticks; clearDesk() } // #2120 the drop lays fresh papers home
                }
            } else if (insp && insp.ticks > 0 && stamp) {
                // #2021 THE INSPECTOR STAYS — the original keeps the violation
                // inspector on screen. The judged document holds the counter
                // while the citation stays readable; then it is taken up and
                // the next papers drop. Input is never blocked: act() cuts the
                // pin short with the next ruling.
                insp.ticks--
                if (insp.ticks === 0) { settle = SETTLE.ticks; clearDesk() } // #2120 the drop lays fresh papers home
            }
            // #11285 THE FRISK — the beat and the reveal ride their OWN clock:
            // a frisk never takes the head, so the reveal pin retires INTO the
            // papers on the counter, never into a drop. A ruling cuts both.
            if (search && search.ticks > 0) {
                search.ticks--
                if (search.ticks === 0) {
                    searchPin = {
                        ok: !!search.found,
                        witness: search.found ? 'CONTRABAND' : 'FRISKED — CLEAN',
                        evidence: wrapQuote(search.found ? `GUARDS' HANDS: ${search.found}` : 'NO CONTRABAND ON THE HEAD', EVID.wrap),
                        ticks: QUOTE.hold, item: search.found,
                    }
                    search = null
                    // the reveal: found — the thud under the brow tick (the ear
                    // learns what the eye saw, #1976's doctrine); clean — a low
                    // shrug, never a penalty tone (the frisk was not wrong).
                    if (searchPin.ok) { audioController.playTone(160, 0.08, 'square', 0.07); audioController.playTone(990, 0.03, 'square', 0.05) }
                    else audioController.playSweep(220, 150, 0.2, 'sine', 0.04)
                }
            } else if (searchPin && searchPin.ticks > 0) {
                searchPin.ticks--
                if (searchPin.ticks === 0) searchPin = null
            }
            // #11296 THE SECOND QUESTION — the beat rides its OWN clock too:
            // the hesitation first (the lie's pause runs longer than the
            // clean answer's), then the answer speaks for QUOTE's window. A
            // ruling cuts it; the next papers retire it with the pin.
            if (askBeat && askBeat.ticks > 0) {
                askBeat.ticks--
                if (askBeat.ticks === 0) {
                    if (askBeat.phase === 'think') { askBeat.phase = 'say'; askBeat.ticks = ASK.hold }
                    else askBeat = null
                }
            }
            if (settle > 0) {
                settle--
                // #2021 the next papers landing ends the hearing — the wall
                // never shows yesterday's reason while today's face is judged.
                if (settle === 0) {
                    insp = null; searchPin = null; askBeat = null // #11285 the frisk's reveal retires with it — #11296 the answer with it
                    // #11393 THE SLIDE — the papers at rest is the cue: the note
                    // leaves the entrant's hand for the bubble's anchor, and the
                    // readable field waits for it to land.
                    const offer = current(gs).applicant
                    if (!gs.end && offer && offer.bribe && !(gs.tookBribe && gs.tookBribe.idx === gs.idx)) noteSlide = { ticks: SLIDE.ticks }
                }
            }
            if (banner && banner.ticks > 0) banner.ticks--
            if (payFx > 0) payFx-- // #1968 the wage flicker rides the booth clock
            // #11393 the slide, the pocket, the gaze and the nod ride the booth
            // clock like every other decor beat — the sim never sees them.
            if (noteSlide && noteSlide.ticks > 0) {
                noteSlide.ticks--
                if (noteSlide.ticks === 0) {
                    const want = takeIntent
                    noteSlide = null; takeIntent = false
                    if (want) doTake() // the buffered reach lands the tick the note rests
                }
            }
            if (pocket && pocket.ticks > 0) pocket.ticks--
            if (pocket && pocket.ticks === 0) pocket = null
            if (watchFx > 0) watchFx--
            if (nodFx > 0) nodFx--
            // #1960 the shift moves; when the last hour burns down the booth
            // ticks softly through the glass, one blip per second of the wall
            tick(gs)
            drainEvents()
            if (!gs.end && screenRef.current === 'play') {
                const gc = gameClock(gs)
                if (gc.frac < 0.12 && gs.clock % CFG.SIM_HZ === 0) audioController.playTone(1150, 0.02, 'square', 0.028)
            }
            if (watchingRef.current && watchScript) {
                // #1637 the inspector's own waits ride the live booth
                if (watchWait > 0) watchWait--
                else if (watchI < watchScript.length) {
                    const s = watchScript[watchI++]
                    act(s.action)
                    watchWait = s.wait || 84
                }
            }
        }

        // ---------------------------------------------------------------- paint ----
        const box = (x, y, w, h, fill, stroke) => {
            ctx.fillStyle = fill; ctx.fillRect(x, y, w, h)
            ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
        }
        const text = (s, x, y, size = 11, color = COL.ink, align = 'left') => {
            ctx.fillStyle = color
            ctx.font = `${size}px monospace`
            ctx.textAlign = align
            ctx.fillText(s, x, y)
        }

        const drawFace = (c, f, x, y, s = 1) => {
            // #7750 CRISP PRINT — the photo prints at PHOTO.s (0.9) and the
            // bulletin mugshot at ARC_MUG.s (0.44): every v*s below landed on
            // a fractional coordinate, so the canvas antialiased each rect
            // edge and the print read coarser than the s = 1 compared face it
            // is checked against. Scales other than 1 now snap to the pixel
            // grid; s = 1 returns the source value untouched, so the counter
            // face and every scale-1 probe (portraitPix/castPix/crowdPix
            // byte-identity) are unchanged by construction — the two
            // portraits stay the same function, one ink language.
            const P = (v) => (s === 1 ? v : Math.round(v * s))
            // #1943 MINIMUM INK — the thin COMPARED strokes (thin brow, glasses
            // bridge, shut-mouth bar) are 1.5-2.25px inside the photo at the old
            // 0.75 crop: antialiasing ate them at phone scale, and a compared
            // feature that vanishes is not a rule the eye can check. CLamps keep
            // every such stroke >= 2px at ANY scale. No-ops at s = 1 (every
            // value there is already >= 2), so the counter face and every
            // scale-1 probe (portraitPix/crowdPix/castPix byte-identity) are
            // untouched — doctrine: the two portraits stay the same function.
            const PL = (v, m = 2) => (s === 1 ? Math.max(v, m) : Math.max(Math.round(v * s), m))
            // #2080 MARKS AGE — the gen hands a step (0 first walk-up of the
            // week, 1 any return, see gen.js): a returning neighbour wears the
            // years — the scar gains its fourth stitch, the mole spreads, a
            // third wrinkle prints, the freckle cluster thickens, the bandage
            // gets a fresh pad, the big ear grows taller. Decor doctrine —
            // step 0 repaints byte-identical faces (castPix baselines stand).
            const ms = f.markStep ? 1 : 0
            // #2087 BODIES ARRIVE PROPER — the counter figure was head + a
            // flat shirt band; the original shows shoulders and posture.
            // `body` (0 slim / 1 regular / 2 broad) sets the shoulder line,
            // `post` leans one shoulder lower — a pure serial hash from
            // accFor, so it is decor by doctrine (never compared, never
            // evidence) and face==photo carry the same torso. Shoulders draw
            // BEFORE the head ellipse so the chin overlaps them naturally,
            // and every pixel stays inside the old band's column (x..x+110).
            // #2087 SHADES+BODIES scale law: below s = 0.6 (the ARC_MUG
            // thumbnail) the shoulder steps are sub-pixel noise and the torso
            // eats the mug frame's paper — mugshots stay head-only, like the
            // original's wall photos. The byte-identity probes render at s = 1,
            // where counter and photo both draw the body — doctrine intact.
            const showBody = s >= 0.6
            const so = Math.max(P(1), 1)
            // #6782 e″ TORSO UPLIFT — the body was two invisible shoulder strips
            // over a hard-stroked rectangle: a crate under a lit face, two
            // shading languages on one sprite. The torso now carries the head's
            // own language: stepped shoulder tiers sloping out from the neck (the
            // #2087 silhouette steps, in the shirt's own hex so the rows 80-91
            // shoulder gate stays live), a 1px lit top edge per tier because
            // light falls from above as it does on the head, an unlit right arm
            // with inner seams and a SHIRT_DARK shade column, and stepped lapel
            // edges + placket over the band. `body` still widens the tiers, `post`
            // still leans the right shoulder two rows per step. Pure paint inside
            // the old x..x+110 column and rows <=122: the photo inherits this
            // same function, so byte-identity holds and no probe rect moves.
            const dw = (f.body | 0) * 2
            const po = (f.post | 0) * 2
            if (showBody) {
                const tiers = [[80, 30 - dw, 80 + dw], [84, 18 - dw, 92 + dw], [88, 8 - dw, 102 + dw]]
                for (const [ty, x0, x1] of tiers) {
                    c.fillStyle = SHIRTS[f.shirtC]
                    c.fillRect(x + P(x0), y + P(ty), P(55 - x0), P(4))
                    c.fillRect(x + P(55), y + P(ty + po), P(x1 - 55), P(4))
                    c.fillStyle = SHIRT_LIGHT[f.shirtC]
                    c.fillRect(x + P(x0), y + P(ty), P(55 - x0), so)
                    c.fillRect(x + P(55), y + P(ty + po), P(x1 - 55), so)
                }
            }
            c.fillStyle = SHIRTS[f.shirtC]; c.fillRect(x, y + P(92), P(110), P(30))
            c.strokeStyle = '#141824'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + P(92) + 0.5, P(110) - 1, P(30) - 1)
            // Lapel edges, placket, buttons, arm seams — a coat, not a stripe.
            // The lapels are thin stepped EDGES converging on the button line
            // (the collar bar at row 92 already closes the neck), not painted
            // patches: patches merge into a navy blob at counter scale. The
            // placket is 1px and the buttons 2px dots, so the chest reads as
            // garment lines in the head's own ink language. SHIRT_DARK is the
            // tone the collar bar and the head's shade table use, so body and
            // face share one light language.
            if (showBody) {
                c.fillStyle = SHIRT_DARK
                c.fillRect(x + P(46), y + P(92), P(2), P(4)); c.fillRect(x + P(48), y + P(96), P(2), P(4))
                c.fillRect(x + P(50), y + P(100), P(2), P(4)); c.fillRect(x + P(52), y + P(104), P(2), P(4))
                c.fillRect(x + P(62), y + P(92), P(2), P(4)); c.fillRect(x + P(60), y + P(96), P(2), P(4))
                c.fillRect(x + P(58), y + P(100), P(2), P(4)); c.fillRect(x + P(56), y + P(104), P(2), P(4))
                c.fillRect(x + P(55), y + P(108), so, P(14))
                c.fillRect(x + P(54), y + P(112), P(3), P(2)); c.fillRect(x + P(54), y + P(118), P(3), P(2))
                c.fillRect(x + P(18), y + P(96), so, P(26)); c.fillRect(x + P(91), y + P(96), so, P(26))
                c.fillRect(x + P(104), y + P(92), P(6), P(30))
            }
            c.fillStyle = SKINS[f.skin]
            c.beginPath(); c.ellipse(x + P(55), y + P(52), P(f.narrow ? 27 : 34), P(40), 0, 0, Math.PI * 2); c.fill()
            // #6024 SHADE TABLE — the head is a lit volume, not a flat oval:
            // the booth halo sits above the portrait, so light falls from
            // above and a shade crescent rides the inner lower-right rim
            // while the chin casts one band of shadow onto the collar.
            // Painted BEFORE ears, hair, features and marks, so every
            // exact-hex window the prover counts (castPix's marks, the ear
            // columns, portraitPix's sclera whites) repaints over it — the
            // ink the gates read is the ink it always read.
            c.save()
            c.beginPath(); c.ellipse(x + P(55), y + P(52), P(f.narrow ? 27 : 34), P(40), 0, 0, Math.PI * 2); c.clip()
            c.fillStyle = SKIN_SHADE[f.skin]
            c.fillRect(x, y, P(110), P(92))
            c.fillStyle = SKINS[f.skin]
            c.beginPath(); c.ellipse(x + P(53), y + P(47), P(f.narrow ? 27 : 34), P(40), 0, 0, Math.PI * 2); c.fill()
            c.restore()
            c.fillStyle = SHIRT_DARK
            c.fillRect(x + P(42), y + P(92), P(26), P(3))
            // #6024 WEAVE — the seeded cloth speckle, same fixed table on
            // every render; decor, never compared.
            c.fillStyle = SHIRT_DARK
            for (let i = 0; i < GRAIN.length; i += 2) c.fillRect(x + P(GRAIN[i]), y + P(GRAIN[i + 1]), 1, 1)
            // #7750 ENTRANT ARMS — the torso read as a flat speckled slab at
            // phone scale: #6787's lapels/placket don't survive the bust crop
            // at 0.6, and the figure had no arm language at all. The sleeves now
            // hang from the shoulder tiers and the hands land on the bust's
            // bottom edge — the frame's counter line — so the entrant reads as
            // a figure resting at the booth, not a head on a crate. Light falls
            // from above as it does on the head (#6024): the left arm carries a
            // SHIRT_LIGHT lit rim on its outer edge, the right stays unlit with
            // the SHIRT_DARK seam and the shade column as its outer shadow. The
            // sleeves start at row 92 (the shirt band's own top) so the pinned
            // rows 80-91 shoulder gate (crowdPix `out.shoulders`) stays
            // byte-untouched, and the paint is a pure function of f.shirtC /
            // f.skin inside the old x..x+110 column: the photo inherits the
            // same arms, portraitPix's honest-paper total stays 0, and the
            // mugshot (s < 0.6) stays head-only behind showBody. Painted after
            // the weave so sleeves and hands read clean — the speckle is what
            // made the old slab read as noise, not cloth.
            if (showBody) {
                c.fillStyle = SHIRT_LIGHT[f.shirtC]
                c.fillRect(x + P(1), y + P(92), P(3), P(16))
                c.fillStyle = SHIRTS[f.shirtC]
                c.fillRect(x + P(4), y + P(92), P(16), P(16))
                c.fillRect(x + P(90), y + P(92), P(14), P(16))
                c.fillStyle = SHIRT_DARK
                c.fillRect(x + P(20), y + P(92), P(4), P(16))
                c.fillRect(x + P(86), y + P(92), P(4), P(16))
                c.fillRect(x + P(1), y + P(108), P(23), P(3))
                c.fillRect(x + P(86), y + P(108), P(23), P(3))
                c.fillStyle = SKINS[f.skin]
                c.fillRect(x + P(1), y + P(111), P(23), P(11))
                c.fillRect(x + P(86), y + P(111), P(23), P(11))
                c.fillStyle = SKIN_SHADE[f.skin]
                c.fillRect(x + P(8), y + P(115), so, P(7))
                c.fillRect(x + P(15), y + P(115), so, P(7))
                c.fillRect(x + P(95), y + P(115), so, P(7))
                c.fillRect(x + P(102), y + P(115), so, P(7))
            }
            // #1972 ears, painted BEFORE the hair so a sideburn cut buries
            // them the way the original's sprite does. Decor — never compared.
            // #1979: a regular with the `ear` mark grows them taller — one of
            // the four signature marks, decor by the doctrine of the nose.
            // The ears inherit the SKIN fill (the gates count them as skin
            // ink), so restate it — the shade/grain pass above leaves a
            // shirt tone current.
            c.fillStyle = SKINS[f.skin]
            const rx = P(f.narrow ? 27 : 34)
            const ey = f.mark === 'ear' ? P(40) : P(44), eh = f.mark === 'ear' ? P(ms ? 22 : 18) : P(10)
            c.fillRect(x + P(55) - rx - P(4), y + ey, P(5), eh); c.fillRect(x + P(55) + rx - P(1), y + ey, P(5), eh)
            // #1989 the gold earring sits on the RIGHT lobe — clear of the
            // castPix ear window (left columns) and of every mark's region.
            if (f.ear) { c.fillStyle = EAR_COL; c.fillRect(x + P(55) + rx, y + ey + eh - P(2), P(3), P(3)) }
            c.fillStyle = HAIRS[f.hairC]
            c.fillRect(x + P(20), y + P(8), P(70), P(f.style === 0 ? 16 : f.style === 1 ? 10 : 22))
            // #1976 SIDEURNS STOP ABOVE THE EAR. The cuts reached row 52 and
            // buried the ears (rows 44-54) on one side only — at phone scale
            // the asymmetry read as a rendering bug, not a haircut. 36 puts
            // the longest sideburn at row 44 = the ear top: the cut still
            // frames the face, the ear stays alive under all four cuts.
            if (f.style === 2) c.fillRect(x + P(18), y + P(8), P(8), P(36))
            if (f.style === 3) c.fillRect(x + P(84), y + P(8), P(8), P(36))
            // #2072 HAIR SILHOUETTE — cuts carry a shape, not a flat block.
            // Each cut grows chunky temple/jaw steps, and the SHIRT (decor,
            // never compared, inherited identically by the photo) picks one of
            // two variants: silhouettes vary WITHIN a cut, never across it
            // (the cut stays the only silhouette difference the PORTRAIT rule
            // leans on — style is compared by descriptor, and both faces run
            // through this same pure function, so byte-identity holds; keying
            // on hairC would break it, the photo is forced grey).
            // The shadow tone sits one step darker at the hairline. All ink
            // stops at row 43: the #1976 ear law keeps rows 44-53 ear-live.
            const hb = f.style === 0 ? 24 : f.style === 1 ? 18 : 30
            const v = f.shirtC % 2
            if (v === 0) {
                c.fillRect(x + P(20), y + P(hb), P(8), P(4)); c.fillRect(x + P(20), y + P(hb + 4), P(5), P(6))
                c.fillRect(x + P(82), y + P(hb), P(8), P(4)); c.fillRect(x + P(85), y + P(hb + 4), P(5), P(6))
            } else {
                c.fillRect(x + P(28), y + P(4), P(16), P(4))
                c.fillRect(x + P(20), y + P(hb), P(6), P(6)); c.fillRect(x + P(20), y + P(hb + 6), P(3), P(4))
                c.fillRect(x + P(84), y + P(hb), P(6), P(6)); c.fillRect(x + P(87), y + P(hb + 6), P(3), P(4))
            }
            c.fillStyle = HAIR_SHADOW[f.hairC]
            c.fillRect(x + P(20), y + P(hb - 3), P(70), P(3))
            // #6024 STRANDS — a comb through the block: three 1px shadow
            // strands that stop at row 28, above the wrinkle window's row
            // 29, so the compared mark ink repaints over them untouched.
            for (const sx of [32, 47, 63]) c.fillRect(x + P(sx), y + P(9), 1, P(Math.min(hb - 5, 20)))
            // #1989 HEADWEAR — the original's crowd wears its weather. Hats
            // cover the crown but never the whole head: the hairline stays
            // visible under the brim and past its edge (so a grey-haired
            // aged photo or a flipped cut still READS through the hat), and
            // the ushanka flaps stop above every compared band.
            if (f.hat === 1) {
                // #2087 REGULAR ECHOES — the Jorji tilt: Grubak's flat cap
                // slouches to one side, the brim riding up at the left and
                // staying low at the right. Same two inks, same crown area,
                // hairline still reads past both edges — authored decor only
                // (only a cast face carries `tilt`; the roll never sets it).
                if (f.tilt) {
                    c.fillStyle = HAT_COLS[1]; c.fillRect(x + P(18), y + P(2), P(62), P(12))
                    c.fillStyle = CAP_BRIM; c.fillRect(x + P(8), y + P(14), P(40), P(4)); c.fillRect(x + P(48), y + P(16), P(20), P(4))
                } else {
                    c.fillStyle = HAT_COLS[1]; c.fillRect(x + P(24), y + P(4), P(62), P(12))
                    c.fillStyle = CAP_BRIM; c.fillRect(x + P(14), y + P(16), P(54), P(4))
                }
            } else if (f.hat === 2) {
                c.fillStyle = HAT_COLS[2]
                c.fillRect(x + P(18), y + P(2), P(74), P(18))
                c.fillRect(x + P(18), y + P(20), P(10), P(20)); c.fillRect(x + P(82), y + P(20), P(10), P(20))
            } else if (f.hat === 3) {
                c.fillStyle = HAT_COLS[3]; c.fillRect(x + P(22), y + P(78), P(66), P(14))
                c.fillStyle = SCARF_KNOT; c.fillRect(x + P(48), y + P(74), P(14), P(6))
            }
            // #1972 eyes get whites + pupils — the small face reads as a face
            c.fillStyle = '#d8dce8'
            c.fillRect(x + P(38), y + P(44), P(10), P(8)); c.fillRect(x + P(62), y + P(44), P(10), P(8))
            c.fillStyle = '#20242e'
            c.fillRect(x + P(41), y + P(46), P(4), P(4)); c.fillRect(x + P(65), y + P(46), P(4), P(4))
            // #1972 brows — the compared thickness (thin 2px / thick 5px).
            // Constant ink: thickness is structure, color is never evidence.
            const bh = PL(f.brow ? 5 : 2)
            c.fillRect(x + P(38), y + P(38), P(10), bh); c.fillRect(x + P(62), y + P(38), P(10), bh)
            // #1989 the unibrow bridges the brows. Its ink sits one step off
            // the compared-brow ink (#20242e) on purpose: thickness stays the
            // evidence the PORTRAIT rule reads; the bridge is atmosphere.
            if (f.uni) { c.fillStyle = UNI_COL; c.fillRect(x + P(48), y + P(38), P(14), P(4)) }
            // #1972 nose — decor only, never compared
            c.fillStyle = 'rgba(20,24,36,0.28)'
            c.fillRect(x + P(53), y + P(50), P(4), P(8))
            // #1972 mouth: shut bar vs open block — a compared feature
            c.fillStyle = '#20242e'
            if (f.mouth) c.fillRect(x + P(49), y + P(63), P(12), P(9))
            else c.fillRect(x + P(48), y + P(66), P(16), P(3))
            if (f.must) { c.fillStyle = HAIRS[f.hairC]; c.fillRect(x + P(44), y + P(58), P(24), P(5)) }
            // #1989 the missing tooth: a light band of teeth with one dark
            // gap column. Open mouths get the full band; a shut mouth keeps
            // a smaller smirk — the notch reads either way. Teeth ink is
            // distinct from the eye whites (#d8dce8) so both counters stay
            // honest on their own pixels.
            if (f.gap) {
                if (f.mouth) {
                    c.fillStyle = TOOTH_COL; c.fillRect(x + P(49), y + P(63), P(12), P(3))
                    c.fillStyle = '#20242e'; c.fillRect(x + P(53), y + P(63), P(2), P(3))
                } else {
                    c.fillStyle = TOOTH_COL; c.fillRect(x + P(54), y + P(66), P(4), P(2))
                }
            }
            if (f.glasses) {
                c.fillStyle = '#10151f'
                c.fillRect(x + P(37), y + P(42), P(12), P(10)); c.fillRect(x + P(61), y + P(42), P(12), P(10))
                c.fillRect(x + P(49), y + P(46), P(12), PL(2))
                c.fillStyle = '#5a6b8a'
                c.fillRect(x + P(39), y + P(44), P(8), P(6)); c.fillRect(x + P(63), y + P(44), P(8), P(6))
            }
            // #2087 SHADES sit on their own — a slightly wider frame, dark
            // tinted lenses in SHADES_COL, and a gloss tick. Their ink is
            // disjoint from every existing counter (glasses rim/glass, brow,
            // unibrow, eye whites), so a face wearing BOTH glasses and
            // shades still keeps its compared-glasses pixels under the tint.
            if (f.shades) {
                c.fillStyle = SHADES_COL
                c.fillRect(x + P(36), y + P(43), P(14), P(10)); c.fillRect(x + P(60), y + P(43), P(14), P(10))
                c.fillRect(x + P(48), y + P(44), P(14), P(3))
                c.fillStyle = '#3d5273'; c.fillRect(x + P(38), y + P(44), P(3), P(2)); c.fillRect(x + P(62), y + P(44), P(3), P(2))
            }
            // #1979 SIGNATURE MARKS — the authored regulars' scars of a life.
            // One ink, five shapes (the big ear grows above); decor by
            // doctrine — never a compared feature, never evidence.
            // Rows sit clear of every compared band: the scar rides the left
            // cheek at rows 50-55 (the narrow band starts at 56), the mole
            // clears the mustache bar's right edge (x68), the wrinkle rows
            // 32/35 sit above the brow row 38 and below the longest hair.
            // #1997 two more: the freckle cluster rides the left cheek BELOW
            // the scar window (rows 60-67, inside the narrow ellipse's edge)
            // and the forehead bandage sits rows 26-29 — above the wrinkle
            // window, below the hairline, clear of the glasses rim's rows.
            // #2080 PHONE WEIGHT ON MARKS — the 2px dots and 1px lines of
            // #1979 blurred into nothing when the phone compositor shrank the
            // canvas (phonePix: mole 0px, wrinkle 0px at k 0.57). Decor gets
            // the #1943 minimum-ink treatment: dots 3px, lines 2px, the pad
            // 8x5 — every mark keeps a solid core after bilinear downscale,
            // the same law that guards the COMPARED strokes, applied to the
            // neighbourhood's faces because a mark nobody can see is not a
            // signature. castPix windows and papersplay ranges re-pin to the
            // new ink counts.
            if (f.mark === 'scar') {
                c.fillStyle = '#8f4a3e'
                c.fillRect(x + P(30), y + P(50), P(3), P(3)); c.fillRect(x + P(32), y + P(52), P(3), P(3)); c.fillRect(x + P(34), y + P(54), P(3), P(3))
                if (ms) c.fillRect(x + P(36), y + P(56), P(3), P(3)) // the fourth stitch (#2080)
            } else if (f.mark === 'mole') {
                c.fillStyle = '#8f4a3e'
                c.fillRect(x + P(70), y + P(58), P(ms ? 5 : 4), P(ms ? 5 : 4)) // #2080: the mole spreads
            } else if (f.mark === 'wrinkle') {
                c.fillStyle = '#8f4a3e'
                c.fillRect(x + P(38), y + P(32), P(34), P(2)); c.fillRect(x + P(38), y + P(35), P(32), P(2))
                if (ms) c.fillRect(x + P(38), y + P(29), P(30), P(2)) // the third line (#2080)
            } else if (f.mark === 'freckles') {
                c.fillStyle = '#8f4a3e'
                c.fillRect(x + P(30), y + P(60), P(3), P(3)); c.fillRect(x + P(34), y + P(62), P(3), P(3)); c.fillRect(x + P(31), y + P(66), P(3), P(3))
                if (ms) c.fillRect(x + P(35), y + P(64), P(3), P(3)) // the cluster thickens (#2080)
            } else if (f.mark === 'patch') {
                c.fillStyle = '#8f4a3e'
                c.fillRect(x + P(60), y + P(24), P(8), P(5))
                if (ms) c.fillRect(x + P(66), y + P(25), P(4), P(3)) // a fresh pad, wider (#2080)
            }
        }

        const drawPassport = (pp, x, y, zoom = false) => {
            box(x, y, 300, 148, COL.paper, '#6f6a52')
            // #4615 AGED PAPER GRAIN — a printed passport is not a flat fill.
            // Deterministic from the passport's own identity (never
            // Math.random): a handful of worn-tone speckles and an inset
            // printed rule line. The header strip, the issued-by box and the
            // photo frame are painted AFTER the speckles, so they cover the
            // rest — the texture lands in the left margin and the bottom rows.
            // Pure paint: every inked field, box and photo is untouched.
            const seedStr = `${pp.id}|${pp.name}|${pp.dob?.y ?? ''}|${pp.dob?.m ?? ''}|${pp.dob?.d ?? ''}`
            let h = 2166136261
            for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619) }
            const next = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296 }
            for (let i = 0; i < 28; i++) {
                const sx = x + 4 + Math.floor(next() * 288)
                const sy = y + 22 + Math.floor(next() * 118)
                const sz = 1 + Math.floor(next() * 3)
                ctx.fillStyle = `rgba(111,106,82,${0.22 + next() * 0.22})`
                ctx.fillRect(sx, sy, sz, sz)
            }
            ctx.strokeStyle = 'rgba(111,106,82,0.45)'; ctx.lineWidth = 1
            ctx.strokeRect(x + 3.5, y + 2.5, 300 - 7, 148 - 5)
            ctx.fillStyle = '#a33c3c'; ctx.fillRect(x, y, 300, 20)
            text('PASSPORT', x + 8, y + 15, 12, '#f2e8d8')
            text(`NAME ${pp.name}`, x + 10, y + 42)
            text(`NO. ${pp.id}`, x + 10, y + 58)
            text(`DOB ${dshow(pp.dob)}`, x + 10, y + 74)
            text(`SEX ${pp.sex}  HEIGHT ${pp.height}CM`, x + 10, y + 90)
            text(`WEIGHT ${pp.weight}KG`, x + 10, y + 106)
            text(`ISSUED ${pp.city}`, x + 10, y + 122)
            box(x + 140, y + 34, 84, 60, '#c9c2a4', COL.paperLine)
            text('ISSUED BY', x + 182, y + 48, 8, '#6b5d3a', 'center')
            text(`${pp.country}`, x + 182, y + 70, 11, COL.ink, 'center')
            // #1938 the photo on the paper — same drawFace, so an honest
            // photo is the identical face in miniature. #1972: the miniature
            // is a ZOOM-CROP now (s 0.75, clipped to the frame): the head
            // ~50px wide where the old flat 0.6 read ~40, chest cropped the
            // way an ID photo crops a person.
            box(x + PHOTO.x, y + PHOTO.y, PHOTO.w, PHOTO.h, '#c9c2a4', COL.paperLine)
            ctx.save()
            ctx.beginPath(); ctx.rect(x + PHOTO.x, y + PHOTO.y, PHOTO.w, PHOTO.h); ctx.clip()
            // #2072 held: the print grows past its frame and the frame clips —
            // the same way lifting a photo and leaning in crops the world.
            const sz = zoom ? PHOTO_ZOOM.s : PHOTO.s
            const oxz = zoom ? Math.round(PHOTO.w / 2 - 55 * sz) : PHOTO.ox
            // #7750 the print's origin snaps to the pixel grid with its own
            // geometry: a fractional anchor would drag every snapped rect back
            // onto fractional device pixels and undo the crisp print.
            drawFace(ctx, pp.photo, Math.round(x + PHOTO.x + oxz), Math.round(y + PHOTO.y + PHOTO.oy), sz)
            // #1976 aged print — the amber wash covers the whole print but not
            // the frame line (inset 1), so the photo reads as an old print IN a
            // fresh frame. Never inside drawFace: byte-identity of the two
            // portraits (portraitPix) is the fairness proof and stays untouched.
            ctx.fillStyle = PHOTO_TINT; ctx.fillRect(x + PHOTO.x + 1, y + PHOTO.y + 1, PHOTO.w - 2, PHOTO.h - 2)
            ctx.restore()
            text(`EXPIRES ${dshow(pp.expiry)}`, x + 10, y + 140)
            text(`VALID ${isAdult(pp.dob, gs.week.days[gs.day - 1].date) ? 'ADULT' : 'CHILD'}`, x + 240, y + 140, 10, '#6b5d3a', 'center')
        }

        const drawId = (id, x, y) => {
            box(x, y, 190, 64, '#b8c4d8', '#5a6b8a')
            text('ID CARD', x + 8, y + 15, 11, '#20304e')
            text(`${id.name}`, x + 8, y + 32)
            text(`HT ${id.height}CM  WT ${id.weight}KG`, x + 8, y + 46, 10)
            text(`DOB ${dshow(id.dob)}`, x + 8, y + 59, 10)
        }

        // SCOUT ROUND 3 (#13260) THE ENTRY PERMIT — the desk's third paper:
        // a small green slip under the guard plate. The country it names and
        // the day it dies print like every other field the booth reads, so
        // the wall's clause and the card in the hand are the same promise.
        // Three lines only: the pocket ends where the pinned night slip
        // begins (y 302), and the ministry line was decor, not law.
        const drawPermit = (pm, x, y) => {
            box(x, y, 152, 36, '#b9c9ae', '#5f7355')
            text('ENTRY PERMIT', x + 7, y + 12, 10, '#2a3a22')
            text(`COUNTRY ${pm.country}`, x + 7, y + 23, 9)
            text(`EXPIRES ${dshow(pm.expiry)}`, x + 7, y + 33, 9)
        }

        // #11296 THE PURSE HAS A FACE — the room at the foot of the morning
        // band: familyFor's three heads at the table (left), the stove and
        // the window (right). Drawn AFTER the band and its text — the room
        // lives below the centered lines, so the gold stays gold. The state
        // is the night's slip: soup paid -> the bowl steams; heat paid ->
        // the stove glows; a night without heat is cold enough to see
        // breath. Pure of rnd(): steam and breath ride slipTicks, the
        // room's only clock — the same family every night of the week (the
        // seed is the household; the slip is only the night).
        const drawHome = (c, seed, slip, a2, t) => {
            c.save()
            c.globalAlpha = a2
            // the room's own floor: a darker shelf under the band, lit top edge
            c.fillStyle = '#101319'
            c.fillRect(0, HOME.top, CW, HOME.bot - HOME.top)
            c.fillStyle = 'rgba(122,136,172,0.10)'
            c.fillRect(0, HOME.top, CW, 1)
            // --- the family: mother, father, son — the son the smallest ---
            const fam = familyFor(seed)
            const fx = [HOME.famX, HOME.famX + 52, HOME.famX + 104]
            for (let i = 0; i < 3; i++) drawFace(c, fam[i], fx[i], HOME.famY, HOME.famS[i])
            // --- the table they sit behind ---
            c.fillStyle = '#3a2c20'
            c.fillRect(HOME.tblX, HOME.top + 32, HOME.tblW, 5)
            c.fillStyle = '#241c14'
            c.fillRect(HOME.tblX + 8, HOME.top + 37, 4, HOME.bot - HOME.top - 37)
            c.fillRect(HOME.tblX + HOME.tblW - 12, HOME.top + 37, 4, HOME.bot - HOME.top - 37)
            // --- the bowl: soup paid -> steam; the unpaid night leaves it empty ---
            const bx = HOME.tblX + HOME.tblW / 2 - 11
            const by = HOME.top + 24
            c.fillStyle = slip.soup ? '#8a93ad' : '#565e73'
            c.beginPath(); c.ellipse(bx + 11, by + 2, 11, 6, 0, 0, Math.PI); c.fill()
            if (slip.soup) {
                c.fillStyle = '#c9a34a'
                c.fillRect(bx + 3, by + 1, 16, 2)
                c.strokeStyle = 'rgba(200,210,230,0.5)'
                c.lineWidth = 1.5
                for (let k = 0; k < 2; k++) {
                    const sx = bx + 6 + k * 10
                    c.beginPath()
                    c.moveTo(sx, by)
                    c.quadraticCurveTo(sx + Math.sin(t * 0.08 + k * 2) * 3, by - 7, sx + Math.sin(t * 0.05 + k) * 2, by - 14)
                    c.stroke()
                }
            }
            // --- the stove: heat paid -> it glows; the cold night stays dark ---
            const stx = HOME.stoveX
            c.fillStyle = '#22242e'
            c.fillRect(stx, HOME.top + 10, 40, 36)
            c.fillStyle = '#181a22'
            c.fillRect(stx + 4, HOME.top + 14, 32, 22)
            if (slip.heat) {
                c.fillStyle = 'rgba(255,120,40,0.55)'
                c.fillRect(stx + 6, HOME.top + 16, 28, 18)
                c.fillStyle = 'rgba(255,190,90,0.8)'
                c.beginPath()
                c.moveTo(stx + 20, HOME.top + 15)
                c.lineTo(stx + 15, HOME.top + 30)
                c.lineTo(stx + 25, HOME.top + 30)
                c.fill()
                const g = c.createRadialGradient(stx + 20, HOME.top + 26, 4, stx + 20, HOME.top + 26, 46)
                g.addColorStop(0, 'rgba(255,140,50,0.16)')
                g.addColorStop(1, 'rgba(255,140,50,0)')
                c.fillStyle = g
                c.fillRect(stx - 26, HOME.top, 92, HOME.bot - HOME.top)
            }
            // --- the window: night outside; the cold night frosts the pane ---
            const wx = HOME.winX
            c.fillStyle = '#3a2c20'
            c.fillRect(wx, HOME.top + 6, 60, 36)
            c.fillStyle = slip.cold ? '#232c40' : '#1a2030'
            c.fillRect(wx + 3, HOME.top + 9, 54, 30)
            c.fillStyle = '#d8dce8'
            c.beginPath(); c.arc(wx + 44, HOME.top + 17, 5, 0, Math.PI * 2); c.fill()
            c.fillStyle = '#3a2c20'
            c.fillRect(wx + 29, HOME.top + 9, 2, 30)
            c.fillRect(wx + 3, HOME.top + 23, 54, 2)
            if (slip.cold) {
                // breath: the cold room makes it visible — puffs drift from
                // the mother's head, phase from the slip's own countdown
                c.fillStyle = 'rgba(200,210,230,0.35)'
                for (let k = 0; k < 3; k++) {
                    const ph = (t * 0.6 + k * 22) % 66
                    c.beginPath()
                    c.ellipse(HOME.famX + 30 + ph * 0.7, HOME.famY + 14 - ph * 0.12, 3 + ph * 0.05, 2 + ph * 0.04, 0, 0, Math.PI * 2)
                    c.fill()
                }
                c.fillStyle = 'rgba(200,215,240,0.25)'
                c.fillRect(wx + 3, HOME.top + 9, 8, 3)
                c.fillRect(wx + 49, HOME.top + 36, 8, 3)
            }
            c.restore()
        }

        // #11296 THE WEEK ENDS IN A SCENE — the original's endings are scenes:
        // what becomes of you, the purse, the neighborhood; a win is not one
        // stats line over the booth. When the week is over the canvas stops
        // painting the frozen booth and paints the apartment at week's end:
        // the family at the table, the stove and the bowl as the last night
        // left them, frost on the pane — and the bulletin's face gets its
        // farewell: struck from the wall (turned), seated at the table (the
        // wrong mercy), or an empty inspector's chair (the badge). Pure paint
        // over gs — the same week always ends the same way, replay-safe.
        const paintWeekEnd = (c, g) => {
            const scene = weekEndScene(g.seed, { win: g.end === 'win', why: g.endWhy, money: isMoneyDeath(g.endWhy), arc: g.arcFate })
            const fam = familyFor(g.seed)
            const arcC = REGULARS[g.seed % REGULARS.length]
            const ph = (g.seed * 13) % 40 // the scene's own breath phase — seed-only, never a clock
            // --- the room: the wall, the floor with its lit top edge ---
            c.fillStyle = '#141824'
            c.fillRect(0, 0, CW, CHS)
            c.fillStyle = '#101319'
            c.fillRect(0, 340, CW, CHS - 340)
            c.fillStyle = 'rgba(122,136,172,0.10)'
            c.fillRect(0, 340, CW, 1)
            // --- the window: night outside; the cold nights frost the pane ---
            c.fillStyle = '#3a2c20'
            c.fillRect(590, 64, 78, 140)
            c.fillStyle = scene.frost ? '#232c40' : '#1a2030'
            c.fillRect(594, 70, 70, 128)
            c.fillStyle = '#d8dce8'
            c.beginPath(); c.arc(642, 94, 8, 0, Math.PI * 2); c.fill()
            c.fillStyle = '#3a2c20'
            c.fillRect(627, 70, 3, 128)
            c.fillRect(594, 130, 70, 3)
            if (scene.frost) {
                // frost writes on the corners; the cold room makes breath visible
                c.fillStyle = 'rgba(200,215,240,0.25)'
                c.fillRect(594, 70, 12, 5)
                c.fillRect(650, 190, 14, 5)
                c.fillRect(594, 186, 8, 4)
                c.fillStyle = 'rgba(200,210,230,0.35)'
                for (let k = 0; k < 3; k++) {
                    const p2 = (ph + k * 17) % 52
                    c.beginPath()
                    c.ellipse(168 + p2 * 0.9, 196 - p2 * 0.16, 4 + p2 * 0.06, 2.6 + p2 * 0.05, 0, 0, Math.PI * 2)
                    c.fill()
                }
            }
            // --- the stove: the paid nights leave it glowing; the unpaid stay dark ---
            c.fillStyle = '#22242e'
            c.fillRect(8, 240, 60, 100)
            c.fillStyle = '#181a22'
            c.fillRect(12, 246, 52, 60)
            if (scene.stove) {
                c.fillStyle = 'rgba(255,120,40,0.55)'
                c.fillRect(15, 250, 46, 52)
                c.fillStyle = 'rgba(255,190,90,0.8)'
                c.beginPath()
                c.moveTo(38, 248)
                c.lineTo(28, 296)
                c.lineTo(48, 296)
                c.fill()
                const sg = c.createRadialGradient(38, 272, 6, 38, 272, 96)
                sg.addColorStop(0, 'rgba(255,140,50,0.16)')
                sg.addColorStop(1, 'rgba(255,140,50,0)')
                c.fillStyle = sg
                c.fillRect(0, 200, 170, 200)
            }
            // --- the family at the table: mother, father, the smallest ---
            drawFace(c, fam[0], 110, 185, 1.0)
            drawFace(c, fam[1], 235, 175, 1.1)
            drawFace(c, fam[2], 370, 215, 0.85)
            // --- the fourth setting: the week's own verdict sits here ---
            if (scene.arcFate === 'seated') {
                // the face from the bulletin walks — and the table hosts it
                drawFace(c, arcC.face, 470, 195, 0.9)
            } else if (scene.kind === 'demoted' || scene.kind === 'arrested') {
                // the ministry takes the badge: the chair stands empty, the
                // family keeps the warm room behind it (#11375: arrest stages
                // the same empty chair — the boots came for the inspector)
                c.fillStyle = '#241c14'
                c.fillRect(505, 222, 13, 80)
                c.fillRect(492, 296, 40, 7)
            }
            // --- the table: slab and legs, painted over the torsos so they
            // sit behind it the way the HOME strip seats them ---
            c.fillStyle = '#3a2c20'
            c.fillRect(90, 300, 480, 7)
            c.fillStyle = '#241c14'
            c.fillRect(100, 307, 5, 78)
            c.fillRect(556, 307, 5, 78)
            // --- the bowl: the soup nights leave it full and steaming ---
            c.fillStyle = scene.soup ? '#8a93ad' : '#565e75'
            c.fillRect(285, 288, 44, 10)
            c.fillStyle = scene.soup ? '#aab3c9' : '#6a7288'
            c.fillRect(285, 288, 44, 2)
            if (scene.soup) {
                c.strokeStyle = 'rgba(200,210,230,0.5)'
                c.lineWidth = 1.5
                for (let k = 0; k < 2; k++) {
                    const sx = 295 + k * 14
                    c.beginPath()
                    c.moveTo(sx, 288)
                    c.quadraticCurveTo(sx + Math.sin(ph * 0.2 + k * 2) * 3, 276, sx + Math.sin(ph * 0.12 + k) * 2, 264)
                    c.stroke()
                }
            }
            // --- the farewell on the wall: the bulletin's face, struck ---
            if (scene.arcFate === 'turned') {
                c.fillStyle = '#3a2c20'
                c.fillRect(292, 82, 72, 90)
                c.fillStyle = '#1a2030'
                c.fillRect(297, 87, 62, 80)
                drawFace(c, arcC.face, 300, 92, 0.5)
                c.strokeStyle = 'rgba(163,60,60,0.85)'
                c.lineWidth = 3
                c.beginPath()
                c.moveTo(297, 87); c.lineTo(359, 167)
                c.moveTo(359, 87); c.lineTo(297, 167)
                c.stroke()
            }
        }

        // #13278 THE ROOM — the scene takeover: while the door is open the
        // canvas IS the interrogation room, painted pure over the shell's room
        // state (the same pattern paintWeekEnd runs over gs at week's end).
        // The booth underneath never moves — the world clock is frozen and the
        // witness pin keeps its ticks for the read-back when the door closes.
        const paintRoom = (c, rm) => {
            const fade = rm.phase === 'enter' ? 1 - rm.ticks / ROOM.enter : 1
            // walls and floor — the booth's gray turned inward, the same
            // floor edge the week-end room sits on
            c.fillStyle = '#191c26'
            c.fillRect(0, 0, CW, CHS)
            c.fillStyle = '#12141c'
            c.fillRect(0, 340, CW, CHS - 340)
            c.fillStyle = 'rgba(122,136,172,0.10)'
            c.fillRect(0, 340, CW, 1)
            // the lamp: a cone over the table that brightens as the door settles
            const lg = c.createRadialGradient(340, 96, 8, 340, 210, 250)
            lg.addColorStop(0, `rgba(255,224,150,${(0.15 * fade).toFixed(3)})`)
            lg.addColorStop(1, 'rgba(255,224,150,0)')
            c.fillStyle = lg
            c.fillRect(90, 0, 500, 340)
            c.fillStyle = '#2a2d38'
            c.fillRect(332, 0, 16, 24)
            // the header: what the room is, and who is in it
            text('INTERROGATION ROOM', 340, 38, 13, '#c8d0e0', 'center')
            text(`SUBJECT: ${String(rm.name).slice(0, 30)}`, 340, 56, 10, '#7a8098', 'center')
            // the subject at the table — the booth's own drawFace, the same
            // descriptor the counter showed (the room never redraws a face)
            const fs = 1.05
            if (rm.person) drawFace(c, rm.person.face, 340 - PORTRAIT.headCx * fs, 128, fs)
            // the table: slab and legs, painted over the bust so the subject
            // sits behind it (the week-end room's own trick)
            c.fillStyle = '#3a2c20'
            c.fillRect(190, 262, 300, 8)
            c.fillStyle = '#241c14'
            c.fillRect(202, 270, 6, 70)
            c.fillRect(472, 270, 6, 70)
            // the guard's question — public record, stated flat
            if (rm.phase !== 'enter') {
                text('THE GUARD ASKS', 340, 92, 9, '#7a8098', 'center')
                text(rm.q, 340, 108, 11, '#c8d0e0', 'center')
            }
            // the detainee's answer — a warmer voice than the guard's ink,
            // held like every booth statement (QUOTE's window)
            if ((rm.phase === 'answer' || rm.phase === 'choice') && rm.answer) {
                text('THE SUBJECT', 340, 292, 9, '#7a8098', 'center')
                text(rm.answer, 340, 308, 12, '#e8dcc8', 'center')
            }
            // the disposition: the two verbs while the choice is up, the
            // record-line once the hand has chosen
            if (rm.phase === 'choice') {
                const btn = (b, label) => {
                    c.fillStyle = b.field; c.fillRect(b.x, b.y, b.w, b.h)
                    c.fillStyle = b.hi; c.fillRect(b.x, b.y, b.w, 3)
                    c.strokeStyle = b.edge; c.lineWidth = 2; c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2)
                    text(label, b.x + b.w / 2, b.y + b.h / 2 + 4, 12, b.ink, 'center')
                }
                btn(ROOM.release, 'RELEASE  [A]')
                btn(ROOM.imprison, 'IMPRISON  [D]')
            } else if (rm.phase === 'out') {
                text(rm.line, 340, 382, 12, '#c8d0e0', 'center')
            }
            // the door: the room rises over the frozen booth
            if (fade < 1) {
                c.fillStyle = `rgba(10,11,16,${(1 - fade).toFixed(3)})`
                c.fillRect(0, 0, CW, CHS)
            }
        }

        const paint = () => {
            // #11296 the week ends in a scene: over the frozen booth, the
            // apartment at week's end takes the canvas (pure over gs — the
            // same week always ends the same way).
            if (screenRef.current === 'over' && gs.end) { paintWeekEnd(ctx, gs); return }
            // #13278 the room takes the canvas while the door is open (the
            // booth underneath is frozen — the world never ticks here).
            if (room) { paintRoom(ctx, room); return }
            // #4289 booth structure: the wall and the room were ONE flat fill —
            // the "booth" read as a dark panel. The ruled wall now keeps its own
            // panel tone, the void goes a step darker (the room behind the glass),
            // and the jamb at the wall's edge gives the panel an edge — a dark
            // seam, a lit highlight and a soft falloff into the void. Pure paint:
            // geometry, texts and every probe stay untouched.
            ctx.fillStyle = '#181c28'
            ctx.fillRect(0, 0, CW, CHS)
            // #4755 THE DESK LAMP BREATHES — the booth kept its dead void to the
            // right of the jamb (never moves, never breathes). An amber pool
            // hangs over it, keyed to the clock: the breath quickens as the
            // shift runs down, so the lamp feels like it fights the last hour.
            // Pure paint, presentation only — clipped to the void right of the
            // jamb (x >= 264) and to the band above the strip (y < 348, where
            // the aside line lives), so it never washes the wall, the wants,
            // the corridor under the scale box, or any probe rectangle. It is
            // painted BEFORE every furniture piece, so cards and text stay
            // crisp on top of it. Everything is deterministic (gs-only, never
            // random, never wall-clock), so replay shots stay byte-identical.
            {
                const lamp = gameClock(gs)
                const drift = 0.016 + (1 - lamp.frac) * 0.028
                const breath = Math.sin(gs.clock * drift)
                const pool = 0.05 + 0.032 * (0.5 + 0.5 * breath)
                ctx.save()
                ctx.beginPath(); ctx.rect(264, 0, CW - 264, 348); ctx.clip()
                const poolGrad = ctx.createRadialGradient(450, 238, 16, 450, 238, 185)
                poolGrad.addColorStop(0, `rgba(240,214,120,${pool.toFixed(3)})`)
                poolGrad.addColorStop(0.55, `rgba(232,193,90,${(pool * 0.55).toFixed(3)})`)
                poolGrad.addColorStop(1, 'rgba(232,193,90,0)')
                ctx.fillStyle = poolGrad
                ctx.fillRect(264, 0, CW - 264, 348)
                ctx.restore()
            }
            // #5282 e″ GROUNDING PASS — the art critique's #1 gap: the
            // entrant's dark hat/hair/suit merged into the flat void (the
            // lamp pool at 450,238 never reached the head ~200px away), and
            // the right half of the frame was one dead fill. Two deterministic
            // washes, both painted BEFORE the wall panel, the jamb and every
            // prop, so nothing painted on top of them softens:
            //   · a cool working halo behind the entrant — value separation
            //     for the silhouette, the booth's own light spill. Kept off
            //     the caption plate's shadow strip (papersplay counts
            //     r<=0x12/g<=0x15/b<=0x1e at 360,182 — the halo's edge is
            //     112px short of that rect);
            //   · a cool draft spilling from the working side into the dead
            //     half — depth for the flat fill, falling to zero well
            //     before the rim: the caption's resting drop (papersplay
            //     counts dark px at 360,182, and only the un-pooled right
            //     sliver clears its 0x12/0x15/0x1e thresholds) stays under
            //     them at any alpha here.
            // Both stay far under every probe floor and ceiling: no channel
            // nears the red-dominant 140, the lit probe only gains, and the
            // caption plate paints opaque over both washes. Static — no
            // clock key, replay frames stay byte-identical.
            {
                const halo = ctx.createRadialGradient(317, 78, 12, 317, 78, 96)
                halo.addColorStop(0, 'rgba(122,136,172,0.30)')
                halo.addColorStop(0.6, 'rgba(122,136,172,0.13)')
                halo.addColorStop(1, 'rgba(122,136,172,0)')
                ctx.fillStyle = halo
                ctx.fillRect(221, 0, 196, 180)
                const draft = ctx.createLinearGradient(440, 0, CW, 0)
                draft.addColorStop(0, 'rgba(118,132,168,0.16)')
                draft.addColorStop(1, 'rgba(118,132,168,0)')
                ctx.fillStyle = draft
                ctx.fillRect(440, 0, CW - 440, CHS)
            }
            // #10099 VOID MATERIAL — art pass fix #1: the room right of the
            // jamb was one dead fill with two washes under perception — back
            // wall, floor and counter front shared a single near-black value,
            // so the booth had no depth at a glance (the contact sheet's
            // modeled walls carry torch pools and material; this half carried
            // neither). Paint-only and deterministic: three panel seams with
            // a lit top edge, sparse fixed-table concrete motes (the #7750
            // discipline), and a floor band with its own value + lit junction.
            // Painted BEFORE every prop, so cards, the bubble, the entrant and
            // the furniture stay crisp on top. Cool inks only — never
            // red-dominant (the papersplay red counter) — and every stroke
            // skips the caption-plate guard (340-380 x 160-200) whose shadow
            // strip the dark-pixel gate counts at (360,182); the floor band
            // starts below it. Static: no clock key, replay frames stay
            // byte-identical.
            {
                const guard = (x, y) => x >= 340 && x <= 380 && y >= 160 && y <= 200
                ctx.save()
                ctx.beginPath(); ctx.rect(264, 0, CW - 264, CHS - STRIP_H); ctx.clip()
                // panel seams: dark groove + 1px lit top edge; the middle seam
                // splits around the caption guard
                const seam = (y, x0, x1) => {
                    ctx.fillStyle = 'rgba(0,0,0,0.28)'
                    ctx.fillRect(x0, y, x1 - x0, 1)
                    ctx.fillStyle = 'rgba(122,136,172,0.10)'
                    ctx.fillRect(x0, y + 1, x1 - x0, 1)
                }
                seam(96, 264, CW)
                seam(176, 264, 340); seam(176, 380, CW)
                seam(256, 264, CW)
                // concrete motes: sparse dark + rarer light, guard skipped
                ctx.fillStyle = 'rgba(0,0,0,0.22)'
                for (let i = 0; i < VOID_GRAIN.length; i += 3) if ((VOID_GRAIN[i + 2] & 7) && !guard(264 + VOID_GRAIN[i], VOID_GRAIN[i + 1])) ctx.fillRect(264 + VOID_GRAIN[i], VOID_GRAIN[i + 1], 1, 1)
                ctx.fillStyle = 'rgba(154,168,200,0.10)'
                for (let i = 0; i < VOID_GRAIN.length; i += 3) if (!(VOID_GRAIN[i + 2] & 7) && !guard(264 + VOID_GRAIN[i], VOID_GRAIN[i + 1])) ctx.fillRect(264 + VOID_GRAIN[i], VOID_GRAIN[i + 1], 1, 1)
                // floor band: its own value + lit junction so the room has ground
                ctx.fillStyle = 'rgba(0,0,0,0.26)'
                ctx.fillRect(264, 352, CW - 264, CHS - STRIP_H - 352)
                ctx.fillStyle = 'rgba(122,136,172,0.22)'
                ctx.fillRect(264, 351, CW - 264, 1)
                ctx.restore()
            }
            ctx.fillStyle = COL.wall
            ctx.fillRect(0, 0, 250, CHS)
            // the wallpaper: a rare sway. Every 150 ticks the loose paper flexes
            // for a short window — a 1px tremble per rule line (per-line phase),
            // eased in and out. It never touches text (the lines sit UNDER the
            // printed wall, which paints after them) and never moves a probe.
            const swayPhase = gs.clock % 150
            if (swayPhase < 22) {
                const t = swayPhase / 22
                const env = Math.sin(t * Math.PI)
                ctx.strokeStyle = 'rgba(66,78,118,0.75)'
                for (let y = 14; y < CHS; y += 14) {
                    const dy = Math.round(Math.sin(y * 0.31 + t * 21) * 1.4 * env)
                    ctx.beginPath(); ctx.moveTo(0, y + dy); ctx.lineTo(250, y + dy); ctx.stroke()
                }
            } else {
                ctx.strokeStyle = COL.wallLine
                for (let y = 14; y < CHS; y += 14) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(250, y); ctx.stroke() }
            }
            // #7750 WALL GRAIN — the wall was ruled lines on a flat navy
            // wash: the one booth surface with no texture while the wood rail,
            // the shirt cloth (#6024) and the passport paper (#4615) all
            // speckle. A seeded fixed table paints sparse dark motes with a
            // rare light one — painted UNDER the printed wall (date, rulebook,
            // sheet, scale), which lands on top opaquely, so every inked
            // field is untouched. Static: no clock key, no probe reads this
            // rect (papersplay grades right of the jamb; the wall color
            // appears in no gate), replay frames stay byte-identical.
            ctx.fillStyle = 'rgba(0,0,0,0.20)'
            for (let i = 0; i < WALL_GRAIN.length; i += 3) if (WALL_GRAIN[i + 2]) ctx.fillRect(WALL_GRAIN[i], WALL_GRAIN[i + 1], 1, 1)
            ctx.fillStyle = 'rgba(154,168,200,0.10)'
            for (let i = 0; i < WALL_GRAIN.length; i += 3) if (!WALL_GRAIN[i + 2]) ctx.fillRect(WALL_GRAIN[i], WALL_GRAIN[i + 1], 1, 1)
            ctx.fillStyle = '#0d111c'
            ctx.fillRect(250, 0, 2, CHS)
            ctx.fillStyle = '#35405e'
            ctx.fillRect(252, 0, 1, CHS)
            const jamb = ctx.createLinearGradient(253, 0, 264, 0)
            jamb.addColorStop(0, 'rgba(0,0,0,0.34)')
            jamb.addColorStop(1, 'rgba(0,0,0,0)')
            ctx.fillStyle = jamb
            ctx.fillRect(253, 0, 11, CHS)
            // #5335 e″ THE ROOM BEHIND THE GLASS GETS FURNITURE — the art
            // pass's #1 gap: right of the jamb the booth was one dead fill
            // under two washes while the wall side is ruled paper and the
            // counter side is riveted steel. The room now has structure in
            // the wall's own stroke language: plank seams down the back
            // wall, a trim rail with a wainscot shadow below it, a
            // baseboard into the strip, a valance with a WINDOW 2 plate, a
            // pigeonhole form rack in the left pocket, and a carbon-form
            // stack + waste basket in the band under the document. Every
            // tone sits at or below the void's own value (the caption's
            // resting drop at 360,182 only gains darkness), no channel
            // nears the red-dominant 140, and every rect papersplay grades
            // (document 352,36,308,238 · witness 430,284,152,14 · EVID
            // corridor 268,404,292,28 · bubble · queue · portrait column)
            // stays clear. Static paint — replay frames stay byte-identical.
            {
                // plank seams: the wall's ruled line turned vertical
                ctx.strokeStyle = 'rgba(0,0,0,0.22)'
                ctx.lineWidth = 1
                for (let x = 286; x < CW; x += 34) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, 392); ctx.stroke() }
                // trim rail + wainscot shadow: the back wall gets a waist
                ctx.fillStyle = 'rgba(0,0,0,0.14)'
                ctx.fillRect(252, 250, CW - 252, 142)
                // #7747 the trim rail was at or below the void's own value and
                // vanished at a glance — the room's waist line now catches a
                // stop of light, the wall's lit-edge language turned horizontal.
                ctx.fillStyle = '#1d2331'
                ctx.fillRect(252, 244, CW - 252, 6)
                ctx.strokeStyle = 'rgba(122,136,172,0.45)'
                ctx.beginPath(); ctx.moveTo(252, 244.5); ctx.lineTo(CW, 244.5); ctx.stroke()
                ctx.strokeStyle = 'rgba(0,0,0,0.30)'
                ctx.beginPath(); ctx.moveTo(252, 250.5); ctx.lineTo(CW, 250.5); ctx.stroke()
                // baseboard into the strip
                ctx.fillStyle = '#10141f'
                ctx.fillRect(252, 392, CW - 252, 8)
                ctx.strokeStyle = 'rgba(122,136,172,0.14)'
                ctx.beginPath(); ctx.moveTo(252, 392.5); ctx.lineTo(CW, 392.5); ctx.stroke()
                // valance: a beam for the room to hang from
                ctx.fillStyle = '#141824'
                ctx.fillRect(252, 0, CW - 252, 10)
                ctx.strokeStyle = 'rgba(0,0,0,0.35)'
                ctx.beginPath(); ctx.moveTo(252, 10.5); ctx.lineTo(CW, 10.5); ctx.stroke()
                // WINDOW 2 plate: the booth's own printed-card language
                box(380, 8, 96, 24, '#232c40', '#000')
                text('WINDOW 2', 428, 25, 11, COL.gold, 'center')
                // form rack: the booth files its own paper — pigeonholes
                ctx.fillStyle = 'rgba(0,0,0,0.30)'
                ctx.fillRect(260, 294, 84, 4)
                box(256, 218, 92, 74, '#1d2331', '#000')
                // #10931 art pass — the rack gets the trim rail's lit-edge
                // language: a hood of light on its top so the pigeonholes read
                // as a lit fixture at a glance, not a black grid. Forms one
                // step brighter (the wall's own paper family, +1 tone) so the
                // filed papers catch the hood. Prop paint only: the rack rect
                // (256,218,92,74) is in no papersplay-graded rect and clear of
                // the caption drop band (360,182) — the gates never see it.
                // #12019 art pass — the column's four filed forms were the
                // frame's only flat fills: tan rectangles with no lit edge, no
                // shadow side, no rim, and the fixture wore no name — at play
                // size a missing texture, not booth equipment. Each form now
                // carries the house 1px-light discipline (lit top edge,
                // shadowed underside, dark rim, contact shadow into its hole)
                // and the column wears its name in a stencil band flush with
                // its top, in the booth's printed-card voice (the WINDOW 2
                // plate's own family, at the WINDOW 2 plate's 11px so the name
                // reads at a glance instead of smearing). Paint stays inside
                // the rack rect (256,218,92,74): band rows 218-232, dividers
                // and forms below it — no papersplay-graded rect, the bubble
                // field (258,302) or the caption drop band (360,182) is
                // touched. Static: no clock key, replay frames stay
                // byte-identical.
                box(256, 218, 92, 15, '#232c40', '#000')
                text('FORMS', 302, 229, 11, COL.gold, 'center')
                ctx.strokeStyle = 'rgba(122,136,172,0.34)'
                ctx.beginPath(); ctx.moveTo(256, 218.5); ctx.lineTo(348, 218.5); ctx.stroke()
                ctx.strokeStyle = 'rgba(0,0,0,0.40)'
                for (let c = 1; c < 3; c++) { const x = 256 + c * (92 / 3); ctx.beginPath(); ctx.moveTo(x, 233); ctx.lineTo(x, 291); ctx.stroke() }
                ctx.beginPath(); ctx.moveTo(257, 255.5); ctx.lineTo(347, 255.5); ctx.stroke()
                const form = (x, y, w, h, base, lit, shade) => {
                    ctx.fillStyle = base
                    ctx.fillRect(x, y, w, h)
                    ctx.fillStyle = lit
                    ctx.fillRect(x, y, w, 1)
                    ctx.fillStyle = shade
                    ctx.fillRect(x, y + h - 1, w, 1)
                    ctx.strokeStyle = 'rgba(0,0,0,0.45)'
                    ctx.lineWidth = 1
                    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
                    ctx.fillStyle = 'rgba(0,0,0,0.25)'
                    ctx.fillRect(x + 1, y + h, w - 2, 1)
                }
                form(262, 234, 22, 12, '#a79f7c', '#cdc5a0', '#7c7458')
                form(296, 262, 22, 12, '#a79f7c', '#cdc5a0', '#7c7458')
                form(322, 234, 20, 10, '#8a8163', '#aea587', '#645c44')
                form(262, 264, 18, 10, '#8a8163', '#aea587', '#645c44')
                // #12404 gap #2 — the floor pocket between the form rack and
                // the carbon stack was the room's last dead band: wainscot
                // fill with nothing standing in it, while the counter, the
                // rack, the stack and the basket all carry modeled weight. A
                // low bench now grounds the pocket in the room's own stroke
                // language — a seat plank wearing the trim rail's lit-edge
                // line (#7747), a plank seam, two legs into a contact shadow
                // on the baseboard. Painted before the carbon stack and the
                // basket (it overlaps neither), and clear of every graded
                // rect: the bubble field ends y=336, the slip probe rect
                // starts x=452, the witness ends y=298, EVID starts y=404,
                // the document rect ends y=274. Static paint — replay frames
                // stay byte-identical.
                {
                    // contact shadow into the baseboard
                    ctx.fillStyle = 'rgba(0,0,0,0.28)'
                    ctx.fillRect(350, 386, 100, 6)
                    // legs: darkest wood, one lit edge each
                    ctx.fillStyle = '#10141f'
                    ctx.fillRect(356, 364, 8, 26)
                    ctx.fillRect(436, 364, 8, 26)
                    ctx.fillStyle = 'rgba(122,136,172,0.14)'
                    ctx.fillRect(356, 364, 1, 26)
                    ctx.fillRect(436, 364, 1, 26)
                    // stretcher between the legs
                    ctx.fillStyle = '#141824'
                    ctx.fillRect(364, 378, 72, 4)
                    // seat: the trim rail's lit-edge language, horizontal
                    ctx.fillStyle = '#1d2331'
                    ctx.fillRect(352, 352, 96, 12)
                    ctx.strokeStyle = 'rgba(122,136,172,0.45)'
                    ctx.beginPath(); ctx.moveTo(352, 352.5); ctx.lineTo(448, 352.5); ctx.stroke()
                    ctx.strokeStyle = 'rgba(0,0,0,0.30)'
                    ctx.beginPath(); ctx.moveTo(352, 364.5); ctx.lineTo(448, 364.5); ctx.stroke()
                    // plank seam down the seat face
                    ctx.strokeStyle = 'rgba(0,0,0,0.22)'
                    ctx.beginPath(); ctx.moveTo(353, 358.5); ctx.lineTo(447, 358.5); ctx.stroke()
                    // dark rim
                    ctx.strokeStyle = 'rgba(0,0,0,0.40)'
                    ctx.strokeRect(352.5, 352.5, 95, 11)
                }
                // carbon stack: yesterday's forms, squared off
                ctx.fillStyle = 'rgba(0,0,0,0.30)'
                ctx.fillRect(474, 394, 88, 4)
                ctx.fillStyle = '#262c3a'
                ctx.fillRect(470, 356, 92, 38)
                ctx.strokeStyle = 'rgba(0,0,0,0.35)'
                for (let i = 0; i < 4; i++) { const y = 364 + i * 8; ctx.beginPath(); ctx.moveTo(471, y + 0.5); ctx.lineTo(561, y + 0.5); ctx.stroke() }
                ctx.fillStyle = '#8f8a70'
                ctx.fillRect(472, 352, 88, 4)
                ctx.fillStyle = '#6f6a52'
                ctx.fillRect(476, 348, 80, 4)
                // waste basket: the booth's own paper, crumpled
                ctx.fillStyle = 'rgba(0,0,0,0.30)'
                ctx.fillRect(584, 394, 56, 4)
                ctx.fillStyle = '#232937'
                ctx.beginPath()
                ctx.moveTo(580, 340); ctx.lineTo(640, 340); ctx.lineTo(632, 394); ctx.lineTo(588, 394)
                ctx.closePath(); ctx.fill()
                ctx.strokeStyle = 'rgba(0,0,0,0.30)'
                for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(580 + i * 15, 341); ctx.lineTo(588 + i * 11, 393); ctx.stroke() }
                ctx.strokeStyle = 'rgba(122,136,172,0.22)'
                ctx.beginPath(); ctx.moveTo(580, 340.5); ctx.lineTo(640, 340.5); ctx.stroke()
                ctx.fillStyle = '#8f8a70'
                ctx.beginPath(); ctx.arc(596, 336, 5, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(622, 335, 4, 0, Math.PI * 2); ctx.fill()
                ctx.beginPath(); ctx.arc(650, 389, 4, 0, Math.PI * 2); ctx.fill()
            }
            // #6220 e″ COUNTER PASS — the art critique's #1 gap: the passport,
            // the DETAIN plate and the scale all floated in a dead void; the
            // booth had no work surface, the original's signature. A steel
            // counter now crosses the room at the document's foot: lit lip,
            // seamed front with rivets, a cast shadow into the wainscot, and
            // the left return that ends it beside the form rack. The lip
            // highlight breathes on the same clock-keyed breath as the lamp
            // pool, so the desk feels lit by it. Painted after the wall
            // furniture and before the portrait/documents: every graded band
            // (card ink 360,64,292,112 · resting drop 360,182,292,5 · beige
            // header · witness 430,284 · EVID 268,404) stays clear — the
            // counter lives at y196-260, between the drop band and the
            // witness. Geometry is static; only the lip alpha moves.
            {
                const lamp = gameClock(gs)
                const drift = 0.016 + (1 - lamp.frac) * 0.028
                const breath = 0.5 + 0.5 * Math.sin(gs.clock * drift)
                ctx.fillStyle = 'rgba(0,0,0,0.25)'
                ctx.fillRect(352, 252, CW - 352, 8)
                // #7747 the counter was the room's brightest horizontal in
                // name only — #171b28/#1e2434 sat at or below the void and
                // the work surface read as more dead black. One stop of light
                // on front and top, the lip highlight raised to own the room's
                // value ladder, rivets up to the wall's lit-edge strength.
                // Same breath key, same static geometry — every graded band
                // (360,64 / 360,182 / 430,284 / 268,404) stays untouched.
                ctx.fillStyle = '#232a3c'
                ctx.fillRect(352, 206, CW - 352, 46)
                ctx.fillStyle = '#2a3348'
                ctx.fillRect(352, 196, CW - 352, 10)
                ctx.fillStyle = `rgba(90,106,148,${(0.72 + 0.2 * breath).toFixed(3)})`
                ctx.fillRect(352, 196, CW - 352, 2)
                ctx.fillStyle = 'rgba(122,136,172,0.26)'
                ctx.fillRect(352, 198, CW - 352, 1)
                ctx.strokeStyle = 'rgba(0,0,0,0.30)'
                ctx.lineWidth = 1
                for (let x = 386; x < CW; x += 68) { ctx.beginPath(); ctx.moveTo(x + 0.5, 207); ctx.lineTo(x + 0.5, 251); ctx.stroke() }
                ctx.fillStyle = 'rgba(122,136,172,0.32)'
                for (let x = 386; x < CW; x += 68) { ctx.fillRect(x - 4, 212, 2, 2); ctx.fillRect(x - 4, 244, 2, 2) }
                // the return: the counter ends beside the form rack, edge lit
                ctx.fillStyle = '#10141f'
                ctx.fillRect(352, 196, 3, 64)
                ctx.fillStyle = 'rgba(122,136,172,0.20)'
                ctx.fillRect(355, 196, 1, 64)
                // front bottom shadow line into the wainscot
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.fillRect(352, 250, CW - 352, 2)
            }
            // #8818 ART PASS — the working half finally carries its light. The
            // lamp story (#4755) pooled at alphas a glance cannot see (0.05-0.08
            // amber), so the counter front, the wainscot, the carbon stack and
            // the basket sat a few values off black and the room read as a void
            // beside the ruled wall (the contact-sheet sameness shot: beside a
            // LIT room like smash-tv, half this frame was mud). The fix is one
            // warm pool on the working band itself — counter top and lip,
            // wainscot, baseboard, stack and basket lifted out of the mud — on
            // the same clock-keyed breath as the lamp and the counter lip, so
            // the breath finally shows. (A pendant source was tried and dropped:
            // every free corridor in the top band runs into a docked probe rect
            // — the WATCH chrome, the caption's exact-fill window 360,64,292,112
            // and the hair-shadow hex count at 280,31,74,26 — a wash up there
            // smears exact-hex pixels; the pool below y=190 touches none.)
            // Clipped BELOW the caption's resting drop (papersplay pins
            // 360,182,292,5 at >100 dark px) and ABOVE the strip (EVID
            // 268,404,292,28 counts its own red ink), so every graded band keeps
            // its law by construction: the drop strip never sees a photon, and
            // the amber stops far under the red-dominant thresholds (240 vs
            // 214+50) that the doc rect, the stamp window, the witness line and
            // the EVID corridor grade. Painted after the counter and before the
            // portrait/documents, so the enamel DETAIN plate (drawn later, exact
            // 0x8f1712) rides on top untouched. Static geometry, only the pool
            // alpha breathes: replay frames stay byte-identical.
            {
                const lamp = gameClock(gs)
                const drift = 0.016 + (1 - lamp.frac) * 0.028
                const breath = 0.5 + 0.5 * Math.sin(gs.clock * drift)
                // the pool on the working band
                ctx.save()
                ctx.beginPath(); ctx.rect(264, 190, CW - 264, 210); ctx.clip()
                const work = ctx.createRadialGradient(505, 252, 18, 505, 252, 185)
                const peak = 0.13 + 0.06 * breath
                work.addColorStop(0, `rgba(240,214,120,${peak.toFixed(3)})`)
                work.addColorStop(0.55, `rgba(232,193,90,${(peak * 0.5).toFixed(3)})`)
                work.addColorStop(1, 'rgba(232,193,90,0)')
                ctx.fillStyle = work
                ctx.fillRect(264, 190, CW - 264, 210)
                ctx.restore()
            }
            const { day, view, applicant } = current(gs) // #11375 the applicant carries the offer — the bribe lives on the queue entry, never on the view
            // the wall: date, rulebook, entry list, wanted sheet, scale
            // #1891 the header prints the month NAME (the original's wall):
            text(`DAY ${day.n}   ${dshow(day.date)}`, 12, 24, 15, COL.gold)
            let yy = WALL.top
            // #12404 THE RULEBOOK RIDES ITS OWN SHEET — every other document in
            // the booth is printed paper (the wanted sheet's kraft plate #4756,
            // the speech bubble, the slip); the day's laws alone were light ink
            // floating on the wallpaper, so the wall's most important text read
            // as UI chrome. Now the rules print on a cool manifest sheet pinned
            // above the wanted notice: same shadow/edge/pin discipline as the
            // plate, but a steel pin (the WANTED sheet owns the red enamel) and
            // dark ink on paper instead of light ink on coal. Paint-only: no row
            // moves (wallRows still starts at WALL.top + labelLine and the fit
            // law is untouched), the sim never reads it, fully deterministic.
            // Clearances: the sheet top (30) clears the DAY header's descenders
            // (~28) by 2px; the label rides at baseline 40 so its caps clear the
            // sheet edge by 2px; the sheet bottom (listsY - 11) clears the ENTRY
            // LIST caps (listsY - 8) by 3px, and the 2px wall seam between it and
            // the wanted plate's top (listsY - 9) reads as two sheets pinned at
            // different heights, not one torn sheet.
            const rows = wallRows(day, day.rules.map((r) => RULES[r].text))
            {
                const sy = 30, sw = 238, sh = rows.listsY - 11 - sy
                ctx.fillStyle = 'rgba(0,0,0,0.30)'
                ctx.fillRect(7, sy + 2, sw, sh)
                ctx.fillStyle = '#b6bed2'
                ctx.fillRect(6, sy, sw, sh)
                ctx.strokeStyle = '#5a6484'
                ctx.lineWidth = 1
                ctx.strokeRect(6.5, sy + 0.5, sw - 1, sh - 1)
                ctx.fillStyle = '#7c86a4'
                ctx.fillRect(12, sy + 15, sw - 12, 1)
                const px = 6 + sw / 2, py = sy + 5
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.beginPath(); ctx.arc(px + 1, py + 1, 3, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#2e3448'
                ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#8b96b4'
                ctx.beginPath(); ctx.arc(px - 0.5, py - 0.5, 2.4, 0, Math.PI * 2); ctx.fill()
                ctx.fillStyle = '#c6cde0'
                ctx.fillRect(px - 2, py - 2, 1, 1)
                ctx.fillStyle = '#1a1e2e'
                ctx.fillRect(px + 1, py + 1, 1, 1)
            }
            text('RULEBOOK TODAY:', WALL.x, 40, WALL.size, '#1e2440'); yy += WALL.labelLine
            for (const r of day.rules) {
                const t = RULES[r].text
                const words = t.split(' ')
                let line = ''
                for (const w of words) {
                    if ((line + w).length > WALL.ruleWrap) { text(line, WALL.x + 2, yy, WALL.ruleSize, '#252c4a'); yy += WALL.ruleLine; line = '' }
                    line += w + ' '
                }
                text(line, WALL.x + 2, yy, WALL.ruleSize, '#252c4a'); yy += WALL.ruleLine
                yy += WALL.ruleGap
            }
            // #4756 THE NOTICE PINNED UP — the wanted sheet rides a kraft
            // plate with a drop shadow, a printed header rule and two red
            // enamel pins; everything below (label, rows, mug) prints ON it,
            // so the column reads as a notice tacked to the wall at a glance,
            // not as UI boxes on the wallpaper. View-side paint only: no
            // layout row moves and the sim never sees it.
            {
                const n = noticeRect(day, day.rules.map((r) => RULES[r].text))
                ctx.fillStyle = 'rgba(0,0,0,0.30)'
                ctx.fillRect(n.x + 1, n.y + 2, n.w, n.h)
                ctx.fillStyle = NOTICE.field
                ctx.fillRect(n.x, n.y, n.w, n.h)
                ctx.strokeStyle = NOTICE.edge
                ctx.lineWidth = 1
                ctx.strokeRect(n.x + 0.5, n.y + 0.5, n.w - 1, n.h - 1)
                ctx.fillStyle = NOTICE.rule
                ctx.fillRect(n.x + 6, rows.listsY + 4, n.w - 12, 1)
                for (const px of [n.x + 7, n.x + n.w - 7]) {
                    const py = n.y + 6
                    ctx.fillStyle = 'rgba(0,0,0,0.35)'
                    ctx.beginPath(); ctx.arc(px + 1, py + 1, 3, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = NOTICE.pinLo
                    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = NOTICE.pin
                    ctx.beginPath(); ctx.arc(px - 0.5, py - 0.5, 2.4, 0, Math.PI * 2); ctx.fill()
                    ctx.fillStyle = NOTICE.pinHi
                    ctx.fillRect(px - 2, py - 2, 1, 1)
                    ctx.fillStyle = '#3a3f52'
                    ctx.fillRect(px + 1, py + 1, 1, 1)
                }
            }
            text('ENTRY LIST:', WALL.x, rows.listsY, WALL.size, COL.text)
            // the header rides centered on the plate, clear of both pins
            text('WANTED:', NOTICE.x + NOTICE.w / 2, rows.listsY, WALL.size, NOTICE.ink, 'center')
            let ey = rows.entries
            for (const c of day.allowed) { text(`  ${c}`, WALL.x, ey, WALL.listSize, '#7ddc5d'); ey += WALL.listLine }
            // every name on the sheet must FIT on the wall — paperscheck
            // pins day.wanted.length <= 5 (the original bulletin's five) and
            // sweeps the fit, so no booth must ever hide one. #1908 made the
            // rows brighter (wallRed); #1943 made them BIGGER: ruleGap relief
            // pays for 10px rows on 11px pitch, worst day y=352 vs the scale
            // box at 358 — six px of slack — so the sheet reads by size AND
            // contrast at arm's length on a phone.
            // #1988 THE BULLETIN PRINTS A FACE + ANNOUNCES THE TURN: the arc
            // entry carries its authored face, painted as a small paper mugshot
            // under the name (same drawFace, third surface); and while that
            // face is AT the window, an ARC_HL underline + mug frame light the
            // row — the wall noticing the neighbor. View-side only: keyed off
            // the live applicant, never gs, so stateHash is byte-identical.
            for (const row of bulletinRows(day, day.rules.map((r) => RULES[r].text), !!(view.person && view.person.arc))) {
                const label = `${row.w.name} #${row.w.id}`
                text(label, WALL.x + 114, row.y, WALL.wantedSize, NOTICE.ink)
                if (row.hl) {
                    ctx.fillStyle = ARC_HL
                    ctx.fillRect(WALL.x + 114, row.y + 3, label.length * WALL.wantedSize * CHAR, 2)
                }
                if (row.mug) {
                    box(row.mug.x, row.mug.y, row.mug.w, row.mug.h, COL.paper, COL.paperLine)
                    ctx.save()
                    ctx.beginPath(); ctx.rect(row.mug.x, row.mug.y, row.mug.w, row.mug.h); ctx.clip()
                    // #7750 the print lands on whole pixels: the face anchor
                    // snaps with the grid inside drawFace, so the mug frame's
                    // own half-pixel centering rounds here instead of
                    // dragging the whole print back onto fractional coords.
                    drawFace(ctx, row.w.face, Math.round(row.mug.x + row.mug.w / 2 - 55 * ARC_MUG.s), row.mug.y + ARC_MUG.oy, ARC_MUG.s)
                    ctx.restore()
                    if (row.hl) {
                        ctx.strokeStyle = ARC_HL; ctx.lineWidth = 2
                        ctx.strokeRect(row.mug.x - 1, row.mug.y - 1, row.mug.w + 2, row.mug.h + 2)
                    }
                }
            }
            box(SCALE.x, SCALE.y, SCALE.w, SCALE.h, '#0f1420', '#4a5578')
            text('SCALE', SCALE.x + 48, SCALE.y + 12, 9, COL.text, 'center')
            // #11217 THE DIAL HOLDS ITS READ — the scale weighs the head whose
            // papers are on the desk (see dialHoldScale): mid-read, the booth's
            // truth instrument and the passport in your hands are the same person.
            text(`${dialHoldScale() ? stamp.scale : view.scale}KG`, SCALE.x + 48, SCALE.y + 26, 12, COL.gold, 'center')
            // #1968 RENT AHEAD — on a rent night the booth prints tonight's
            // bill on the wall while you can still earn it away, in the
            // corridor under the SCALE box (paperscheck pins the corridor and
            // the width). No more dying to a bill the booth never mentioned.
            const rd = rentDue(day.n)
            if (rd) text(`RENT DUE TONIGHT -${rd}CR`, RENT.x, RENT.y, RENT.size, gs.credits < rd ? COL.red : COL.gold)
            // #1960 THE SHIFT CLOCK — the original's wall clock: the hands
            // sweep the printed shift 08:00→18:00 over the day's budget, the
            // last printed hour turns red and the ticks come through the glass.
            const gc = gameClock(gs)
            ctx.fillStyle = '#0f1420'
            ctx.beginPath(); ctx.arc(CLOCK.x, CLOCK.y, CLOCK.r, 0, Math.PI * 2); ctx.fill()
            ctx.strokeStyle = gc.red ? COL.red : '#4a5578'
            ctx.lineWidth = 1
            ctx.beginPath(); ctx.arc(CLOCK.x, CLOCK.y, CLOCK.r + 0.5, 0, Math.PI * 2); ctx.stroke()
            for (let i = 0; i < 4; i++) {
                const a = i * Math.PI / 2 - Math.PI / 2
                ctx.fillStyle = gc.red ? '#ff8080' : '#6d7a9c'
                ctx.fillRect(CLOCK.x + Math.cos(a) * (CLOCK.r - 3) - 1, CLOCK.y + Math.sin(a) * (CLOCK.r - 3) - 1, 2, 2)
            }
            const hand = (ang, len, w, col) => {
                ctx.strokeStyle = col; ctx.lineWidth = w
                ctx.beginPath(); ctx.moveTo(CLOCK.x, CLOCK.y)
                ctx.lineTo(CLOCK.x + Math.cos(ang) * len, CLOCK.y + Math.sin(ang) * len); ctx.stroke()
            }
            const hcol = gc.red ? COL.red : COL.gold
            hand((((gc.hh % 12) + gc.mm / 60) / 12) * Math.PI * 2 - Math.PI / 2, CLOCK.r - 8, 2, hcol)
            hand((gc.mm / 60) * Math.PI * 2 - Math.PI / 2, CLOCK.r - 4, 1, hcol)
            text(`${gc.hh}:${String(gc.mm).padStart(2, '0')}`, CLOCK.x, CLOCK.y + CLOCK.r + 6, 7, gc.red ? '#ff8080' : COL.text, 'center')
            // strikes: three slots, filled red
            for (let i = 0; i < CFG.STRIKE_MAX; i++) {
                box(12 + i * 26, CHS - 34, 20, 20, i < gs.strikes ? '#7a1f1f' : '#10141f', '#555f7d')
                if (i < gs.strikes) text('X', 22 + i * 26, CHS - 19, 13, '#ff8080', 'center')
            }
            text(`SCORE ${gs.score}`, 100, CHS - 19, 12, COL.gold)
            // #1966 the purse: credits ride beside the score — rent is due
            // whether the player remembers the bills or not
            text(`CR ${gs.credits}`, 170, CHS - 19, 12, gs.credits <= 0 ? COL.red : COL.gold)
            // #1968 THE WAGE FLICKER — the original ticks the readout with
            // every processed head; here +5 rises off the CR line whenever a
            // correct stamp earns it. Decor inside the strip band (PAYFX zone).
            if (payFx > 0) {
                const a = Math.min(1, payFx / 24)
                ctx.fillStyle = `rgba(125,220,93,${a.toFixed(3)})`
                ctx.font = `bold 12px monospace`
                ctx.textAlign = 'left'
                ctx.fillText(`+${CFG.PAY}`, PAYFX.x, PAYFX.base - (PAYFX.ticks - payFx) * (PAYFX.rise / PAYFX.ticks))
            }
            // #8818 ART PASS continuation — the window sill. The entrant's
            // hands land on "the frame's counter line" (PORTRAIT.bodyBottom)
            // but the frame never carried a counter, so the booth's focal
            // point read as a sprite cut at the chest with the hands resting
            // on nothing. One sill ledge now spans the jamb band at that line
            // — lit lip on the room's breath key, seamed front with rivets,
            // dark returns, a shadow line into the wall — so the applicant
            // stands behind a sill the way the original's applicant stands
            // behind a window, and the hands have something to rest on.
            // Painted before the portrait so the hands ride on top of the lip
            // (and above it during the settle drop). The band clears every
            // docked probe by construction: caption window x360+, resting drop
            // 360,182, brow/mouth ink y64-98, witness y284, EVID y404 — the
            // sill lives at y148-160 in the entrant lane, the one band no
            // probe grades, and its shadow stops above the ENTRANT caption's
            // glyph top (~161). Static geometry; only the lip alpha breathes,
            // so replay frames stay byte-identical.
            {
                const lamp = gameClock(gs)
                const drift = 0.016 + (1 - lamp.frac) * 0.028
                const breath = 0.5 + 0.5 * Math.sin(gs.clock * drift)
                // shadow line into the wall, stopping above the caption ink
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.fillRect(256, 158, 100, 2)
                // sill front, the counter's own value ladder
                ctx.fillStyle = '#232a3c'
                ctx.fillRect(256, 151, 100, 7)
                ctx.strokeStyle = 'rgba(0,0,0,0.30)'
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(289.5, 152); ctx.lineTo(289.5, 157); ctx.stroke()
                ctx.beginPath(); ctx.moveTo(322.5, 152); ctx.lineTo(322.5, 157); ctx.stroke()
                ctx.fillStyle = 'rgba(122,136,172,0.32)'
                ctx.fillRect(264, 154, 2, 2); ctx.fillRect(304, 154, 2, 2); ctx.fillRect(344, 154, 2, 2)
                // lit lip where the hands land — the same breath key as the lamp
                ctx.fillStyle = `rgba(90,106,148,${(0.72 + 0.2 * breath).toFixed(3)})`
                ctx.fillRect(256, 148, 100, 2)
                ctx.fillStyle = 'rgba(122,136,172,0.26)'
                ctx.fillRect(256, 150, 100, 1)
                // side returns: dark posts, edge lit on the inside
                ctx.fillStyle = '#10141f'
                ctx.fillRect(256, 148, 3, 12)
                ctx.fillRect(353, 148, 3, 12)
                ctx.fillStyle = 'rgba(122,136,172,0.20)'
                ctx.fillRect(259, 148, 1, 12)
                ctx.fillRect(352, 148, 1, 12)
                // the room's warm breath — one more surface for it to land on
                ctx.save()
                ctx.beginPath(); ctx.rect(256, 148, 100, 12); ctx.clip()
                const sill = ctx.createRadialGradient(306, 149, 4, 306, 149, 80)
                const peak = 0.10 + 0.05 * breath
                sill.addColorStop(0, `rgba(240,214,120,${peak.toFixed(3)})`)
                sill.addColorStop(1, 'rgba(232,193,90,0)')
                ctx.fillStyle = sill
                ctx.fillRect(256, 148, 100, 12)
                ctx.restore()
            }
            // the entrant (during a stamp, the papers shown are the ones
            // just judged — the stamp lands on its own document). #2021: the
            // judged document keeps the counter through the ink AND the pin —
            // the booth hands over only when the next papers land.
            const judged = (stamp && stamp.ticks > 0) || !!(insp && insp.ticks > 0)
            const shown = judged ? stamp.person : view.person
            // #1891 PAPER WEIGHT / #2020 BODIES ARRIVE: while a new applicant
            // settles (settle > 0) the whole stack rides dy — and since #2020
            // the entrant rides with it, so people step up to the glass the way
            // their papers land on the counter instead of teleporting. Decor
            // only — the sim and every replay pin never see it; the stamped
            // document stays put (dy only runs while the NEXT papers come in,
            // after the hold ticks out).
            const dy = settle > 0 ? SETTLE.dy(settle) : 0
            const nodDy = nodFx > 0 ? Math.round(3 * Math.sin(Math.PI * (1 - nodFx / 18))) : 0 // #11393 the nod after the deal: the head dips and rises once
            // #5358 THE ESCORT BEAT — a detain is the one verb the guards
            // answer in person: while the DETAINED mark holds, the taken head
            // slides out the window's left edge and fades, the mark staying on
            // the papers they left behind. ~20 ticks out of the 30-tick hold;
            // the slide never crosses the NOTICE bulletin (right edge x=246)
            // and the fade swallows the frame-bar graze before it can read.
            // Decor only — the sim never sees it, and no probe samples the
            // face mid-hold (papersplay reads the mark, not the mug).
            const detaining = !!(stamp && stamp.action === 'detain' && stamp.ticks > 0)
            const el = detaining ? 30 - stamp.ticks : 0
            const slide = detaining ? Math.min(1, el / 20) : 0
            const faceDx = -30 * (1 - (1 - slide) * (1 - slide))
            const faceA = detaining ? Math.max(0, 1 - Math.max(0, (el - 6) / 16)) : 1
            if (faceA < 1) {
                ctx.save()
                ctx.globalAlpha = faceA
                drawFace(ctx, shown ? shown.face : view.person.face, PORTRAIT.x + faceDx, PORTRAIT.y + dy + nodDy, 1)
                ctx.restore()
            } else {
                drawFace(ctx, shown ? shown.face : view.person.face, PORTRAIT.x + faceDx, PORTRAIT.y + dy + nodDy, 1)
            }
            // #11285 THE FRISK — the guards' hands at the glass: during the
            // beat a gloved hand sweeps the bust (shoulders to counter line,
            // three passes, two motion ghosts). Decor only — the sim owns the
            // witness, the paint only shows the hands working; the attract
            // script never searches, so replay frames stay byte-identical.
            if (search && search.ticks > 0) {
                const p = 1 - search.ticks / FRISK.ticks
                const tri = (x) => { const f = x % 2; return f < 1 ? f : 2 - f }
                const hand = (hp, alpha) => {
                    const hx = PORTRAIT.x + 40 + 13 * Math.sin(hp * 10)
                    const hy = PORTRAIT.y + dy + 46 + 60 * tri(hp * 3.5)
                    ctx.save()
                    ctx.globalAlpha = alpha
                    ctx.fillStyle = '#343a46'
                    ctx.fillRect(hx, hy, 17, 22)                 // the glove
                    ctx.fillStyle = '#596070'
                    ctx.fillRect(hx, hy, 17, 5)                  // the cuff
                    ctx.strokeStyle = '#20242e'
                    ctx.lineWidth = 1
                    ctx.strokeRect(hx + 0.5, hy + 0.5, 16, 21)
                    ctx.beginPath()
                    ctx.moveTo(hx + 4.5, hy + 8); ctx.lineTo(hx + 4.5, hy + 20)
                    ctx.moveTo(hx + 9.5, hy + 8); ctx.lineTo(hx + 9.5, hy + 20)
                    ctx.moveTo(hx + 13.5, hy + 8); ctx.lineTo(hx + 13.5, hy + 20)
                    ctx.stroke()                                  // the fingers
                    ctx.restore()
                }
                hand(Math.max(0, p - 0.12), 0.12)
                hand(Math.max(0, p - 0.06), 0.25)
                hand(p, 1)
            }
            // #11285 THE REVEAL — what the hands brought back, set down on the
            // counter in front of the head: the item glyph rides the pin's
            // life. Pure decor — the witness string is the booth's testimony.
            if (searchPin && searchPin.item) {
                const gx = PORTRAIT.x + 34, gy = PORTRAIT.y + dy + 130
                ctx.save()
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.fillRect(gx + 2, gy + 20, 36, 4)             // the shadow on the counter
                if (searchPin.item === 'GUN') {
                    ctx.fillStyle = '#23262e'
                    ctx.fillRect(gx, gy + 4, 30, 7)              // the barrel
                    ctx.fillRect(gx + 22, gy + 9, 9, 15)          // the grip
                    ctx.strokeStyle = '#4a505c'
                    ctx.lineWidth = 1
                    ctx.strokeRect(gx + 0.5, gy + 4.5, 29, 6)
                } else if (searchPin.item === 'DRUGS') {
                    ctx.fillStyle = '#8a7a5a'
                    ctx.fillRect(gx + 4, gy + 6, 26, 16)          // the wrapped packet
                    ctx.fillStyle = '#c2b48e'
                    ctx.fillRect(gx + 4, gy + 12, 26, 4)          // the band
                    ctx.strokeStyle = '#5a4e38'
                    ctx.lineWidth = 1
                    ctx.strokeRect(gx + 4.5, gy + 6.5, 25, 15)
                } else {
                    ctx.fillStyle = '#6a4a32'
                    ctx.fillRect(gx + 2, gy + 5, 30, 17)          // the crate
                    ctx.strokeStyle = '#3e2a1c'
                    ctx.lineWidth = 1
                    ctx.strokeRect(gx + 2.5, gy + 5.5, 29, 16)
                    ctx.beginPath()
                    ctx.moveTo(gx + 2, gy + 13); ctx.lineTo(gx + 32, gy + 13)
                    ctx.moveTo(gx + 17, gy + 5); ctx.lineTo(gx + 17, gy + 22)
                    ctx.stroke()                                  // the planks
                }
                ctx.restore()
            }
            // #9733 ENTRANT LEGIBILITY — the torso carries four passes of
            // structure (#2087, #6782, #6024, #7750) but every seam is
            // SHIRT_DARK on SHIRTS, a few hex values apart: at a glance the
            // chest reads as one dark mass under the lit face and the arms
            // merge into it. The booth figure is the only full-torso render
            // (photos crop at the bust, mugshots stay head-only) and the
            // byte-identity probes pin drawFace itself, so the lift is
            // paint-only here: the left arm's own SHIRT_LIGHT rim language
            // (#7750) flanks the collar across the chest top, a lit inner
            // edge separates each arm seam from the chest, and the hands gain
            // a cuff shadow plus a shadow where they rest on the bust's
            // bottom counter line. Rows 92+ only — the pinned 80-91 shoulder
            // gate (crowdPix `out.shoulders`) and every face/photo probe rect
            // stay byte-untouched. Pure function of f.shirtC/f.skin, no
            // clock: replay frames stay identical, and the detain slide/fade
            // carries the lift with the face (same translate, alpha product).
            {
                const ef = shown ? shown.face : view.person.face
                ctx.save()
                ctx.globalAlpha = ctx.globalAlpha * faceA
                ctx.translate(PORTRAIT.x + faceDx, PORTRAIT.y + dy)
                ctx.fillStyle = SHIRT_LIGHT[ef.shirtC]
                ctx.fillRect(24, 92, 18, 1); ctx.fillRect(69, 92, 17, 1)
                ctx.fillRect(24, 96, 1, 12); ctx.fillRect(85, 96, 1, 12)
                ctx.fillStyle = SKIN_SHADE[ef.skin]
                ctx.fillRect(2, 111, 22, 1); ctx.fillRect(87, 111, 22, 1)
                ctx.fillStyle = 'rgba(0,0,0,0.35)'
                ctx.fillRect(1, 120, 23, 2); ctx.fillRect(86, 120, 23, 2)
                ctx.restore()
            }
            text(`ENTRANT ${gs.idx + (judged ? 0 : 1)}/${gs.week.days[gs.day - 1].queue.length}`, PORTRAIT.x + PORTRAIT.headCx, 168, 10, COL.text, 'center')
            // #2020 THE LINE SHOWS ITSELF — the waiting strip under the label:
            // one dim paper-mug per KNOWN face not yet ruled, plus a gold "…"
            // when random heads wait behind. During a stamp hold the judged
            // entrant still counts as at the glass (the ENTRANT number stands
            // too). Crowded days open with two mugs — the crowd is visible
            // before anyone speaks. Decor for the shell; the sim never sees it.
            {
                const qDay = gs.week.days[gs.day - 1]
                const lineFrom = Math.max(0, gs.idx - (judged ? 1 : 0))
                const qRegs = qDay.queue.slice(lineFrom).filter((a) => a.person.regular).length
                const qFill = qDay.queue.length - lineFrom - qRegs
                if (qRegs > 0) {
                    text('THE LINE', QUEUE.cx, QUEUE.labelY, 7, '#6d7a9c', 'center')
                    const nGlyph = qRegs + (qFill > 0 ? 1 : 0)
                    const x0 = QUEUE.cx - ((nGlyph - 1) * QUEUE.pitch) / 2
                    for (let i = 0; i < qRegs; i++) {
                        const mx = x0 + i * QUEUE.pitch
                        ctx.fillStyle = QUEUE.mug
                        ctx.beginPath(); ctx.arc(mx, QUEUE.mugY + QUEUE.r, QUEUE.r, 0, Math.PI * 2); ctx.fill()
                        ctx.fillRect(mx - QUEUE.r - 2, QUEUE.mugY + QUEUE.r * 2 + 1, (QUEUE.r + 2) * 2, 5)
                    }
                    if (qFill > 0) text('…', x0 + (nGlyph - 1) * QUEUE.pitch, QUEUE.mugY + QUEUE.r * 2 + 6, 12, QUEUE.dots, 'center')
                }
            }
            if (shown && shown.passport) {
                // #2120 PAPERS IN HAND — cards draw at home + desk offset with
                // the settle dy riding along. The carried card rides last (on
                // top) tilted in the fingers with a lifted shadow. At rest at
                // home the only decoration that differs from the old flat
                // draw is the soft resting shadow under the bottom edge —
                // decor only, no clamp/geometry/probe change.
                const drawCard = (k) => {
                    const c = CARDS[k], o = desk[k]
                    const cx = c.x + o.x, cy = c.y + dy + o.y
                    const lifted = o.x !== 0 || o.y !== 0
                    const tiltNow = carried && carried.which === k ? carried.tilt : 0
                    // #4289 resting lift: a flat card on the counter still
                    // reads as a card if it sheds a soft shadow — the resting
                    // stack was levitating on the void. Decor only; the carried
                    // card keeps the lifted shadow above, shadow-off stays off.
                    if (!lifted && !tiltNow) {
                        ctx.fillStyle = 'rgba(0,0,0,0.34)'
                        ctx.fillRect(cx + 4, cy + c.h + 2, c.w - 8, 5)
                    }
                    ctx.save()
                    if (tiltNow) {
                        const mx = cx + c.w / 2, my = cy + c.h / 2
                        ctx.translate(mx, my); ctx.rotate(tiltNow); ctx.translate(-mx, -my)
                    }
                    if (lifted || tiltNow) {
                        ctx.shadowColor = 'rgba(0,0,0,0.45)'
                        ctx.shadowBlur = tiltNow ? 9 : 6
                        ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 4
                    }
                    if (k === 'pp') drawPassport(shown.passport, cx, cy, photoZoom)
                    else if (k === 'id') drawId(shown.idcard, cx, cy)
                    else drawPermit(shown.permit, cx, cy)
                    ctx.restore()
                }
                // the permit slip sits apart from the card stack (its own
                // pocket under the guard plate), so it draws first and the
                // pp/id z-order law stands untouched.
                if (shown.permit) drawCard('permit')
                if (topCard === 'pp') { if (shown.idcard) drawCard('id'); drawCard('pp') }
                else { drawCard('pp'); if (shown.idcard) drawCard('id') }
            } else {
                // #4754 THE CAPTION PLATE — the entrant's line was a bare
                // wireframe: a fill one hex-step off the void, no inner line,
                // no weight. The booth speaks in printed cards (the arc bubble
                // #1983, the papers #2120), so the caption gets the same
                // language: a lit panel tone (the #4289 booth structure), a
                // hard edge, the passport's inset rule, and the resting drop
                // under the bottom edge — the plate sits ON the desk instead of
                // floating in the room behind the glass. The quote rides a
                // brighter voice slate (the murmur/aside family, lifted).
                // Paint only: content, position, timing and every probe law
                // untouched.
                ctx.fillStyle = 'rgba(0,0,0,0.34)'
                ctx.fillRect(PAPERS.x + 4, 60 + dy + 122, PAPERS.w - 8, 5)
                box(PAPERS.x, 60 + dy, PAPERS.w, 120, '#232c40', '#000')
                // #5605 CAPTION — the plate read as a flat UI panel: one hex
                // step off the void, no pressed-card language, unlike the
                // passport and the wanted sheet. It now carries pressed-card
                // edge language — a short lit sheen off the top rim, a 2px
                // lamp-rim highlight, a desk shadow rising off the bottom
                // edge, and a dozen dim worn speckles along that foot —
                // seeded from the week's own identity. Decor only: deterministic,
                // never the quote, never geometry, never the centre (the
                // #4754 probe counts that hex).
                {
                    // Edge-band pressed language only: the top sheen runs a
                    // short run off the rim, the desk shadow rises off the
                    // bottom edge, and the lit top rim catches the lamp.
                    // The plate's centre stays one solid lit-panel hex —
                    // the #4754 probe counts it, and decor must not eat it.
                    const sheen = ctx.createLinearGradient(PAPERS.x, 60 + dy + 1, PAPERS.x, 60 + dy + 25)
                    sheen.addColorStop(0, 'rgba(168,184,214,0.30)')
                    sheen.addColorStop(0.55, 'rgba(168,184,214,0.10)')
                    sheen.addColorStop(1, 'rgba(168,184,214,0)')
                    ctx.fillStyle = sheen
                    ctx.fillRect(PAPERS.x + 1, 60 + dy + 1, PAPERS.w - 2, 24)
                    // the lit top rim: the lamp's dip light catching the plate
                    ctx.fillStyle = 'rgba(178,192,220,0.42)'
                    ctx.fillRect(PAPERS.x + 1, 60 + dy + 1, PAPERS.w - 2, 2)
                    // the desk shadow: darkness rising off the bottom edge
                    const shade = ctx.createLinearGradient(PAPERS.x, 60 + dy + 95, PAPERS.x, 60 + dy + 119)
                    shade.addColorStop(0, 'rgba(0,0,0,0)')
                    shade.addColorStop(1, 'rgba(0,0,0,0.34)')
                    ctx.fillStyle = shade
                    ctx.fillRect(PAPERS.x + 1, 60 + dy + 95, PAPERS.w - 2, 24)
                    // dim worn speckles along the foot, seeded from the week
                    const seedStr = `${day.n ?? 0}|${shown ? shown.pic ?? '' : ''}`
                    let h = 2166136261
                    for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619) }
                    const next = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296 }
                    for (let i = 0; i < 10; i++) {
                        const sx = PAPERS.x + 10 + Math.floor(next() * (PAPERS.w - 24))
                        const sy = 60 + dy + 100 + Math.floor(next() * 16)
                        const sz = 1 + Math.floor(next() * 3)
                        ctx.fillStyle = `rgba(150,168,205,${(0.07 + next() * 0.10).toFixed(3)})`
                        ctx.fillRect(sx, sy, sz, sz)
                    }
                }
                ctx.strokeStyle = 'rgba(120,134,170,0.28)'
                ctx.lineWidth = 1
                ctx.strokeRect(PAPERS.x + 3.5, 60 + dy + 2.5, PAPERS.w - 7, 115)
                // #7750 SPEAKER ANCHOR — the plate read as a desk placard: the
                // quote printed on a slab with no line back to the mouth that
                // speaks it, while the original anchors speech to the person at
                // the window. The card now grows a tail at mouth height — a
                // solid ink wedge in the plate's own line-work (the #000 rim),
                // jutting from its left rim into the void column and pointing at
                // the entrant's jaw at the glass, the way the arc bubble's tail
                // (#1983) points at its speaker. Ink, not panel material: the
                // void column behind the tail measures #232735, within a shade
                // of the #232c40 plate, so a material tail vanishes and only
                // line-work reads on both desktop and phone scales. Paint only:
                // the tail lives in the column between face and plate (never
                // over the face, which stays byte-identical, never over the
                // shoulder row, and never inside a probe field — the fill/drop
                // rects start at x=360, and the rim stays black-on-black so the
                // frame line never cracks).
                ctx.fillStyle = '#000'
                ctx.beginPath()
                ctx.moveTo(PAPERS.x, 78 + dy)
                ctx.lineTo(PAPERS.x, 98 + dy)
                ctx.lineTo(PAPERS.x - 6, 88 + dy)
                ctx.closePath()
                ctx.fill()
                text('"I HAVE NO PAPERS."', STAMP.x, 125 + dy, 14, '#cfd9f0', 'center')
            }
            // #1983 THE ARC — the neighborhood remembers. A returning entrant
            // speaks at the counter: a printed paper bubble under the face
            // column, tail up toward the glass. Atmosphere by doctrine —
            // decide never reads `say` (paperscheck pins the purity by
            // verdict-twinning every paper) — but the booth prints the line
            // exactly when it is present, and papersplay proves those pixels.
            if (shown && shown.say) {
                // #2003: the thread's three-line return grows the field downward
                // (8 + 13n keeps 1–2 lines pixel-identical to the old h=34; the
                // worst case 302+47=349 stays inside the strip/witness bound of
                // 394 — paperscheck pins the growth law).
                const bubH = Math.max(BUBBLE.h, 8 + 13 * shown.say.length)
                box(BUBBLE.x, BUBBLE.y, BUBBLE.w, bubH, COL.paper, COL.paperLine)
                ctx.fillStyle = COL.paper
                ctx.beginPath()
                ctx.moveTo(BUBBLE.x + 18, BUBBLE.y); ctx.lineTo(BUBBLE.x + 38, BUBBLE.y); ctx.lineTo(BUBBLE.x + 22, BUBBLE.y - 16)
                ctx.closePath(); ctx.fill()
                ctx.strokeStyle = COL.paperLine; ctx.lineWidth = 1
                ctx.beginPath(); ctx.moveTo(BUBBLE.x + 18, BUBBLE.y + 1); ctx.lineTo(BUBBLE.x + 22, BUBBLE.y - 16); ctx.lineTo(BUBBLE.x + 38, BUBBLE.y + 1); ctx.stroke()
                shown.say.forEach((ln, i) => text(ln, BUBBLE.x + 8, BUBBLE.y + 15 + i * 13, 10, COL.ink))
            }
            // #11375 FOR YOU — the offer rides the bubble field the way the
            // murmur does: a green banknote and a sum, NO paper box, NO tail
            // (the bubble stays the neighborhood's own — papersplay's
            // paper-quiet law extends to the bribe, and every pixel here is
            // GREEN FAMILY: #49b25a fails the ink test bb−rr = 17 < 30, so
            // the offer adds neither ink nor paper to the witness). The say
            // outranks it (the thread returns), the ask beat outranks both
            // (the question was asked LAST), a ruling takes the head away,
            // and the pocket closes it: once gs.tookBribe stamps this head
            // the offer is gone — the money is in, the hand is empty.
            const bribeShown = !!(shown && !judged && !shown.say && applicant && applicant.bribe &&
                !(gs.tookBribe && gs.tookBribe.idx === gs.idx) && !(askBeat && askBeat.idx === gs.idx) &&
                !(noteSlide && noteSlide.ticks > 0)) // #11393 the field speaks only once the note has rested
            if (bribeShown) {
                // #13311 the note RESTS ON THE COUNTER where the slide set it
                // down — same ink as the slide's final frame (green family,
                // inner frame, flat), at the head's left hand. The field keeps
                // the offer's VOICE (the bubble's own glyph + the sum): the
                // money is seen arriving and staying, and TAKE reaches for a
                // note on the counter, not a chip in the column.
                box(SLIDE.x1 - SLIDE.w / 2, SLIDE.y1 - SLIDE.h / 2, SLIDE.w, SLIDE.h, COL.green, '#2c6e3a')
                ctx.strokeStyle = '#2c6e3a'; ctx.lineWidth = 1
                ctx.strokeRect(SLIDE.x1 - SLIDE.w / 2 + 4.5, SLIDE.y1 - SLIDE.h / 2 + 3.5, SLIDE.w - 9, SLIDE.h - 7)
                box(BUBBLE.x + 4, BUBBLE.y + 7, 30, 18, COL.green, '#2c6e3a')
                ctx.strokeStyle = '#2c6e3a'; ctx.lineWidth = 1
                ctx.strokeRect(BUBBLE.x + 10.5, BUBBLE.y + 12.5, 17, 8) // the note's inner frame
                text('FOR YOU.', BUBBLE.x + 42, BUBBLE.y + 17, 10, '#8fe0a0')
                text(`${applicant.bribe} CR`, BUBBLE.x + 42, BUBBLE.y + 30, 11, COL.green)
            }
            // #11393 THE SLIDE — the note in motion: it leaves the entrant's
            // hand at the counter lip and slides across the counter to its rest
            // at the head's left hand (#13311) while the field stays silent, so
            // the offer is SEEN arriving before the sum is read. Green family
            // only (the bubble's own ink), no paper, no tail — the paper-quiet
            // law extends to the travel.
            if (noteSlide && noteSlide.ticks > 0) {
                const sp = 1 - noteSlide.ticks / SLIDE.ticks
                const se = 1 - (1 - sp) * (1 - sp) // ease-out: the hand sets the note down
                const nx = SLIDE.x0 + (SLIDE.x1 - SLIDE.x0) * se
                const ny = SLIDE.y0 + (SLIDE.y1 - SLIDE.y0) * se
                ctx.save()
                ctx.translate(Math.round(nx), Math.round(ny))
                ctx.rotate(-0.14 + 0.14 * se)
                box(-SLIDE.w / 2, -SLIDE.h / 2, SLIDE.w, SLIDE.h, COL.green, '#2c6e3a')
                ctx.strokeStyle = '#2c6e3a'; ctx.lineWidth = 1
                ctx.strokeRect(-SLIDE.w / 2 + 4.5, -SLIDE.h / 2 + 3.5, SLIDE.w - 9, SLIDE.h - 7)
                ctx.restore()
            }
            // #11393 THE POCKET — the booth's glove crosses from the slip side,
            // closes on the resting note (the note shrinks into the fist) and
            // withdraws; the entrant's nod rides the same window. The glove
            // wears the frisk's own ink (#11285): the booth's hands, on money.
            if (pocket && pocket.ticks > 0) {
                const pt = POCKET.ticks - pocket.ticks // 0..POCKET.ticks
                const grabAt = POCKET.reach
                const gripAt = POCKET.reach + POCKET.grab
                let gx = POCKET.hx, gy = POCKET.hy, alpha = 1, shrink = 1
                if (pt < grabAt) {
                    const t = pt / grabAt
                    gx = POCKET.hx + (SLIDE.x1 + 6 - POCKET.hx) * t
                    gy = POCKET.hy + (SLIDE.y1 - 6 - POCKET.hy) * t
                } else if (pt < gripAt) {
                    gx = SLIDE.x1 + 6; gy = SLIDE.y1 - 6
                    shrink = 1 - (pt - grabAt) / POCKET.grab
                } else {
                    const t = (pt - gripAt) / (POCKET.ticks - gripAt)
                    gx = SLIDE.x1 + 6 + (POCKET.hx - SLIDE.x1 - 6) * t
                    gy = SLIDE.y1 - 6 + (POCKET.hy - SLIDE.y1 + 6) * t
                    alpha = 1 - t
                }
                // the note rides the fist only until the grip closes — once
                // the glove withdraws the money is IN it, so the counter shows
                // bare counter, not a second full-size note (#11393 review)
                if (pt < gripAt && shrink > 0.05) {
                    const nw = Math.max(3, SLIDE.w * shrink), nh = Math.max(2, SLIDE.h * shrink)
                    ctx.save()
                    ctx.globalAlpha = alpha
                    box(SLIDE.x1 - nw / 2, SLIDE.y1 - nh / 2, nw, nh, COL.green, '#2c6e3a')
                    ctx.restore()
                }
                ctx.save()
                ctx.globalAlpha = alpha
                ctx.fillStyle = '#343a46'
                ctx.fillRect(gx, gy, 17, 22)
                ctx.fillStyle = '#596070'
                ctx.fillRect(gx, gy, 17, 5)
                ctx.strokeStyle = '#20242e'
                ctx.lineWidth = 1
                ctx.strokeRect(gx + 0.5, gy + 0.5, 16, 21)
                ctx.beginPath()
                ctx.moveTo(gx + 4.5, gy + 8); ctx.lineTo(gx + 4.5, gy + 20)
                ctx.moveTo(gx + 9.5, gy + 8); ctx.lineTo(gx + 9.5, gy + 20)
                ctx.moveTo(gx + 13.5, gy + 8); ctx.lineTo(gx + 13.5, gy + 20)
                ctx.stroke()
                ctx.restore()
            }
            // #2087 THE CROWD MURMURS — a one-off's half-heard line in dim
            // slate INSIDE the empty bubble field: no paper, no tail (the
            // bubble stays the neighborhood's own — papersplay keeps its
            // paper-quiet witnesses). Decor by doctrine: the generator
            // attaches it, decide never reads it (paperscheck strips it from
            // every paper), and papersplay proves both those pixels and the
            // quiet stranger's empty field. #11375 the offer outranks the
            // murmur — the money speaks, the neighborhood yields.
            if (shown && shown.mutter && !shown.say && !bribeShown && !(askBeat && askBeat.idx === gs.idx) &&
                !(noteSlide && noteSlide.ticks > 0)) { // #11393 the money in motion outranks the murmur
                text(shown.mutter, BUBBLE.x + 6, BUBBLE.y + 16, 9, '#b0b9d6')
            }
            // #11296 THE SECOND QUESTION — the answer rides the bubble field,
            // the most recent speech on the glass: the hesitation is a bare
            // "..." in dim slate (the lie's pause runs longer than the clean
            // answer's — the tell is the pause, never a mark on the words),
            // then the answer prints in the neighborhood's ink on the
            // regulars' own paper. It outranks the murmur and the say: the
            // question was asked LAST.
            if (askBeat && askBeat.idx === gs.idx) {
                if (askBeat.phase === 'think') {
                    text('...', BUBBLE.x + 6, BUBBLE.y + 16, 10, '#b0b9d6')
                } else {
                    const lines = wrapQuote(askAnswer(askBeat, shown ? shown.pic : 0), 30)
                    const bubH = Math.max(BUBBLE.h, 8 + 13 * lines.length)
                    box(BUBBLE.x, BUBBLE.y, BUBBLE.w, bubH, COL.paper, COL.paperLine)
                    ctx.fillStyle = COL.paper
                    ctx.beginPath()
                    ctx.moveTo(BUBBLE.x + 18, BUBBLE.y); ctx.lineTo(BUBBLE.x + 38, BUBBLE.y); ctx.lineTo(BUBBLE.x + 22, BUBBLE.y - 16)
                    ctx.closePath(); ctx.fill()
                    ctx.strokeStyle = COL.paperLine; ctx.lineWidth = 1
                    ctx.beginPath(); ctx.moveTo(BUBBLE.x + 18, BUBBLE.y + 1); ctx.lineTo(BUBBLE.x + 22, BUBBLE.y - 16); ctx.lineTo(BUBBLE.x + 38, BUBBLE.y + 1); ctx.stroke()
                    lines.forEach((ln, i) => text(ln, BUBBLE.x + 8, BUBBLE.y + 15 + i * 13, 10, COL.ink))
                }
            }
            // #2087 the same-frame witness: count the murmur field while THIS
            // face is on the glass (same hue/paper law as bubblePix), so every
            // walked-up face is recorded exactly once no matter how the harness
            // paces its own probes. Dev-only cost; the paint stays pixel-
            // identical either way (reads never write).
            if (import.meta.env.DEV && shown && shown.pic) {
                let ink = 0, paper = 0
                const md = ctx.getImageData(BUBBLE.x + 2, BUBBLE.y + 4, BUBBLE.w - 4, BUBBLE.h - 8).data
                for (let i = 0; i < md.length; i += 4) {
                    const rr = md[i], bb = md[i + 2]
                    if (bb - rr >= 30 && rr >= 120 && rr <= 200) ink++
                }
                const pd = ctx.getImageData(BUBBLE.x, BUBBLE.y, BUBBLE.w, BUBBLE.h).data
                for (let i = 0; i < pd.length; i += 4) if (((pd[i] << 16) | (pd[i + 1] << 8) | pd[i + 2]) === 0xd8d2b8) paper++
                const rec = murmurLog.get(shown.pic)
                if (rec) { if (ink > rec.ink) rec.ink = ink; if (paper > rec.paper) rec.paper = paper }
                else murmurLog.set(shown.pic, { mutter: shown.mutter || null, say: !!(shown && shown.say), ink, paper })
            }
            // #2020 A BYSTANDER ASIDE — the crowded shift's second speaker:
            // a gold tag naming who calls across the line, and their line in
            // dim type under the entrant's own bubble. Decor by doctrine — the
            // generator attaches it, decide never reads it (paperscheck strips
            // it from every paper of every seed) — but the booth prints it
            // exactly when present, and papersplay proves those pixels.
            if (shown && shown.aside) {
                text(shown.aside.tag, ASIDE.x + 4, ASIDE.y + 9, ASIDE.tag, COL.gold)
                text(shown.aside.line, ASIDE.x + 4, ASIDE.y + 20, ASIDE.line, '#b0b9d6')
            }
            // DETAIN — THE GUARD PLATE (#never-dry). Enamel on the wall right
            // of the counter: riveted edge, sheen line, and its key printed on
            // the button itself (the strip names it too). Pressed state rides
            // the detain hold ticks — the plate visibly goes in with the call.
            box(DETAIN.x, DETAIN.y, DETAIN.w, DETAIN.h, DETAIN.field, DETAIN.edge)
            ctx.strokeStyle = DETAIN.hi
            ctx.lineWidth = 1
            ctx.strokeRect(DETAIN.x + 2.5, DETAIN.y + 2.5, DETAIN.w - 5, DETAIN.h - 5)
            text('DETAIN', DETAIN.x + DETAIN.w / 2, DETAIN.y + 24, 13, DETAIN.ink, 'center')
            text(`${DETAIN.key} / TAP`, DETAIN.x + DETAIN.w / 2, DETAIN.y + 40, 8, DETAIN.ink, 'center')
            if (stamp && stamp.action === 'detain' && stamp.ticks > 0) {
                ctx.fillStyle = DETAIN.hi
                ctx.fillRect(DETAIN.x + 4, DETAIN.y + 4, DETAIN.w - 8, DETAIN.h - 8)
                text('DETAIN', DETAIN.x + DETAIN.w / 2, DETAIN.y + 24, 13, '#2a0503', 'center')
                text(`${DETAIN.key} / TAP`, DETAIN.x + DETAIN.w / 2, DETAIN.y + 40, 8, '#2a0503', 'center')
            }
            // controls strip + last call feedback. #13311: the strip is a verb
            // bar, not a keyboard manual — on a touch device it lists the verbs
            // the player HAS (tap the counter: ADMIT left / DENY right; the
            // DETAIN plate on the wall; the pad's free legs: SEARCH / ASK /
            // TAKE), and the desktop keys stay for a keyboard.
            box(0, CHS - STRIP_H, CW, STRIP_H, '#10141f', '#000')
            text(TOUCH
                ? 'TAP: ADMIT / DENY · PLATE: DETAIN · PAD: SEARCH / ASK / TAKE'
                : 'A: ADMIT    D: DENY    S: DETAIN    F: SEARCH    Q: ASK    B: TAKE', 12, CHS - 16, 13, COL.gold)
            if (gs.last) text(gs.last.ok ? 'CORRECT' : 'MISTAKE', CW - 12, CHS - 16, 13, gs.last.ok ? COL.green : COL.red, 'right')
            // the stamp: its COLOR is your call (green admit, red deny),
            // never your correctness — a wrong call gets the red/green of
            // what you did, plus the red double frame and the witness line
            // for what you missed. The player reads the stamp as ink; the
            // harness grades the same two rectangles. #2021: the mark rides
            // the judged document (like the original — a stamp stays on the
            // paper), not just the first half-second of ink.
            if (judged && stamp) {
                if (!stamp.ok) {
                    ctx.strokeStyle = COL.red
                    ctx.lineWidth = 4
                    ctx.strokeRect(PAPERS.x + 2, PAPERS.y + 2, PAPERS.w - 4, 226)
                    ctx.strokeRect(PAPERS.x - 4, PAPERS.y - 4, PAPERS.w + 8, 238)
                }
                ctx.save()
                ctx.translate(STAMP.x, STAMP.y)
                ctx.rotate(-0.18)
                const stampCol = stamp.action === 'detain' ? DETAIN.field : stamp.verdict === 'approve' ? COL.green : COL.red
                ctx.strokeStyle = stampCol
                ctx.lineWidth = 3
                ctx.strokeRect(-86, -22, 172, 44)
                text(stamp.action === 'detain' ? 'DETAINED' : stamp.verdict === 'approve' ? 'APPROVED' : 'DENIED', 0, 6, 24, stampCol, 'center')
                ctx.restore()
            }
            // #1966 THE DEDUCTION SLIP — the printed paper the original
            // slides under the door at end of day: pay earned, rent (on the
            // nights it is due), soup, heat, and the balance that has to keep
            // the apartment alive. Hungry/cold nights print NONE in red.
            if (gs.slip) {
                const s = gs.slip
                box(SLIP.x, SLIP.y, SLIP.w, SLIP.h, COL.paper, '#6f6a52')
                ctx.strokeStyle = COL.paperLine
                ctx.setLineDash([2, 3])
                ctx.beginPath(); ctx.moveTo(SLIP.x + 4, SLIP.y + SLIP.dash); ctx.lineTo(SLIP.x + SLIP.w - 4, SLIP.y + SLIP.dash); ctx.stroke()
                ctx.setLineDash([])
                text(`END OF DAY ${s.day} — DEDUCTIONS`, SLIP.x + SLIP.w / 2, SLIP.y + SLIP.head, 9, '#6b5d3a', 'center')
                // #1968 PHONE LEGIBILITY: 11px rows on a 13px pitch (was
                // 10/12 ≈ 6px on a 390px phone), and the hungry/cold markers
                // name their own row (NO SOUP / NO HEAT) — shorter, clearer,
                // and the value column can never crowd the key column.
                const row = (i, k, v, col) => {
                    text(k, SLIP.x + 10, SLIP.y + SLIP.row0 + i * SLIP.pitch, SLIP.size)
                    text(v, SLIP.x + SLIP.w - 10, SLIP.y + SLIP.row0 + i * SLIP.pitch, SLIP.size, col, 'right')
                }
                row(0, 'PAY', `+${s.pay}`, COL.green)
                let ri = 1
                // #5358 the bounty is itemized, not folded into PAY — the
                // state's arrest reward gets its own gold row, the coin color
                // of the payday pair. #11375 the bribe is the same gold (money
                // the booth pocketed, not the state paid): when both land the
                // row MERGES (BOUNTY+BRIBE) so the stack never grows past six
                // — the slip geometry is constant either way (layout SLIP).
                if (s.bounty && s.bribe) row(ri++, 'BOUNTY+BRIBE', `+${s.bounty + s.bribe}`, COL.gold)
                else if (s.bounty) row(ri++, 'BOUNTY', `+${s.bounty}`, COL.gold)
                else if (s.bribe) row(ri++, 'BRIBE', `+${s.bribe}`, COL.gold)
                if (s.rent) row(ri++, 'RENT', `-${s.rent}`, COL.red)
                row(ri++, 'SOUP', s.soup ? `-${s.soup}` : 'NO SOUP', COL.red)
                row(ri++, 'HEAT', s.heat ? `-${s.heat}` : 'NO HEAT', COL.red)
                row(ri, 'BALANCE', `${s.balance}`, s.balance <= 0 ? COL.red : COL.ink)
            }
            // day banner
            if (banner && banner.ticks > 0) {
                const a2 = Math.min(1, banner.ticks / 40)
                ctx.fillStyle = `rgba(8,10,16,${0.82 * a2})`
                // #1891 THE NEW MONTH — the roll gets its own printed line,
                // and the overlay grows a row to hold it. #2020 the crowded
                // morning grows it too: days 6, 7 host two familiar faces, and
                // the day says so; both lines ride when both beats land.
                // #5358 the coach beat grows it once more, and its line
                // computes under BOTH existing riders (crowdedDay is
                // seed-dependent — never hardcode its slot).
                const baseH = (banner.month ? 116 : 96) + (banner.crowd ? 20 : 0) + (banner.coach ? 20 : 0)
                // #11296 THE PURSE HAS A FACE — on a morning the slip left
                // behind, the band grows down to the room and the family
                // appears between days: the night's paper gets its face.
                const homeOn = banner.home && gs.slip
                const homeH = homeOn ? Math.max(0, HOME.bot - 150 - baseH) : 0
                ctx.fillRect(0, 150, CW, baseH + homeH)
                text(banner.text, CW / 2, 196, 26, COL.gold, 'center')
                text(banner.sub, CW / 2, 224, 12, '#b0b9d6', 'center')
                if (banner.month) text(`* NEW MONTH: ${banner.month} *`, CW / 2, 248, 13, COL.gold, 'center')
                if (banner.crowd) text('* TWO FAMILIAR FACES IN LINE *', CW / 2, banner.month ? 268 : 248, 13, COL.gold, 'center')
                if (banner.coach) text('THE STATE PAYS FOR NAMES — THE PLATE', CW / 2, (banner.month ? 268 : 248) + (banner.crowd ? 20 : 0), 13, COL.gold, 'center')
                if (homeOn) drawHome(ctx, gs.seed, gs.slip, a2, gs.slipTicks)
            }
            // #1891 THE STAMP SPEAKS — the booth quotes its case, and #2021
            // keeps it on screen: the witness line and evidence clauses ride the
            // stamp's ink AND outlive it, pinned (same colors, same zones — the
            // EVID corridor of layout.js) through the read window, until the
            // next applicant's papers land (the pin machine in doFrameSim).
            // A miss keeps its red witness (what you missed); a correct deny
            // prints its gold witness too (what you caught, and WHY). A clean
            // admit has no witness — nothing pins.
            // #6192 the citation rides ON TOP of the day banner: the banner is
            // decor that coexists with the sim (washed wash + opaque home band
            // over y150–298), and the citation is the player's feedback — a deny
            // landing on a fresh morning must stay legible through the transition
            // (#2133's lite seam reads it the instant the stamp lands).
            if (insp) {
                text(insp.witness, STAMP.x, 296, 12, insp.ok ? COL.gold : COL.red, 'center')
                insp.evidence.forEach((ln, i) => text(ln, EVID.cx, EVID.y + i * EVID.line, EVID.size, insp.ok ? COL.gold : COL.red, 'center'))
                // #1988 the seized neighbor's argue line, under the DENIED stamp
                // (SEIZE carries its own offsets — see layout for the measured box).
                if (insp.argue) text(insp.argue, SEIZE.x, SEIZE.y, SEIZE.size, COL.red, 'center')
            }
            // #11285 THE FRISK SPEAKS — the reveal pin from the booth's own
            // voice: the witness where the citation rides, the evidence in the
            // same quote. Gold for a catch (the bounty family), plain text for
            // a clean head — the frisk was never a mistake, so never red.
            if (searchPin) {
                text(searchPin.witness, STAMP.x, 296, 12, searchPin.ok ? COL.gold : COL.text, 'center')
                searchPin.evidence.forEach((ln, i) => text(ln, EVID.cx, EVID.y + i * EVID.line, EVID.size, searchPin.ok ? COL.gold : COL.text, 'center'))
            }
            // #11393 THE GAZE — the Ministry's rim: while the count is on the
            // record the stage wears a red frame and a held-breath dim, so the
            // third accept is seen as being watched and not only read.
            if (watchFx > 0) {
                const wp = 1 - watchFx / WATCH.ticks
                const pulse = 0.5 + 0.5 * Math.sin(wp * Math.PI * 6)
                ctx.save()
                ctx.fillStyle = `rgba(58, 6, 14, ${(0.10 * pulse).toFixed(3)})`
                ctx.fillRect(0, 0, CW, CHS)
                ctx.strokeStyle = `rgba(168, 32, 48, ${(0.30 + 0.35 * pulse).toFixed(3)})`
                ctx.lineWidth = 5
                ctx.strokeRect(2.5, 2.5, CW - 5, CHS - 5)
                ctx.restore()
            }
        }

        const frame = (ts) => {
            raf = requestAnimationFrame(frame)
            if (!last) last = ts
            const ft = Math.min(ts - last, 250)
            last = ts
            if (!pausedRef.current) {
                acc += ft
                while (acc >= SIM_MS) { doFrameSim(); acc -= SIM_MS }
            }
            paint()
        }

        const onDown = (e) => {
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
            const sc = screenRef.current
            if (sc === 'attract') {
                if (e.code === 'Digit1') return startPlay(0)
                if (e.code === 'Digit2') return startPlay(1)
                if (e.code === 'Digit3') return startPlay(2)
                if (e.code === 'Digit4') return startPlay(3)
                startPlay(0); return
            }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (pausedRef.current || sc !== 'play') return
            // #13278 THE ROOM — while the door is open the booth's verbs wait:
            // only the room's two answer (A/Space/left leg = RELEASE, D/right
            // leg = IMPRISON), and only while the choice is on the table. The
            // watch keys wait too: the room is never watched, and a seat taken
            // here would outlive the door.
            if (room) {
                if (room.phase === 'choice') {
                    if (e.code === 'KeyA' || e.code === 'Space' || e.code === 'ArrowLeft') doRoomChoice('release')
                    else if (e.code === 'KeyD' || e.code === 'ArrowRight') doRoomChoice('imprison')
                }
                return
            }
            // #1637 WATCH: Y seats the perfect inspector at any live booth it
            // can still survive; any real input takes over; Y re-seats from HERE.
            if (isWatchKey(e)) {
                if (watchingRef.current) releaseWatch()
                else if (seatWatcher()) { watchingRef.current = true; setWatching(true); playWatchStart() }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) releaseWatch()
            if (e.code === 'KeyA' || e.code === 'Space') act('approve')
            else if (e.code === 'KeyD') act('deny')
            // DETAIN — S or the pad's up-arrow calls the guards (never a stamp).
            else if (e.code === 'KeyS' || e.code === 'ArrowUp') act('detain')
            // #11285 THE FRISK — F or the pad's free left leg orders the
            // guards' hands (the dpad is 4-way: left dispatches ArrowLeft
            // alone). The verb the original's inspector reaches for on entrant
            // one: a frisk is not a ruling — the head stays at the counter.
            else if (e.code === 'KeyF' || e.code === 'ArrowLeft') act('search')
            // #11296 THE SECOND QUESTION — Q or the pad's free down leg puts
            // the question to the head (the dpad is 4-way: down dispatches
            // ArrowDown alone). Not a ruling — the head stays at the counter.
            else if (e.code === 'KeyQ' || e.code === 'ArrowDown') act('ask')
            // #11375 THE BRIBE — B or the pad's free right leg takes the
            // offered notes (the dpad is 4-way: right dispatches ArrowRight
            // alone). Not a ruling — the head stays at the counter, and the
            // pocket is the booth's own debt to settle.
            else if (e.code === 'KeyB' || e.code === 'ArrowRight') act('take')
        }
        const onPointer = (e) => {
            // #11195 SCOUT ROUND 1 — the counter is the CANVAS, not the window:
            // a touch on a pad chip or on wrapper chrome rides both paths — the
            // pad's synthetic key AND this listener's stamp zones — so one tap
            // ruled two heads (measured: an ADMIT tap also stamped DENY on the
            // head behind, and a PAUSE tap stamped the booth). A pointer whose
            // target is not the canvas is not a tap on the counter: the pad and
            // the chrome own their own verbs.
            if (e.target !== canvas) return
            const sc = screenRef.current
            if (sc === 'attract') { startPlay(0); return }
            if (sc === 'over') { if (performance.now() - overAtRef.current > 900) setMode('attract'); return }
            if (sc !== 'play' || pausedRef.current) return
            if (watchingRef.current) releaseWatch() // #1637 a tap on the counter takes the stamp
            const r = canvas.getBoundingClientRect()
            if (!r.width) return
            const sx = ((e.clientX - r.left) / r.width) * CW
            const sy = ((e.clientY - r.top) / r.height) * CHS
            const dyNow = settle > 0 ? SETTLE.dy(settle) : 0
            // #13278 THE ROOM — the door swallows the counter: a tap lands on
            // the room's two verbs while the choice is up, and nowhere else.
            // The plate intercept below never sees a tap while the door is open.
            if (room) {
                if (room.phase === 'choice') {
                    const rel = ROOM.release
                    const imp = ROOM.imprison
                    if (sx >= rel.x && sx <= rel.x + rel.w && sy >= rel.y && sy <= rel.y + rel.h) doRoomChoice('release')
                    else if (sx >= imp.x && sx <= imp.x + imp.w && sy >= imp.y && sy <= imp.y + imp.h) doRoomChoice('imprison')
                }
                return
            }
            // DETAIN — the wall plate is a button, not a stamp zone: a press
            // on it calls the guards instead of ruling the papers. The rect is
            // clear of both cards' home cells (paperscheck pins it), so this
            // intercept never swallows a grab, a zoom, or a stamp press.
            if (sx >= DETAIN.x && sx <= DETAIN.x + DETAIN.w && sy >= DETAIN.y && sy <= DETAIN.y + DETAIN.h) {
                act('detain'); return
            }
            // #2072 HOLD TO INSPECT — a press on the photo (passport on the
            // counter) is the inspector leaning in, not a stamp: it swallows
            // the tap and grows the crop while held. Since #2120 the photo
            // rides its card, so the rect carries the desk offset. Everywhere
            // else on the counter the old left/right stamp zones are untouched.
            if (current(gs).view.person?.passport &&
                sx >= PAPERS.x + desk.pp.x + PHOTO.x - 6 && sx <= PAPERS.x + desk.pp.x + PHOTO.x + PHOTO.w + 6 &&
                sy >= PAPERS.y + dyNow + desk.pp.y + PHOTO.y - 14 && sy <= PAPERS.y + dyNow + desk.pp.y + PHOTO.y + PHOTO.h + 14) {
                holdDown = true; holdInPhoto = true
            }
            // #2120 PAPERS IN HAND — a press on a document starts a GRAB
            // candidate: travel past DRAG.travel drags the card; release with
            // no travel is exactly the press that was there before (zoom in the
            // photo, stamp zone elsewhere). Once a call is judged the papers are
            // out of your hands — no grabs until the drop lays fresh ones home.
            const fromPhoto = holdInPhoto
            const judgedNow = (stamp && stamp.ticks > 0) || !!(insp && insp.ticks > 0)
            if (!judgedNow && !carried && current(gs).view.person?.passport) {
                for (const k of (topCard === 'pp' ? ['pp', 'id', 'permit'] : ['permit', 'id', 'pp'])) {
                    if (k === 'id' && !current(gs).view.person?.idcard) continue
                    if (k === 'permit' && !current(gs).view.person?.permit) continue
                    const c = CARDS[k], o = desk[k]
                    if (sx >= c.x + o.x && sx <= c.x + o.x + c.w && sy >= c.y + dyNow + o.y && sy <= c.y + dyNow + o.y + c.h) {
                        carried = { which: k, grabX: sx, grabY: sy, ox: o.x, oy: o.y, tilt: 0, moved: false, lastX: sx, fromPhoto }
                        topCard = k
                        break
                    }
                }
            }
            if (carried || holdInPhoto) return // travel decides at release: drag, zoom, or stamp
            act((e.clientX - r.left) / r.width > 0.55 ? 'deny' : 'approve')
        }
        const onMove = (e) => {
            if (!carried) return
            if (screenRef.current !== 'play' || pausedRef.current) return
            const r = canvas.getBoundingClientRect()
            if (!r.width) return
            const sx = ((e.clientX - r.left) / r.width) * CW
            const sy = ((e.clientY - r.top) / r.height) * CHS
            const c = CARDS[carried.which]
            const dx = sx - carried.grabX, dy = sy - carried.grabY
            if (!carried.moved && Math.hypot(dx, dy) < DRAG.travel) return
            if (!carried.moved) {
                carried.moved = true
                holdDown = false; holdInPhoto = false; photoHold = 0; photoZoom = false // the hand beats the loupe
                audioController.playNoise(DRAG.liftSfx.dur, DRAG.liftSfx.gain) // the paper leaves the counter
            }
            carried.tilt = Math.max(-DRAG.tilt, Math.min(DRAG.tilt, (sx - carried.lastX) * DRAG.tiltK))
            carried.lastX = sx
            const p = DRAG.clamp(c.x + carried.ox + dx, c.y + carried.oy + dy, c.w, c.h)
            desk[carried.which] = { x: p.x - c.x, y: p.y - c.y }
        }
        const stampByZone = (e) => {
            const r = canvas.getBoundingClientRect()
            if (!r.width) return
            act((e.clientX - r.left) / r.width > 0.55 ? 'deny' : 'approve')
        }
        const onUp = (e) => {
            const c0 = carried
            holdDown = false; holdInPhoto = false; photoHold = 0; photoZoom = false
            if (!c0) return
            carried = null
            if (c0.moved) { audioController.playNoise(DRAG.dropSfx.dur, DRAG.dropSfx.gain); return } // it stays where you set it down
            if (c0.fromPhoto) return // #2072's law: a press on the photo never ruled
            if (e) stampByZone(e) // a press that never travelled is the old stamp press
        }
        const onCancel = () => {
            const c0 = carried
            holdDown = false; holdInPhoto = false; photoHold = 0; photoZoom = false
            if (!c0) return
            carried = null
            if (c0.moved) audioController.playNoise(DRAG.dropSfx.dur, DRAG.dropSfx.gain)
        }
        window.addEventListener('keydown', onDown)
        window.addEventListener('pointerdown', onPointer)
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
        window.addEventListener('pointercancel', onCancel)

        const resize = () => {
            const r = wrap.getBoundingClientRect()
            if (!r.width || !r.height) return
            // #4750 fit BETWEEN the arcade rails — the woodgrain boards sit over
            // the stage at ≥1200px; measuring the whole stage buried the wall's
            // first glyph column under the left board (paperscheck pins the law).
            const s = fitScale(r.width, r.height)
            canvas.style.width = `${CW * s}px`
            canvas.style.height = `${CHS * s}px`
        }
        window.addEventListener('resize', resize)
        resize()
        raf = requestAnimationFrame(frame)

        if (import.meta.env.DEV) {
            // #1938 PORTRAIT pixel probe: render the live face and the photo
            // descriptors through the SAME drawFace at one scale, and count
            // differing pixels per feature band. Papersplay gates it: honest
            // papers paint byte-identical faces (total 0); every break lights
            // its own band. Bands may overlap (they count DIFFERENCES, and a
            // break is exactly one feature), and only the named band is
            // load-bearing in the gates.
            const PIX = { w: 110, h: 122 }
            const portraitPix = () => {
                const p = current(gs).view.person
                if (!p.face || !p.passport || !p.passport.photo) return null
                const render = (f) => {
                    const c = document.createElement('canvas')
                    c.width = PIX.w; c.height = PIX.h
                    const cc = c.getContext('2d')
                    cc.imageSmoothingEnabled = false
                    drawFace(cc, f, 0, 0, 1)
                    return cc.getImageData(0, 0, PIX.w, PIX.h).data
                }
                const A = render(p.face), B = render(p.passport.photo)
                const band = (x0, y0, x1, y1) => {
                    let n = 0
                    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
                        const i = (yy * PIX.w + xx) * 4
                        if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) n++
                    }
                    return n
                }
                return {
                    total: band(0, 0, PIX.w, PIX.h),
                    style: band(16, 6, 94, 40) + band(16, 6, 28, 54) + band(82, 6, 94, 54),
                    narrow: band(20, 56, 32, 70) + band(78, 56, 92, 70),
                    glasses: band(35, 41, 75, 56),
                    must: band(42, 56, 70, 66),
                    // #1972 bands. brow rows 36-42 sit ABOVE the glasses rim
                    // (y42 starts the frame) so a glasses flip cannot light
                    // it; a thick brow adds rows 40-42 the thin one lacks.
                    // mouth rows 63-74 start below the mustache's last row
                    // (62) so only the compared mouth shape lights it.
                    brow: band(35, 36, 75, 42),
                    mouth: band(46, 63, 66, 74),
                    // eye evidence: count the whites in the LIVE face render
                    // (128px bare-eye, 0 behind opaque lenses) — proves the
                    // sclera+pupil art is real pixels, not a descriptor claim
                    whites: (() => {
                        let n = 0
                        for (let i = 0; i < A.length; i += 4) {
                            if (((A[i] << 16) | (A[i + 1] << 8) | A[i + 2]) === 0xd8dce8) n++
                        }
                        return n
                    })(),
                }
            }
            window.__ppTest = {
                cfg: CFG, // #1966 pay constants so the live gates read the law, not a copy
                // #2072 hold-to-inspect probes: the zoom flag and the photo's
                // stage rect (papersplay turns it into client coords to drive
                // real pointer events), plus the hair shadow palette so the
                // pixel gates can count the shadow tone where it must live.
                photoZoom: () => photoZoom,
                // #2120 PAPERS IN HAND probe: what the hand is doing — which
                // card (if any) rides the pointer, the desk offsets, the
                // z-order top, and the current lean. papersplay drives REAL
                // mouse events and grades these plus the pixels.
                drag: () => ({
                    carried: carried ? carried.which : null,
                    moved: carried ? carried.moved : false,
                    tilt: carried ? carried.tilt : 0,
                    pp: { x: desk.pp.x, y: desk.pp.y },
                    id: { x: desk.id.x, y: desk.id.y },
                    topCard,
                }),
                photoRect: () => ({ x: PAPERS.x + PHOTO.x, y: PAPERS.y + PHOTO.y, w: PHOTO.w, h: PHOTO.h }),
                // DETAIN: the live plate rect (papersplay counts its enamel ink
                // and drives real taps into it) — and the last ruling's verb is
                // already carried by probe().last.action.
                detainRect: () => ({ ...DETAIN }),
                // #13278 THE ROOM probes: the live door state (papersplay drives
                // the room by real keys and taps), the two verb rects, and the
                // week-local disposition tally the Ministry reads back.
                room: () => (room ? { phase: room.phase, fam: room.fam, ok: room.ok, line: room.line, q: room.q, answer: room.answer, name: room.name } : null),
                roomRect: () => ({ release: { x: ROOM.release.x, y: ROOM.release.y, w: ROOM.release.w, h: ROOM.release.h }, imprison: { x: ROOM.imprison.x, y: ROOM.imprison.y, w: ROOM.imprison.w, h: ROOM.imprison.h } }),
                roomTally: () => ({ ...roomTally }),
                hairShadow: () => HAIR_SHADOW,
                // #1979 cast pixel proof — render each authored regular through
                // the SAME drawFace and count its signature mark's own ink (all
                // four exact colors, never a descriptor claim). ear counts skin
                // ink in the ear's own columns (x0..x0+3 — the ellipse is
                // tangent at x0+4, so it is ear or nothing).
                castPix: () => REGULARS.map((c) => {
                    const cv = document.createElement('canvas')
                    cv.width = PIX.w; cv.height = PIX.h
                    const cc = cv.getContext('2d')
                    cc.imageSmoothingEnabled = false
                    drawFace(cc, { ...c.face, mark: c.mark }, 0, 0, 1)
                    const d = cc.getImageData(0, 0, PIX.w, PIX.h).data
                    const hexAt = (i) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]
                    const ink = (x0, y0, x1, y1, hex) => {
                        let n = 0
                        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) if (hexAt((yy * PIX.w + xx) * 4) === hex) n++
                        return n
                    }
                    const x0 = 55 - (c.face.narrow ? 27 : 34) - 4
                    const skinHex = parseInt(SKINS[c.face.skin].slice(1), 16)
                    return {
                        id: c.id, mark: c.mark, name: c.name,
                        scar: ink(28, 48, 39, 59, 0x8f4a3e), mole: ink(68, 56, 75, 63, 0x8f4a3e),
                        wrinkle: ink(36, 29, 74, 37, 0x8f4a3e), ear: ink(x0, 38, x0 + 4, 60, skinHex),
                        // #1997 the new signatures, windows disjoint from every
                        // mark above (freckles rows 58-69 below the scar, the
                        // bandage rows 24-31 above the wrinkle window).
                        freckles: ink(28, 59, 38, 70, 0x8f4a3e), patch: ink(58, 24, 72, 29, 0x8f4a3e),
                    }
                }),
                // #2080 THE MARKS ARE PIXELS HERE — count the signature ink of
                // the LIVE entrant's face at the counter (native canvas windows,
                // the same rectangles castPix measures off-screen). papersplay
                // pins that a returning neighbour paints the GROWN mark.
                markPix: () => {
                    const p = current(gs).view.person
                    const px = (v) => Math.round(PORTRAIT.x + v)
                    const py = (v) => Math.round(PORTRAIT.y + v)
                    const d = ctx.getImageData(px(20), py(22), 74, 48).data // covers every window below
                    const at = (x, y) => { const i = ((y - py(22)) * 74 + (x - px(20))) * 4; return (d[i] << 16) | (d[i + 1] << 8) | d[i + 2] }
                    const ink = (x0, y0, x1, y1, hex) => {
                        let n = 0
                        for (let yy = py(y0); yy < py(y1); yy++) for (let xx = px(x0); xx < px(x1); xx++) if (at(xx, yy) === hex) n++
                        return n
                    }
                    // the big ear is skin-family ink in its own columns below
                    // the fresh height (rows 58-62): a fresh ear ends at 58.
                    const skinHex = p.face ? parseInt(SKINS[p.face.skin].slice(1), 16) : 0
                    const ex0 = p.face && p.face.narrow ? 24 : 17
                    return {
                        mark: p.face ? p.face.mark || null : null, markStep: p.face && p.face.markStep ? 1 : 0,
                        scar: ink(28, 48, 39, 59, 0x8f4a3e), mole: ink(68, 56, 75, 63, 0x8f4a3e),
                        wrinkle: ink(36, 29, 74, 37, 0x8f4a3e), ear: ink(ex0, 58, ex0 + 4, 62, skinHex),
                        freckles: ink(28, 59, 38, 70, 0x8f4a3e), patch: ink(58, 24, 72, 29, 0x8f4a3e),
                    }
                },
                // #2080 THE NEIGHBOURHOOD SURVIVES THE PHONE — resample the
                // live canvas at its CSS scale (the compositor's own bilinear
                // path, imageSmoothing on) and count how much mark ink and
                // bubble ink survives the blur, plus every regular's face
                // through the SAME drawFace at step 0 and step 1. A 2px ink
                // dot that blurs into noise is a mark the player never sees;
                // these numbers are what the phone actually shows.
                phonePix: () => {
                    const rect = canvas.getBoundingClientRect()
                    const k = Math.min(1, rect.width / canvas.width)
                    const ow = Math.max(8, Math.round(canvas.width * k)), oh = Math.max(8, Math.round(canvas.height * k))
                    const resample = (src, w, h) => {
                        const cv = document.createElement('canvas'); cv.width = w; cv.height = h
                        const cc = cv.getContext('2d'); cc.imageSmoothingEnabled = true
                        cc.drawImage(src, 0, 0, w, h)
                        return cc.getImageData(0, 0, w, h).data
                    }
                    // L1 distance to the mark ink #8f4a3e under a tight hood:
                    // skin3 #8a5a3a sits 25 away and red hair 76 — both fail
                    // it; blends of the mark itself pass even at 50/50.
                    const markHue = (d, i) => {
                        const r = d[i], g = d[i + 1], b = d[i + 2]
                        return Math.abs(r - 143) + Math.abs(g - 74) + Math.abs(b - 62) < 18 && r - g > 20 && b < 120
                    }
                    const count = (d, w, x0, y0, x1, y1, pred) => {
                        let n = 0
                        for (let yy = Math.floor(y0 * k); yy < Math.ceil(y1 * k); yy++) for (let xx = Math.floor(x0 * k); xx < Math.ceil(x1 * k); xx++) {
                            const i = (yy * w + xx) * 4
                            if (i + 2 < d.length && pred(d, i)) n++
                        }
                        return n
                    }
                    const WIN = {
                        scar: [28, 48, 39, 59], mole: [68, 56, 75, 63], wrinkle: [36, 29, 74, 37],
                        freckles: [28, 59, 38, 70], patch: [58, 24, 72, 29],
                    }
                    const hue = (d, w, x0, y0, x1, y1) => count(d, w, x0, y0, x1, y1, markHue)
                    const D = resample(canvas, ow, oh)
                    const live = { k: +k.toFixed(3) }
                    // WIN rects are face-local; on the counter the face sits at
                    // PORTRAIT — without the shift the windows sample the desk.
                    for (const name of Object.keys(WIN)) live[name] = hue(D, ow, WIN[name][0] + PORTRAIT.x, WIN[name][1] + PORTRAIT.y, WIN[name][2] + PORTRAIT.x, WIN[name][3] + PORTRAIT.y)
                    // the recognition bubble's dark ink (COL.ink #20242e on
                    // paper #d8d2b8): survive-or-vanish, counted at phone size
                    live.bubble = count(D, ow, BUBBLE.x + 6, BUBBLE.y + 4, BUBBLE.x + BUBBLE.w - 6, BUBBLE.y + 50,
                        (dd, i) => dd[i] + dd[i + 1] + dd[i + 2] < 260)
                    live.bubblePaper = count(D, ow, BUBBLE.x + 4, BUBBLE.y + 4, BUBBLE.x + BUBBLE.w - 4, BUBBLE.y + 30,
                        (dd, i) => Math.abs(dd[i] - 0xd8) < 24 && Math.abs(dd[i + 1] - 0xd2) < 24 && Math.abs(dd[i + 2] - 0xb8) < 28)
                    // #2133 PHONE-SCALE EVIDENCE READ — the seam quote is the
                    // longest line the booth ever prints (EXPIRED OCT 31 1982 <
                    // TODAY NOV 01 1982); the 880px gates prove the WORDS, this
                    // proves the GLYPHS survive the bilinear downscale at k.
                    // Gold witness-family ink (#e8c15a: strong r+b, mid g) in
                    // the whole corridor — the witness row at y296 plus the
                    // EVID strip lines below it. Per-row counts decide whether
                    // each line lands as its own legible line at phone size.
                    const goldHue = (d, i) => d[i] > 150 && d[i + 2] > 55 && d[i + 1] > d[i + 2] + 30 && d[i] - d[i + 1] > 20
                    const CORRIDOR = { x0: STAMP.x - 160, x1: STAMP.x + 160, y0: 284, y1: EVID.y + 2 * EVID.line + 4 }
                    live.evidenceGold = count(D, ow, CORRIDOR.x0, CORRIDOR.y0, CORRIDOR.x1, CORRIDOR.y1, goldHue)
                    // rows the seam print actually paints: the WITNESS line at
                    // y296 + the quote's first strip line (the 40-char comparison
                    // fits wrap 54 — paperscheck pins stampLines for this quote).
                    // #12039: each row samples its OWN ink band only. The strip
                    // row's window must stop above the controls' verb band — the
                    // 13px verbs ride the CHS-16 baseline (424), their caps start
                    // at y≈414.6, so a window reaching EVID.y+4 passes on `S:
                    // DETAIN` ink instead of the quote. [EVID.y-8, EVID.y-2] is
                    // the 9px quote's cap band (≈407.5-414) minus the verb top.
                    const ROWWIN = [[296, -6, 4], [EVID.y, -8, -2]]
                    live.evidenceRows = ROWWIN.map(([ry, a, b]) =>
                        count(D, ow, CORRIDOR.x0, ry + a, CORRIDOR.x1, ry + b, goldHue))
                    live.cast = REGULARS.map((c) => {
                        const out = { id: c.id, mark: c.mark }
                        // the big ear is skin-family ink below the fresh height
                        const ex0 = c.face.narrow ? 24 : 17
                        const skinWarm = (d, i) => d[i] + d[i + 1] + d[i + 2] > 200 && d[i] - d[i + 1] > 10 && d[i] - d[i + 2] > 25
                        for (const [key, ms] of [['fresh', 0], ['aged', 1]]) {
                            const cv = document.createElement('canvas'); cv.width = PIX.w; cv.height = PIX.h
                            drawFace(cv.getContext('2d'), { ...c.face, mark: c.mark, markStep: ms }, 0, 0, 1)
                            const w = Math.max(8, Math.round(PIX.w * k))
                            const h = Math.max(8, Math.round(PIX.h * k))
                            const fd = resample(cv, w, h)
                            out[key] = c.mark === 'ear' ? count(fd, w, ex0, 58, ex0 + 4, 62, skinWarm) : hue(fd, w, ...WIN[c.mark])
                        }
                        return out
                    })
                    return live
                },
                // #1989 ONE-OFF CROWD pixel probe: render the LIVE entrant's
                // face (and their photo, when honest papers carry one) through
                // the SAME drawFace the booth paints with, and count each
                // decor family's own inks — hat bodies, unibrow bridge,
                // earring gold, tooth band. papersplay gates: decor entrants
                // paint their pixels at the counter AND in the photo, bare
                // heads paint none.
                crowdPix: () => {
                    const p = current(gs).view.person
                    if (!p.face) return null
                    const HEXES = {
                        hat: [0x3a4257, 0x2b3243, 0x6b4a2f, 0x7d4a33, 0x5f3722],
                        uni: [0x262b36], ear: [0xd8b23a], gap: [0xe6ebf2],
                        shades: [0x1b2b3e],
                    }
                    const hexN = (d, hexes) => {
                        let n = 0
                        for (let i = 0; i < d.length; i += 4) if (hexes.includes((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) n++
                        return n
                    }
                    const render = (f) => {
                        const cv = document.createElement('canvas')
                        cv.width = PIX.w; cv.height = PIX.h
                        const cc = cv.getContext('2d')
                        cc.imageSmoothingEnabled = false
                        drawFace(cc, f, 0, 0, 1)
                        return cc.getImageData(0, 0, PIX.w, PIX.h).data
                    }
                    const out = { acc: { hat: p.face.hat || 0, uni: p.face.uni || 0, ear: p.face.ear || 0, gap: p.face.gap || 0, shades: p.face.shades || 0, body: p.face.body | 0, post: p.face.post | 0, tilt: p.face.tilt || 0 } }
                    const A = render(p.face)
                    for (const k of ['hat', 'uni', 'ear', 'gap', 'shades']) out[k] = hexN(A, HEXES[k])
                    // #2087 REGULAR ECHOES witnesses, both scales:
                    // tiltBr counts brim ink (CAP_BRIM, a color the brim owns)
                    // in the UPPER-LEFT window rows 14-16 x8..48 — only a
                    // tilted cap reaches there (a flat brim starts at x14 and
                    // at row 16, disjoint from this window's rows), so the
                    // Jorji echo separates from every flat cap by geometry.
                    // knot counts SCARF_KNOT ink (the knot owns its color).
                    const regHex = (d, x0, y0, x1, y1, hex) => {
                        let n = 0
                        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
                            const i = (yy * PIX.w + xx) * 4
                            if (((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) === hex) n++
                        }
                        return n
                    }
                    out.tiltBr = regHex(A, 8, 14, 48, 16, 0x2b3243)
                    out.knot = hexN(A, [0x5f3722])
                    // #2087 BODIES: shirt ink on rows 80..91 — the band starts
                    // at 92, so anything up there is a shoulder.
                    const SHIRT_HEX = SHIRTS.map((h) => parseInt(h.slice(1), 16))
                    let sh = 0
                    for (let yy = 80; yy < 92; yy++) for (let xx = 0; xx < PIX.w; xx++) {
                        const i = (yy * PIX.w + xx) * 4
                        if (SHIRT_HEX.includes((A[i] << 16) | (A[i + 1] << 8) | A[i + 2])) sh++
                    }
                    out.shoulders = sh
                    if (p.passport && p.passport.photo) {
                        const B = render(p.passport.photo)
                        for (const k of ['hat', 'uni', 'ear', 'gap', 'shades']) out[k + 'Photo'] = hexN(B, HEXES[k])
                        out.tiltBrPhoto = regHex(B, 8, 14, 48, 16, 0x2b3243)
                        out.knotPhoto = hexN(B, [0x5f3722])
                        out.photoAcc = { hat: p.passport.photo.hat || 0, uni: p.passport.photo.uni || 0, ear: p.passport.photo.ear || 0, gap: p.passport.photo.gap || 0, shades: p.passport.photo.shades || 0, body: p.passport.photo.body | 0, post: p.passport.photo.post | 0, tilt: p.passport.photo.tilt || 0 }
                    }
                    return out
                },
                watching: () => watchingRef.current, // #1637 WATCH probes
                watchSfx: watchSfxLog,
                // #1976 ears must live under every hair cut: render one fixed
                // face per cut through the SAME drawFace and count skin ink in
                // the ear columns (left x17..19, right x90..92 — clear of the
                // cheek ellipse, tangent at x21/x89). Full ears = 30+30.
                earPix: () => [0, 1, 2, 3].map((style) => {
                    const cv = document.createElement('canvas')
                    cv.width = PIX.w; cv.height = PIX.h
                    const cc = cv.getContext('2d')
                    cc.imageSmoothingEnabled = false
                    drawFace(cc, { skin: 0, hairC: 0, shirtC: 0, style, narrow: 0, glasses: 0, must: 0, brow: 0, mouth: 0 }, 0, 0, 1)
                    const d = cc.getImageData(0, 0, PIX.w, PIX.h).data
                    const win = (x0, x1) => {
                        let n = 0
                        for (let yy = 44; yy < 54; yy++) for (let xx = x0; xx < x1; xx++) {
                            const i = (yy * PIX.w + xx) * 4
                            if (d[i] - d[i + 2] > 40 && d[i] > 120) n++
                        }
                        return n
                    }
                    return win(17, 20) + win(90, 93)
                }),
                sfxTicks: () => sfxTicks,
                sfxAgain: () => sfxAgain, // #1982 arrivals the door welcomed
                sfxSeize: () => sfxSeize, // #1988 stamps that thudded on a seized neighbor
                sfxSeam: () => sfxSeam, // #2133 EXPIRED denies whose witness crossed the month seam
                againLog: () => againLog.slice(), // #1982 "day|regular|recall" per ring
                // #1983 the bubble is pixels: count the bubble's own paper
                // color in its rect on the LIVE canvas (up ≈ full field,
                // down ≈ nothing — papersplay pins both).
                bubblePix: () => {
                    const d = ctx.getImageData(BUBBLE.x, BUBBLE.y, BUBBLE.w, BUBBLE.h).data
                    let paper = 0
                    for (let i = 0; i < d.length; i += 4) if (((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) === 0xd8d2b8) paper++
                    return paper
                },
                // #2003 THE LONG CONVERSATION: the growth strip below the old
                // 34px field — paper appears there ONLY when a three-line
                // thread grew the bubble. Dark = the field stayed standard.
                bubbleGrowPix: () => {
                    const d = ctx.getImageData(BUBBLE.x + 4, BUBBLE.y + BUBBLE.h + 2, BUBBLE.w - 8, 9).data
                    let paper = 0
                    for (let i = 0; i < d.length; i += 4) if (((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) === 0xd8d2b8) paper++
                    return paper
                },
                // #2087 THE MURMUR IS PIXELS, paint-side: the counter records
                // every face it paints with the murmur-field ink (dim slate
                // family: cool, b−r >= 30, mid brightness — same hue law as the
                // aside line) and the bubble paper, keyed by serial, ink/paper
                // the MAX seen while that face held the glass. A murmuring
                // one-off lights it; the dark booth, gold type and paper ink all
                // fail the hue test, so a quiet stranger's field reads 0 even
                // where a bubble would print. Because the counting happens on
                // the paint side, no harness probe-pacing can skip a stranger
                // (the CI 1/5 alias the old mutterPix+paintedMug sampling had).
                murmurLog: () => Object.fromEntries([...murmurLog].map(([k, v]) => [k, { ...v }])),
                // #2020 THE LINE SHOWS ITSELF: mug-slate ink (the cool family
                // r 100..160, g 110..170, b >= r+30) in the strip rect — the
                // gold dots and every warm hue fail it, so one count measures
                // exactly the known faces still waiting.
                queueInk: () => {
                    const d = ctx.getImageData(QUEUE.cx - 56, 184, 112, 22).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if (rr >= 100 && rr <= 160 && gg >= 110 && gg <= 170 && bb - rr >= 30) n++
                    }
                    return n
                },
                // #2020 the aside's two hues, counted apart: the gold speaker
                // tag and the dim slate line. Zero on both = nobody is talking
                // across the line (a quiet shift, or a solo day).
                asideInk: () => {
                    const d = ctx.getImageData(ASIDE.x, ASIDE.y, ASIDE.w, ASIDE.h).data
                    let tag = 0, line = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if (rr > 180 && gg > 140 && bb < 140 && rr - bb > 60) tag++
                        else if (bb - rr >= 30 && rr >= 120 && rr <= 200) line++
                    }
                    return { tag, line }
                },
                crowdTicks: () => sfxCrowd, // #2020 crowded-day welcomes that carried the third note
                // #1988 THE TAIL IS PINNED TOO: the triangle above the field was
                // drawn but never counted — bubblePix saw only the field, so the
                // tail could silently vanish. Count the paper-family inside the
                // tail band (the triangle is ~170px at full size; AA shaves the
                // edges, so the gate sits well under and papersplay proves both
                // sides: a speaking neighbor lights it, strangers leave it dark).
                bubbleTailPix: () => {
                    const d = ctx.getImageData(BUBBLE_TAIL.x, BUBBLE_TAIL.y, BUBBLE_TAIL.w, BUBBLE_TAIL.h).data
                    let paper = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if (rr > 190 && rr < 235 && gg > 180 && gg < 225 && bb > 150 && bb < 200) paper++
                    }
                    return paper
                },
                // #1988 THE BULLETIN PRINTS A FACE — live proof of the arc
                // mugshot and its announcement. `paper` counts the frame+field
                // of the mug rect (face ink covers part of it), `hl` counts
                // ARC_HL-family px in the wanted column (underline + mug frame;
                // the stamp/strip/strike reds live outside this rect, and the
                // sheet's own wallRed has gg 80..150 — excluded here).
                bulletinPix: () => {
                    const day = current(gs).day
                    const rulesT = day.rules.map((r) => RULES[r].text)
                    const rows = wallRows(day, rulesT)
                    const arcRow = bulletinRows(day, rulesT, false).find((x) => x.w.face)
                    let paper = 0, face = 0
                    if (arcRow) {
                        const d = ctx.getImageData(arcRow.mug.x, arcRow.mug.y, arcRow.mug.w, arcRow.mug.h).data
                        for (let i = 0; i < d.length; i += 4) {
                            const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                            const k = (rr << 16) | (gg << 8) | bb
                            if (k === 0xd8d2b8 || k === 0x8f8a70) paper++
                            // #2109 MINI PORTRAIT CUT: the zoom-crop paints the face
                            // across the frame — portrait presence is measured by face
                            // ink (non-paper, non-announcement), not background paper.
                            else if (!(rr > 170 && gg < 80 && bb < 80)) face++
                        }
                    }
                    let hl = 0
                    const top = rows.entries - 12
                    const h2 = rows.wantedEnd - top + 8
                    const d2 = ctx.getImageData(WALL.x + 112, top, 136, h2).data
                    for (let i = 0; i < d2.length; i += 4) {
                        const [rr, gg, bb] = [d2[i], d2[i + 1], d2[i + 2]]
                        if (rr > 170 && gg < 80 && bb < 80) hl++
                    }
                    return { present: !!arcRow, paper, face, hl }
                },
                // #1988 THE DENY AFTERSHOCK: the argue line's red ink in the
                // zone under the stamp (cap ink y−5..descender y+1 at the SEIZE
                // baseline; dark document ink and the amber VALID stamp fail the
                // hue test, so any count is the seized voice on the paper).
                seizeInk: () => {
                    const d = ctx.getImageData(SEIZE.x, SEIZE.y - 5, 150, 8).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if (rr > 150 && rr > gg + 60 && rr > bb + 60) n++
                    }
                    return { ink: n, argue: insp && insp.argue ? insp.argue : null, sfx: sfxSeize }
                },
                // #4756 THE NOTICE IS PINNED: the wanted column rides kraft
                // paper and the enamel pin heads glint at its top corners. The
                // window sits inside the plate (n+2) and covers header + first
                // rows; exact-field px are the paper minus glyphs (~3.9k of
                // 4.9k), exact pin px only exist if the pins were painted.
                noticePix: () => {
                    const day = current(gs).day
                    const rulesT = day.rules.map((r) => RULES[r].text)
                    const n = noticeRect(day, rulesT)
                    const d = ctx.getImageData(n.x + 2, n.y + 2, n.w - 4, 40).data
                    let field = 0, pin = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if (rr === 0xc9 && gg === 0xbf && bb === 0x9d) field++
                        // enamel head + its dark blends; kraft blends (gg≥70)
                        // and maroon ink (rr≤150) fail the window
                        else if (rr > 150 && rr < 215 && gg < 70 && bb < 70) pin++
                    }
                    return { field, pin }
                },
                // #1908 THE WALL THAT LIVES: ink of the wanted rows, counted
                // as a hue FAMILY. The sheet rides kraft paper since #4756, so
                // the rows print dark maroon (#5c1710) — the old bright-red
                // family (rr>170, gg/bb 80..150, the wall-era wallRed) stays
                // as regression cover and the new family takes maroon glyphs
                // and their kraft blends: warm-dark reds (rr > gg+40 and
                // rr > bb+40, gg/bb < 140) below the paper's brightness
                // (rr < 175). The field itself (201,191,157) fails rr<175 and
                // the edge line (138,122,92) fails the +40 margins; the ARC_HL
                // underline (255,59,48) fails rr<175 — announcement stays the
                // bulletinPix probe's business, rows are this one's.
                wantedInk: () => {
                    const day = current(gs).day
                    const rulesT = day.rules.map((r) => RULES[r].text)
                    const rows = wallRows(day, rulesT)
                    const top = rows.entries - 10
                    const w0 = WALL.x + 112
                    const h0 = rows.wantedEnd - top + 4
                    const d = ctx.getImageData(w0, top, 130, h0).data
                    // #1988 mask the arc mugshot: its skin tones must not leak
                    // into the sheet's red-row count (bulletinPix measures the
                    // face on its own terms; this gate measures rows).
                    const mugRow = bulletinRows(day, rulesT, false).find((x) => x.mug)
                    const M = mugRow
                        ? { x0: mugRow.mug.x - w0 - 1, x1: mugRow.mug.x - w0 + mugRow.mug.w + 1, y0: mugRow.mug.y - top - 1, y1: mugRow.mug.y - top + mugRow.mug.h + 1 }
                        : null
                    let n = 0
                    for (let yy = 0; yy < h0; yy++) for (let xx = 0; xx < 130; xx++) {
                        if (M && xx >= M.x0 && xx <= M.x1 && yy >= M.y0 && yy <= M.y1) continue
                        const i = (yy * 130 + xx) * 4
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if ((rr > 170 && gg > 80 && gg < 150 && bb > 80 && bb < 150) ||
                            (rr < 175 && gg < 140 && bb < 140 && rr > gg + 40 && rr > bb + 40)) n++
                    }
                    return { ink: n, rows: day.wanted.length }
                },
                wageFx: () => ({ ticks: payFx }),
                // #1968 RENT AHEAD ink: bright warm pixels (gold or red) in the
                // corridor under the SCALE box — the wallpaper rule lines are dark
                // (#323a52) and nothing else paints there, so any count is the note.
                rentNoteInk: () => {
                    const x0 = RENT.x, y0 = SCALE.y + SCALE.h + 2
                    const d = ctx.getImageData(x0, y0, 250 - x0, CHS - STRIP_H - y0).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, , bb] = [d[i], d[i + 1], d[i + 2]]
                        if (rr > 150 && rr > bb) n++
                    }
                    return { ink: n, due: rentDue(current(gs).day.n), credits: gs.credits }
                },
                // #1968 the wage flicker's green, counted near the strip band
                // where it rises (bright alpha only — proof it actually painted).
                wageFxInk: () => {
                    const d = ctx.getImageData(PAYFX.x - 2, PAYFX.base - PAYFX.rise - 4, 24, PAYFX.rise + 10).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) {
                        const [rr, gg, bb] = [d[i], d[i + 1], d[i + 2]]
                        if (gg > 110 && gg > rr + 30 && gg > bb + 30) n++
                    }
                    return n
                },
                probe: () => {
                    const { day, view } = current(gs)
                    return {
                        screen: screenRef.current, day: gs.day, idx: gs.idx, seed: gs.seed,
                        strikes: gs.strikes, score: gs.score, caught: gs.caught, admitted: gs.admitted,
                        end: gs.end, why: gs.endWhy, last: gs.last, stamp: stamp && { ...stamp },
                        rules: day.rules, date: dfmt(day.date), allowed: day.allowed, wanted: day.wanted,
                        clock: gameClock(gs), ticksLeft: gs.clock, // #1960 shift clock probes
                        credits: gs.credits, hungry: gs.hungry, cold: gs.cold, // #1966 the purse
                        payFx, // #1968 the wage flicker's remaining ticks
                        slip: gs.slip && { ...gs.slip },
                        crowd: crowdedDay(gs.seed, gs.day), // #2020 is today a crowd?
                        banner: banner && { ...banner }, view, evLog: evLog.slice(-60),
                        asked: gs.asked && { ...gs.asked }, askBeat: askBeat && { ...askBeat }, // #11296 the question's witness and beat
                        // #11375 the bribe: the offer on THIS head (0 = none), the Ministry's count, and the pocket's mark
                        bribeOffer: (current(gs).applicant && current(gs).applicant.bribe) || 0, bribes: gs.bribes, tookBribe: gs.tookBribe && { ...gs.tookBribe },
                        // #11393 the money's beats: the note's travel, the glove's window, the gaze's rim — decor clocks the sim never sees
                        bribeBeat: { slide: noteSlide ? noteSlide.ticks : 0, pocket: pocket ? pocket.ticks : 0, watch: watchFx, nod: nodFx },
                    }
                },
                ff: (n) => { tick(gs, n || CFG.SEAT_TICKS * 2); drainEvents(); return { clock: gs.clock, day: gs.day, end: gs.end, why: gs.endWhy, credits: gs.credits, slip: gs.slip && { ...gs.slip } } }, // #1960 wind the shift forward
                start: (seed) => { murmurLog.clear(); return startPlay(seed) }, // #2087 the witness log rides the run
                // #1891 THE STAMP SPEAKS: the exact strings paint() prints with
                // the live stamp. #2021 THE INSPECTOR STAYS: they now ride the
                // pin too — `inked` says the stamp hold still runs, `pinned`
                // says the case is being held after the ink for the reading
                // window. papersplay pins the strings VERBATIM against decide's
                // witness, counts the strip's red pixels to prove the quote is
                // ink, and pins the LIFETIME: ink → pin → cleared when the
                // next papers land.
                evidencePaint: () => ({ ...(insp ? { witness: insp.witness, evidence: insp.evidence } : { witness: null, evidence: [] }), ok: !!gs.last?.ok, why: gs.last?.why || null, inked: !!(stamp && stamp.ticks > 0), pinned: !!insp && !(stamp && stamp.ticks > 0), pinTicks: insp ? insp.ticks : -1 }),
                // #11217 THE DIAL: what paint() draws on the scale right now,
                // plus the live sim weight it would flip to. Through a stamp or
                // citation pin `shown` must be the judged head's generated
                // weight — papersplay pins it against genWeek's truth.
                dial: () => {
                    const { view } = current(gs)
                    return { shown: dialHoldScale() ? stamp.scale : view.scale, live: view.scale, holding: dialHoldScale(), idx: gs.idx }
                },
                // #11285 THE FRISK: the live witness state — what the sim holds
                // (gs.searched), what the beat is doing, and what the reveal
                // pin speaks. papersplay drives the real F key on a staged
                // carrier and pins the reveal against genWeek's truth.
                frisk: () => ({
                    searched: gs.searched ? { ...gs.searched } : null,
                    beat: search ? search.ticks : 0,
                    pin: searchPin ? { ok: searchPin.ok, witness: searchPin.witness, item: searchPin.item, ticks: searchPin.ticks } : null,
                    item: current(gs).applicant.contraband || null,
                    idx: gs.idx, qLen: current(gs).day.queue.length, // the walk skips last-head carriers (the night would mask the bounty)
                }),
                // #1891 PAPER WEIGHT: the live settle offset (negative while
                // new papers drop, 0 at rest) + the law's start value, so the
                // gate can prove a drop actually ran.
                settlePx: () => (settle > 0 ? SETTLE.dy(settle) : 0),
                settleTop: SETTLE.dy(SETTLE.ticks),
                // #1891 MONTH-NAME DATES: the header the wall actually prints.
                wallDate: () => dshow(current(gs).day.date),
                portraitPix, // #1938 photo-vs-face pixel probe
                verdict: () => decide(current(gs).view).verdict,
                hash: () => stateHash(gs),
                stamp: act,
                runDay: () => { const d = gs.day; while (!gs.end && gs.day === d) act(decide(current(gs).view).verdict); return gs.day },
                runToEnd: () => { while (!gs.end) act(decide(current(gs).view).verdict) },
            }
            mountDbg({
                title: 'PAPERS, PLEASE-MIN',
                getState: () => {
                    const { day, view } = current(gs)
                    return [
                        `day ${gs.day} entrant ${gs.idx + 1}/${day.queue.length}  strikes ${gs.strikes}/${CFG.STRIKE_MAX}  score ${gs.score} caught ${gs.caught} admitted ${gs.admitted}  clock ${(() => { const g = gameClock(gs); return `${g.hh}:${String(g.mm).padStart(2, '0')}` })()}  CR ${gs.credits}${gs.hungry ? ' hungry' : ''}${gs.cold ? ' cold' : ''}`,
                        `truth: verdict=${decide(view).verdict} break=${gs.week.days[gs.day - 1].queue[gs.idx].breakRule || '-'} trap=${gs.week.days[gs.day - 1].queue[gs.idx].trap || '-'} scale=${view.scale}`,
                        `end ${gs.end || '-'} ${gs.endWhy || ''}`,
                    ]
                },
                actions: [
                    {
                        label: 'PROGNOSIS', run: () => {
                            if (gs.end) return `already ${gs.end}`
                            const sim = newRun(gs.seed)
                            sim.day = gs.day; sim.idx = gs.idx; sim.strikes = gs.strikes; sim.score = gs.score
                            sim.credits = gs.credits; sim.hungry = gs.hungry; sim.cold = gs.cold; sim.paidToday = gs.paidToday // #1966 prognosis must inherit the purse: a doomed apartment stays doomed
                            sim.week = gs.week; sim.end = null
                            let n = 0
                            while (!sim.end && n++ < 300) step(sim, { action: decide(current(sim).view).verdict })
                            return sim.end === 'win'
                                ? `WINNABLE: from this exact booth state a perfect inspector still clears day ${sim.day} -> ${sim.endWhy}`
                                : `NOT WINNABLE: perfect play from here ends ${sim.end || 'stalled'} — ${sim.strikes} strikes already spent`
                        },
                    },
                    { label: 'STRIKE +1', run: () => { gs.strikes += 1; return `strike ${gs.strikes}/${CFG.STRIKE_MAX} — three and day ${gs.day} is over` } },
                    { label: 'SEIZE PAY', run: () => { gs.credits = 0; return `credits seized — rent night ${Object.keys(CFG.RENTS).join('/')} will evict, night without soup starves` } },
                    { label: 'NEXT WEEK +1', run: () => { startPlay(gs.seed + 1); return `booth rebuilt from seed ${gs.seed + 1}` } },
                ],
            })
        }

        // #1473: production-safe feedback state (seed for replay), every build
        exposeFeedbackState(() => ({ tick: simTick, score: gs.score, done: !!gs.end, seed: gs.seed, day: gs.day }))

        return () => {
            unexposeFeedbackState()
            if (import.meta.env.DEV) { if (window.__ppTest) delete window.__ppTest; unmountDbg() }
            window.removeEventListener('keydown', onDown)
            window.removeEventListener('pointerdown', onPointer)
            window.removeEventListener('pointermove', onMove)
            window.removeEventListener('pointerup', onUp)
            window.removeEventListener('pointercancel', onCancel)
            window.removeEventListener('resize', resize)
            cancelAnimationFrame(raf)
            canvas.remove()
        }
    }, [setMode])

    const handleResume = useCallback(() => { setPaused(false); pausedRef.current = false }, [])

    const play = screen === 'play'
    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center overflow-hidden select-none" style={{ touchAction: 'none' }}>
            <div ref={stageRef} className="absolute inset-0 flex items-center justify-center" />

            {/* #1637 WATCH — the perfect inspector works the booth; any input
                takes the stamp back. */}
            {play && watching && <WatchToast className="absolute z-50" />}
            {play && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}

            {screen === 'attract' && (
                <>
                    <div className="absolute inset-0 bg-black/55 pointer-events-none" />
                    {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button. */}
                    <div className="absolute z-[70] left-1/2 -translate-x-1/2 pointer-events-auto" style={{ bottom: '24%' }}>
                        <AttractWatchButton />
                    </div>
                    {/* #4031 art pass: the demo stamps papers right under the title
                        column, and bg-black/55 alone lets the tan passport bleed
                        through the press prompt (ART.md #6 — text never rides over
                        play content). Post the column as its own notice: the same
                        dark panel the canvas banners use, framed like a wall slip. */}
                    <div className="absolute inset-x-0 top-16 text-center pointer-events-none flex justify-center">
                        <div className="px-8 py-4 rounded-sm" style={{ background: 'rgba(8,10,16,0.82)', border: '1px solid rgba(120,140,180,0.28)', boxShadow: '0 0 0 3px rgba(8,10,16,0.5)' }}>
                            <h1 className="text-4xl font-black" style={{ color: '#e8c15a', textShadow: '2px 0 0 #a33c3c, -2px 0 0 #49b25a, 0 10px 24px #000' }}>PAPERS, PLEASE-MIN</h1>
                            <p className="text-white font-mono font-bold mt-2 animate-pulse">{PRESS}</p>
                            <AttractMessage className="text-amber-100/80 mt-2 px-8" messages={MESSAGES} />
                            <span className="block mt-2 text-emerald-300/90 font-mono font-bold tracking-widest text-xs">{WATCH_ATTRACT_HINT}</span>
                        </div>
                    </div>
                </>
            )}

            {screen === 'over' && end && (
                // #11296 the week ends in a scene: the canvas paints the
                // apartment behind this plate — the text sits at the bottom,
                // the family and the week's verdict own the middle of the frame.
                <div className="absolute inset-0 flex flex-col items-center justify-end text-amber-50 font-mono px-6 pb-4"
                    style={{ background: 'linear-gradient(to bottom, rgba(6,8,12,0.30) 0%, rgba(6,8,12,0) 26%, rgba(6,8,12,0) 52%, rgba(6,8,12,0.66) 80%)' }}>
                    <div className="text-center px-8 py-3 rounded-sm max-w-xl" style={{ background: 'rgba(8,10,16,0.85)', border: '1px solid rgba(120,140,180,0.28)', boxShadow: '0 0 0 3px rgba(8,10,16,0.5)' }}>
                        <h2 className={`text-3xl font-black mb-1 ${end.win ? 'text-yellow-300' : end.money ? 'text-orange-400' : 'text-red-400'}`}>
                            {end.win ? 'GLORY TO ARSTOTZKA' : end.money ? 'OUT OF MONEY' : 'DEMOTED'}
                        </h2>
                        <p className="text-base mb-1">{end.why}</p>
                        {end.scene && <p className="text-sm text-amber-100/90 mb-1 italic">{end.scene.caption}</p>}
                        {end.review && <p className="text-xs text-red-300/90 mb-1">{end.review}</p>}
                        <p className="text-xs text-amber-200/80 mb-1">{end.score} correct &middot; {end.caught} turned back &middot; every denial had a witness on the wall</p>
                        <p className={`text-xs mb-2 ${end.win ? 'text-amber-300' : end.money ? 'text-orange-300 font-bold' : 'text-red-300/90'}`}>{end.win ? `the purse closed at ${end.credits} credits — glory to Arstotzka` : end.money ? `the bills outran the booth — final purse ${end.credits} CR` : `the apartment left ${end.credits} credits at the end`}</p>
                        <p className="animate-pulse font-bold text-sm">TAP / PRESS ANY KEY</p>
                    </div>
                </div>
            )}

            {paused && <PauseOverlay game={GAMES.find((g) => g.label === 'PAPERS, PLEASE-MIN')} onResume={handleResume} />}
            <VirtualControls visible={play && !paused} />
        </div>
    )
}

export default PapersPleaseMinGame
