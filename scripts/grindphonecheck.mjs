// grindphonecheck — #8364's DOM-UI leg: the thing is REALLY THERE and
// REACHABLE, read off the live DOM at phone size (Jon's #8342 answer A —
// "an automated check that the thing is really there and reachable, instead
// of a before/after picture the reviewer cannot see"). This check IS the
// verdict surface for the DOM-UI class: every assertion is a DOM read or a
// state-wire read at the same instant — never a pixel guess (slice-35/39
// browser doctrine).
//
// What the slice claims, and what this leg proves on the page:
//   1. THE PAD IS REACHABLE BY TOUCH — the judged surface (the button faces)
//      is in the DOM at phone size on a real touchstart (Step 5's law: the
//      pad shows on touch). The start tap is a real touch, not a key.
//   2. THE FACES LEARN YOU — in the big air the A/B faces really swap to the
//      moment's verbs (A=GRAB, B=FLIP; B=DOUBLE while the double ask lives),
//      and the #8296 store's own event carries the same words.
//   3. THE CHIP NAMES THE BUTTON THE FACE SHOWS — `TAP FLIP — CATCH IT`
//      while the single ask is lit and `HOLD — DOUBLE FLIP` while the double
//      ask lives: the word on the chip IS the word on the B face, at the
//      same sample — the lesson and the face say one thing.
//   4. THE MOMENT CLOSES — no grounded sample ever carries the air verbs:
//      the faces fall back when the air ends (no chip outlives the law it
//      names, on the pad too).
//   5. THE FALL WINDOW TEACHES THE LANDING (#8728) — after the catch the
//      board still falls with the flip ask dead: the A face speaks MANUAL
//      (chipText's own window 1, `st.air && st.vy < -0.6`) and the B face
//      never outlives its ask — FLIP/DOUBLE only while it lives.
//
// The drive: touch-to-start (real tap), then the contract's wire channel
// (__grindTest.press/release — synthetic, slice-37's own fallback) for the
// big air at the LIP with B held into the climb (grindflipcoach's proven
// hold leg: the single ask lights at the front of the climb, the wire grows
// 1→2 at the catch, the 720 banks clean). The wire rides instead of trusted
// keys on purpose: a trusted keydown HIDES the pad (Step 5), and the faces
// are the judged surface — the pad must stay touch-visible for the whole
// run. The hints store is earned-everything-but-flip (grindflipcoach's
// recipe) so the coach's chip speaks the flip beat and nothing steals the
// air. Zero page errors.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5174}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
// The complaint was on the iPhone — the pad IS the judged surface: phone
// viewport, touch capabilities (openGame's phone driver's way in).
const page = await openGame(browser, {
    url: BASE + '?seed=7', hook: '__grindTest', wait: 500,
    touch: true, viewport: { width: 390, height: 844 },
})
const r = new Report('grindphonecheck')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

// clean slate, then a store that has earned EVERY beat except the flip and
// its double (grindflipcoach's recipe): the older lessons must not steal the
// air from the chips this leg judges.
await page.evaluate(() => {
    window.localStorage.clear()
    window.localStorage.setItem('grindcity.hints.v1', JSON.stringify(
        { v: 1, pump: 1, ollie: 1, grab: 1, manual: 1, grind: 1, spot: 1, push: 1, plant: 1, revert: 1, manspin: 1, started: 1 }))
})
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// the wire channel (synthetic presses — the pad stays touch-visible; a
// trusted keydown would hide it, Step 5's law)
const press = (k) => page.evaluate((kk) => window.__grindTest.press(kk), k)
const release = (k) => page.evaluate((kk) => window.__grindTest.release(kk), k)

// the #8296 store's own wire: capture every published verb set
await page.evaluate(() => {
    window.__verbs = []
    window.addEventListener('retrogames:padverbs', (e) => { window.__verbs.push(e.detail.verbs) })
})

// one in-page sampler at 8 ms (grindflipcoach's cadence): state wire, chip
// DOM text, and BOTH pad faces at every sample — the assertions read one
// instant at a time, never two moments stitched together.
const sampleStart = () => page.evaluate(() => {
    window.__s = []
    window.__siv = setInterval(() => {
        const s = window.__grindTest.state()
        const el = document.querySelector('[data-q="coach"]')
        const face = (sel) => {
            const els = [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length)
            return els.length ? els[0].textContent.trim() : null
        }
        window.__s.push({
            air: !!s.air,
            grounded: s.phase === 'play' && !s.air,
            ask: s.flipAsk === true,
            dask: s.dflipAsk === true,
            vy: Number.isFinite(s.vy) ? s.vy : null,
            chip: el && el.style.opacity === '1' ? el.textContent : null,
            a: face('[data-vc="a"]'),
            b: face('[data-vc="b"]'),
            verbs: window.__verbs.length ? window.__verbs[window.__verbs.length - 1] : null,
        })
    }, 8)
})
const sampleStop = () => page.evaluate(() => { clearInterval(window.__siv); return window.__s })

