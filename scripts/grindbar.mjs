// grindbar — the bar steel rides the LIVE cabinet (#8096, squad slice 2/4,
// lane c). grindcheck pins the money byte-exact (the EXTRA deposit, the
// pop-gate choreography, the tour); this proves the new steel in a REAL
// browser: the park boots under ?lite=1 at 640×426 with a drawn canvas and
// zero page errors, a real tap starts the run, armTell seats the board on
// the bar's west end and the live sim rides it along its own line to the east
// tip (the end pop retires the steel), and the exit verb works live — Space
// mid-rail is the bot's own CHOSEN HOP (air on the steel's throw — the bar
// rides steelOf's else arm, the hop's rail-neutral 1.0 — and a flat landing
// east). Advisory: only the CI `static` job blocks merges.
// Run: DEV_PORT=5181 npm run grindbar
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?lite=1&seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 640, height: 426 }, dsf: 1 })
const r = new Report('grindbar')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// LEG 1 — the park boots LITE at the phone's own size and DRAWS.
const q = await page.evaluate(() => window.__grindTest.quality())
r.check('the park boots LITE at 640×426 — the lite canvas at dpr 1, the spec the PR bar names',
    q.lite === true && q.cw === 640 && q.ch === 426, `lite ${q.lite}, canvas ${q.cw}×${q.ch}`)
await page.keyboard.press('Space')
await page.waitForTimeout(700)
r.check('a real tap starts a run (the bar rides a live board)',
    await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' }))
// the frame is a drawn park, not a black plate: a solid 640×426 PNG compresses
// to ~1-2 KB; the lit park (sky, terrain, shadows) lands in the tens of KB.
const shot = await page.screenshot()
r.check('the canvas draws — the frame is not a black plate', shot.length > 5000, `${shot.length} bytes`)

// LEG 2 — the bar rides: armTell seats the board on the bar's west end (the
// steel's own line at z 5.5) and the LIVE sim crawls it east to the tip. The
// seat holds the meter (drift 0 at bal 0.55 — it never washes), so the ride
// ends only when the steel retires: the end pop throws the board into air.
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && !s.grinding }, { timeout: 15000 })
const seated = await page.evaluate(() => window.__grindTest.armTell('bar', 0.55))
r.check("armTell('bar', 0.55) seats the live board on the bar's west end", seated === true)
const ride = await page.evaluate(() => new Promise((res) => {
    const out = []
    const iv = setInterval(() => {
        const s = window.__grindTest.state()
        if (s) {
            out.push({ g: !!s.grinding, x: s.x, z: s.z, y: s.y, v: s.speed, air: !!s.air, vy: s.vy, phase: s.phase })
            if (out.length > 6 && !s.grinding && (s.air || s.x > 19.5)) { clearInterval(iv); res(out) }
        }
        if (out.length > 500) { clearInterval(iv); res(out) }
    }, 32)
}))
const grindS = ride.filter((p) => p.g)
const onLine = grindS.every((p) => Math.abs(p.z - 5.5) <= 0.1 && p.x >= 12.9 && p.x <= 19.3)
const retired = ride.some((p, i) => i > 0 && p.air && !p.g && ride[i - 1].g)
r.check(`the bar rides LIVE — ${grindS.length} grind ticks along the steel's own line (z 5.5, x 13→19), the held meter never washes (phase stays play), and the east tip retires the steel with its end pop (air on the retire tick)`,
    grindS.length >= 50 && onLine && retired && ride.every((p) => p.phase === 'play'),
    `${grindS.length} grind ticks, on-line ${onLine}, retired ${retired}`)

// LEG 3 — the chosen hop, the bot's own exit verb, live: re-seat on the west
// end, ride ~1.2 s to mid-span, press Space ONE beat. The grind block's aEdge
// is the hop — the steel's throw (rail-neutral: vy ≈ 4.1), heading locked,
// and the landing is flat ground east of the press. (The full gate → ride →
// grace → flip choreography is the planner's, pinned byte-exact in grindcheck;
// the browser proves the verb the cabinet actually spends.)
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.phase === 'play' && !s.grinding && !s.air }, { timeout: 20000 })
await page.evaluate(() => window.__grindTest.armTell('bar', 0.55))
await page.waitForTimeout(1200)
const mid = await page.evaluate(() => { const s = window.__grindTest.state(); return { x: s.x, g: !!s.grinding } })
r.check('the second seat rides to mid-span before the press', mid.g && mid.x >= 14 && mid.x <= 17, `x ${mid.x}`)
// diagnostic: sample densely from BEFORE the press, hold 150 ms, trace air/vy
const hopTrace = await page.evaluate(() => new Promise((res) => {
    const out = []
    const iv = setInterval(() => {
        const s = window.__grindTest.state()
        if (s) out.push({ air: !!s.air, vy: s.vy, x: s.x, y: s.y, g: !!s.grinding, ph: s.phase })
        if (out.length === 5) window.__grindTest.press('Space')
        if (out.length === 14) window.__grindTest.release('Space')
        if (out.length > 20 && !s.air && !s.grinding) { clearInterval(iv); res(out) }
        if (out.length > 300) { clearInterval(iv); res(out) }
    }, 16)
}))
if (process.env.HOPTRACE) console.log('HOPTRACE', JSON.stringify(hopTrace.slice(0, 60)))
// The seat rides the vt 1.6 crawl (armTell's own seat speed), so the hop's
// arc is short (~1.2 m) and lands back ON the bar — the sim's honest law:
// the cooldown spends (0.3 s), the descent crosses the latch window inside
// the span (t ≈ 0.56) and the steel takes the rider back. (The bot's 4.29
// hop flies 3.3 m clear of the tip guard — pinned byte-exact in grindcheck.)
// The leg grades the verb and the cabinet's whole honest answer: the throw,
// the re-bite, the tip's end pop, and a clean landing east — never a bail.
const pressX = (hopTrace.find((p) => p.air) || {}).x || mid.x
const threw = hopTrace.some((p) => p.air && p.vy >= 3.0)
const airN = hopTrace.filter((p) => p.air).length
const reBite = hopTrace.some((p, i) => i > 6 && p.g && !hopTrace[i - 1].g)
const retire = hopTrace.some((p, i) => i > 20 && p.air && !p.g)
const landS = hopTrace[hopTrace.length - 1]
const flat = landS && !landS.air && !landS.g && landS.y <= 0.05 && landS.ph === 'play'
const thrown = landS ? landS.x - pressX : 0
const noBail = hopTrace.every((p) => p.ph === 'play')
r.check(`Space mid-rail is the CHOSEN HOP and the steel answers honestly — air on the throw (vy ≥ 3 within a beat, ${airN} air samples), the crawl-speed hop re-bites the bar it left (the 0.3 s cooldown spends, the descent crosses the window inside the span), the re-ride retires at the tip with its end pop, and the landing is clean ground east (y ≤ 0.05, +${thrown.toFixed(1)} m — never a bail)`,
    threw && airN >= 4 && reBite && retire && flat && thrown >= 3 && noBail,
    `threw ${threw}, reBite ${reBite}, retire ${retire}, landed y ${landS ? landS.y : '?'} dx ${thrown.toFixed(2)}`)

r.check('the live page threw no errors across both rides', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)