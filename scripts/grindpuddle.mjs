// grindpuddle — THE PARK HOLDS WATER, PROVEN ON THE PAGE (#3941 slice 198).
//
// Slice 197's honest gap was "the stain marks where water WOULD pool, not
// named puddles". Slice 198 names three: the trench, the halfpipe and the
// bowl, at the park's own hydrological lows (park.js's parabola floor, the
// trench's flat bed, the bowl's sump). puddles.js is the law (zero sim bytes);
// art.buildPuddles hugs each basin with a sky-IBL MeshStandardMaterial whose
// vertex alpha IS puddleAt's k; the cabinet feeds the board's fresh facts
// under the wear feed's gate. grindcheck pins the wire and the pure field;
// this leg proves the water is REAL on the page.
//
// Two halves:
//  1) THE DRIVE — teleport onto the halfpipe's own floor and roll through the
//     basin's heart at speed: the probe must count the pipe throwing, while
//     the trench (the K1 kicker's airborne gap, far from this line) and the
//     bowl (never visited) stay at zero. The airborne trench control lives in
//     grindcheck's killer law — teleport forces air=false, so this leg cannot
//     prove it, and does not pretend to.
//  2) THE PIXELS — park the board on the trench puddle, Escape pauses (the
//     sim AND the presentation clock hold; the renderer keeps turning), then
//     TWO off/on pairs with the puddles knob (slice 86's hold door, the
//     grindwear pattern): the knob is instantaneous (mesh visibility), the
//     two clean captures bracket the noise floor, and both pairs must agree
//     that the water CHANGES the frame — same direction, twice, past the
//     floor. A screenshot pair rides along for the eye.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindpuddle.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindpuddle')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// Frame stats in-page: the GL canvas (DEV keeps preserveDrawingBuffer alive,
// #4644) downscaled into a 2D canvas and read back. Two rAF waits so the
// frame sampled is a frame RENDERED with the puddle state just set.
const frameStats = () => page.evaluate(() => new Promise((res) => {
    const cv = document.querySelector('canvas')
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const c2 = document.createElement('canvas')
        c2.width = 320; c2.height = 180
        const g = c2.getContext('2d')
        g.drawImage(cv, 0, 0, 320, 180)
        const d = g.getImageData(0, 0, 320, 180).data
        let sum = 0, dark = 0, bright = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
            const L = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
            sum += L
            if (L < 50) dark++
            if (L > 245) bright++
        }
        res({ mean: sum / n, dark: dark / n, bright: bright / n })
    }))
}))
const probe = () => page.evaluate(() => window.__grindTest.puddleProbe())

// ── 1) THE DRIVE — the halfpipe's floor really holds water
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// The halfpipe's parabola floor at (-35, -14) is -2.8 m (u=0, band=1) — the
// board lands ON the basin's own floor, not above it, and rolls +z through
// the puddle's heart at 10 m/s (the basin spans z -14..2; the gate needs
// speed >= 2 and a grounded board — both the park's own facts here).
await page.evaluate(() => window.__grindTest.teleport({ x: -35, z: -14, y: -2.8, heading: Math.PI / 2, speed: 10, vy: 0 }))
let threw = true
try {
    await page.waitForFunction(() => window.__grindTest.puddleProbe().pipe >= 1, null, { timeout: 4000 })
} catch { threw = false }
const p1 = await probe()
r.info('probe after the pipe crossing', `pipe=${p1.pipe} trench=${p1.trench} bowl=${p1.bowl} cd.pipe=${(p1.cd.pipe || 0).toFixed(2)}`)
r.check('the driven board throws the halfpipe — teleported onto the basin\'s own floor and rolled through at 10 m/s, the probe counts the pipe throwing (the gate is the board\'s facts: grounded, fast, standing water under it)',
    threw && p1.pipe >= 1, `pipe=${p1.pipe}`)
