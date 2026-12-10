// scratch: replicate grindsmear 2b's exact flow; dump bandProbe diagnostics (delete before commit)
import { launch, openGame, requireDevServer } from './lib/harness.mjs'
const BASE = `http://localhost:${process.env.DEV_PORT || 5176}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const st = () => page.evaluate(() => window.__grindTest.state())
const probe = () => page.evaluate(() => window.__grindTest.polishProbe())
const seat = (bal) => page.evaluate((b) => window.__grindTest.armStall('deckedge', b), bal)
const camSettled = async () => {
    let prev = null
    for (let i = 0; i < 8; i++) {
        const c = await page.evaluate(() => window.__grindTest.camPos())
        const key = `${c.x},${c.y},${c.z}`
        if (prev === key) return true
        prev = key
        await page.waitForTimeout(100)
    }
    return false
}
await page.keyboard.press('Space')
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
// section 1 — calm seat
await seat(0)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch { /* judged below */ }
await page.waitForTimeout(800)
// section 2 — hot seat
await seat(0.5)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch { /* judged below */ }
await page.waitForTimeout(600)
const pA = await probe()
await page.waitForTimeout(1200)
const pB = await probe()
// 2b
const settled1 = await camSettled()
const band = await page.evaluate(() => window.__grindTest.bandProbe())
await page.waitForTimeout(300)
let gate = 'timeout'
try {
    gate = await (await page.waitForFunction(() => { const m = window.__grindTest.polishProbe().max; return m >= 0.45 ? m : false }, null, { timeout: 8000, polling: 200 })).jsonValue()
} catch { gate = (await probe()).max }
const settled2 = await camSettled()
const band2 = await page.evaluate(() => window.__grindTest.bandProbe())
const out = { pA, pB, settled1, settled2, gate, band, band2, cam: await page.evaluate(() => window.__grindTest.camPos()) }
console.log(JSON.stringify(out))
await browser.close()
