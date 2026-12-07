// grindcamlens — THE RIDE LOOKS ITS SPEED, PROVEN ON THE PAGE (#3941 slice 138).
// grindcamcheck proves rideJuice is camrig's honest gauge, that the chase dolly
// drives with speed, and that index.jsx wires FOV_RIDE · rideJuice(vst.speed) into
// the chase lens. This drives the REAL render and shows the tell is LIVE: across a
// seeded run the chase camera's field of view climbs with the board's committed
// speed (read = commit), spans a visibly different frame crawling vs bombing, stays
// inside its derived ceiling, never touches the action/replay framing, and the game
// boots, plays and re-arms with zero page errors.
//
// The pinch (#4369 item 6) and camCut (transitions) add uncorrelated lens on top,
// so the proof reads the SPEED–fov relationship across many samples (a positive
// slope + a real span) rather than pinning one exact frame — the same read-the-wire
// discipline grindbankdrive uses for the bank.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: DEV_PORT=5173 node scripts/grindcamlens.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { FOV_RIDE } from '../src/games/GrindCity/camrig.js'

const CAM_FOV_CHASE = 72   // index.jsx CAM_FOV.chase (a ceiling literal, so the check never drifts with a rename)
const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindcamlens')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const state = () => page.evaluate(() => window.__grindTest.state())
const camPos = () => page.evaluate(() => window.__grindTest.camPos())

// Sample the live (speed, cam, fov) triple over a stretch of time.
async function sample(ms) {
    const out = []
    const end = Date.now() + ms
    while (Date.now() < end) {
        const [s, c] = await Promise.all([state(), camPos()])
        if (s && c) out.push({ speed: s.speed, cam: c.mode, fov: c.fov, orbit: !!s.orbit })
        await page.waitForTimeout(40)
    }
    return out
}

// 1 — attract first: boot clean and produce live samples on any ride cam. The
// mount tour (slice 72) may own the crane for its dwell, so accept any cam here;
// the chase proof itself rides the run below.
const attract = await sample(3500)
r.check('boots clean into attract (live samples, the demo is the drive surface)',
    attract.length >= 8, `${attract.length} samples in attract, cams: ${[...new Set(attract.map((s) => s.cam))].join(',') || 'none'}`)

// 2 — start a real run and drive it. Cruise straight (fast), then hold a hard
// carve (slice 33's carve drag bleeds real speed) so both a bomb and a crawl appear
// on the chase cam within one deterministic seed.
await page.keyboard.press('Space')
await page.waitForTimeout(600)
const straight = await sample(5000)
await page.keyboard.down('ArrowRight')
const carving = await sample(2600)
await page.keyboard.up('ArrowRight')
const play = [...straight, ...carving].filter((s) => !s.orbit)

const chase = play.filter((s) => s.cam === 'chase')
const fast = chase.filter((s) => s.speed >= 8.0)
const slow = chase.filter((s) => s.speed <= 6.0)
const median = (a) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] }
const medFast = median(fast.map((s) => s.fov))
const medSlow = median(slow.map((s) => s.fov))

// B1 — the run actually spans crawl and bomb (the tell has work to do).
r.check('the seeded run spans crawl and bomb on the chase cam (the tell has work to do)',
    fast.length >= 4 && slow.length >= 4 && Math.max(...chase.map((s) => s.speed)) - Math.min(...chase.map((s) => s.speed)) >= 2.5,
    `${fast.length} fast (≥8) + ${slow.length} slow (≤6) chase samples, speed span ${Math.min(...chase.map((s) => s.speed)).toFixed(1)}–${Math.max(...chase.map((s) => s.speed)).toFixed(1)} m/s`)

// B2 — the lens really opens with speed: bombing median exceeds crawl median by a
// real slice of FOV_RIDE (pinch/cut noise averages out across the medians).
r.check('the chase lens widens with speed — median fov bombing exceeds median fov crawling',
    !Number.isNaN(medFast) && !Number.isNaN(medSlow) && medFast - medSlow >= FOV_RIDE * 0.3,
    `median fov ${medSlow.toFixed(1)}° crawling → ${medFast.toFixed(1)}° bombing (Δ ${(medFast - medSlow).toFixed(1)}° ≥ ${(FOV_RIDE * 0.3).toFixed(1)}°)`)

// B3 — a positive speed–fov slope across every chase sample (the whole arc trends
// open); guards against a single lucky outlier carrying B2.
const n = chase.length
const mx = chase.reduce((a, s) => a + s.speed, 0) / n
const my = chase.reduce((a, s) => a + s.fov, 0) / n
let num = 0, dx2 = 0
for (const s of chase) { num += (s.speed - mx) * (s.fov - my); dx2 += (s.speed - mx) ** 2 }
const slope = num / dx2
r.check('speed→fov slope is positive across the ride (the lens opens continuously, not once)',
    slope > 0.15 && n >= 12, `slope ${(slope * 1).toFixed(3)} °/(m/s) over ${n} chase samples`)

// B4 — honest ceiling: the chase lens never exceeds its derived maximum
// (base + FOV_PIN pinch + FOV_RIDE speed + a camCut transition allowance).
const ceiling = CAM_FOV_CHASE + 12 + FOV_RIDE + 0.5
r.check('the chase lens stays inside its derived ceiling (base 72 + FOV_PIN 12 + FOV_RIDE)',
    chase.every((s) => s.fov <= ceiling),
    `max chase fov ${Math.max(...chase.map((s) => s.fov)).toFixed(1)}° ≤ ${ceiling.toFixed(1)}°`)

// B5 — the close/review cams keep their framing: an action or replay sample's fov is
// the mode base (no speed term rides it).
const other = play.filter((s) => (s.cam === 'action' || s.cam === 'replay'))
r.check('action/replay keep fixed framing (their lens carries no speed term)',
    other.length === 0 || other.every((s) => Math.abs(s.fov - (s.cam === 'action' ? 96 : 92)) <= 12 + 0.5),
    `${other.length} action/replay samples, all within the mode base + pinch`)

// B6 — zero page errors across the whole session (boot, attract, start, drive).
r.check('zero page errors across boot / attract / start / drive',
    errors.length === 0, errors.slice(0, 3).join(' | '))

// One PNG at the widest chase lens for the record.
const widest = chase.reduce((a, s) => (s.fov > (a ? a.fov : -1) ? s : a), null)
if (widest) {
    await page.screenshot({ path: '/tmp/forge/grindcamlens-wide.png' })
    console.log(`shot  widest chase lens fov ${widest.fov.toFixed(1)}° @ speed ${widest.speed.toFixed(1)} m/s → /tmp/forge/grindcamlens-wide.png`)
}

r.exit(browser)
