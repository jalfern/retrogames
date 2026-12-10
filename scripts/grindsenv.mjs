// grindsenv — THE PARK WEARS ITS SKY, PROVEN ON THE PAGE (#3941 slice 196).
//
// Slice 196 builds the IBL environment from the game's OWN sky (art.js
// applySkyEnvironment shares SKY_GRAD with buildSky) and feeds it to
// scene.environment, so the park's metals — crown 0.7, rails 0.85, trucks
// 0.7, wheels 0.9 metalness — finally reflect the backdrop instead of the
// void. grindcheck pins the wire; this leg proves the light is REAL on the
// page: one seeded run, the chase cam converged on an idle skater, and the
// DEV knob (#3941 slice 196, skyenv) flips the IBL off and on inside a
// single session.
//
// The read is AGGREGATE on purpose. The idle chase cam converges but rivals,
// walkers and the idle sway move a few pixels between the two captures, so a
// per-pixel diff would be noise; luminance BANDS (mean, dark band, blown
// band) are drift-proof and still carry the claim:
//   · mean luminance climbs  — the sky's ambient actually lands on the park
//   · the dark band shrinks  — void metals light up (the slice's whole point)
//   · the blown band doesn't — no wash: the sky was already bright, the park
//     joins it, nothing clips to white
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindsenv.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindsenv')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

// Frame stats in-page: the GL canvas (DEV keeps preserveDrawingBuffer alive,
// #4644) downscaled into a 2D canvas and read back. Two rAF waits so the
// frame sampled is a frame RENDERED with the env state just set.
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

// Env OFF renders from boot (the knob is set before the run starts), then the
// run begins and the chase cam converges on the idle skater: a static frame
// for the OFF capture.
await page.evaluate(() => { window.__grindTest.skyenv(0); window.__grindTest.start() })
await page.waitForTimeout(4000)
const off = await frameStats()

// Env ON inside the same session — same camera, same sim, one knob flipped.
await page.evaluate(() => window.__grindTest.skyenv(1))
await page.waitForTimeout(700)
const on = await frameStats()

const pc = (v) => `${(v * 100).toFixed(1)}%`

r.info('bands (off → on)', `mean ${off.mean.toFixed(1)}→${on.mean.toFixed(1)}  <50 ${pc(off.dark)}→${pc(on.dark)}  <95 ${pc(off.mid)}→${pc(on.mid)}  >245 ${pc(off.bright)}→${pc(on.bright)}`)

r.check('IBL lifts the park: mean luminance climbs with the sky env on',
    on.mean > off.mean + 6, `mean ${off.mean.toFixed(1)} → ${on.mean.toFixed(1)}`)
r.check('void metals light up: the under-lit band shrinks with the env on',
    off.mid > on.mid + 0.05, `mid ${pc(off.mid)} → ${pc(on.mid)}`)
r.check('no wash: the blown band does not grow with the env on',
    on.bright <= off.bright + 0.01, `bright ${pc(off.bright)} → ${pc(on.bright)}`)
r.check('boot clean through the A/B (zero page errors)',
    errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean')

r.exit(browser)