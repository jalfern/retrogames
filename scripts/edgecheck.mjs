// edgecheck — #10936: the boundary corner holds its line.
// The scout round 11 finding, as the judgment: a board pinned at the plaza's
// clamp corner used to (a) read cruise speed while stopped, (b) speak nothing,
// and (c) drag the chase lens OUT of the park into the curb/building ring —
// a grey blur for as long as the pin lasted (55 s of a 75 s scout run).
// The shipped fix is cabinet-side: the clamp and the cruise floor are settled
// laws (#8161's witness HOLDS the edge, #8520's CRUISE_MIN lifts speed every
// tick — a sim-side response at the clamp measured 30 red pins, ALL GREEN
// without), so the honesty lives where the pin was invisible:
//   - the clamp law HOLDS: the board stays pinned at the corner at a true
//     cruise meter — the settled laws, byte-identical sim, measured here,
//   - the tell speaks: the edge chip (data-q="edge-tell") lights within the
//     pin — the read the 55 s pin lacked,
//   - the lens stays in the park box at every sample of the pin (before: out
//     in the ring), and a 1 s steer still frees him (the pin was escapable by
//      hand; the fix keeps that door open).
// Zero page errors like every browser leg. Measured numbers are the slice's
// judgment (#8522 evidence: measured) — the PR posts before/after here.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { BOUND } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE, viewport: { width: 900, height: 600 }, hook: '__grindTest', wait: 300 })
const r = new Report('edgecheck')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const st = () => page.evaluate(() => {
    const s = window.__grindTest.state()
    return { tick: s.tick, x: s.x, z: s.z, speed: s.speed, msg: s.msg }
})
const cam = () => page.evaluate(() => {
    const c = window.__grindTest.__dbg.camera.position
    return { x: c.x, y: c.y, z: c.z }
})
const sleep = (ms) => new Promise((res) => setTimeout(res, ms))

await page.evaluate(() => window.localStorage.clear())
await page.reload({ waitUntil: 'load' })
await page.waitForFunction(() => !!window.__grindTest, { timeout: 120000 })
await page.keyboard.press('Space')
await sleep(600)

// pin the rider at the clamp corner, heading out at cruise
await page.evaluate(() => window.__grindTest.teleport({ x: -47, z: 47, y: 0, heading: (3 * Math.PI) / 4, speed: 8.5, air: false, vy: 0 }))

let tellSeen = false
let camOut = 0
const CAM_IN = BOUND - 1.5   // the park box holds the lens at BOUND - CAM_BOX_MARGIN(2); 0.5 of slack for shake
for (let i = 0; i < 5; i++) {
    await sleep(400)
    const s = await st()
    const c = await cam()
    const op = await page.evaluate(() => {
        const el = document.querySelector('[data-q="edge-tell"]')
        return el ? el.style.opacity : 'x'
    })
    if (op === '1') tellSeen = true
    if (Math.abs(c.x) > CAM_IN || Math.abs(c.z) > CAM_IN) camOut++
}
// the clamp law holds: two samples 300 ms apart, well after the board settled
// at the corner (the teleport lands 1.4 m short of it — sampling that first
// hop would measure the flight, not the hold)
const q0 = await st()
await sleep(300)
const q1 = await st()
const held = Math.hypot(q1.x - q0.x, q1.z - q0.z)
const atCorner = Math.abs(q1.x + BOUND) < 0.05 && Math.abs(q1.z - BOUND) < 0.05
r.check('the clamp law holds — the board stays pinned at the corner at a true cruise meter (the #8161/#8520 settled laws, byte-identical sim)', held < 0.01 && atCorner && q1.speed > 5, `held ${held.toFixed(3)} m at (${q1.x}, ${q1.z}), speed ${q1.speed}`)
r.check('the tell speaks — the edge chip lights within the pin (before: no read at all for 55 s)', tellSeen)
r.check('the lens stays in the park box at every sample of the pin (before: out in the ring, past the bounds)', camOut === 0, `out-of-box samples: ${camOut}`)

// the escape door stays open: a held steer frees him
const a = await st()
await page.keyboard.down('ArrowRight')
await sleep(1000)
await page.keyboard.up('ArrowRight')
await sleep(300)
const b = await st()
const moved = Math.hypot(b.x - a.x, b.z - a.z)
r.check('a 1 s steer still frees him — the fix never welds the corner shut', moved > 1, `moved ${moved.toFixed(2)} m`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)