// the proven big air (grindflipcoach): the lip over the gap at (0, 3) hangs
// long enough for both asks; B is held into the climb and continuous through
// both catches.
const LIP = { x: 0, z: 3, y: 0.36, heading: Math.PI / 2, speed: 6, vy: 0 }
const grounded = async () => {
    try { await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air && s.screen === 'play' }, null, { timeout: 8000 }) } catch { /* over-tumble settles below */ }
}
const faceDump = () => page.evaluate(() => {
    const face = (sel) => {
        const els = [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length)
        return els.length ? els[0].textContent.trim() : null
    }
    return { a: face('[data-vc="a"]'), b: face('[data-vc="b"]') }
})

// ── 0) TOUCH-TO-START — a real tap drops the rider in AND shows the pad
//        (Step 5: touchstart unhides it). No trusted key anywhere in this
//        session: the judged surface must stay visible.
//        The tap point is READ, not hardcoded (#8728): the attract's one-tier
//        stage-card grid (#8321) covers the frame centre at phone size, and
//        tapStart (#430) skips button targets — a centre tap picks a card and
//        never drops in (the leg died here on current main: elementFromPoint
//        (195,480) = BUTTON). Scan for the first live CANVAS point and tap
//        THAT for real — a DOM read, this check's own doctrine, and it stays
//        honest if the card column ever moves again.
const tapPt = await page.evaluate(() => {
    for (const [x, y] of [[195, 760], [195, 700], [40, 422], [350, 200], [195, 120]]) {
        const el = document.elementFromPoint(x, y)
        if (el && el.tagName === 'CANVAS') return { x, y }
    }
    return null
})
r.check('the attract leaves a real canvas tap point at phone size (the card grid does not cover the whole frame)',
    !!tapPt, `tapPt=${tapPt ? `${tapPt.x},${tapPt.y}` : 'none'}`)
await page.touchscreen.tap(tapPt.x, tapPt.y)
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
await page.waitForTimeout(300)
const rest = await faceDump()
r.check('the pad faces are in the DOM at phone size on a real touchstart (the judged surface is reachable by touch at all)',
    !!(rest.a && rest.b), `a=${rest.a} b=${rest.b}`)

// scout r12 (#11144) — the FLOAT steer zone's resting anchor on the brightest
// surface on the shelf. GrindCity's phone pad steers with the floating stick:
// the zone is the left half of the screen and paints nothing at rest, while
// this game's own look law makes the ridden concrete the brightest surface in
// the park — #7444's "a dim disc a thumb can find" fails in intent, not in
// letter (the #11129 shape, on GrindCity's pad). The game passes stickWell, so
// the zone floors itself with #894's dark radial at the thumb's rest anchor.
// This leg reads the cure off the live DOM at phone size: the well exists
// inside the stick zone and is painted. Pre-fix this leg is red (no well node
// at all — the zone paints background: none).
const well = await page.evaluate(() => {
    const z = document.querySelector('[data-vc="stick"]')
    if (!z) return null
    const w = z.querySelector('[data-stick-well="1"]')
    if (!w) return null
    const cs = getComputedStyle(w)
    return { bg: cs.backgroundImage.slice(0, 30), vis: cs.visibility }
})
r.check('the phone float steer zone wears the dark well at rest on the bright concrete (#11144)',
    !!well && well.bg.includes('radial-gradient') && well.vis !== 'hidden', JSON.stringify(well))

// ── THE BIG AIR (one honest hold leg carries both asks) ──
await grounded()
await page.evaluate((p) => window.__grindTest.teleport(p), LIP)
await page.waitForTimeout(120)
await sampleStart()
await press('Space')
const air = await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 }).then(() => true).catch(() => false)
await release('Space')
if (air) await press('KeyB')   // held into the climb: the ask lights, the catch grows it
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4500 }).catch(() => {})
if (air) await release('KeyB')
await page.waitForTimeout(250)
const s1 = await sampleStop()

const airSamples = s1.filter((s) => s.air)
const askSamples = s1.filter((s) => s.ask && !s.dask)
const daskSamples = s1.filter((s) => s.dask)

