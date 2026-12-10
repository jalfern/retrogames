// grindwear — THE GROUND REMEMBERS, PROVEN ON THE PAGE (#3941 slice 197).
//
// Slice 197 bakes the park's static surface wear into the concrete itself:
// park.groundWear's packed corridors (polylines through the park's own
// landmark constants) and slope-gated damp stains, applied to the vertex
// colors as a STRICTLY DARKENING pass. art.buildPark bakes BOTH palettes
// (worn + clean) onto the mesh; the DEV knob (#3941 slice 197, wear) swaps
// the vertex-color array inside one session. grindcheck pins the wire and
// the pure field; this leg proves the darkening is REAL on the page.
//
// The read is AGGREGATE on purpose (the grindsenv lesson, sharpened): a live
// idle run never truly freezes — the skater rolls, rivals and walkers move,
// the cam follows — so single captures drift. Escape pauses the run (slice
// 86's hold door stops sim AND presentation clock; the renderer keeps
// turning), then TWO off/on pairs with short settles: the knob is
// instantaneous (vertex colors), the two clean captures bracket the noise
// floor, and both pairs must agree on the drop:
//   · mean luminance DROPS in both pairs — the corridors darken
//   · the blown band does not GROW — strictly darkening, nothing brightens
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindwear.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindwear')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// Frame stats in-page: the GL canvas (DEV keeps preserveDrawingBuffer alive,
// #4644) downscaled into a 2D canvas and read back. Two rAF waits so the
// frame sampled is a frame RENDERED with the wear state just set.
const frameStats = () => page.evaluate(() => new Promise((res) => {
    const cv = document.querySelector('canvas')
    requestAnimationFrame(() => requestAnimationFrame(() => {
        const c2 = document.createElement('canvas')
        c2.width = 320; c2.height = 180
        const g = c2.getContext('2d')
        g.drawImage(cv, 0, 0, 320, 180)
        const d = g.getImageData(0, 0, 320, 180).data
        let sum = 0, dark = 0, mid = 0, bright = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
            const L = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
            sum += L
            if (L < 50) dark++
            if (L < 95) mid++
            if (L > 245) bright++
        }
        res({ mean: sum / n, dark: dark / n, mid: mid / n, bright: bright / n })
    }))
}))

// Paired flips on a FROZEN frame. The idle run never truly freezes (the
// skater rolls, rivals and walkers move, the cam follows), so single
// captures drift — first capture's lesson. Escape pauses: the sim AND the
// presentation clock stop (slice 86's hold door) while the renderer keeps
// turning, so the only thing that can change a capture is the knob itself.
// Two off/on pairs, short settles: the knob is instantaneous (vertex
// colors), and the two clean captures bracket the residual noise floor.
await page.evaluate(() => { window.__grindTest.wear(0); window.__grindTest.start() })
await page.waitForTimeout(4000)
await page.keyboard.press('Escape')          // pause — the frame freezes, render keeps turning
await page.waitForTimeout(400)
const off1 = await frameStats()
await page.evaluate(() => window.__grindTest.wear(1)); await page.waitForTimeout(200)
const on1 = await frameStats()
await page.evaluate(() => window.__grindTest.wear(0)); await page.waitForTimeout(200)
const off2 = await frameStats()
await page.evaluate(() => window.__grindTest.wear(1)); await page.waitForTimeout(200)
const on2 = await frameStats()

const pc = (v) => `${(v * 100).toFixed(1)}%`
const d1 = off1.mean - on1.mean, d2 = off2.mean - on2.mean

r.info('pairs (off → on, off → on)', `mean ${off1.mean.toFixed(1)}→${on1.mean.toFixed(1)}  ·  ${off2.mean.toFixed(1)}→${on2.mean.toFixed(1)}`)
r.info('drops', `pair1 ${d1.toFixed(1)}  pair2 ${d2.toFixed(1)}  spread ${Math.abs(d1 - d2).toFixed(1)}`)

r.check('the pause froze the frame: the two clean captures agree (the noise floor is the knob, not the scene)',
    Math.abs(off1.mean - off2.mean) < 0.5,
    `clean captures ${off1.mean.toFixed(1)} vs ${off2.mean.toFixed(1)}`)
r.check('the ground remembers: mean luminance DROPS with the worn palette in BOTH pairs — the packed corridors darken the frame, twice',
    d1 > 1 && d2 > 1 && Math.abs(d1 - d2) < 0.5,
    `drops ${d1.toFixed(1)} / ${d2.toFixed(1)} (spread ${Math.abs(d1 - d2).toFixed(1)})`)
r.check('strictly darkening: the blown band does not grow in either worn capture',
    on1.bright <= off1.bright + 0.005 && on2.bright <= off2.bright + 0.005,
    `bright ${pc(off1.bright)}→${pc(on1.bright)} · ${pc(off2.bright)}→${pc(on2.bright)}`)
r.check('boot clean through the A/B (zero page errors)',
    errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)