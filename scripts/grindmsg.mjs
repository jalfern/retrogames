// #5730 — GRIND CITY: the play-side msg banner never shares a band with the
// letters/objective column on phones. The banner (`data-q="msg"`) is full-width
// centred below `sm`, so any top that lands inside the column band
// (top-[calc(8.25rem+var(--sat,0px))], measured bottom ≈ 273 px at 390 px wide)
// prints the shout straight through S-K-A-T-E — the #5714 ceremony screenshot
// caught `CHALLENGE COMPLETE! +1500` over `WORD @ / ■ MOVED ■ HELD / ◇ GAP`.
// This leg forces that exact longest string through the DEV-only teleport
// (retrying until the HUD writer holds it), then measures the REAL rects:
//   - 390×844 (the issue's viewport): banner top BELOW the column bottom, and
//     banner NEVER SHARES A BAND with the callout (top-[46%] + one text-2xl
//     line) — #11735's card-window yield parks the banner below the band on a
//     tall phone, so the law is the no-share, not "above";
//   - 375×667 (short-screen guard): the same two laws — the column is
//     content-sized, so its bottom does not move, but the callout does;
//   - 1280×720: desktop unchanged — the banner keeps its sm:top-12 slot and
//     never intersects the column (it never did: the banner sits above it).
// Zero page errors on every pass. Screenshot in /tmp/forge/grindmsg/ for the
// ART.md compare.
import { launch, Report, requireDevServer } from './lib/harness.mjs'
import { mkdirSync } from 'node:fs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const OUT = '/tmp/forge/grindmsg'
mkdirSync(OUT, { recursive: true })
const browser = await launch()
const r = new Report('grindmsg')

const TEXT = 'CHALLENGE COMPLETE! +1500'   // the issue's longest shout; msgT 8 s
const CAL_LINE = 32                        // text-2xl line box of the callout

const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

const measure = async (tag, vp) => {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, hasTouch: !!vp.touch, isMobile: !!vp.touch })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.addInitScript(() => {
        try { localStorage.setItem('retrogames-consent-v1', JSON.stringify({ anon: { motion: false, voice: false, at: Date.now() } })) } catch { /* gate stays */ }
    })
    await page.goto(`${BASE}?seed=7`, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })
    // REAL key: Space drops into the run — the banner only mounts in play
    await page.keyboard.press('Space')
    const dropped = await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 15000 }).then(() => true).catch(() => false)
    if (dropped !== true) { r.check(`${tag}: Space drops into play`, false, 'screen never reached play'); await page.close(); return }
    await page.waitForTimeout(300)
    // force the shout; the sim's own say() can overwrite it mid-measure, so retry
    let geo = null
    for (let i = 0; i < 6 && !(geo && geo.msgText === TEXT); i++) {
        await page.evaluate((t) => window.__grindTest.teleport({ msg: t, msgT: 8 }), TEXT)
        await page.waitForTimeout(200)
        geo = await page.evaluate(() => {
            const rect = (el) => (el ? el.getBoundingClientRect().toJSON() : null)
            const msg = document.querySelector('[data-q="msg"]')
            const letters = document.querySelector('[data-q="letters-chip"]')
            const callout = document.querySelector('[data-q="callout"]')
            return {
                msgText: msg ? msg.textContent : null,
                msg: rect(msg),
                col: rect(letters ? letters.parentElement : null),
                calloutTop: callout ? callout.getBoundingClientRect().top : null,
            }
        })
    }
    r.check(`${tag}: the longest shout is on the banner`, geo && geo.msgText === TEXT, geo ? `"${geo.msgText}"` : '(no banner)')
    const m = geo && geo.msg, c = geo && geo.col
    if (m && c) {
        r.check(`${tag}: banner does not cross the letters column`, !hit(m, c),
            `msg y=[${m.top.toFixed(0)},${m.bottom.toFixed(0)}] x=[${m.left.toFixed(0)},${m.right.toFixed(0)}] · column y=[${c.top.toFixed(0)},${c.bottom.toFixed(0)}] x=[${c.left.toFixed(0)},${c.right.toFixed(0)}]`)
        if (vp.phoneLaw) {
            // the intent (#3233 tail): BELOW the checklist, never through it
            r.check(`${tag}: banner sits below the column`, m.top >= c.bottom,
                `msg.top=${m.top.toFixed(1)} vs column bottom=${c.bottom.toFixed(1)}`)
            // and never shares a band with the callout (top-[46%] + one
            // text-2xl line = CAL_LINE). #11735: while the lease card is lit
            // on a tall phone the banner yields BELOW the band — #5918's
            // proven budget (max(46%+3.5rem,17.5rem)); the law is the
            // no-share, not "above" (the short-phone variant always rode
            // below the band; this leg's viewports never covered ≤652h).
            const bandTop = geo.calloutTop
            const bandBottom = bandTop == null ? null : bandTop + CAL_LINE
            r.check(`${tag}: banner never shares a band with the callout`,
                bandTop == null || m.top >= bandBottom || m.bottom <= bandTop,
                `msg y=[${m.top.toFixed(0)},${m.bottom.toFixed(0)}] vs band y=[${bandTop?.toFixed(0)},${bandBottom?.toFixed(0)}]`)
        } else {
            // desktop: the sm slot is unchanged — top-12 (48 px), centred
            r.check(`${tag}: desktop banner keeps its sm:top-12 slot`, Math.abs(m.top - 48) < 1.5,
                `msg.top=${m.top.toFixed(1)}`)
        }
    } else {
        r.check(`${tag}: banner and column both measured`, false, 'missing rect')
    }
    r.check(`${tag}: zero page errors`, errors.length === 0, errors.join(' | '))
    if (vp.shot) await page.screenshot({ path: `${OUT}/${tag}.png` })
    await page.close()
}

await measure('phone', { width: 390, height: 844, touch: true, phoneLaw: true, shot: true })
await measure('se', { width: 375, height: 667, touch: true, phoneLaw: true })
await measure('desk', { width: 1280, height: 720, touch: false })

r.exit(browser)
