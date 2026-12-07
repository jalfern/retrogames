// grindfallprice — THE CLOCK READS THE GROUND, PROVEN ON THE PAGE
// (#3941 slice 147). grindcheck pins the pricing laws in the sim; this
// drives the LIVE page: seat the board on a named rail, let the drift wash
// it out at height, and read the priced bail off the running loop — the
// wreck channel arms at BAIL_T × lipPay(height), the pill names the
// premium (×1.7 / ×1.9), bailRisk rides the wire during the tumble and
// dies on resume. The same wash-out on the plaza pays base: no premium,
// no byte, no risk.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: npm run grindfallprice   (needs `npm run dev`; DEV_PORT names the port)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { lipPay, BAIL_T } from '../src/games/GrindCity/sim.js'
import { RAILS } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindfallprice')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(700)
const started = await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' })
r.check('a real tap starts a run (the drive washes a live board, not a menu)', started)

// Sit at the rail, wash out at height. Poll every frame: arm when the
// wreck channel wakes, wait out the whole priced tumble before returning
// so the next leg starts on clean ground.
const fallLeg = async (id) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 }, { timeout: 15000 })
    const okArm = await page.evaluate((rid) => window.__grindTest.armFall(rid), id)
    if (!okArm) r.check(`${id}: armFall seated the live board on the rail`, false, 'armFall refused (not in play?)')
    await page.evaluate(() => {
        window.__fp = []
        window.__fi = setInterval(() => {
            const s = window.__grindTest.state()
            if (s) window.__fp.push({ w: s.wreck, k: s.bailRisk, m: s.msg })
        }, 16)
    })
    let armed = false
    try {
        await page.waitForFunction(() => (window.__fp || []).some((s) => s.w > 0), { timeout: 12000 })
        armed = true
    } catch { /* report through the samples */ }
    await page.screenshot({ path: `/tmp/forge/gc147-${id}-fall.png` })
    let rested = false
    try {
        await page.waitForFunction(() => { const l = window.__fp[window.__fp.length - 1]; return l && l.w === 0 && l.k === 0 }, { timeout: 12000 })
        rested = true
    } catch { /* report through the samples */ }
    await page.waitForTimeout(200)
    const out = await page.evaluate(() => { clearInterval(window.__fi); return window.__fp })
    return { out, armed, rested }
}

const expect = (id) => {
    const r0 = RAILS.find((x) => x.id === id)
    const rk = lipPay(r0.ay + 0.02)
    return { t: BAIL_T * rk, rk, byte: Math.round((rk - 1) * 100) }
}

// — plaza: the honest floor. Base clock, no premium words, zero risk wire.
const plaza = await fallLeg('plaza')
const plArmed = plaza.out.filter((s) => s.w > 0)
{
    r.check('a plaza wash-out pays base: the wreck arms at ~1.15 s, the pill says BAILED with NO premium, and bailRisk never wakes',
        plaza.armed && plaza.rested && plArmed.length >= 40 && plArmed[0].w >= 1.1 && plArmed[0].w <= 1.16
        && plaza.out.some((s) => s.m && s.m.includes('BAILED') && !s.m.includes('×'))
        && plaza.out.every((s) => s.k === 0),
        `${plArmed.length} armed, first ${plArmed[0] && plArmed[0].w}, pill ${JSON.stringify((plaza.out.find((s) => s.m && s.m.includes('BAILED')) || {}).m)}, max risk ${Math.max(...plaza.out.map((s) => s.k))}`)
}

// — roof: the same wash-out, 67 m of air below it. Priced, spoken, wired.
const roof = await fallLeg('roof')
const rfArmed = roof.out.filter((s) => s.w > 0)
{
    const e = expect('roof')
    const pill = roof.out.find((s) => s.m && s.m.includes('×'))
    r.check(`a roof wash-out is ${e.rk.toFixed(3)}x honest in the same money: the wreck arms at ~${e.t.toFixed(2)} s (not 1.15), the pill carries ×${e.rk.toFixed(1)}, and bailRisk rides the wire at ~${e.byte}`,
        roof.armed && rfArmed.length >= 90 && rfArmed[0].w >= e.t - 0.05 && rfArmed[0].w <= e.t + 0.01
        && !!pill && pill.m.includes(`×${e.rk.toFixed(1)}`)
        && Math.max(...roof.out.map((s) => s.k)) >= e.byte - 2,
        `${rfArmed.length} armed, first ${rfArmed[0] && rfArmed[0].w} (want ${e.t.toFixed(4)}), pill ${JSON.stringify(pill && pill.m)}, max risk ${Math.max(...roof.out.map((s) => s.k))} (want ~${e.byte})`)
    const decay = rfArmed.every((v, i) => i === 0 || v.w <= rfArmed[i - 1].w + 1e-9)
    r.check('the stretched flight still decays monotonically to zero — a longer tumble, same honest settle',
        roof.rested && decay,
        `decay ${decay}, tail ${JSON.stringify(roof.out.slice(-3).map((s) => [s.w, s.k]))}`)
}

// — deckedge: above the roof's lip — more expensive still.
const edge = await fallLeg('deckedge')
const egArmed = edge.out.filter((s) => s.w > 0)
{
    const e = expect('deckedge')
    const pill = edge.out.find((s) => s.m && s.m.includes('×'))
    r.check(`the deck edge outbids the roof on the live page: arms at ~${e.t.toFixed(2)} s ≥ the roof's ${expect('roof').t.toFixed(2)} s, pill ×${e.rk.toFixed(1)}`,
        edge.armed && egArmed.length >= 110 && egArmed[0].w >= e.t - 0.05 && egArmed[0].w <= e.t + 0.01
        && !!pill && pill.m.includes(`×${e.rk.toFixed(1)}`),
        `${egArmed.length} armed, first ${egArmed[0] && egArmed[0].w} (want ${e.t.toFixed(4)}), pill ${JSON.stringify(pill && pill.m)}`)
}

r.check('the live page threw no errors across three priced crashes', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
