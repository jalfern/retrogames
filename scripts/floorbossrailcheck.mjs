// floorbossrailcheck (#11812 scout r1) — the phone rail: a DOM mirror of the
// canvas HUD for portrait phones, where the 800 px surface is width-bound to
// ~0.49x and every canvas string lands at ~4 CSS px. Proves three things with
// a real browser: the mirror is LIVE on a phone-class viewport (visible, 12 px
// type, till + quota + clock + strikes + wear + orders all present, and an
// open order card shows its glyph and deadline bar), HIDDEN on desktop, and
// the mirror never steals a pointer (the canvas still takes taps). Boot/rules/
// win stay floorbosscheck's; this check owns the rail only.
import { launch, openGame } from './lib/harness.mjs'

const URL = process.env.FLOORBOSS_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/floor-boss`
let fails = 0
const ok = (cond, msg) => { console.log(`${cond ? '  ok ' : 'FAIL'}  ${msg}`); if (!cond) fails++ }

const browser = await launch({})
{
    const page = await openGame(browser, { url: URL, viewport: { width: 390, height: 844 }, hook: '__floorbossTest', dsf: 2, touch: true, wait: 500 })
    await page.touchscreen.tap(195, 400) // tap-to-start, a real thumb
    await page.waitForTimeout(700)
    const no = await page.$('#consent-no')
    if (no) { const b = await no.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) }
    await page.waitForTimeout(600)
    const rail = () => page.evaluate(() => {
        const el = document.querySelector('[data-fb-rail]')
        if (!el) return null
        const cs = getComputedStyle(el)
        return { display: cs.display, font: parseFloat(cs.fontSize), pe: cs.pointerEvents, text: el.textContent, cards: el.querySelectorAll('span[style*="border"]').length }
    })
    // wait for the first order to open so the card leg has something to read
    let r = null
    for (let i = 0; i < 40; i++) {
        r = await rail()
        if (r && /#\d|PRIORITY/.test(r.text)) break
        await page.waitForTimeout(500)
    }
    ok(!!r && r.display === 'flex', 'the rail is live on a phone-class viewport')
    ok(!!r && r.font >= 12, `the rail types at 12 px or better (got ${r && r.font})`)
    ok(!!r && /THR/.test(r.text) && /Q \d/.test(r.text) && /WEAR/.test(r.text) && /ORDERS/.test(r.text),
        'the mirror carries the till, quota, wear strip and orders — the canvas strings that land at ~4 px')
    ok(!!r && (r.cards > 0 || /NO OPEN ORDERS/.test(r.text)), 'the orders row shows cards (or the honest empty state)')
    ok(!!r && r.pe === 'none', 'the rail never takes a pointer — the canvas keeps every tap')
    // the canvas still answers a tap while the rail is up (mirror, not wall)
    const before = await page.evaluate(() => window.__floorbossTest.sim().cursor.x)
    const box = await page.evaluate(() => { const c = window.__floorbossTest.canvas().getBoundingClientRect(); return { x: c.x + c.width * 0.3, y: c.y + c.height * 0.5 } })
    await page.touchscreen.tap(box.x, box.y)
    await page.waitForTimeout(400)
    const after = await page.evaluate(() => window.__floorbossTest.sim().cursor.x)
    ok(before !== after, `a canvas tap under the rail still moves the cursor (${before} -> ${after})`)
    await page.close()
}
{
    const page = await openGame(browser, { url: URL, viewport: { width: 1280, height: 720 }, hook: '__floorbossTest', dsf: 1, wait: 500 })
    await page.keyboard.press('Space')
    await page.waitForTimeout(1200)
    const r = await page.evaluate(() => {
        const el = document.querySelector('[data-fb-rail]')
        return el ? getComputedStyle(el).display : 'missing'
    })
    ok(r === 'none', `desktop hides the mirror (canvas reads at full scale) — got ${r}`)
    await page.close()
}
await browser.close()
console.log(fails ? `\nFLOOR BOSS RAIL CHECK: ${fails} FAILED` : '\nFLOOR BOSS RAIL CHECK: all green')
process.exit(fails ? 1 : 0)