// 1) the air really swaps the faces — and the store's event says the same
const airVerbs = airSamples.some((s) => s.verbs && s.verbs.a === 'GRAB' && s.verbs.b === 'FLIP')
const airFaces = airSamples.some((s) => s.a === 'GRAB' && s.b === 'FLIP')
r.check('the big air really swaps the faces — A=GRAB, B=FLIP in the DOM, and the #8296 event carries the same words',
    air && airVerbs && airFaces, `air=${air} verbs=${airVerbs} faces=${airFaces} airSamples=${airSamples.length}`)

// 2) the single ask: the chip names the button the face shows, same instant
const tapNamed = askSamples.some((s) => s.chip === 'TAP FLIP — CATCH IT')
const tapIsFace = askSamples.some((s) => s.chip === 'TAP FLIP — CATCH IT' && s.b === 'FLIP')
r.check('the single ask names the button the face shows — `TAP FLIP — CATCH IT` while flipAsk is lit, the word on the chip IS the word on the B face at the same instant',
    tapNamed && tapIsFace, `named=${tapNamed} chipIsFace=${tapIsFace} askSamples=${askSamples.length}`)

// 3) the double ask grows the face and the chip together
const dblNamed = daskSamples.some((s) => s.chip === 'HOLD — DOUBLE FLIP')
const dblFace = daskSamples.some((s) => s.chip === 'HOLD — DOUBLE FLIP' && s.b === 'DOUBLE')
r.check('the held ask grows the face and the chip together — B=DOUBLE while the double ask lives, chip `HOLD — DOUBLE FLIP`, one word at the same instant',
    dblNamed && dblFace, `named=${dblNamed} chipIsFace=${dblFace} daskSamples=${daskSamples.length}`)

// 4) the moment closes — no grounded sample wears the air verbs. The settle
//    grace is honest, not lenient: the state wire lands one tick BEFORE React
//    commits the faces' fallback (useSyncExternalStore), so a sample in that
//    one-tick gap is the render lagging, not the moment outliving — the leak
//    counts only once the board has been grounded for 5 samples (40 ms) past
//    the last air sample.
const lastAirIdx = s1.reduce((acc, s, i) => (s.air ? i : acc), -1)
const settle = s1.slice(lastAirIdx + 6).filter((s) => s.grounded)
const leak = settle.find((s) => s.a === 'GRAB' || s.b === 'FLIP' || s.b === 'DOUBLE')
r.check('the moment closes — no settled grounded sample wears the air verbs; the faces fall back to the registry words when the air ends',
    !leak && settle.length > 0, `leak=${leak ? `${leak.a}/${leak.b}` : 'none'} settleSamples=${settle.length} rest=${rest.a}/${rest.b}`)

// 5) the manual fall window (#8728) — after the catch the board still falls
//    for ~1.2 s with the flip ask dead: the judged probe showed 79 samples of
//    frozen GRAB/FLIP while nothing spoke. The chip's own window 1 (`st.air &&
//    st.vy < -0.6` — "TAP MANUAL AS YOU LAND") extends to the pad face: A
//    speaks the landing verb through the fall, and B stays honest — FLIP/
//    DOUBLE only while its ask lives, the registry word after. The ask-dead
//    guard mirrors law 4's settle grace: the wire lands a tick before React
//    commits the faces, so a fall sample only counts once the ask has been
//    dead for 4 samples (32 ms).
const askDead = (s) => !s.ask && !s.dask
const fallWin = []
for (let i = 4; i < s1.length; i++) {
    const s = s1[i]
    if (s.air && askDead(s) && s.vy !== null && s.vy < -0.6
        && askDead(s1[i - 1]) && askDead(s1[i - 2]) && askDead(s1[i - 3]) && askDead(s1[i - 4])) fallWin.push(s)
}
const fallHonest = fallWin.filter((s) => s.a === 'MANUAL' && s.b !== 'FLIP' && s.b !== 'DOUBLE')
r.check('the fall window teaches the landing — A=MANUAL while the board falls (vy < -0.6) with the flip ask dead, and B never wears FLIP/DOUBLE after its ask died',
    fallWin.length > 0 && fallHonest.length === fallWin.length,
    `fallSamples=${fallWin.length} honest=${fallHonest.length} first=${fallWin.length ? `${fallWin[0].a}/${fallWin[0].b} vy=${fallWin[0].vy}` : 'none'}`)

r.check('zero page errors across the run', errors.length === 0, `errors=${errors.length}`)

await browser.close()
// Report has no `ok` getter (rows/failed are the law — harness.mjs) — r.ok is
// undefined and exited 1 on a green run; the evidence writer (#8459) gates on
// the exit code, so a green 7/7 must actually exit 0.
process.exit(r.failed ? 1 : 0)