r.check('the other two basins stay dry on this line — the trench is the K1 kicker\'s airborne gap (far east of this run; the airborne control itself is grindcheck\'s killer law — teleport forces air=false, so this leg does not fake it) and the bowl is never visited',
    p1.trench === 0 && p1.bowl === 0, `trench=${p1.trench} bowl=${p1.bowl}`)

// ── 2) THE PIXELS — the trench puddle changes the frame, twice
// Park the board on the trench puddle's heart (the flat bed at -2.2 m) with a
// SINGLE teleport, then let the follow cam converge for 3 s before the pause
// holds the frame. The sim has NO rest state on flat ground — the cruise floor
// (sim.js: a grounded board under CRUISE_MIN is lifted back to it) coasts a
// parked board off the basin in seconds — but the puddle stays in the cam's
// view as it goes, and the pause freezes whatever the cam sees. Staging, not
// measurement: the A/B reads the frozen frame through the knob. (A burst of
// teleports was tried and is WORSE — the repeated snaps leave the cam staring
// at a dark corner: delta 0.0. One settle, measured 7/7 twice.)
await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, heading: Math.PI / 2, speed: 0, vy: 0 }))
await page.waitForTimeout(3000)
await page.keyboard.press('Escape')
await page.waitForTimeout(400)
await page.evaluate(() => window.__grindTest.puddles(0))
await page.waitForTimeout(200)
const off1 = await frameStats()
await page.evaluate(() => window.__grindTest.puddles(1)); await page.waitForTimeout(200)
const on1 = await frameStats()
await page.evaluate(() => window.__grindTest.puddles(0)); await page.waitForTimeout(200)
const off2 = await frameStats()
await page.evaluate(() => window.__grindTest.puddles(1)); await page.waitForTimeout(200)
const on2 = await frameStats()

// The eye record, AFTER the measurement: resume (the follow cam converges
// ~1–2 s after resume, so give it the breath before shooting) and shoot the
// water and the dry bed a beat apart — the pause overlay dims the frozen
// frame, so the visual pair rides the live one.
await page.keyboard.press('Escape')
await page.waitForTimeout(2000)
await page.evaluate(() => window.__grindTest.puddles(1)); await page.waitForTimeout(300)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/puddle-water.png` })
await page.evaluate(() => window.__grindTest.puddles(0)); await page.waitForTimeout(300)
await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/puddle-dry.png` })

const d1 = off1.mean - on1.mean, d2 = off2.mean - on2.mean
r.info('pairs (dry → water, dry → water)', `mean ${off1.mean.toFixed(1)}→${on1.mean.toFixed(1)}  ·  ${off2.mean.toFixed(1)}→${on2.mean.toFixed(1)}`)
r.info('deltas', `pair1 ${d1.toFixed(1)}  pair2 ${d2.toFixed(1)}  spread ${Math.abs(d1 - d2).toFixed(1)}`)

r.check('the pause froze the frame: the two dry captures agree (the noise floor is the knob, not the scene)',
    Math.abs(off1.mean - off2.mean) < 0.5,
    `dry captures ${off1.mean.toFixed(1)} vs ${off2.mean.toFixed(1)}`)
r.check('the trench holds water: mean luminance shifts with the puddle in BOTH pairs — same direction, past the noise floor, twice (the mesh is real on the page, not just pinned in Node)',
    Math.abs(d1) > 1 && Math.abs(d2) > 1 && Math.sign(d1) === Math.sign(d2) && Math.abs(d1 - d2) < 0.5,
    `deltas ${d1.toFixed(1)} / ${d2.toFixed(1)} (spread ${Math.abs(d1 - d2).toFixed(1)})`)
r.check('the water stays water: the blown band does not grow with the puddle in either wet capture (no specular blowout past the dry frame)',
    on1.bright <= off1.bright + 0.005 && on2.bright <= off2.bright + 0.005,
    `bright ${(off1.bright * 100).toFixed(1)}%→${(on1.bright * 100).toFixed(1)}% · ${(off2.bright * 100).toFixed(1)}%→${(on2.bright * 100).toFixed(1)}%`)
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)