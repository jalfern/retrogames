// grindrunwear — THE PARK WEARS YOUR LINE, PROVEN ON THE PAGE (#3941 slice 199).
//
// Slice 197 baked the park's STATIC wear into the concrete; slice 197's wear
// knob A/B'd worn↔clean. Slice 199 composites the RUN's own scuffs into the
// SAME vertex palette (color = worn + (run − worn) · w, the weight single-
// sourced in wear.js) — the scuffs ride slice 196's sky and the park's own AO
// instead of sitting on top as an unlit overlay. The runwear knob swaps the
// composite for the PRISTINE worn bake: the static bake is held byte-identical
// across the flip, so the pixel delta between the two frames IS the run's line,
// nothing else. grindcheck pins the wire and the pure law; this leg proves the
// composite is REAL on the page.
//
// The drive (the seed-7 bot never grinds and barely ollies — 7 painted vertices
// over a whole line — so the leg stamps its own): teleport onto the plaza's flat
// bed, ollie, and within the landing's 0.22 s grace press A again — the manual
// starts (sim.js: aEdge && manualT > 0 && !manual && !down), and a held manual
// paints a 0.6 m-wide line every tick. Five passes over the SAME corridor (the
// teleport rewinds the board; the slate remembers the RUN, not the position),
// so the alpha saturates and the line reads at full depth.
//
// The read (the grindwear lesson, sharpened by the probe): a live run never
// truly freezes, so the board is rewound to the LINE'S TAIL facing back down
// its length — the painted band fills the camera's view ahead — then Escape
// pauses (slice 86's hold door: sim AND presentation clock stop, the renderer
// keeps turning) and TWO off/on pairs bracket the noise floor. The measurement
// is a BAND DIFF, not a whole-frame mean: the line is a thin band (~5% of the
// frame), so a whole-frame luminance mean dilutes its drop below any honest
// threshold. Instead the captures' raw bytes stay IN PAGE (at the canvas's real
// 2064×1440 the payload would melt the CDP evaluate) and the diff counts the
// pixels that MOVED, their mean delta, and which side is darker:
//   · pristine-vs-pristine barely moves — the noise floor is the knob, not the scene
//   · the composite MOVES thousands of pixels in BOTH pairs — the line, twice
//   · on the moved pixels the composite is the DARKER side — strictly darkening
//   · the moved pixels reach the camera-side floor — the band is ahead of the board
//   · the slate itself signed the passes (wearProbe: painted + saturated max)
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindrunwear.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindrunwear')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// Capture in-page: the GL canvas (DEV keeps preserveDrawingBuffer alive, #4644)
// downscaled into a 2D canvas; the raw bytes NEVER leave the page — a full-res
// readback (2064×1440) melts the CDP evaluate (the probe's lesson, #3941).
// Two rAF waits so the captured frame is a frame RENDERED with the knob state
// just set.
const grab = (slot) => page.evaluate((slot) => new Promise((res) => {
    const cv = document.querySelector('canvas')
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const c2 = document.createElement('canvas')
        c2.width = 640; c2.height = 360
        const g = c2.getContext('2d')
        g.drawImage(cv, 0, 0, 640, 360)
        window.__rw = window.__rw || {}
        window.__rw[slot] = g.getImageData(0, 0, 640, 360).data
        res(true)
    }))
}), slot)

// Band diff in-page: the pixels that MOVED between two captures — their count,
// mean |delta|, mean luminance per side (the direction read: the composite must
// be the darker side), and the bounding box of the move.
const bandDiff = (a, b) => page.evaluate(([a, b]) => {
    const A = window.__rw[a], B = window.__rw[b]
    if (!A || !B) return { err: 'missing slot' }
    let n = 0, sum = 0, la = 0, lb = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1
    const W = 640
    for (let i = 0; i < A.length; i += 4) {
        const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])
        if (d > 6) {
            n++; sum += d
            la += 0.2126 * A[i] + 0.7152 * A[i + 1] + 0.0722 * A[i + 2]
            lb += 0.2126 * B[i] + 0.7152 * B[i + 1] + 0.0722 * B[i + 2]
            const p = i / 4, px = p % W, py = (p / W) | 0
            if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py
        }
    }
    return { n, meanDelta: n ? +(sum / n).toFixed(1) : 0, lumA: n ? +(la / n).toFixed(1) : 0, lumB: n ? +(lb / n).toFixed(1) : 0, y1, bbox: n ? `${x0},${y0}..${x1},${y1}` : 'none' }
}, [a, b])

// ── 1) THE DRIVE — five manual passes stamp one saturated line
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real hook', true)

