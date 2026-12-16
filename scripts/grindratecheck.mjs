// grindratecheck — #7950 THE WORLD-RATE LAW: the spell pays ×2 money, never ×½ time.
//
// Jon played a build where SPECIAL fired every ~13 s and each burning spell ran
// the world at ~0.45× real tempo for ~6 s ("the game slows down intermittently …
// drops to 1/2–1/4 speed … almost every token") — a third of an active run in
// slow motion while the render stayed at 60 fps. The fix made slow84 the constant
// 1 (index.jsx, world-rate law) and grindcheck pins the source; THIS leg measures
// the player-visible outcome: with a spell burning through the whole measurement,
// every 1-second window must run at ≥ 90 % of real time. The old slow-mo reads
// ~0.5 in every window — prove-red by restoring the slice-4 expression.
//
//   node scripts/grindratecheck.mjs        (needs `npm run dev`; DEV_PORT)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500 })
const r = new Report('grindratecheck')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
// settled on flat ground, honest speed — then light the spell on the sim's own
// clock: teleport merges the fields, so the burning specialT is the real thing
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 6000 })
await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: -10, y: 0, heading: 0, speed: 6, vy: 0, specialT: 5, charge: 0 }))
await page.waitForTimeout(300)

// the measurement: 1-second windows, sim ticks vs the wall. Ticks are the
// world's own odometer — quantization at headless Chrome's 10 Hz display is
// ±1 tick per window (≈1.7 %), so 0.90 catches the 0.5 slow-mo and nothing else.
const BUDGET = 0.90
const WINDOWS = 3
const mark = () => page.evaluate(() => {
    const s = window.__grindTest.state()
    return { t: performance.now(), tick: s.tick, sp: s.specialT, slow: window.__grindTest.viewClock().slow }
})
const ratios = [], spStarts = [], slows = []
let m0 = await mark()
for (let w = 0; w < WINDOWS; w++) {
    await page.waitForTimeout(1000)
    const m1 = await mark()
    ratios.push((m1.tick - m0.tick) * (1000 / 60) / (m1.t - m0.t))
    spStarts.push(m0.sp)
    slows.push(m1.slow)
    m0 = m1
}
const minRatio = Math.min(...ratios)
const burnThrough = spStarts.every((sp) => sp > 0) && m0.sp > 0
const countedDown = m0.sp < 5 - 2   // the spell's own clock really ticked (5 → ~1.7 in 3.3 s)

r.check(`the spell burns through the whole measurement — specialT > 0 at every window start and at the end (${spStarts.map((s) => s.toFixed(1)).join('→')}→${m0.sp.toFixed(1)}): the windows below measure a BURNING spell, not a dead one`,
    burnThrough, `sp=${m0.sp.toFixed(2)}`)
r.check(`#7950 the world keeps real time while the spell burns — every ${1}s window ≥ ${BUDGET} of real time (the old slice-4 slow-mo read ~0.5 in every window; a window under budget for more than a second IS the bug)`,
    ratios.every((x) => x >= BUDGET), `ratios ${ratios.map((x) => x.toFixed(3)).join(' ')} min ${minRatio.toFixed(3)}`)
r.check(`the cabinet's own clock reports full tempo — viewClock().slow === 1 in every window (the frame-derived value the cards and the tape ride)`,
    slows.every((s) => s === 1), `slow ${slows.join(' ')}`)
r.check('the spell still runs its own economy — specialT counted down across the measurement (the sim law is alive; only the time-SHAPING died)',
    countedDown, `5 → ${m0.sp.toFixed(2)}`)
r.check('zero page errors', errors.length === 0, `errors ${errors.length}`)

r.exit(browser)
