// debug: where do the pixels actually change between calm / hot / deep?
import { launch, openGame, requireDevServer } from './lib/harness.mjs'
import { decodePng, regionLum } from './lib/png.mjs'
import { writeFileSync } from 'node:fs'
const BASE = `http://localhost:${process.env.DEV_PORT || 5176}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
await page.keyboard.press('Space')
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s && s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
const band = () => page.evaluate(() => window.__grindTest.bandProbe())
await page.evaluate(() => window.__grindTest.armStall('deckedge', 0))
await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 })
await page.waitForTimeout(1200)
const calm = decodePng(await page.screenshot())
writeFileSync('/tmp/dbg-calm.png', Buffer.from(await page.screenshot()))
await page.evaluate(() => window.__grindTest.armStall('deckedge', 0.5))
await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 2000 })
await page.waitForFunction(() => { const m = window.__grindTest.polishProbe().max; return m >= 0.25 ? m : false }, null, { timeout: 6000, polling: 200 }).catch(() => {})
const box = await band()
const hot = decodePng(await page.screenshot())
writeFileSync('/tmp/dbg-hot.png', Buffer.from(await page.screenshot()))
await page.evaluate(() => window.__grindTest.armStall('deckedge', 1.0))
await page.waitForFunction(() => window.__grindTest.polishProbe().painted === 5, null, { timeout: 3000 }).catch(() => {})
await page.waitForTimeout(1000)
const deep = decodePng(await page.screenshot())
writeFileSync('/tmp/dbg-deep.png', Buffer.from(await page.screenshot()))
console.log('box', JSON.stringify(box))

// diff hot vs calm: bbox of pixels that changed by > 6 levels
function diff(a, b) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0, s = 0
    for (let y = 0; y < a.h; y++) {
        for (let x = 0; x < a.w; x++) {
            const o = (y * a.w + x) * a.bpp
            const d = Math.abs((0.2126 * a.px[o] + 0.7152 * a.px[o + 1] + 0.0722 * a.px[o + 2]) - (0.2126 * b.px[o] + 0.7152 * b.px[o + 1] + 0.0722 * b.px[o + 2]))
            if (d > 6) { n++; s += d; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
        }
    }
    return { n, mean: n ? (s / n).toFixed(1) : 0, bbox: n ? `${x0},${y0}..${x1},${y1}` : 'none' }
}
const sc = hot.w / 900
const bx = { x: Math.round(box.x * sc), y: Math.round(box.y * sc), w: Math.round(box.w * sc), h: Math.round(box.h * sc) }
console.log('hot-calm in-box :', regionLum(hot, bx.x, bx.y, bx.w, bx.h).toFixed(1), 'vs', regionLum(calm, bx.x, bx.y, bx.w, bx.h).toFixed(1))
console.log('deep-calm in-box:', regionLum(deep, bx.x, bx.y, bx.w, bx.h).toFixed(1))
console.log('hot vs calm diff :', JSON.stringify(diff(hot, calm)))
console.log('deep vs calm diff:', JSON.stringify(diff(deep, calm)))
await browser.close()