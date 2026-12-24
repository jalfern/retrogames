// grinddare — THE DARE PAYS, PROVEN ON THE PAGE (#3941 slice 150 + 151;
// #5517 grew the coach legs). grindcheck pins the money; this drives the LIVE
// cabinet: seat the board on premium steel at a held balance (armTell), read
// the PENDING cash off the running wire — dare starts at 4 × the live tell
// (the peak cash, the free half-second) and SIMMERS upward while the tell
// stands loud (slice 151: +40/s past the free window, capped +100) — then let
// the ride settle: the tick the feet find ground, the score jumps by EXACTLY
// the wire's LAST spoken number (read = commit through the simmer) and the
// wire dies with it. Plaza at the same tilt arms NOTHING — the dare starts
// where the metal speaks. #5517 adds the coach chip to the sampler (the DOM
// text at opacity 1 + state().coach.hint) and two legs of its own: plaza
// first on the truly fresh board (the chip stays silent — plaza never arms a
// tell), then the QUIET deckedge seat (bal 0.35 → the tell rides under
// TELL_WARN, the purse stays empty) where the bite chip names the steel, and
// the hot leg now also wears the cash-out chip and burns the pair.
// Advisory: only the CI `static` job blocks merges.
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

// ride a named rail to its settled end, sampling dare/risk/score/coach every ~16ms.
// expectDare: premium steel must arm and settle (dare>0 → 0); plaza never arms,
// so its settle is "the ride ran and the board left the steel".
// #5517: every sample also carries the coach chip — `hd` the latched hint id
// and `ch` the DOM text while the chip stands at opacity 1 (null otherwise).
const ride = async (id, bal, expectDare) => {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.wreck === 0 && !s.grinding }, { timeout: 20000 })
    const armed = await page.evaluate(([i, b]) => window.__grindTest.armTell(i, b), [id, bal])
    if (!armed) r.check(`armTell(${id}, ${bal}) seated the live board`, false, 'armTell refused')
    await page.evaluate(() => {
        window.__dp = []
        window.__di = setInterval(() => {
            const s = window.__grindTest.state()
            if (s) {
                const el = document.querySelector('[data-q="coach"]')
                const ch = el && getComputedStyle(el).opacity === '1' ? el.textContent : null
                window.__dp.push({ d: s.dare || 0, rt: s.riskTell || 0, sc: s.score, g: !!s.grinding, hd: s.coach ? s.coach.hint : null, ch })
            }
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
    await page.screenshot({ path: `/tmp/forge/gc150-${id}-${bal}.png` })
    const out = await page.evaluate(() => { clearInterval(window.__di); return window.__dp })
    return { out, settled }
}

// LEG 1 — plaza first, on the truly fresh board (#5517): the wire arms nothing
// AND the coach chip stays silent on steel — plaza steel pays 1.000×, its tell
// is byte-exact 0, so neither the cash nor the bite can honestly speak here.
const plaza = await ride('plaza', 0.9, false)
{
    const anyDare = plaza.out.some((p) => p.d > 0)
    const scoreChanges = plaza.out.filter((p, i) => i > 0 && p.sc !== plaza.out[i - 1].sc).length
    const dareChips = plaza.out.filter((p) => p.hd === 'dare').length
    const biteChips = plaza.out.filter((p) => p.hd === 'bite').length
    r.check('plaza at the same tilt on the fresh board arms NOTHING on the live wire and the coach stays silent: zero dare samples, zero dare-chip samples, zero bite-chip samples and the score never moves through the ride — the pre-slice world stands byte-exact on flat steel (#3941 slice 150; #5517 leg 1)',
        !anyDare && plaza.settled && scoreChanges === 0 && dareChips === 0 && biteChips === 0,
        `dare samples ${plaza.out.filter((p) => p.d > 0).length}/${plaza.out.length}, dare chips ${dareChips}, bite chips ${biteChips}, score changes ${scoreChanges}, settled ${plaza.settled}`)
}

// LEG 2 — the QUIET RISE (#5517): deckedge at bal 0.35 rides the tell at ≈32,
// under TELL_WARN — the lip is expensive, the meter is live, the purse stays
// EMPTY every tick. The bite chip names the STEEL here (exact text at opacity
// 1, 20+ samples) and no dare chip ever speaks; the ride settles clean.
const BITE_TEXT = 'A HOT RAIL CAN BITE — RIDE CLEAN'
const quiet = await ride('deckedge', 0.35, false)
{
    const biteS = quiet.out.filter((p) => p.hd === 'bite')
    const quietOk = biteS.length >= 20
        && biteS.every((p) => p.ch === BITE_TEXT)
        && biteS.every((p) => p.d === 0 && p.rt > 0 && p.rt < 40)
        && !quiet.out.some((p) => p.hd === 'dare')
    r.check('the quiet rise speaks the STEEL, not the cash (#5517): deckedge at bal 0.35 rides the tell under the warn line (0 < tell < 40, purse empty on every bite tick) and the coach chip names the rail — exact text at opacity 1 on 20+ samples, zero dare-chip samples — while the ride settles clean and arms nothing',
        quietOk && quiet.settled,
        `${biteS.length} bite samples, ${biteS.filter((p) => p.ch === BITE_TEXT).length} exact-text, settled ${quiet.settled}`)
}

// LEG 3 — the hot deckedge seat: the money law stands byte-identical (W ===
// 328 — the quiet ride left darePeak at 0, the peak only feeds at tell ≥ 40),
// and the chip law joins it: the dare chip speaks ONLY while the purse is
// pending, in the purse's own words at opacity 1, and the paid settle burns
// BOTH lessons (one lesson, two names — the rail bites, the landing cashes).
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
{
    const DARE_TEXT = 'A HOT RAIL — LAND CLEAN, CASH OUT'
    const dareS = hot.out.filter((p) => p.hd === 'dare')
    const flags = await page.evaluate(() => window.__grindTest.state().coach.flags)
    const chipOk = dareS.length > 0 && dareS.every((p) => p.d > 0 && p.ch === DARE_TEXT)
    r.check('the hot ride wears the cash-out chip and retires the pair (#5517): dare-chip samples ONLY while the purse is pending (d > 0), the exact text at opacity 1 on every one, and the paid settle burns BOTH lessons — the store carries flags.dare === 1 && flags.bite === 1 (the `dare:` byte is the money, read = commit)',
        chipOk && flags.dare === 1 && flags.bite === 1,
        `${dareS.length} dare chips, ${dareS.filter((p) => p.d > 0 && p.ch === DARE_TEXT).length} exact-while-pending, flags dare ${flags.dare} bite ${flags.bite}`)
}

r.check('the live page threw no errors across all three rides', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)