// scratch: exact 2b shipping flow — re-seat, reachable gate 0.35, box drift + luminance (delete before commit)
import { launch, openGame, requireDevServer } from './lib/harness.mjs'
import { decodePng, regionLum } from './lib/png.mjs'
const BASE = `http://localhost:${process.env.DEV_PORT || 5176}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const probe = () => page.evaluate(() => window.__grindTest.polishProbe())
const seat = (bal) => page.evaluate((b) => window.__grindTest.armStall('deckedge', b), bal)
const iw = await page.evaluate(() => window.innerWidth)
const shotImg = async () => { const img = decodePng(await page.screenshot()); img.scale = img.w / iw; return img }
const cropLum = (img, box, scale) => regionLum(img, Math.round(box.x * scale), Math.round(box.y * scale), Math.round(box.w * scale), Math.round(box.h * scale))
const camSettled = async () => { let prev = null; for (let i = 0; i < 6; i++) { const c = await page.evaluate(() => window.__grindTest.camPos()); const k = `${c.x},${c.y},${c.z}`; if (prev === k) return true; prev = k; await page.waitForTimeout(80) } return false }

await page.keyboard.press('Space')
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
await seat(0)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch {}
await page.waitForTimeout(800)
await seat(0.5)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch {}
await page.waitForTimeout(600)
const pA = await probe()
await page.waitForTimeout(1200)
const pB = await probe()
// 2b: re-seat for a fresh 4 s hold; the band keeps deepening, the rider stays on the same lip
await seat(0.5)
try { await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 }) } catch {}
await camSettled()
const band = await page.evaluate(() => window.__grindTest.bandProbe())
const t0 = Date.now()
const earlyA = await shotImg()
await page.waitForTimeout(250)
const earlyB = await shotImg()
let gate = 'timeout'
try { gate = await (await page.waitForFunction(() => { const m = window.__grindTest.polishProbe().max; return m >= 0.35 ? m : false }, null, { timeout: 2600, polling: 120 })).jsonValue() } catch { gate = (await probe()).max }
await camSettled()
const band2 = await page.evaluate(() => window.__grindTest.bandProbe())
const late = await shotImg()
const elapsed = Date.now() - t0
const L = band && band2 ? {
    scale: late.scale,
    earlyA: cropLum(earlyA, band, earlyA.scale),
    earlyB: cropLum(earlyB, band, earlyB.scale),
    late: cropLum(late, band, late.scale),
    boxDrift: band2.x === band.x && band2.y === band.y && band2.w === band.w && band2.h === band.h,
    gate, elapsed,
} : null
if (L) { L.calm = Math.max(L.earlyA, L.earlyB); L.shimmer = Math.abs(L.earlyB - L.earlyA); L.margin = L.shimmer + 0.5; L.pass = L.boxDrift && L.late - L.calm > L.margin }
console.log(JSON.stringify({ pA, pB, band, band2, L, camEnd: await page.evaluate(() => window.__grindTest.camPos()) }))
await browser.close()
