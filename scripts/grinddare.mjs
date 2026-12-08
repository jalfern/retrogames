// grinddare — THE DARE PAYS, PROVEN ON THE PAGE (#3941 slice 150 + 151).
// grindcheck pins the money; this drives the LIVE cabinet: seat the board on
// premium steel at a held balance (armTell), read the PENDING cash off the
// running wire — dare starts at 4 × the live tell (the peak cash, the free
// half-second) and SIMMERS upward while the tell stands loud (slice 151:
// +40/s past the free window, capped +100) — then let the ride settle: the
// tick the feet find ground, the score jumps by EXACTLY the wire's LAST
// spoken number (read = commit through the simmer) and the wire dies with
// it. Plaza at the same tilt arms NOTHING — the dare starts where the metal
// speaks. Advisory: only the CI `static` job blocks merges.
// Run: npm run grinddare (dev server; DEV_PORT).
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grinddare')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
await page.keyboard.press('Space')
await page.waitForTimeout(700)
r.check('a real tap starts a run (the dare rides a live board)', await page.evaluate(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' }))

// ride a named rail to its settled end, sampling dare/risk/score every ~16ms.
// expectDare: premium steel must arm and settle (dare>0 → 0); plaza never arms,
// so its settle is "the ride ran and the board left the steel".
const ride = async (id, bal, expectDare) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 && !s.grinding }, { timeout: 20000 })
    const armed = await page.evaluate(([i, b]) => window.__grindTest.armTell(i, b), [id, bal])
    if (!armed) r.check(`armTell(${id}, ${bal}) seated the live board`, false, 'armTell refused')
    await page.evaluate(() => {
        window.__dp = []
        window.__di = setInterval(() => {
            const s = window.__grindTest.state()
            if (s) window.__dp.push({ d: s.dare || 0, rt: s.riskTell || 0, sc: s.score, g: !!s.grinding })
        }, 16)
    })
    let settled = false
    try {
        await page.waitForFunction((ex) => {
            const p = window.__dp
            if (ex) return p.some((q) => q.d > 0) && p.some((q, i) => i > 0 && p[i - 1].d > 0 && q.d === 0)
            const last = p[p.length - 1]
            return p.some((q) => q.g) && !!last && !last.g
        }, expectDare, { timeout: expectDare ? 45000 : 30000 })
        settled = true
    } catch { /* report through samples */ }
    await page.screenshot({ path: `/tmp/forge/gc150-${id}.png` })
    const out = await page.evaluate(() => { clearInterval(window.__di); return window.__dp })
    return { out, settled }
}

const hot = await ride('deckedge', 0.9, true)
{
    const armedS = hot.out.filter((p) => p.d > 0)
    const W = armedS.length ? armedS[0].d : 0
    const lastW = armedS.length ? armedS[armedS.length - 1].d : 0
    const peakOk = armedS.length > 200
        && armedS.every((p) => p.d >= W && p.d <= W + 100)          // the simmer only adds, never past the +100 cap
        && armedS.every((p, i) => i === 0 || p.d >= armedS[i - 1].d) // monotonic: dwell cooks one way
        && armedS.every((p) => Math.round(p.rt * 4) <= W)
        && armedS.some((p) => Math.round(p.rt * 4) === W)
        && armedS.some((p) => Math.round(p.rt * 4) < W / 2)   // PEAK not pulse: the live meter restarts, the pending cash holds
    const payTick = hot.out.find((p, i) => i > 0 && hot.out[i - 1].d > 0 && p.d === 0)
    const jump = payTick ? payTick.sc - hot.out[hot.out.indexOf(payTick) - 1].sc : 0
    r.check(`the LIVE pending cash rides the PEAK and SIMMERS — dare opens at 4 × the hottest meter tick (328, the free half-second) and only grows while the tell stands loud (never past 328 + 100 — the cap) while the wire tell restarts and wobbles below it, survives the steel, and the settle tick pays EXACTLY the wire's LAST spoken number (+${jump}) into the score before the wire dies (read = commit through the simmer)`,
        hot.settled && peakOk && W === 328 && lastW >= W && jump === lastW,
        `${armedS.length} armed samples, W ${W}, last ${lastW}, jump ${jump}, settled ${hot.settled}`)
}

const plaza = await ride('plaza', 0.9, false)
{
    const anyDare = plaza.out.some((p) => p.d > 0)
    const scoreChanges = plaza.out.filter((p, i) => i > 0 && p.sc !== plaza.out[i - 1].sc).length
    r.check('plaza at the same tilt arms NOTHING on the live wire: zero dare samples at bal 0.9 and the score never moves through the ride — the pre-slice world stands byte-exact on flat steel',
        !anyDare && plaza.settled && scoreChanges === 0,
        `dare samples ${plaza.out.filter((p) => p.d > 0).length}/${plaza.out.length}, score changes ${scoreChanges}, settled ${plaza.settled}`)
}

r.check('the live page threw no errors across both dared rides', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