// The plaza's flat bed (park.js: flat y=0 where the features don't reach).
// The corridor rides z = -8 on purpose: the plaza rail's latch window (GRIND_LL
// 0.6 m, and the rail sits ~0.4 m under a moderate ollie's apex BY DESIGN —
// park.js's own comment) would catch an ollie at z = 0 and ride the board to
// the rail's tip, popping it into the air so the manual press starts MID-AIR
// and lands the line in the trench. At z = -8 the nearest rail is 2 m off the
// arc (K2's band starts at z = -6.5, the plaza rail's west tip at (-14, -6)):
// the ollie→grace→manual sequence stays exactly the leg's, every pass. West of
// the spot cluster (x ≥ 15.5), east of K2, north of the trench (z ≥ 4): a
// 2.0 s manual at ~9 m/s lays ~18 m of line, and the teleport rewind keeps
// every pass on the same corridor — the slate never resets mid-leg (the reset
// law belongs to a NEW line; this leg rides one).
const HEAD = { x: -16, z: -8, y: 0, heading: 0, speed: 10, vy: 0 }
const PASSES = 5
for (let p = 0; p < PASSES; p++) {
    await page.evaluate((st) => window.__grindTest.teleport(st), HEAD)
    await page.waitForTimeout(250)                                  // the snap settles, the board rolls
    await page.evaluate(() => window.__grindTest.press('Space'))    // the tap — the ollie pops
    await page.waitForTimeout(60)
    await page.evaluate(() => window.__grindTest.release('Space'))  // released before the landing, so the next press is a fresh edge
    await page.waitForFunction(() => window.__grindTest.state().manualT > 0, null, { timeout: 4000 })  // the landing's grace window opens
    await page.evaluate(() => window.__grindTest.press('Space'))    // manual:start — held
    await page.waitForFunction(() => window.__grindTest.state().manual === true, null, { timeout: 1500 })
    await page.waitForTimeout(2000)                                  // the line paints (~18 m)
    await page.evaluate(() => window.__grindTest.release('Space'))  // the manual ends on release
    await page.waitForTimeout(200)
}
const wp = await page.evaluate(() => window.__grindTest.wearProbe())
r.info('slate after five passes', `painted=${wp.painted} max=${wp.max} ghost=${wp.ghost} fading=${wp.fading}`)
r.check('the slate remembers every pass: the painted band is real and the alpha saturated (five overlapping passes at 0.16+ per stamp on a 0.8 m grid — one vertex wide by law, the landing stamps deepen it further)',
    wp.painted >= 20 && wp.max >= 0.5, `painted=${wp.painted} max=${wp.max}`)

// ── 2) THE PIXELS — rewind to the line's tail, freeze, A/B the composite
// The board rewound to the line's EASTERN tail facing back down its length
// (heading π): the chase cam looks along the painted band instead of away from
// it. Speed 0 — the cruise floor (CRUISE_MIN 2.2) keeps the board rolling gently
// down the line while the cam converges (the grindpuddle settle, measured 7/7).
await page.evaluate(() => window.__grindTest.teleport({ x: 8, z: -8, y: 0, heading: Math.PI, speed: 0, vy: 0 }))
await page.waitForTimeout(3000)
await page.keyboard.press('Escape')          // pause — the frame freezes, render keeps turning
// The hold door stops the SIM, but the chase cam keeps converging for ~1.5 s
// after it closes (measured: 20,831 px move across pause+0.6→1.2 s, then 291
// px and 216 px once settled — the creep IS the cam, not the scene). The
// noise-floor check demands a frozen frame, so settle past the convergence
// before the first capture; four grabs then ride one static frame.
await page.waitForTimeout(2500)
await page.evaluate(() => window.__grindTest.runwear(0)); await page.waitForTimeout(200)
await grab('off1')
await page.evaluate(() => window.__grindTest.runwear(1)); await page.waitForTimeout(200)
await grab('on1')
await page.evaluate(() => window.__grindTest.runwear(0)); await page.waitForTimeout(200)
await grab('off2')
await page.evaluate(() => window.__grindTest.runwear(1)); await page.waitForTimeout(200)
await grab('on2')

// The eye record, AFTER the measurement: resume (the cam converges ~1–2 s),
// shoot the line and the pristine bake a beat apart — the pause overlay dims
// the frozen frame, so the visual pair rides the live one.
await page.keyboard.press('Escape')
await page.waitForTimeout(2000)
await page.evaluate(() => window.__grindTest.runwear(1)); await page.waitForTimeout(300)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/runwear-line.png` })
await page.evaluate(() => window.__grindTest.runwear(0)); await page.waitForTimeout(300)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/runwear-clean.png` })

const floor = await bandDiff('off1', 'off2')
const s1 = await bandDiff('off1', 'on1')
const s2 = await bandDiff('off2', 'on2')
r.info('noise floor (pristine vs pristine)', `moved ${floor.n} px  bbox ${floor.bbox}`)
r.info('pair 1 (pristine → composite)', `moved ${s1.n} px  meanΔ ${s1.meanDelta}  lum ${s1.lumA}→${s1.lumB}  bbox ${s1.bbox}`)
r.info('pair 2 (pristine → composite)', `moved ${s2.n} px  meanΔ ${s2.meanDelta}  lum ${s2.lumA}→${s2.lumB}  bbox ${s2.bbox}`)

r.check('the pause froze the frame: pristine-vs-pristine barely moves (the noise floor is the knob, not the scene)',
    floor.n < 800, `moved ${floor.n} px`)
r.check('the park wears your line: the composite MOVES the frame in BOTH pairs — the run\'s own scuffs repaint the band, twice (the static bake is byte-identical across the flip, so the delta IS the line)',
    s1.n >= 3000 && s2.n >= 3000 && Math.abs(s1.n - s2.n) <= 0.3 * Math.max(s1.n, s2.n),
    `moved ${s1.n} / ${s2.n} px (spread ${Math.abs(s1.n - s2.n)})`)
r.check('strictly darkening: on the moved pixels the composite is the DARKER side in BOTH pairs (the lerp rides the palette span downward, never out of it)',
    s1.n > 0 && s2.n > 0 && s1.lumB < s1.lumA - 3 && s2.lumB < s2.lumA - 3,
    `lum ${s1.lumA}→${s1.lumB} · ${s2.lumA}→${s2.lumB}`)
r.check('the band rides ahead of the board: the moved pixels reach the camera-side floor in BOTH pairs (the chase cam looks DOWN the line, not away from it)',
    s1.y1 >= 300 && s2.y1 >= 300, `floor reach y ${s1.y1} / ${s2.y1} of 360`)
r.check('boot clean through the drive and the A/B (zero page errors)',
    errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)