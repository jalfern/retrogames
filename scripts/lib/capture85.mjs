// #3941 slice 85 (#4621 item 1) — the PAUSE-CARD judgment, captured.
// docs/ART.md bar: the fix must be FELT. This drives the real page at a
// 30 fps-ish throttle (CPU 2× on the M1 design box), drops in on seed 7,
// pauses mid-lease-card (Escape), holds the overlay 5 real seconds, resumes,
// and photographs the moment of decision: is the card still lit?
//   BEFORE slice 85: presentation burned real seconds behind the overlay —
//   the card died unseen (t drops ~5 s over the hold, dark on resume).
//   AFTER: hold84 waits the card with the world — t frozen across the hold,
//   card still spelling on resume.
// Three PNGs + a JSON verdict: pre-pause, overlay-up, resume.
// Usage: node scripts/lib/capture85.mjs <tag>   (writes /tmp/forge/c85-<tag>-*.png)
import { launch, openGame, throttleCPU, requireDevServer } from './harness.mjs'

const tag = process.argv[2] || 'x'
const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 400 })
await throttleCPU(page, 2)
// the overlay is the only thing on the play screen that prints CONTROLS
const sp = () => page.evaluate(() => ({ ...window.__grindTest.leaseSpell(), paused: document.body.innerText.includes('CONTROLS') }))

await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
// catch the card mid-spell (t just under 2.7 s ≈ 0.5 s into the 3.2 s card)
const pre = await page.waitForFunction(() => { const t = window.__grindTest.leaseSpell().t; return t > 0 && t <= 2.7 ? { ok: true, ...window.__grindTest.leaseSpell() } : false }, { timeout: 10000 })
const preVal = await pre.jsonValue()
await page.screenshot({ path: `/tmp/forge/c85-${tag}-1-card.png` })
await page.keyboard.press('Escape')
await page.waitForTimeout(500)
const midPause = await sp()
await page.screenshot({ path: `/tmp/forge/c85-${tag}-2-paused.png` })
await page.waitForTimeout(4500)          // 5 s total behind the overlay
const endPause = await sp()
await page.keyboard.press('Escape')
await page.waitForTimeout(300)
const resume = await sp()
await page.screenshot({ path: `/tmp/forge/c85-${tag}-3-resume.png` })
const verdict = {
    tag, pre: preVal, midPause: { t: midPause.t, n: midPause.n, overlay: midPause.paused },
    endPause: { t: endPause.t, n: endPause.n }, resume: { t: resume.t, n: resume.n },
    burnDuringPause: +(preVal.t - endPause.t).toFixed(3),
    cardLitOnResume: resume.t > 0.2,
}
console.log(JSON.stringify(verdict))
await browser.close()
