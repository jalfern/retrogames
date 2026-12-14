// grindcoldcheck.mjs — #7402: the COLD-LOAD attract shows a lit park.
//
// The park mesh's own vertex palette (`colLive`) ships as a copy of the worn
// concrete; pre-#7402 that copy rode ABOVE buildPark's fill loop, so the
// attribute was all zeros until the first wearBlit armed it at run start —
// and the cold-load attract (the first thing every player sees, before any
// run) rendered the concrete black under a bright sky. A fresh page, no key,
// no run: screenshot the attract, read the ground band's mean luminance off
// the PNG (scripts/lib/png.mjs), and demand lit concrete.
//
// Usage: npm run grindcoldcheck   (needs `npm run dev` on DEV_PORT)
import { launch, openGame, requireDevServer } from './lib/harness.mjs'
import { decodePng, regionLum } from './lib/png.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
await requireDevServer(`${BASE}/grind-city`)

const browser = await launch()
let fails = 0
const ok = (n, c, x = '') => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ` ${x}` : ''}`) }
try {
    const page = await openGame(browser, {
        url: `${BASE}/grind-city`, hook: '__grindTest',
        viewport: { width: 900, height: 760 }, wait: 400,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.waitForFunction('window.__game', { timeout: 20000 })

    // Cold attract: no key pressed, no run started — the mount's first face.
    await page.waitForTimeout(2500)
    const s = await page.evaluate(() => window.__grindTest.state())
    ok('cold mount sits in attract', s.screen === 'attract', `screen=${s.screen}`)
    await page.waitForTimeout(700)
    const s2 = await page.evaluate(() => window.__grindTest.state())
    ok('attract skates on its own', s2.tick > s.tick + 20, `${s.tick}->${s2.tick}`)

    const buf = await page.screenshot()
    const img = decodePng(buf)
    // Ground band: the lower-middle of the frame is concrete in every attract
    // camera angle (sky+title above, watermark chips below). dsf 2 -> 1800x1520.
    const lum = regionLum(img, Math.round(img.w * 0.15), Math.round(img.h * 0.55), Math.round(img.w * 0.7), Math.round(img.h * 0.3))
    // Lit concrete reads ~120+; the black-palette bug read ~20-35. Floor 60.
    ok('cold attract shows LIT park concrete', lum > 60, `ground luminance ${lum.toFixed(1)}`)
    ok('no page errors on cold mount', errors.length === 0, errors.slice(0, 3).join(';'))
} finally {
    await browser.close()
}
if (fails) { console.log(`grindcoldcheck: ${fails} FAIL`); process.exit(1) }
console.log('grindcoldcheck: all pass')
